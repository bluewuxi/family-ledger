import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { verificationOnly, verificationEdits } from './fl-rebuild/test-publication';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  classifyCiChanges,
  classifyDeploymentChanges,
  computeTestPolicyRevision,
  deriveCompletedTestChecks,
  EXPECTED_TEST_FULL_CHECKS,
  TEST_CALLER_REF,
  TEST_CALLER_REPOSITORY,
  TEST_CALLER_WORKFLOW_REF,
  TEST_CORE_CHECKS,
  TEST_POST_BUILD_CHECKS,
  TEST_PREFLIGHT_CHECKS,
  verifyTestCallerEvidence,
} from './verification/ci-policy';
import { discoverCiChanges } from './verification/ci-changes';
import { probeEnvironment } from './coding-environment/tools';
import { ciMain, resolveCiSelection } from './verification/ci-cli';
import { parse } from 'yaml';

// Removing a fail-closed CI condition would allow missing/invalid classification to omit code checks.
const action = parse(readFileSync('.github/actions/validate/action.yml', 'utf8'));
assert.equal(action.inputs?.selection?.default, 'full');
assert.equal(action.inputs?.test_fast_feedback?.default, 'false');
const steps = action.runs.steps as { id?: string; if?: string; run?: string; env?: Record<string, string> }[];
const selection = steps.find(s => s.id === 'selection'); assert(selection);
assert.equal(selection.if, "inputs.test_fast_feedback != 'true'", 'Default callers preserve existing selection; TEST fast-feedback skips redundant CLI startup');
assert.equal(selection.env?.VALIDATION_SELECTION, '${{ inputs.selection }}');

const defaultFullGate = "success() && inputs.test_fast_feedback != 'true' && steps.selection.outputs.mode != 'documentation'";
const defaultDocsGate = "success() && inputs.test_fast_feedback != 'true' && steps.selection.outputs.mode == 'documentation'";
const testFastGate = "success() && inputs.test_fast_feedback == 'true'";

for (const command of ['pnpm lint', 'pnpm typecheck', 'pnpm build']) {
  const step = steps.find(s => s.run === command && s.if === defaultFullGate); assert(step, `Default lane must run ${command}`);
}
const defaultCombinedRunner = steps.find(s => s.if === defaultFullGate && s.run?.includes('--profile core')); assert(defaultCombinedRunner);
assert.deepEqual(
  [...defaultCombinedRunner.run!.matchAll(/--check\s+(\S+)/g)].map(m => m[1]),
  ['verify:ci-policy', 'verify:tooling-fixtures', 'verify:input-evidence', 'verify:docs', 'verify:coding-environment', 'verify:fl-targets', 'verify:fl-resources', 'verify:fl-delivery'],
  'Default lane (PRs, main, PROD, dispatch) must keep single combined verification runner',
);
const documentationRunner = steps.find(s => s.run?.includes('--check verify:ci-policy') && s.if === defaultDocsGate); assert(documentationRunner);
const docsFixtures = steps.find(s => s.run === 'pnpm verify:docs-tests' && s.if === "success() && inputs.test_fast_feedback != 'true'"); assert(docsFixtures);

// Automatic TEST fast-feedback lane checks
const preflightStep = steps.find(s => s.id === 'preflight'); assert(preflightStep);
assert.equal(preflightStep.if, testFastGate);
assert(preflightStep.run?.includes('--json'), 'TEST preflight must emit machine-readable JSON results for evidence derivation');
assert(!preflightStep.run?.includes('cat .local/ci-timing/'), 'Preflight must not dump raw runner JSON reports');
const preflightChecks = [...(preflightStep.run ?? '').matchAll(/--check\s+(\S+)/g)].map(m => m[1]);
assert.deepEqual(preflightChecks, [...TEST_PREFLIGHT_CHECKS]);
for (const id of ['lint', 'typecheck', 'build', 'docs_tests', 'checks'] as const) {
  const step = steps.find(s => s.id === id); assert(step, `TEST lane must have timed step ${id}`);
  assert.equal(step.if, testFastGate);
  assert(steps.indexOf(preflightStep) < steps.indexOf(step), `Preflight must precede ${id}`);
}
const testPostBuildRunner = steps.find(s => s.id === 'checks'); assert(testPostBuildRunner);
assert(testPostBuildRunner.run?.includes('--json') && testPostBuildRunner.run?.includes('--profile core'));
assert(!testPostBuildRunner.run?.includes('cat .local/ci-timing/'), 'Post-build checks must not dump raw runner JSON reports');
const postBuildChecks = [...testPostBuildRunner.run!.matchAll(/--check\s+(\S+)/g)].map(m => m[1]);
assert.deepEqual(postBuildChecks, [...TEST_POST_BUILD_CHECKS]);
assert.equal(new Set([...preflightChecks, ...postBuildChecks]).size, preflightChecks.length + postBuildChecks.length, 'Preflight and post-build checks must not duplicate obligations');
assert.deepEqual([...preflightChecks, ...postBuildChecks].sort(), ['verify:ci-policy', 'verify:coding-environment', 'verify:docs', 'verify:fl-delivery', 'verify:fl-resources', 'verify:fl-targets', 'verify:input-evidence', 'verify:tooling-fixtures']);

