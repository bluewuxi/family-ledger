import { assertCodeOnlyChanges, assertManifest, type JsonObject, type Manifest } from "../deployment-policy";
import { verifiedContext, type VerifiedBoundTarget, type RebuildTarget, type InfrastructureExpectations } from "./target";
import type { LockState, ReleasePhase } from "./timing";

export interface ReleaseObserver {
  run<T>(phase: ReleasePhase, fn: () => Promise<T>): Promise<T>;
  setLockState(state: LockState): void;
}

export function assertDeliveryEvent(env: Record<string, string | undefined>, environment: "test" | "prod"): void {
  const branch = environment === "prod" ? "main" : "test";
  if (env.GITHUB_ACTIONS !== "true" || env.GITHUB_REF !== `refs/heads/${branch}` || !["push", "workflow_dispatch"].includes(env.GITHUB_EVENT_NAME ?? "") || env[`FL_${environment.toUpperCase()}_AUTO_DEPLOY_ENABLED`] !== "true") throw new Error("Code delivery is disabled or outside the approved environment event.");
}
export function assertDeliveryTarget(target: RebuildTarget, expected: InfrastructureExpectations, environment: "test" | "prod"): void {
  const branch = environment === "prod" ? "main" : "test";
  if (target.identity.environment !== environment || expected.environment !== environment || target.branch !== branch || expected.branch !== branch || expected.roleArn !== `arn:aws:iam::${expected.accountId}:role/fl-${environment}-delivery-role`) throw new Error("CI target or role differs from the selected release environment.");
}

export function assertTestDeliveryEvent(env: Record<string, string | undefined>): void {
  assertDeliveryEvent(env, "test");
}
export interface ReleaseManifests { migrations: Manifest; infrastructure: Manifest; delivery: Manifest }
export interface CodeReleaseDependencies {
  authorize(operation: "code-release"): Promise<void>;
  assertHeadCurrent(): Promise<void>;
  approvals(): Promise<ReleaseManifests>;
  manifests(): Promise<ReleaseManifests>;
  lock(): Promise<() => Promise<void>>;
  verificationBase?(): Promise<string | undefined>;
  liveTemplate(): Promise<JsonObject>;
  package(): Promise<JsonObject>;
  preview(): Promise<{ id: string; changes: Parameters<typeof assertCodeOnlyChanges>[0]; empty?: boolean }>;
  execute(id: string): Promise<void>;
  assertQuiescent(): Promise<void>;
  assertLiveEquivalent(): Promise<void>;
  publishAndVerify(): Promise<{ status: "accepted"; commit: string; digest: string }>;
  save(kind: "status" | "success", evidence: Record<string, unknown>): Promise<void>;
}
export const releaseNewTestCode = releaseCode;
export async function releaseCode(proof: VerifiedBoundTarget<"code-release">, dependencies: CodeReleaseDependencies, observer?: ReleaseObserver): Promise<string | undefined> {
  const observe = <T>(phase: ReleasePhase, fn: () => Promise<T>): Promise<T> => observer ? observer.run(phase, fn) : fn();
  const context = verifiedContext(proof, "code-release");
  const decide = context.target.identity.environment === "test" ? dependencies.verificationBase : undefined;
  await dependencies.authorize("code-release");
  await observe("head-check", () => dependencies.assertHeadCurrent());
  await observe("manifests", async () => {
    const [source, approved] = await Promise.all([dependencies.manifests(), dependencies.approvals()]);
    for (const key of ["migrations", "infrastructure", "delivery"] as const) assertManifest(source[key], approved[key], key);
  });
  observer?.setLockState("retained-uncertain");
  const unlock = await observe("lock-wait", () => dependencies.lock());
  let publishing = !decide;
  try {
    await observe("head-check", () => dependencies.assertHeadCurrent());
    await observe("live-validation", () => dependencies.assertLiveEquivalent());
    if (decide) {
      const base = await observe("publication-decision", decide);
      if (base) {
        await observe("head-check", () => dependencies.assertHeadCurrent());
        return base; // finally must prove quiescence and release ownership before this resolves.
      }
      publishing = true;
    }
    const live = await observe("live-validation", () => dependencies.liveTemplate());
    const packaged = await observe("package", () => dependencies.package());
    const preview = await observe("preview", async () => {
      const value = await dependencies.preview();
      assertCodeOnlyChanges(value.changes, live, packaged);
      if (!value.id) throw new Error("An exact inspected change set is required.");
      return value;
    });
    await observe("state-save", () => dependencies.save("status", { phase: "backend", status: "attempting" }));
    if (!preview.empty) await observe("execution", () => dependencies.execute(preview.id));
    await observe("live-validation", () => dependencies.assertLiveEquivalent());
    const evidence = await observe("web-publication", () => dependencies.publishAndVerify());
    if (evidence.status !== "accepted") throw new Error("Prepared artifacts are not an accepted release.");
    await observe("final-verification", async () => {
      await dependencies.assertLiveEquivalent();
      await dependencies.assertQuiescent();
    });
    await observe("state-save", async () => {
      await dependencies.save("status", { ...evidence });
      await dependencies.save("success", { ...evidence });
    });
  } catch {
    if (!publishing) throw new Error("TEST pre-publication checks failed. Reconcile before retrying.");
    await observe("state-save", () => dependencies.save("status", { status: "failed", acceptance: "incomplete" }));
    throw new Error("Release failed; no automatic rollback or manual fallback is authorized.");
  } finally {
    await observe("final-verification", () => dependencies.assertQuiescent());
    await observe("lock-release", () => unlock());
    observer?.setLockState("released");
  }
}
export function isEmptyCodeChangeSet(status: string, reason: string | undefined, changes: readonly unknown[]): boolean {
  return status === "FAILED" && changes.length === 0 && /^(The submitted information didn't contain changes\.|No updates are to be performed\.)/.test(reason ?? "");
}
