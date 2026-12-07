import { verifiedContext, type VerifiedInfrastructureTarget } from "./target";

export interface InventoryResource { logicalId: string; type: string; name: string; stackId: string; tags?: Record<string, string>; retained: boolean; component?: string }
export interface InventoryDependencies { resources(stackId: string): Promise<readonly InventoryResource[]>; schedules(group: string): Promise<readonly { name: string; state: string }[]> }
export interface NewDeploymentReport { deployment: "fl-test" | "fl-prod"; database: "unbound" | "bound"; runtimeAccepted: false; resources: { logicalId: string; type: string; component: string; retained: boolean; tagCoverage: "verified" | "parent-only" }[]; forbiddenReferences: string[]; schedulesDisabled: boolean; sharedReadOnlyDependencyCount: number }
const parentOnly = new Set(["AWS::S3::BucketPolicy", "AWS::IAM::Policy", "AWS::Lambda::Permission", "AWS::Scheduler::Schedule", "AWS::CloudFront::OriginAccessControl", "AWS::CloudFront::ResponseHeadersPolicy", "Custom::ProjectLogRetention"]);
export async function collectNewDeploymentInventory(proof: VerifiedInfrastructureTarget, dependencies: InventoryDependencies): Promise<NewDeploymentReport> {
  const context = verifiedContext(proof), environment = context.target.identity.environment, prefix = `fl-${environment}` as const, report: NewDeploymentReport = { deployment: prefix, database: context.target.database.state, runtimeAccepted: false, resources: [], forbiddenReferences: [], schedulesDisabled: true, sharedReadOnlyDependencyCount: context.expectations.sharedReadOnlyArns.length };
  for (const stack of context.stacks) {
    const resources = await dependencies.resources(stack.id);
    if (!resources.length) throw new Error("Owned stack resource inventory is missing.");
    for (const resource of resources) {
    if (resource.stackId !== stack.id || resource.name.includes("family-ledger-") || resource.name.includes("/family-ledger/") || resource.name.includes(environment === "test" ? "fl-prod-" : "fl-test-")) { report.forbiddenReferences.push(resource.logicalId); continue; }
    const parent = parentOnly.has(resource.type);
    if (!parent && (resource.tags?.Project !== "family-ledger" || resource.tags.Environment !== environment || resource.tags.Deployment !== prefix || !resource.tags.Component)) throw new Error("New resource tag coverage is incomplete.");
    report.resources.push({ logicalId: resource.logicalId, type: resource.type, component: resource.tags?.Component ?? resource.component ?? "application", retained: resource.retained, tagCoverage: parent ? "parent-only" : "verified" });
    }
  }
  if (report.forbiddenReferences.length) throw new Error("Inventory contains forbidden deployment references.");
  for (const schedule of await dependencies.schedules(`${prefix}-jobs`)) if (schedule.state !== "DISABLED" || !schedule.name.startsWith(`${prefix}-`)) report.schedulesDisabled = false;
  if (context.target.database.state === "unbound" && !report.schedulesDisabled) throw new Error("Unbound deployment has active or foreign schedules.");
  return report;
}
