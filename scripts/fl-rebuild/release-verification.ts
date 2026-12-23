import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fixtureExpectations, fixtureProbe, fixtureStack, fixtureTarget } from "./fixtures";
import { verifyBoundTarget, type BoundExpectations } from "./target";
import { releaseNewTestCode, type CodeReleaseDependencies } from "./delivery";
import { assertManifest, parseTemplate, type JsonObject } from "../deployment-policy";
import { createTargetProbe, matchesConcurrency, type AwsCommand } from "./aws";
import { resolveSchedule } from "../deployment-schedules";

export async function verifyReleaseCorrections(): Promise<void> {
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
  await assert.rejects(() => releaseNewTestCode(proof, dependencies));
  assert.equal(unlocked, false, "Unknown normal-release outcome must retain the owner lock");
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
