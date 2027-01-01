import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile, readdir, mkdir, writeFile, appendFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createAwsCommand, createTargetProbe, readOperatorInputs, packageSam } from "./fl-rebuild/aws";
import { assertDeliveryEvent, assertDeliveryTarget, releaseCode, type ReleaseManifests } from "./fl-rebuild/delivery";
import { collectDeliveryManifest } from "./fl-rebuild/release-manifest";
import { approvedMigrations, lockMigrationApproval } from "./fl-rebuild/migration-approval";
import { createCodeReleaseBackend } from "./fl-rebuild/release-backend";
import { readFunctions, assertTestCodeRole } from "./fl-rebuild/test-infrastructure";
import { verifyBoundTarget, verifyProdCodeRelease, verifiedContext, type BoundExpectations } from "./fl-rebuild/target";
import { acquireNewLock, deploymentPaths, putReleaseState } from "./fl-rebuild/ssm";
import { createStateTransport } from "./fl-rebuild/parameters";
import { createRebuildRuntime, type RebuildDependencies } from "./fl-rebuild/runtime";
import { createProvisioningDependencies } from "./fl-rebuild/aws";
import { publishNewWeb, verifySvgContentType, webContentType, loginImagePaths, verifyTestResponse } from "./fl-rebuild/publish-web";
import { verifyPublicationBase, verificationOnly } from "./fl-rebuild/test-publication";
import { buildLambdaArtifacts } from "./deployment-build";
import { canonical, decodeState, parseTemplate, sha256, type JsonObject } from "./deployment-policy";
import { PhaseTimer, type SanitizedTimingSummary } from "./fl-rebuild/timing";

