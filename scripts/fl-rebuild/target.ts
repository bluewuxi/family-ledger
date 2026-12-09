import { assertFlIdentity, assertSupabaseProject, type FlIdentity } from "../../packages/shared/src/resourceIdentity";

export type InfrastructureStage = "bootstrap" | "application" | "endpoint-bindings" | "delivery-bindings";
export type BoundStage = "database-binding" | "runtime-activation" | "code-release";
export type DatabaseBinding = { state: "unbound" } | { state: "bound"; projectRef: string; readinessEvidence: string };
export interface RebuildTarget {
  identity: FlIdentity;
  appRegion: string;
  certificateRegion: "us-east-1";
  branch: string;
  domainMode: "generated" | "custom";
  endpointBindingState: "unresolved" | "resolved";
  database: DatabaseBinding;
  enableRuntime: boolean;
  enableScheduledJobs: boolean;
}
export interface OwnedStack { name: string; id: string; attempt: string }
export interface InfrastructureExpectations {
  accountId: string;
  roleArn: string;
  branch: string;
  environment: "test" | "prod";
  appRegion: string;
  certificateRegion: "us-east-1";
  ownedStacks: readonly OwnedStack[];
  sharedReadOnlyArns: readonly string[];
  existingCloudFrontDistributionArns: readonly string[];
  sourceCommit?: string;
  protectedStacks?: readonly { name: string; id: string; region: string; sha256: string }[];
}
export interface DatabaseHandoff {
  projectRef: string;
  apiUrl: string;
  host: string;
  user: string;
  database: "postgres";
  port: 5432 | 6543;
  backup: { identity: string; capturedAt: string; sha256: string; format: number };
  schemaEvidence: string;
  restoreEvidence: string;
  identityEvidence: string;
  leaseEvidence: string;
  dependencies: { auth: "pending" | "ready"; tradingSecrets: "pending" | "ready"; attachments: "pending" | "ready"; versions: "pending" | "ready" };
}
export interface BoundExpectations extends InfrastructureExpectations {
  originalProjectRef: string;
  handoff: DatabaseHandoff;
  originalProjectAuthorization?: string;
}
export interface StackObservation {
  name: string; id: string; status: string; tags: Record<string, string>;
  runtime: boolean; schedules: boolean; database: DatabaseBinding; endpoints: "unresolved" | "resolved";
  outputs: Record<string, string>;
}
export interface TargetProbe {
  source?(): Promise<{ commit: string; clean: boolean }>;
  protectedStack?(id: string, region: string): Promise<string>;
  caller(): Promise<{ accountId: string; arn: string }>;
  branch(): Promise<string>;
  stack(name: string, region: string): Promise<StackObservation | null>;
  collisions(prefix: string, region: string): Promise<readonly { stackId?: string; name: string; type?: string; arn?: string }[]>;
  runtimeState(stack: StackObservation, target: RebuildTarget): Promise<void>;
  distributions(): Promise<readonly string[]>;
}
declare const verifiedBrand: unique symbol;
export interface VerifiedInfrastructureTarget { readonly [verifiedBrand]: "infrastructure" }
export interface VerifiedBoundTarget<S extends BoundStage> extends VerifiedInfrastructureTarget { readonly stage: S }
interface VerifiedContext { target: RebuildTarget; expectations: InfrastructureExpectations; stage: InfrastructureStage | BoundStage; stacks: readonly StackObservation[]; handoff?: DatabaseHandoff }
const contexts = new WeakMap<object, VerifiedContext>();
export function verifiedContext(value: VerifiedInfrastructureTarget, stage?: InfrastructureStage | BoundStage): Readonly<VerifiedContext> {
  const context = contexts.get(value);
  if (!context || stage && context.stage !== stage) throw new Error("A fresh stage-specific target proof is required.");
  return context;
}
function freeze<T>(value: T): T {
  if (value && typeof value === "object") { for (const child of Object.values(value)) freeze(child); Object.freeze(value); }
  return value;
}
export function stackNames(target: RebuildTarget) {
  assertFlIdentity(target.identity);
  const root = `fl-${target.identity.environment}`;
  return { application: root, bootstrap: `${root}-delivery`, certificates: `${root}-certificates` };
}
export function finalDomains(environment: "test" | "prod") {
  return environment === "test" ? { web: "https://test-fund.kidrawer.com", api: "https://test-fund-api.kidrawer.com" } : { web: "https://fund.kidrawer.com", api: "https://fund-api.kidrawer.com" };
}
export function parseTarget(value: unknown): RebuildTarget {
  if (!value || typeof value !== "object") throw new Error("An explicit rebuild target is required.");
  const target = structuredClone(value) as RebuildTarget;
  assertFlIdentity(target.identity);
  if (!/^[a-z]{2}-[a-z]+-\d$/.test(target.appRegion) || target.certificateRegion !== "us-east-1" || !["generated", "custom"].includes(target.domainMode) || !["unresolved", "resolved"].includes(target.endpointBindingState) || typeof target.branch !== "string" || typeof target.enableRuntime !== "boolean" || typeof target.enableScheduledJobs !== "boolean") throw new Error("Invalid rebuild target metadata.");
  if (!target.database || !["bound", "unbound"].includes(target.database.state)) throw new Error("Explicit database binding state is required.");
  if (target.database.state === "unbound" && (Object.keys(target.database).length !== 1 || target.enableRuntime || target.enableScheduledJobs)) throw new Error("Unbound targets must omit database values and hold runtime and schedules.");
  if (target.endpointBindingState !== "resolved" && target.enableRuntime || target.enableScheduledJobs && !target.enableRuntime) throw new Error("Runtime and endpoint holds are inconsistent.");
  if (target.database.state === "bound" && (!/^[a-z0-9]{8,40}$/.test(target.database.projectRef) || !target.database.readinessEvidence?.trim())) throw new Error("Database readiness evidence is required.");
  return target;
}
export function normalizeRoleArn(arn: string): string {
  const assumed = /^arn:(aws(?:-cn|-us-gov)?):sts::(\d{12}):assumed-role\/([A-Za-z0-9+=,.@_-]{1,64})\/([A-Za-z0-9+=,.@_-]{2,64})$/.exec(arn);
  if (assumed) return `arn:${assumed[1]}:iam::${assumed[2]}:role/${assumed[3]}`;
  if (/^arn:aws(?:-cn|-us-gov)?:iam::\d{12}:role\/[A-Za-z0-9+=,.@_-]{1,64}$/.test(arn)) return arn;
  throw new Error("Caller is not the approved deployment role.");
}
export async function assertProdPreparationSource(target: RebuildTarget, expected: InfrastructureExpectations, probe: TargetProbe): Promise<void> {
  if (target.identity.environment !== "prod") return;
  if (target.branch !== "main" || expected.branch !== "main" || !/^[a-f0-9]{40}$/.test(expected.sourceCommit ?? "") || !probe.source) throw new Error("PROD preparation requires an independently accepted main commit.");
  const source = await probe.source();
  if (source.commit !== expected.sourceCommit || !source.clean || await probe.branch() !== "main") throw new Error("PROD preparation source is dirty, changed or outside main.");
}
export async function assertProtectedStacks(target: RebuildTarget, expected: InfrastructureExpectations, probe: TargetProbe): Promise<void> {
  if (target.identity.environment !== "prod") return;
  const stacks = expected.protectedStacks;
  if (!stacks?.some(s => s.name === "fl-test") || !stacks.some(s => s.name === "family-ledger-test") || new Set(stacks.map(s => s.id)).size !== stacks.length || !probe.protectedStack) throw new Error("Independent legacy and new TEST protected stack baselines are required.");
  for (const stack of stacks) {
    if (!/^(fl-test|family-ledger-(test|prod))(-[a-z-]+)?$/.test(stack.name) || ![target.appRegion, target.certificateRegion].includes(stack.region) || !stack.id.startsWith(`arn:aws:cloudformation:${stack.region}:${expected.accountId}:stack/${stack.name}/`) || !/^[a-f0-9]{64}$/.test(stack.sha256) || await probe.protectedStack(stack.id, stack.region) !== stack.sha256) throw new Error("Protected serving/TEST stack baseline drifted or is invalid.");
  }
}
async function inspect(target: RebuildTarget, expected: InfrastructureExpectations, probe: TargetProbe, stage: InfrastructureStage | BoundStage) {
  const codeRelease = stage === "code-release";
  if (!expected || !/^\d{12}$/.test(expected.accountId) || !Array.isArray(expected.ownedStacks) || !Array.isArray(expected.sharedReadOnlyArns) || !Array.isArray(expected.existingCloudFrontDistributionArns) || !expected.existingCloudFrontDistributionArns.length || expected.existingCloudFrontDistributionArns.some(arn => !new RegExp(`^arn:aws:cloudfront::${expected.accountId}:distribution/[A-Z0-9]+$`).test(arn))) throw new Error("Independent infrastructure expectations and protected existing distributions are required.");
  if (target.identity.environment !== expected.environment || target.branch !== expected.branch || target.appRegion !== expected.appRegion || target.certificateRegion !== expected.certificateRegion) throw new Error("Target differs from independent expectations.");
  const environment = target.identity.environment, prefix = `fl-${environment}`;
  if (environment === "test" && target.branch !== (codeRelease ? "test" : "codex/fl-test-rebuild") || environment === "prod" && target.branch !== "main") throw new Error("Checkout is outside the approved TEST release or preparation branch.");
  if (!codeRelease) {
    await assertProdPreparationSource(target, expected, probe);
    await assertProtectedStacks(target, expected, probe);
  }
  if (target.domainMode !== (codeRelease ? "custom" : "generated")) throw new Error("Domain mode differs from the accepted release or preparation stage.");
  const caller = await probe.caller();
  if (caller.accountId !== expected.accountId || normalizeRoleArn(caller.arn) !== expected.roleArn || !expected.roleArn.startsWith(`arn:aws:iam::${expected.accountId}:role/${prefix}-`)) throw new Error("AWS caller differs from independent expectations.");
  if (await probe.branch() !== expected.branch) throw new Error("Checkout differs from the approved branch.");
  const names = stackNames(target);
  const stacks: StackObservation[] = [];
  for (const name of [names.bootstrap, names.application, names.certificates]) {
    const stack = await probe.stack(name, name === names.certificates ? target.certificateRegion : target.appRegion);
    const owner = expected.ownedStacks.find(s => s.name === name);
    if (!stack) { if (owner) throw new Error("Recorded owned stack is missing."); continue; }
    if (!owner || owner.id !== stack.id || !owner.attempt || stack.tags.Project !== "family-ledger" || stack.tags.Environment !== environment || stack.tags.Deployment !== prefix || stack.tags.ProvisioningAttempt !== owner.attempt || !stack.id.startsWith(`arn:aws:cloudformation:${name === names.certificates ? target.certificateRegion : target.appRegion}:${expected.accountId}:stack/${name}/`)) throw new Error("Occupied stack has no independently verified ownership.");
    if (!["CREATE_COMPLETE", "UPDATE_COMPLETE"].includes(stack.status) && !(codeRelease && stack.status === "UPDATE_ROLLBACK_COMPLETE")) throw new Error("Interrupted or unstable stack requires operator reconciliation.");
    stacks.push(stack);
  }
  // Creation collision discovery is not a prerequisite for updating code on existing owned resources.
  for (const region of codeRelease ? [] : new Set([target.appRegion, target.certificateRegion])) {
    for (const resource of await probe.collisions(prefix, region)) {
      // This independently approved caller is operator-owned, never adopted into an application stack.
      if (resource.type === "AWS::IAM::Role" && resource.name === `${prefix}-bootstrap-operator-role` && resource.arn === expected.roleArn) continue;
      if (!resource.stackId || !stacks.some(s => s.id === resource.stackId)) throw new Error("An unowned new-name resource blocks provisioning.");
    }
  }
  const app = stacks.find(s => s.name === names.application);
  const ownedDistribution = app?.outputs.WebDistributionId;
  const observedDistributions = codeRelease ? expected.existingCloudFrontDistributionArns : (await probe.distributions()).filter(arn => arn !== `arn:aws:cloudfront::${expected.accountId}:distribution/${ownedDistribution}`);
  if (JSON.stringify([...new Set(observedDistributions)].sort()) !== JSON.stringify([...new Set(expected.existingCloudFrontDistributionArns)].sort())) throw new Error("Existing CloudFront distribution inventory differs from independent protected expectations.");
  if (app) await probe.runtimeState(app, target);
  return stacks;
}
export async function verifyInfrastructureTarget(input: RebuildTarget, expected: InfrastructureExpectations, probe: TargetProbe, stage: InfrastructureStage): Promise<VerifiedInfrastructureTarget> {
  if (!["bootstrap", "application", "endpoint-bindings", "delivery-bindings"].includes(stage)) throw new Error("Unknown preparation stage.");
  const target = parseTarget(input);
  if (target.database.state !== "unbound" || target.enableRuntime || target.enableScheduledJobs) throw new Error("Infrastructure preparation must remain disconnected and held.");
  const expectations = structuredClone(expected);
  const stacks = await inspect(target, expectations, probe, stage);
  if (stacks.some(s => s.runtime || s.schedules || s.database.state !== "unbound")) throw new Error("Observed infrastructure is not held and unbound.");
  const app = stacks.find(s => s.name === stackNames(target).application);
  const delivery = stacks.find(s => s.name === stackNames(target).bootstrap);
  if (stage !== "bootstrap" && !delivery || ["endpoint-bindings", "delivery-bindings"].includes(stage) && !app) throw new Error("Earlier provisioning stage is incomplete.");
  const proof = Object.freeze({}) as VerifiedInfrastructureTarget;
  contexts.set(proof, freeze({ target, expectations, stage, stacks }));
  return proof;
}
export function assertHandoff(handoff: DatabaseHandoff, expected: BoundExpectations): void {
  if (!/^[a-z0-9]{8,40}$/.test(expected.originalProjectRef ?? "")) throw new Error("Independent original-project metadata is required.");
  if (!handoff || handoff.projectRef === expected.originalProjectRef && expected.environment === "test" || expected.environment === "prod" && (handoff.projectRef !== expected.originalProjectRef || !expected.originalProjectAuthorization?.trim())) throw new Error("Database project is forbidden for this environment.");
  assertSupabaseProject(handoff.apiUrl, handoff.projectRef);
  const direct = handoff.host === `db.${handoff.projectRef}.supabase.co` && handoff.user === "postgres" && handoff.port === 5432;
  const pool = /^aws-[0-9]+-[a-z]{2}-[a-z]+-\d\.pooler\.supabase\.com$/.test(handoff.host) && handoff.user === `postgres.${handoff.projectRef}`;
  if ((!direct && !pool) || ![5432, 6543].includes(handoff.port) || handoff.database !== "postgres") throw new Error("Database connection tuple differs from the approved project.");
  if (!handoff.backup?.identity || !Number.isFinite(Date.parse(handoff.backup.capturedAt)) || !/^[a-f0-9]{64}$/.test(handoff.backup.sha256) || (!Number.isInteger(handoff.backup.format) || handoff.backup.format < 1 || handoff.backup.format > 16) || ![handoff.schemaEvidence, handoff.restoreEvidence, handoff.identityEvidence, handoff.leaseEvidence].every(v => typeof v === "string" && v.trim())) throw new Error("Complete restore, schema, identity and lease evidence is required.");
  if (!handoff.dependencies || Object.keys(handoff.dependencies).sort().join(",") !== "attachments,auth,tradingSecrets,versions" || Object.values(handoff.dependencies).some(v => !["pending", "ready"].includes(v))) throw new Error("External dependency status is required.");
}
export async function verifyBoundTarget<S extends BoundStage>(input: RebuildTarget, expected: BoundExpectations, probe: TargetProbe, stage: S): Promise<VerifiedBoundTarget<S>> {
  if (input.identity.environment === "prod") throw new Error("PROD supports disconnected preparation only; bound operations require a separate implementation.");
  return verifyBoundState(input, expected, probe, stage);
}
/** Existing PROD code only; binding, activation and disconnected creation retain separate guards. */
export async function verifyProdCodeRelease(input: RebuildTarget, expected: BoundExpectations, probe: TargetProbe): Promise<VerifiedBoundTarget<"code-release">> {
  if (input.identity.environment !== "prod" || expected.environment !== "prod" || expected.roleArn !== `arn:aws:iam::${expected.accountId}:role/fl-prod-delivery-role`) throw new Error("PROD code release requires its exact dedicated delivery role.");
  await assertProdPreparationSource(input, expected, probe);
  return verifyBoundState(input, expected, probe, "code-release");
}
async function verifyBoundState<S extends BoundStage>(input: RebuildTarget, expected: BoundExpectations, probe: TargetProbe, stage: S): Promise<VerifiedBoundTarget<S>> {
  if (!["database-binding", "runtime-activation", "code-release"].includes(stage)) throw new Error("Unknown bound stage.");
  const target = parseTarget(input), expectations = structuredClone(expected);
  assertHandoff(expectations.handoff, expectations);
  if (target.database.state !== "bound" || target.database.projectRef !== expectations.handoff.projectRef || target.database.readinessEvidence !== expectations.handoff.restoreEvidence) throw new Error("Target has no matching database handoff.");
  const stacks = await inspect(target, expectations, probe, stage);
  const app = stacks.find(s => s.name === stackNames(target).application);
  if (!app || !stacks.some(s => s.name === stackNames(target).bootstrap)) throw new Error("Owned new infrastructure is required.");
  if (stage === "database-binding") {
    if (app.runtime || app.schedules || app.database.state !== "unbound" || target.enableRuntime || target.enableScheduledJobs) throw new Error("Database binding requires held unbound infrastructure.");
  } else {
    if (app.database.state !== "bound" || app.database.projectRef !== expectations.handoff.projectRef || app.database.readinessEvidence !== expectations.handoff.restoreEvidence || app.endpoints !== "resolved" || target.endpointBindingState !== "resolved") throw new Error("Completed database and endpoint binding is required.");
    if (stage === "runtime-activation" && (app.runtime || app.schedules || target.enableRuntime || target.enableScheduledJobs)) throw new Error("Activation requires the held baseline.");
    if (stage === "code-release" && (!app.runtime || !target.enableRuntime || app.schedules !== target.enableScheduledJobs || Object.values(expectations.handoff.dependencies).some(v => v !== "ready"))) throw new Error("Live release requires accepted runtime and external dependencies.");
  }
  const proof = Object.freeze({ stage }) as VerifiedBoundTarget<S>;
  contexts.set(proof, freeze({ target, expectations, stage, stacks, handoff: expectations.handoff }));
  return proof;
}
