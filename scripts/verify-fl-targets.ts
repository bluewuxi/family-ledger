import assert from "node:assert/strict";
import { fixtureExpectations, fixtureProbe, fixtureTarget, fixtureStack } from "./fl-rebuild/fixtures";
import { normalizeRoleArn, verifyInfrastructureTarget, verifyBoundTarget, verifiedContext, type BoundExpectations, type DatabaseHandoff } from "./fl-rebuild/target";
import * as databaseRuntime from "../packages/shared/src/runtimeDatabase";
import { createTargetProbe, createProvisioningDependencies, type AwsCommand } from "./fl-rebuild/aws";
import { bindNewTestDatabase } from "./fl-rebuild/bind-database";
import { verifyDatabaseBindingCompletion } from "./fl-rebuild/database-binding-verification";
import { verifyProdPreparation } from "./fl-rebuild/prod-verification";
import { verifyProdRelease } from "./fl-rebuild/prod-release-verification";
const { resolveRuntimeDatabase } = databaseRuntime;

async function main() {
await verifyProdPreparation();
await verifyProdRelease();
// An absent implementation must fail as an assertion, before any transport exists.
const identity = await import("../packages/shared/src/resourceIdentity").catch(() => null);
assert.ok(identity, "The isolated resource identity implementation is required");
const test = { projectId: "family-ledger", resourcePrefix: "fl", environment: "test" } as const;
assert.equal(identity.resourceName(test, "api"), "fl-test-api");
assert.equal(identity.parameterName(test, "secrets", ["supabase", "service-key"]), "/fl/test/secrets/supabase/service-key");
assert.equal(identity.resourceTags(test, "api").Deployment, "fl-test");
assert.throws(() => identity.assertRuntimeParameter("/family-ledger/test_supabase_secret_key", test));
for (const purpose of ["", "../api", "API", "a".repeat(70), "api/other"]) assert.throws(() => identity.resourceName(test, purpose));
assert.equal(identity.resourceName({ ...test, environment: "prod" }, "auth"), "fl-prod-auth");
assert.throws(() => identity.assertSupabaseProject("https://oldproject.supabase.co", "newproject"));
assert.throws(() => identity.assertSupabaseProject("https://newproject.supabase.co@evil.invalid", "newproject"));
const proof = await verifyInfrastructureTarget(fixtureTarget, fixtureExpectations, fixtureProbe(), "bootstrap");
assert.equal(verifiedContext(proof).target.database.state, "unbound");
assert.throws(() => verifiedContext({} as typeof proof));
assert.throws(() => normalizeRoleArn("arn:aws:sts::000000000000:assumed-role/fl-test-operator/a/evil"));
for (const change of [{ branch: "test" }, { appRegion: "us-east-2" }, { domainMode: "custom" }, { enableRuntime: true }, { enableScheduledJobs: true }]) await assert.rejects(() => verifyInfrastructureTarget({ ...fixtureTarget, ...change } as typeof fixtureTarget, fixtureExpectations, fixtureProbe(), "bootstrap"));
await assert.rejects(() => verifyInfrastructureTarget(fixtureTarget, { ...fixtureExpectations, accountId: "111111111111" }, fixtureProbe(), "bootstrap"));
await assert.rejects(() => verifyInfrastructureTarget(fixtureTarget, fixtureExpectations, fixtureProbe([fixtureStack("fl-test")]), "bootstrap"));
await assert.rejects(() => verifyInfrastructureTarget(fixtureTarget, fixtureExpectations, { ...fixtureProbe(), collisions: async () => [{ name: "fl-test-auth" }] }, "bootstrap"));
const operatorName = "fl-test-bootstrap-operator-role", operatorArn = `arn:aws:iam::000000000000:role/${operatorName}`;
const operatorExpected = { ...fixtureExpectations, roleArn: operatorArn };
const operatorProbe = { ...fixtureProbe(), caller: async () => ({ accountId: "000000000000", arn: `arn:aws:sts::000000000000:assumed-role/${operatorName}/fixture-session` }), collisions: async () => [{ name: operatorName, type: "AWS::IAM::Role", arn: operatorArn }] };
await verifyInfrastructureTarget(fixtureTarget, operatorExpected, operatorProbe, "bootstrap");
for (const collision of [
  { name: operatorName, type: "AWS::Lambda::Function", arn: operatorArn },
  { name: operatorName, type: "AWS::IAM::Role", arn: "arn:aws:iam::111111111111:role/fl-test-bootstrap-operator-role" },
  { name: "fl-test-other-operator-role", type: "AWS::IAM::Role", arn: operatorArn },
  { name: operatorName, type: "AWS::IAM::Role" }
]) await assert.rejects(() => verifyInfrastructureTarget(fixtureTarget, operatorExpected, { ...operatorProbe, collisions: async () => [collision] }, "bootstrap"), /unowned/);
await assert.rejects(() => verifyInfrastructureTarget(fixtureTarget, fixtureExpectations, operatorProbe, "bootstrap"), /caller/);
await assert.rejects(() => verifyInfrastructureTarget(fixtureTarget, fixtureExpectations, { ...fixtureProbe(), distributions: async () => [] }, "bootstrap"));
let reads = 0;
const env = { PROJECT_ID: "family-ledger", RESOURCE_PREFIX: "fl", ENVIRONMENT_NAME: "test", DATABASE_BINDING_STATE: "bound", ENDPOINT_BINDING_STATE: "resolved", ENABLE_RUNTIME: "true", EXPECTED_SUPABASE_PROJECT_REF: "newproject", SUPABASE_URL: "https://newproject.supabase.co", SUPABASE_URL_PARAM: "/fl/test/secrets/supabase/url", SUPABASE_SECRET_KEY_SSM_PARAM: "/fl/test/secrets/supabase/service-key" };
const read = async (name: string) => { reads++; return name.endsWith("/url") ? "https://newproject.supabase.co" : "synthetic-secret-sentinel"; };
for (const change of [{ DATABASE_BINDING_STATE: "unbound" }, { SUPABASE_URL: "https://oldproject.supabase.co" }, { SUPABASE_URL_PARAM: "/family-ledger/test_url" }, { SUPABASE_SECRET_KEY_SSM_PARAM: "/fl/prod/secrets/supabase/service-key" }]) {
  reads = 0;
  await assert.rejects(() => resolveRuntimeDatabase({ ...env, ...change }, read));
  assert.equal(reads, 0, "Invalid targets must fail before any secret resolution");
}
assert.equal((await resolveRuntimeDatabase({ ...env, SUPABASE_URL: "" }, read)).supabaseUrl, "https://newproject.supabase.co");
const handoff: DatabaseHandoff = { projectRef: "newproject", apiUrl: "https://newproject.supabase.co", host: "aws-1-ap-southeast-2.pooler.supabase.com", user: "postgres.newproject", database: "postgres", port: 5432, backup: { identity: "synthetic-backup", capturedAt: "2026-12-04T00:00:00Z", sha256: "a".repeat(64), format: 10 }, schemaEvidence: "fixture-schema", restoreEvidence: "fixture-restore", identityEvidence: "fixture-identities", leaseEvidence: "fixture-leases", dependencies: { auth: "pending", tradingSecrets: "pending", attachments: "pending", versions: "pending" } };
const stacks = [fixtureStack("fl-test"), fixtureStack("fl-test-delivery")];
const expectations: BoundExpectations = { ...fixtureExpectations, ownedStacks: stacks.map(s => ({ name: s.name, id: s.id, attempt: "fixture-attempt" })), originalProjectRef: "oldproject", handoff };
const bound = { ...fixtureTarget, database: { state: "bound", projectRef: "newproject", readinessEvidence: "fixture-restore" } } as const;
const binding = await verifyBoundTarget(bound, expectations, fixtureProbe(stacks), "database-binding");
assert.throws(() => verifiedContext(binding, "code-release"));
await assert.rejects(() => verifyBoundTarget(bound, expectations, fixtureProbe(stacks), "code-release"));
for (const change of [{ projectRef: "oldproject" }, { user: "postgres.oldproject" }, { restoreEvidence: "" }, { port: 1234 }]) await assert.rejects(() => verifyBoundTarget(bound, { ...expectations, handoff: { ...handoff, ...change } as DatabaseHandoff }, fixtureProbe(stacks), "database-binding"));
await assert.rejects(() => verifyBoundTarget(bound, { ...expectations, originalProjectRef: "" }, fixtureProbe(stacks), "database-binding"), "Missing original-project metadata must never waive the forbidden-project check");
assert.equal(typeof databaseRuntime.runtimeAuthTableName, "function", "Authentication must validate readiness before creating a real store");
assert.throws(() => databaseRuntime.runtimeAuthTableName({ ...env, AUTH_TABLE_NAME: "family-ledger-test-auth" }));
assert.throws(() => databaseRuntime.runtimeAuthTableName({ ...env, DATABASE_BINDING_STATE: "unbound", AUTH_TABLE_NAME: "fl-test-auth" }));
assert.equal(databaseRuntime.runtimeAuthTableName({ ...env, AUTH_TABLE_NAME: "fl-test-auth" }), "fl-test-auth");
const storageEnv = { ...env, EXPECTED_AWS_ACCOUNT_ID: "000000000000", AWS_REGION: "ap-southeast-2", STATEMENT_BUCKET_NAME: "fl-test-attachments-000000000000-ap-southeast-2" };
assert.equal(databaseRuntime.runtimeBucketName(storageEnv, "attachments"), "fl-test-attachments-000000000000-ap-southeast-2");
assert.throws(() => databaseRuntime.runtimeBucketName({ ...storageEnv, STATEMENT_BUCKET_NAME: "legacy-statement-bucket" }, "attachments"));
assert.throws(() => databaseRuntime.runtimeJobFunction({ ...env, UPDATE_PRICES_FUNCTION_NAME: "family-ledger-test-update-prices" }, "update-prices"));
const journal: unknown[] = [], credentials = { url: handoff.apiUrl, serviceKey: "synthetic-secret-sentinel" };
let boundUpdates = 0;
const failed = await bindNewTestDatabase(binding, { authorize: async () => {}, lock: async () => async () => { journal.push("unlocked"); }, revalidate: async () => { journal.push("revalidated"); }, credentials: async () => credentials, createSecure: async () => { throw new Error("synthetic-secret-sentinel"); }, updateHeldBinding: async () => { boundUpdates++; }, readBinding: async () => ({ projectRef: "newproject", evidence: "fixture-restore", held: true, schedulesDisabled: true }), journal: async entry => { journal.push(entry); } }).catch(error => error as Error);
assert(failed instanceof Error);
assert(!failed.message.includes("synthetic-secret-sentinel"));
assert(!JSON.stringify(journal).includes("synthetic-secret-sentinel"));
assert.equal(boundUpdates, 0);
assert.equal(credentials.serviceKey, "");
assert.equal(journal[0], "revalidated");
assert(!journal.includes("unlocked"), "Incomplete credential creation must retain the owner lock");
for (const outcome of ["success", "revalidate", "credentials", "second-secret", "update", "readback", "acceptance-journal", "failure-journal"] as const) {
  let unlocked = false, writes = 0;
  const secret = { url: handoff.apiUrl, serviceKey: "synthetic-secret-sentinel" }, records: unknown[] = [];
  const run = () => bindNewTestDatabase(binding, {
    authorize: async()=>{}, lock: async()=>async()=>{unlocked=true;},
    revalidate: async()=>{if(outcome === "revalidate")throw new Error("synthetic-secret-sentinel");},
    credentials: async()=>{if(outcome === "credentials")throw new Error("synthetic-secret-sentinel");return secret;},
    createSecure: async()=>{writes++;if(outcome === "second-secret" && writes === 2 || outcome === "failure-journal")throw new Error("synthetic-secret-sentinel");},
    updateHeldBinding: async()=>{if(outcome === "update")throw new Error("synthetic-secret-sentinel");},
    readBinding: async()=>({projectRef:handoff.projectRef,evidence:handoff.restoreEvidence,held:outcome !== "readback",schedulesDisabled:true}),
    journal: async entry=>{records.push(entry);if(outcome === "acceptance-journal" && entry.status === "bound-runtime-held" || outcome === "failure-journal" && entry.phase === "database-binding")throw new Error("synthetic-secret-sentinel");}
  });
  if(outcome === "success")await run();else await assert.rejects(run, error=>error instanceof Error && !error.message.includes("synthetic-secret-sentinel"));
  assert.equal(unlocked,outcome === "success",`${outcome}: only durably accepted binding releases its lock`);
  if(outcome !== "revalidate" && outcome !== "credentials")assert.equal(secret.serviceKey,"");
  assert(!JSON.stringify(records).includes("synthetic-secret-sentinel"));
}

const appStackId = stacks[0].id;
let omitApiOwner = false;
// ListOriginAccessControls returns flat OriginAccessControlSummary items, unlike GetOriginAccessControl.
let oacItems: { Id: string; Name: string; Description: string; SigningProtocol: string; SigningBehavior: string; OriginAccessControlOriginType: string }[] | undefined = [
  { Id: "new-oac-id", Name: "fl-test-web-oac", Description: "Synthetic owned OAC", SigningProtocol: "sigv4", SigningBehavior: "always", OriginAccessControlOriginType: "s3" },
  { Id: "existing-oac-id", Name: "unrelated-web-oac", Description: "Synthetic existing OAC", SigningProtocol: "sigv4", SigningBehavior: "always", OriginAccessControlOriginType: "s3" }
];
const syntheticAws = (async (service: string, operation: string, args: readonly string[] = [], region = "ap-southeast-2") => {
  const primary = region === "ap-southeast-2";
  if (operation === "list-functions") return { Functions: primary ? [{ FunctionName: "fl-test-api" }] : [] };
  if (operation === "list-tables") return { TableNames: [] };
  if (operation === "list-buckets") return { Buckets: [{ Name: "fl-test-web-fixture" }] };
  if (operation === "list-roles") return { Roles: [{ RoleName: "fl-test-api-role", Arn: "arn:aws:iam::000000000000:role/fl-test-api-role" }, { RoleName: operatorName, Arn: operatorArn }] };
  if (operation === "list-schedule-groups") return { ScheduleGroups: [] };
  if (operation === "list-groups") return { GroupIdentifiers: [] };
  if (operation === "list-distributions") return { DistributionList: { Items: [{ ARN: "arn:aws:cloudfront::000000000000:distribution/LEGACYFIXTURE" }] } };
  if (operation === "get-apis") return { Items: primary ? [{ Name: "fl-test-api", ApiId: "new-api-id" }] : [] };
  if (operation === "list-origin-access-controls") return { OriginAccessControlList: { Marker: "", MaxItems: 100, IsTruncated: false, Quantity: oacItems?.length ?? 0, Items: oacItems } };
  if (operation === "list-response-headers-policies") return { ResponseHeadersPolicyList: { Items: [{ ResponseHeadersPolicy: { Id: "new-policy-id", ResponseHeadersPolicyConfig: { Name: "fl-test-web-security-headers" } } }] } };
  if (operation === "describe-log-groups") return { logGroups: primary ? [{ logGroupName: "/aws/lambda/fl-test-api" }] : [] };
  if (service === "cloudformation" && operation === "describe-stacks") {
    if (!primary || args[1] !== "fl-test") throw new Error("STACK_NOT_FOUND");
    return { Stacks: [{ StackId: appStackId }] };
  }
  if (operation === "list-stack-resources") return { StackResourceSummaries: [
    ["AWS::Lambda::Function", "fl-test-api"], ["AWS::S3::Bucket", "fl-test-web-fixture"], ["AWS::IAM::Role", "fl-test-api-role"], ["AWS::CloudFront::OriginAccessControl", "new-oac-id"], ["AWS::CloudFront::ResponseHeadersPolicy", "new-policy-id"], ["AWS::Logs::LogGroup", "/aws/lambda/fl-test-api"], ...omitApiOwner ? [] : [["AWS::ApiGatewayV2::Api", "new-api-id"]]
  ].map(([ResourceType, PhysicalResourceId]) => ({ ResourceType, PhysicalResourceId })) };
  throw new Error(`Unexpected synthetic request: ${service}/${operation}`);
}) as AwsCommand;
const actualProbe = createTargetProbe(fixtureTarget, syntheticAws);
assert.deepEqual(await actualProbe.distributions(), ["arn:aws:cloudfront::000000000000:distribution/LEGACYFIXTURE"]);
assert((await actualProbe.collisions("fl-test", "ap-southeast-2")).filter(item => item.name !== operatorName).every(item => item.stackId === appStackId));
assert.deepEqual((await actualProbe.collisions("fl-test", "ap-southeast-2")).find(item => item.name === operatorName), { name: operatorName, type: "AWS::IAM::Role", arn: operatorArn, stackId: undefined }, "Only IAM role inventory carries the exact operator ARN");
assert((await actualProbe.collisions("fl-test", "ap-southeast-2")).some(item => item.name === "fl-test-web-oac" && item.stackId === appStackId), "A flat OAC summary must retain its typed stack ownership");
oacItems.push({ ...oacItems[0], Id: "unowned-oac-id", Name: "fl-test-unowned-oac" });
assert((await actualProbe.collisions("fl-test", "ap-southeast-2")).some(item => item.name === "fl-test-unowned-oac" && !item.stackId), "An unowned flat OAC summary must remain a collision");
oacItems = undefined;
assert(!(await actualProbe.collisions("fl-test", "ap-southeast-2")).some(item => item.name.includes("oac")), "An empty OAC list can omit Items");
assert.deepEqual(await actualProbe.collisions("fl-test", "us-east-1"), [], "Global names are correlated in their owning application region");
omitApiOwner = true;
assert((await actualProbe.collisions("fl-test", "ap-southeast-2")).some(item => item.name === "fl-test-api" && !item.stackId), "An API name must never inherit Lambda ownership");
let requestCalls = 0;
const requestAws = (async () => { requestCalls++; throw new Error("Missing review must fail before any AWS request."); }) as AwsCommand;
const requestExpected = { ...fixtureExpectations, ownedStacks: [{ name: stacks[1].name, id: stacks[1].id, attempt: "fixture-attempt" }] };
const requestProof = await verifyInfrastructureTarget(fixtureTarget, requestExpected, fixtureProbe([stacks[1]]), "application");
assert.throws(() => createProvisioningDependencies(fixtureTarget, requestExpected, requestAws, "application", "fixture-request", {}, requestProof), /reviewed application CREATE input/);
assert.equal(requestCalls, 0, "Missing application review must not reach AWS or create an evidence directory");
const driftCalls: string[] = [];
const driftAws = (async (_service: string, operation: string) => {
  driftCalls.push(operation);
  if (operation === "describe-stacks") return { Stacks: [{ Parameters: Object.entries({ EnvironmentName: "test", DomainMode: "generated", DatabaseBindingState: "unbound", EndpointBindingState: "unresolved", EnableRuntime: "false", EnableScheduledJobs: "false" }).map(([ParameterKey, ParameterValue]) => ({ ParameterKey, ParameterValue })) }] };
  if (operation === "get-function-configuration") return { State: "Active", LastUpdateStatus: "Successful", Role: "arn:aws:iam::000000000000:role/fl-test-api-role", Environment: { Variables: { PROJECT_ID: "family-ledger", RESOURCE_PREFIX: "fl", ENVIRONMENT_NAME: "test", DATABASE_BINDING_STATE: "unbound", ENABLE_RUNTIME: "false", ENDPOINT_BINDING_STATE: "unresolved", AUTH_TABLE_NAME: "fl-test-auth" } } };
  if (operation === "get-function-concurrency") return { ReservedConcurrentExecutions: 1 };
  throw new Error("Runtime drift must fail before further requests.");
}) as AwsCommand;
await assert.rejects(() => createTargetProbe(fixtureTarget, driftAws).runtimeState(stacks[0], fixtureTarget), /concurrency/);
assert.deepEqual(driftCalls, ["describe-stacks", "get-function-configuration", "get-function-concurrency"]);
await verifyDatabaseBindingCompletion();
console.log("FL identity and database binding safety checks passed.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
