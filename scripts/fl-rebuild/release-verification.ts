import assert from "node:assert/strict";
import { acceptedApplication, verifyPublicationBase } from "./test-publication";
import { loginImagePaths, verifyTestAsset, verifyTestResponse } from "./publish-web";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fixtureExpectations, fixtureProbe, fixtureStack, fixtureTarget } from "./fixtures";
import { verifyBoundTarget, type BoundExpectations } from "./target";
import { releaseNewTestCode, type CodeReleaseDependencies } from "./delivery";
import { PhaseTimer, computeCriticalPathMs } from "./timing";
import { assertManifest, parseTemplate, type JsonObject, canonical, sha256, encodeState, decodeState, assertCodeOnlyChanges } from "../deployment-policy";
import { prepareBaseline, assertRuntimePreview, runtimeTemplate, testFunctions, readFunctions,
  assertTestCodeRole, assertInstalledDelivery, assertRuntimeWindow, assertScheduledJobWindowForTransition, withRuntimeLock, registerVerifiedBaseline } from "./test-infrastructure";
import { verifyDeliveryPolicies } from "./delivery-policy";
import { candidateControls } from "./test-runtime-ci";
import { createTargetProbe, matchesConcurrency, type AwsCommand } from "./aws";
import { resolveSchedule } from "../deployment-schedules";

