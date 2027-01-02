import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizePath, privatePath } from '../coding-environment/paths.ts';

export interface CiSelection { mode: 'full' | 'documentation'; reasons: string[] }
export const TEST_CALLER_REPOSITORY = 'bluewuxi/family-ledger';
export const TEST_CALLER_REF = 'refs/heads/test';
export const TEST_CALLER_WORKFLOW_REF = 'bluewuxi/family-ledger/.github/workflows/ci.yml@refs/heads/test';
export const TEST_PREFLIGHT_CHECKS = [
  'verify:ci-policy',
  'verify:fl-targets',
  'verify:fl-resources',
  'verify:fl-delivery',
] as const;
export const TEST_POST_BUILD_CHECKS = [
  'verify:tooling-fixtures',
  'verify:input-evidence',
  'verify:docs',
  'verify:coding-environment',
] as const;
export const TEST_CORE_CHECKS = [
  'verify:account-access',
  'verify:account-access-client',
  'verify:api-health',
  'verify:auth',
  'verify:backup',
  'verify:dashboard',
  'verify:deployment',
  'verify:dividend-cash-leg',
  'verify:holdings',
  'verify:portfolio-snapshots',
  'verify:portfolio-trend',
  'verify:session-reads',
  'verify:time-policy',
  'verify:transaction-idempotency',
  'verify:transaction-timeline',
] as const;
export const TEST_STEP_OBLIGATIONS = [
  'build',
  'lint',
  'typecheck',
  'verify:docs-tests',
] as const;
export const EXPECTED_TEST_FULL_CHECKS = [
  ...TEST_STEP_OBLIGATIONS,
  ...TEST_PREFLIGHT_CHECKS,
  ...TEST_POST_BUILD_CHECKS,
  ...TEST_CORE_CHECKS,
].sort();

export interface RunnerReportLike {
  exitCode?: unknown;
  results?: readonly { id?: unknown; status?: unknown; durationMs?: unknown }[];
}

export function deriveCompletedTestChecks(input: {
  stepOutcomes: Readonly<Record<string, string | undefined>>;
  reports: readonly RunnerReportLike[];
  expectedChecks?: readonly string[];
}): { ok: true; completedChecks: string[] } | { ok: false; reason: string } {
  const requiredSteps = ['install', 'preflight', 'lint', 'typecheck', 'build', 'docs_tests', 'checks'] as const;
  for (const step of requiredSteps) {
    if (input.stepOutcomes[step] !== 'success') {
      return { ok: false, reason: `step-not-succeeded:${step}` };
    }
  }
  if (!input.reports.length) return { ok: false, reason: 'missing-runner-reports' };
  const observed: string[] = [...TEST_STEP_OBLIGATIONS];
  for (const report of input.reports) {
    if (!report || report.exitCode !== 0 || !Array.isArray(report.results) || !report.results.length) {
      return { ok: false, reason: 'invalid-runner-report' };
    }
    for (const item of report.results) {
      if (typeof item?.id !== 'string' || !item.id || item.status !== 'passed') {
        return { ok: false, reason: 'check-not-passed' };
      }
      observed.push(item.id);
    }
  }
  const unique = new Set(observed);
  if (unique.size !== observed.length) return { ok: false, reason: 'duplicate-check' };
  const expected = [...(input.expectedChecks ?? EXPECTED_TEST_FULL_CHECKS)].sort();
  const sortedObserved = [...observed].sort();
  if (sortedObserved.length !== expected.length || sortedObserved.some((id, i) => id !== expected[i])) {
    return { ok: false, reason: 'completed-checks-mismatch' };
  }
  return { ok: true, completedChecks: sortedObserved };
}

export function computeTestPolicyRevision(root: string): string {
  const hash = createHash('sha256');
  for (const rel of [
    '.github/actions/validate/action.yml',
    'scripts/verification/ci-changes.ts',
    'scripts/verification/ci-policy.ts',
    'scripts/verification/ci-cli.ts',
  ]) {
    hash.update(rel).update('\0').update(readFileSync(join(root, rel))).update('\0');
  }
  hash.update(EXPECTED_TEST_FULL_CHECKS.join(','));
  return hash.digest('hex');
}

