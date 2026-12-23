import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, appendFile } from "node:fs/promises";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
import { buildLambdaArtifacts } from "../deployment-build";
import { canonical, parseTemplate, type JsonObject } from "../deployment-policy";
import { resolveSchedule, assertLiveSchedule } from "../deployment-schedules";
import { resolveLambdaEnvironment, assertLambdaEnvironment, runtimeFunctionIds } from "./lambda-environment";
import type { ProvisioningDependencies } from "./provision";
import type { Preview, ResourceChange } from "./runtime";
import { assertSupabaseProject } from "../../packages/shared/src/resourceIdentity";
import { resolveNewEndpoints } from "./bind-endpoints";
import { assertProdPreparationSource, assertProtectedStacks, verifiedContext, verifyInfrastructureTarget, type BoundStage, type VerifiedInfrastructureTarget, type InfrastructureStage, type DatabaseBinding, type InfrastructureExpectations, type RebuildTarget, type StackObservation, type TargetProbe } from "./target";
import { createStateTransport } from "./parameters";
import { acquireNewLock, type ParameterTransport } from "./ssm";
import { verifyDeliveryPolicies } from "./delivery-policy";
import { assertEndpointReferenceChanges } from "./endpoint-changes";
import { assertApplicationChanges, assertApplicationEqual, assertApplicationPackage, assertApplicationTemplate, assertReviewedApplicationSource, assertScopedPackage, uploadApplicationTemplate, uploadPreparationTemplate, validateApplicationReview, type ApplicationReview } from "./application";

