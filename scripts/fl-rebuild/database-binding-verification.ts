import assert from "node:assert/strict";
import { resolveLambdaEnvironment, runtimeFunctionIds } from "./lambda-environment";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDatabaseBindingDependencies } from "./bind-database-runtime";
import { fixtureExpectations, fixtureProbe, fixtureStack, fixtureTarget } from "./fixtures";
import { verifyBoundTarget, type BoundExpectations, type DatabaseHandoff } from "./target";
import type { AwsCommand } from "./aws";
import { parseTemplate, type JsonObject } from "../deployment-policy";
import { resolveSchedule } from "../deployment-schedules";
import { verifyStableScheduleReferences, type ScheduleReferenceChange } from "./stable-schedules";

/** Real binding adapter; all cloud calls are synthetic and evidence is disposable. */
export async function verifyDatabaseBindingCompletion(): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), "fl-binding-"));
  try {
    const handoff: DatabaseHandoff = { projectRef: "newproject", apiUrl: "https://newproject.supabase.co", host: "aws-1-ap-southeast-2.pooler.supabase.com", user: "postgres.newproject", database: "postgres", port: 5432, backup: { identity: "fixture", capturedAt: "2026-12-04T00:00:00Z", sha256: "a".repeat(64), format: 17 }, schemaEvidence: "fixture-schema", restoreEvidence: "fixture-restore", identityEvidence: "fixture-identity", leaseEvidence: "fixture-leases", dependencies: { auth: "pending", tradingSecrets: "pending", attachments: "pending", versions: "pending" } };
    const stacks = [fixtureStack("fl-test"), fixtureStack("fl-test-delivery")];
    stacks[1].outputs.ProvisioningRoleArn = "arn:aws:iam::000000000000:role/fl-test-provisioning-role";
    stacks[1].outputs.ArtifactBucket = "fl-test-artifacts-000000000000-ap-southeast-2";
    const expectations: BoundExpectations = { ...fixtureExpectations, ownedStacks: stacks.map(s => ({ name: s.name, id: s.id, attempt: "fixture-attempt" })), originalProjectRef: "oldproject", handoff };
    const target = { ...fixtureTarget, database: { state: "bound", projectRef: handoff.projectRef, readinessEvidence: handoff.restoreEvidence } } as const;
    await assert.rejects(() => verifyBoundTarget(target, { ...expectations,
      handoff: { ...handoff, backup: { ...handoff.backup, format: 18 } } }, fixtureProbe(stacks), "database-binding"), /restore, schema/);
    const proof = await verifyBoundTarget(target, expectations, fixtureProbe(stacks), "database-binding");
    const values = { DatabaseBindingState: "bound", ExpectedSupabaseProjectRef: handoff.projectRef, DatabaseReadinessEvidence: handoff.restoreEvidence, EnableRuntime: "false", EnableScheduledJobs: "false" };
    const profile = JSON.parse(await readFile("infra/aws/parameters.test.json", "utf8")) as Record<string,string>;
    const boundParameters = { ...profile, ...values };
    const template = parseTemplate(await readFile("infra/aws/template.yaml", "utf8"));
    for (const outcome of ["delayed", "fast", "stale", "wrong-change", "wrong-stack", "failed", "missing-execution", "lost-execute", "preview-identity", "preview-parameters", "preview-extra", "runtime-drift", "template-drift"] as const) {
      let executed = false, polls = 0, request: Record<string, unknown> = {};
      const events: string[] = [];
      const id = "arn:aws:cloudformation:ap-southeast-2:000000000000:changeSet/database-binding-fixture/fixture-id";
      const original = { ...boundParameters, DatabaseBindingState: "unbound", ExpectedSupabaseProjectRef: "", DatabaseReadinessEvidence: "" };
      const pairs = (v: Record<string,string>) => Object.entries(v).map(([ParameterKey, ParameterValue]) => ({ ParameterKey, ParameterValue }));
      const aws = (async (_service: string, operation: string, args: readonly string[] = []) => {
        events.push(operation);
        if (operation === "describe-stacks") return { Stacks: [{ StackName: "fl-test", StackId: outcome === "wrong-stack" && executed ? "foreign" : stacks[0].id, StackStatus: executed && outcome === "failed" ? "UPDATE_ROLLBACK_COMPLETE" : "UPDATE_COMPLETE", ChangeSetId: executed && outcome !== "stale" && (outcome !== "delayed" || polls > 1) ? outcome === "wrong-change" ? "foreign" : id : "prior", RoleARN: stacks[1].outputs.ProvisioningRoleArn, Tags: Object.entries(stacks[0].tags).map(([Key, Value])=>({Key,Value})), Parameters: pairs(executed ? boundParameters : original), Outputs: Object.entries(executed ? boundParameters : original).map(([OutputKey,OutputValue])=>({OutputKey,OutputValue})) }] };
        if (operation === "create-change-set") { request = JSON.parse(await readFile(args[1].slice(7), "utf8")); return { Id: id, StackId: stacks[0].id }; }
        if (operation === "wait") return {};
        if (operation === "get-template") return {TemplateBody:outcome === "template-drift" ? {...template,Description:"drift"} : template};
        if (operation === "describe-change-set") {
          if (executed) polls++;
          return { ChangeSetId: outcome === "preview-identity" ? "foreign" : id, StackId: stacks[0].id, StackName: "fl-test", Status: "CREATE_COMPLETE", ExecutionStatus: outcome === "missing-execution" && executed ? undefined : executed ? outcome === "failed" ? "EXECUTE_FAILED" : outcome === "delayed" && polls === 1 ? "EXECUTE_IN_PROGRESS" : "EXECUTE_COMPLETE" : "AVAILABLE", Tags: Object.entries(stacks[0].tags).map(([Key,Value])=>({Key,Value})), Parameters: pairs(outcome === "preview-parameters" ? { ...boundParameters, EnableRuntime: "true" } : boundParameters), Changes: [{ ResourceChange: { LogicalResourceId: outcome === "preview-extra" ? "Foreign" : "ApiFunction", ResourceType: "AWS::Lambda::Function", Action: "Modify", Replacement: "False", Details: [{ Target: { Name: "Environment", RequiresRecreation: "Never" } }] } }] };
        }
        if (operation === "execute-change-set") { executed = true; if (outcome === "lost-execute") throw new Error("Synthetic lost execute response"); return {}; }
        if (operation === "get-function-configuration") return { State: "Active", LastUpdateStatus: "Successful", Role: `arn:aws:iam::000000000000:role/fl-test-${args[1] === "fl-test-api" ? "api" : "jobs"}-role`, Environment: { Variables: resolveLambdaEnvironment(template,runtimeFunctionIds[args[1].slice("fl-test-".length)],boundParameters,"000000000000","ap-southeast-2") } };
        if (operation === "get-function-concurrency") return { ReservedConcurrentExecutions: outcome === "runtime-drift" ? 1 : 0 };
        if (operation === "list-schedules") return {Schedules:["update-fx-rates","update-prices","fundrock-nav","portfolio-snapshots","backup-ledger-data"].map(p=>({Name:`fl-test-${p}`,State:"DISABLED"}))};
        if (operation === "get-schedule") {
          const arns=Object.fromEntries(Object.entries({UpdateFxRatesFunction:"update-fx-rates",UpdatePricesFunction:"update-prices",GeneratePortfolioSnapshotsFunction:"portfolio-snapshots",BackupLedgerDataFunction:"backup-ledger-data"}).map(([id,p])=>[id,`arn:aws:lambda:ap-southeast-2:000000000000:function:fl-test-${p}`]));
          arns.SchedulerExecutionRole="arn:aws:iam::000000000000:role/fl-test-scheduler-role";
          for(const resource of Object.values(template.Resources as Record<string,JsonObject>))if(resource.Type==="AWS::Scheduler::Schedule") {const expected=resolveSchedule(resource.Properties,{...boundParameters,JobsScheduleGroup:"fl-test-jobs"},arns) as JsonObject;if(expected.Name===args[3])return expected;}
        }
        if (operation === "get-api") return {};
        throw new Error(`Unexpected synthetic binding operation ${operation}`);
      }) as AwsCommand;
      // Adapter options substitute timing/evidence only; no live SDK method is invoked.
      const templateUrl="https://fl-test-artifacts-000000000000-ap-southeast-2.s3.ap-southeast-2.amazonaws.com/accepted-template.json?versionId=fixture-version";
      const adapter = createDatabaseBindingDependencies(proof, aws, { authorize: async()=>{}, credentials: async()=>({url: handoff.apiUrl,serviceKey:"fixture"}), journal: async()=>{} }, { directory: join(root,outcome), pause: async()=>{}, maxPolls: 3,template:{url:templateUrl,body:template} });
      if (outcome === "delayed" || outcome === "fast" || outcome === "runtime-drift") {
        await adapter.updateHeldBinding(values);
        assert(polls >= (outcome === "delayed" ? 2 : 1), "Completion must correlate the executed change set, not the prior stack status");
        if (outcome === "runtime-drift") { await assert.rejects(()=>adapter.readBinding(), /concurrency/); assert(events.includes("get-function-concurrency")); }
        else { assert.equal((await adapter.readBinding()).held,true); assert.equal(events.filter(e=>e === "get-function-concurrency").length,5); }
      } else await assert.rejects(()=>adapter.updateHeldBinding(values), outcome);
      if(outcome !== "template-drift") {assert.equal(request.UsePreviousTemplate,undefined);assert.equal(request.TemplateURL,templateUrl);}
      assert(!events.includes("delete-stack") && !events.includes("delete-change-set"));
      if (outcome.startsWith("preview-")) assert(!executed, "Unreviewed preview must not execute");
    }
    const mapping={UpdateFxRatesSchedulerSchedule:"UpdateFxRatesFunction",UpdatePricesSchedulerSchedule:"UpdatePricesFunction",FundRockNavSchedulerSchedule:"UpdatePricesFunction",GeneratePortfolioSnapshotsSchedulerSchedule:"GeneratePortfolioSnapshotsFunction",BackupLedgerDataSchedulerSchedule:"BackupLedgerDataFunction"};
    const purposes={UpdateFxRatesFunction:"update-fx-rates",UpdatePricesFunction:"update-prices",GeneratePortfolioSnapshotsFunction:"portfolio-snapshots",BackupLedgerDataFunction:"backup-ledger-data"};
    const arns=Object.fromEntries(Object.entries(purposes).map(([id,p])=>[id,`arn:aws:lambda:ap-southeast-2:000000000000:function:fl-test-${p}`]));arns.SchedulerExecutionRole="arn:aws:iam::000000000000:role/fl-test-scheduler-role";
    const schedules=Object.fromEntries(Object.entries(template.Resources as Record<string,JsonObject>).filter(([,r])=>r.Type==="AWS::Scheduler::Schedule").map(([id,r])=>[id,resolveSchedule(r.Properties,{...profile,JobsScheduleGroup:"fl-test-jobs"},arns) as JsonObject]));
    const changes:ScheduleReferenceChange[]=[...Object.entries(purposes).map(([id,p])=>({ResourceChange:{LogicalResourceId:id,ResourceType:"AWS::Lambda::Function",Action:"Modify",Replacement:"False",PhysicalResourceId:`fl-test-${p}`}})),...Object.entries(mapping).map(([id,source])=>({ResourceChange:{LogicalResourceId:id,ResourceType:"AWS::Scheduler::Schedule",Action:"Modify",Replacement:"False",PhysicalResourceId:String(schedules[id].Name),Details:[{Target:{Name:"Target",RequiresRecreation:"Never"},Evaluation:"Dynamic",ChangeSource:"ResourceAttribute",CausingEntity:source+".Arn"}]}}))];
    let reads=0,drift=false;
    const scheduleAws=(async(_service:string,operation:string,args:readonly string[])=>{assert.equal(operation,"get-schedule");reads++;const result=structuredClone(Object.values(schedules).find(s=>s.Name===args[3])!);if(drift)result.State="ENABLED";return result;}) as AwsCommand;
    const verify=(candidate:ScheduleReferenceChange[],after=boundParameters)=>verifyStableScheduleReferences(candidate,profile,after,template,"000000000000","ap-southeast-2",scheduleAws);
    await verify(changes);assert.equal(reads,5);
    for(const mutation of ["direct","state","replacement","foreign-function","unknown-schedule"]){const candidate=structuredClone(changes),c=candidate[4].ResourceChange!;if(mutation==="direct")c.Details![0].ChangeSource="DirectModification";if(mutation==="state")c.Details![0].Target!.Name="State";if(mutation==="replacement")c.Replacement="True";if(mutation==="foreign-function")candidate[0].ResourceChange!.PhysicalResourceId="foreign-function";if(mutation==="unknown-schedule")c.LogicalResourceId="ForeignSchedule";await assert.rejects(()=>verify(candidate));}
    await assert.rejects(()=>verify(changes,{...boundParameters,EnableScheduledJobs:"true"}));
    drift=true;await assert.rejects(()=>verify(changes),/drift/);
  } finally { await rm(root, { recursive: true, force: true }); }
}
