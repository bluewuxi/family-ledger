import type { AwsCommand } from "./aws";
import { isDeepStrictEqual } from "node:util";
import { infrastructureShape, type JsonObject, type Manifest, assertManifest, canonical, decodeState, encodeState, sha256, parseTemplate } from "../deployment-policy";
import { runtimeFunctionIds } from "./lambda-environment";
import type { CodeReleaseDependencies } from "./delivery";

export const testFunctions = { ...runtimeFunctionIds, "log-retention": "LogRetentionFunction" };
const names = new Map(Object.entries(testFunctions).map(([purpose, id]) => [id, "fl-test-" + purpose]));
const templatePath = "infra/aws/template.yaml";

export async function assertInstalledDelivery(aws: AwsCommand, id:string, trustedSha:string, template:JsonObject) {
  const { Stacks } = await aws<{Stacks:{StackId:string;StackName:string;StackStatus:string;Parameters:{ParameterKey:string;ParameterValue:string}[]}[]}>(
    "cloudformation","describe-stacks",["--stack-name",id]);
  if (Stacks.length !== 1 || Stacks[0].StackId !== id || Stacks[0].StackName !== "fl-test-delivery" ||
      Stacks[0].StackStatus !== "UPDATE_COMPLETE") throw new Error("Unstable TEST delivery stack.");
  const params = Object.fromEntries(Stacks[0].Parameters.map(p=>[p.ParameterKey,p.ParameterValue]));
  if (!/^[a-f0-9]{40}$/.test(trustedSha) || params.TestRuntimeToolSha !== trustedSha ||
      params.EnvironmentName !== "test" || params.BindDelivery !== "true" || params.GithubSubject !== "repo:bluewuxi/family-ledger:environment:fl-test")
    throw new Error("TEST delivery pin mismatch.");
  const { TemplateBody } = await aws<{TemplateBody:string|JsonObject}>("cloudformation","get-template",["--stack-name",id,"--template-stage","Original"]);
  if (!isDeepStrictEqual(typeof TemplateBody === "string" ? parseTemplate(TemplateBody) : TemplateBody,template))
    throw new Error("TEST delivery template mismatch.");
}

// The accepted five schedules include one hour of retries. Reserve the preceding hour for rollout.
export function assertRuntimeWindow(now: Date) {
  for (const [timeZone, start, end] of [["Asia/Shanghai",5,9],["Pacific/Auckland",19,22]] as const) {
    const hour = Number(new Intl.DateTimeFormat("en-GB",{timeZone,hour:"2-digit",hourCycle:"h23"}).format(now));
    if (!Number.isInteger(hour) || (hour >= start && hour < end)) throw new Error("TEST scheduled job window.");
  }
}

/** Apply the scheduled-job window only to transitions that mutate Lambda runtimes; fail closed on unknown transitions. */
export function assertScheduledJobWindowForTransition(transition: { runtime?: unknown } | null | undefined, now: Date) {
  if (!transition || typeof transition.runtime !== "boolean") {
    throw new Error("Unsupported TEST transition; scheduled-job window requires explicit runtime impact.");
  }
  if (transition.runtime) {
    assertRuntimeWindow(now);
  }
}

export async function withRuntimeLock(unlock:()=>Promise<void>, quiescent:()=>Promise<void>,
  execute:(beginMutation:()=>void)=>Promise<void>) {
  let mutationStarted = false;
  try {
    await execute(()=>{ mutationStarted = true; });
  } catch (error) {
    if (!mutationStarted) {
      await quiescent();
      await unlock();
    }
    throw error;
  }
  await unlock();
}