const exec = promisify(execFile);
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
export async function packageSam(args: readonly string[], noRetry = false): Promise<void> {
  const python = resolve(process.env.ProgramFiles ?? "C:/Program Files", "Amazon/AWSSAMCLI/runtime/python.exe");
  const command = process.platform === "win32" ? python : "sam";
  if (process.platform === "win32" && !existsSync(python)) throw new Error("The installed SAM Python runtime is required; no shell fallback is permitted.");
  const env: NodeJS.ProcessEnv = { ...process.env, AWS_IGNORE_CONFIGURED_ENDPOINT_URLS: "true", SAM_CLI_TELEMETRY: "0", ...noRetry ? { AWS_MAX_ATTEMPTS: "1", AWS_RETRY_MODE: "standard" } : {} };
  for (const key of Object.keys(env)) if (/^AWS_ENDPOINT_URL(?:_|$)/.test(key)) delete env[key];
  try { await exec(command, [...(process.platform === "win32" ? ["-m", "samcli"] : []), "package", ...args], { env, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }); }
  catch { throw new Error("New artifact packaging failed; no legacy bucket or shell fallback is permitted."); }
}
interface RawStack { StackName: string; StackId: string; ChangeSetId?: string; RoleARN?: string; StackStatus: string; Tags?: { Key: string; Value: string }[]; Outputs?: { OutputKey: string; OutputValue: string }[]; Parameters?: { ParameterKey: string; ParameterValue: string }[] }
export interface AwsCommand { <T>(service: string, operation: string, args?: readonly string[], region?: string): Promise<T> }
export function createAwsCommand(region: string, noRetry = false): AwsCommand {
  // Exclude endpoint overrides, arbitrary preload settings and inherited database configuration.
  const allowed = new Set(["path", "systemroot", "windir", "temp", "tmp", "userprofile", "home", "aws_profile", "aws_access_key_id", "aws_secret_access_key", "aws_session_token", "aws_shared_credentials_file", "aws_config_file"]);
  const env = { ...Object.fromEntries(Object.entries(process.env).filter(([key]) => allowed.has(key.toLowerCase()))), AWS_PAGER: "", AWS_IGNORE_CONFIGURED_ENDPOINT_URLS: "true", ...noRetry ? { AWS_MAX_ATTEMPTS: "1", AWS_RETRY_MODE: "standard" } : {} };
  return async <T>(service: string, operation: string, args: readonly string[] = [], selectedRegion = region): Promise<T> => {
    try {
      const result = await exec("aws", [service, operation, ...args, "--region", selectedRegion, "--output", "json", "--no-cli-pager"], { env, windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
      return result.stdout.trim() ? JSON.parse(result.stdout) as T : {} as T;
    } catch (error) {
      const stderr = error && typeof error === "object" && "stderr" in error ? String(error.stderr) : "";
      // eslint-disable-next-line preserve-caught-error -- Raw CLI causes can contain credentials or private configuration.
      if (service === "cloudformation" && operation === "describe-stacks" && /Stack with id .+ does not exist/.test(stderr)) throw new Error("STACK_NOT_FOUND");
      const code = /An error occurred \(([A-Za-z0-9_.-]+)\)/.exec(stderr)?.[1] ?? "command-failure";
      // Raw CLI errors may contain private payloads; deliberately omit their causes and output.
      // eslint-disable-next-line preserve-caught-error -- Keep only the bounded AWS error code, never raw process causes.
      throw new Error(`New deployment AWS operation failed (${service}/${operation}: ${code}).`);
    }
  };
}
export function observeStack(raw: RawStack): StackObservation {
  const outputs = Object.fromEntries((raw.Outputs ?? []).map(x => [x.OutputKey, x.OutputValue]));
  const database: DatabaseBinding = outputs.DatabaseBindingState === "bound" ? { state: "bound", projectRef: outputs.ExpectedSupabaseProjectRef, readinessEvidence: outputs.DatabaseReadinessEvidence } : { state: "unbound" };
  if (/^fl-(test|prod)$/.test(raw.StackName) && !["bound", "unbound"].includes(outputs.DatabaseBindingState)) throw new Error("Application binding metadata is missing.");
  return { name: raw.StackName, id: raw.StackId, status: raw.StackStatus, tags: Object.fromEntries((raw.Tags ?? []).map(x => [x.Key, x.Value])), outputs, database, runtime: outputs.EnableRuntime === "true", schedules: outputs.EnableScheduledJobs === "true", endpoints: outputs.EndpointBindingState === "resolved" ? "resolved" : "unresolved" };
}
export type TestHold = "all" | "jobs";
export function matchesConcurrency(environment: string, runtime: boolean, purpose: string, reserved: number | undefined, hold?: TestHold): boolean {
  if (hold && (environment !== "test" || !runtime)) return false;
  if (!runtime || hold === "all" || (hold === "jobs" && purpose !== "api")) return reserved === 0;
  return reserved === undefined || (Number.isInteger(reserved) && reserved > 0);
}
export function createTargetProbe(target: RebuildTarget, aws: AwsCommand, hold?: TestHold): TargetProbe {
  const environment = target.identity.environment, prefix = `fl-${environment}`;
  return {
    source: async () => ({ commit: (await exec("git", ["rev-parse", "HEAD"], { windowsHide: true })).stdout.trim(), clean: !(await exec("git", ["status", "--porcelain=v1", "--untracked-files=all"], { windowsHide: true })).stdout.trim() }),
    async protectedStack(id, region) {
      const raw = (await aws<{ Stacks: RawStack[] }>("cloudformation", "describe-stacks", ["--stack-name", id], region)).Stacks[0];
      if (raw.StackId !== id || !["CREATE_COMPLETE", "UPDATE_COMPLETE", "UPDATE_ROLLBACK_COMPLETE"].includes(raw.StackStatus)) throw new Error("Protected stack is missing or unstable.");
      const template = (await aws<{ TemplateBody: unknown }>("cloudformation", "get-template", ["--stack-name", id, "--template-stage", "Original"], region)).TemplateBody;
      return createHash("sha256").update(canonical({ stack: raw, template: typeof template === "string" ? parseTemplate(template) : template })).digest("hex");
    },
    distributions: async () => (await aws<{ DistributionList: { Items?: { ARN: string }[] } }>("cloudfront", "list-distributions")).DistributionList.Items?.map(item => item.ARN) ?? [],
    caller: async () => { const value = await aws<{ Account: string; Arn: string }>("sts", "get-caller-identity"); return { accountId: value.Account, arn: value.Arn }; },
    branch: async () => (await exec("git", ["branch", "--show-current"], { windowsHide: true })).stdout.trim(),
    stack: async (name, region) => {
      try { return observeStack((await aws<{ Stacks: RawStack[] }>("cloudformation", "describe-stacks", ["--stack-name", name], region)).Stacks[0]); }
      catch (error) { if (error instanceof Error && error.message === "STACK_NOT_FOUND") return null; throw error; }
    },
    collisions: async (prefix, region) => {
      // Enumerate untagged as well as tagged controllable names. Unknown names are never adopted.
      const global = region === target.appRegion;
      const [functions, tables, buckets, roles, groups, apis, controls, headers] = await Promise.all([
        aws<{ Functions: { FunctionName: string }[] }>("lambda", "list-functions", [], region),
        aws<{ TableNames: string[] }>("dynamodb", "list-tables", [], region),
        global ? aws<{ Buckets: { Name: string }[] }>("s3api", "list-buckets", [], region) : { Buckets: [] },
        global ? aws<{ Roles: { RoleName: string; Arn: string }[] }>("iam", "list-roles", [], region) : { Roles: [] },
        aws<{ ScheduleGroups: { Name: string }[] }>("scheduler", "list-schedule-groups", [], region),
        aws<{ Items: { ApiId: string; Name: string }[] }>("apigatewayv2", "get-apis", [], region),
        global ? aws<{ OriginAccessControlList: { Items?: { Id: string; Name: string }[] } }>("cloudfront", "list-origin-access-controls", [], region) : { OriginAccessControlList: { Items: [] } },
        global ? aws<{ ResponseHeadersPolicyList: { Items?: { ResponseHeadersPolicy: { Id: string; ResponseHeadersPolicyConfig: { Name: string } } }[] } }>("cloudfront", "list-response-headers-policies", ["--type", "custom"], region) : { ResponseHeadersPolicyList: { Items: [] } }
      ]);
      const candidates: { name: string; id: string; type: string; arn?: string }[] = [
        ...functions.Functions.map(x => ({ name: x.FunctionName, id: x.FunctionName, type: "AWS::Lambda::Function" })),
        ...tables.TableNames.map(x => ({ name: x, id: x, type: "AWS::DynamoDB::Table" })),
        ...buckets.Buckets.map(x => ({ name: x.Name, id: x.Name, type: "AWS::S3::Bucket" })),
        ...roles.Roles.map(x => ({ name: x.RoleName, id: x.RoleName, type: "AWS::IAM::Role", arn: x.Arn })),
        ...groups.ScheduleGroups.map(x => ({ name: x.Name, id: x.Name, type: "AWS::Scheduler::ScheduleGroup" })),
        ...apis.Items.map(x => ({ name: x.Name, id: x.ApiId, type: "AWS::ApiGatewayV2::Api" })),
        ...(controls.OriginAccessControlList.Items ?? []).map(x => ({ name: x.Name, id: x.Id, type: "AWS::CloudFront::OriginAccessControl" })),
        ...(headers.ResponseHeadersPolicyList.Items ?? []).map(x => ({ name: x.ResponseHeadersPolicy.ResponseHeadersPolicyConfig.Name, id: x.ResponseHeadersPolicy.Id, type: "AWS::CloudFront::ResponseHeadersPolicy" }))
      ].filter(x => x.name === prefix || x.name.startsWith(prefix + "-"));
      const logs = await aws<{ logGroups: { logGroupName: string }[] }>("logs", "describe-log-groups", ["--log-group-name-prefix", `/aws/lambda/${prefix}-`], region);
      candidates.push(...logs.logGroups.map(x => ({ name: x.logGroupName, id: x.logGroupName, type: "AWS::Logs::LogGroup" })));
      const resourceGroups = await aws<{ GroupIdentifiers: { GroupName: string }[] }>("resource-groups", "list-groups", [], region);
      candidates.push(...resourceGroups.GroupIdentifiers.filter(x => x.GroupName === prefix || x.GroupName.startsWith(prefix + "-")).map(x => ({ name: x.GroupName, id: x.GroupName, type: "AWS::ResourceGroups::Group" })));
      const owners = new Map<string, string>();
      // Ownership is AWS stack membership, never just a name or matching project tag.
      for (const stack of [`${prefix}-delivery`, prefix]) {
        try {
          const raw = (await aws<{ Stacks: RawStack[] }>("cloudformation", "describe-stacks", ["--stack-name", stack], region)).Stacks[0];
          const members = await aws<{ StackResourceSummaries: { PhysicalResourceId?: string; ResourceType: string }[] }>("cloudformation", "list-stack-resources", ["--stack-name", raw.StackId], region);
          for (const member of members.StackResourceSummaries) if (member.PhysicalResourceId) owners.set(`${member.ResourceType}:${member.PhysicalResourceId}`, raw.StackId);
        } catch (error) { if (!(error instanceof Error && error.message === "STACK_NOT_FOUND")) throw error; }
      }
      return candidates.map(item => ({ name: item.name, type: item.type, arn: item.arn, stackId: owners.get(`${item.type}:${item.id}`) }));
    },
    async runtimeState(stack, desired) {
      const raw = (await aws<{ Stacks: RawStack[] }>("cloudformation", "describe-stacks", ["--stack-name", stack.id])).Stacks[0];
      const parameters = Object.fromEntries((raw.Parameters ?? []).map(p => [p.ParameterKey, p.ParameterValue]));
      const sourceProfile = JSON.parse(await readFile(environment === "test" ? "infra/aws/parameters.test.json" : "infra/aws/parameters.prod.example.json", "utf8")) as Record<string, string>;
      const dynamic = new Set(["DatabaseBindingState", "EndpointBindingState", "EnableRuntime", "EnableScheduledJobs", "DomainMode"]);
      for (const [key, value] of Object.entries(sourceProfile)) if (key in parameters && !dynamic.has(key) && parameters[key] !== value) throw new Error("Live stack parameters differ from the committed source profile.");
      const expected = { EnvironmentName: environment, DomainMode: desired.domainMode, DatabaseBindingState: stack.database.state, EndpointBindingState: stack.endpoints, EnableRuntime: String(stack.runtime), EnableScheduledJobs: String(stack.schedules) };
      for (const [key, value] of Object.entries(expected)) if (parameters[key] !== value) throw new Error("Live stack parameters differ from binding/hold metadata.");
      if (stack.runtime !== desired.enableRuntime || stack.schedules !== desired.enableScheduledJobs || stack.endpoints !== desired.endpointBindingState) throw new Error("Live runtime state differs from the independently approved target.");
      if (stack.database.state === "bound" && (parameters.ExpectedSupabaseProjectRef !== stack.database.projectRef || parameters.DatabaseReadinessEvidence !== stack.database.readinessEvidence)) throw new Error("Live database parameters differ from binding evidence.");
      const endpoints = stack.endpoints === "resolved" ? resolveNewEndpoints(desired, stack.outputs) : undefined;
      if (endpoints && (parameters.BoundWebOrigin !== endpoints.web || parameters.BoundApiOrigin !== endpoints.api || parameters.BoundStorageOrigin !== endpoints.storage)) throw new Error("Live endpoint parameters differ from observed new outputs.");
      const sourceTemplate = parseTemplate(await readFile("infra/aws/template.yaml", "utf8"));
      for (const purpose of Object.keys(runtimeFunctionIds)) {
        const name = `${prefix}-${purpose}`;
        const config = await aws<{ Environment?: { Variables?: Record<string, string> }; Role: string; State: string; LastUpdateStatus: string }>("lambda", "get-function-configuration", ["--function-name", name]);
        const concurrency = await aws<{ ReservedConcurrentExecutions?: number }>("lambda", "get-function-concurrency", ["--function-name", name]);
        if (!matchesConcurrency(environment, stack.runtime, purpose, concurrency.ReservedConcurrentExecutions, hold) || config.State !== "Active" || config.LastUpdateStatus !== "Successful") throw new Error("Live Lambda concurrency/readiness differs from the approved hold.");
        const env = config.Environment?.Variables ?? {};
        const account = stack.id.split(":")[4];
        assertLambdaEnvironment(env, resolveLambdaEnvironment(sourceTemplate, runtimeFunctionIds[purpose], parameters, account, target.appRegion));
        if (config.Role !== `arn:aws:iam::${account}:role/${prefix}-${purpose === "api" ? "api" : "jobs"}-role` || purpose === "api" && env.AUTH_TABLE_NAME !== `${prefix}-auth`) throw new Error("Live Lambda role/auth target drifted.");
        if (env.PROJECT_ID !== "family-ledger" || env.RESOURCE_PREFIX !== "fl" || env.ENVIRONMENT_NAME !== environment || env.DATABASE_BINDING_STATE !== stack.database.state || env.ENABLE_RUNTIME !== String(stack.runtime) || env.ENDPOINT_BINDING_STATE !== stack.endpoints) throw new Error("Live Lambda identity/binding configuration drifted.");
        if (stack.database.state === "unbound") {
          if (env.SUPABASE_URL || env.SUPABASE_URL_PARAM || env.SUPABASE_SECRET_KEY_SSM_PARAM || env.EXPECTED_SUPABASE_PROJECT_REF) throw new Error("Unbound Lambda contains database connection references.");
        } else {
          if (env.EXPECTED_SUPABASE_PROJECT_REF !== stack.database.projectRef || env.SUPABASE_URL_PARAM !== `/fl/${environment}/secrets/supabase/url` || env.SUPABASE_SECRET_KEY_SSM_PARAM !== `/fl/${environment}/secrets/supabase/service-key`) throw new Error("Live database references drifted.");
          if (env.SUPABASE_URL) assertSupabaseProject(env.SUPABASE_URL, stack.database.projectRef);
        }
        if (purpose === "api" && (env.ALLOWED_ORIGIN ?? "") !== (endpoints?.web ?? "")) throw new Error("Live API origin drifted.");
      }
      const schedules = await aws<{ Schedules: { Name: string; State: string }[] }>("scheduler", "list-schedules", ["--group-name", `${prefix}-jobs`]);
      const expectedNames = ["update-fx-rates", "update-prices", "fundrock-nav", "portfolio-snapshots", "backup-ledger-data"].map(p => `${prefix}-${p}`);
      if (schedules.Schedules.length !== expectedNames.length || schedules.Schedules.some(s => !expectedNames.includes(s.Name) || s.State !== (stack.schedules ? "ENABLED" : "DISABLED"))) throw new Error("Live schedules differ from the approved activation state.");
      const arns = Object.fromEntries(Object.entries({ UpdateFxRatesFunction: "update-fx-rates", UpdatePricesFunction: "update-prices", GeneratePortfolioSnapshotsFunction: "portfolio-snapshots", BackupLedgerDataFunction: "backup-ledger-data" }).map(([key, value]) => [key, `arn:aws:lambda:${target.appRegion}:${stack.id.split(":")[4]}:function:${prefix}-${value}`]));
      arns.SchedulerExecutionRole = `arn:aws:iam::${stack.id.split(":")[4]}:role/${prefix}-scheduler-role`;
      for (const resource of Object.values(sourceTemplate.Resources as Record<string, JsonObject>)) if (resource.Type === "AWS::Scheduler::Schedule") {
        const expected = resolveSchedule(resource.Properties, { ...parameters, JobsScheduleGroup: `${prefix}-jobs` }, arns) as JsonObject;
        const live = await aws<JsonObject>("scheduler", "get-schedule", ["--group-name", `${prefix}-jobs`, "--name", String(expected.Name)]);
        assertLiveSchedule(expected, live);
      }
      const api = await aws<{ CorsConfiguration?: { AllowOrigins?: string[] } }>("apigatewayv2", "get-api", ["--api-id", stack.outputs.HttpApiId]);
      if (JSON.stringify(api.CorsConfiguration?.AllowOrigins ?? []) !== JSON.stringify(endpoints ? [endpoints.web] : [])) throw new Error("Live API CORS origin drifted.");
      if (endpoints) {
        const cors = await aws<{ CORSRules: { AllowedOrigins: string[] }[] }>("s3api", "get-bucket-cors", ["--bucket", stack.outputs.StatementBucketName]);
        if (cors.CORSRules.length !== 1 || canonical(cors.CORSRules[0].AllowedOrigins) !== canonical([endpoints.web])) throw new Error("Live storage CORS origin drifted.");
        const policy = await aws<{ ResponseHeadersPolicy: { ResponseHeadersPolicyConfig: { SecurityHeadersConfig: { ContentSecurityPolicy: { ContentSecurityPolicy: string } } } } }>("cloudfront", "get-response-headers-policy", ["--id", stack.outputs.HeadersPolicyId]);
        const resources = sourceTemplate.Resources as Record<string, { Properties: { ResponseHeadersPolicyConfig: { SecurityHeadersConfig: { ContentSecurityPolicy: { ContentSecurityPolicy: { "Fn::If": [string, { "Fn::Sub": string }, string] } } } } } }>;
        const csp = resources.WebSecurityHeadersPolicy.Properties.ResponseHeadersPolicyConfig.SecurityHeadersConfig.ContentSecurityPolicy.ContentSecurityPolicy["Fn::If"][1]["Fn::Sub"].replaceAll("${BoundApiOrigin}", endpoints.api).replaceAll("${BoundStorageOrigin}", endpoints.storage);
        if (policy.ResponseHeadersPolicy.ResponseHeadersPolicyConfig.SecurityHeadersConfig.ContentSecurityPolicy.ContentSecurityPolicy !== csp) throw new Error("Live CSP differs from the approved new endpoints.");
      }
    }
  };
}
export async function readOperatorInputs(targetFile: string, expectationsFile: string): Promise<{ target: RebuildTarget; expectations: InfrastructureExpectations }> {
  const { parseTarget } = await import("./target");
  return { target: parseTarget(JSON.parse(await readFile(targetFile, "utf8"))), expectations: JSON.parse(await readFile(expectationsFile, "utf8")) as InfrastructureExpectations };
}
interface RawChangeSet { ChangeSetId: string; StackId: string; StackName: string; ChangeSetName?: string; Status: string; ExecutionStatus?: string; StatusReason?: string; NextToken?: string; Parameters?: { ParameterKey: string; ParameterValue: string }[]; Tags?: { Key: string; Value: string }[]; Capabilities?: string[]; OnStackFailure?: string; Changes?: { ResourceChange?: { LogicalResourceId: string; ResourceType: string; Action: ResourceChange["action"]; Replacement?: ResourceChange["replacement"]; PhysicalResourceId?: string; Details?: { Target?: { Name?: string } }[] } }[] }
interface ProvisioningReceipt { stack: string; stackId: string; changeSetId: string; kind: "CREATE" | "UPDATE"; tags: Record<string, string>; executed: boolean; completed: boolean }
interface ProvisioningAdapterOptions { directory?: string; stateTransport?: ParameterTransport; pause?: (ms: number) => Promise<void>; applicationReview?: ApplicationReview; probe?: TargetProbe }
const quiescentStackStates = new Set(["CREATE_COMPLETE", "CREATE_FAILED", "ROLLBACK_COMPLETE", "ROLLBACK_FAILED", "UPDATE_COMPLETE", "UPDATE_FAILED", "UPDATE_ROLLBACK_COMPLETE", "UPDATE_ROLLBACK_FAILED"]);
export function createProvisioningDependencies(target: RebuildTarget, expected: InfrastructureExpectations, aws: AwsCommand, operation: string, attempt: string, bootstrapParameters: Record<string, string>, proof: VerifiedInfrastructureTarget, options: ProvisioningAdapterOptions = {}): ProvisioningDependencies {
  if (!/^[a-zA-Z0-9-]{8,80}$/.test(attempt) || !["bootstrap", "application", "endpoint-bindings", "delivery-bindings", "code-release"].includes(operation)) throw new Error("Invalid operation or attempt identity.");
  const context = verifiedContext(proof, operation as InfrastructureStage | BoundStage);
  const environment = target.identity.environment, prefix = `fl-${environment}`;
  if (canonical(context.target) !== canonical(target) || canonical(context.expectations) !== canonical(expected)) throw new Error("Runtime inputs differ from the independently verified target.");
  const probe = options.probe ?? createTargetProbe(target, aws);
  const application = operation === "application" ? validateApplicationReview(options.applicationReview, target, expected, attempt) : undefined;
  const heldUpdate = operation === "endpoint-bindings" || operation === "delivery-bindings";
  const directory = options.directory ?? resolve(".local/fl-rebuild/operations", environment, attempt);
  const previews = new Map<Preview, ProvisioningReceipt>(), receipts: ProvisioningReceipt[] = [];
  const updates = new Map<ProvisioningReceipt, { template: JsonObject; parameters: Record<string,string>; tags: Record<string,string>; changes?: RawChangeSet["Changes"] }>();
  const wait = options.pause ?? pause;
  let unknownCreate = false;
  let claimed = false, applicationAccepted = false;
  let applicationRequest: JsonObject | undefined, applicationTemplate: JsonObject | undefined, applicationPackageFile: string | undefined, applicationRequestFile: string | undefined;
  async function authorize(stage: string) { if (stage !== operation || process.env.GITHUB_ACTIONS === "true") throw new Error("This operator operation has no explicit matching authorization."); await assertProdPreparationSource(target, expected, probe); }
  async function journal(entry: Record<string, unknown>) {
    if ((application || heldUpdate) && !claimed) throw new Error("Preparation evidence directory is not exclusively owned by this invocation.");
    await mkdir(directory, { recursive: true });
    await appendFile(resolve(directory, "journal.jsonl"), JSON.stringify({ ...entry, attempt }) + "\n", { flush: true });
  }
  function assertStack(raw: RawStack, receipt: ProvisioningReceipt) {
    const tags = Object.fromEntries((raw.Tags ?? []).map(x => [x.Key, x.Value]));
    if (raw.StackId !== receipt.stackId || raw.StackName !== receipt.stack || Object.entries(receipt.tags).some(([key, value]) => tags[key] !== value)) throw new Error("New attempt stack identity or ownership drifted.");
  }
  function assertChangeSet(change: RawChangeSet, receipt: ProvisioningReceipt) {
    if (change.ChangeSetId !== receipt.changeSetId || change.StackId !== receipt.stackId) throw new Error("Change-set identity readback differs from the new attempt.");
  }
  function assertPriorOperationsComplete() {
    if (unknownCreate || receipts.some(receipt => !receipt.completed)) throw new Error("An incomplete new operation blocks further packaging or previews.");
  }
  async function describeChangeSet(id: string): Promise<RawChangeSet> {
    const first = await aws<RawChangeSet>("cloudformation", "describe-change-set", ["--change-set-name", id]);
    if (!application && !heldUpdate) return first;
    const result = structuredClone(first), tokens = new Set<string>();
    while (result.NextToken) {
      const token = result.NextToken;
      if (tokens.has(token)) throw new Error("Repeated application change-set page token.");
      tokens.add(token);
      const page = await aws<RawChangeSet>("cloudformation", "describe-change-set", ["--change-set-name", id, "--next-token", token]);
      if (page.ChangeSetId !== first.ChangeSetId || page.StackId !== first.StackId || page.Status !== first.Status || page.ExecutionStatus !== first.ExecutionStatus) throw new Error("Application change-set pagination identity/state drifted.");
      result.Changes = [...result.Changes ?? [], ...page.Changes ?? []]; result.NextToken = page.NextToken;
    }
    return result;
  }
  async function assertApplicationRemote(change: RawChangeSet, receipt: ProvisioningReceipt): Promise<void> {
    if (!application || !applicationRequest || !applicationTemplate) throw new Error("The exact application request/template is not frozen.");
    await assertApplicationPackage(application, applicationTemplate);
    assertApplicationEqual(change.ChangeSetName, applicationRequest.ChangeSetName, "Application change-set name drifted.");
    assertApplicationEqual(change.StackName, prefix, "Application stack name drifted.");
    const pairs = (rows: readonly JsonObject[] | undefined, key: string, value: string): JsonObject => {
      if (!rows || new Set(rows.map(r=>r[key])).size !== rows.length) throw new Error("Missing/duplicate application request metadata.");
      return Object.fromEntries(rows.map(r=>[String(r[key]),r[value]]));
    };
    assertApplicationEqual(pairs(change.Parameters, "ParameterKey", "ParameterValue"), application.parameters, "Application parameters drifted.");
    assertApplicationEqual(pairs(change.Tags, "Key", "Value"), application.tags, "Application tags drifted.");
    assertApplicationEqual(change.Capabilities?.slice().sort(), ["CAPABILITY_AUTO_EXPAND", "CAPABILITY_NAMED_IAM"], "Application capabilities drifted.");
    if (change.OnStackFailure !== "DO_NOTHING") throw new Error("Application CREATE failure policy drifted.");
    assertApplicationChanges((change.Changes ?? []).map(({ ResourceChange: c })=> {
      if (!c) throw new Error("Unknown application change.");
      return { logicalId: c.LogicalResourceId, type: c.ResourceType, action: c.Action, replacement: c.Replacement ?? "False", physicalId: c.PhysicalResourceId };
    }), application.members);
    const original = await aws<{ TemplateBody: unknown }>("cloudformation", "get-template", ["--stack-name", receipt.stackId, "--change-set-name", receipt.changeSetId, "--template-stage", "Original"]);
    assertApplicationTemplate(original.TemplateBody, applicationTemplate);
    const raw = (await aws<{ Stacks: RawStack[] }>("cloudformation", "describe-stacks", ["--stack-name", receipt.stackId])).Stacks[0];
    assertStack(raw, receipt);
    // A fresh REVIEW_IN_PROGRESS stack need not expose its pending execution role yet.
    if (raw.RoleARN && raw.RoleARN !== applicationRequest.RoleARN) throw new Error("Application CloudFormation execution role drifted.");
  }
  async function verifyUpdateRequest(change: RawChangeSet, receipt: ProvisioningReceipt): Promise<void> {
    const frozen = updates.get(receipt);
    if (!frozen || !change.Parameters || !change.Tags) throw new Error("Inspected UPDATE metadata is incomplete.");
    if (new Set(change.Parameters.map(p=>p.ParameterKey)).size !== change.Parameters.length || new Set(change.Tags.map(p=>p.Key)).size !== change.Tags.length) throw new Error("UPDATE metadata contains duplicate keys.");
    assertApplicationEqual(Object.fromEntries(change.Parameters.map(p=>[p.ParameterKey,p.ParameterValue])), frozen.parameters, "UPDATE parameters drifted before execution.");
    assertApplicationEqual(Object.fromEntries(change.Tags.map(p=>[p.Key,p.Value])), frozen.tags, "UPDATE tags drifted before execution.");
    assertApplicationEqual(change.Changes, frozen.changes, "UPDATE resource changes drifted before execution.");
    const original = await aws<{ TemplateBody: unknown }>("cloudformation", "get-template", ["--stack-name", receipt.stackId, "--change-set-name", receipt.changeSetId, "--template-stage", "Original"]);
    assertApplicationTemplate(original.TemplateBody, frozen.template);
  }
  async function isQuiescent(): Promise<boolean> {
    if (unknownCreate) return false;
    for (const receipt of receipts) {
      const change = await aws<RawChangeSet>("cloudformation", "describe-change-set", ["--change-set-name", receipt.changeSetId]);
      if (change.ChangeSetId !== receipt.changeSetId || change.StackId !== receipt.stackId || !["CREATE_COMPLETE", "FAILED"].includes(change.Status)) return false;
      const executionStates = receipt.executed ? ["EXECUTE_COMPLETE", "EXECUTE_FAILED"] : ["AVAILABLE", "UNAVAILABLE"];
      if (!executionStates.includes(change.ExecutionStatus ?? "")) return false;
      const raw = (await aws<{ Stacks: RawStack[] }>("cloudformation", "describe-stacks", ["--stack-name", receipt.stackId])).Stacks[0];
      assertStack(raw, receipt);
      if (receipt.executed && raw.ChangeSetId !== receipt.changeSetId) return false;
      if (!quiescentStackStates.has(raw.StackStatus) && !(raw.StackStatus === "REVIEW_IN_PROGRESS" && !receipt.executed)) return false;
    }
    return true;
  }
  return {
    attempt, bootstrapParameters, authorize, applicationParameters: application ? structuredClone(application.parameters) : undefined,
    async lock() {
      if (application || heldUpdate) {
        if (application) await assertReviewedApplicationSource(application);
        await mkdir(resolve(directory, ".."), { recursive: true });
        await mkdir(directory); // Exclusive: a failed attempt is never implicitly resumed/reused.
        claimed = true;
      }
      const unlock = await acquireNewLock(proof, options.stateTransport ?? createStateTransport(proof), `${operation}:${attempt}`);
      return async () => {
        if (application && !applicationAccepted) throw new Error("Preparation acceptance is incomplete; owner lock retained.");
        let safe: boolean;
        // Settlement failures retain the lock without logging raw AWS causes.
        try { safe = await isQuiescent(); } catch { safe = false; }
        await journal({ stage: operation, status: safe ? "quiescent-lock-release-checkpoint" : "lock-retained-reconcile-before-retry", stacks: receipts.map(r => ({ stackId: r.stackId, changeSetId: r.changeSetId })) });
        if (!safe) throw new Error("New attempt outcome is active or unknown; its lock was retained for reconciliation.");
        await unlock();
      };
    },
    async revalidate() { if (!proof) throw new Error("An operation-specific target proof is required before mutation."); await verifyInfrastructureTarget(target, expected, probe, operation as InfrastructureStage); },
    journal,
    async package(input) {
      await authorize(operation);
      assertPriorOperationsComplete();
      if (input.artifactBucket !== `${prefix}-artifacts-${expected.accountId}-${target.appRegion}`) throw new Error("Artifact bucket differs from the approved new target.");
      await mkdir(directory, { recursive: true });
      if (operation === "endpoint-bindings") {
        const owner = expected.ownedStacks.find(s=>s.name === prefix);
        if (!owner) throw new Error("Endpoint preparation requires the exact owned application.");
        const original = (await aws<{ TemplateBody: string | JsonObject }>("cloudformation", "get-template", ["--stack-name", owner.id, "--template-stage", "Original"])).TemplateBody;
        const template = typeof original === "string" ? parseTemplate(original) : original;
        assertScopedPackage({ attempt: owner.attempt, target, expectations: expected }, template, parseTemplate(await readFile("infra/aws/template.yaml", "utf8")));
        const path = resolve(directory, "owned-application-template.json");
        await writeFile(path, JSON.stringify(template), { flag: "wx", flush: true });
        return path;
      }
      const built = await buildLambdaArtifacts(application ? resolve(directory, "build") : undefined), packaged = resolve(directory, "packaged.yaml");
      await packageSam(["--template-file", built, "--s3-bucket", input.artifactBucket, "--s3-prefix", `prepared/${attempt}`, "--output-template-file", packaged, "--region", target.appRegion], !!application);
      if (application) await assertApplicationPackage(application, parseTemplate(await readFile(packaged, "utf8")));
      return packaged;
    },
    async preview(input) {
      await authorize(operation);
      assertPriorOperationsComplete();
      const intendedAttempt = input.kind === "CREATE" ? attempt : expected.ownedStacks.find(s => s.name === input.stack)?.attempt;
      const requiredTags = { Project: "family-ledger", Environment: environment, Deployment: prefix, ProvisioningAttempt: intendedAttempt };
      if (![prefix, `${prefix}-delivery`].includes(input.stack) || !intendedAttempt || Object.entries(requiredTags).some(([key, value]) => input.tags[key] !== value)) throw new Error("Preview identity or attempt tags differ from the approved new deployment.");
      const body = await readFile(input.template, "utf8");
      let template = parseTemplate(body);
      if (application) {
        if (!claimed || input.stack !== prefix || input.kind !== "CREATE") throw new Error("Only this exclusively owned fresh application CREATE is allowed.");
        assertApplicationEqual(input.parameters, application.parameters, "Application request parameters differ from review.");
        assertApplicationEqual(input.tags, application.tags, "Application request tags differ from review.");
        await assertApplicationPackage(application, template);
      }
      if (JSON.stringify(template).includes("/family-ledger/") || JSON.stringify(template).includes("family-ledger-${EnvironmentName}")) throw new Error("Packaged template contains a legacy reference.");
      await mkdir(directory, { recursive: true });
      const parameters = Object.entries(input.parameters).map(([ParameterKey, ParameterValue]) => ({ ParameterKey, ParameterValue }));
      let updateParameters: Record<string,string> = {};
      if (input.kind === "UPDATE") {
        const owner = expected.ownedStacks.find(s=>s.name===input.stack);
        if (!owner) throw new Error("UPDATE requires independently owned stack identity.");
        const current = await aws<{ Stacks: { Parameters: { ParameterKey: string; ParameterValue: string }[] }[] }>("cloudformation", "describe-stacks", ["--stack-name", owner.id]);
        updateParameters = { ...Object.fromEntries(current.Stacks[0].Parameters.map(p=>[p.ParameterKey,p.ParameterValue])), ...input.parameters };
        if (heldUpdate && input.stack === `${prefix}-delivery`) {
          const original = (await aws<{ TemplateBody: unknown }>("cloudformation", "get-template", ["--stack-name", owner.id, "--template-stage", "Original"])).TemplateBody;
          assertApplicationTemplate(original, template);
          template = typeof original === "string" ? parseTemplate(original) : original as JsonObject;
        }
        for (const value of current.Stacks[0].Parameters) if (!(value.ParameterKey in input.parameters)) parameters.push({ ParameterKey: value.ParameterKey, UsePreviousValue: true } as unknown as typeof parameters[number]);
      }
      let executionRole: string | undefined;
      if (input.stack === prefix) {
        const delivery = observeStack((await aws<{ Stacks: RawStack[] }>("cloudformation", "describe-stacks", ["--stack-name", `${prefix}-delivery`])).Stacks[0]);
        executionRole = delivery.outputs.ProvisioningRoleArn;
        if (executionRole !== `arn:aws:iam::${expected.accountId}:role/${prefix}-provisioning-role`) throw new Error("Application preparation requires the exact new provisioning execution role.");
      }
      const transport = application ? { TemplateURL: await uploadApplicationTemplate(application, template, aws, directory, journal) } : heldUpdate && input.stack === prefix ? { TemplateURL: await uploadPreparationTemplate({ attempt, target, expectations: expected }, template, aws, directory, journal) } : { TemplateBody: JSON.stringify(template) };
      const request = { StackName: input.stack, ChangeSetName: `${operation}-${attempt}-${input.stack}`, ChangeSetType: input.kind, OnStackFailure: input.kind === "CREATE" ? "DO_NOTHING" : undefined, RoleARN: executionRole, ...transport, Parameters: parameters, Tags: Object.entries(input.tags).map(([Key, Value]) => ({ Key, Value })), Capabilities: ["CAPABILITY_NAMED_IAM", "CAPABILITY_AUTO_EXPAND"] };
      if (application) { applicationRequest = structuredClone(request); applicationTemplate = structuredClone(template); applicationPackageFile = input.template; }
      const path = resolve(directory, `change-request-${randomUUID()}.json`);
      await writeFile(path, JSON.stringify(request), { flag: "wx", flush: true });
      if (application) applicationRequestFile = path;
      await journal({ stage: operation, stack: input.stack, changeSetName: request.ChangeSetName, requestSha256: createHash("sha256").update(JSON.stringify(request)).digest("hex"), status: "change-set-create-intent" });
      unknownCreate = true;
      if (application) assertApplicationEqual(JSON.parse(await readFile(path, "utf8")), applicationRequest, "Frozen application request file drifted before creation.");
      const created = await aws<{ Id: string; StackId: string }>("cloudformation", "create-change-set", ["--cli-input-json", `file://${path}`]);
      const arnRoot = `arn:aws:cloudformation:${target.appRegion}:${expected.accountId}:`;
      const stackPrefix = `${arnRoot}stack/${input.stack}/`, changePrefix = `${arnRoot}changeSet/${request.ChangeSetName}/`;
      if (!created.StackId?.startsWith(stackPrefix) || !/^[A-Za-z0-9-]+$/.test(created.StackId.slice(stackPrefix.length)) || !created.Id?.startsWith(changePrefix) || !/^[A-Za-z0-9-]+$/.test(created.Id.slice(changePrefix.length)) || input.kind === "UPDATE" && !expected.ownedStacks.some(s => s.id === created.StackId && s.name === input.stack)) throw new Error("New change-set receipt differs from the intended stack/account/region.");
      const receipt: ProvisioningReceipt = { stack: input.stack, stackId: created.StackId, changeSetId: created.Id, kind: input.kind, tags: { ...input.tags }, executed: false, completed: false };
      await journal({ stage: operation, stack: input.stack, stackId: created.StackId, changeSetId: created.Id, status: "change-set-created" });
      receipts.push(receipt);
      if (heldUpdate) updates.set(receipt, { template, parameters: updateParameters, tags: { ...input.tags } });
      unknownCreate = false;
      let result: RawChangeSet | undefined;
      for (let n = 0; n < 120; n++) {
        result = await describeChangeSet(created.Id);
        assertChangeSet(result, receipt);
        if (result.Status === "CREATE_COMPLETE") break;
        if (result.Status === "FAILED") throw new Error("New stack preview failed; inspect only the new attempt.");
        await wait(3000);
      }
      if (!result || result.Status !== "CREATE_COMPLETE" || !result.Changes?.length) throw new Error("New stack preview did not complete.");
      if (operation === "endpoint-bindings" && input.stack === prefix) assertEndpointReferenceChanges(result.Changes);
      if (application) await assertApplicationRemote(result, receipt);
      if (heldUpdate) { updates.get(receipt)!.changes = structuredClone(result.Changes); await verifyUpdateRequest(result, receipt); }
      const preview: Preview = { id: created.Id, stack: input.stack, kind: input.kind, templateDigest: createHash("sha256").update(body).digest("hex"), changes: result.Changes.map(({ ResourceChange: c }) => {
        if (!c) throw new Error("Unknown change-set entry.");
        return { logicalId: c.LogicalResourceId, type: c.ResourceType, action: c.Action, replacement: c.Replacement ?? "False", physicalId: c.PhysicalResourceId, properties: c.Details?.map(d => d.Target?.Name ?? "") };
      }) };
      previews.set(preview, receipt);
      return preview;
    },
    async execute(preview) {
      await authorize(operation);
      const receipt = previews.get(preview);
      if (!receipt || receipt.changeSetId !== preview.id || receipt.executed) throw new Error("Only the exact inspected new change set may execute once.");
      const ready = await describeChangeSet(receipt.changeSetId);
      assertChangeSet(ready, receipt);
      if (ready.Status !== "CREATE_COMPLETE" || ready.ExecutionStatus !== "AVAILABLE") throw new Error("The exact reviewed change set is no longer executable.");
      if (heldUpdate) await verifyUpdateRequest(ready, receipt);
      if (application) {
        assertApplicationEqual(JSON.parse(await readFile(applicationRequestFile!, "utf8")), applicationRequest, "Frozen application request file drifted before execution.");
        assertApplicationEqual(preview.templateDigest, createHash("sha256").update(await readFile(applicationPackageFile!)).digest("hex"), "Packaged file drifted after preview.");
        await assertApplicationRemote(ready, receipt);
      }
      const path = resolve(directory, `execute-request-${randomUUID()}.json`);
      await writeFile(path, JSON.stringify({ ChangeSetName: receipt.changeSetId, StackName: receipt.stackId, RetainExceptOnCreate: false }), { flag: "wx", flush: true });
      await journal({ stage: operation, stackId: receipt.stackId, changeSetId: receipt.changeSetId, status: "change-set-execute-intent" });
      receipt.executed = true;
      await aws("cloudformation", "execute-change-set", ["--cli-input-json", `file://${path}`]);
      for (let n = 0; n < 400; n++) {
        const change = await aws<RawChangeSet>("cloudformation", "describe-change-set", ["--change-set-name", receipt.changeSetId]);
        assertChangeSet(change, receipt);
        const raw = (await aws<{ Stacks: RawStack[] }>("cloudformation", "describe-stacks", ["--stack-name", receipt.stackId])).Stacks[0];
        assertStack(raw, receipt);
        if (change.Status !== "CREATE_COMPLETE" || !["AVAILABLE", "EXECUTE_IN_PROGRESS", "EXECUTE_COMPLETE"].includes(change.ExecutionStatus ?? "")) throw new Error("New change-set execution failed or became unavailable; reconcile before retry.");
        const correlated = raw.ChangeSetId === receipt.changeSetId;
        if (change.ExecutionStatus === "EXECUTE_COMPLETE" && correlated && raw.StackStatus === `${receipt.kind}_COMPLETE`) {
          await journal({ stage: operation, stackId: receipt.stackId, changeSetId: receipt.changeSetId, stackStatus: raw.StackStatus, status: "change-set-execution-complete" });
          receipt.completed = true;
          return;
        }
        if (correlated && quiescentStackStates.has(raw.StackStatus) && raw.StackStatus !== `${receipt.kind}_COMPLETE`) throw new Error("New stack failed; operator reconciliation is required.");
        await wait(3000);
      }
      throw new Error("New stack completion timed out; no cleanup or fallback was performed.");
    },
    async readStack(name) {
      const receipt = receipts.find(r => r.stack === name);
      if (!receipt?.completed) throw new Error("No completed durable stack receipt exists for this attempt.");
      const raw = (await aws<{ Stacks: RawStack[] }>("cloudformation", "describe-stacks", ["--stack-name", receipt.stackId])).Stacks[0];
      assertStack(raw, receipt);
      if (raw.ChangeSetId !== receipt.changeSetId || raw.StackStatus !== `${receipt.kind}_COMPLETE`) throw new Error("Completed stack readback no longer matches this change set.");
      const observed = observeStack(raw);
      await assertProtectedStacks(target, expected, probe);
      if (heldUpdate) {
        const submitted = updates.get(receipt);
        if (!submitted) throw new Error("Missing inspected UPDATE request.");
        const original = await aws<{ TemplateBody: unknown }>("cloudformation", "get-template", ["--stack-name", receipt.stackId, "--template-stage", "Original"]);
        assertApplicationTemplate(original.TemplateBody, submitted.template);
        assertApplicationEqual(Object.fromEntries((raw.Parameters??[]).map(p=>[p.ParameterKey,p.ParameterValue])), submitted.parameters, "Updated parameters differ from the exact inspected request.");
        if (name === prefix) {
          if (observed.endpoints !== "resolved" || observed.runtime || observed.schedules || observed.database.state !== "unbound") throw new Error("Endpoint acceptance holds failed.");
          await createTargetProbe(target, aws).runtimeState(observed, { ...target, endpointBindingState: "resolved" });
        }
        const delivery = context.stacks.find(s=>s.name === `${prefix}-delivery`)!;
        const deliveryRaw = (await aws<{ Stacks: RawStack[] }>("cloudformation", "describe-stacks", ["--stack-name", delivery.id])).Stacks[0];
        const deliveryTemplate = (await aws<{ TemplateBody: string | JsonObject }>("cloudformation", "get-template", ["--stack-name", delivery.id, "--template-stage", "Original"])).TemplateBody;
        const outputs = Object.fromEntries((deliveryRaw.Outputs??[]).map(p=>[p.OutputKey,p.OutputValue]));
        await verifyDeliveryPolicies(typeof deliveryTemplate === "string" ? parseTemplate(deliveryTemplate) : deliveryTemplate, Object.fromEntries((deliveryRaw.Parameters??[]).map(p=>[p.ParameterKey,p.ParameterValue])), outputs, expected.accountId, target.appRegion, aws);
        await journal({ stage: operation, stackId: receipt.stackId, status: "preparation-acceptance-complete", outputs: observed.outputs });
        applicationAccepted = true;
      }
      if (application) {
        if (!applicationTemplate || raw.RoleARN !== applicationRequest?.RoleARN) throw new Error("Application acceptance lacks the frozen template/execution role.");
        const members: Record<string, string> = {}, resources: JsonObject[] = [], tokens = new Set<string>();
        let next: string | undefined;
        do {
          const page = await aws<{ NextToken?: string; StackResourceSummaries: { LogicalResourceId: string; ResourceType: string; PhysicalResourceId?: string; ResourceStatus: string }[] }>("cloudformation", "list-stack-resources", ["--stack-name", receipt.stackId, ...next ? ["--next-token", next] : []]);
          for (const member of page.StackResourceSummaries) {
            if (Object.hasOwn(members, member.LogicalResourceId) || !member.PhysicalResourceId || member.ResourceStatus !== "CREATE_COMPLETE") throw new Error("Application member readback is incomplete or duplicated.");
            members[member.LogicalResourceId] = member.ResourceType;
            resources.push(member);
          }
          next = page.NextToken;
          if (next && tokens.has(next)) throw new Error("Repeated application member page token.");
          if (next) tokens.add(next);
        } while (next);
        assertApplicationEqual(members, application.members, "Created application membership differs from review.");
        const original = await aws<{ TemplateBody: unknown }>("cloudformation", "get-template", ["--stack-name", receipt.stackId, "--template-stage", "Original"]);
        assertApplicationTemplate(original.TemplateBody, applicationTemplate);
        const probe = createTargetProbe(target, aws);
        await probe.runtimeState(observed, target);
        resolveNewEndpoints(target, observed.outputs);
        const protectedDistributions = (await probe.distributions()).filter(arn=>arn !== `arn:aws:cloudfront::${expected.accountId}:distribution/${observed.outputs.WebDistributionId}`);
        assertApplicationEqual(protectedDistributions.sort(), [...expected.existingCloudFrontDistributionArns].sort(), "Protected distribution inventory drifted during application creation.");
        await journal({ stage: "application", stackId: receipt.stackId, changeSetId: receipt.changeSetId, resources, outputs: observed.outputs, status: "application-acceptance-complete" });
        applicationAccepted = true;
      }
      return { id: observed.id, outputs: observed.outputs, tags: observed.tags, status: observed.status };
    }
  };
}
export function templateResources(template: JsonObject) { return template.Resources as Record<string, JsonObject>; }
