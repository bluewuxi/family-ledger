import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import {
  classifyCiChanges,
  classifyDeploymentChanges,
  computeTestPolicyRevision,
  deriveCompletedTestChecks,
  verifyTestCallerEvidence,
  type CiSelection,
  type RunnerReportLike,
} from './ci-policy.ts';
import { discoverCiChanges, type CiEvent } from './ci-changes.ts';

function readJsonReport(path: string): RunnerReportLike {
  const raw = readFileSync(path, 'utf8').trim();
  const jsonStart = raw.indexOf('{');
  if (jsonStart < 0) throw new Error('Invalid runner report.');
  return JSON.parse(raw.slice(jsonStart)) as RunnerReportLike;
}

export function resolveCiSelection(root: string, selection: string, event: CiEvent): CiSelection & { deployment: 'required' | 'skip' } {
  if (selection === 'full') return { mode: 'full', deployment: 'required', reasons: ['Full validation explicitly selected.'] };
  if (selection !== 'auto') throw new Error('Invalid CI selection');
  const changes = discoverCiChanges(root, event);
  return { ...classifyCiChanges(changes.paths, changes.complete), deployment: classifyDeploymentChanges(changes.paths, changes.complete) };
}
export function ciMain(args: string[], env: NodeJS.ProcessEnv, root = process.cwd()): void {
  if (args.length !== 1 || !['auto', 'full', 'emit-test-evidence', 'verify-test-evidence', 'summarize-ci-timing'].includes(args[0])) {
    throw new Error('Invalid CI arguments');
  }
  if (args[0] === 'emit-test-evidence') {
    const sha = env.GITHUB_SHA ?? '';
    const runId = env.GITHUB_RUN_ID ?? '';
    const runAttempt = env.GITHUB_RUN_ATTEMPT ?? '';
    if (!/^[a-f0-9]{40}$/.test(sha) || !/^[1-9]\d*$/.test(runId) || !/^[1-9]\d*$/.test(runAttempt)) {
      throw new Error('Invalid GitHub run metadata for TEST validation evidence.');
    }
    const reportPaths = (env.RUNNER_REPORT_FILES ?? '').split(',').map(s => s.trim()).filter(Boolean);
    if (!reportPaths.length) throw new Error('Missing runner report files for TEST validation evidence.');
    const reports = reportPaths.map(readJsonReport);
    const derived = deriveCompletedTestChecks({
      stepOutcomes: {
        install: env.OUTCOME_INSTALL,
        preflight: env.OUTCOME_PREFLIGHT,
        lint: env.OUTCOME_LINT,
        typecheck: env.OUTCOME_TYPECHECK,
        build: env.OUTCOME_BUILD,
        docs_tests: env.OUTCOME_DOCS_TESTS,
        checks: env.OUTCOME_CHECKS,
      },
      reports,
    });
    if (!derived.ok) {
      throw new Error(`Incomplete TEST validation evidence (${derived.reason}).`);
    }
    const policyRevision = computeTestPolicyRevision(root);
    const completedChecks = derived.completedChecks.join(',');
    const output = [
      `validated_sha=${sha}`,
      `validated_run_id=${runId}`,
      `validated_attempt=${runAttempt}`,
      'validation_mode=full',
      `policy_revision=${policyRevision}`,
      `completed_checks=${completedChecks}`,
    ].join('\n') + '\n';
    if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, output);
    console.log(output.trimEnd());
    return;
  }
  if (args[0] === 'summarize-ci-timing') {
    const phasesFile = env.TIMING_PHASES_FILE ?? '';
    const observed = new Map<string, { durationMs: number; startMs: number; endMs: number }>();
    if (phasesFile && existsSync(phasesFile)) {
      for (const line of readFileSync(phasesFile, 'utf8').split(/\r?\n/).filter(Boolean)) {
        try {
          const item = JSON.parse(line) as { phase?: string; startMs?: number; endMs?: number };
          if (typeof item.phase === 'string' && typeof item.startMs === 'number' && typeof item.endMs === 'number' && item.endMs >= item.startMs) {
            observed.set(item.phase, { startMs: item.startMs, endMs: item.endMs, durationMs: item.endMs - item.startMs });
          }
        } catch { /* ignore malformed timing line */ }
      }
    }
    const ordered: readonly [string, string | undefined][] = [
      ['pnpm-setup', env.OUTCOME_PNPM],
      ['node-setup', env.OUTCOME_NODE],
      ['install', env.OUTCOME_INSTALL],
      ['preflight', env.OUTCOME_PREFLIGHT],
      ['lint', env.OUTCOME_LINT],
      ['typecheck', env.OUTCOME_TYPECHECK],
      ['build', env.OUTCOME_BUILD],
      ['docs-tests', env.OUTCOME_DOCS_TESTS],
      ['regression-checks', env.OUTCOME_CHECKS],
      ['evidence', env.OUTCOME_EVIDENCE],
    ];
    let firstFailure = 'none';
    const parts: string[] = [];
    const intervals: { startMs: number; endMs: number }[] = [];
    for (const [phase, rawOutcome] of ordered) {
      const outcome = rawOutcome === 'success' ? 'passed'
        : rawOutcome === 'failure' ? 'failed'
        : rawOutcome === 'cancelled' ? 'cancelled'
        : rawOutcome === 'skipped' ? 'skipped'
        : 'unobserved';
      if ((outcome === 'failed' || outcome === 'cancelled') && firstFailure === 'none') firstFailure = phase;
      const timing = observed.get(phase);
      if (timing) {
        intervals.push({ startMs: timing.startMs, endMs: timing.endMs });
        parts.push(`${phase}=${outcome}(${timing.durationMs}ms)`);
      } else {
        parts.push(`${phase}=${outcome}`);
      }
    }
    intervals.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
    let criticalPathMs = 0;
    for (let i = 0; i < intervals.length; ) {
      const start = intervals[i].startMs;
      let end = intervals[i].endMs;
      i++;
      while (i < intervals.length && intervals[i].startMs <= end) {
        end = Math.max(end, intervals[i].endMs);
        i++;
      }
      criticalPathMs += end - start;
    }
    const runId = /^[0-9]+$/.test(env.GITHUB_RUN_ID ?? '') ? env.GITHUB_RUN_ID! : 'unknown';
    const attempt = /^[0-9]+$/.test(env.GITHUB_RUN_ATTEMPT ?? '') ? env.GITHUB_RUN_ATTEMPT! : 'unknown';
    const sha = /^[a-f0-9]{40}$/.test(env.GITHUB_SHA ?? '') ? env.GITHUB_SHA! : 'unknown';
    const line = `TEST validation timing (run=${runId} attempt=${attempt} sha=${sha} criticalPathMs=${criticalPathMs} firstFailure=${firstFailure}): ${parts.join(' ')}\n`;

    const checkRows: { id: string; status: string; durationMs: number }[] = [];
    const allowedStatuses = new Set(['passed', 'failed', 'blocked', 'not-run']);
    const reportPaths = (env.RUNNER_REPORT_FILES ?? '').split(',').map(s => s.trim()).filter(Boolean);
    for (const reportPath of reportPaths) {
      if (!existsSync(reportPath)) continue;
      try {
        const report = readJsonReport(reportPath);
        if (!Array.isArray(report.results)) continue;
        for (const item of report.results) {
          if (
            typeof item?.id === 'string' &&
            /^[a-zA-Z0-9:_-]+$/.test(item.id) &&
            typeof item.status === 'string' &&
            allowedStatuses.has(item.status) &&
            typeof item.durationMs === 'number' &&
            Number.isFinite(item.durationMs) &&
            item.durationMs >= 0
          ) {
            checkRows.push({ id: item.id, status: item.status, durationMs: Math.round(item.durationMs) });
          }
        }
      } catch { /* ignore unreadable/partial runner report */ }
    }
    const table = checkRows.length
      ? '\n| Check | Outcome | Duration (ms) |\n| --- | --- | ---: |\n' +
        checkRows.map(r => `| \`${r.id}\` | ${r.status} | ${r.durationMs} |`).join('\n') + '\n'
      : '';
    if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, line + table);
    console.log((line + table).trimEnd());
    return;
  }
  if (args[0] === 'verify-test-evidence') {
    const independentDeployment = env.INDEPENDENT_DEPLOYMENT === 'skip'
      ? 'skip'
      : env.INDEPENDENT_DEPLOYMENT === 'required'
        ? 'required'
        : (() => { throw new Error('Missing independent deployment classification.'); })();
    const expectedPolicyRevision = computeTestPolicyRevision(root);
    const check = verifyTestCallerEvidence({
      repository: env.GITHUB_REPOSITORY ?? '',
      eventName: env.GITHUB_EVENT_NAME ?? '',
      ref: env.GITHUB_REF ?? '',
      workflowRef: env.GITHUB_WORKFLOW_REF ?? '',
      autoDeployEnabled: env.FL_TEST_AUTO_DEPLOY_ENABLED ?? '',
      sha: env.GITHUB_SHA ?? '',
      runId: env.GITHUB_RUN_ID ?? '',
      runAttempt: env.GITHUB_RUN_ATTEMPT ?? '',
      independentDeployment,
      validatedSha: env.VALIDATED_SHA ?? '',
      validatedRunId: env.VALIDATED_RUN_ID ?? '',
      validatedAttempt: env.VALIDATED_ATTEMPT ?? '',
      validationMode: env.VALIDATION_MODE ?? '',
      policyRevision: env.POLICY_REVISION ?? '',
      completedChecks: env.COMPLETED_CHECKS ?? '',
      expectedPolicyRevision,
    });
    if (!check.ok) {
      throw new Error(`TEST caller validation evidence rejected (${check.reason}).`);
    }
    if (env.GITHUB_STEP_SUMMARY) {
      appendFileSync(
        env.GITHUB_STEP_SUMMARY,
        `TEST caller validation evidence verified (sha=${env.VALIDATED_SHA}, run=${env.VALIDATED_RUN_ID}, attempt=${env.VALIDATED_ATTEMPT}, mode=full).\n`,
      );
    }
    console.log(`verified=true\nreason=ok`);
    return;
  }
  const event: CiEvent = { name: env.GITHUB_EVENT_NAME ?? '', payload: {} };
  if (args[0] === 'auto') {
    // Missing/malformed event data is an explicit full fallback, never a partial list.
    try { event.payload = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH ?? '', 'utf8')); } catch { event.name = ''; }
  }
  const result = resolveCiSelection(root, args[0], event);
  const output = `mode=${result.mode}\nreason=${result.reasons.join(' ')}\ndeployment=${result.deployment}\n`;
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, output);
  if (env.CI_SKIP_PREFLIGHT === 'true' && env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, result.mode === 'documentation'
    ? 'CI/CD skipped: documentation only. Dependency installation, validation, build and TEST publication were not run.\n'
    : result.deployment === 'skip'
      ? 'Full CI selected; deployment skipped: documentation, instructions or coding-client configuration only.\n'
      : 'Full CI/CD selected; documentation-only skip does not apply.\n');
  console.log(output.trimEnd());
}
if (process.argv[1]?.replaceAll('\\', '/').endsWith('/verification/ci-cli.ts')) {
  try { ciMain(process.argv.slice(2), process.env); }
  catch (error) {
    const safe = error instanceof Error && /^TEST caller validation evidence rejected \([a-z0-9-]+\)\.$/.test(error.message)
      ? error.message
      : 'CI classification failed.';
    console.error(safe);
    process.exitCode = 2;
  }
}