assert(!JSON.stringify(action).includes('continue-on-error'));
const evidenceStep = steps.find(s => s.id === 'evidence'); assert(evidenceStep);
assert.equal(evidenceStep.if, testFastGate);
assert.equal(evidenceStep.run, 'node --experimental-strip-types scripts/verification/ci-cli.ts emit-test-evidence');
assert.equal(evidenceStep.env?.RUNNER_REPORT_FILES, '.local/ci-timing/preflight.json,.local/ci-timing/checks.json');
const timingSummaryStep = steps.find(s => s.id === 'timing_summary'); assert(timingSummaryStep);
assert.equal(timingSummaryStep.if, "always() && inputs.test_fast_feedback == 'true'");
assert(timingSummaryStep.run?.includes('node --experimental-strip-types scripts/verification/ci-cli.ts summarize-ci-timing'));
assert(timingSummaryStep.run?.includes('OUTCOME_PNPM') && timingSummaryStep.run.includes('OUTCOME_NODE'));
assert.equal(timingSummaryStep.env?.RUNNER_REPORT_FILES, '.local/ci-timing/preflight.json,.local/ci-timing/checks.json');
for (const outputName of ['validated_sha', 'validated_run_id', 'validated_attempt', 'validation_mode', 'policy_revision', 'completed_checks']) {
  assert.equal(action.outputs?.[outputName]?.value, `\${{ steps.evidence.outputs.${outputName} }}`);
}

