import { verifyApplicationSafety } from "./fl-rebuild/application-verification";
import { verifyReleaseCorrections } from "./fl-rebuild/release-verification";
import { assertEndpointReferenceChanges } from "./fl-rebuild/endpoint-changes";
import assert from "node:assert/strict";
import { fixtureExpectations, fixtureProbe, fixtureTarget, fixtureStack } from "./fl-rebuild/fixtures";
import { verifyInfrastructureTarget, verifiedContext } from "./fl-rebuild/target";
import { provisionNewTest, type ProvisioningDependencies } from "./fl-rebuild/provision";
import { acquireNewLock, deploymentPaths, putReleaseState, type ParameterTransport } from "./fl-rebuild/ssm";
import { assertTestDeliveryEvent, isEmptyCodeChangeSet } from "./fl-rebuild/delivery";
import { rejectLegacyOperation } from "./fl-rebuild/legacy";
import { createRebuildRuntime, assertNewPreview, type Preview } from "./fl-rebuild/runtime";
import { resolveNewEndpoints } from "./fl-rebuild/bind-endpoints";
import { publishNewWeb, verifySvgContentType, webContentType } from "./fl-rebuild/publish-web";
import { collectNewDeploymentInventory } from "./fl-rebuild/inventory";
import { build } from "esbuild";
import { mkdir, mkdtemp, readFile, rename, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProvisioningDependencies, type AwsCommand } from "./fl-rebuild/aws";
import { preparationFailureReport, stateOperationError } from "./fl-rebuild/errors";
import { createStateTransport } from "./fl-rebuild/parameters";
import type { SSMClient } from "@aws-sdk/client-ssm";

async function verifySafeLockDiagnostics() {
  const requestId = "443b2e0b-ff04-4865-af46-738807fbf505";
  const raw = Object.assign(new Error("User: arn:private-secret is not authorized to perform: ssm:AddTagsToResource on resource: arn:other-secret token=private-token"), { name: "AccessDeniedException", $metadata: { httpStatusCode: 400, requestId } });
  const safe = stateOperationError("PutParameter", raw);
  const report = preparationFailureReport(safe);
  assert.deepEqual(report.diagnostic, { operation: "PutParameter", code: "AccessDeniedException", httpStatus: 400, requestId, deniedAction: "ssm:AddTagsToResource" });
  assert(!/private-|arn:|token=|stack|cause/.test(JSON.stringify(report)), "Only selected service metadata may escape");
  assert.equal((safe as Error & { cause?: unknown }).cause, undefined);
  const malicious = Object.assign(new Error("secret ssm:AddTagsToResourceSuffix"), { name: "private-secret", $metadata: { httpStatusCode: 999, requestId: "private-token" } });
  assert.deepEqual(preparationFailureReport(stateOperationError("PutParameter", malicious)).diagnostic, { operation: "PutParameter", code: "UnknownError" });
  assert.equal(preparationFailureReport(raw).diagnostic, undefined, "Unclassified SDK errors must stay generic");
  const proof = await verifyInfrastructureTarget(fixtureTarget, fixtureExpectations, fixtureProbe(), "bootstrap");
  const calls: string[] = [];
  let failure = raw;
  const sender = { send: (async (command: { constructor: { name: string } }) => { calls.push(command.constructor.name); throw failure; }) as SSMClient["send"] };
  const transport = createStateTransport(proof, sender), lock = deploymentPaths(proof).lock;
  for (const [operation, run] of [
    ["GetParameter", () => transport.get(lock)], ["PutParameter", () => transport.put(lock, "private-owner", false, {})],
    ["AddTagsToResource", () => transport.tag(lock, {})], ["DeleteParameter", () => transport.delete(lock)]
  ] as const) {
    await assert.rejects(run, error => {
      assert.deepEqual(preparationFailureReport(error).diagnostic, { operation, code: "AccessDeniedException", httpStatus: 400, requestId, deniedAction: "ssm:AddTagsToResource" });
      return true;
    });
  }
  assert.equal(calls.length, 4, "SDK errors must not be retried by the state adapter");
  failure = Object.assign(new Error("private-missing"), { name: "ParameterNotFound", $metadata: raw.$metadata });
  assert.equal(await transport.get(lock), undefined, "Absent-state handling remains supported");
  await assert.rejects(() => transport.delete("/legacy/lock"));
  assert.equal(calls.length, 5, "Namespace rejection must precede SDK access");
  const accessor = Object.defineProperty({}, "name", { get() { throw new Error("private-getter"); } });
  assert.deepEqual(preparationFailureReport(stateOperationError("PutParameter", accessor)).diagnostic, { operation: "PutParameter", code: "UnknownError" });
  for (const journalFails of [false, true]) {
    const events: string[] = [], entries: Record<string, unknown>[] = [];
    const forbidden = async () => { events.push("forbidden"); throw new Error("Unexpected post-lock work"); };
    const dependencies: ProvisioningDependencies = { attempt: "fixture-lock-failure", bootstrapParameters: {}, authorize: async () => { events.push("authorize"); }, lock: async () => { events.push("lock"); throw safe; }, revalidate: forbidden, preview: forbidden, execute: forbidden, package: forbidden, readStack: forbidden, journal: async entry => { entries.push(entry); if (journalFails) throw new Error("private-journal-error"); } };
    await assert.rejects(() => provisionNewTest(proof, "bootstrap", dependencies), error => error === safe);
    assert.deepEqual(events, ["authorize", "lock"], "A failed acquisition cannot retry, unlock, or enter resource work");
    assert.equal(entries.length, 1);
    assert.equal(entries[0].status, "lock-acquisition-failed-reconcile-before-retry");
    assert.deepEqual(entries[0].diagnostic, report.diagnostic);
    assert(!JSON.stringify(entries).includes("private-"));
  }
}

