import { assertCodeOnlyChanges, assertManifest, type JsonObject, type Manifest } from "../deployment-policy";
import { verifiedContext, type VerifiedBoundTarget } from "./target";

export function assertFeatureDeliveryEvent(env: Record<string, string | undefined>): void {
  if (env.GITHUB_ACTIONS !== "true" || env.GITHUB_REF !== "refs/heads/codex/fl-test-rebuild" || !["push", "workflow_dispatch"].includes(env.GITHUB_EVENT_NAME ?? "") || env.FL_TEST_AUTO_DEPLOY_ENABLED !== "true") throw new Error("New TEST code delivery is disabled or outside the approved feature event.");
}
export interface ReleaseManifests { migrations: Manifest; infrastructure: Manifest; delivery: Manifest }
export interface CodeReleaseDependencies {
  authorize(operation: "code-release"): Promise<void>;
  assertHeadCurrent(): Promise<void>;
  approvals(): Promise<ReleaseManifests>;
  manifests(): Promise<ReleaseManifests>;
  lock(): Promise<() => Promise<void>>;
  liveTemplate(): Promise<JsonObject>;
  package(): Promise<JsonObject>;
  preview(): Promise<{ id: string; changes: Parameters<typeof assertCodeOnlyChanges>[0]; empty?: boolean }>;
  execute(id: string): Promise<void>;
  assertQuiescent(): Promise<void>;
  assertLiveEquivalent(): Promise<void>;
  publishAndVerify(): Promise<{ status: "accepted"; commit: string; digest: string }>;
  save(kind: "status" | "success", evidence: Record<string, unknown>): Promise<void>;
}
export async function releaseNewTestCode(proof: VerifiedBoundTarget<"code-release">, dependencies: CodeReleaseDependencies): Promise<void> {
  verifiedContext(proof, "code-release");
  await dependencies.authorize("code-release");
  await dependencies.assertHeadCurrent();
  const [source, approved] = await Promise.all([dependencies.manifests(), dependencies.approvals()]);
  for (const key of ["migrations", "infrastructure", "delivery"] as const) assertManifest(source[key], approved[key], key);
  const unlock = await dependencies.lock();
  try {
    await dependencies.assertHeadCurrent();
    await dependencies.assertLiveEquivalent();
    const live = await dependencies.liveTemplate(), packaged = await dependencies.package();
    const preview = await dependencies.preview();
    assertCodeOnlyChanges(preview.changes, live, packaged);
    if (!preview.id) throw new Error("An exact inspected change set is required.");
    await dependencies.save("status", { phase: "backend", status: "attempting" });
    if (!preview.empty) await dependencies.execute(preview.id);
    await dependencies.assertLiveEquivalent();
    const evidence = await dependencies.publishAndVerify();
    if (evidence.status !== "accepted") throw new Error("Prepared artifacts are not an accepted release.");
    await dependencies.assertLiveEquivalent();
    await dependencies.assertQuiescent();
    await dependencies.save("status", { ...evidence });
    await dependencies.save("success", { ...evidence });
  } catch {
    await dependencies.save("status", { status: "failed", acceptance: "incomplete" });
    throw new Error("New TEST release failed; no automatic rollback or manual fallback is authorized.");
  } finally { await dependencies.assertQuiescent(); await unlock(); }
}
export function isEmptyCodeChangeSet(status: string, reason: string | undefined, changes: readonly unknown[]): boolean {
  return status === "FAILED" && changes.length === 0 && /^(The submitted information didn't contain changes\.|No updates are to be performed\.)/.test(reason ?? "");
}
