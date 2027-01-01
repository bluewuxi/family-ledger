export type ReleasePhase =
  | "setup"
  | "discovery"
  | "install"
  | "preflight"
  | "lint"
  | "typecheck"
  | "build"
  | "regression-checks"
  | "publication-decision"
  | "head-check"
  | "manifests"
  | "lock-wait"
  | "lock-release"
  | "live-validation"
  | "package"
  | "preview"
  | "execution"
  | "web-upload"
  | "web-invalidation"
  | "web-verify-static"
  | "web-verify-runtime"
  | "web-publication"
  | "final-verification"
  | "state-save";

export type PhaseOutcome = "passed" | "failed" | "skipped" | "reused" | "unobserved";
export type LockState = "not-acquired" | "released" | "retained-uncertain";
export type ReleaseReasonCode =
  | "ok"
  | "publication-state-uncertain"
  | "setup-failed"
  | "superseded-head"
  | "migration-approval-mismatch"
  | "infrastructure-approval-mismatch"
  | "delivery-approval-mismatch"
  | "approval-missing"
  | "approval-changed"
  | "lock-failed"
  | "lock-release-failed"
  | "live-target-drift"
  | "package-failed"
  | "preview-failed"
  | "preview-policy-rejected"
  | "execution-failed"
  | "quiescence-uncertain"
  | "web-publication-failed"
  | "runtime-verification-failed"
  | "state-save-failed"
  | "unknown-failure";

export interface PhaseTimingRecord {
  phase: ReleasePhase;
  start: string | null;
  end: string | null;
  durationMs: number;
  outcome: PhaseOutcome;
  reasonCode: ReleaseReasonCode;
}

export interface SanitizedTimingSummary {
  runId: string;
  attempt: string;
  sha: string;
  criticalPathMs: number;
  lockState: LockState;
  firstFailingPhase: ReleasePhase | null;
  reasonCode: ReleaseReasonCode;
  nextAction: string;
  phases: PhaseTimingRecord[];
  skippedBase?: string;
}

export function classifyReleaseFailure(phase: ReleasePhase, error: unknown): ReleaseReasonCode {
  const message = error instanceof Error ? error.message : "";
  if (/^migrations requires independent verification and registration:/.test(message)) return "migration-approval-mismatch";
  if (/^infrastructure requires independent verification and registration:/.test(message)) return "infrastructure-approval-mismatch";
  if (/^delivery requires independent verification and registration:/.test(message)) return "delivery-approval-mismatch";
  if (/superseded/i.test(message)) return "superseded-head";
  if (/Independent complete new-database and infrastructure approvals|Incomplete approval manifests/.test(message)) return "approval-missing";
  if (/approval changed|ownership or approval changed/i.test(message)) return "approval-changed";
  if (phase === "publication-decision") return "publication-state-uncertain";
  if (phase === "setup") return "setup-failed";
  if (phase === "lock-wait") return "lock-failed";
  if (phase === "lock-release") return "lock-release-failed";
  if (phase === "live-validation") return "live-target-drift";
  if (phase === "package") return "package-failed";
  if (phase === "preview") {
    return /code-only|change set|replacement|unexpected/i.test(message) ? "preview-policy-rejected" : "preview-failed";
  }
  if (phase === "execution") return "execution-failed";
  if (phase === "final-verification") return "quiescence-uncertain";
  if (phase === "web-upload" || phase === "web-invalidation" || phase === "web-verify-static" || phase === "web-publication") {
    return "web-publication-failed";
  }
  if (phase === "web-verify-runtime") return "runtime-verification-failed";
  if (phase === "state-save") return "state-save-failed";
  return "unknown-failure";
}

const nextActions: Record<ReleaseReasonCode, string> = {
  ok: "No action required.",
  "publication-state-uncertain": "Reconcile TEST status, accepted release and approvals before retrying.",
  "setup-failed": "Inspect protected TEST delivery configuration, commit cleanliness and initial approval state before retrying.",
  "superseded-head": "Newer commit is on test; inspect the latest workflow run.",
  "migration-approval-mismatch": "Verify and register the migration baseline under the operator procedure before retrying.",
  "infrastructure-approval-mismatch": "Verify and register the infrastructure baseline under the operator procedure before retrying.",
  "delivery-approval-mismatch": "Verify and register the delivery manifest baseline under the operator procedure before retrying.",
  "approval-missing": "Confirm TEST migration and infrastructure approval parameters are present before retrying.",
  "approval-changed": "Re-verify TEST approvals and lock ownership before retrying.",
  "lock-failed": "Inspect /fl/test/delivery/lock ownership and reconcile before retrying.",
  "lock-release-failed": "Release completed or halted but lock cleanup failed; inspect /fl/test/delivery/lock and reconcile before retrying.",
  "live-target-drift": "Inspect live TEST stack, functions and schedules for drift before retrying.",
  "package-failed": "Inspect SAM packaging inputs and local build outputs before retrying.",
  "preview-failed": "Inspect CloudFormation change-set creation status and reconcile before retrying.",
  "preview-policy-rejected": "Change set included non-code-only modifications; review template diff under infrastructure procedures.",
  "execution-failed": "Inspect CloudFormation stack events and reconcile release state before retrying.",
  "quiescence-uncertain": "Confirm CloudFormation stack quiescence and reconcile lock ownership before retrying.",
  "web-publication-failed": "Inspect static asset upload, CloudFront invalidation and content-type verification before retrying.",
  "runtime-verification-failed": "Inspect TEST API health and unauthenticated rejection checks before retrying.",
  "state-save-failed": "Inspect SSM release status parameters and reconcile before retrying.",
  "unknown-failure": "Inspect sanitized release state and lock ownership before retrying.",
};