export async function registerVerifiedBaseline(oldVersion:number, value:string, migration:string,
  write:()=>Promise<number>, read:()=>Promise<{version:number;value:string}>, readMigration:()=>Promise<string|undefined>) {
  const saved = await write();
  if (saved !== oldVersion + 1 || !isDeepStrictEqual(await read(),{version:saved,value}) || await readMigration() !== migration)
    throw new Error("Registration readback failed.");
}
type Baseline = { commit: string; confirmedAt: string; evidence: string; files: Manifest; delivery: Manifest };
export function prepareBaseline(previous: string, candidate: Pick<Baseline, "files" | "delivery">,
  commit: string, reviewed: { previous: string; candidate: string }, run: string) {
  const record = decodeState<Baseline>(previous);
  if (!isDeepStrictEqual(Object.keys(record).sort(), ["commit", "confirmedAt", "delivery", "evidence", "files"]) ||
      !/^[a-f0-9]{40}$/.test(commit) || !/^\d+-\d+$/.test(run)) throw new Error("Unsupported TEST baseline or maintenance hold.");
  const { files, delivery } = candidate;
  if (isDeepStrictEqual(files, record.files) && isDeepStrictEqual(delivery, record.delivery)) return;
  // The bootstrap receipt binds BOTH old state and new control sources, independently of the candidate.
  if (sha256(previous) !== reviewed.previous || sha256(canonical(candidate)) !== reviewed.candidate)
    throw new Error("Unreviewed TEST control inputs.");
  assertManifest(files, { ...record.files, [templatePath]: files[templatePath], "infra/aws/rebuild-delivery.yaml": files["infra/aws/rebuild-delivery.yaml"] }, "infrastructure");
  if (!files[templatePath] || !files["infra/aws/rebuild-delivery.yaml"] || !Object.keys(delivery).length) throw new Error("Incomplete TEST controls.");
  return { runtime: record.files[templatePath] !== files[templatePath],
    value: encodeState({ commit, confirmedAt: new Date().toISOString(), evidence: "CI " + run, files, delivery }) };
}

export function runtimeTemplate(live: JsonObject, source: JsonObject) {
  const next = structuredClone(live);
  const defaults = (next.Globals as { Function: JsonObject }).Function;
  const resources = next.Resources as Record<string, { Type: string; Properties: JsonObject }>;
  const inline = resources.LogRetentionFunction.Properties;
  const functions = Object.keys(resources).filter(id => ["AWS::Lambda::Function", "AWS::Serverless::Function"].includes(resources[id].Type));
  if (functions.length !== 6 || functions.some(id => !names.has(id)) ||
      defaults.Runtime !== "nodejs22.x" || inline.Runtime !== "nodejs22.x" ||
      Object.values(runtimeFunctionIds).some(id => resources[id].Type !== "AWS::Serverless::Function" ||
        !resources[id].Properties.CodeUri || Object.hasOwn(resources[id].Properties, "Runtime")))
    throw new Error("Unexpected TEST runtime inventory.");
  defaults.Runtime = inline.Runtime = "nodejs26.x";
  if (!isDeepStrictEqual(infrastructureShape(next), infrastructureShape(source))) throw new Error("Non-runtime infrastructure difference.");
  return next;
}