const ci = parse(readFileSync('.github/workflows/ci.yml', 'utf8'));
assert(ci.on.push && ci.on.pull_request !== undefined); assert(ci.jobs.build);
const publisher = parse(readFileSync('.github/workflows/deploy-fl-test.yml', 'utf8'));
for (const job of [ci.jobs.build, publisher.jobs.validate]) {
  assert.equal(job.outputs.mode, '${{ steps.selection.outputs.mode }}');
  assert.equal(job.outputs.deployment, '${{ steps.selection.outputs.deployment }}');
  const gate = job.steps.findIndex((s: {id?: string}) => s.id === 'selection');
  assert(gate > 0);
  assert.equal(job.steps[gate].run, 'node --experimental-strip-types scripts/verification/ci-cli.ts auto');
  assert.equal(job.steps[gate].env.CI_SKIP_PREFLIGHT, 'true');
  assert(!JSON.stringify(job.steps.slice(0, gate)).includes('pnpm'));
  assert(!JSON.stringify(job.steps.slice(0, gate)).includes('cache'));
  assert.equal(job.steps[0].with['fetch-depth'], 0);
}
const ciValidationIndex = ci.jobs.build.steps.findIndex((s: {uses?: string}) => s.uses === './.github/actions/validate');
assert(ciValidationIndex > ci.jobs.build.steps.findIndex((s: {id?: string}) => s.id === 'selection'));
assert.equal(ci.jobs.build.steps[ciValidationIndex].id, 'validate');
assert.equal(ci.jobs.build.steps[ciValidationIndex].if, "steps.selection.outputs.mode != 'documentation'");
assert(['full', undefined].includes(ci.jobs.build.steps[ciValidationIndex].with?.selection));
assert.equal(
  ci.jobs.build.steps[ciValidationIndex].with?.test_fast_feedback,
  "${{ github.event_name == 'push' && github.ref == 'refs/heads/test' && vars.FL_TEST_AUTO_DEPLOY_ENABLED == 'true' }}",
  'TEST fast-feedback lane must be scoped strictly to enabled automatic TEST pushes',
);
for (const field of ['validated_sha', 'validated_run_id', 'validated_attempt', 'validation_mode', 'policy_revision', 'completed_checks']) {
  assert.equal(ci.jobs.build.outputs[field], `\${{ steps.validate.outputs.${field} }}`);
  assert.equal(ci.jobs['deploy-fl-test'].with[field], `\${{ needs.build.outputs.${field} }}`);
  assert.equal(publisher.on.workflow_call.inputs[field].type, 'string');
}
assert.equal(
  ci.jobs['deploy-fl-test'].if,
  "needs.build.result == 'success' && needs.build.outputs.deployment == 'required' && github.event_name == 'push' && github.ref == 'refs/heads/test' && vars.FL_TEST_AUTO_DEPLOY_ENABLED == 'true'",
);
const testValidateSteps = publisher.jobs.validate.steps as { id?: string; if?: string; run?: string; uses?: string; with?: Record<string, string> }[];
for (const [job, phases] of [
  [ci.jobs.build, ['checkout', 'node_setup', 'selection']],
  [publisher.jobs.validate, ['checkout', 'node_setup', 'selection', 'verify_caller']],
  [publisher.jobs.deploy, ['checkout', 'head_check', 'pnpm_setup', 'node_setup', 'install', 'sam_setup', 'release_build', 'credentials', 'metadata']],
] as const) {
  const ids = job.steps.map((s: { id?: string }) => s.id);
  const summary = job.steps[ids.indexOf('early_summary')];
  assert(summary.if.includes('always()') && summary.if.includes('refs/heads/test'));
  assert.equal(summary.shell, 'bash');
  assert(summary.run.includes('scope=setup') && summary.run.includes('firstSetupFailure='));
  assert(!summary.run.includes('firstFailure='), 'Setup must never claim job-wide success');
  assert(summary.run.includes('failure|cancelled') && summary.run.includes('first == none'));
  assert(!/\b(node|pnpm|git)\b/.test(summary.run));
  assert.deepEqual(Object.keys(summary.env), ['RESULTS']);
  assert.equal(summary.env.RESULTS, phases.map(id => id.replaceAll('_', '-') + '=${{ steps.' + id + '.outcome }}').join(' '));
  for (const id of phases) assert(ids.indexOf(id) >= 0 && ids.indexOf(id) < ids.indexOf('early_summary'));
  // Only the audited, standalone setup report runs here. No checkout, CI tools or credentials.
  const scratch = mkdtempSync(join(tmpdir(), 'ledger-setup-'));
  try {
    const env = probeEnvironment(process.env);
    const bash = process.platform === 'win32'
      ? resolve(execFileSync('git', ['--exec-path'], { env, encoding: 'utf8' }).trim(), '../../../bin/bash.exe')
      : '/bin/bash';
    for (const [index, id] of phases.entries()) {
      const RESULTS = phases.map((phase, i) =>
        phase.replaceAll('_', '-') + '=' + (i < index ? 'success' : i === index ? 'failure' : 'skipped')).join(' ');
      const file = 'summary-' + index;
      execFileSync(bash, ['--noprofile', '--norc', '-eo', 'pipefail', '-s'], {
        env: { ...env, PATH: '/usr/bin:/bin', RESULTS, GITHUB_STEP_SUMMARY: file, GITHUB_JOB: 'fixture' },
        cwd: scratch, windowsHide: true, timeout: 5000, input: summary.run,
      });
      const text = readFileSync(join(scratch, file), 'utf8');
      assert(text.includes('firstSetupFailure=' + id.replaceAll('_', '-') + '-failure'));
      assert(text.includes('before retrying'));
    }
  } finally { rmSync(scratch, { recursive: true, force: true }); }
}
const verifyCallerStep = testValidateSteps.find(s => s.id === 'verify_caller'); assert(verifyCallerStep);
assert.equal(verifyCallerStep.if, "github.event_name == 'push' && steps.selection.outputs.deployment != 'skip'");
assert.equal(verifyCallerStep.run, 'node --experimental-strip-types scripts/verification/ci-cli.ts verify-test-evidence');
const dispatchValidateStep = testValidateSteps.find(s => s.uses === './.github/actions/validate'); assert(dispatchValidateStep);
assert.equal(dispatchValidateStep.if, "github.event_name == 'workflow_dispatch'", 'Automatic TEST push must not repeat full validate action; dispatch must run it');
assert.equal(dispatchValidateStep.with?.test_fast_feedback, undefined, 'Manual dispatch must retain default single-runner full validation');
const rejectUnknownStep = testValidateSteps.find(s => s.id === 'reject_unknown_event'); assert(rejectUnknownStep);
assert.equal(rejectUnknownStep.if, "github.event_name != 'push' && github.event_name != 'workflow_dispatch'");
assert(!JSON.stringify(publisher.jobs.validate).includes('configure-aws-credentials'));

const deploySteps = publisher.jobs.deploy.steps as { name?: string; if?: string; run?: string; uses?: string }[];
const headCheckIndex = deploySteps.findIndex(s => s.name === 'Reject superseded TEST head before setup');
const samSetupIndex = deploySteps.findIndex(s => s.uses?.startsWith('aws-actions/setup-sam@'));
const deployBuildIndex = deploySteps.findIndex(s => s.name === 'Build exact release artifacts');
assert(headCheckIndex > 0 && headCheckIndex < samSetupIndex && samSetupIndex < deployBuildIndex, 'Head check must precede SAM setup and release build');
assert.equal(deploySteps[headCheckIndex].if, "github.event_name == 'push'");
assert.equal(deploySteps[deployBuildIndex].run, 'corepack pnpm --filter @family-ledger/shared build && corepack pnpm --filter @family-ledger/web build');

assert(publisher.jobs.deploy.if.startsWith("needs.validate.outputs.deployment != 'skip' && "));
assert.deepEqual(publisher.jobs.deploy.needs, ['validate','prepare']);
assert.equal(publisher.jobs.prepare.needs,'validate');
assert.equal(publisher.jobs.prepare.uses,'bluewuxi/family-ledger/.github/workflows/prepare-test-runtime.yml@3e158961e8d13b23b793783f24635035124c3aed');
assert.equal(publisher.jobs.prepare.if, "needs.validate.outputs.deployment != 'skip' && github.ref == 'refs/heads/test' && vars.FL_TEST_AUTO_DEPLOY_ENABLED == 'true' && github.event_name == 'push'");
assert.deepEqual(publisher.jobs.prepare.permissions, {contents:'read','id-token':'write'});
assert.equal(publisher.jobs.deploy.if, "needs.validate.outputs.deployment != 'skip' && !cancelled() && needs.validate.result == 'success' && github.ref == 'refs/heads/test' && vars.FL_TEST_AUTO_DEPLOY_ENABLED == 'true' && ((github.event_name == 'push' && needs.prepare.result == 'success') || (github.event_name == 'workflow_dispatch' && needs.prepare.result == 'skipped'))");
assert.equal(ci.jobs.build.steps[0].with['fetch-depth'], 0);

