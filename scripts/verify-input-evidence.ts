import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, linkSync, symlinkSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { captureCheckInputs } from './verification/inputs';
import { fingerprint, type Registry } from './verification/registry';
import { startTask, saveTask, inspectTask, type TaskBrief } from './coding-environment/handoff';
import { runChecks } from './verification/runner';
import { selectChecks } from './verification/selection';
import { probeEnvironment } from './coding-environment/tools';

const root = mkdtempSync(join(tmpdir(), 'ledger input evidence '));
const put = (path: string, value: string) => { mkdirSync(join(root, path, '..'), { recursive: true }); writeFileSync(join(root, path), value); };
const git = (args: string[]) => execFileSync('git', ['-c', 'core.hooksPath=.no-hooks', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd: root, windowsHide: true, env: { ...probeEnvironment(process.env), GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null' }, stdio: 'pipe' }).toString().trim();
const check = { id: 'verify:one', packageScript: 'verify:one', command: 'tsx scripts/verify-one.ts', entryPoints: ['scripts/verify-one.ts'], steps: [{ tool: 'tsx' as const, args: ['scripts/verify-one.ts'] }], domains: [], contracts: ['docs/contract.md'], effect: 'local-fixture' as const, auditFiles: ['scripts/verify-one.ts'], requirements: [], timeoutMs: 1000, profiles: [] };
const data: Registry = { version: 2, checks: [check], auditFiles: {}, auditScopes: [], checkInputs: { 'verify:one': { version: 1, files: ['package.json'], trees: ['scripts', '.codex'] } } };
const registry = () => put('scripts/verification/registry-data.json', JSON.stringify(data));
async function main() { try {
  put('.codex/hooks.json', '{}');
  put('.gitignore', '.local/\n'); put('AGENTS.md', '# Rules'); put('scripts/AGENTS.md', '# Scripts'); put('docs/project-workflow.md', '# Workflow'); put('docs/contract.md', '# Contract');
  put('docs/operations/project-workflow-procedures.md', '# Procedures');
  put('package.json', JSON.stringify({ scripts: { 'verify:one': check.command } })); put('scripts/verify-one.ts', 'export {};');
  data.auditFiles['scripts/verify-one.ts'] = fingerprint(root, 'scripts/verify-one.ts'); registry();
  git(['init', '-b', 'test']); git(['config', 'user.email', 'fixture@example.invalid']); git(['config', 'user.name', 'Fixture']); git(['add', '.']); git(['commit', '-m', 'fixture']);
  const initial = captureCheckInputs(root, check.id); assert.equal(initial.mode, 'scoped'); assert.deepEqual(captureCheckInputs(root, check.id), initial);
  put('docs/plans/unrelated.md', '# Narrative'); assert.deepEqual(captureCheckInputs(root, check.id), initial);
  for (const path of ['.codex/hooks.json', 'scripts/new.ts', 'scripts/nested/AGENTS.md', 'docs/contract.md', 'package.json', 'docs/operations/project-workflow-procedures.md']) {
    const old = existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : undefined;
    put(path, old ? `${old}\n` : 'new'); assert.notDeepEqual(captureCheckInputs(root, check.id), initial, path);
    if (old !== undefined) put(path, old); else rmSync(join(root, path));
  }
  put('unknown.ts', 'unknown'); assert.equal(captureCheckInputs(root, check.id).mode, 'workspace'); rmSync(join(root, 'unknown.ts'));
  put('credentials.json', 'PRIVATE_SENTINEL'); const excluded = captureCheckInputs(root, check.id); assert.equal(excluded.mode, 'workspace'); assert(!JSON.stringify(excluded).includes('PRIVATE_SENTINEL')); rmSync(join(root, 'credentials.json'));
  put('scripts/AGENTS.md', '# Index only'); git(['add', 'scripts/AGENTS.md']); put('scripts/AGENTS.md', '# Scripts'); assert.notDeepEqual(captureCheckInputs(root, check.id), initial); git(['reset', '--quiet', 'HEAD', '--', 'scripts/AGENTS.md']);
  const target = join(root, 'scripts/hard.ts'); linkSync(join(root, 'scripts/AGENTS.md'), target); assert.equal(captureCheckInputs(root, check.id).mode, 'workspace'); rmSync(target);
  symlinkSync(join(root, 'scripts'), join(root, 'linked'), process.platform === 'win32' ? 'junction' : 'dir'); assert.equal(captureCheckInputs(root, check.id).mode, 'workspace'); rmSync(join(root, 'linked'));
  put('scripts/verify-one.ts', 'changed'); assert.throws(() => captureCheckInputs(root, check.id)); put('scripts/verify-one.ts', 'export {};');
  const scope = { ownedPaths: ['scripts'], contracts: ['docs/contract.md'] }; startTask(root, 'task', scope);
  const baseline = readFileSync(join(root, '.local/coding-environment/tasks/task/baseline.json'));
  const plan = selectChecks({ checks: [check], ids: [check.id] }); let calls = 0;
  const report = await runChecks(root, plan, { async run() { calls++; return { exitCode: 0, output: 'synthetic' }; } }, undefined, { task: 'task' });
  assert.equal(calls, 1); assert.equal(report.exitCode, 0); assert(report.results[0].inputEvidenceRef);
  const result = report.results[0];
  const brief: TaskBrief = { version: 2, goal: 'Fixture', phase: 'implementation', ...scope, decisions: [], nextActions: [], unresolved: [], authorization: { sourceReferences: ['user'], allowed: ['local'], excluded: ['delivery'] }, checks: [{ id: check.id, command: check.command, status: result.status, workspaceFingerprint: result.workspaceFingerprint!, inputEvidenceRef: result.inputEvidenceRef }], runtime: { client: 'unknown', provider: 'unknown', model: 'unknown' }, completion: { implementation: 'pending', deployment: 'not requested', runtimeAcceptance: 'pending', visualAcceptance: 'not applicable' } };
  saveTask(root, 'task', brief); assert.equal(inspectTask(root, 'task').checkCurrency?.[0].currency, 'current');
  put('docs/operations/project-workflow-procedures.md', '# Changed procedures');
  assert.equal(inspectTask(root, 'task').checkCurrency?.[0].currency, 'stale', 'Relocated policy changes invalidate scoped evidence');
  put('docs/operations/project-workflow-procedures.md', '# Procedures');
  put('docs/plans/unrelated.md', '# Changed narrative'); const inspection = inspectTask(root, 'task'); assert.equal(inspection.status, 'review-required'); assert.equal(inspection.checkCurrency?.[0].currency, 'current'); assert.deepEqual(inspection.staleChecks, []);
  for (const mutate of [ { status: 'failed' }, { command: 'forged' }, { workspaceFingerprint: '0'.repeat(64) }, { inputEvidenceRef: '../escape' }, { inputEvidenceRef: 'checks/missing.json' } ]) assert.throws(() => saveTask(root, 'task', { ...brief, checks: [{ ...brief.checks[0], ...mutate }] } as TaskBrief));
  const evidencePath = join(root, '.local/coding-environment/tasks/task', result.inputEvidenceRef!); const evidence = readFileSync(evidencePath, 'utf8');
  put('.local/coding-environment/tasks/task/' + result.inputEvidenceRef, evidence.replace('"task"', '"other-task"')); assert.throws(() => inspectTask(root, 'task')); writeFileSync(evidencePath, evidence);
  const drift = await runChecks(root, plan, { async run() { put('scripts/during.ts', 'changed'); return { exitCode: 0, output: '' }; } }, undefined, { task: 'task' });
  saveTask(root, 'task', { ...brief, checks: [{ ...brief.checks[0], inputEvidenceRef: drift.results[0].inputEvidenceRef, workspaceFingerprint: drift.results[0].workspaceFingerprint! }] }); assert.equal(inspectTask(root, 'task').checkCurrency?.[0].currency, 'stale'); rmSync(join(root, 'scripts/during.ts'));
  const failed = await runChecks(root, plan, { async run() { return { exitCode: 1, output: '' }; } }, undefined, { task: 'task' }); assert.equal(failed.results[0].status, 'failed'); assert(failed.results[0].inputEvidenceRef);
  await assert.rejects(() => runChecks(root, plan, undefined, undefined, { task: 'missing' }));
  assert.deepEqual(readFileSync(join(root, '.local/coding-environment/tasks/task/baseline.json')), baseline);
  put('.local/coding-environment/tasks/task/baseline.json', 'PRIVATE_SENTINEL malformed JSON');
  await assert.rejects(() => runChecks(root, plan, { async run() { assert.fail('Malformed record must start no child'); } }, undefined, { task: 'task' }), error => error instanceof Error && !error.message.includes('PRIVATE_'), 'Malformed private records must not expose even a source fragment in runner diagnostics');
  writeFileSync(join(root, '.local/coding-environment/tasks/task/baseline.json'), baseline);
  git(['checkout', '-b', 'new-branch']); assert.notDeepEqual(captureCheckInputs(root, check.id), initial);
  data.version = 1; delete data.checkInputs; registry(); assert.equal(captureCheckInputs(root, check.id).mode, 'workspace');
  data.version = 2; data.checkInputs = { 'verify:one': { version: 1, files: [], trees: [] } }; registry();
  assert.throws(() => captureCheckInputs(root, check.id), 'Empty narrowed definitions cannot produce proof');
  data.checkInputs = { 'verify:one': { version: 1, files: ['package.json'], trees: ['scripts', '.codex'] } }; registry();
  const noFlag = await runChecks(root, plan, { async run() { return { exitCode: 0, output: '' }; } });
  assert(!('inputEvidenceRef' in noFlag.results[0])); assert(!('workspaceFingerprint' in noFlag.results[0]));
  const missingTool = await runChecks(root, plan, { preflight() { throw new Error('missing'); }, async run() { assert.fail('No children on preflight failure'); } }, undefined, { task: 'task' });
  const blockedEvidence = JSON.parse(readFileSync(join(root, '.local/coding-environment/tasks/task', missingTool.results[0].inputEvidenceRef!), 'utf8'));
  assert.equal(blockedEvidence.status, 'blocked'); assert(!blockedEvidence.before); assert(!blockedEvidence.after);
  const cancelled = new AbortController(); cancelled.abort();
  const notRun = await runChecks(root, plan, { async run() { assert.fail('No children after cancellation'); } }, cancelled.signal, { task: 'task' });
  const unstarted = JSON.parse(readFileSync(join(root, '.local/coding-environment/tasks/task', notRun.results[0].inputEvidenceRef!), 'utf8'));
  assert.equal(unstarted.status, 'not-run'); assert(!unstarted.before); assert(!unstarted.after);
  for (const text of ['{"version":99}', ' '.repeat(2 * 1024 * 1024 + 1), evidence.replace('"node":', '"extra":0,"node":')]) {
    writeFileSync(evidencePath, text); assert.throws(() => saveTask(root, 'task', brief)); writeFileSync(evidencePath, evidence);
  }
  linkSync(evidencePath, join(root, 'record-link')); assert.throws(() => saveTask(root, 'task', brief)); rmSync(join(root, 'record-link'));
  assert.throws(() => saveTask(root, 'task', { ...brief, version: 99 } as unknown as TaskBrief));
  assert.throws(() => saveTask(root, 'task', { ...brief, version: undefined }));
  // Review regressions: exercise saved currency and orchestration, not just snapshot inequality.
  git(['checkout', 'test']); saveTask(root, 'task', brief);
  assert.equal(inspectTask(root, 'task').checkCurrency?.[0].currency, 'current');
  const checkpoint = readFileSync(join(root, '.local/coding-environment/tasks/task/handoff.json'));
  for (const narrow of [{ ...brief, checkInputs: {} }, { ...brief, checks: [{ ...brief.checks[0], files: [] }] }]) {
    assert.throws(() => saveTask(root, 'task', narrow as TaskBrief));
    assert.deepEqual(readFileSync(join(root, '.local/coding-environment/tasks/task/handoff.json')), checkpoint);
  }
  data.checkInputs!['verify:one'].files.push('docs/plans/unrelated.md'); registry();
  assert.equal(inspectTask(root, 'task').checkCurrency?.[0].currency, 'stale', 'Previously unrelated narrative becomes an explicit runtime input');
  data.checkInputs!['verify:one'].files.pop(); registry();
  check.contracts.push('docs/plans/unrelated.md'); registry();
  assert.equal(inspectTask(root, 'task').checkCurrency?.[0].currency, 'stale', 'New governing contract invalidates proof');
  check.contracts.pop(); registry();
  put('scripts/AGENTS.md', '# Staged rule'); git(['add', 'scripts/AGENTS.md']); put('scripts/AGENTS.md', '# Scripts');
  assert.equal(inspectTask(root, 'task').checkCurrency?.[0].currency, 'stale'); assert.equal(inspectTask(root, 'task').status, 'review-required');
  git(['reset', '--quiet', 'HEAD', '--', 'scripts/AGENTS.md']);
  const headBefore = git(['rev-parse', 'HEAD']); git(['add', 'docs/plans/unrelated.md']); git(['commit', '-m', 'head drift']);
  assert.equal(inspectTask(root, 'task').checkCurrency?.[0].currency, 'stale'); assert(inspectTask(root, 'task').reasons.includes('HEAD changed from baseline'));
  git(['reset', '--soft', headBefore]); git(['reset', '--quiet', 'HEAD', '--', 'docs/plans/unrelated.md']);
  const actualNode = process.version;
  try { Object.defineProperty(process, 'version', { value: 'v0.0.0', configurable: true }); assert.equal(inspectTask(root, 'task').checkCurrency?.[0].currency, 'stale'); }
  finally { Object.defineProperty(process, 'version', { value: actualNode, configurable: true }); }
  assert.equal(inspectTask(root, 'task').checkCurrency?.[0].currency, 'current');
  saveTask(root, 'task', { ...brief, runtime: { client: 'another-client', provider: 'another-provider', model: 'another-model' } });
  assert.equal(inspectTask(root, 'task').checkCurrency?.[0].currency, 'current', 'Client/provider/model observations do not affect hashes');
  calls = 0;
  const neverStart = { async run() { calls++; return { exitCode: 0, output: '' }; } };
  put('scripts/verify-one.ts', 'unreviewed effect change');
  assert.equal((await runChecks(root, plan, neverStart, undefined, { task: 'task' })).exitCode, 2); assert.equal(calls, 0);
  put('scripts/verify-one.ts', 'export {};');
  for (const forged of [{ ...check, effect: 'live-read' as const }, { ...check, steps: [{ tool: 'tsx' as const, args: ['forged.ts'] }] }]) {
    assert.equal((await runChecks(root, { ...plan, checks: [forged] }, neverStart, undefined, { task: 'task' })).exitCode, 2); assert.equal(calls, 0);
  }
  const second = { ...check, id: 'verify:two', packageScript: 'verify:two' };
  data.checks.push(second); put('package.json', JSON.stringify({ scripts: { 'verify:one': check.command, 'verify:two': check.command } })); registry();
  const other = await runChecks(root, selectChecks({ checks: data.checks, ids: [second.id] }), neverStart, undefined, { task: 'task' });
  assert.equal(other.exitCode, 0);
  assert.throws(() => saveTask(root, 'task', { ...brief, checks: [{ ...brief.checks[0], workspaceFingerprint: other.results[0].workspaceFingerprint!, inputEvidenceRef: other.results[0].inputEvidenceRef }] }));
  data.checks.pop(); put('package.json', JSON.stringify({ scripts: { 'verify:one': check.command } })); registry();
  saveTask(root, 'task', brief);
  put('.local/coding-environment/tasks/task/checks/interrupted.tmp', '{partial');
  assert.equal(inspectTask(root, 'task').checkCurrency?.[0].currency, 'current');
  assert.deepEqual(readFileSync(join(root, '.local/coding-environment/tasks/task/baseline.json')), baseline);
  console.log('Scoped input and versioned run evidence fixtures passed.');
} finally { rmSync(root, { recursive: true, force: true }); } }
main().catch(error => { console.error(error); process.exitCode = 1; });
