import { parameterName, resourceTags, assertSupabaseProject } from "../../packages/shared/src/resourceIdentity";
import { verifiedContext, type VerifiedBoundTarget } from "./target";

export interface DatabaseBindingDependencies {
  authorize(operation: "database-binding"): Promise<void>;
  lock(): Promise<() => Promise<void>>;
  revalidate(): Promise<void>;
  // The caller obtains new credentials in operator memory, never from a CLI argument/file.
  credentials(): Promise<{ url: string; serviceKey: string }>;
  createSecure(name: string, value: string, tags: Record<string, string>): Promise<void>;
  updateHeldBinding(parameters: Record<string, string>): Promise<void>;
  readBinding(): Promise<{ projectRef: string; evidence: string; held: boolean; schedulesDisabled: boolean }>;
  journal(entry: { phase: string; parameter?: string; status: string; attempt?: string }): Promise<void>;
}
export interface BindingEvidence { state: "bound"; runtimeAccepted: false; readinessEvidence: string }
export async function bindNewTestDatabase(proof: VerifiedBoundTarget<"database-binding">, dependencies: DatabaseBindingDependencies): Promise<BindingEvidence> {
  const context = verifiedContext(proof, "database-binding"), handoff = context.handoff;
  if (!handoff) throw new Error("Verified independent database handoff is required.");
  await dependencies.authorize("database-binding");
  const unlock = await dependencies.lock();
  let credentials: { url: string; serviceKey: string } | undefined;
  let accepted = false;
  try {
    await dependencies.revalidate();
    credentials = await dependencies.credentials();
    assertSupabaseProject(credentials.url, handoff.projectRef);
    if (credentials.url !== handoff.apiUrl || !credentials.serviceKey.trim()) throw new Error("New database credentials do not match the approved handoff.");
    for (const [leaf, value] of [["url", credentials.url], ["service-key", credentials.serviceKey]]) {
      const name = parameterName(context.target.identity, "secrets", ["supabase", leaf]);
      await dependencies.journal({ phase: "credential-create", parameter: name, status: "attempting" });
      await dependencies.createSecure(name, value, resourceTags(context.target.identity, "secrets"));
      await dependencies.journal({ phase: "credential-create", parameter: name, status: "created" });
    }
    await dependencies.updateHeldBinding({ DatabaseBindingState: "bound", ExpectedSupabaseProjectRef: handoff.projectRef, DatabaseReadinessEvidence: handoff.restoreEvidence, EnableRuntime: "false", EnableScheduledJobs: "false" });
    const readback = await dependencies.readBinding();
    if (readback.projectRef !== handoff.projectRef || readback.evidence !== handoff.restoreEvidence || !readback.held || !readback.schedulesDisabled) throw new Error("Binding readback failed.");
    await dependencies.journal({ phase: "database-binding", status: "bound-runtime-held" });
    accepted = true;
    return { state: "bound", runtimeAccepted: false, readinessEvidence: handoff.restoreEvidence };
  } catch {
    try { await dependencies.journal({ phase: "database-binding", status: "incomplete-lock-retained-holds-required" }); }
    catch { /* Receipt failure must not release an unresolved operation or expose credentials. */ }
    throw new Error("Database binding is incomplete; retain holds and reconcile the per-key journal.");
  } finally { if (credentials) { credentials.serviceKey = ""; credentials.url = ""; } if (accepted) await unlock(); }
}