export interface TestCallerEvidenceInput {
  repository: string;
  eventName: string;
  ref: string;
  workflowRef: string;
  autoDeployEnabled: string;
  sha: string;
  runId: string;
  runAttempt: string;
  independentDeployment: 'required' | 'skip';
  validatedSha: string;
  validatedRunId: string;
  validatedAttempt: string;
  validationMode: string;
  policyRevision: string;
  completedChecks: string;
  expectedPolicyRevision: string;
  expectedChecks?: readonly string[];
}

export function verifyTestCallerEvidence(input: TestCallerEvidenceInput): { ok: true } | { ok: false; reason: string } {
  if (input.repository !== TEST_CALLER_REPOSITORY) return { ok: false, reason: 'unexpected-repository' };
  if (input.eventName !== 'push') return { ok: false, reason: 'unexpected-event' };
  if (input.ref !== TEST_CALLER_REF) return { ok: false, reason: 'unexpected-ref' };
  if (input.workflowRef !== TEST_CALLER_WORKFLOW_REF) return { ok: false, reason: 'unexpected-workflow-ref' };
  if (input.autoDeployEnabled !== 'true') return { ok: false, reason: 'automation-disabled' };
  if (input.independentDeployment !== 'required') return { ok: false, reason: 'deployment-not-required' };
  if (!/^[a-f0-9]{40}$/.test(input.sha) || input.validatedSha !== input.sha) return { ok: false, reason: 'sha-mismatch' };
  if (!/^[1-9]\d*$/.test(input.runId) || input.validatedRunId !== input.runId) return { ok: false, reason: 'run-id-mismatch' };
  if (!/^[1-9]\d*$/.test(input.runAttempt) || !/^[1-9]\d*$/.test(input.validatedAttempt)) return { ok: false, reason: 'invalid-attempt' };
  if (Number(input.validatedAttempt) > Number(input.runAttempt)) return { ok: false, reason: 'attempt-mismatch' };
  if (input.validationMode !== 'full') return { ok: false, reason: 'validation-mode-mismatch' };
  if (!/^[a-f0-9]{64}$/.test(input.expectedPolicyRevision) || input.policyRevision !== input.expectedPolicyRevision) {
    return { ok: false, reason: 'policy-revision-mismatch' };
  }
  const expected = [...(input.expectedChecks ?? EXPECTED_TEST_FULL_CHECKS)].sort();
  const actual = input.completedChecks.split(',').map(s => s.trim()).filter(Boolean);
  if (actual.length !== expected.length || new Set(actual).size !== actual.length) {
    return { ok: false, reason: 'completed-checks-mismatch' };
  }
  const sortedActual = [...actual].sort();
  for (let i = 0; i < expected.length; i++) {
    if (sortedActual[i] !== expected[i]) return { ok: false, reason: 'completed-checks-mismatch' };
  }
  return { ok: true };
}

export function nonDeploymentPath(path: string): boolean {
  try { if (normalizePath(path) !== path || privatePath(path)) return false; }
  catch { return false; }
  // Markdown instructions and client configuration are not application release inputs.
  // The removed Codex override remains listed so its deletion does not trigger publication.
  return /\.md$/i.test(path) || ['.codex/config.toml', '.opencode/opencode.jsonc', 'opencode.json', 'opencode.jsonc'].includes(path);
}
export function classifyDeploymentChanges(paths: string[], complete: boolean): 'required' | 'skip' {
  return complete && paths.length > 0 && paths.every(nonDeploymentPath) ? 'skip' : 'required';
}
export function narrativePath(path: string): boolean {
  try { if (normalizePath(path) !== path || privatePath(path) || path.split('/').some(part => part.startsWith('.') || /^(?:agents|skill)\.md$/i.test(part))) return false; }
  catch { return false; }
  return path === 'README.md' || /^docs\/.+\.md$/.test(path);
}
export function classifyCiChanges(paths: string[], complete: boolean): CiSelection {
  if (!complete) return { mode: 'full', reasons: ['Change discovery is incomplete.'] };
  if (!paths.length) return { mode: 'full', reasons: ['No changed paths were established.'] };
  if (!paths.every(narrativePath)) return { mode: 'full', reasons: ['Changes include inputs outside the narrative allowlist.'] };
  return { mode: 'documentation', reasons: ['Complete nonempty narrative-only change set.'] };
}
