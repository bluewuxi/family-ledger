import { appendFileSync, readFileSync } from 'node:fs';
import { classifyCiChanges, classifyDeploymentChanges, type CiSelection } from './ci-policy.ts';
import { discoverCiChanges, type CiEvent } from './ci-changes.ts';

export function resolveCiSelection(root: string, selection: string, event: CiEvent): CiSelection & { deployment: 'required' | 'skip' } {
  if (selection === 'full') return { mode: 'full', deployment: 'required', reasons: ['Full validation explicitly selected.'] };
  if (selection !== 'auto') throw new Error('Invalid CI selection');
  const changes = discoverCiChanges(root, event);
  return { ...classifyCiChanges(changes.paths, changes.complete), deployment: classifyDeploymentChanges(changes.paths, changes.complete) };
}
export function ciMain(args: string[], env: NodeJS.ProcessEnv): void {
  if (args.length !== 1 || !['auto', 'full'].includes(args[0])) throw new Error('Invalid CI arguments');
  const event: CiEvent = { name: env.GITHUB_EVENT_NAME ?? '', payload: {} };
  if (args[0] === 'auto') {
    // Missing/malformed event data is an explicit full fallback, never a partial list.
    try { event.payload = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH ?? '', 'utf8')); } catch { event.name = ''; }
  }
  const result = resolveCiSelection(process.cwd(), args[0], event);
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
  catch { console.error('CI classification failed.'); process.exitCode = 2; }
}