// H1 regression: evidence must derive completed checks from actual passed step outcomes and runner JSON reports.
const allSuccessOutcomes = {
  install: 'success', preflight: 'success', lint: 'success', typecheck: 'success', build: 'success', docs_tests: 'success', checks: 'success',
};
const preflightReport = { exitCode: 0, results: TEST_PREFLIGHT_CHECKS.map(id => ({ id, status: 'passed', durationMs: 10 })) };
const postBuildReport = { exitCode: 0, results: [...TEST_POST_BUILD_CHECKS, ...TEST_CORE_CHECKS].map(id => ({ id, status: 'passed', durationMs: 10 })) };
const derivedOk = deriveCompletedTestChecks({ stepOutcomes: allSuccessOutcomes, reports: [preflightReport, postBuildReport] });
assert(derivedOk.ok);
assert.deepEqual(derivedOk.completedChecks, EXPECTED_TEST_FULL_CHECKS);
assert.deepEqual(
  deriveCompletedTestChecks({ stepOutcomes: { ...allSuccessOutcomes, lint: 'skipped' }, reports: [preflightReport, postBuildReport] }),
  { ok: false, reason: 'step-not-succeeded:lint' },
  'Skipped required step cannot produce valid evidence',
);
assert.deepEqual(
  deriveCompletedTestChecks({ stepOutcomes: allSuccessOutcomes, reports: [{ exitCode: 0, results: preflightReport.results.slice(1) }, postBuildReport] }),
  { ok: false, reason: 'completed-checks-mismatch' },
  'Omitted required check cannot produce valid evidence',
);
assert.deepEqual(
  deriveCompletedTestChecks({ stepOutcomes: allSuccessOutcomes, reports: [{ exitCode: 0, results: [...preflightReport.results.slice(0, -1), { id: preflightReport.results.at(-1)!.id, status: 'failed' }] }, postBuildReport] }),
  { ok: false, reason: 'check-not-passed' },
  'Failed check cannot produce valid evidence',
);
assert.deepEqual(
  deriveCompletedTestChecks({ stepOutcomes: allSuccessOutcomes, reports: [{ exitCode: 1, results: preflightReport.results }, postBuildReport] }),
  { ok: false, reason: 'invalid-runner-report' },
  'Non-zero runner exitCode cannot produce valid evidence',
);
assert.deepEqual(
  deriveCompletedTestChecks({ stepOutcomes: allSuccessOutcomes, reports: [{ exitCode: 0, results: [...preflightReport.results, preflightReport.results[0]] }, postBuildReport] }),
  { ok: false, reason: 'duplicate-check' },
  'Duplicate check cannot produce valid evidence',
);

