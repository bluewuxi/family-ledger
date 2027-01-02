import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canonical, parseTemplate, type JsonObject } from "./deployment-policy";

const template = parseTemplate(readFileSync("infra/aws/template.yaml", "utf8"));
const parameters = template.Parameters as Record<string, JsonObject>;
const bootstrapDefinitions = parseTemplate(readFileSync("infra/aws/rebuild-delivery.yaml", "utf8")).Parameters as Record<string, JsonObject>;
for (const environment of ["test", "prod"]) {
  assert((bootstrapDefinitions.EnvironmentName.AllowedValues as string[]).includes(environment), `Delivery creation must accept ${environment}`);
  assert(new RegExp(`^(?:${bootstrapDefinitions.GithubSubject.AllowedPattern})$`).test(`repo:fixture/project:environment:fl-${environment}`), `Delivery trust must accept the exact ${environment} subject`);
}
assert.equal(parameters.EnableScheduledJobs.Default, "false", "Fresh schedules must start disabled");
assert.equal(parameters.EnableRuntime.Default, "false");
assert.equal(parameters.DatabaseBindingState.Default, "unbound");
assert.equal(parameters.DomainMode.Default, "generated");
const resources = template.Resources as Record<string, JsonObject & { Properties: JsonObject }>;
for (const [id, resource] of Object.entries(resources)) {
  assert(!JSON.stringify(resource).includes("family-ledger-${EnvironmentName}"), `${id} references the legacy deployment`);
  assert(!JSON.stringify(resource).includes("/family-ledger/"), `${id} references legacy parameters`);
  const props = resource.Properties;
  if (["AWS::Serverless::Function"].includes(String(resource.Type))) assert.deepEqual(props.ReservedConcurrentExecutions, { "Fn::If": ["RuntimeEnabled", { Ref: "AWS::NoValue" }, 0] });
  if (String(resource.Type) === "AWS::Scheduler::Schedule") assert.deepEqual(props.GroupName, { Ref: "JobsScheduleGroup" });
  if (/RecordSet|DomainName|ApiMapping|Certificate$/.test(String(resource.Type))) assert.equal(resource.Condition, "CustomDomains");
}
// Resource references must form an acyclic graph; literal origin parameters break both CORS/CSP cycles.
function references(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(references);
  if (!value || typeof value !== "object") return [];
  const obj = value as JsonObject;
  return [...(typeof obj.Ref === "string" ? [obj.Ref] : []), ...(Array.isArray(obj["Fn::GetAtt"]) ? [String(obj["Fn::GetAtt"][0])] : []), ...(typeof obj["Fn::Sub"] === "string" ? [...obj["Fn::Sub"].matchAll(/\$\{([^.}]+)(?:\.[^}]+)?\}/g)].map(m => m[1]) : []), ...Object.values(obj).flatMap(references)];
}
function visit(id: string, path: string[]) {
  assert(!path.includes(id), `Resource dependency cycle: ${[...path, id].join(" -> ")}`);
  for (const dependency of new Set(references(resources[id]))) if (resources[dependency]) visit(dependency, [...path, id]);
}
for (const id of Object.keys(resources)) visit(id, []);
assert.equal(resources.JobsScheduleGroup.DeletionPolicy, "Retain");
assert(!resources.LogRetentionFunction.Properties.ReservedConcurrentExecutions, "The new-log helper must remain callable");
const delivery = parseTemplate(readFileSync("infra/aws/rebuild-delivery.yaml", "utf8")) as { Resources: { ProvisioningRole: { Properties: { Policies: { PolicyDocument: { Statement: { Effect?: string; Action?: string[]; Resource?: unknown; Condition?: unknown }[] } }[] } } } };
const releaseRole = (parseTemplate(readFileSync("infra/aws/rebuild-delivery.yaml", "utf8")).Resources as Record<string, { Properties: { Policies: { PolicyDocument: { Statement: { "Fn::If": [string, { Action: string[]; Resource: unknown; Condition?: unknown }[], unknown] } } }[] } }>).CodeExecutionRole;
const roleReads = releaseRole.Properties.Policies[0].PolicyDocument.Statement["Fn::If"][1].filter(s => s.Action.includes("iam:GetRole"));
assert.equal(roleReads.length, 1, "CloudFormation must read only the existing Lambda execution roles");
assert.deepEqual(roleReads[0].Action, ["iam:GetRole"]);
assert.deepEqual(roleReads[0].Resource, ["api", "jobs", "scheduler"].map(purpose => ({ "Fn::Sub": `arn:${"${AWS::Partition}"}:iam::${"${AWS::AccountId}"}:role/fl-${"${EnvironmentName}"}-${purpose}-role` })));
const releaseStatements = releaseRole.Properties.Policies[0].PolicyDocument.Statement["Fn::If"][1];
const scheduleUpdates = releaseStatements.filter(s => s.Action.includes("scheduler:UpdateSchedule"));
assert.equal(scheduleUpdates.length, 1);
assert.deepEqual(scheduleUpdates[0].Action, ["scheduler:GetSchedule", "scheduler:UpdateSchedule"]);
assert.deepEqual(scheduleUpdates[0].Resource, ["update-fx-rates", "update-prices", "fundrock-nav", "portfolio-snapshots", "backup-ledger-data"].map(name => ({ "Fn::Sub": "arn:${AWS::Partition}:scheduler:${AWS::Region}:${AWS::AccountId}:schedule/fl-${EnvironmentName}-jobs/fl-${EnvironmentName}-" + name })));
const schedulerPass = releaseStatements.filter(s => s.Action.includes("iam:PassRole"));
assert.equal(schedulerPass.length, 1);
assert.deepEqual(schedulerPass[0].Resource, { "Fn::Sub": "arn:${AWS::Partition}:iam::${AWS::AccountId}:role/fl-${EnvironmentName}-scheduler-role" });
assert.deepEqual(schedulerPass[0].Condition, { StringEquals: { "iam:PassedToService": "scheduler.amazonaws.com" } });
assert(!releaseStatements.some(s => s.Action.some(a => /^(scheduler:(Create|Delete)|iam:(Put|Create|Update|Delete))/.test(a))));
let protectedTagDeny = false;
let stageTagCompatibility = 0;
for (const statement of delivery.Resources.ProvisioningRole.Properties.Policies[0].PolicyDocument.Statement) {
  if (statement.Action?.includes("apigateway:TagResource")) {
    stageTagCompatibility++;
    assert.equal(statement.Effect, "Allow");
    assert.deepEqual(statement.Action, ["apigateway:POST", "apigateway:TagResource"]);
    assert.deepEqual(statement.Resource, { "Fn::If": ["ProvisioningBound", { "Fn::Sub": "arn:${AWS::Partition}:apigateway:${AWS::Region}::/apis/${OwnedApiId}/stages" }, { "Fn::Sub": "arn:${AWS::Partition}:apigateway:${AWS::Region}::/apis/*/stages" }] });
    assert.deepEqual(statement.Condition, { StringEquals: { "aws:RequestedRegion": { Ref: "AWS::Region" }, "aws:RequestTag/Project": "family-ledger", "aws:RequestTag/Environment": { Ref: "EnvironmentName" }, "aws:RequestTag/Deployment": { "Fn::Sub": "fl-${EnvironmentName}" } } });
  }
  if (statement.Action?.includes("apigateway:POST")) assert.notEqual(statement.Resource, "*", "API collection/child creation cannot grant writes across existing APIs");
  if (statement.Action?.includes("cloudfront:TagResource")) {
    if (statement.Effect === "Allow") assert(statement.Condition, "Tag-on-create must require the fixed deployment request tags");
    else if (statement.Effect === "Deny") { assert.deepEqual(statement.Resource, { Ref: "ProtectedDistributionArns" }); protectedTagDeny = true; }
  }
}
assert(protectedTagDeny, "Preexisting CloudFront distributions must have an explicit tag-mutation deny");
assert.equal(stageTagCompatibility, 1, "Preserve only the exact region-qualified stage-provider compatibility grant; no global W3037 suppression");

