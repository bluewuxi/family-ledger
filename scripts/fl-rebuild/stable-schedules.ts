import { canonical, type JsonObject } from "../deployment-policy";
import { resolveSchedule, assertLiveSchedule } from "../deployment-schedules";
import type { AwsCommand } from "./aws";

export interface ScheduleReferenceChange {
  ResourceChange?: { LogicalResourceId: string; ResourceType: string; Action: string; Replacement: string; PhysicalResourceId?: string;
    Details?: { Target?: { Name?: string; RequiresRecreation?: string }; Evaluation?: string; ChangeSource?: string; CausingEntity?: string }[] };
}
/** An operator opt-in permits reference reevaluation, never a schedule configuration change. */
export async function verifyStableScheduleReferences(changes: readonly ScheduleReferenceChange[], before: Record<string,string>, after: Record<string,string>, template: JsonObject, account: string, region: string, aws: AwsCommand): Promise<void> {
  if (before.EnableScheduledJobs !== "false" || after.EnableScheduledJobs !== "false") throw new Error("Schedules must remain independently disabled.");
  const sources = { UpdateFxRatesSchedulerSchedule: "UpdateFxRatesFunction", UpdatePricesSchedulerSchedule: "UpdatePricesFunction", FundRockNavSchedulerSchedule: "UpdatePricesFunction", GeneratePortfolioSnapshotsSchedulerSchedule: "GeneratePortfolioSnapshotsFunction", BackupLedgerDataSchedulerSchedule: "BackupLedgerDataFunction" } as Record<string,string>;
  const purposes = { UpdateFxRatesFunction:"update-fx-rates", UpdatePricesFunction:"update-prices", GeneratePortfolioSnapshotsFunction:"portfolio-snapshots", BackupLedgerDataFunction:"backup-ledger-data" } as Record<string,string>;
  const arns = Object.fromEntries(Object.entries(purposes).map(([id,purpose])=>[id,`arn:aws:lambda:${region}:${account}:function:fl-test-${purpose}`]));
  arns.SchedulerExecutionRole = `arn:aws:iam::${account}:role/fl-test-scheduler-role`;
  const resources = template.Resources as Record<string,JsonObject>;
  for (const [id,source] of Object.entries(sources)) {
    const resource = resources[id];
    if (resource?.Type !== "AWS::Scheduler::Schedule") throw new Error("The accepted schedule template is incomplete.");
    const first = resolveSchedule(resource.Properties,{...before,JobsScheduleGroup:"fl-test-jobs"},arns) as JsonObject;
    const second = resolveSchedule(resource.Properties,{...after,JobsScheduleGroup:"fl-test-jobs"},arns) as JsonObject;
    if (canonical(first) !== canonical(second) || second.State !== "DISABLED") throw new Error("Schedule configuration changes are forbidden.");
    const live = await aws<JsonObject>("scheduler","get-schedule",["--group-name","fl-test-jobs","--name",String(first.Name)]);
    assertLiveSchedule(first,live); assertLiveSchedule(second,live);
    for (const {ResourceChange:c} of changes.filter(change=>change.ResourceChange?.LogicalResourceId === id)) {
      const functionChange = changes.find(change=>change.ResourceChange?.LogicalResourceId === source)?.ResourceChange;
      if (!c || c.ResourceType !== "AWS::Scheduler::Schedule" || c.Action !== "Modify" || c.Replacement !== "False" || c.PhysicalResourceId !== first.Name || !c.Details?.length || c.Details.some(d=>d.Target?.Name !== "Target" || d.Target.RequiresRecreation !== "Never" || d.Evaluation !== "Dynamic" || d.ChangeSource !== "ResourceAttribute" || d.CausingEntity !== `${source}.Arn`) || functionChange?.ResourceType !== "AWS::Lambda::Function" || functionChange.Action !== "Modify" || functionChange.Replacement !== "False" || functionChange.PhysicalResourceId !== `fl-test-${purposes[source]}`) throw new Error("Schedule propagation is not an unchanged owned function ARN.");
    }
  }
  if (changes.some(change=>change.ResourceChange?.ResourceType === "AWS::Scheduler::Schedule" && !(change.ResourceChange.LogicalResourceId in sources))) throw new Error("Unknown schedule change.");
}