export async function verifyReleaseCorrections(): Promise<void> {
  await verifyTestRuntime();
  for (const purpose of ["api", "update-fx-rates", "update-prices", "portfolio-snapshots", "backup-ledger-data"]) {
    for (const reserved of [undefined, 0, 1]) {
      assert.equal(matchesConcurrency("test", true, purpose, reserved), reserved !== 0);
      assert.equal(matchesConcurrency("test", true, purpose, reserved, "all"), reserved === 0);
      assert.equal(matchesConcurrency("test", true, purpose, reserved, "jobs"), purpose === "api" ? reserved !== 0 : reserved === 0);
      assert.equal(matchesConcurrency("prod", true, purpose, reserved, "all"), false);
      assert.equal(matchesConcurrency("test", false, purpose, reserved, "jobs"), false);
    }
  }
  const app = fixtureStack("fl-test"), delivery = fixtureStack("fl-test-delivery");
  const database = { state: "bound", projectRef: "newproject", readinessEvidence: "fixture-restore" } as const;
  Object.assign(app, { database, endpoints: "resolved", runtime: true });
  const target = { ...fixtureTarget, branch: "test", domainMode: "custom", database, endpointBindingState: "resolved", enableRuntime: true } as const;
  const expectations: BoundExpectations = { ...fixtureExpectations, branch: target.branch, ownedStacks: [app, delivery].map(s => ({ name: s.name, id: s.id, attempt: "fixture-attempt" })), originalProjectRef: "oldproject", handoff: { projectRef: "newproject", apiUrl: "https://newproject.supabase.co", host: "db.newproject.supabase.co", user: "postgres", port: 5432, database: "postgres", backup: { identity: "synthetic", capturedAt: "2026-12-07T00:00:00Z", sha256: "a".repeat(64), format: 16 }, schemaEvidence: "fixture-schema", restoreEvidence: "fixture-restore", identityEvidence: "fixture-identities", leaseEvidence: "fixture-leases", dependencies: { auth: "ready", tradingSecrets: "ready", attachments: "ready", versions: "ready" } } };
  const probe = { ...fixtureProbe([app, delivery]), branch: async () => target.branch, collisions: async () => { throw new Error("Code publication must not repeat creation collision discovery"); }, distributions: async () => { throw new Error("Code publication must not inventory unrelated distributions"); } };
  const proof = await verifyBoundTarget(target, expectations, probe, "code-release");
  const rollbackProbe = { ...probe, stack: async (name: string) => [ { ...app, status: "UPDATE_ROLLBACK_COMPLETE" }, delivery ].find(s => s.name === name) ?? null };
  await verifyBoundTarget(target, expectations, rollbackProbe, "code-release");
  await assert.rejects(() => verifyBoundTarget(target, expectations, { ...rollbackProbe, stack: async (name: string) => [ { ...app, status: "UPDATE_ROLLBACK_IN_PROGRESS" }, delivery ].find(s => s.name === name) ?? null }, "code-release"));
  for (const branch of ["main", "codex/fl-test-rebuild"]) await assert.rejects(() => verifyBoundTarget({ ...target, branch }, { ...expectations, branch }, { ...probe, branch: async () => branch }, "code-release"));
  await assert.rejects(() => verifyBoundTarget({ ...target, domainMode: "generated" }, expectations, probe, "code-release"));
  let unlocked = false;
  const dependencies = { authorize: async () => {}, assertHeadCurrent: async () => {}, manifests: async () => ({ migrations: {}, infrastructure: {}, delivery: {} }), approvals: async () => ({ migrations: {}, infrastructure: {}, delivery: {} }), lock: async () => async () => { unlocked = true; }, liveTemplate: async () => ({ Resources: {} }), package: async () => ({ Resources: {} }), preview: async () => ({ id: "fixture", changes: [] }), execute: async () => { throw new Error("Synthetic lost execution response"); }, assertLiveEquivalent: async () => {}, assertQuiescent: async () => { throw new Error("Synthetic active/unknown stack"); }, publishAndVerify: async () => ({ status: "accepted", commit: "a".repeat(40), digest: "b".repeat(64) }), save: async () => {} } satisfies CodeReleaseDependencies;
  const accepted = { status: "accepted", commit: "a".repeat(40), digest: "b".repeat(64) };
  const receipt = JSON.stringify(accepted);
  assert.equal(acceptedApplication(receipt, receipt), accepted.commit);
  assert.equal(acceptedApplication(), undefined);
  for (const invalid of [undefined, "{}", "{", ...[{ commit: "0".repeat(40) }, { digest: "wrong" }, { status: "failed" }, { extra: true }]
    .map(change => JSON.stringify({ ...accepted, ...change }))]) {
    assert.throws(() => acceptedApplication(receipt, invalid));
    if (invalid) assert.throws(() => acceptedApplication(invalid, invalid));
  }
  const stable = {
    readRelease: async () => ({ success: receipt, status: receipt }),
    eligible: () => true,
    verifyLive: async () => {},
    unchanged: async () => true,
  };
  assert.equal(await verifyPublicationBase(stable), accepted.commit);
  assert.equal(await verifyPublicationBase({ ...stable, eligible: () => false }), undefined);
  await assert.rejects(() => verifyPublicationBase({ ...stable, unchanged: async () => false }));
  const preparation = { stackId: app.id, candidate: "c".repeat(40), runId: "42", attempt: "1",
    approval: { commit: "c".repeat(40), evidence: "CI 42-1" } };
  const journal = { owner: "test-runtime-42-1", commit: preparation.candidate, phase: "quiescent",
    stackId: app.id, changeSetName: "release-runtime-42-1" };
  const prepared = { ...stable, preparation,
    readRelease: async () => ({ success: receipt, status: JSON.stringify(journal) }) };
  assert.equal(await verifyPublicationBase(prepared), undefined, "Registered preparation requires publication");
  assert.equal(await verifyPublicationBase({ ...prepared, preparation: { ...preparation, attempt: "2" } }), undefined);
  for (const change of [{ runId: "43" }, { approval: { ...preparation.approval, evidence: "CI 42-2" } },
    { stackId: "unrelated" }, { candidate: accepted.commit }]) {
    await assert.rejects(() => verifyPublicationBase({ ...prepared, preparation: { ...preparation, ...change } }));
  }
  for (const change of [{ owner: "other" }, { phase: "create-intent" }, { changeSetId: "foreign" }]) {
    await assert.rejects(() => verifyPublicationBase({ ...prepared, readRelease: async () =>
      ({ success: receipt, status: JSON.stringify({ ...journal, ...change }) }) }));
  }
  let reads = 0;
  await assert.rejects(() => verifyPublicationBase({ ...stable,
    readRelease: async () => ({ success: receipt, status: reads++ ? "changed" : receipt }),
  }));
  const events: string[] = [];
  const skip = {
    ...dependencies,
    verificationBase: async () => { events.push("decide"); return accepted.commit; },
    assertHeadCurrent: async () => { events.push("head"); },
    lock: async () => { events.push("lock"); return async () => { events.push("unlock"); }; },
    assertLiveEquivalent: async () => { events.push("live"); },
    assertQuiescent: async () => { events.push("quiet"); },
    save: async () => { events.push("write"); },
    package: async () => { events.push("package"); throw new Error("Unexpected packaging"); },
  };
  assert.equal(await releaseNewTestCode(proof, skip), accepted.commit);
  assert.deepEqual(events, ["head", "lock", "head", "live", "decide", "head", "quiet", "unlock"]);
  const fail = async (): Promise<never> => { throw new Error("Synthetic decision or cleanup fault"); };
  let heads = 0;
  for (const fault of [{ verificationBase: fail }, { assertLiveEquivalent: fail }, { assertQuiescent: fail },
    { lock: async () => fail }, { assertHeadCurrent: async () => { if (++heads === 3) await fail(); } }]) {
    events.length = 0;
    await assert.rejects(() => releaseNewTestCode(proof, { ...skip, ...fault }));
    assert(!events.includes("write") && !events.includes("package"));
    if (fault.assertQuiescent) assert(!events.includes("unlock"));
  }
  const images = ["assets/login-tree-01234567.webp", "assets/login-tree-mobile-ABCDEFG_.webp"];
  const inventory = Object.fromEntries([...images, "assets/unrelated.webp"].map(key => [key, Buffer.alloc(0)]));
  assert.deepEqual(loginImagePaths(inventory), images.map(key => "/" + key));
  assert.throws(() => loginImagePaths({}));
  const asset = (type?: string, redirected = false) => ({ ok: true, redirected, headers: new Headers(type ? { "content-type": type } : {}) });
  for (const key of images) {
    verifyTestAsset(key, asset("Image/WebP; charset=UTF-8"));
    for (const response of [asset(), asset("application/octet-stream"), asset("text/html"), asset("image/webp", true)])
      assert.throws(() => verifyTestAsset(key, response));
  }
  assert.throws(() => verifyTestAsset("asset.xyz", asset("application/octet-stream")));
  for (const failure of ["invalidation", "bytes", "type"]) {
    const writes: string[] = [];
    await assert.rejects(() => releaseNewTestCode(proof, {
      ...dependencies,
      lock: skip.lock,
      execute: async () => {},
      assertQuiescent: async () => {},
      publishAndVerify: async () => {
        if (failure === "invalidation") throw new Error("Synthetic invalidation failure");
        await verifyTestResponse(images[0], Buffer.from("expected"), new Response(failure === "bytes" ? "bad" : "expected",
          { headers: { "content-type": failure === "type" ? "application/octet-stream" : "image/webp" } }));
        return dependencies.publishAndVerify();
      },
      save: async (kind, ev) => { writes.push(kind + ":" + ev.status); },
    }));
    assert.deepEqual(writes, ["status:attempting", "status:failed"]);
  }
  let tick = 1_700_000_000_000;
  const failureTimer = new PhaseTimer({ runId: "52904620127", attempt: "1", sha: "a".repeat(40) }, () => (tick += 100));
  await assert.rejects(() => releaseNewTestCode(proof, {
    ...dependencies,
    execute: async () => { throw new Error("arn:aws:iam::123456789012:role/secret token=private-leak"); },
    save: async (kind, ev) => { if (kind === "status" && ev.status === "failed") throw new Error("Synthetic status-write outage"); },
  }, failureTimer));
  assert.equal(unlocked, false, "Unknown normal-release outcome must retain the owner lock");
  const failureSummary = failureTimer.summary();
  assert.equal(failureSummary.firstFailingPhase, "execution", "First failure must be preserved through status-write and cleanup failures");
  assert.equal(failureSummary.reasonCode, "execution-failed");
  assert.equal(failureSummary.lockState, "retained-uncertain");
  assert.match(failureSummary.nextAction, /reconcile/i);
  assert(!/123456789012|private-leak|arn:aws/.test(JSON.stringify(failureSummary)), "Sanitized timing summary must never leak raw provider errors");
  assert.equal(computeCriticalPathMs([{ startMs: 0, endMs: 100 }, { startMs: 50, endMs: 150 }, { startMs: 200, endMs: 250 }]), 200, "Overlapping intervals must be counted once");

  const successTimer = new PhaseTimer({ runId: "52904620127", attempt: "1", sha: "a".repeat(40) }, () => (tick += 50));
  await releaseNewTestCode(proof, {
    ...dependencies,
    verificationBase: async () => undefined,
    execute: async () => {},
    assertQuiescent: async () => {},
  }, successTimer);
  const successSummary = successTimer.summary();
  assert.equal(successSummary.firstFailingPhase, null);
  assert.equal(successSummary.reasonCode, "ok");
  assert.equal(successSummary.lockState, "released");
  assert(successSummary.criticalPathMs > 0);

  // H2 regression 1: lock acquisition fails after parameter creation (uncertain ownership must not report not-acquired).
  const lockFailTimer = new PhaseTimer({ runId: "52904620127", attempt: "1", sha: "a".repeat(40) }, () => (tick += 50));
  await assert.rejects(() => releaseNewTestCode(proof, {
    ...dependencies,
    lock: async () => { throw new Error("Synthetic ownership readback failure after PutParameter"); },
  }, lockFailTimer));
  const lockFailSummary = lockFailTimer.summary();
  assert.equal(lockFailSummary.firstFailingPhase, "lock-wait");
  assert.equal(lockFailSummary.reasonCode, "lock-failed");
  assert.equal(lockFailSummary.lockState, "retained-uncertain", "Failed lock acquisition must report uncertain lock ownership");
  assert.match(lockFailSummary.nextAction, /reconcile/i);

  // H2 regression 2: release succeeds, but unlock fails (must report lock-release failure and uncertain lock, never ok/none).
  const unlockFailTimer = new PhaseTimer({ runId: "52904620127", attempt: "1", sha: "a".repeat(40) }, () => (tick += 50));
  await assert.rejects(() => releaseNewTestCode(proof, {
    ...dependencies,
    lock: async () => async () => { throw new Error("Synthetic DeleteParameter failure"); },
    execute: async () => {},
    assertQuiescent: async () => {},
  }, unlockFailTimer));
  const unlockFailSummary = unlockFailTimer.summary();
  assert.equal(unlockFailSummary.firstFailingPhase, "lock-release");
  assert.equal(unlockFailSummary.reasonCode, "lock-release-failed");
  assert.equal(unlockFailSummary.lockState, "retained-uncertain", "Failed unlock after publication must report uncertain lock ownership");
  assert.match(unlockFailSummary.nextAction, /reconcile/i);

  // Follow-up regression: malformed approval decoding during setup + unhandled exception fallback cannot report firstFailure=none/reason=ok.
  const malformedTimer = new PhaseTimer({ runId: "52904620127", attempt: "1", sha: "a".repeat(40) }, () => (tick += 50));
  await assert.rejects(() => malformedTimer.run("setup", async () => { decodeState("not-valid-encoded-approval"); }));
  const malformedSummary = malformedTimer.summary();
  assert.equal(malformedSummary.firstFailingPhase, "setup");
  assert.equal(malformedSummary.reasonCode, "setup-failed");
  assert.equal(malformedSummary.lockState, "not-acquired");

  const unhandledTimer = new PhaseTimer({ runId: "52904620127", attempt: "1", sha: "a".repeat(40) }, () => (tick += 50));
  unhandledTimer.recordUnhandledFailure("setup", new Error("arn:aws:ssm::123456789012:parameter/secret"));
  const unhandledSummary = unhandledTimer.summary();
  assert.equal(unhandledSummary.firstFailingPhase, "setup");
  assert.equal(unhandledSummary.reasonCode, "setup-failed");
  assert(!/123456789012|parameter\/secret/.test(JSON.stringify(unhandledSummary)));
  const backend = await import("./release-backend").catch(() => null);
  assert(backend, "A correlated normal-release backend adapter is required");
  const directory = await mkdtemp(join(tmpdir(), "fl-release-"));
  try {
    const name = "release-fixture", id = `arn:aws:cloudformation:ap-southeast-2:000000000000:changeSet/${name}/fixture-id`;
    for (const outcome of ["success", "empty", "lost-create", "lost-execute", "timeout", "active-rollback", "unreadable", "foreign-pointer", "foreign-receipt", "journal-failed", "completion-journal-failed"] as const) {
      let executed = false;
      const records: Record<string, unknown>[] = [];
      const aws = (async (_service: string, operation: string) => {
        if (operation === "create-change-set") { if (outcome === "lost-create") throw new Error("Synthetic lost create"); return { Id: outcome === "foreign-receipt" ? "foreign" : id, StackId: app.id }; }
        if (operation === "execute-change-set") { executed = true; if (outcome === "lost-execute") throw new Error("Synthetic lost execute"); return {}; }
        if (operation === "describe-change-set") { if (outcome === "unreadable" && executed) throw new Error("Synthetic read outage"); return { ChangeSetId: id, StackId: app.id, StackName: app.name, Status: outcome === "empty" ? "FAILED" : "CREATE_COMPLETE", StatusReason: "No updates are to be performed.", ExecutionStatus: executed ? ["timeout", "active-rollback", "lost-execute"].includes(outcome) ? "EXECUTE_IN_PROGRESS" : "EXECUTE_COMPLETE" : "AVAILABLE", Changes: [] }; }
        if (operation === "describe-stacks") return { Stacks: [{ StackId: app.id, StackName: app.name, StackStatus: executed && outcome === "active-rollback" ? "UPDATE_ROLLBACK_IN_PROGRESS" : "UPDATE_COMPLETE", ChangeSetId: outcome === "foreign-pointer" ? "foreign" : executed ? id : "prior", Tags: Object.entries(app.tags).map(([Key, Value]) => ({ Key, Value })) }] };
        throw new Error("Unexpected synthetic backend operation");
      }) as AwsCommand;
      const adapter = backend.createCodeReleaseBackend(aws, { stackId: app.id, account: "000000000000", region: "ap-southeast-2", changeSetName: name, tags: app.tags }, { requestFile: join(directory, `${outcome}.json`), maxPolls: 2, pause: async () => {}, journal: async entry => { if (outcome === "journal-failed" || outcome === "completion-journal-failed" && entry.phase === "correlated-completion") throw new Error("Synthetic checkpoint failure"); records.push(entry); } });
      const run = async () => { const preview = await adapter.preview({ StackName: app.id, ChangeSetName: name, ChangeSetType: "UPDATE" }); if (!preview.empty) await adapter.execute(preview.id); };
      if (["success", "empty"].includes(outcome)) { await run(); await adapter.assertQuiescent(); assert.equal(records.at(-1)?.phase, "quiescent"); }
      else { await assert.rejects(run, outcome); await assert.rejects(() => adapter.assertQuiescent(), outcome); }
      assert(!JSON.stringify(records).includes("TemplateBody"), "Receipts must exclude source/secret payloads");
    }
    const manifest = await import("./release-manifest").catch(() => null);
    assert(manifest, "Complete delivery-control source coverage is required");
    for (const dir of ["scripts/fl-rebuild", "packages/shared/src", ".github/workflows", ".github/actions/validate"]) await mkdir(join(directory, dir), { recursive: true });
    const put = (path: string, text: string) => writeFile(join(directory, path), text);
    await put("package.json", "{}"); await put("pnpm-lock.yaml", "synthetic-lock"); await put("pnpm-workspace.yaml", "packages: []");
    await put("scripts/deploy-fl-test-ci.ts", 'import "./deployment-schedules"; import "../packages/shared/src/resourceIdentity";');
    await put("scripts/deploy-fl-prod-ci.ts", 'import "./deployment-schedules";');
    await put("scripts/deployment-schedules.ts", "export const schedule = 1;");
    await put("packages/shared/src/resourceIdentity.ts", "export const identity = 1;");
    const baseline = await manifest.collectDeliveryManifest(directory);
    for (const path of ["scripts/deployment-schedules.ts", "packages/shared/src/resourceIdentity.ts"]) {
      const original = await readFile(join(directory, path), "utf8"); await put(path, original + "\n// changed control");
      const changed = await manifest.collectDeliveryManifest(directory);
      assert.throws(() => assertManifest(changed, baseline, "delivery"), /independent verification/);
      await put(path, original);
    }
    await put("scripts/extra-control.ts", "export const control = 1;");
    await put("scripts/deployment-schedules.ts", 'import "./extra-control";');
    const added = await manifest.collectDeliveryManifest(directory);
    assert(added["scripts/extra-control.ts"]);
    assert.throws(() => assertManifest(added, baseline, "delivery"));
    await put("scripts/deployment-schedules.ts", "export const schedule = 1;"); await rm(join(directory, "scripts/extra-control.ts"));
    assert.throws(() => assertManifest(baseline, added, "delivery"));
    await put("scripts/deployment-schedules.ts", 'const name = "./extra-control"; import(name);');
    await assert.rejects(() => manifest.collectDeliveryManifest(directory), /statically enumerable/);
  } finally { await rm(directory, { recursive: true, force: true }); }
  await verifyEnvironmentDrift();
}