// Phase 2 offline IAM preflight covering both #173 runtime role contracts (candidate policy only; AWS establishes effective access).
type PolicyStatement = { Effect?: string; Action?: string | string[]; Resource?: unknown; Condition?: unknown };
function actionsOf(statement: PolicyStatement): string[] {
  return Array.isArray(statement.Action) ? statement.Action : typeof statement.Action === "string" ? [statement.Action] : [];
}
function resourceList(resource: unknown): unknown[] {
  return Array.isArray(resource) ? resource : resource === undefined ? [] : [resource];
}
function resourceSetEquals(actual: unknown, expected: unknown[]): boolean {
  const norm = (items: unknown[]) => items.map(item => canonical(item)).sort();
  const a = norm(resourceList(actual));
  const b = norm(expected);
  return a.length === b.length && a.every((v, i) => v === b[i]);
}
function assertTestRuntimeRolePolicies(deliveryTemplate: JsonObject): void {
  const res = deliveryTemplate.Resources as Record<string, { Properties: { Policies: { PolicyDocument: { Statement: PolicyStatement[] } }[] } }>;
  const deliveryPolicies = res.TestRuntimeDeliveryRole?.Properties?.Policies ?? [];
  if (deliveryPolicies.length !== 1) throw new Error("TestRuntimeDeliveryRole must contain exactly one inline policy.");
  const deliveryStatements = deliveryPolicies[0]?.PolicyDocument?.Statement ?? [];
  const runtimeS3 = deliveryStatements.find(s => s.Effect === "Allow" && resourceSetEquals(s.Resource, [{ "Fn::Sub": "${ArtifactBucket.Arn}/runtime/*" }]));
  if (!runtimeS3 || !actionsOf(runtimeS3).includes("s3:GetObject") || !actionsOf(runtimeS3).includes("s3:PutObject")) {
    throw new Error("TestRuntimeDeliveryRole missing required runtime template s3:GetObject/s3:PutObject grant.");
  }
  const deliveryPassStatements = deliveryStatements.filter(s => s.Effect === "Allow" && actionsOf(s).includes("iam:PassRole"));
  if (
    deliveryPassStatements.length !== 1 ||
    canonical(deliveryPassStatements[0].Condition) !== canonical({ StringEquals: { "iam:PassedToService": "cloudformation.amazonaws.com" } }) ||
    !resourceSetEquals(deliveryPassStatements[0].Resource, [{ "Fn::GetAtt": ["TestRuntimeExecutionRole", "Arn"] }])
  ) {
    throw new Error("TestRuntimeDeliveryRole missing exact scoped cloudformation iam:PassRole grant for TestRuntimeExecutionRole.");
  }

  const execPolicies = res.TestRuntimeExecutionRole?.Properties?.Policies ?? [];
  if (execPolicies.length !== 1) throw new Error("TestRuntimeExecutionRole must contain exactly one inline policy.");
  const execStatements = execPolicies[0]?.PolicyDocument?.Statement ?? [];
  const execGetRole = execStatements.find(s => s.Effect === "Allow" && actionsOf(s).includes("iam:GetRole"));
  const expectedRoles = ["api", "jobs", "log-retention", "scheduler"].map(p => ({ "Fn::Sub": `arn:\${AWS::Partition}:iam::\${AWS::AccountId}:role/fl-test-${p}-role` }));
  if (!execGetRole || !resourceSetEquals(execGetRole.Resource, expectedRoles)) {
    throw new Error("TestRuntimeExecutionRole missing required iam:GetRole grant on the four TEST roles.");
  }
  const execPassStatements = execStatements.filter(s => s.Effect === "Allow" && actionsOf(s).includes("iam:PassRole"));
  const execLambdaPass = execPassStatements.find(s =>
    canonical(s.Condition) === canonical({ StringEquals: { "iam:PassedToService": "lambda.amazonaws.com" } }),
  );
  const expectedLambdaRoles = ["api", "jobs", "log-retention"].map(p => ({ "Fn::Sub": `arn:\${AWS::Partition}:iam::\${AWS::AccountId}:role/fl-test-${p}-role` }));
  if (!execLambdaPass || !resourceSetEquals(execLambdaPass.Resource, expectedLambdaRoles)) {
    throw new Error("TestRuntimeExecutionRole missing required lambda iam:PassRole grant on the three TEST Lambda roles.");
  }
  const execSchedulerPass = execPassStatements.find(s =>
    canonical(s.Condition) === canonical({ StringEquals: { "iam:PassedToService": "scheduler.amazonaws.com" } }),
  );
  const expectedSchedulerRole = [{ "Fn::Sub": "arn:${AWS::Partition}:iam::${AWS::AccountId}:role/fl-test-scheduler-role" }];
  if (!execSchedulerPass || !resourceSetEquals(execSchedulerPass.Resource, expectedSchedulerRole)) {
    throw new Error("TestRuntimeExecutionRole missing exact scoped scheduler iam:PassRole grant for fl-test-scheduler-role.");
  }
  if (execPassStatements.length !== 2) {
    throw new Error("TestRuntimeExecutionRole must contain exactly two scoped iam:PassRole statements.");
  }
  const execRuntimeS3 = execStatements.find(s => s.Effect === "Allow" && resourceSetEquals(s.Resource, [{ "Fn::Sub": "${ArtifactBucket.Arn}/runtime/*" }]));
  if (!execRuntimeS3 || !actionsOf(execRuntimeS3).includes("s3:GetObject") || !actionsOf(execRuntimeS3).includes("s3:GetObjectVersion")) {
    throw new Error("TestRuntimeExecutionRole missing required runtime template s3:GetObject/s3:GetObjectVersion grant.");
  }
}

