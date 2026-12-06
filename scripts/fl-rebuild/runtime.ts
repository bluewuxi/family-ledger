import { verifiedContext, stackNames, type VerifiedInfrastructureTarget } from "./target";
import { endpointUpdateProperties } from "./endpoint-changes";

export interface ResourceChange { logicalId: string; type: string; action: "Add" | "Modify" | "Remove" | "Import"; replacement: "False" | "True" | "Conditional"; physicalId?: string; properties?: readonly string[] }
export interface Preview { id: string; stack: string; kind: "CREATE" | "UPDATE"; changes: readonly ResourceChange[]; templateDigest: string }
export interface RebuildDependencies {
  authorize(operation: string): Promise<void>;
  lock(): Promise<() => Promise<void>>;
  revalidate(): Promise<void>;
  preview(input: { stack: string; kind: "CREATE" | "UPDATE"; template: string; parameters: Record<string, string>; tags: Record<string, string> }): Promise<Preview>;
  execute(preview: Preview): Promise<void>;
  package(input: { artifactBucket: string; stack: string }): Promise<string>;
  readStack(name: string): Promise<{ id: string; outputs: Record<string, string>; tags: Record<string, string>; status: string }>;
  journal(entry: Record<string, unknown>): Promise<void>;
}
export interface RebuildRuntime { readonly verified: VerifiedInfrastructureTarget; readonly dependencies: RebuildDependencies }
const runtimes = new WeakSet<object>();
export function createRebuildRuntime(verified: VerifiedInfrastructureTarget, dependencies: RebuildDependencies): RebuildRuntime {
  verifiedContext(verified);
  const runtime = Object.freeze({ verified, dependencies });
  runtimes.add(runtime);
  return runtime;
}
export function assertRuntime(runtime: RebuildRuntime): void {
  if (!runtimes.has(runtime)) throw new Error("A verified rebuild runtime is required.");
}
export function assertNewPreview(runtime: RebuildRuntime, preview: Preview, allowedUpdates: Readonly<Record<string, readonly string[]>> = {}): void {
  assertRuntime(runtime);
  const context = verifiedContext(runtime.verified), names = stackNames(context.target);
  const scopeBinding = context.stage === "endpoint-bindings" && preview.stack === names.bootstrap;
  const expectedStack = context.stage === "bootstrap" || context.stage === "delivery-bindings" || scopeBinding ? names.bootstrap : names.application;
  const expectedKind = context.stage === "bootstrap" || context.stage === "application" ? "CREATE" : "UPDATE";
  if (preview.stack !== expectedStack || preview.kind !== expectedKind || !["bootstrap", "application", "endpoint-bindings", "delivery-bindings"].includes(context.stage)) throw new Error("Preview differs from the verified infrastructure stage.");
  const stageUpdates: Readonly<Record<string, readonly string[]>> = scopeBinding ? { ProvisioningRole: ["Policies"] } : context.stage === "delivery-bindings" ? { CodeExecutionRole: ["Policies"], DeliveryRole: ["Policies"] } : endpointUpdateProperties;
  if (![names.application, names.bootstrap].includes(preview.stack) || !preview.id || !/^[a-f0-9]{64}$/.test(preview.templateDigest) || !preview.changes.length) throw new Error("Unknown or empty infrastructure preview.");
  for (const change of preview.changes) {
    if (!change.logicalId || !change.type.startsWith("AWS::") && !change.type.startsWith("Custom::") || /Route53|Certificate|DomainName|ApiMapping/.test(change.type)) throw new Error("Custom-domain or unknown changes are forbidden during preparation.");
    if (preview.kind === "CREATE") {
      if (change.action !== "Add" || change.physicalId) throw new Error("Initial provisioning may only add unoccupied resources.");
    } else if (change.action !== "Modify" || change.replacement !== "False" || !allowedUpdates[change.logicalId] || !change.properties?.length || change.properties.some(p => !allowedUpdates[change.logicalId].includes(p) || !stageUpdates[change.logicalId]?.includes(p))) throw new Error("Update exceeds the reviewed new-resource scope.");
  }
}
export async function applyNewPreview(runtime: RebuildRuntime, preview: Preview, allowedUpdates?: Readonly<Record<string, readonly string[]>>): Promise<void> {
  assertNewPreview(runtime, preview, allowedUpdates);
  const context = verifiedContext(runtime.verified);
  await runtime.dependencies.authorize(context.stage);
  await runtime.dependencies.journal({ stage: context.stage, stack: preview.stack, changeSet: preview.id, digest: preview.templateDigest, status: "attempting" });
  try {
    await runtime.dependencies.execute(preview);
  } catch {
    await runtime.dependencies.journal({ stage: context.stage, stack: preview.stack, status: "failed-reconcile-before-retry" });
    throw new Error("New-resource operation failed; holds and ownership must be reconciled before retry.");
  }
}