async function verifyTestRuntime() {
  const delivery = parseTemplate(await readFile("infra/aws/rebuild-delivery.yaml","utf8"));
  const roles = delivery.Resources as Record<string,{Condition:string;Properties:JsonObject}>;
  for (const key of ["TestRuntimeExecutionRole","TestRuntimeDeliveryRole","TestRuntimeSeparation"]) {
    assert.equal(roles[key].Condition,"TestRuntimeEnabled");
    assert.doesNotMatch(JSON.stringify(roles[key]),/fl-prod|iam:Put|lambda:UpdateFunctionCode|lambda:CreateFunction|secretsmanager:/);
  }
  assert.match(JSON.stringify(roles.TestRuntimeDeliveryRole),/job_workflow_ref/);
  assert.match(JSON.stringify(roles.TestRuntimeSeparation),/Deny/);
  assert.equal((delivery.Parameters as Record<string,JsonObject>).TestRuntimeToolSha.Default,"");
  const workflow = parseTemplate(await readFile(".github/workflows/prepare-test-runtime.yml","utf8"));
  assert.deepEqual(workflow.on,{workflow_call:null});
  assert.doesNotMatch(JSON.stringify(workflow),/fl-prod|pull_request_target/);
  const steps = (workflow.jobs as {prepare:{steps:{with?:{ref:string};run?:string}[]}}).prepare.steps;
  assert.match(steps[0].run ?? "", /TRUSTED_SHA.*EXPECTED_SHA/);
  assert.equal(steps[1].with?.ref,"$"+"{{ job.workflow_sha }}");
  await verifyRuntimeSequence(delivery);
  const source = await readFile("infra/aws/template.yaml", "utf8");
  const template = parseTemplate(source);
  const live = parseTemplate(source.replaceAll("nodejs26.x", "nodejs22.x"));
  const resources = live.Resources as Record<string, { Properties: JsonObject }>;
  for (const id of Object.values(testFunctions)) if (id !== "LogRetentionFunction") resources[id].Properties.CodeUri = "s3://fixture/" + id;
  const next = runtimeTemplate(live, template);
  assert.deepEqual(next, parseTemplate(JSON.stringify(live).replaceAll("nodejs22.x","nodejs26.x")));
  assert.throws(() => assertCodeOnlyChanges([], live, next));
  assert.throws(() => runtimeTemplate(next, template));
  assert.throws(() => runtimeTemplate(live, {...template, Description: "drift"}));
  const identities = Object.fromEntries(Object.entries(testFunctions).map(([purpose,id]) => [id,"fl-test-" + purpose]));
  const changes = Object.entries(identities).map(([LogicalResourceId, PhysicalResourceId]) => ({ ResourceChange: {
    LogicalResourceId, PhysicalResourceId, ResourceType:"AWS::Lambda::Function", Action:"Modify", Replacement:"False", Scope:["Properties"],
    Details:[{ChangeSource:"DirectModification", Evaluation:"Static", Target:{Attribute:"Properties", Name:"Runtime", RequiresRecreation:"Never"}}]
  }}));
  assertRuntimePreview(changes, identities, next);
  const logRetentionIds = { ...identities, ProjectLogRetention: "project-log-retention" };
  const withLogRetention = [...changes, { ResourceChange: {
    LogicalResourceId: "ProjectLogRetention", PhysicalResourceId: "project-log-retention",
    ResourceType: "Custom::ProjectLogRetention", Action: "Modify", Replacement: "Conditional", Scope: ["Properties"],
    Details: [{ ChangeSource: "ResourceAttribute", Evaluation: "Dynamic", CausingEntity: "LogRetentionFunction.Arn",
      Target: { Attribute: "Properties", Name: "ServiceToken", RequiresRecreation: "Conditionally" } }]
  }}];
  assertRuntimePreview(withLogRetention, logRetentionIds, next);
  for (const mutate of [
    (x: typeof withLogRetention) => { x[x.length - 1].ResourceChange.Replacement = "True"; },
    (x: typeof withLogRetention) => { x[x.length - 1].ResourceChange.Details[0].Target.RequiresRecreation = "Always"; },
    (x: typeof withLogRetention) => { (x[x.length - 1].ResourceChange.Details[0] as { CausingEntity?: string }).CausingEntity = "ApiFunction.Arn"; },
    (x: typeof withLogRetention) => { x[0].ResourceChange.Replacement = "Conditional"; },
  ]) {
    const copy = structuredClone(withLogRetention);
    mutate(copy);
    assert.throws(() => assertRuntimePreview(copy, logRetentionIds, next));
  }
  const alteredToken = structuredClone(next);
  (alteredToken.Resources as Record<string, { Properties: JsonObject }>).ProjectLogRetention.Properties.ServiceToken = "arn:aws:lambda:ap-southeast-2:000000000000:function:foreign";
  assert.throws(() => assertRuntimePreview(withLogRetention, logRetentionIds, alteredToken));

  // Full #173 twelve-change preview: 6 Lambda Runtime updates + 5 Schedule Target reevaluations + 1 ProjectLogRetention ServiceToken reevaluation.
  const scheduleEntries = Object.entries(next.Resources as Record<string, { Type: string; Properties: { Target?: { Arn?: { "Fn::GetAtt"?: [string, string] } } } }>)
    .filter(([, r]) => r.Type === "AWS::Scheduler::Schedule");
  assert.equal(scheduleEntries.length, 5, "Template must define the five expected EventBridge schedules");
  const twelveIdentities: Record<string, string> = { ...logRetentionIds };
  const scheduleChanges = scheduleEntries.map(([logicalId, resource]) => {
    const fnId = resource.Properties.Target?.Arn?.["Fn::GetAtt"]?.[0];
    assert(fnId, `Schedule ${logicalId} must reference its target Lambda ARN`);
    twelveIdentities[logicalId] = `fl-test-schedule-${logicalId}`;
    return {
      ResourceChange: {
        LogicalResourceId: logicalId,
        PhysicalResourceId: twelveIdentities[logicalId],
        ResourceType: "AWS::Scheduler::Schedule",
        Action: "Modify",
        Replacement: "False",
        Scope: ["Properties"],
        Details: [{
          ChangeSource: "ResourceAttribute",
          Evaluation: "Dynamic",
          CausingEntity: `${fnId}.Arn`,
          Target: { Attribute: "Properties", Name: "Target", RequiresRecreation: "Never" },
        }],
      },
    };
  });
  const twelveChanges = [...withLogRetention, ...scheduleChanges];
  assert.equal(twelveChanges.length, 12);
  assertRuntimePreview(twelveChanges, twelveIdentities, next);
  for (const mutate of [
    (x: typeof twelveChanges) => { x[x.length - 1].ResourceChange.Replacement = "Conditional"; },
    (x: typeof twelveChanges) => { x[x.length - 1].ResourceChange.PhysicalResourceId = "foreign-schedule"; },
    (x: typeof twelveChanges) => { (x[x.length - 1].ResourceChange.Details[0] as { CausingEntity?: string }).CausingEntity = "ApiFunction.Arn"; },
    (x: typeof twelveChanges) => {
      x.push({
        ResourceChange: {
          LogicalResourceId: "UnexpectedAddedResource",
          PhysicalResourceId: "extra",
          ResourceType: "AWS::S3::Bucket",
          Action: "Add",
          Replacement: "False",
          Scope: ["Properties"],
          Details: [{ ChangeSource: "DirectModification", Evaluation: "Static", Target: { Attribute: "Properties", Name: "BucketName", RequiresRecreation: "Never" } }],
        },
      });
    },
  ]) {
    const copy = structuredClone(twelveChanges);
    mutate(copy);
    assert.throws(() => assertRuntimePreview(copy, twelveIdentities, next));
  }
  const reference = structuredClone(changes);
  reference.find(c=>c.ResourceChange.LogicalResourceId==="ApiFunction")!.ResourceChange.Details.push({
    ...{CausingEntity:"UpdatePricesFunction"}, ChangeSource:"ResourceReference",Evaluation:"Dynamic",
    Target:{Attribute:"Properties",Name:"Environment",RequiresRecreation:"Never"}
  });
  assertRuntimePreview(reference,identities,next);
  const altered = structuredClone(next);
  const api = (altered.Resources as Record<string,{Properties:JsonObject}>).ApiFunction;
  api.Properties.Environment = { Variables:{} };
  assert.throws(()=>assertRuntimePreview(reference,identities,altered));
  for (const bad of [changes.slice(1),changes.concat(changes),...["Code","Environment","Role"].map(Name => {
    const copy = structuredClone(changes);
    copy[0].ResourceChange.Details[0].Target.Name = Name;
    return copy;
  })]) assert.throws(() => assertRuntimePreview(bad, identities, next));
  for (const delta of [{Action:"Add"},{Replacement:"True"},{PhysicalResourceId:"foreign"}]) {
    const copy = structuredClone(changes);
    Object.assign(copy[0].ResourceChange,delta);
    assert.throws(() => assertRuntimePreview(copy,identities,next));
  }
  const controls = await candidateControls(fixtureTarget);
  const prior = {commit:"a".repeat(40), confirmedAt:"fixture", evidence:"fixture", ...structuredClone(controls)};
  prior.files["infra/aws/template.yaml"] = sha256("previous");
  prior.delivery[".github/workflows/ci.yml"] = sha256("previous");
  const previous = encodeState(prior), commit = "b".repeat(40);
  const receipt = {previous:sha256(previous), candidate:sha256(canonical(controls))};
  const prepared = prepareBaseline(previous, controls, commit, receipt,"123-1")!;
  assert(prepared.runtime);
  assert.equal(decodeState<typeof prior>(prepared.value).commit,commit);
  assert.equal(prepareBaseline(prepared.value,controls,commit,receipt,"123-2"),undefined);
  assert.throws(() => prepareBaseline(previous,controls,commit,{...receipt,previous:"stale"},"123-1"));
  assert.throws(() => prepareBaseline(encodeState({...prior,heldCommit:commit}),controls,commit,receipt,"123-1"));
  const account = "000000000000", region = "ap-southeast-2";
  let wrong = false;
  const mock: AwsCommand = async <T>(service:string,operation:string,args:readonly string[] = []) => {
    assert.equal(service,"lambda");
    if (operation === "get-function-concurrency") return {} as T;
    assert.equal(operation,"get-function-configuration");
    return { FunctionArn:"arn:aws:lambda:" + region + ":" + account + ":function:" + args[1],
      State:"Active",LastUpdateStatus:"Successful",CodeSha256:"fixture",
      Runtime:wrong && args[1].endsWith("log-retention") ? "nodejs22.x" : "nodejs26.x" } as T;
  };
  assert.equal(Object.keys(await readFunctions(mock,"nodejs26.x",account,region)).length,6);
  wrong = true;
  await assert.rejects(() => readFunctions(mock,"nodejs26.x",account,region));
}

