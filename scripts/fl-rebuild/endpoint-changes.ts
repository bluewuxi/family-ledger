/** Endpoint updates can propagate unchanged ARNs into dependent properties. */
export const endpointUpdateProperties: Readonly<Record<string, readonly string[]>> = {
  StatementBucket: ["CorsConfiguration"], StatementBucketPolicy: ["PolicyDocument"],
  LedgerHttpApi: ["CorsConfiguration", "Body"], ApiExecutionRole: ["Policies"],
  ApiFunction: ["Environment", "Role"], UpdateFxRatesFunction: ["Environment"],
  UpdatePricesFunction: ["Environment"], GeneratePortfolioSnapshotsFunction: ["Environment"],
  BackupLedgerDataFunction: ["Environment"], WebSecurityHeadersPolicy: ["ResponseHeadersPolicyConfig"],
  UpdateFxRatesSchedulerSchedule: ["Target"], UpdatePricesSchedulerSchedule: ["Target"],
  FundRockNavSchedulerSchedule: ["Target"], GeneratePortfolioSnapshotsSchedulerSchedule: ["Target"],
  BackupLedgerDataSchedulerSchedule: ["Target"]
};
interface RawChange {
  ResourceChange?: {
    LogicalResourceId: string; ResourceType: string; Action: string; Replacement?: string; PhysicalResourceId?: string;
    Details?: { Target?: { Name?: string }; Evaluation?: string; ChangeSource?: string; CausingEntity?: string }[];
  };
}
const references: Readonly<Record<string, { property: string; source: string; sourceType: string; type: string }>> = {
  ApiExecutionRole: { property: "Policies", source: "StatementBucket", sourceType: "AWS::S3::Bucket", type: "AWS::IAM::Role" },
  StatementBucketPolicy: { property: "PolicyDocument", source: "StatementBucket", sourceType: "AWS::S3::Bucket", type: "AWS::S3::BucketPolicy" },
  ApiFunction: { property: "Role", source: "ApiExecutionRole", sourceType: "AWS::IAM::Role", type: "AWS::Lambda::Function" },
  ...Object.fromEntries(Object.entries({ UpdateFxRatesSchedulerSchedule: "UpdateFxRatesFunction", UpdatePricesSchedulerSchedule: "UpdatePricesFunction", FundRockNavSchedulerSchedule: "UpdatePricesFunction", GeneratePortfolioSnapshotsSchedulerSchedule: "GeneratePortfolioSnapshotsFunction", BackupLedgerDataSchedulerSchedule: "BackupLedgerDataFunction" }).map(([id, source]) => [id, { property: "Target", source, sourceType: "AWS::Lambda::Function", type: "AWS::Scheduler::Schedule" }]))
};
/** Never accept a direct IAM/role/schedule edit as reference propagation. */
export function assertEndpointReferenceChanges(changes: readonly RawChange[]): void {
  const members = new Map(changes.map(c => [c.ResourceChange?.LogicalResourceId, c.ResourceChange]));
  for (const { ResourceChange: change } of changes) {
    if (!change) throw new Error("Unknown endpoint change.");
    const expected = references[change.LogicalResourceId];
    if (!expected) continue;
    for (const detail of change.Details ?? []) {
      if (detail.Target?.Name !== expected.property) continue;
      const source = members.get(expected.source);
      if (change.ResourceType !== expected.type || change.Action !== "Modify" || change.Replacement !== "False" || !change.PhysicalResourceId || detail.Evaluation !== "Dynamic" || detail.ChangeSource !== "ResourceAttribute" || detail.CausingEntity !== `${expected.source}.Arn` || source?.ResourceType !== expected.sourceType || source.Action !== "Modify" || source.Replacement !== "False" || !source.PhysicalResourceId) throw new Error("Endpoint reference propagation is not an unchanged owned ARN.");
    }
  }
}