// End-to-end CLI fixture for emit-test-evidence + summarize-ci-timing (H1 & M3).
const evidenceDir = mkdtempSync(join(tmpdir(), 'ledger-evidence-'));
try {
  const prePath = join(evidenceDir, 'preflight.json');
  const postPath = join(evidenceDir, 'checks.json');
  const outPath = join(evidenceDir, 'out.txt');
  const phasesPath = join(evidenceDir, 'phases.jsonl');
  const summaryPath = join(evidenceDir, 'summary.txt');
  writeFileSync(prePath, JSON.stringify(preflightReport));
  writeFileSync(postPath, JSON.stringify(postBuildReport));
  ciMain(['emit-test-evidence'], {
    GITHUB_SHA: 'a'.repeat(40), GITHUB_RUN_ID: '100', GITHUB_RUN_ATTEMPT: '1', GITHUB_OUTPUT: outPath,
    OUTCOME_INSTALL: 'success', OUTCOME_PREFLIGHT: 'success', OUTCOME_LINT: 'success', OUTCOME_TYPECHECK: 'success',
    OUTCOME_BUILD: 'success', OUTCOME_DOCS_TESTS: 'success', OUTCOME_CHECKS: 'success',
    RUNNER_REPORT_FILES: `${prePath},${postPath}`,
  });
  const emitted = readFileSync(outPath, 'utf8');
  assert.match(emitted, new RegExp(`completed_checks=${EXPECTED_TEST_FULL_CHECKS.join(',')}`));
  assert.throws(() => ciMain(['emit-test-evidence'], {
    GITHUB_SHA: 'a'.repeat(40), GITHUB_RUN_ID: '100', GITHUB_RUN_ATTEMPT: '1',
    OUTCOME_INSTALL: 'success', OUTCOME_PREFLIGHT: 'success', OUTCOME_LINT: 'skipped', OUTCOME_TYPECHECK: 'success',
    OUTCOME_BUILD: 'success', OUTCOME_DOCS_TESTS: 'success', OUTCOME_CHECKS: 'success',
    RUNNER_REPORT_FILES: `${prePath},${postPath}`,
  }), /Incomplete TEST validation evidence/);

  writeFileSync(phasesPath, [
    JSON.stringify({ phase: 'install', startMs: 1000, endMs: 4000 }),
    JSON.stringify({ phase: 'preflight', startMs: 4000, endMs: 6500 }),
  ].join('\n') + '\n');
  const failedReportPath = join(evidenceDir, 'failed-preflight.json');
  writeFileSync(failedReportPath, JSON.stringify({
    exitCode: 1,
    results: [
      { id: 'verify:ci-policy', status: 'passed', durationMs: 1200, output: 'secret-raw-output-must-not-appear' },
      { id: 'verify:fl-resources', status: 'failed', durationMs: 450, output: 'arn:aws:iam::123456789012:role/raw-error' },
    ],
  }));
  ciMain(['summarize-ci-timing'], {
    GITHUB_SHA: 'a'.repeat(40), GITHUB_RUN_ID: '100', GITHUB_RUN_ATTEMPT: '1',
    TIMING_PHASES_FILE: phasesPath, RUNNER_REPORT_FILES: `${failedReportPath},${join(evidenceDir, 'missing.json')}`,
    GITHUB_STEP_SUMMARY: summaryPath,
    OUTCOME_INSTALL: 'success', OUTCOME_PREFLIGHT: 'failure', OUTCOME_LINT: 'skipped',
  });
  const timingLine = readFileSync(summaryPath, 'utf8');
  assert.match(timingLine, /criticalPathMs=5500 firstFailure=preflight/);
  const partial = join(evidenceDir, 'partial');
  writeFileSync(partial, '{"phase":"incomplete"');
  ciMain(['summarize-ci-timing'], {
    TIMING_PHASES_FILE: partial, OUTCOME_PNPM: 'cancelled', OUTCOME_NODE: 'skipped',
    OUTCOME_INSTALL: 'failure', GITHUB_STEP_SUMMARY: summaryPath, GITHUB_SHA: 'secret-raw-output',
  });
  const fallback = readFileSync(summaryPath, 'utf8');
  assert.match(fallback, /criticalPathMs=0 firstFailure=pnpm-setup.*pnpm-setup=cancelled node-setup=skipped/);
  assert(!fallback.includes('secret-raw-output'));
  assert.match(timingLine, /install=passed\(3000ms\) preflight=failed\(2500ms\) lint=skipped typecheck=unobserved/);
  assert.match(timingLine, /\| `verify:ci-policy` \| passed \| 1200 \|/);
  assert.match(timingLine, /\| `verify:fl-resources` \| failed \| 450 \|/);
  assert(!/secret-raw-output|123456789012|raw-error/.test(timingLine), 'Timing summary must exclude raw runner output');
} finally {
  rmSync(evidenceDir, { recursive: true, force: true });
}

// Verify caller/callee TEST evidence binding fails closed on every tampering or mismatch class.
const policyRevision = computeTestPolicyRevision(process.cwd());
assert.match(policyRevision, /^[a-f0-9]{64}$/);
const validEvidence = {
  repository: TEST_CALLER_REPOSITORY,
  eventName: 'push',
  ref: TEST_CALLER_REF,
  workflowRef: TEST_CALLER_WORKFLOW_REF,
  autoDeployEnabled: 'true',
  sha: 'a'.repeat(40),
  runId: '52904620127',
  runAttempt: '2',
  independentDeployment: 'required' as const,
  validatedSha: 'a'.repeat(40),
  validatedRunId: '52904620127',
  validatedAttempt: '1',
  validationMode: 'full',
  policyRevision,
  completedChecks: EXPECTED_TEST_FULL_CHECKS.join(','),
  expectedPolicyRevision: policyRevision,
};
assert.deepEqual(verifyTestCallerEvidence(validEvidence), { ok: true });
assert.deepEqual(verifyTestCallerEvidence({ ...validEvidence, validatedAttempt: '2' }), { ok: true });
for (const [label, override, expectedReason] of [
  ['wrong repo', { repository: 'other/repo' }, 'unexpected-repository'],
  ['wrong event', { eventName: 'pull_request' }, 'unexpected-event'],
  ['wrong ref', { ref: 'refs/heads/main' }, 'unexpected-ref'],
  ['wrong workflow ref', { workflowRef: 'bluewuxi/family-ledger/.github/workflows/other.yml@refs/heads/test' }, 'unexpected-workflow-ref'],
  ['disabled automation', { autoDeployEnabled: 'false' }, 'automation-disabled'],
  ['deployment skipped', { independentDeployment: 'skip' as const }, 'deployment-not-required'],
  ['missing sha', { validatedSha: '' }, 'sha-mismatch'],
  ['wrong sha', { validatedSha: 'b'.repeat(40) }, 'sha-mismatch'],
  ['wrong run id', { validatedRunId: '99999' }, 'run-id-mismatch'],
  ['future attempt', { validatedAttempt: '3' }, 'attempt-mismatch'],
  ['invalid attempt', { validatedAttempt: '0' }, 'invalid-attempt'],
  ['doc mode', { validationMode: 'documentation' }, 'validation-mode-mismatch'],
  ['policy mismatch', { policyRevision: '0'.repeat(64) }, 'policy-revision-mismatch'],
  ['missing check', { completedChecks: EXPECTED_TEST_FULL_CHECKS.slice(1).join(',') }, 'completed-checks-mismatch'],
  ['extra unknown check', { completedChecks: [...EXPECTED_TEST_FULL_CHECKS, 'extra:check'].join(',') }, 'completed-checks-mismatch'],
  ['duplicate check', { completedChecks: [...EXPECTED_TEST_FULL_CHECKS, EXPECTED_TEST_FULL_CHECKS[0]].join(',') }, 'completed-checks-mismatch'],
] as const) {
  const res = verifyTestCallerEvidence({ ...validEvidence, ...override });
  assert.deepEqual(res, { ok: false, reason: expectedReason }, label);
}

