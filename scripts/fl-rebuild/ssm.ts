import { resourceTags, parameterName } from "../../packages/shared/src/resourceIdentity";
import { verifiedContext, type VerifiedInfrastructureTarget } from "./target";

export interface ParameterTransport {
  get(name: string): Promise<string | undefined>;
  put(name: string, value: string, overwrite: boolean, tags?: Record<string, string>): Promise<void>;
  tag(name: string, tags: Record<string, string>): Promise<void>;
  delete(name: string): Promise<void>;
}
export function deploymentPaths(proof: VerifiedInfrastructureTarget) {
  const { target } = verifiedContext(proof), path = (...segments: string[]) => parameterName(target.identity, "delivery", segments);
  return { lock: path("lock"), migrations: path("approvals", "migrations"), infrastructure: path("approvals", "infrastructure"), status: path("releases", "status"), success: path("releases", "last-success") };
}
// SSM has no conditional delete. All participants must obey this owner protocol;
// recovery must never replace a live lock between readback and deletion.
export async function acquireNewLock(proof: VerifiedInfrastructureTarget, transport: ParameterTransport, owner: string): Promise<() => Promise<void>> {
  if (!owner.trim() || owner.length > 512) throw new Error("A bounded lock owner is required.");
  const name = deploymentPaths(proof).lock;
  const tags = resourceTags(verifiedContext(proof).target.identity, "delivery");
  await transport.put(name, owner, false, tags);
  // Atomic create includes tags: failure never deletes a parameter that may be another owner's.
  if (await transport.get(name) !== owner) throw new Error("New deployment lock ownership could not be established.");
  return async () => { if (await transport.get(name) !== owner) throw new Error("New deployment lock belongs to another owner."); await transport.delete(name); };
}
export async function putReleaseState(proof: VerifiedInfrastructureTarget, transport: ParameterTransport, kind: "status" | "success", value: string): Promise<void> {
  const context = verifiedContext(proof);
  if (kind === "success" && context.stage !== "code-release") throw new Error("Preparation cannot record an accepted application release.");
  const path = deploymentPaths(proof)[kind];
  const tags = resourceTags(context.target.identity, "delivery");
  if (await transport.get(path) === undefined) await transport.put(path, value, false, tags);
  else { await transport.put(path, value, true); await transport.tag(path, tags); }
}