type Changes = Awaited<ReturnType<CodeReleaseDependencies["preview"]>>["changes"];
export function assertRuntimePreview(changes: Changes, identities: Manifest, template: JsonObject) {
  const remaining = new Map(names);
  const seen = new Set<string>();
  for (const { ResourceChange: c } of changes) {
    const id = c?.LogicalResourceId;
    const isLogRetention = id === "ProjectLogRetention" && c?.ResourceType === "Custom::ProjectLogRetention";
    if (!id || seen.has(id) || !c.Details?.length || c.Action !== "Modify" ||
        (c.Replacement !== "False" && !(isLogRetention && c.Replacement === "Conditional")) ||
        !isDeepStrictEqual(c.Scope, ["Properties"]) || !Object.hasOwn(identities, id) || !identities[id] ||
        (c as JsonObject).PhysicalResourceId !== identities[id]) throw new Error("Unowned or replacing TEST change.");
    seen.add(id);
    const resource = (template.Resources as Record<string, {Type:string; Properties:JsonObject}>)[id];
    let direct = 0;
    for (const d of c.Details) {
      const target = d.Target;
      const isLogRetentionToken = isLogRetention && target?.Name === "ServiceToken" &&
        d.Evaluation === "Dynamic" && d.ChangeSource === "ResourceAttribute" &&
        d.CausingEntity === "LogRetentionFunction.Arn" && resource?.Type === c.ResourceType &&
        isDeepStrictEqual(resource.Properties.ServiceToken, { "Fn::GetAtt": ["LogRetentionFunction", "Arn"] });
      if (target?.Attribute !== "Properties" ||
          (target.RequiresRecreation !== "Never" && !(isLogRetentionToken && target.RequiresRecreation === "Conditionally")))
        throw new Error("Unsafe TEST property.");
      if (isLogRetentionToken) continue;
      if (names.has(id) && c.ResourceType === "AWS::Lambda::Function" && names.get(id) === identities[id] &&
          target.Name === "Runtime" && d.ChangeSource === "DirectModification" && d.Evaluation === "Static") {
        direct++;
        continue;
      }
      if (d.Evaluation === "Dynamic" && d.ChangeSource === "ResourceAttribute" && resource?.Type === c.ResourceType) {
        const arn = (resource.Properties.Target as JsonObject | undefined)?.Arn as JsonObject | undefined;
        const ref = arn?.["Fn::GetAtt"];
        if (c.ResourceType === "AWS::Scheduler::Schedule" && target.Name === "Target" &&
          Array.isArray(ref) && names.has(ref[0]) && ref[1] === "Arn" && d.CausingEntity === ref[0] + ".Arn") continue;
      }
      if (id === "ApiFunction" && target.Name === "Environment" && d.Evaluation === "Dynamic" &&
          d.ChangeSource === "ResourceReference" && (d.CausingEntity === "UpdateFxRatesFunction" || d.CausingEntity === "UpdatePricesFunction") &&
          identities[d.CausingEntity] === names.get(d.CausingEntity)) {
        const key = d.CausingEntity === "UpdateFxRatesFunction" ? "UPDATE_FX_RATES_FUNCTION_NAME" : "UPDATE_PRICES_FUNCTION_NAME";
        const env = resource.Properties.Environment as {Variables:JsonObject};
        if (isDeepStrictEqual(env.Variables[key],{Ref:d.CausingEntity})) continue;
      }
      throw new Error("Unexpected TEST runtime dependency.");
    }
    if (remaining.has(id) && direct !== 1) throw new Error("Invalid TEST runtime modification.");
    remaining.delete(id);
  }
  if (remaining.size) throw new Error("Incomplete six-function runtime update.");
}

export async function assertTestCodeRole(aws: AwsCommand, stackId:string, account:string) {
  const result = await aws<{Stacks:{StackId:string;RoleARN:string}[]}>("cloudformation","describe-stacks",["--stack-name",stackId]);
  if (result.Stacks.length !== 1 || result.Stacks[0].StackId !== stackId ||
      result.Stacks[0].RoleARN !== "arn:aws:iam::" + account + ":role/fl-test-code-execution-role")
    throw new Error("TEST code execution role not restored.");
}

export async function readFunctions(aws: AwsCommand, runtime: string, account: string, region: string) {
  const observed: Manifest = {};
  for (const purpose of Object.keys(testFunctions)) {
    const name = "fl-test-" + purpose;
    const config = await aws<JsonObject>("lambda", "get-function-configuration", ["--function-name", name]);
    if (config.FunctionArn !== "arn:aws:lambda:" + region + ":" + account + ":function:" + name ||
        config.State !== "Active" || config.LastUpdateStatus !== "Successful" || config.Runtime !== runtime ||
        typeof config.CodeSha256 !== "string" || !config.CodeSha256) throw new Error("Unexpected TEST function.");
    const { CodeSha256, Handler, Role, Environment, MemorySize, Timeout, Architectures, Layers } = config;
    const concurrency = await aws<{ReservedConcurrentExecutions?:number}>("lambda","get-function-concurrency",["--function-name",name]);
    observed[name] = sha256(canonical({ CodeSha256, Handler, Role, Environment, MemorySize, Timeout, Architectures, Layers, concurrency }));
  }
  return observed;
}