export function safeNextAction(reasonCode: ReleaseReasonCode, lockState: LockState): string {
  const base = nextActions[reasonCode] ?? nextActions["unknown-failure"];
  return lockState === "retained-uncertain"
    ? `${base} Owner lock may still be held; reconcile before any retry.`
    : base;
}

export function computeCriticalPathMs(intervals: readonly { startMs: number; endMs: number }[]): number {
  const valid = intervals
    .filter(i => Number.isFinite(i.startMs) && Number.isFinite(i.endMs) && i.endMs >= i.startMs)
    .sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
  if (!valid.length) return 0;
  let total = 0;
  let curStart = valid[0].startMs;
  let curEnd = valid[0].endMs;
  for (let i = 1; i < valid.length; i++) {
    if (valid[i].startMs <= curEnd) {
      curEnd = Math.max(curEnd, valid[i].endMs);
    } else {
      total += curEnd - curStart;
      curStart = valid[i].startMs;
      curEnd = valid[i].endMs;
    }
  }
  return total + (curEnd - curStart);
}

export class PhaseTimer {
  private readonly records: PhaseTimingRecord[] = [];
  private readonly intervals: { startMs: number; endMs: number }[] = [];
  private lockState: LockState = "not-acquired";
  private skippedBase?: string;

  recordSkip(base: string) {
    this.skippedBase = base;
    for (const phase of ["package", "preview", "execution", "web-publication", "state-save"] as const) this.mark(phase, "skipped");
  }
  private firstFailingPhase: ReleasePhase | null = null;
  private firstReasonCode: ReleaseReasonCode = "ok";
  private readonly runId: string;
  private readonly attempt: string;
  private readonly sha: string;
  private readonly now: () => number;

  constructor(meta: { runId: string; attempt: string; sha: string }, now: () => number = () => Date.now()) {
    this.runId = /^[0-9]+$/.test(meta.runId) ? meta.runId : "unknown";
    this.attempt = /^[0-9]+$/.test(meta.attempt) ? meta.attempt : "unknown";
    this.sha = /^[a-f0-9]{40}$/.test(meta.sha) ? meta.sha : "unknown";
    this.now = now;
  }

  recordInterval(phase: ReleasePhase, startMs: number, endMs: number, outcome: PhaseOutcome, reasonCode: ReleaseReasonCode = "ok"): void {
    const safeEnd = Math.max(startMs, endMs);
    this.records.push({
      phase,
      start: new Date(startMs).toISOString(),
      end: new Date(safeEnd).toISOString(),
      durationMs: safeEnd - startMs,
      outcome,
      reasonCode,
    });
    if (outcome === "passed" || outcome === "failed") {
      this.intervals.push({ startMs, endMs: safeEnd });
    }
    if (outcome === "failed" && this.firstFailingPhase === null) {
      this.firstFailingPhase = phase;
      this.firstReasonCode = reasonCode;
    }
  }

  mark(phase: ReleasePhase, outcome: "skipped" | "reused" | "unobserved", reasonCode: ReleaseReasonCode = "ok"): void {
    this.records.push({ phase, start: null, end: null, durationMs: 0, outcome, reasonCode });
  }

  async run<T>(phase: ReleasePhase, fn: () => Promise<T>): Promise<T> {
    const startMs = this.now();
    try {
      const value = await fn();
      this.recordInterval(phase, startMs, this.now(), "passed", "ok");
      return value;
    } catch (error) {
      const reason = classifyReleaseFailure(phase, error);
      this.recordInterval(phase, startMs, this.now(), "failed", reason);
      throw error;
    }
  }

  setLockState(state: LockState): void {
    this.lockState = state;
  }

  recordUnhandledFailure(phase: ReleasePhase, error: unknown): void {
    if (this.firstFailingPhase !== null) return;
    const reason = classifyReleaseFailure(phase, error);
    const now = this.now();
    this.recordInterval(phase, now, now, "failed", reason);
  }

  summary(): SanitizedTimingSummary {
    return {
      runId: this.runId,
      attempt: this.attempt,
      sha: this.sha,
      criticalPathMs: computeCriticalPathMs(this.intervals),
      lockState: this.lockState,
      firstFailingPhase: this.firstFailingPhase,
      reasonCode: this.firstReasonCode,
      nextAction: safeNextAction(this.firstReasonCode, this.lockState),
      phases: [...this.records],
      skippedBase: this.skippedBase,
    };
  }
}