const exec = promisify(execFile);
export async function deployFlCi(
  environment: "test" | "prod",
  env: NodeJS.ProcessEnv = process.env,
  onTimingSummary?: (summary: SanitizedTimingSummary) => void,
): Promise<void> {
  const timer = environment === "test"
    ? new PhaseTimer({ runId: env.GITHUB_RUN_ID ?? "", attempt: env.GITHUB_RUN_ATTEMPT ?? "", sha: env.GITHUB_SHA ?? "" })
    : undefined;
  try {
    await deployFlCiInner(environment, env, timer);
  } catch (error) {
    timer?.recordUnhandledFailure("setup", error);
    throw error;
  } finally {
    if (timer) {
      const summary = timer.summary();
      onTimingSummary?.(summary);
      if (env.GITHUB_STEP_SUMMARY) {
        const line = `TEST publisher timing (run=${summary.runId} attempt=${summary.attempt} sha=${summary.sha} criticalPathMs=${summary.criticalPathMs} lockState=${summary.lockState} firstFailure=${summary.firstFailingPhase ?? "none"} reason=${summary.reasonCode}): ${summary.phases.map(p => `${p.phase}=${p.outcome}(${p.durationMs}ms)`).join(" ")}\n`;
        const skip = summary.skippedBase ? "publication=skipped reason=verification-only deployed=" + summary.skippedBase + "\n" : "";
        await appendFile(env.GITHUB_STEP_SUMMARY, line + skip).catch(() => {});
      }
    }
  }
}
async function deployFlCiInner(environment: "test" | "prod", env: NodeJS.ProcessEnv, timer?: PhaseTimer): Promise<void> {
  const setup = async () => {
    assertDeliveryEvent(env, environment);
    const required = (key: string) => { if (!env[key]) throw new Error("Missing protected new-delivery configuration."); return env[key]!; };
    const inputs = await readOperatorInputs(required("FL_TARGET_FILE"), required("FL_EXPECTATIONS_FILE"));
    assertDeliveryTarget(inputs.target, inputs.expectations, environment);
    const commit = (await exec("git", ["rev-parse", "HEAD"], { windowsHide: true })).stdout.trim();
    if (commit !== required("GITHUB_SHA") || (await exec("git", ["status", "--porcelain"], { windowsHide: true })).stdout.trim()) throw new Error("Release requires the clean exact triggering commit.");
    const expectations = environment === "prod" ? { ...inputs.expectations, sourceCommit: commit } : inputs.expectations;
    const aws = createAwsCommand(inputs.target.appRegion, true);
    // Operator-only approval is bound to one exact TEST commit. CI never changes concurrency.
    const initialApproval = environment === "test"
      ? (await aws<{ Parameter: { Value: string } }>("ssm", "get-parameter", ["--name", "/fl/test/delivery/approvals/infrastructure"])).Parameter.Value
      : undefined;
    const heldCommit = initialApproval !== undefined ? decodeState<{ heldCommit?: string }>(initialApproval).heldCommit : undefined;
    return { required, inputs, commit, expectations, aws, initialApproval, maintenance: heldCommit === commit, heldCommit };
  };
  const { required, inputs, commit, expectations, aws, initialApproval, maintenance, heldCommit } = await (timer ? timer.run("setup", setup) : setup());
  let apiReleased = false;
  const verify = () => environment === "prod"
    ? verifyProdCodeRelease(inputs.target, expectations as BoundExpectations, createTargetProbe(inputs.target, aws))
    : verifyBoundTarget(inputs.target, expectations as BoundExpectations, createTargetProbe(inputs.target, aws, maintenance ? (apiReleased ? "jobs" : "all") : undefined), "code-release");
  const proof = await (timer ? timer.run("live-validation", verify) : verify());
  const context = verifiedContext(proof), app = context.stacks.find(s => s.name === `fl-${environment}`)!, delivery = context.stacks.find(s => s.name === `fl-${environment}-delivery`)!;

  const state = createStateTransport(proof), paths = deploymentPaths(proof);
  let codePreviewed = false;
  async function verifyLockedTarget() {
    if (environment === "test" && (await state.get(paths.lock) !== owner || await state.get(paths.infrastructure) !== initialApproval)) throw new Error("TEST release ownership or approval changed.");
    await verify();
    if (environment === "test") {
      await readFunctions(aws, "nodejs26.x", expectations.accountId, inputs.target.appRegion);
      if (codePreviewed) await assertTestCodeRole(aws, app.id, expectations.accountId);
    }
  }
  async function waitForTestApi() {
    if (!maintenance) return;
    await verifyLockedTarget();
    await putReleaseState(proof, state, "status", JSON.stringify({ phase: "awaiting-test-api", commit, owner }));
    for (let attempt = 0; attempt < 120; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 5000));
      const result = await aws<{ ReservedConcurrentExecutions?: number }>("lambda", "get-function-concurrency", ["--function-name", "fl-test-api"]);
      if (result.ReservedConcurrentExecutions === 0) continue;
      apiReleased = true;
      await verifyLockedTarget();
      return;
    }
    throw new Error("TEST API maintenance window expired.");
  }
  const directory = resolve(".local/fl-rebuild/ci", environment, commit, `${required("GITHUB_RUN_ID")}-${required("GITHUB_RUN_ATTEMPT")}`);
  await mkdir(directory, { recursive: true });
  const authorize = async (operation: string) => { if (operation !== "code-release") throw new Error("CI cannot provision or bind the new environment."); };
  const preparation = createProvisioningDependencies(inputs.target, expectations, aws, "code-release", commit.slice(0, 16), {}, proof);
  const runtimeDependencies: RebuildDependencies = { ...preparation, authorize };
  const runtime = createRebuildRuntime(proof, runtimeDependencies);
  let packaged: JsonObject;
  const backend = createCodeReleaseBackend(aws, { environment, stackId: app.id, account: expectations.accountId, region: inputs.target.appRegion, changeSetName: `release-${required("GITHUB_RUN_ID")}-${required("GITHUB_RUN_ATTEMPT")}`, tags: app.tags }, {
    requestFile: resolve(directory, "change-request.json"),
    journal: async entry => { await appendFile(resolve(directory, "backend-journal.jsonl"), JSON.stringify(entry) + "\n", { flush: true }); }
  });
  const owner = `${required("GITHUB_SERVER_URL")}/${required("GITHUB_REPOSITORY")}/actions/runs/${required("GITHUB_RUN_ID")}/attempts/${required("GITHUB_RUN_ATTEMPT")}`;
  async function manifests(): Promise<ReleaseManifests> {
    const migrations: Record<string, string> = {};
    for (const path of (await exec("git", ["ls-tree", "-r", "--name-only", "HEAD", "supabase/migrations"], { windowsHide: true })).stdout.trim().split(/\r?\n/).filter(Boolean)) migrations[path] = sha256(await readFile(path));
    const infrastructure: Record<string, string> = {};
    for (const path of ["infra/aws/template.yaml", "infra/aws/certificates.yaml", "infra/aws/rebuild-delivery.yaml", `infra/aws/parameters.${environment === "test" ? "test" : "prod.example"}.json`]) infrastructure[path] = sha256(await readFile(path));
    infrastructure["protected-runtime-target"] = sha256(canonical(inputs.target));
    const deliveryManifest = await collectDeliveryManifest();
    return { migrations, infrastructure, delivery: deliveryManifest };
  }
  let checkedMigration: string | undefined;
  const skippedBase = await releaseCode(proof, {
    verificationBase: environment === "test" && env.GITHUB_EVENT_NAME === "push" && heldCommit === undefined
      ? () => verifyPublicationBase({
        preparation: {
          stackId: app.id, candidate: commit, runId: required("GITHUB_RUN_ID"), attempt: required("GITHUB_RUN_ATTEMPT"),
          approval: decodeState<{ commit?: string; evidence?: string }>(initialApproval!),
        },
        readRelease: async () => ({ success: await state.get(paths.success), status: await state.get(paths.status) }),
        eligible: base => verificationOnly(process.cwd(), base, commit),
        verifyLive: async () => {
          await backend.assertQuiescent();
          await assertTestCodeRole(aws, app.id, expectations.accountId);
          await verifyLockedTarget();
        },
        unchanged: async () => await state.get(paths.migrations) === checkedMigration &&
          await state.get(paths.infrastructure) === initialApproval && await state.get(paths.lock) === owner,
      }) : undefined,
    authorize,
    async assertHeadCurrent() { const latest = (await exec("git", ["ls-remote", "origin", `refs/heads/${environment === "test" ? "test" : "main"}`], { windowsHide: true })).stdout.split(/\s/)[0]; if (latest !== commit) throw new Error("Release was superseded."); },
    manifests,
    async approvals() {
      const migrations = await state.get(paths.migrations), infrastructure = await state.get(paths.infrastructure);
      if (!migrations || !infrastructure) throw new Error("Independent complete new-database and infrastructure approvals are required.");
      if (initialApproval !== undefined && infrastructure !== initialApproval) throw new Error("TEST approval changed.");
      const i = decodeState<{ files: ReleaseManifests["infrastructure"]; delivery: ReleaseManifests["delivery"] }>(infrastructure);
      if (!i.files || !i.delivery) throw new Error("Incomplete approval manifests.");
      const files = approvedMigrations(migrations, commit);
      checkedMigration = migrations;
      return { migrations: files, infrastructure: i.files, delivery: i.delivery };
    },
    lock: () => lockMigrationApproval(checkedMigration, () => acquireNewLock(proof, state, owner),
      () => state.get(paths.migrations)),
    async liveTemplate() { const value = (await aws<{ TemplateBody: string | JsonObject }>("cloudformation", "get-template", ["--stack-name", app.id, "--template-stage", "Original"])).TemplateBody; return typeof value === "string" ? parseTemplate(value) : value; },
    async package() {
      const bucket = delivery.outputs.ArtifactBucket;
      if (bucket !== `fl-${environment}-artifacts-${expectations.accountId}-${inputs.target.appRegion}`) throw new Error("Invalid new artifact bucket.");
      const built = await buildLambdaArtifacts(), output = resolve(directory, "packaged.yaml");
      await packageSam(["--template-file", built, "--s3-bucket", bucket, "--s3-prefix", `releases/${commit}`, "--output-template-file", output, "--region", inputs.target.appRegion]);
      packaged = parseTemplate(await readFile(output, "utf8")); return packaged;
    },
    async preview() {
      const key = `templates/${commit}-${required("GITHUB_RUN_ID")}-${required("GITHUB_RUN_ATTEMPT")}.json`, path = resolve(directory, "template.json");
      await writeFile(path, JSON.stringify(packaged));
      await aws("s3api", "put-object", ["--bucket", delivery.outputs.ArtifactBucket, "--key", key, "--body", path]);
      const raw = await aws<{ Stacks: { Parameters: { ParameterKey: string }[] }[] }>("cloudformation", "describe-stacks", ["--stack-name", app.id]);
      const role = delivery.outputs.CodeExecutionRoleArn;
      if (role !== `arn:aws:iam::${expectations.accountId}:role/fl-${environment}-code-execution-role`) throw new Error("Invalid new code execution role.");
      const request = { StackName: app.id, ChangeSetName: `release-${required("GITHUB_RUN_ID")}-${required("GITHUB_RUN_ATTEMPT")}`, ChangeSetType: "UPDATE", TemplateURL: `https://${delivery.outputs.ArtifactBucket}.s3.${inputs.target.appRegion}.amazonaws.com/${key}`, RoleARN: role, Capabilities: ["CAPABILITY_NAMED_IAM", "CAPABILITY_AUTO_EXPAND"], Parameters: raw.Stacks[0].Parameters.map(p => ({ ParameterKey: p.ParameterKey, UsePreviousValue: true })) };
      const preview = await backend.preview(request);
      codePreviewed = true;
      return preview;
    },
    execute: backend.execute,
    assertQuiescent: backend.assertQuiescent,
    assertLiveEquivalent: verifyLockedTarget,
    async publishAndVerify() {
      const files: Record<string, Buffer> = {};
      async function collect(directory: string, prefix = "") { for (const entry of await readdir(directory, { withFileTypes: true })) { const key = prefix + entry.name; if (entry.isDirectory()) await collect(resolve(directory, entry.name), key + "/"); else files[key] = await readFile(resolve(directory, entry.name)); } }
      await collect("apps/web/dist");
      const correction = environment === "test" ? loginImagePaths(files) : [];
      const evidence = await publishNewWeb(runtime, { commit, files }, { kind: "live", target: proof }, {
        authorize,
        async upload(bucket, key, bytes) {
          const run = async () => {
            const file = resolve(directory, "public-upload");
            await writeFile(file, bytes);
            const cache = key.startsWith("assets/") ? "public,max-age=31536000,immutable" : "no-cache";
            await aws("s3api", "put-object", ["--bucket", bucket, "--key", key, "--body", file, "--cache-control", cache, "--content-type", webContentType(key)]);
          };
          await (timer ? timer.run("web-upload", run) : run());
        },
        async invalidateAndWait(distribution) {
          const run = async () => {
            const id = (await aws<{ Invalidation: { Id: string } }>("cloudfront", "create-invalidation", ["--distribution-id", distribution, "--paths", "/index.html", "/config.json", "/flags/*", ...correction])).Invalidation.Id;
            await aws("cloudfront", "wait", ["invalidation-completed", "--distribution-id", distribution, "--id", id]);
          };
          await (timer ? timer.run("web-invalidation", run) : run());
        },
        async verifyStatic(input) {
          const run = async () => {
            for (const [key, bytes] of Object.entries(input.files)) {
              const response = await fetch(`${input.web}/${key}`, { cache: "no-store", redirect: environment === "test" ? "error" : "follow", signal: AbortSignal.timeout(30_000) });
              if (environment === "test") {
                await verifyTestResponse(key, Buffer.from(bytes), response);
                continue;
              }
              if (!response.ok || sha256(Buffer.from(await response.arrayBuffer())) !== sha256(Buffer.from(bytes))) throw new Error("New web static artifact verification failed.");
              verifySvgContentType(key, response.headers.get("content-type"));
            }
          };
          await (timer ? timer.run("web-verify-static", run) : run());
        },
        async verifyRuntime(api) {
          const run = async () => {
            await waitForTestApi();
            const response = await fetch(`${api}/health`, { signal: AbortSignal.timeout(30_000) }), body = await response.json() as { success?: boolean; data?: { status?: string } };
            if (!response.ok || body.success !== true || body.data?.status !== "ok" || (await fetch(`${api}/dashboard`, { signal: AbortSignal.timeout(30_000) })).status !== 401) throw new Error("New runtime checks failed.");
          };
          await (timer ? timer.run("web-verify-runtime", run) : run());
        }
      });
      if (evidence.status !== "accepted") throw new Error("Live release acceptance is incomplete.");
      return { ...evidence, status: "accepted" };
    },
    async save(kind, evidence) { await putReleaseState(proof, state, kind, JSON.stringify(evidence)); }
  }, timer);
  if (skippedBase) timer?.recordSkip(skippedBase);
}
