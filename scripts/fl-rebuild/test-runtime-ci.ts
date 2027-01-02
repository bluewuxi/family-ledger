import { execFileSync } from "node:child_process";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { canonical, sha256, parseTemplate, assertManifest, type JsonObject, type Manifest } from "../deployment-policy";
import { createAwsCommand, createTargetProbe } from "./aws";
import { approvedMigrations } from "./migration-approval";
import { collectDeliveryManifest } from "./release-manifest";
import { createCodeReleaseBackend } from "./release-backend";
import { assertRuntimePreview, prepareBaseline, runtimeTemplate, readFunctions, assertInstalledDelivery, assertScheduledJobWindowForTransition, withRuntimeLock, registerVerifiedBaseline } from "./test-infrastructure";
import { verifyBoundTarget, verifiedContext, parseTarget, type BoundExpectations } from "./target";
import { acquireNewLock, deploymentPaths, putReleaseState } from "./ssm";
import { createStateTransport } from "./parameters";

function required(key: string) {
  const value = process.env[key];
  if (!value) throw new Error("Missing protected TEST input.");
  return value;
}
function git(...args: string[]) {
  return execFileSync("git", args, { stdio: ["ignore","pipe","pipe"], windowsHide: true }).toString().trim();
}
export async function candidateControls(target: unknown) {
  const files: Manifest = { "protected-runtime-target": sha256(canonical(target)) };
  for (const path of ["infra/aws/template.yaml", "infra/aws/certificates.yaml", "infra/aws/rebuild-delivery.yaml", "infra/aws/parameters.test.json"])
    files[path] = sha256(await readFile(path));
  return { files, delivery: await collectDeliveryManifest() };
}
let stage = "admission";
async function run() {
  const commit = required("GITHUB_SHA"), run = required("GITHUB_RUN_ID") + "-" + required("GITHUB_RUN_ATTEMPT");
  if (required("GITHUB_REPOSITORY") !== "bluewuxi/family-ledger" || required("GITHUB_REF") !== "refs/heads/test" ||
      required("GITHUB_EVENT_NAME") !== "push" || required("FL_TEST_AUTO_DEPLOY_ENABLED") !== "true" ||
      git("rev-parse","HEAD") !== required("TRUSTED_SHA") || !/^[a-f0-9]{40}$/.test(commit)) throw new Error("Invalid TEST event.");
  const directory = resolve(".local/runtime", run);
  await mkdir(directory, { recursive: true });
  // Imports and tools resolve from the pinned checkout. Candidate files are data only.
  process.chdir(".local/candidate");
  function head() {
    if (git("rev-parse","HEAD") !== commit || git("status","--porcelain") ||
        git("ls-remote","https://github.com/bluewuxi/family-ledger.git","refs/heads/test").split(/\s/)[0] !== commit)
      throw new Error("Stale TEST release.");
  }
  head();
  const target = parseTarget(JSON.parse(required("FL_TARGET_JSON")));
  const expected: BoundExpectations = JSON.parse(required("FL_EXPECTATIONS_JSON"));
  const region = target.appRegion, account = expected.accountId;
  if (target.identity.environment !== "test" || expected.environment !== "test" || !target.enableScheduledJobs ||
      expected.roleArn !== "arn:aws:iam::" + account + ":role/fl-test-delivery-role") throw new Error("Invalid TEST target.");
  expected.roleArn = "arn:aws:iam::" + account + ":role/fl-test-runtime-delivery-role";
  const aws = createAwsCommand(region, true);
  const verify = () => verifyBoundTarget(target, expected, createTargetProbe(target, aws), "code-release");
  stage = "target";
  const proof = await verify(), paths = deploymentPaths(proof), state = createStateTransport(proof);
  const app = verifiedContext(proof).stacks.find(s => s.name === "fl-test")!;
  const delivery = verifiedContext(proof).stacks.find(s=>s.name === "fl-test-delivery")!;
  const deliveryTemplate = parseTemplate(await readFile("infra/aws/rebuild-delivery.yaml","utf8"));
  const verifyInstallation = () => assertInstalledDelivery(aws, delivery.id, required("TRUSTED_SHA"), deliveryTemplate);
  const owner = "test-runtime-" + run;
  async function baseline() {
    const result = await aws<{Parameter:{Version:number;Value:string}}>("ssm","get-parameter",["--name",paths.infrastructure]);
    return { version: result.Parameter.Version, value: result.Parameter.Value };
  }
  stage = "migration";
  const migrations = await state.get(paths.migrations);
  if (!migrations) throw new Error("Missing migrations.");
  const checked: Manifest = {};
  for (const path of git("ls-tree","-r","--name-only","HEAD","supabase/migrations").split("\n")) checked[path] = sha256(await readFile(path));
  assertManifest(checked, approvedMigrations(migrations, commit), "migrations");
  stage = "control-digests";
  const old = await baseline(), controls = await candidateControls(target);
  if (!Number.isSafeInteger(old.version) || old.version < 1) throw new Error("Unknown baseline version.");
  const next = prepareBaseline(old.value, controls, commit, { previous: required("PREVIOUS_DIGEST"), candidate: required("CONTROL_DIGEST") }, run);
  await verifyInstallation();
  if (!next) {
    await readFunctions(aws,"nodejs26.x",account,region);
    return;
  }
  stage = "runtime-window";
  assertScheduledJobWindowForTransition(next, new Date());
  async function guard() {
    head();
    if (await state.get(paths.lock) !== owner || await state.get(paths.migrations) !== migrations || !isDeepStrictEqual(await baseline(),old))
      throw new Error("State changed.");
  }
  const changeSetName = "release-runtime-" + run;
  const backend = createCodeReleaseBackend(aws, { stackId: app.id, region, account, changeSetName, tags: app.tags }, {
    requestFile: resolve(directory,"request.json"),
    journal: entry => putReleaseState(proof,state,"status",JSON.stringify({ owner, commit, ...entry }))
  });
  async function original(change?:string) {
    const row = await aws<{TemplateBody:string|JsonObject}>("cloudformation","get-template",["--stack-name",app.id,"--template-stage","Original",...change ? ["--change-set-name",change] : []]);
    return typeof row.TemplateBody === "string" ? parseTemplate(row.TemplateBody) : row.TemplateBody;
  }
  stage = "lock";
  const unlock = await acquireNewLock(proof, state, owner);
  await withRuntimeLock(unlock,backend.assertQuiescent,async beginMutation => {
    await verifyInstallation();
    await guard();
    await verify();
    const before = await readFunctions(aws, next.runtime ? "nodejs22.x" : "nodejs26.x", account, region);
    if (next.runtime) {
      stage = "runtime-template";
      const template = runtimeTemplate(await original(),parseTemplate(await readFile("infra/aws/template.yaml","utf8")));
      const body = JSON.stringify(template), path = resolve(directory,"runtime.json");
      await writeFile(path,body,{ flag:"wx" });
      const bucket = "fl-test-artifacts-" + account + "-" + region, key = "runtime/" + run + "-" + sha256(body) + ".json";
      const stack = (await aws<{Stacks:{Parameters:{ParameterKey:string}[];RoleARN:string}[]}>("cloudformation","describe-stacks",["--stack-name",app.id])).Stacks[0];
      if (stack.RoleARN !== "arn:aws:iam::" + account + ":role/fl-test-code-execution-role") throw new Error("Unexpected service role.");
      const inventory = await aws<{StackResourceSummaries:{LogicalResourceId:string;PhysicalResourceId:string}[];NextToken?:string}>("cloudformation","list-stack-resources",["--stack-name",app.id]);
      if (inventory.NextToken) throw new Error("Incomplete inventory.");
      const ids = Object.fromEntries(inventory.StackResourceSummaries.map(r => [r.LogicalResourceId,r.PhysicalResourceId]));
      await guard();
      await aws("s3api","put-object",["--bucket",bucket,"--key",key,"--body",path,"--if-none-match","*"]);
      stage = "runtime-preview";
      const preview = await backend.preview({ StackName:app.id, ChangeSetName:changeSetName, ChangeSetType:"UPDATE",
        TemplateURL:"https://" + bucket + ".s3." + region + ".amazonaws.com/" + key,
        RoleARN:"arn:aws:iam::" + account + ":role/fl-test-runtime-execution-role",
        Capabilities:["CAPABILITY_NAMED_IAM","CAPABILITY_AUTO_EXPAND"],
        Parameters:stack.Parameters.map(({ParameterKey}) => ({ ParameterKey, UsePreviousValue:true })) });
      assertRuntimePreview(preview.changes,ids,template);
      if (!isDeepStrictEqual(await original(preview.id),template)) throw new Error("Preview template mismatch.");
      await verify();
      await guard();
      stage = "runtime-window";
      assertScheduledJobWindowForTransition(next, new Date());
      stage = "runtime-execute";
      beginMutation();
      await backend.execute(preview.id);
      const updated = (await aws<{Stacks:{RoleARN:string}[]}>("cloudformation","describe-stacks",["--stack-name",app.id])).Stacks[0];
      if (updated.RoleARN !== "arn:aws:iam::" + account + ":role/fl-test-runtime-execution-role" ||
          !isDeepStrictEqual(await original(),template)) throw new Error("Runtime template or execution role drift.");
    }
    stage = "runtime-readback";
    await verify();
    if (!isDeepStrictEqual(before,await readFunctions(aws,"nodejs26.x",account,region))) throw new Error("Configuration drift.");
    const api = app.outputs.ApiUrl;
    if (new URL(api).origin !== api || !api.startsWith("https://")) throw new Error("Invalid API.");
    const probe = (path:string) => fetch(api + path,{redirect:"error",signal:AbortSignal.timeout(15000)});
    const health = await probe("/health");
    if (health.status !== 200 || (await health.json()).data?.status !== "ok" || (await probe("/dashboard")).status !== 401) throw new Error("API verification failed.");
    await verifyInstallation();
    await backend.assertQuiescent();
    await guard();
    stage = "baseline-write";
    const input = resolve(directory,"registration.json");
    const verified = prepareBaseline(old.value, controls, commit, { previous: required("PREVIOUS_DIGEST"), candidate: required("CONTROL_DIGEST") }, run);
    if (!verified) throw new Error("Missing registration.");
    const record = {Name:paths.infrastructure,Type:"String",Overwrite:true,Value:verified.value};
    await writeFile(input, JSON.stringify(record),{flag:"wx",mode:0o600});
    beginMutation();
    await registerVerifiedBaseline(old.version,record.Value,migrations,async () =>
      (await aws<{Version:number}>("ssm","put-parameter",["--cli-input-json","file://" + input])).Version,
      baseline,()=>state.get(paths.migrations));
  });
}
if (require.main === module) run().catch(() => {
  console.error("TEST runtime preparation stopped at " + stage + ". Reconcile lock and attempt before retry.");
  process.exitCode = 1;
});
