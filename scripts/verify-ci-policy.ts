import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { classifyCiChanges } from './verification/ci-policy';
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
assert.equal(ci.jobs.build.steps.find((s: {uses?: string}) => s.uses === './.github/actions/validate').with.selection, 'auto');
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
assert.equal(ci.jobs['deploy-test'], undefined, 'The feature lineage must not regain the legacy publisher after ref reuse');
assert(!('paths' in ci.on.push)); assert(!('paths-ignore' in ci.on.push));

for (const path of ['README.md', 'docs/README.md', 'docs/plans/a.md', 'docs/releases/nested/a.md']) {
  assert.equal(classifyCiChanges([path], true).mode, 'documentation', path);
  assert.equal(classifyCiChanges([path], false).mode, 'full');
}
for (const path of ['AGENTS.md', 'docs/plans/AGENTS.md', 'docs/plans/nested/AGENTS.md', '.agents/skills/x/SKILL.md', '.opencode/commands/a.md', 'docs/auth.md', 'docs/operations/a.md', 'docs/example.ts', 'pnpm-lock.yaml', 'package.json', '.github/a.yml', '../README.md', '/README.md', 'docs/plans/private/a.md', 'docs/plans/.env.md', 'unknown.md', 'docs/plans/a.md\nmode=documentation', 'docs//plans/a.md', 'docs/plans/a.md/../a.md']) {
  assert.equal(classifyCiChanges([path], true).mode, 'full', path);
  assert.equal(classifyCiChanges(['README.md', path], true).mode, 'full');
}
assert.equal(classifyCiChanges([], true).mode, 'full');
for (const path of ['docs/plans/agents.md', 'docs/releases/Agents.md']) assert.equal(classifyCiChanges([path], true).mode, 'full', 'Instruction aliases on case-insensitive filesystems require full validation');
const root = mkdtempSync(join(tmpdir(), 'ledger ci policy '));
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
  assert.match(readFileSync(output, 'utf8'), /^mode=full\nreason=[^\n]+\n$/);
  assert.throws(() => ciMain(['invalid'], {}));
  rmSync(join(root, 'event.json')); rmSync(output);
  git(['mv', 'docs/plans/space $().md', 'AGENTS.md']); const rename = commit();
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
