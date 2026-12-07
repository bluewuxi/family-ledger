import assert from "node:assert/strict";
import { fixtureExpectations, fixtureProbe, fixtureStack, fixtureTarget } from "./fixtures";
import { verifyInfrastructureTarget, verifyBoundTarget, verifiedContext, type InfrastructureExpectations, type RebuildTarget, type TargetProbe } from "./target";
import { provisionNewTest } from "./provision";
import { createRebuildRuntime } from "./runtime";
import { deploymentPaths, putReleaseState } from "./ssm";
import { publishNewWeb } from "./publish-web";
import { validateApplicationReview, assertScopedPackage } from "./application";
import { applicationReviewFixture } from "./application-fixtures";
import { createProvisioningDependencies, type AwsCommand } from "./aws";
import { collectNewDeploymentInventory } from "./inventory";
import { randomUUID } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import { resolve, sep } from "node:path";
import type { ParameterTransport } from "./ssm";

/** Synthetic transports only; importing this suite cannot create an AWS client. */
export async function verifyProdPreparation(): Promise<void> {
  const commit = "a".repeat(40), digest = "b".repeat(64);
  const target: RebuildTarget = { ...fixtureTarget, identity: { ...fixtureTarget.identity, environment: "prod" }, branch: "main" };
  const expected = { ...fixtureExpectations, environment: "prod" as const, branch: "main", roleArn: "arn:aws:iam::000000000000:role/fl-prod-bootstrap-operator-role", sourceCommit: commit,
    protectedStacks: ["family-ledger-test", "fl-test"].map(name => ({ name, id: `arn:aws:cloudformation:ap-southeast-2:000000000000:stack/${name}/protected-id`, region: target.appRegion, sha256: digest })) };
  const probe = { ...fixtureProbe(), branch: async () => "main", caller: async () => ({ accountId: expected.accountId, arn: expected.roleArn }), source: async () => ({ commit, clean: true }), protectedStack: async () => digest };
  // This positive must fail while target admission is still feature-TEST-only.
  const proof = await verifyInfrastructureTarget(target, expected, probe, "bootstrap");
  assert.equal(verifiedContext(proof).target.identity.environment, "prod");
  assert.equal(deploymentPaths(proof).lock, "/fl/prod/delivery/lock");
  assert.throws(() => verifiedContext(proof, "application"));
  for (const patch of [{ sourceCommit: "" }, { sourceCommit: "c".repeat(40) }, { protectedStacks: [] }, { roleArn: fixtureExpectations.roleArn }, { branch: "test" }])
    await assert.rejects(() => verifyInfrastructureTarget(target, { ...expected, ...patch }, probe, "bootstrap"));
  for (const change of [{ source: async () => ({ commit, clean: false }) }, { protectedStack: async () => "c".repeat(64) }, { caller: async () => ({ accountId: "111111111111", arn: expected.roleArn }) }, { branch: async () => "codex/fl-test-rebuild" }])
    await assert.rejects(() => verifyInfrastructureTarget(target, expected, { ...probe, ...change }, "bootstrap"));
  for (const change of [{ enableRuntime: true }, { enableScheduledJobs: true }, { domainMode: "custom" as const }, { database: { state: "bound" as const, projectRef: "oldproject", readinessEvidence: "not-admitted" } }])
    await assert.rejects(() => verifyInfrastructureTarget({ ...target, ...change }, expected, probe, "bootstrap"));
  for (const stage of ["database-binding", "runtime-activation", "code-release"] as const)
    await assert.rejects(() => verifyBoundTarget(target, expected as never, probe, stage), /PROD.*preparation/);
  await assert.rejects(() => verifyInfrastructureTarget(target, expected, { ...probe, collisions: async () => [{ name: "fl-prod-auth" }] }, "bootstrap"));
  let sourceClean = true, awsCalls = 0;
  const guarded = createProvisioningDependencies(target, expected, (async () => { awsCalls++; throw new Error("No transport is permitted after source drift."); }) as AwsCommand, "bootstrap", "fixture-prod-source", {}, proof, { probe: { ...probe, source: async () => ({ commit, clean: sourceClean }) } });
  sourceClean = false;
  await assert.rejects(() => guarded.authorize("bootstrap"), /source/);
  assert.equal(awsCalls, 0, "Source drift after proof must fail before AWS or lock mutation");
  const journalAttempt = `fixture-journal-${randomUUID()}`, operationRoot = resolve(".local/fl-rebuild/operations");
  const testProof = await verifyInfrastructureTarget(fixtureTarget, fixtureExpectations, fixtureProbe(), "bootstrap");
  const paths = [resolve(operationRoot, "test", journalAttempt), resolve(operationRoot, "prod", journalAttempt), resolve(operationRoot, journalAttempt)];
  for (const path of paths) assert(path.startsWith(operationRoot + sep), "Fixture cleanup must remain inside the operation root");
  try {
    for (const [environment, p, input, expectations, transportProbe] of [["test", testProof, fixtureTarget, fixtureExpectations, fixtureProbe()], ["prod", proof, target, expected, probe]] as const) {
      const values = new Map<string, string>();
      const state: ParameterTransport = { get: async k => values.get(k), put: async (k,v) => { values.set(k,v); }, delete: async k => { values.delete(k); }, tag: async () => {} };
      const adapter = createProvisioningDependencies(input, expectations, (async () => { throw new Error("Journal isolation must not call AWS."); }) as AwsCommand, "bootstrap", journalAttempt, {}, p, { stateTransport: state, probe: transportProbe });
      const unlock = await adapter.lock();
      await adapter.journal({ environment, status: "fixture-isolation" });
      await unlock();
    }
    for (const environment of ["test", "prod"]) {
      const entries = (await readFile(resolve(operationRoot, environment, journalAttempt, "journal.jsonl"), "utf8")).trim().split("\n").map(line => JSON.parse(line) as { environment?: string });
      assert.deepEqual(entries.filter(e => e.environment).map(e => e.environment), [environment], "Identical TEST/PROD attempts must retain independent records");
    }
  } finally {
    for (const path of paths) {
      await rm(path, { recursive: true, force: true });
    }
  }

  const stacks = [fixtureStack("fl-test"), fixtureStack("fl-test-delivery")].map(s => ({ ...s, name: s.name.replace("fl-test", "fl-prod"), id: s.id.replace("fl-test", "fl-prod"), tags: { ...s.tags, Environment: "prod", Deployment: "fl-prod", ProvisioningAttempt: "fixture-attempt" }, outputs: {
    ArtifactBucket: "fl-prod-artifacts-000000000000-ap-southeast-2", ProvisioningRoleArn: "arn:aws:iam::000000000000:role/fl-prod-provisioning-role", WebBucketName: "fl-prod-web-000000000000-ap-southeast-2", WebDistributionId: "EPRODFIXTURE", ApiFunctionArn: "arn:aws:lambda:ap-southeast-2:000000000000:function:fl-prod-api", JobsFunctionArns: "fixture-jobs", WebUrl: "https://prodfixture.cloudfront.net", ApiUrl: "https://prodfixture.execute-api.ap-southeast-2.amazonaws.com", StatementBucketName: "fl-prod-attachments-000000000000-ap-southeast-2", StatementOrigin: "https://fl-prod-attachments-000000000000-ap-southeast-2.s3.ap-southeast-2.amazonaws.com", HttpApiId: "prodfixture", HeadersPolicyId: "prodheaders", DatabaseBindingState: "unbound", EnableRuntime: "false", EnableScheduledJobs: "false", EndpointBindingState: "resolved"
  } }));
  for (const stage of ["bootstrap", "application", "endpoint-bindings", "delivery-bindings"] as const) {
    const owned = stage === "bootstrap" ? [] : stage === "application" ? [stacks[1]] : stacks.map(s => ({ ...s, endpoints: "resolved" as const }));
    const input = { ...target, endpointBindingState: stage === "delivery-bindings" ? "resolved" as const : "unresolved" as const };
    const expectations = { ...expected, sharedReadOnlyArns: ["arn:aws:iam::000000000000:oidc-provider/fixture.invalid"], ownedStacks: owned.map(s => ({ name: s.name, id: s.id, attempt: s.tags.ProvisioningAttempt })) };
    const p = await verifyInfrastructureTarget(input, expectations, { ...probe, stack: async name => owned.find(s => s.name === name) ?? null }, stage);
    const calls: string[] = [];
    const deps = {
      attempt: "fixture-prod-create", bootstrapParameters: { OidcProviderArn: expectations.sharedReadOnlyArns[0], GithubSubject: "repo:fixture/repo:environment:fl-prod", GithubAudience: "sts.amazonaws.com" },
      authorize: async () => {}, lock: async () => async () => { calls.push("unlock"); }, revalidate: async () => {}, journal: async () => {},
      package: async (request: { artifactBucket: string }) => { assert(request.artifactBucket.startsWith("fl-prod-artifacts-")); return "fixture-package"; },
      preview: async (request: { stack: string; kind: "CREATE" | "UPDATE"; parameters: Record<string, string> }) => {
        assert(request.stack === "fl-prod" || request.stack === "fl-prod-delivery");
        if (request.parameters.EnvironmentName) assert.equal(request.parameters.EnvironmentName, "prod");
        for (const key of ["EnableRuntime", "EnableScheduledJobs"]) if (key in request.parameters) assert.equal(request.parameters[key], "false");
        assert(!JSON.stringify(request).includes("fl-test"));
        return { id: "fixture-change", stack: request.stack, kind: request.kind, templateDigest: digest, changes: request.kind === "CREATE" ? [{ logicalId: "Owned", type: "AWS::S3::Bucket", action: "Add" as const, replacement: "False" as const }] : [{ logicalId: request.stack === "fl-prod-delivery" ? stage === "delivery-bindings" ? "DeliveryRole" : "ProvisioningRole" : "ApiFunction", type: "AWS::IAM::Role", action: "Modify" as const, replacement: "False" as const, properties: request.stack === "fl-prod-delivery" ? ["Policies"] : ["Environment"] }] };
      },
      execute: async () => { calls.push("execute"); }, readStack: async (name: string) => ({ ...stacks.find(s => s.name === name)!, tags: { ...stacks[0].tags, ProvisioningAttempt: stage === "bootstrap" || stage === "application" ? "fixture-prod-create" : "fixture-attempt" } })
    };
    assert.equal((await provisionNewTest(p, stage, deps)).runtimeAccepted, false);
    assert.equal(calls.at(-1), "unlock");
    await assert.rejects(() => putReleaseState(p, {} as never, "success", "not-accepted"));
    if (stage === "delivery-bindings") {
      const inventory = await collectNewDeploymentInventory(p, { resources: async id => [{ logicalId: "Owned", type: "AWS::S3::Bucket", name: stacks[0].outputs.WebBucketName, stackId: id, retained: true, tags: { Project: "family-ledger", Environment: "prod", Deployment: "fl-prod", Component: "web" } }], schedules: async group => { assert.equal(group, "fl-prod-jobs"); return [{ name: "fl-prod-update-prices", state: "DISABLED" }]; } });
      assert.equal(inventory.deployment, "fl-prod");
      let runtimeCalls = 0;
      await assert.rejects(() => publishNewWeb(createRebuildRuntime(p, deps), { commit: "c".repeat(40), files: {} }, { kind: "prepare" }, {} as never), /commit/);
      const result = await publishNewWeb(createRebuildRuntime(p, deps), { commit, files: { "index.html": Buffer.from("fixture"), "assets/app.js": Buffer.from("fixture") } }, { kind: "prepare" }, {
        authorize: async () => {}, upload: async bucket => { assert.equal(bucket, stacks[0].outputs.WebBucketName); }, invalidateAndWait: async () => {}, verifyStatic: async () => {}, verifyRuntime: async () => { runtimeCalls++; }
      });
      assert.equal(result.status, "prepared"); assert.equal(runtimeCalls, 0);
    }
  }
  const { review, packaged } = await applicationReviewFixture("fixture-prod-review");
  const prodReview = { ...review, target, expectations: expected, parameters: { ...review.parameters, EnvironmentName: "prod" }, tags: { ...review.tags, Environment: "prod", Deployment: "fl-prod" } };
  validateApplicationReview(prodReview, target, expected, review.attempt);
  assert.throws(() => assertScopedPackage(prodReview, packaged, packaged), /artifacts/);
  // New TEST must still reject main, even with PROD's reviewed source metadata.
  await assert.rejects(() => verifyInfrastructureTarget({ ...fixtureTarget, branch: "main" }, { ...fixtureExpectations, branch: "main" } as InfrastructureExpectations, probe as TargetProbe, "bootstrap"));
}