const manual = parse(readFileSync('.github/workflows/deploy-test.yml', 'utf8'));
for (const job of Object.values(manual.jobs) as {steps?: {uses?: string; with?: {selection?: string}}[]}[]) for (const step of job.steps ?? []) if (step.uses === './.github/actions/validate') assert(['full', undefined].includes(step.with?.selection));
assert.equal(ci.jobs['deploy-fl-test'].needs, 'build');
const prodPublisher = parse(readFileSync('.github/workflows/deploy-fl-prod.yml', 'utf8'));
assert.equal(ci.jobs['deploy-fl-prod'].needs, 'build');
assert.equal(ci.jobs['deploy-fl-prod'].uses, './.github/workflows/deploy-fl-prod.yml');
assert.equal(ci.jobs['deploy-fl-prod'].if, "needs.build.outputs.deployment != 'skip' && github.event_name == 'push' && github.ref == 'refs/heads/main' && vars.FL_PROD_AUTO_DEPLOY_ENABLED == 'true'");
assert.equal(prodPublisher.jobs.deploy.environment, 'fl-prod');
assert.equal(prodPublisher.jobs.deploy.concurrency.group, 'fl-prod-deployment');
assert.equal(prodPublisher.jobs.deploy.concurrency['cancel-in-progress'], false);
assert.equal(prodPublisher.jobs.deploy.needs, 'validate');
assert(prodPublisher.jobs.validate.if.includes("github.ref == 'refs/heads/main'"));
assert(prodPublisher.jobs.deploy.if.includes("github.ref == 'refs/heads/main'"));
assert(prodPublisher.jobs.deploy.if.startsWith("needs.validate.outputs.deployment != 'skip' && "));
assert.equal(prodPublisher.jobs.deploy.env.FL_PROD_AUTO_DEPLOY_ENABLED, '${{ vars.FL_PROD_AUTO_DEPLOY_ENABLED }}');
assert(prodPublisher.jobs.deploy.steps.some((s: {run?: string}) => s.run === 'corepack pnpm deploy:fl-prod-ci'));
assert(!JSON.stringify(prodPublisher).includes('fl-test'));
assert(!JSON.stringify(prodPublisher.jobs.validate).includes('configure-aws-credentials'));
assert.equal(prodPublisher.jobs.deploy.permissions['id-token'], 'write');
assert.equal(ci.jobs['deploy-test'], undefined, 'The feature lineage must not regain the legacy publisher after ref reuse');
assert(!('paths' in ci.on.push)); assert(!('paths-ignore' in ci.on.push));