async function verifyRuntimeSequence(delivery: JsonObject) {
  const pin = "d".repeat(40), account = "000000000000", region = "ap-southeast-2";
  const id = "arn:aws:cloudformation:" + region + ":" + account + ":stack/fl-test-delivery/fixture";
  const parameters = { EnvironmentName:"test",BindDelivery:"true",TestRuntimeToolSha:pin,
    GithubSubject:"repo:bluewuxi/family-ledger:environment:fl-test",ProtectedDistributionArns:"fixture" };
  const observed = {StackId:id,StackName:"fl-test-delivery",StackStatus:"UPDATE_COMPLETE",
    Parameters:Object.entries(parameters).map(([ParameterKey,ParameterValue])=>({ParameterKey,ParameterValue}))};
  const calls:string[] = [];
  let role = "runtime";
  const probe:AwsCommand = async <T>(service:string,operation:string,args:readonly string[]=[])=>{
    assert.equal(service,"cloudformation");
    calls.push(operation);
    if (operation==="get-template") return {TemplateBody:delivery} as T;
    assert.equal(operation,"describe-stacks");
    return {Stacks:[args[1]===id ? observed : {StackId:"application",RoleARN:"arn:aws:iam::"+account+":role/fl-test-"+role+"-execution-role"}]} as T;
  };
  await assertInstalledDelivery(probe,id,pin,delivery);
  assert.deepEqual(calls,["describe-stacks","get-template"]);
  await assert.rejects(()=>assertInstalledDelivery(probe,id,"e".repeat(40),delivery),/pin mismatch/);
  await assert.rejects(()=>assertInstalledDelivery(probe,id,pin,{}),/template mismatch/);
  await assert.rejects(()=>assertTestCodeRole(probe,"application",account),/not restored/);
  role = "code";
  await assertTestCodeRole(probe,"application",account);
  await assert.rejects(()=>verifyDeliveryPolicies(delivery,{...parameters,EnvironmentName:"prod"},{},account,region,probe,{stackId:id,trustedSha:pin}),/Invalid TEST/);
  await assert.rejects(()=>verifyDeliveryPolicies(delivery,parameters,{},account,region,probe),/pin required/);
  assert.throws(()=>assertRuntimeWindow(new Date("2026-12-30T22:10:00Z")));
  assert.throws(()=>assertRuntimeWindow(new Date("2026-12-30T07:00:00Z")));
  assertRuntimeWindow(new Date("2026-12-30T15:00:00Z"));

  // Narrowed scheduled-job window coverage: exact boundaries, delivery-only vs runtime transitions, fail-closed unknown transitions, and explicit stage attribution.
  const windowBoundaries = {
    shanghaiBeforeStart: new Date("2026-12-30T20:59:59Z"), // 04:59:59 Asia/Shanghai
    shanghaiAtStart: new Date("2026-12-30T21:00:00Z"),     // 05:00:00 Asia/Shanghai
    shanghaiBeforeEnd: new Date("2026-12-31T00:59:59Z"),   // 08:59:59 Asia/Shanghai
    shanghaiAtEnd: new Date("2026-12-31T01:00:00Z"),       // 09:00:00 Asia/Shanghai
    aucklandBeforeStart: new Date("2026-12-30T05:59:59Z"), // 18:59:59 Pacific/Auckland (NZDT)
    aucklandAtStart: new Date("2026-12-30T06:00:00Z"),     // 19:00:00 Pacific/Auckland (NZDT)
    aucklandBeforeEnd: new Date("2026-12-30T08:59:59Z"),   // 21:59:59 Pacific/Auckland (NZDT)
    aucklandAtEnd: new Date("2026-12-30T09:00:00Z"),       // 22:00:00 Pacific/Auckland (NZDT)
  };
  const deliveryOnlyControls = await candidateControls(fixtureTarget);
  const deliveryOnlyPrior = { commit: "a".repeat(40), confirmedAt: "fixture", evidence: "fixture", ...structuredClone(deliveryOnlyControls) };
  deliveryOnlyPrior.delivery[".github/workflows/ci.yml"] = sha256("previous-delivery");
  const deliveryOnlyPrev = encodeState(deliveryOnlyPrior);
  const deliveryOnlyTransition = prepareBaseline(deliveryOnlyPrev, deliveryOnlyControls, "c".repeat(40), {
    previous: sha256(deliveryOnlyPrev),
    candidate: sha256(canonical(deliveryOnlyControls)),
  }, "124-1")!;
  assert.equal(deliveryOnlyTransition.runtime, false, "Delivery-only baseline transition must report runtime=false");

  // Delivery-only transitions pass inside and outside both protected windows, including exact boundaries.
  for (const [label, now] of Object.entries(windowBoundaries)) {
    assert.doesNotThrow(() => assertScheduledJobWindowForTransition(deliveryOnlyTransition, now), `Delivery-only transition should pass at ${label}`);
  }
  // Runtime transitions are blocked inside both windows (inclusive of start, exclusive of end) and allowed outside.
  const runtimeTransition = { runtime: true };
  for (const blocked of [windowBoundaries.shanghaiAtStart, windowBoundaries.shanghaiBeforeEnd, windowBoundaries.aucklandAtStart, windowBoundaries.aucklandBeforeEnd]) {
    assert.throws(() => assertScheduledJobWindowForTransition(runtimeTransition, blocked), /TEST scheduled job window/);
  }
  for (const allowed of [windowBoundaries.shanghaiBeforeStart, windowBoundaries.shanghaiAtEnd, windowBoundaries.aucklandBeforeStart, windowBoundaries.aucklandAtEnd]) {
    assert.doesNotThrow(() => assertScheduledJobWindowForTransition(runtimeTransition, allowed));
  }
  // Unknown or ambiguous transition objects must fail closed.
  for (const invalid of [undefined, null, {}, { runtime: "false" }, { runtime: 0 }]) {
    assert.throws(() => assertScheduledJobWindowForTransition(invalid as { runtime?: unknown }, windowBoundaries.shanghaiAtEnd), /Unsupported TEST transition/);
  }
  // Explicit runtime-window stage attribution in test-runtime-ci.ts (never misattributed to control-digests).
  const runtimeCiSource = await readFile("scripts/fl-rebuild/test-runtime-ci.ts", "utf8");
  const windowStageMatches = runtimeCiSource.match(/stage = "runtime-window";\r?\n\s*assertScheduledJobWindowForTransition\(next, new Date\(\)\);/g) ?? [];
  assert.equal(windowStageMatches.length, 2, "Both pre-lock and pre-execute window checks must attribute failures to stage=runtime-window");
  assert(!/\bassertRuntimeWindow\(/.test(runtimeCiSource), "test-runtime-ci.ts must route window checks through assertScheduledJobWindowForTransition");
  for (const outcome of ["preflight","unknown","lost","version","content","migration","ok"]) {
    const events:string[] = [];
    const attempt = withRuntimeLock(async()=>{events.push("unlock");},async()=>{
      events.push("quiescent");
      if (outcome==="unknown") throw new Error("Unknown preview");
    },async begin=>{
      if (outcome==="preflight" || outcome==="unknown") throw new Error("Preflight");
      begin();
      await registerVerifiedBaseline(13,"candidate","approved",async()=>{
        events.push("write");
        if (outcome==="lost") throw new Error("Lost receipt");
        return outcome==="version" ? 15 : 14;
      },async()=>{events.push("read");return {version:14,value:outcome==="content" ? "wrong" : "candidate"};},
      async()=>{events.push("migration");return outcome==="migration" ? "wrong" : "approved";});
    });
    if (outcome==="ok") await attempt;
    else await assert.rejects(attempt);
    assert.deepEqual(events,({
      preflight:["quiescent","unlock"], unknown:["quiescent"], lost:["write"], version:["write"],
      content:["write","read"], migration:["write","read","migration"], ok:["write","read","migration","unlock"]
    } as Record<string,string[]>)[outcome]);
  }
}

// Keep all actual transports synthetic; no inherited credentials or live target is used.
async function verifyEnvironmentDrift(): Promise<void> {
  const template = parseTemplate(await readFile("infra/aws/template.yaml", "utf8"));
  const environments = await import("./lambda-environment").catch(() => null);
  assert(environments, "Complete resolved Lambda environments must be compared");
  const parameters = Object.fromEntries(Object.entries(template.Parameters as Record<string, { Default?: string }>).map(([k, v]) => [k, v.Default ?? "fixture-attempt"]));
  Object.assign(parameters, { EnvironmentName: "test", DomainMode: "generated", DatabaseBindingState: "unbound", EndpointBindingState: "unresolved", EnableRuntime: "false", EnableScheduledJobs: "false" });
  const functions = { "api": "ApiFunction", "update-fx-rates": "UpdateFxRatesFunction", "update-prices": "UpdatePricesFunction", "portfolio-snapshots": "GeneratePortfolioSnapshotsFunction", "backup-ledger-data": "BackupLedgerDataFunction" };
  const arns = Object.fromEntries(Object.entries(functions).map(([purpose, logical]) => [logical, `arn:aws:lambda:ap-southeast-2:000000000000:function:fl-test-${purpose}`]));
  arns.SchedulerExecutionRole = "arn:aws:iam::000000000000:role/fl-test-scheduler-role";
  const expectedSchedules = Object.values(template.Resources as Record<string, JsonObject>).filter(r => r.Type === "AWS::Scheduler::Schedule").map(r => resolveSchedule(r.Properties, { ...parameters, JobsScheduleGroup: "fl-test-jobs" }, arns) as JsonObject);
  const base = Object.fromEntries(Object.entries(functions).map(([purpose, id]) => [purpose, environments.resolveLambdaEnvironment(template, id, parameters, "000000000000", "ap-southeast-2")]));
  assert.equal(base.api.STATEMENT_BUCKET_NAME, "fl-test-attachments-000000000000-ap-southeast-2");
  assert.equal(base.api.UPDATE_PRICES_FUNCTION_NAME, "fl-test-update-prices");
  const bound = { ...parameters, DatabaseBindingState: "bound", EndpointBindingState: "resolved", EnableRuntime: "true", ExpectedSupabaseProjectRef: "newproject", BoundWebOrigin: "https://fixture.cloudfront.net" };
  const active = environments.resolveLambdaEnvironment(template, "ApiFunction", bound, "000000000000", "ap-southeast-2");
  assert.equal(active.SUPABASE_URL_PARAM, "/fl/test/secrets/supabase/url");
  assert.equal(active.EXPECTED_SUPABASE_PROJECT_REF, "newproject");
  for (const key of Object.keys(active)) {
    const missing = { ...active }; delete missing[key];
    assert.throws(() => environments.assertLambdaEnvironment(missing, active));
  }
  for (const purpose of Object.keys(base)) for (const mutation of ["valid", ...Object.keys(base[purpose]), "FOREIGN_EXTRA"]) {
    const aws = (async (_service: string, operation: string, args: readonly string[] = []) => {
      if (operation === "describe-stacks") return { Stacks: [{ Parameters: Object.entries(parameters).map(([ParameterKey, ParameterValue]) => ({ ParameterKey, ParameterValue })) }] };
      if (operation === "get-function-configuration") { const current = args[args.indexOf("--function-name") + 1].slice("fl-test-".length); const env = { ...base[current] }; if (current === purpose && mutation !== "valid") env[mutation] = "foreign"; return { State: "Active", LastUpdateStatus: "Successful", Role: `arn:aws:iam::000000000000:role/fl-test-${current === "api" ? "api" : "jobs"}-role`, Environment: { Variables: env } }; }
      if (operation === "get-function-concurrency") return { ReservedConcurrentExecutions: 0 };
      if (operation === "list-schedules") return { Schedules: expectedSchedules.map(s => ({ Name: s.Name, State: "DISABLED" })) };
      if (operation === "get-schedule") return expectedSchedules.find(s => s.Name === args[args.indexOf("--name") + 1]);
      if (operation === "get-api") return {};
      throw new Error("Unexpected environment fixture request");
    }) as AwsCommand;
    const operation = () => createTargetProbe(fixtureTarget, aws).runtimeState(fixtureStack("fl-test"), fixtureTarget);
    if (mutation === "valid") await operation(); else await assert.rejects(operation, `Drift must be rejected: ${purpose}/${mutation}`);
  }
}
