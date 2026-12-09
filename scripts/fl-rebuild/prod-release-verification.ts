import assert from "node:assert/strict";
import { fixtureExpectations, fixtureProbe, fixtureTarget, fixtureStack } from "./fixtures";
import { verifyProdCodeRelease, verifyBoundTarget, verifiedContext, type BoundExpectations, type RebuildTarget } from "./target";
import { assertDeliveryEvent, assertDeliveryTarget, releaseCode, type CodeReleaseDependencies } from "./delivery";
import { deploymentPaths } from "./ssm";
import { createCodeReleaseBackend } from "./release-backend";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import type { AwsCommand } from "./aws";

/** Synthetic metadata/transports only; no cloud client, SQL or provider invocation. */
export async function verifyProdRelease(): Promise<void> {
  const commit = "a".repeat(40);
  const target: RebuildTarget = { ...fixtureTarget, identity: { ...fixtureTarget.identity, environment: "prod" }, branch: "main", domainMode: "custom", database: { state: "bound", projectRef: "oldproject", readinessEvidence: "fixture-original-data-ready" }, endpointBindingState: "resolved", enableRuntime: true, enableScheduledJobs: true };
  const stacks = [fixtureStack("fl-test"), fixtureStack("fl-test-delivery")].map(s => ({ ...s, name: s.name.replace("test", "prod"), id: s.id.replace("test", "prod"), tags: { ...s.tags, Environment: "prod", Deployment: "fl-prod" }, database: target.database, runtime: true, schedules: true, endpoints: "resolved" as const }));
  const expected: BoundExpectations = { ...fixtureExpectations, environment: "prod", branch: "main", roleArn: "arn:aws:iam::000000000000:role/fl-prod-delivery-role", sourceCommit: commit, ownedStacks: stacks.map(s => ({ name: s.name, id: s.id, attempt: "fixture-attempt" })), originalProjectRef: "oldproject", originalProjectAuthorization: "fixture-original-PROD-data-ready", handoff: { projectRef: "oldproject", apiUrl: "https://oldproject.supabase.co", host: "db.oldproject.supabase.co", user: "postgres", database: "postgres", port: 5432, backup: { identity: "synthetic-backup", capturedAt: "2026-12-04T00:00:00Z", sha256: "b".repeat(64), format: 16 }, schemaEvidence: "fixture-schema", restoreEvidence: target.database.state === "bound" ? target.database.readinessEvidence : "", identityEvidence: "fixture-identity", leaseEvidence: "fixture-leases", dependencies: { auth: "ready", tradingSecrets: "ready", attachments: "ready", versions: "ready" } } };
  let runtimeReads = 0;
  const probe = { ...fixtureProbe(), branch: async () => "main", caller: async () => ({ accountId: expected.accountId, arn: expected.roleArn }), source: async () => ({ commit, clean: true }), stack: async (name: string) => stacks.find(s => s.name === name) ?? null, runtimeState: async () => { runtimeReads++; }, collisions: async () => { throw new Error("Release must not rerun creation discovery"); } };
  assertDeliveryTarget(target, expected, "prod");
  const proof = await verifyProdCodeRelease(target, expected, probe);
  assert.equal(runtimeReads, 1);
  assert.equal(verifiedContext(proof).expectations.sourceCommit, commit);
  assert.equal(deploymentPaths(proof).lock, "/fl/prod/delivery/lock");
  const directory = await mkdtemp(join(tmpdir(), "fl-prod-backend-"));
  try {
    const scope = { environment: "prod" as const, stackId: stacks[0].id, account: expected.accountId, region: target.appRegion, changeSetName: "release-prod-fixture", tags: stacks[0].tags };
    const changeId = `arn:aws:cloudformation:${scope.region}:${scope.account}:changeSet/${scope.changeSetName}/fixture-id`;
    let returnedName = "fl-prod";
    const aws = (async (_service: string, operation: string) => {
      if (operation === "create-change-set") return { Id: changeId, StackId: scope.stackId };
      if (operation === "describe-change-set") return { ChangeSetId: changeId, StackId: scope.stackId, StackName: returnedName, Status: "FAILED", ExecutionStatus: "UNAVAILABLE", StatusReason: "No updates are to be performed.", Changes: [] };
      if (operation === "describe-stacks") return { Stacks: [{ StackId: scope.stackId, StackName: returnedName, StackStatus: "UPDATE_COMPLETE", Tags: Object.entries(scope.tags).map(([Key, Value]) => ({ Key, Value })) }] };
      throw new Error("Unexpected synthetic backend operation");
    }) as AwsCommand;
    const backend = createCodeReleaseBackend(aws, scope, { requestFile: join(directory, "request.json"), journal: async () => {}, pause: async () => {} });
    assert.throws(() => createCodeReleaseBackend(aws, { ...scope, stackId: scope.stackId.replace("fl-prod/", "fl-test/") }, { requestFile: "unused", journal: async () => {} }));
    const preview = await backend.preview({ StackName: scope.stackId, ChangeSetName: scope.changeSetName, ChangeSetType: "UPDATE" });
    assert.equal(preview.empty, true);
    await backend.assertQuiescent();
    returnedName = "fl-test";
    await assert.rejects(() => backend.assertQuiescent(), /ownership/);
  } finally {
    assert(resolve(directory).startsWith(resolve(tmpdir()) + sep));
    await rm(directory, { recursive: true, force: true });
  }
  assert.throws(() => assertDeliveryTarget(target, expected, "test"));
  for (const patch of [{ sourceCommit: "c".repeat(40) }, { originalProjectAuthorization: "" }, { originalProjectRef: "newproject" }, { handoff: { ...expected.handoff, dependencies: { ...expected.handoff.dependencies, attachments: "pending" as const } } }, { roleArn: fixtureExpectations.roleArn }, { ownedStacks: [] }]) await assert.rejects(() => verifyProdCodeRelease(target, { ...expected, ...patch }, probe));
  for (const change of [{ source: async () => ({ commit, clean: false }) }, { caller: async () => ({ accountId: "111111111111", arn: expected.roleArn }) }, { branch: async () => "test" }, { runtimeState: async () => { throw new Error("Synthetic live drift"); } }]) await assert.rejects(() => verifyProdCodeRelease(target, expected, { ...probe, ...change }));
  for (const change of [{ domainMode: "generated" as const }, { enableRuntime: false }, { enableScheduledJobs: false }, { branch: "test" }, { database: { state: "bound" as const, projectRef: "newproject", readinessEvidence: "fixture-original-data-ready" } }]) await assert.rejects(() => verifyProdCodeRelease({ ...target, ...change }, expected, probe));
  // The existing TEST binding/activation API must never admit PROD as a side effect.
  for (const stage of ["database-binding", "runtime-activation", "code-release"] as const) await assert.rejects(() => verifyBoundTarget(target, expected, probe, stage));
  for (const environment of ["test", "prod"] as const) {
    const ref = environment === "prod" ? "main" : "test";
    const event = { GITHUB_ACTIONS: "true", GITHUB_REF: `refs/heads/${ref}`, GITHUB_EVENT_NAME: "push", [`FL_${environment.toUpperCase()}_AUTO_DEPLOY_ENABLED`]: "true" };
    assert.doesNotThrow(() => assertDeliveryEvent(event, environment));
    for (const patch of [{ GITHUB_REF: `refs/heads/${environment === "prod" ? "test" : "main"}` }, { GITHUB_EVENT_NAME: "pull_request" }, { GITHUB_ACTIONS: "false" }, { [`FL_${environment.toUpperCase()}_AUTO_DEPLOY_ENABLED`]: "false" }]) assert.throws(() => assertDeliveryEvent({ ...event, ...patch }, environment));
  }
  const manifests = { migrations: { migration: "fixture" }, infrastructure: { template: "fixture" }, delivery: { workflow: "fixture" } };
  function dependencies(events: string[]): CodeReleaseDependencies {
    return { authorize: async () => { events.push("authorize"); }, assertHeadCurrent: async () => { events.push("head"); }, manifests: async () => manifests, approvals: async () => manifests, lock: async () => { events.push("lock"); return async () => { events.push("unlock"); }; }, liveTemplate: async () => ({ Resources: {} }), package: async () => ({ Resources: {} }), preview: async () => ({ id: "fixture-preview", changes: [], empty: true }), execute: async () => { throw new Error("Empty changes must not execute"); }, assertQuiescent: async () => { events.push("quiescent"); }, assertLiveEquivalent: async () => { events.push("live"); }, publishAndVerify: async () => { events.push("publish"); return { status: "accepted", commit, digest: "b".repeat(64) }; }, save: async kind => { events.push(kind); } };
  }
  const events: string[] = [];
  await releaseCode(proof, dependencies(events));
  assert(events.includes("publish") && events.includes("success"));
  assert.equal(events.at(-1), "unlock");
  for (const key of ["migrations", "infrastructure", "delivery"] as const) {
    const calls: string[] = [], deps = dependencies(calls);
    deps.approvals = async () => ({ ...manifests, [key]: {} });
    await assert.rejects(() => releaseCode(proof, deps), /independent verification/);
    assert(!calls.includes("lock") && !calls.includes("publish"));
  }
  const stale: string[] = [], staleDeps = dependencies(stale);
  let heads = 0;
  staleDeps.assertHeadCurrent = async () => { if (++heads > 1) throw new Error("Superseded"); };
  await assert.rejects(() => releaseCode(proof, staleDeps));
  assert(!stale.includes("publish") && !stale.includes("success"));
  const unknown: string[] = [], unknownDeps = dependencies(unknown);
  unknownDeps.assertQuiescent = async () => { throw new Error("Unknown release outcome"); };
  unknownDeps.publishAndVerify = async () => { throw new Error("Synthetic publication failure"); };
  await assert.rejects(() => releaseCode(proof, unknownDeps));
  assert(!unknown.includes("unlock") && !unknown.includes("success"));
}