const fullDeliveryTemplate = parseTemplate(readFileSync("infra/aws/rebuild-delivery.yaml", "utf8"));
assertTestRuntimeRolePolicies(fullDeliveryTemplate);

// Synthetic negative fixtures reproducing the #173 run 52899317829 IAM regressions and PassRole scope violations.
{
  const missingS3Read = structuredClone(fullDeliveryTemplate);
  const stmts = (missingS3Read.Resources as Record<string, { Properties: { Policies: { PolicyDocument: { Statement: PolicyStatement[] } }[] } }>).TestRuntimeDeliveryRole.Properties.Policies[0].PolicyDocument.Statement;
  const s3Stmt = stmts.find(s => resourceSetEquals(s.Resource, [{ "Fn::Sub": "${ArtifactBucket.Arn}/runtime/*" }]))!;
  s3Stmt.Action = ["s3:PutObject"];
  assert.throws(() => assertTestRuntimeRolePolicies(missingS3Read), /TestRuntimeDeliveryRole missing required runtime template s3:GetObject/);
}
for (const badResource of ["*", { "Fn::GetAtt": ["CodeExecutionRole", "Arn"] }] as const) {
  const badDeliveryPass = structuredClone(fullDeliveryTemplate);
  const stmts = (badDeliveryPass.Resources as Record<string, { Properties: { Policies: { PolicyDocument: { Statement: PolicyStatement[] } }[] } }>).TestRuntimeDeliveryRole.Properties.Policies[0].PolicyDocument.Statement;
  const passStmt = stmts.find(s => actionsOf(s).includes("iam:PassRole"))!;
  passStmt.Resource = badResource;
  assert.throws(() => assertTestRuntimeRolePolicies(badDeliveryPass), /TestRuntimeDeliveryRole missing exact scoped cloudformation iam:PassRole/);
}
{
  const missingGetRole = structuredClone(fullDeliveryTemplate);
  const stmts = (missingGetRole.Resources as Record<string, { Properties: { Policies: { PolicyDocument: { Statement: PolicyStatement[] } }[] } }>).TestRuntimeExecutionRole.Properties.Policies[0].PolicyDocument.Statement;
  const idx = stmts.findIndex(s => actionsOf(s).includes("iam:GetRole"));
  stmts.splice(idx, 1);
  assert.throws(() => assertTestRuntimeRolePolicies(missingGetRole), /TestRuntimeExecutionRole missing required iam:GetRole/);
}
{
  const missingLambdaPass = structuredClone(fullDeliveryTemplate);
  const stmts = (missingLambdaPass.Resources as Record<string, { Properties: { Policies: { PolicyDocument: { Statement: PolicyStatement[] } }[] } }>).TestRuntimeExecutionRole.Properties.Policies[0].PolicyDocument.Statement;
  const idx = stmts.findIndex(s => actionsOf(s).includes("iam:PassRole") && canonical(s.Condition).includes("lambda.amazonaws.com"));
  stmts.splice(idx, 1);
  assert.throws(() => assertTestRuntimeRolePolicies(missingLambdaPass), /TestRuntimeExecutionRole missing required lambda iam:PassRole/);
}
for (const badResource of ["*", { "Fn::Sub": "arn:${AWS::Partition}:iam::${AWS::AccountId}:role/fl-test-api-role" }] as const) {
  const badSchedulerPass = structuredClone(fullDeliveryTemplate);
  const stmts = (badSchedulerPass.Resources as Record<string, { Properties: { Policies: { PolicyDocument: { Statement: PolicyStatement[] } }[] } }>).TestRuntimeExecutionRole.Properties.Policies[0].PolicyDocument.Statement;
  const passStmt = stmts.find(s => actionsOf(s).includes("iam:PassRole") && canonical(s.Condition).includes("scheduler.amazonaws.com"))!;
  passStmt.Resource = badResource;
  assert.throws(() => assertTestRuntimeRolePolicies(badSchedulerPass), /TestRuntimeExecutionRole missing exact scoped scheduler iam:PassRole/);
}
{
  const extraBroadPass = structuredClone(fullDeliveryTemplate);
  const stmts = (extraBroadPass.Resources as Record<string, { Properties: { Policies: { PolicyDocument: { Statement: PolicyStatement[] } }[] } }>).TestRuntimeDeliveryRole.Properties.Policies[0].PolicyDocument.Statement;
  stmts.push({ Effect: "Allow", Action: "iam:PassRole", Resource: "*" });
  assert.throws(() => assertTestRuntimeRolePolicies(extraBroadPass), /TestRuntimeDeliveryRole missing exact scoped cloudformation iam:PassRole/);
}

console.log("FL resources: held defaults, new namespaces, domain conditions, #173 IAM role preflight and acyclic dependencies passed.");