for (const path of ['README.md', 'docs/README.md', 'docs/plans/a.md', 'docs/releases/nested/a.md', 'docs/auth.md', 'docs/operations/a.md', 'docs/specs/a.md']) {
  assert.equal(classifyCiChanges([path], true).mode, 'documentation', path);
  assert.equal(classifyCiChanges([path], false).mode, 'full');
}
for (const path of ['AGENTS.md', 'docs/plans/AGENTS.md', 'docs/plans/nested/AGENTS.md', 'docs/SKILL.md', 'docs/.agents/a.md', '.agents/skills/x/SKILL.md', '.opencode/commands/a.md', 'docs/example.ts', 'docs/assets/a.svg', 'pnpm-lock.yaml', 'package.json', '.github/a.yml', '../README.md', '/README.md', 'docs/plans/private/a.md', 'docs/plans/.env.md', 'unknown.md', 'docs/plans/a.md\nmode=documentation', 'docs//plans/a.md', 'docs/plans/a.md/../a.md']) {
  assert.equal(classifyCiChanges([path], true).mode, 'full', path);
  assert.equal(classifyCiChanges(['README.md', path], true).mode, 'full');
}
assert.equal(classifyCiChanges([], true).mode, 'full');
for (const path of ['README.md', 'AGENTS.md', 'apps/web/AGENTS.md', 'infra/aws/README.md', '.agents/skills/ledger-workflow/SKILL.md', '.opencode/commands/ledger-start.md', '.codex/config.toml', '.opencode/opencode.jsonc']) {
  assert.equal(classifyDeploymentChanges([path], true), 'skip', path);
  assert.equal(classifyDeploymentChanges([path], false), 'required');
  for (const input of ['apps/web/src/main.tsx', 'infra/aws/template.yaml', 'docs/cloudformation.yml', 'supabase/migrations/a.sql', 'pnpm-lock.yaml', '.github/workflows/ci.yml', '.agents/skills/x/helper.py']) {
    assert.equal(classifyDeploymentChanges([path, input], true), 'required', input);
  }
}
for (const path of ['../AGENTS.md', 'docs/private/a.md', 'docs/a.md\n', 'unknown.json']) assert.equal(classifyDeploymentChanges([path], true), 'required');
assert.equal(classifyDeploymentChanges([], true), 'required');
for (const path of ['docs/plans/agents.md', 'docs/releases/Agents.md']) assert.equal(classifyCiChanges([path], true).mode, 'full', 'Instruction aliases on case-insensitive filesystems require full validation');
const root = mkdtempSync(join(tmpdir(), 'ledger ci policy '));
const nativeCli = resolve('scripts/verification/ci-cli.ts');
const git = (args: string[]) => execFileSync('git', ['-c', 'core.hooksPath=.no-hooks', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd: root, windowsHide: true, env: { ...probeEnvironment(process.env), GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null' }, stdio: 'pipe' }).toString().trim();
function put(path: string, text = '# Narrative') { mkdirSync(join(root, path, '..'), { recursive: true }); writeFileSync(join(root, path), text); }
function commit() { git(['add', '.']); git(['commit', '-m', 'fixture']); return git(['rev-parse', 'HEAD']); }
try {
  git(['init', '-b', 'base']); git(['config', 'user.email', 'fixture@example.invalid']); git(['config', 'user.name', 'Fixture']);
  put('README.md'); const before = commit();
  put('docs/plans/space $().md'); const after = commit();
  const push = { name: 'push', payload: { before, after } };
  let changes = discoverCiChanges(root, push); assert(changes.complete); assert.deepEqual(changes.paths, ['docs/plans/space $().md']);
  assert.equal(resolveCiSelection(root, 'full', push).mode, 'full');
  assert.equal(resolveCiSelection(root, 'auto', push).mode, 'documentation');
  assert.throws(() => resolveCiSelection(root, 'invalid', push));
  put('event.json', JSON.stringify(push.payload));
  const output = join(root, 'github-output');
  ciMain(['auto'], { GITHUB_EVENT_NAME: 'push', GITHUB_EVENT_PATH: join(root, 'event.json'), GITHUB_OUTPUT: output });
  // ciMain uses the real current checkout: mismatched refs conservatively produce full output.
  assert.match(readFileSync(output, 'utf8'), /^mode=full\nreason=[^\n]+\ndeployment=required\n$/);
  // Exercise the actual no-install entry point, not tsx or a copied policy implementation.
  rmSync(output);
  const summary = join(root, 'summary');
  const runNative = (name: string) => execFileSync(process.execPath, ['--experimental-strip-types', nativeCli, 'auto'], {
    cwd: root, windowsHide: true, stdio: 'pipe', env: { ...probeEnvironment(process.env), GITHUB_EVENT_NAME: name,
      GITHUB_EVENT_PATH: join(root, 'event.json'), GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: summary, CI_SKIP_PREFLIGHT: 'true' }
  });
  runNative('push');
  assert.match(readFileSync(output, 'utf8'), /^mode=documentation\n/);
  assert.match(readFileSync(summary, 'utf8'), /CI\/CD skipped: documentation only/);
  assert.match(readFileSync(output, 'utf8'), /\ndeployment=skip\n/);
  rmSync(output); runNative('workflow_dispatch');
  assert.match(readFileSync(output, 'utf8'), /^mode=full\n/);
  rmSync(output); writeFileSync(join(root, 'event.json'), '{'); runNative('push');
  assert.match(readFileSync(output, 'utf8'), /^mode=full\n/);
  rmSync(summary);
  assert.throws(() => ciMain(['invalid'], {}));
  rmSync(join(root, 'event.json')); rmSync(output);
  git(['mv', 'docs/plans/space $().md', 'AGENTS.md']); const rename = commit();
  const instructionEvent = { name: 'push', payload: { before: after, after: rename } };
  assert.equal(resolveCiSelection(root, 'auto', instructionEvent).mode, 'full');
  assert.equal(resolveCiSelection(root, 'auto', instructionEvent).deployment, 'skip');
  assert.equal(resolveCiSelection(root, 'full', instructionEvent).deployment, 'required');
  writeFileSync(join(root, 'event.json'), JSON.stringify(instructionEvent.payload)); runNative('push');
  assert.match(readFileSync(output, 'utf8'), /^mode=full\n/);
  assert.match(readFileSync(output, 'utf8'), /\ndeployment=skip\n/);
  assert.match(readFileSync(summary, 'utf8'), /Full CI selected; deployment skipped/);
  rmSync(join(root, 'event.json')); rmSync(output); rmSync(summary);
  changes = discoverCiChanges(root, { name: 'push', payload: { before: after, after: rename } });
  assert(changes.complete); assert(changes.paths.includes('AGENTS.md')); assert(changes.paths.includes('docs/plans/space $().md')); assert.equal(classifyCiChanges(changes.paths, changes.complete).mode, 'full');
  mkdirSync(join(root, 'docs/releases'), { recursive: true });
  git(['mv', 'AGENTS.md', 'docs/releases/renamed.md']); const reverse = commit();
  changes = discoverCiChanges(root, { name: 'push', payload: { before: rename, after: reverse } }); assert(changes.paths.includes('AGENTS.md'));
  git(['rm', 'docs/releases/renamed.md']); const deleted = commit();
  assert.deepEqual(discoverCiChanges(root, { name: 'push', payload: { before: reverse, after: deleted } }).paths, ['docs/releases/renamed.md']);
  for (const event of [{ name: 'workflow_dispatch', payload: {} }, { name: 'push', payload: { before: '0'.repeat(40), after } }, { name: 'push', payload: { before: 'a'.repeat(40), after } }, { name: 'push', payload: { before: '--help', after } }, { name: 'other', payload: {} }]) assert(!discoverCiChanges(root, event).complete);
  // Diverged PR: base-only code is excluded from the branch diff, but the checked-out merge is checked too.
  git(['checkout', '-b', 'feature', before]); put('docs/plans/pr.md'); const head = commit();
  git(['checkout', 'base']); put('base-only.ts', 'export {};'); const base = commit();
  git(['merge', '--no-ff', 'feature', '-m', 'merge fixture']);
  const event = { name: 'pull_request', payload: { pull_request: { base: { sha: base }, head: { sha: head } } } };
  changes = discoverCiChanges(root, event); assert(changes.complete); assert.deepEqual(changes.paths, ['docs/plans/pr.md']);
  put('merge-only.ts', 'export {};'); git(['add', '.']); git(['commit', '--amend', '--no-edit']);
  changes = discoverCiChanges(root, event); assert(changes.complete); assert(changes.paths.includes('merge-only.ts')); assert.equal(classifyCiChanges(changes.paths, true).mode, 'full');
  git(['checkout', head]); assert(!discoverCiChanges(root, event).complete, 'An unresolved merge cannot select reduced CI');
  const forced = discoverCiChanges(root, { name: 'push', payload: { before: base, after: head } });
  assert(forced.complete); assert(forced.paths.includes('base-only.ts')); assert.equal(classifyCiChanges(forced.paths, true).mode, 'full');
  put('.git/shallow', `${head}\n`); assert(!discoverCiChanges(root, { name: 'push', payload: { before, after: head } }).complete); rmSync(join(root, '.git/shallow'));
  const fixture = 'scripts/verify-ci-policy.ts', registry = 'scripts/verification/registry-data.json';
  function edit(value: string, extra = {}) {
    put(fixture, value);
    put(registry, JSON.stringify({ auditFiles: { [fixture]: createHash('sha256').update(value).digest('hex') }, ...extra }, null, 2) + '\n');
    return commit();
  }
  const accepted = edit('a'), first = edit('b');
  assert(verificationOnly(root, accepted, first));
  put('README.md', 'updated');
  const second = edit('c');
  assert(verificationOnly(root, accepted, second));
  for (const bad of [second, base, '0'.repeat(40), 'e'.repeat(40)]) assert(!verificationOnly(root, bad, second));
  put('.git/shallow', second + '\n');
  assert(!verificationOnly(root, accepted, second));
  rmSync(join(root, '.git/shallow'));
  assert(!verificationOnly(root, accepted, edit('d', { checks: [] })));
  put('apps/api/src/index.ts', 'changed'); commit();
  assert(!verificationOnly(root, accepted, edit('e')), 'An intervening unpublished application change must deploy');
  const header = ':100644 100644 ' + 'a'.repeat(40) + ' ' + 'b'.repeat(40) + ' M';
  const raw = [header, fixture, header, registry, ''].join('\0');
  assert.deepEqual(verificationEdits(raw), [fixture]);
  for (const bad of ['100755', '120000', '160000', '000000']) assert(!verificationEdits(raw.replace('100644', bad)));
  for (const path of ['.github/workflows/ci.yml', 'scripts/fl-rebuild/delivery.ts', 'scripts/fl-rebuild/release-verification.ts', 'infra/aws/template.yaml', 'docs/../x.md', 'docs/private/secret.md']) {
    assert(!verificationEdits(raw + header + '\0' + path + '\0'));
  }
  for (const kind of ['D', 'A', 'R100']) assert(!verificationEdits(raw.replace(' M', ' ' + kind)));
  assert(!verificationEdits(raw.slice(0, -1)));
  console.log('CI policy and event discovery fixtures passed.');
} finally { rmSync(root, { recursive: true, force: true }); }