async function verifyCreationFailureSafety() {
  const directory = await mkdtemp(join(tmpdir(), "fl-create-safety-"));
  try {
    for (const outcome of ["success", "failed", "rollback-active", "timeout", "lost-create", "lost-execute", "preview-failed", "foreign-stack", "foreign-receipt", "foreign-tags", "execution-active", "receipt-journal-failed", "checkpoint-failed", "journal-failed"] as const) {
      const attempt = `fixture-${outcome}`, folder = join(directory, outcome);
      const stackId = fixtureStack("fl-test-delivery").id;
      const changeSetId = `arn:aws:cloudformation:ap-southeast-2:000000000000:changeSet/bootstrap-${attempt}-fl-test-delivery/fixture-change`;
      const values = new Map<string, string>(), events: string[] = [];
      const tags = { ...fixtureStack("fl-test-delivery").tags, Component: "delivery", ProvisioningAttempt: attempt };
      let executed = false, stackReads = 0, request: Record<string, unknown> | undefined, executeRequest: Record<string, unknown> | undefined;
      async function breakJournal() { await rename(join(folder, "journal.jsonl"), join(folder, "journal-preserved.jsonl")); await mkdir(join(folder, "journal.jsonl")); }
      const transport: ParameterTransport = { get: async key => values.get(key), put: async (key, value) => { values.set(key, value); }, tag: async () => {}, delete: async key => { events.push("unlock"); values.delete(key); } };
      const fakeAws = (async (_service: string, operation: string, args: readonly string[] = []) => {
        events.push(operation);
        if (operation === "create-change-set") {
          request = JSON.parse(await readFile(args[1].slice(7), "utf8"));
          if (outcome === "lost-create") throw new Error("Synthetic lost create response");
          if (outcome === "receipt-journal-failed") await breakJournal();
          return { Id: changeSetId, StackId: outcome === "foreign-receipt" ? stackId.replace("000000000000", "999999999999") : stackId };
        }
        if (operation === "describe-change-set") return { ChangeSetId: changeSetId, StackId: stackId, StackName: "fl-test-delivery", Status: outcome === "preview-failed" ? "FAILED" : "CREATE_COMPLETE", ExecutionStatus: executed ? outcome === "execution-active" ? "EXECUTE_IN_PROGRESS" : "EXECUTE_COMPLETE" : "AVAILABLE", Changes: [{ ResourceChange: { LogicalResourceId: "ArtifactBucket", ResourceType: "AWS::S3::Bucket", Action: "Add" } }] };
        if (operation === "execute-change-set") {
          assert.match(await readFile(join(folder, "journal.jsonl"), "utf8"), /change-set-created/, "Identity receipt must be durable before execution");
          executeRequest = JSON.parse(await readFile(args[1].slice(7), "utf8"));
          executed = true;
          if (outcome === "lost-execute") throw new Error("Synthetic lost execute response");
          return {};
        }
        if (operation === "describe-stacks") {
          assert.equal(args[1], stackId, "Settlement must inspect the returned exact stack ID");
          stackReads++;
          if (outcome === "checkpoint-failed" && stackReads === 3) await breakJournal();
          if (outcome === "timeout" || outcome === "lost-execute") throw new Error("Synthetic unreadable remote outcome");
          return { Stacks: [{ StackName: "fl-test-delivery", StackId: outcome === "foreign-stack" ? stackId + "-foreign" : stackId, ChangeSetId: executed ? changeSetId : undefined, StackStatus: !executed ? "REVIEW_IN_PROGRESS" : outcome === "rollback-active" ? "ROLLBACK_IN_PROGRESS" : outcome === "failed" ? "CREATE_FAILED" : "CREATE_COMPLETE", Tags: Object.entries(outcome === "foreign-tags" ? { ...tags, ProvisioningAttempt: "another-attempt" } : tags).map(([Key, Value]) => ({ Key, Value })), Outputs: [{ OutputKey: "ArtifactBucket", OutputValue: "fl-test-artifacts-000000000000-ap-southeast-2" }, { OutputKey: "ProvisioningRoleArn", OutputValue: "arn:aws:iam::000000000000:role/fl-test-provisioning-role" }] }] };
        }
        throw new Error(`Unexpected synthetic operation: ${operation}`);
      }) as AwsCommand;
      const parameters = { OidcProviderArn: "arn:aws:iam::000000000000:oidc-provider/token.actions.githubusercontent.com", GithubSubject: "repo:synthetic/project:environment:fl-test", GithubAudience: "sts.amazonaws.com" };
      const expected = { ...fixtureExpectations, sharedReadOnlyArns: [parameters.OidcProviderArn] };
      const proof = await verifyInfrastructureTarget(fixtureTarget, expected, fixtureProbe(), "bootstrap");
      const adapter = createProvisioningDependencies(fixtureTarget, expected, fakeAws, "bootstrap", attempt, parameters, proof, { directory: folder, stateTransport: transport, pause: async () => { throw new Error("Synthetic polling deadline"); } });
      const dependencies = { ...adapter, revalidate: async () => {} };
      if (outcome === "journal-failed") dependencies.journal = async () => { throw new Error("Synthetic checkpoint write failure"); };
      const operation = () => provisionNewTest(proof, "bootstrap", dependencies);
      if (outcome === "success") await operation(); else await assert.rejects(operation);
      assert.equal(request?.OnStackFailure, "DO_NOTHING", "Initial CREATE must explicitly preserve resources on failure");
      if (executeRequest) {
        assert.equal(executeRequest.RetainExceptOnCreate, false);
        assert.equal(executeRequest.DisableRollback, undefined, "Do not combine incompatible failure options");
        assert.equal(executeRequest.ChangeSetName, changeSetId);
      }
      const safe = ["success", "failed", "preview-failed", "journal-failed"].includes(outcome);
      assert.equal(events.includes("unlock"), safe, `${outcome}: release only a quiescent owned attempt`);
      assert.equal(values.size, safe ? 0 : 1, `${outcome}: unknown/active outcomes must retain the lock`);
      assert(!events.some(event => /delete|cancel|rollback|put-role/i.test(event)), "Failure handling must not clean up or broaden permissions");
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
}

async function verifyApplicationAcceptanceRetention() {
  const delivery = fixtureStack("fl-test-delivery");
  delivery.outputs = { ArtifactBucket: "fl-test-artifacts-000000000000-ap-southeast-2", ProvisioningRoleArn: "arn:aws:iam::000000000000:role/fl-test-provisioning-role" };
  const expected = { ...fixtureExpectations, ownedStacks: [{ name: delivery.name, id: delivery.id, attempt: "fixture-attempt" }] };
  const proof = await verifyInfrastructureTarget(fixtureTarget, expected, fixtureProbe([delivery]), "application");
  let unlocked = false;
  const dependencies: ProvisioningDependencies = {
    attempt: "fixture-application-acceptance", bootstrapParameters: {}, authorize: async () => {},
    lock: async () => async () => { unlocked = true; }, revalidate: async () => {},
    package: async () => "infra/aws/template.yaml",
    preview: async () => ({ id: "fixture-change", stack: "fl-test", kind: "CREATE", templateDigest: "a".repeat(64), changes: [{ logicalId: "ApiFunction", type: "AWS::Lambda::Function", action: "Add", replacement: "False" }] }),
    execute: async () => {}, readStack: async () => { throw new Error("Synthetic failed full application acceptance"); }, journal: async () => {}
  };
  await assert.rejects(() => provisionNewTest(proof, "application", dependencies));
  assert.equal(unlocked, false, "Failed full application acceptance must retain the owner lock");
}

async function verifyUpdateCompletionOrdering() {
  const directory = await mkdtemp(join(tmpdir(), "fl-update-order-"));
  try {
    for (const outcome of ["stale-then-success", "fast-success", "delivery-bindings-success", "stale-timeout", "rollback", "execute-failed", "active-rollback", "cleanup-timeout", "missing-pointer", "wrong-pointer", "missing-execution-status", "obsolete", "foreign-change-set", "wrong-stack", "lost-response"] as const) {
      const stage = outcome === "delivery-bindings-success" ? "delivery-bindings" : "endpoint-bindings";
      const app = fixtureStack("fl-test"), delivery = fixtureStack("fl-test-delivery");
      app.outputs = { WebUrl: "https://fixture123.cloudfront.net", ApiUrl: "https://fixture123.execute-api.ap-southeast-2.amazonaws.com", StatementBucketName: "fl-test-attachments-000000000000-ap-southeast-2", StatementOrigin: "https://fl-test-attachments-000000000000-ap-southeast-2.s3.ap-southeast-2.amazonaws.com", WebBucketName: "fl-test-web-000000000000-ap-southeast-2", WebDistributionId: "EFIXTURE123", HttpApiId: "fixture123", HeadersPolicyId: "HEADERS123", ApiFunctionArn: "fixture-api-arn", JobsFunctionArns: "fixture-jobs-arns", DatabaseBindingState: "unbound", EnableRuntime: "false", EnableScheduledJobs: "false", EndpointBindingState: stage === "delivery-bindings" ? "resolved" : "unresolved" };
      app.endpoints = stage === "delivery-bindings" ? "resolved" : "unresolved";
      delivery.outputs = { ArtifactBucket: "fl-test-artifacts-000000000000-ap-southeast-2", ProvisioningRoleArn: "arn:aws:iam::000000000000:role/fl-test-provisioning-role" };
      const parameters = { OidcProviderArn: "arn:aws:iam::000000000000:oidc-provider/token.actions.githubusercontent.com", GithubSubject: "repo:synthetic/project:environment:fl-test", GithubAudience: "sts.amazonaws.com" };
      const expected = { ...fixtureExpectations, sharedReadOnlyArns: [parameters.OidcProviderArn], ownedStacks: [app, delivery].map(s => ({ name: s.name, id: s.id, attempt: "fixture-attempt" })) };
      const target = { ...fixtureTarget, endpointBindingState: app.endpoints };
      const proof = await verifyInfrastructureTarget(target, expected, fixtureProbe([app, delivery]), stage);
      const values = new Map<string, string>(), events: string[] = [];
      const states = new Map<string, { id: string; executed: boolean; poll: number; complete: boolean; parameters: { ParameterKey: string; ParameterValue: string }[]; tags: { Key: string; Value: string }[] }>();
      const roleTemplate = JSON.parse(JSON.stringify((await import("./deployment-policy")).parseTemplate(await readFile("infra/aws/rebuild-delivery.yaml", "utf8"))));
      const appTemplate = (await import("./deployment-policy")).parseTemplate(await readFile("infra/aws/template.yaml", "utf8"));
      let uploaded: Buffer | undefined;
      let pauses = 0;
      const transport: ParameterTransport = { get: async key => values.get(key), put: async (key, value) => { values.set(key, value); }, tag: async () => {}, delete: async key => { events.push("unlock"); values.delete(key); } };
      const fakeAws = (async (_service: string, operation: string, args: readonly string[] = []) => {
        if (operation === "create-change-set") {
          const request = JSON.parse(await readFile(args[1].slice(7), "utf8"));
          const stack = request.StackName === app.name ? app : delivery;
          if (stack === app) assert(states.get(delivery.name)?.complete, `${outcome}: role update must finish before application preview`);
          assert.equal(request.OnStackFailure, undefined, "UPDATE must not inherit CREATE-only failure options");
          const id = `arn:aws:cloudformation:ap-southeast-2:000000000000:changeSet/${request.ChangeSetName}/fixture-change`;
          states.set(stack.name, { id, executed: false, poll: 0, complete: false, parameters: request.Parameters, tags: request.Tags });
          events.push(`preview:${stack.name}`);
          return { Id: id, StackId: stack.id };
        }
        if (operation === "describe-change-set") {
          const entry = [...states].find(([, s]) => s.id === args[1]);
          assert(entry, "Only an exact recorded change set may be read");
          const [name, state] = entry;
          if (state.executed) state.poll++;
          const delayed = outcome === "stale-then-success" && state.poll < 4;
          const execution = !state.executed || outcome === "stale-timeout" || delayed && state.poll === 1 ? "AVAILABLE" : outcome === "active-rollback" || delayed && state.poll === 2 ? "EXECUTE_IN_PROGRESS" : outcome === "execute-failed" ? "EXECUTE_FAILED" : outcome === "obsolete" ? "OBSOLETE" : "EXECUTE_COMPLETE";
          return { ChangeSetId: state.executed && outcome === "foreign-change-set" ? state.id + "-foreign" : state.id, StackId: name === app.name ? app.id : delivery.id, Status: "CREATE_COMPLETE", ExecutionStatus: state.executed && outcome === "missing-execution-status" ? undefined : execution, Parameters: state.parameters, Tags: state.tags, Changes: [{ ResourceChange: { LogicalResourceId: name === app.name ? "LedgerHttpApi" : stage === "delivery-bindings" ? "CodeExecutionRole" : "ProvisioningRole", ResourceType: name === app.name ? "AWS::ApiGatewayV2::Api" : "AWS::IAM::Role", Action: "Modify", Replacement: "False", Details: [{ Target: { Name: name === app.name ? "CorsConfiguration" : "Policies" } }] } }] };
        }
        if (operation === "execute-change-set") {
          const request = JSON.parse(await readFile(args[1].slice(7), "utf8"));
          const entry = [...states].find(([, s]) => s.id === request.ChangeSetName);
          assert(entry);
          entry[1].executed = true;
          events.push(`execute:${entry[0]}`);
          if (outcome === "lost-response") throw new Error("Synthetic lost execution response");
          return {};
        }
        if (operation === "describe-stacks") {
          const stack = args[1] === app.id || args[1] === app.name ? app : delivery;
          const state = states.get(stack.name);
          const old = !state?.executed || state.poll === 0 || outcome === "stale-timeout" || outcome === "lost-response" || outcome === "stale-then-success" && state.poll < 3;
          const status = old ? "UPDATE_COMPLETE" : outcome === "rollback" ? "UPDATE_ROLLBACK_COMPLETE" : outcome === "execute-failed" ? "UPDATE_FAILED" : outcome === "active-rollback" ? "UPDATE_ROLLBACK_IN_PROGRESS" : outcome === "cleanup-timeout" || outcome === "stale-then-success" && state!.poll === 3 ? "UPDATE_COMPLETE_CLEANUP_IN_PROGRESS" : "UPDATE_COMPLETE";
          const changeSet = outcome === "missing-pointer" && state?.executed ? undefined : old || outcome === "wrong-pointer" ? "prior-change-set" : state?.id;
          if (state?.executed && !old && status === "UPDATE_COMPLETE" && changeSet === state.id && !["missing-execution-status", "obsolete", "foreign-change-set", "wrong-stack"].includes(outcome)) {
            state.complete = true;
            events.push(`settled:${stack.name}`);
          }
          return { Stacks: [{ StackName: stack.name, StackId: state?.executed && outcome === "wrong-stack" ? stack.id + "-foreign" : stack.id, ChangeSetId: changeSet, StackStatus: status, Tags: Object.entries(stack === delivery ? { ...stack.tags, Component: "delivery" } : { ...stack.tags, Component: "application" }).map(([Key, Value]) => ({ Key, Value })), Parameters: [], Outputs: Object.entries(stack === app && state?.complete ? { ...stack.outputs, EndpointBindingState: "resolved" } : stack.outputs).map(([OutputKey, OutputValue]) => ({ OutputKey, OutputValue })) }] };
        }
        if (operation === "get-template") return { TemplateBody: args[1] === delivery.id ? roleTemplate : appTemplate };
        if (operation === "put-object") { uploaded = await readFile(args[args.indexOf("--body")+1]); return { VersionId: "fixture-version", ChecksumSHA256: args[args.indexOf("--checksum-sha256")+1] }; }
        if (operation === "get-object") { await import("node:fs/promises").then(fs=>fs.writeFile(args.at(-1)!, uploaded!)); return { VersionId: "fixture-version", ChecksumSHA256: (await import("node:crypto")).createHash("sha256").update(uploaded!).digest("base64") }; }
        throw new Error(`Unexpected synthetic update operation: ${operation}`);
      }) as AwsCommand;
      const adapter = createProvisioningDependencies(target, expected, fakeAws, stage, `fixture-${outcome}`, parameters, proof, { directory: join(directory, outcome), stateTransport: transport, pause: async () => { if (++pauses > 12) throw new Error("Synthetic update polling deadline"); } });
      const dependencies = { ...adapter, revalidate: async () => {}, package: async () => { assert(states.get(delivery.name)?.complete, `${outcome}: role update must settle before packaging`); events.push("package"); return "infra/aws/template.yaml"; }, readStack: async (name:string) => { const stack = name === app.name ? app : delivery; assert(states.get(name)?.complete); return { ...stack, outputs: { ...stack.outputs, EndpointBindingState: "resolved" } }; } };
      const operation = () => provisionNewTest(proof, stage, dependencies);
      const success = ["stale-then-success", "fast-success", "delivery-bindings-success"].includes(outcome);
      if (success) await assert.doesNotReject(operation, outcome); else await assert.rejects(operation);
      const quiescent = success;
      assert.equal(values.size, quiescent ? 0 : 1, `${outcome}: only correlated quiescent outcomes can release the lock`);
      if (!success) {
        assert(!events.includes("package"), `${outcome}: failure must stop before packaging`);
        assert(!events.includes(`preview:${app.name}`), `${outcome}: failure must stop before the second preview`);
      } else if (stage === "endpoint-bindings") assert(events.indexOf(`settled:${delivery.name}`) < events.indexOf("package") && events.indexOf("package") < events.indexOf(`preview:${app.name}`));
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
}

async function verifyEndpointReferencePreview() {
  const app = fixtureStack("fl-test"), delivery = fixtureStack("fl-test-delivery");
  const owned = { ...fixtureExpectations, ownedStacks: [app, delivery].map(s => ({ name: s.name, id: s.id, attempt: "fixture-attempt" })) };
  const proof = await verifyInfrastructureTarget(fixtureTarget, owned, fixtureProbe([app, delivery]), "endpoint-bindings");
  const runtime = createRebuildRuntime(proof, {} as ProvisioningDependencies);
  const preview: Preview = { id: "fixture-endpoint", stack: "fl-test", kind: "UPDATE", templateDigest: "a".repeat(64), changes: [
    { logicalId: "StatementBucket", type: "AWS::S3::Bucket", action: "Modify", replacement: "False", physicalId: "fixture-bucket", properties: ["CorsConfiguration"] },
    { logicalId: "ApiExecutionRole", type: "AWS::IAM::Role", action: "Modify", replacement: "False", physicalId: "fixture-role", properties: ["Policies"] }
  ] };
  assert.doesNotThrow(() => assertNewPreview(runtime, preview, { StatementBucket: ["CorsConfiguration"], ApiExecutionRole: ["Policies"] }), "Stable ARN propagation must not block an otherwise exact endpoint update");
  const changes = preview.changes.map(c => ({ ResourceChange: { LogicalResourceId: c.logicalId, ResourceType: c.type, Action: c.action, Replacement: c.replacement, PhysicalResourceId: c.physicalId, Details: [{ Target: { Name: c.properties![0] }, Evaluation: c.logicalId === "ApiExecutionRole" ? "Dynamic" : "Static", ChangeSource: c.logicalId === "ApiExecutionRole" ? "ResourceAttribute" : "ParameterReference", CausingEntity: c.logicalId === "ApiExecutionRole" ? "StatementBucket.Arn" : "BoundWebOrigin" }] } }));
  assert.doesNotThrow(() => assertEndpointReferenceChanges(changes));
  for (const mutation of ["direct-policy", "foreign-reference", "replacement", "missing-identity"] as const) {
    const invalid = structuredClone(changes);
    if (mutation === "direct-policy") invalid[1].ResourceChange.Details[0].ChangeSource = "DirectModification";
    if (mutation === "foreign-reference") invalid[1].ResourceChange.Details[0].CausingEntity = "ForeignBucket.Arn";
    if (mutation === "replacement") invalid[0].ResourceChange.Replacement = "True";
    if (mutation === "missing-identity") invalid[0].ResourceChange.PhysicalResourceId = "";
    assert.throws(() => assertEndpointReferenceChanges(invalid), mutation);
  }
}

async function main() {
  for (const [key, expected] of Object.entries({
    "flags/nzd.svg": "image/svg+xml", "flags/USD.SVG": "image/svg+xml",
    "assets/login.webp": "image/webp", "icon.png": "image/png", "favicon.ico": "image/x-icon",
    "site.webmanifest": "application/manifest+json", "config.json": "application/json",
    "index.html": "text/html", "assets/main.js": "text/javascript", "assets/main.css": "text/css",
    "unknown.svg.bin": "application/octet-stream"
  })) {
    assert.equal(webContentType(key), expected);
    verifySvgContentType(key, expected);
  }
  verifySvgContentType("flags/nzd.svg", "image/svg+xml; charset=utf-8");
  for (const type of [null, "application/octet-stream", "text/html"]) {
    assert.throws(() => verifySvgContentType("flags/nzd.svg", type), /Invalid SVG content type/);
  }

  await verifyReleaseCorrections();
  await verifyEndpointReferencePreview();
  await verifyApplicationAcceptanceRetention();
  await verifyApplicationSafety();
  await verifyApplicationSafety("prod");
  await verifySafeLockDiagnostics();
  await verifyCreationFailureSafety();
  await verifyUpdateCompletionOrdering();
  const proof = await verifyInfrastructureTarget(fixtureTarget, fixtureExpectations, fixtureProbe(), "bootstrap");
  const calls: string[] = [];
  const dependencies: ProvisioningDependencies = {
    attempt: "fixture-attempt", bootstrapParameters: { OidcProviderArn: "arn:aws:iam::000000000000:oidc-provider/token.actions.githubusercontent.com", GithubSubject: "repo:synthetic/project:environment:fl-test", GithubAudience: "sts.amazonaws.com" },
    authorize: async stage => { calls.push(`authorize:${stage}`); },
    lock: async () => { calls.push("lock"); return async () => { calls.push("unlock"); }; },
    revalidate: async () => { calls.push("revalidate"); },
    package: async () => { calls.push("package"); return "fixture-packaged"; },
    preview: async input => { calls.push(`preview:${input.kind}:${input.stack}`); return { id: "fixture-change", stack: input.stack, kind: input.kind, templateDigest: "a".repeat(64), changes: [{ logicalId: "ArtifactBucket", type: "AWS::S3::Bucket", action: "Add", replacement: "False" }] }; },
    execute: async () => { calls.push("execute"); },
    readStack: async name => { calls.push("readback"); const s = fixtureStack(name as "fl-test-delivery"); return { ...s, outputs: { ArtifactBucket: "fl-test-artifacts-000000000000-ap-southeast-2", ProvisioningRoleArn: "arn:aws:iam::000000000000:role/fl-test-provisioning-role" } }; },
    journal: async entry => { calls.push(`journal:${entry.status}`); }
  };
  const expected = { ...fixtureExpectations, sharedReadOnlyArns: [dependencies.bootstrapParameters.OidcProviderArn] };
  const bootstrapProof = await verifyInfrastructureTarget(fixtureTarget, expected, fixtureProbe(), "bootstrap");
  const prepared = await provisionNewTest(bootstrapProof, "bootstrap", dependencies);
  assert.equal(prepared.runtimeAccepted, false);
  assert(!calls.includes("package"), "Bootstrap must precede artifact packaging");
  assert(calls.indexOf("authorize:bootstrap") < calls.indexOf("preview:CREATE:fl-test-delivery"));
  assert(calls.indexOf("lock") < calls.indexOf("revalidate") && calls.indexOf("revalidate") < calls.indexOf("preview:CREATE:fl-test-delivery"));
  assert.equal(calls.at(-1), "unlock");
  const runtime = createRebuildRuntime(proof, dependencies);
  const preview: Preview = { id: "fixture", stack: "fl-test", kind: "CREATE", templateDigest: "a".repeat(64), changes: [{ logicalId: "ApiFunction", type: "AWS::Lambda::Function", action: "Add", replacement: "False" }] };
  assert.throws(() => assertNewPreview(runtime, preview), "A bootstrap proof cannot create the application stack");
  for (const action of ["Modify", "Remove", "Import"] as const) assert.throws(() => assertNewPreview(runtime, { ...preview, changes: [{ ...preview.changes[0], action }] }));
  assert.throws(() => assertNewPreview(runtime, { ...preview, stack: "family-ledger-test" }));
  assert.throws(() => assertNewPreview(runtime, { ...preview, kind: "UPDATE", changes: [{ ...preview.changes[0], action: "Modify", replacement: "True" }] }, { ApiFunction: ["Code"] }));
  const state = new Map<string, string>();
  const transport: ParameterTransport = {
    get: async name => state.get(name),
    put: async (name, value, overwrite) => { if (!overwrite && state.has(name)) throw new Error("ParameterAlreadyExists"); state.set(name, value); },
    tag: async () => { calls.push("tag"); }, delete: async name => { state.delete(name); }
  };
  assert.equal(deploymentPaths(proof).lock, "/fl/test/delivery/lock");
  const unlock = await acquireNewLock(proof, transport, "owner-one");
  await assert.rejects(() => acquireNewLock(proof, transport, "owner-two"));
  assert.equal(state.get("/fl/test/delivery/lock"), "owner-one");
  await unlock();
  assert.equal(state.size, 0);
  const release = await acquireNewLock(proof, transport, "owner-one");
  state.set("/fl/test/delivery/lock", "another-owner");
  await assert.rejects(release);
  assert.equal(state.get("/fl/test/delivery/lock"), "another-owner");
  await assert.rejects(() => putReleaseState(proof, transport, "success", "fake-success"));
  for (const branch of ["test", "main", "codex/fl-test-rebuild"]) {
    assert.throws(rejectLegacyOperation, branch);
    assert.throws(() => assertTestDeliveryEvent({ GITHUB_ACTIONS: "true", GITHUB_REF: `refs/heads/${branch}`, GITHUB_EVENT_NAME: "push" }));
  }
  for (const event of ["push", "workflow_dispatch"]) assert.doesNotThrow(() => assertTestDeliveryEvent({ GITHUB_ACTIONS: "true", GITHUB_REF: "refs/heads/test", GITHUB_EVENT_NAME: event, FL_TEST_AUTO_DEPLOY_ENABLED: "true" }));
  assert.throws(() => assertTestDeliveryEvent({ GITHUB_ACTIONS: "true", GITHUB_REF: "refs/heads/codex/fl-test-rebuild", GITHUB_EVENT_NAME: "push", FL_TEST_AUTO_DEPLOY_ENABLED: "true" }));
  assert(isEmptyCodeChangeSet("FAILED", "The submitted information didn't contain changes. Submit different information to create a change set.", []));
  assert(!isEmptyCodeChangeSet("FAILED", "Access denied", []));
  assert(!isEmptyCodeChangeSet("FAILED", "No updates are to be performed.", [{}]));
  const app = fixtureStack("fl-test"), delivery = fixtureStack("fl-test-delivery");
  app.endpoints = "resolved";
  app.outputs = { WebUrl: "https://fixture123.cloudfront.net", ApiUrl: "https://fixture123.execute-api.ap-southeast-2.amazonaws.com", StatementBucketName: "fl-test-attachments-000000000000-ap-southeast-2", StatementOrigin: "https://fl-test-attachments-000000000000-ap-southeast-2.s3.ap-southeast-2.amazonaws.com", WebBucketName: "fl-test-web-000000000000-ap-southeast-2", WebDistributionId: "EFIXTURE123" };
  const owned = { ...expected, ownedStacks: [app, delivery].map(s => ({ name: s.name, id: s.id, attempt: "fixture-attempt" })) };
  const endpointsProof = await verifyInfrastructureTarget({ ...fixtureTarget, endpointBindingState: "resolved" }, owned, fixtureProbe([app, delivery]), "delivery-bindings");
  assert.throws(() => resolveNewEndpoints(fixtureTarget, { ...app.outputs, ApiUrl: "https://test-fund-api.kidrawer.com" }));
  const uploads: string[] = [];
  let runtimeCalls = 0;
  const web = await publishNewWeb(createRebuildRuntime(endpointsProof, dependencies), { commit: "a".repeat(40), files: { "index.html": Buffer.from('<script src="/assets/main.js"></script>'), "assets/main.js": Buffer.from("synthetic public asset") } }, { kind: "prepare" }, { authorize: async () => {}, upload: async (_bucket, key) => { uploads.push(key); }, invalidateAndWait: async () => {}, verifyStatic: async () => {}, verifyRuntime: async () => { runtimeCalls++; } });
  assert.equal(web.status, "prepared");
  assert.equal(uploads.at(-1), "index.html");
  assert.equal(runtimeCalls, 0, "Disconnected preparation must make no runtime calls");
  const report = await collectNewDeploymentInventory(endpointsProof, { resources: async id => [{ logicalId: "Fixture", type: "AWS::S3::Bucket", name: "fl-test-web-fixture", stackId: id, retained: true, tags: { Project: "family-ledger", Environment: "test", Deployment: "fl-test", Component: "web" } }], schedules: async () => [{ name: "fl-test-update-prices", state: "DISABLED" }] });
  assert.equal(report.database, "unbound");
  await assert.rejects(() => collectNewDeploymentInventory(endpointsProof, { resources: async () => [], schedules: async () => [{ name: "fl-test-update-prices", state: "ENABLED" }] }));
  assert.equal(verifiedContext(endpointsProof).handoff, undefined);
  const browserBundle = await build({ entryPoints: ["apps/web/src/lib/runtimeConfig.ts"], bundle: true, write: false, platform: "browser", format: "cjs", define: { "import.meta.env": JSON.stringify({ PROD: true, VITE_API_BASE_URL: "https://legacy-api.invalid", BASE_URL: "/" }) } });
  const browserModule = { exports: {} as typeof import("../apps/web/src/lib/runtimeConfig") };
  const browserRequests: string[] = [];
  let configReady = false;
  new Function("module", "exports", "window", "fetch", browserBundle.outputFiles[0].text)(browserModule, browserModule.exports, {}, async (url: string) => { browserRequests.push(url); return { status: configReady ? 200 : 404, ok: configReady, headers: { get: () => "application/json" }, json: async () => ({ apiBaseUrl: "https://new-api.invalid" }) }; });
  await assert.rejects(() => browserModule.exports.initializeRuntimeConfig(), "Production startup must not fall back to an inherited legacy Vite API URL");
  configReady = true;
  assert.deepEqual(await browserModule.exports.initializeRuntimeConfig(), { apiBaseUrl: "https://new-api.invalid" });
  assert.deepEqual(browserRequests, ["/config.json", "/config.json"]);
  console.log("FL delivery: disconnected ordering, create-only previews, lock ownership, legacy retirement, public preparation and inventory passed.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
