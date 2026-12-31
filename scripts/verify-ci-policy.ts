import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { classifyCiChanges, classifyDeploymentChanges } from './verification/ci-policy';
import { discoverCiChanges } from './verification/ci-changes';
import { probeEnvironment } from './coding-environment/tools';
import { ciMain, resolveCiSelection } from './verification/ci-cli';
import { parse } from 'yaml';

// Removing a fail-closed CI condition would allow missing/invalid classification to omit code checks.
const action = parse(readFileSync('.github/actions/validate/action.yml', 'utf8'));
assert.equal(action.inputs?.selection?.default, 'full');
const steps = action.runs.steps as { id?: string; if?: string; run?: string; env?: Record<string, string> }[];
const selection = steps.find(s => s.id === 'selection'); assert(selection);
assert.equal(selection.env?.VALIDATION_SELECTION, '${{ inputs.selection }}');
for (const command of ['pnpm lint', 'pnpm typecheck', 'pnpm build']) {
  const step = steps.find(s => s.run === command); assert(step);
  assert.equal(step.if, "success() && steps.selection.outputs.mode != 'documentation'");
}
assert(steps.some(s => s.run === 'pnpm verify:docs-tests' && !s.if));
assert(steps.some(s => s.run?.includes('--check verify:ci-policy') && s.run.includes('--check verify:docs') && s.if === "success() && steps.selection.outputs.mode == 'documentation'"));
assert(!JSON.stringify(action).includes('continue-on-error'));
const ci = parse(readFileSync('.github/workflows/ci.yml', 'utf8'));
assert(ci.on.push && ci.on.pull_request !== undefined); assert(ci.jobs.build);
const publisher = parse(readFileSync('.github/workflows/deploy-fl-test.yml', 'utf8'));
for (const job of [ci.jobs.build, publisher.jobs.validate]) {
  assert.equal(job.outputs.mode, '${{ steps.selection.outputs.mode }}');
  assert.equal(job.outputs.deployment, '${{ steps.selection.outputs.deployment }}');
  const gate = job.steps.findIndex((s: {id?: string}) => s.id === 'selection');
  const validation = job.steps.findIndex((s: {uses?: string}) => s.uses === './.github/actions/validate');
  assert(gate > 0 && validation > gate);
  assert.equal(job.steps[gate].run, 'node --experimental-strip-types scripts/verification/ci-cli.ts auto');
  assert.equal(job.steps[gate].env.CI_SKIP_PREFLIGHT, 'true');
  assert.equal(job.steps[validation].if, "steps.selection.outputs.mode != 'documentation'");
  assert(['full', undefined].includes(job.steps[validation].with?.selection));
  assert(!JSON.stringify(job.steps.slice(0, gate)).includes('pnpm'));
  assert(!JSON.stringify(job.steps.slice(0, gate)).includes('cache'));
  assert.equal(job.steps[0].with['fetch-depth'], 0);
}
assert(ci.jobs['deploy-fl-test'].if.startsWith("needs.build.outputs.deployment != 'skip' && "));
assert(publisher.jobs.deploy.if.startsWith("needs.validate.outputs.deployment != 'skip' && "));
assert.deepEqual(publisher.jobs.deploy.needs, ['validate','prepare']);
assert.equal(publisher.jobs.prepare.needs,'validate');
assert.equal(publisher.jobs.prepare.uses,'bluewuxi/family-ledger/.github/workflows/prepare-test-runtime.yml@3aea83589895b78b2bd771a61974b56b59a322bc');
assert.equal(publisher.jobs.prepare.if, "needs.validate.outputs.deployment != 'skip' && github.ref == 'refs/heads/test' && vars.FL_TEST_AUTO_DEPLOY_ENABLED == 'true' && github.event_name == 'push'");
assert.deepEqual(publisher.jobs.prepare.permissions, {contents:'read','id-token':'write'});
assert.equal(publisher.jobs.deploy.if, "needs.validate.outputs.deployment != 'skip' && !cancelled() && needs.validate.result == 'success' && github.ref == 'refs/heads/test' && vars.FL_TEST_AUTO_DEPLOY_ENABLED == 'true' && ((github.event_name == 'push' && needs.prepare.result == 'success') || (github.event_name == 'workflow_dispatch' && needs.prepare.result == 'skipped'))");
assert.equal(ci.jobs.build.steps[0].with['fetch-depth'], 0);
const fullRunner = steps.find(s => s.run?.includes('--profile core')); assert(fullRunner);
assert.equal(fullRunner.if, "success() && steps.selection.outputs.mode != 'documentation'");
assert.deepEqual([...fullRunner.run!.matchAll(/--check\s+(\S+)/g)].map(m => m[1]), ['verify:ci-policy', 'verify:tooling-fixtures', 'verify:input-evidence', 'verify:docs', 'verify:coding-environment', 'verify:fl-targets', 'verify:fl-resources', 'verify:fl-delivery']);
const documentationRunner = steps.find(s => s.run?.includes('--check verify:ci-policy') && s.if?.includes("== 'documentation'")); assert(documentationRunner);
const docsFixtures = steps.find(s => s.run === 'pnpm verify:docs-tests'); assert(docsFixtures);
function runs(step: { if?: string }, outcome: string, mode?: string): boolean {
  if (outcome !== 'success') return false;
  if (!step.if) return true;
  if (step.if === "success() && steps.selection.outputs.mode != 'documentation'") return mode !== 'documentation';
  if (step.if === "success() && steps.selection.outputs.mode == 'documentation'") return mode === 'documentation';
  throw new Error('Unsupported validation gate');
}
for (const [outcome, mode, full, docs] of [['success', 'documentation', false, true], ['success', 'full', true, false], ['success', undefined, true, false], ['success', 'invalid', true, false], ['failure', 'documentation', false, false], ['cancelled', 'documentation', false, false]] as const) {
  assert.equal(runs(fullRunner, outcome, mode), full); assert.equal(runs(documentationRunner, outcome, mode), docs); assert.equal(runs(docsFixtures, outcome, mode), outcome === 'success');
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
  console.log('CI policy and event discovery fixtures passed.');
} finally { rmSync(root, { recursive: true, force: true }); }
