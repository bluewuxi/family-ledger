import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync, symlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateProjectConfiguration, assertRepositoryConfiguration } from './coding-environment/config';
import { inspectReadiness, type DoctorDependencies, type DoctorReport, type CodingClient } from './coding-environment/doctor';
import { parseArguments } from './coding-environment/arguments';
import { executeCli } from './coding-environment/cli';
import { probeVersion, discoverNativeTool, probeEnvironment } from './coding-environment/tools';
import { captureWorkspace } from './coding-environment/workspace';
import { startTask, saveTask, inspectTask, readBriefFile, type TaskBrief } from './coding-environment/handoff';
import { selectChecks } from './verification/selection';
import { loadRegistry, validateRegistry } from './verification/registry';

const root = mkdtempSync(join(tmpdir(), 'ledger coding fixtures '));
function put(path: string, value: string) {
  mkdirSync(join(root, path, '..'), { recursive: true });
  writeFileSync(join(root, path), value);
}
async function main() { try {
  assertRepositoryConfiguration(process.cwd());
  assert(validateProjectConfiguration(root).length > 0, 'Missing configuration and guidance must be blocked');
  const procedures = 'docs/operations/project-workflow-procedures.md';
  const policy = JSON.parse(readFileSync('scripts/verification/docs-policy.json', 'utf8'));
  assert(policy.maintained.includes(procedures));
  assert(!policy.maintained.some((path: string) => path.startsWith('.opencode/commands/')));
  for (const path of ['.opencode/opencode.jsonc', '.agents/skills/ledger-workflow/SKILL.md', procedures]) {
    put(path, readFileSync(join(process.cwd(), path), 'utf8'));
  }
  assert.deepEqual(validateProjectConfiguration(root), [], 'Adapters are optional');
  for (const name of ['start', 'verify', 'handoff']) {
    const adapter = `.opencode/commands/ledger-${name}.md`;
    put(adapter, `Follow ${procedures}#${name}.`);
    assert.deepEqual(validateProjectConfiguration(root), []);
    put(adapter, `Follow ${procedures}#${name}. $(unsafe)`);
    assert(validateProjectConfiguration(root).length > 0);
    put(adapter, 'Follow an obsolete procedure.');
    assert(validateProjectConfiguration(root).length > 0);
    rmSync(join(root, adapter));
  }
  for (const path of ['opencode.json', 'opencode.jsonc', '.opencode/skills/ledger-workflow/SKILL.md']) {
    put(path, '{}'); assert(validateProjectConfiguration(root).length > 0, path); rmSync(join(root, path));
  }
  rmSync(join(root, '.opencode/skills'), { recursive: true });
  const path = '.opencode/opencode.jsonc', original = readFileSync(join(root, path), 'utf8');
  for (const mutate of [
    (s: string) => JSON.stringify({ ...JSON.parse(s), plugins: ['superpowers@git+https://github.com/obra/superpowers.git#22f0b463e7a5e579904dd6211a520321035526f7'] }),
    (s: string) => JSON.stringify({ ...JSON.parse(s), plugins: ['unexpected-plugin'] }),
    (s: string) => JSON.stringify({ ...JSON.parse(s), plugins: {} }),
    (s: string) => JSON.stringify({ ...JSON.parse(s), plugins: null }),
    (s: string) => JSON.stringify({ ...JSON.parse(s), plugins: undefined }),
    (s: string) => JSON.stringify({ ...JSON.parse(s), instructions: [] }),
    (s: string) => JSON.stringify({ ...JSON.parse(s), instructions: ['docs/project-workflow.md'] }),
    (s: string) => JSON.stringify({ ...JSON.parse(s), instructions: ['AGENTS.md', 'docs/project-workflow.md'] }),
    (s: string) => JSON.stringify({ ...JSON.parse(s), instructions: ['AGENTS.md', 'unreviewed.md'] }),
    (s: string) => JSON.stringify({ ...JSON.parse(s), permissions: JSON.parse(s).permissions.filter((rule: { resource: string }) => rule.resource !== 'docs/operations/project-workflow-procedures.md') }),
    (s: string) => JSON.stringify({ ...JSON.parse(s), permissions: JSON.parse(s).permissions.filter((rule: { resource: string }) => rule.resource !== 'docs/operations/market-data-jobs.md') }),
    (s: string) => JSON.stringify({ ...JSON.parse(s), permissions: JSON.parse(s).permissions.map((rule: { action: string; resource: string; effect: string }) => rule.resource === '**/AGENTS.md' ? { ...rule, resource: '*/AGENTS.md' } : rule) }),
    (s: string) => JSON.stringify({ ...JSON.parse(s), permissions: JSON.parse(s).permissions.map((rule: { action: string; resource: string; effect: string }) => rule.resource === '.agents/**' ? { ...rule, resource: '.agents/*' } : rule) }),
    (s: string) => JSON.stringify({ ...JSON.parse(s), permissions: JSON.parse(s).permissions.map((rule: { action: string; resource: string; effect: string }) => rule.resource === '**/.env*' ? { ...rule, resource: '*/.env*' } : rule) }),
    (s: string) => JSON.stringify({ ...JSON.parse(s), permissions: JSON.parse(s).permissions.map((rule: { action: string; resource: string; effect: string }) => rule.resource === '.local/**' ? { ...rule, resource: '.local/*' } : rule) }),
    (s: string) => JSON.stringify({ ...JSON.parse(s), permissions: [{ action: 'shell', resource: 'pnpm *', effect: 'allow' }, ...JSON.parse(s).permissions] }),
    (s: string) => JSON.stringify({ ...JSON.parse(s), apiKey: 'literal-credential' }),
  ]) {
    put(path, mutate(original)); assert(validateProjectConfiguration(root).length > 0); put(path, original);
  }
  const globToRegExp = (pattern: string) => {
    const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/|\*\*|\*/g, token => token === '**/' ? '(?:.*/)?' : token === '**' ? '.*' : '[^/]*');
    return new RegExp(`^${escaped}$`);
  };
  const liveRules = JSON.parse(original).permissions as { action: string; resource: string; effect: string }[];
  const resolveEffect = (action: string, target: string) => liveRules.filter(rule => rule.action === action && (rule.resource === '*' || globToRegExp(rule.resource).test(target))).at(-1)?.effect;
  for (const nestedPolicy of ['AGENTS.md', 'scripts/AGENTS.md', 'apps/api/AGENTS.md', 'packages/shared/AGENTS.md', 'infra/aws/AGENTS.md', '.agents/skills/ledger-workflow/SKILL.md', '.opencode/opencode.jsonc', '.opencode/commands/ledger-start.md', 'docs/operations/project-workflow-procedures.md', 'docs/operations/market-data-jobs.md']) {
    assert.equal(resolveEffect('edit', nestedPolicy), 'ask', `Nested policy edit must require approval: ${nestedPolicy}`);
  }
  for (const nestedSensitive of ['.env.local', 'apps/web/.env.local', '.local/coding-environment/tasks/example/handoff.json', 'config/secrets/nested/key.txt']) {
    assert.equal(resolveEffect('read', nestedSensitive), 'ask', `Nested sensitive read must require approval: ${nestedSensitive}`);
    assert.equal(resolveEffect('edit', nestedSensitive), 'ask', `Nested sensitive edit must require approval: ${nestedSensitive}`);
  }
  for (const extra of [{ model: 'personal/model' }, { providers: { personal: {} } }, { agent: { build: { model: 'personal/model' } } }]) {
    put(path, JSON.stringify({ ...JSON.parse(original), ...extra })); assert(validateProjectConfiguration(root).length > 0, 'Personal model choices do not belong in project policy'); put(path, original);
  }
  put('AGENTS.md', '# Fixture rules'); put('docs/project-workflow.md', '# Fixture workflow');
  rmSync(join(root, procedures));
  for (const client of ['generic', 'codex', 'opencode'] as const) {
    assert.equal((await inspectReadiness(root, { client }, { async discoverTool() { return { found: true, version: '2.2.3' }; } })).exitCode, 2, 'Missing workflow procedures block local readiness');
  }
  put(procedures, '# Fixture procedures');
  const versions: Record<string, string | undefined> = { opencode: '2.2.3' };
  const dependencies: DoctorDependencies = { async discoverTool(name) { return { found: !!versions[name], version: versions[name] }; } };
  rmSync(join(root, path));
  assert.equal((await inspectReadiness(root, { client: 'generic' }, dependencies)).exitCode, 0, 'Generic readiness needs only shared guidance');
  assert.equal((await inspectReadiness(root, { client: 'codex' }, dependencies)).exitCode, 0, 'Codex needs no provider or other client');
  put(path, original);
  assert.equal((await inspectReadiness(root, { client: 'opencode' }, dependencies)).exitCode, 0, 'Generic project files alone prepare OpenCode locally');
  for (const version of [undefined, '2.2.2', 'unexpected private output']) {
    versions.opencode = version;
    const report = await inspectReadiness(root, { client: 'opencode' }, dependencies);
    assert.equal(report.exitCode, 2); assert(!JSON.stringify(report).includes('unexpected private output'));
    assert.equal((await inspectReadiness(root, { client: 'generic' }, dependencies)).exitCode, 0);
    assert.equal((await inspectReadiness(root, { client: 'codex' }, dependencies)).exitCode, 0);
  }
  versions.opencode = '2.2.3';
  await assert.rejects(() => inspectReadiness(root, { client: 'other' as CodingClient }, dependencies));
  assert.equal(parseArguments(['doctor', '--json']).command, 'doctor');
  assert.deepEqual(parseArguments(['doctor', '--json']).options.client, ['generic']);
  assert.deepEqual(parseArguments(['doctor', '--client', 'generic', '--json']).options.client, ['generic']);
  assert.equal(parseArguments(['doctor', '--client', 'codex', '--json']).command, 'doctor');
  let discoverCalls = 0;
  const countedDeps: DoctorDependencies = { async discoverTool(name) { discoverCalls++; return dependencies.discoverTool(name); } };
  const defaultDoctor = await executeCli(['doctor', '--json'], root, countedDeps);
  const explicitGenericDoctor = await executeCli(['doctor', '--client', 'generic', '--json'], root, countedDeps);
  assert.equal(defaultDoctor.exitCode, 0);
  assert.equal((defaultDoctor.result as DoctorReport).client, 'generic');
  assert.deepEqual(defaultDoctor, explicitGenericDoctor, 'Omitting --client must match explicit --client generic');
  const codexDoctor = await executeCli(['doctor', '--client', 'codex', '--json'], root, countedDeps);
  assert.equal(codexDoctor.exitCode, 0);
  assert.equal((codexDoctor.result as DoctorReport).client, 'codex');
  assert.equal(discoverCalls, 0, 'Generic and Codex doctor runs must not probe external client tools');
  const opencodeDoctor = await executeCli(['doctor', '--client', 'opencode', '--json'], root, countedDeps);
  assert.equal(opencodeDoctor.exitCode, 0);
  assert.equal((opencodeDoctor.result as DoctorReport).client, 'opencode');
  assert.equal(discoverCalls, 1);
  await assert.rejects(() => executeCli(['doctor', '--client', 'other', '--json'], root, countedDeps));
  for (const args of [['doctor', '--client', 'other'], ['doctor', '--client', 'invalid-client', '--json'], ['doctor', '--client', 'opencode', '--provider', 'personal-provider'], ['doctor', '--client', 'codex', '--exec', 'bad'], ['doctor', '--client', 'codex', '--client', 'opencode'], ['task', 'save', '--id', 'x'], ['doctor', '--client'], ['task', 'start', '--id', 'x', '--path', '--json']]) assert.throws(() => parseArguments(args));
  assert.deepEqual(parseArguments(['task', 'start', '--id', 'x', '--path', 'path with spaces', '--path', 'scripts', '--contract', 'docs/spec.md']).options.path, ['path with spaces', 'scripts']);
  assert.deepEqual(await probeVersion('C:/fixture path/opencode.exe', async (file, args) => { assert.equal(file, 'C:/fixture path/opencode.exe'); assert.deepEqual(args, ['--version']); return 'opencode 2.2.3\n'; }), { found: true, version: '2.2.3' });
  assert.deepEqual(await probeVersion('native-opencode', async () => 'opencode v2.4.3\r\n'), { found: true, version: '2.4.3' }, 'Accept the native OpenCode V2 version prefix');
  for (const output of ['opencode v2.4.3 extra', 'opencode v2.4.3\nPRIVATE_SENTINEL', 'opencode v2.4.3-beta']) assert.deepEqual(await probeVersion('invalid-version', async () => output), { found: false });
  assert.deepEqual(await probeVersion('missing', async () => { throw new Error('PRIVATE_SENTINEL'); }), { found: false });
  assert.deepEqual(await probeVersion('unexpected', async () => 'secret output 2.2.3 PRIVATE_SENTINEL'), { found: false });
  put('opencode.cmd', 'PRIVATE_SENTINEL');
  assert.deepEqual(await discoverNativeTool('opencode', { PATH: root }), { found: false }); rmSync(join(root, 'opencode.cmd'));
  assert.deepEqual(probeEnvironment({ PATH: 'fixture', PRIVATE_API_KEY: 'PRIVATE_SENTINEL', NODE_OPTIONS: '--require evil', AWS_PROFILE: 'private' }), { PATH: 'fixture' });
  const git = (args: string[]) => execFileSync('git', ['-c', 'core.hooksPath=.fixture-no-hooks', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd: root, windowsHide: true, env: { ...probeEnvironment(process.env), GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null' }, stdio: 'pipe' }).toString();
  put('.gitignore', '.local/\n.env*\n'); put('scripts/AGENTS.md', '# Script guidance');
  put('scripts/work file.ts', 'baseline'); put('unrelated.ts', 'outside'); put('docs/contract.md', '# Contract');
  git(['init']); git(['config', 'user.email', 'fixture@example.invalid']); git(['config', 'user.name', 'Fixture']); git(['add', '.']); git(['commit', '-m', 'fixture']);
  put('scripts/work file.ts', 'staged'); git(['add', 'scripts/work file.ts']); put('scripts/work file.ts', 'worktree'); put('scripts/new.ts', 'new');
  const scope = { ownedPaths: ['scripts'], contracts: ['docs/contract.md'] };
  const initial = captureWorkspace(root, scope);
  assert.match(initial.head, /^[a-f0-9]{40,64}$/); assert(initial.files.some(f => f.path === 'scripts/new.ts' && f.contentHash));
  assert(initial.instructionHashes['scripts/AGENTS.md']);
  assert(initial.instructionHashes[procedures], 'Procedures outside the explicit task scope retain instruction fingerprints');
  const indexBefore = readFileSync(join(root, '.git/index'));
  startTask(root, 'fixture', scope); assert.throws(() => startTask(root, 'fixture', scope));
  const brief: TaskBrief = { goal: 'Synthetic tooling fixture', phase: 'implementation', ...scope, decisions: ['Preserve existing work'], nextActions: ['Review'], unresolved: [], authorization: { sourceReferences: ['Original user request'], allowed: ['Local edits'], excluded: ['Commit', 'Live calls'] }, checks: [{ id: 'local-check', status: 'passed', workspaceFingerprint: initial.fingerprint }], runtime: { client: 'unknown', provider: 'unknown', model: 'unknown' }, completion: { implementation: 'pending', deployment: 'not requested', runtimeAcceptance: 'postponed', visualAcceptance: 'not applicable' } };
  saveTask(root, 'fixture', brief); assert.equal(inspectTask(root, 'fixture').status, 'current');
  assert.deepEqual(readFileSync(join(root, '.git/index')), indexBefore, 'Capture/save do not change the index');
  const checkpoint = readFileSync(join(root, '.local/coding-environment/tasks/fixture/handoff.json'));
  put('.local/coding-environment/tasks/fixture/checkpoint-interrupted.tmp', '{partial');
  assert.equal(inspectTask(root, 'fixture').status, 'current', 'An interrupted temporary write cannot replace the valid checkpoint');
  assert.deepEqual(readFileSync(join(root, '.local/coding-environment/tasks/fixture/handoff.json')), checkpoint);
  const baseline = readFileSync(join(root, '.local/coding-environment/tasks/fixture/baseline.json'));
  put('scripts/work file.ts', 'different index'); git(['add', 'scripts/work file.ts']); put('scripts/work file.ts', 'worktree');
  assert.notEqual(captureWorkspace(root, scope).fingerprint, initial.fingerprint, 'Index drift with unchanged porcelain/worktree is detected');
  assert.deepEqual(inspectTask(root, 'fixture').staleChecks, ['local-check']);
  git(['reset', '--quiet', 'HEAD', '--', 'scripts/work file.ts']); put('scripts/work file.ts', 'staged'); git(['add', 'scripts/work file.ts']); put('scripts/work file.ts', 'worktree');
  assert.equal(captureWorkspace(root, scope).fingerprint, initial.fingerprint);
  for (const [path, value] of [['unrelated.ts', 'outside changed'], ['scripts/AGENTS.md', '# New rule'], ['docs/contract.md', '# New contract'], ['scripts/new.ts', 'new changed'], ['AGENTS.md', '# Root changed'], [procedures, '# Changed procedures']]) {
    const old = readFileSync(join(root, path), 'utf8'); put(path, value); assert.equal(inspectTask(root, 'fixture').status, 'review-required', path); put(path, old);
  }
  put(procedures, '# Changed procedures');
  const procedureDrift = inspectTask(root, 'fixture');
  assert(procedureDrift.reasons.includes('Instruction sources changed from baseline'));
  assert(procedureDrift.changes.some(change => change.path === procedures && change.kind === 'instruction'));
  assert.deepEqual(procedureDrift.staleChecks, ['local-check']);
  put(procedures, '# Fixture procedures');
  startTask(root, 'pre-save', scope); put('docs/contract.md', '# Before first save'); saveTask(root, 'pre-save', brief); assert.equal(inspectTask(root, 'pre-save').status, 'review-required'); put('docs/contract.md', '# Contract');
  assert.throws(() => saveTask(root, 'fixture', { ...brief, ownedPaths: ['other'] }));
  for (const path of ['../escape', 'scripts/../escape', 'C:\\escape', '\\\\server\\share', '/absolute']) assert.throws(() => startTask(root, 'invalid-path', { ...scope, ownedPaths: [path] }));
  for (const id of ['../escape', '.', 'CON', 'a/b', 'x.']) assert.throws(() => startTask(root, id, scope));
  startTask(root, 'windows-path', { ...scope, ownedPaths: ['scripts\\work file.ts'] });
  const outside = mkdtempSync(join(tmpdir(), 'ledger outside '));
  try { symlinkSync(outside, join(root, 'linked'), process.platform === 'win32' ? 'junction' : 'dir'); assert.throws(() => startTask(root, 'link', { ...scope, ownedPaths: ['linked/file'] })); }
  finally { if (existsSync(join(root, 'linked'))) rmSync(join(root, 'linked')); rmSync(outside, { recursive: true, force: true }); }
  put('credentials.json', 'PRIVATE_SENTINEL');
  const privateState = captureWorkspace(root, scope); assert(!JSON.stringify(privateState).includes('PRIVATE_SENTINEL')); assert.equal(inspectTask(root, 'fixture').status, 'review-required'); rmSync(join(root, 'credentials.json'));
  assert.throws(() => saveTask(root, 'fixture', { ...brief, decisions: ['api_key=PRIVATE_SENTINEL'] }));
  assert.throws(() => saveTask(root, 'fixture', { ...brief, checks: [{ ...brief.checks[0], evidenceRef: '../escape' }] }));
  const beforeRejected = readFileSync(join(root, '.local/coding-environment/tasks/fixture/handoff.json'));
  for (const malformed of [{}, { ...brief, extra: true }, { ...brief, runtime: { token: 'PRIVATE_SENTINEL' } }, { ...brief, checks: [{ id: 'bad', status: 'passed', workspaceFingerprint: 'wrong' }] }]) assert.throws(() => saveTask(root, 'fixture', malformed as TaskBrief));
  assert.deepEqual(readFileSync(join(root, '.local/coding-environment/tasks/fixture/handoff.json')), beforeRejected);
  put('.local/coding-environment/tasks/fixture/brief.json', JSON.stringify(brief));
  assert.deepEqual(readBriefFile(root, 'fixture', '.local/coding-environment/tasks/fixture/brief.json'), brief);
  assert.throws(() => readBriefFile(root, 'fixture', 'docs/contract.md'));
  assert.throws(() => readBriefFile(root, 'fixture', '.local/coding-environment/tasks/fixture/../other.json'));
  const evidenceOutside = mkdtempSync(join(tmpdir(), 'ledger evidence outside '));
  try {
    symlinkSync(evidenceOutside, join(root, '.local/coding-environment/tasks/fixture/linked'), process.platform === 'win32' ? 'junction' : 'dir');
    assert.throws(() => saveTask(root, 'fixture', { ...brief, checks: [{ ...brief.checks[0], evidenceRef: 'linked/evidence.json' }] }));
  } finally { rmSync(join(root, '.local/coding-environment/tasks/fixture/linked')); rmSync(evidenceOutside, { recursive: true, force: true }); }
  assert.deepEqual(readFileSync(join(root, '.local/coding-environment/tasks/fixture/baseline.json')), baseline);
  git(['mv', 'unrelated.ts', 'renamed.ts']); assert.equal(inspectTask(root, 'fixture').status, 'review-required');
  git(['checkout', '-b', 'fixture-branch']); assert.equal(inspectTask(root, 'fixture').status, 'review-required');
  const record = '.local/coding-environment/tasks/fixture/baseline.json', saved = readFileSync(join(root, record), 'utf8');
  put(record, JSON.stringify({ version: 99 })); assert.throws(() => inspectTask(root, 'fixture')); put(record, saved);
  // Skill entries use metadata/reference checks; executable/configuration changes retain baseline checks.
  const registry = loadRegistry(process.cwd());
  for (const name of ['ledger-workflow', 'brainstorming', 'writing-plans', 'systematic-debugging', 'writing-specs', 'grill-me', 'verification-before-completion', 'requesting-code-review', 'sync-specs']) {
    const path = `.agents/skills/${name}/SKILL.md`;
    for (const input of [path, path.replaceAll('/', '\\')]) {
      const plan = selectChecks({ checks: registry.checks, paths: [input] });
      assert.deepEqual(plan.checks.map(c => c.id), ['verify:docs'], input);
      assert.deepEqual(plan.baselineCommands, [], input);
      assert.deepEqual(plan.unmappedPaths, [], input);
    }
  }
  for (const path of ['.opencode/commands/ledger-start.md', '.opencode/opencode.jsonc', 'scripts/coding-environment/workspace.ts', 'scripts/verify-coding-environment.ts']) {
    const plan = selectChecks({ checks: registry.checks, paths: [path] });
    assert(plan.checks.some(c => c.id === 'verify:coding-environment'), path);
    assert(plan.checks.some(c => c.id === 'verify:docs'), path);
    assert(plan.baselineCommands.includes('corepack pnpm build'), path);
  }
  assert(selectChecks({ checks: registry.checks, paths: ['.agents/skills/brainstorming/SKILL.md', 'scripts/coding-environment/config.ts'] }).baselineCommands.includes('corepack pnpm build'), 'Mixed code and skill changes retain baseline checks');
  assert(selectChecks({ checks: registry.checks, paths: ['.agents/skills/example/scripts/run.ts'] }).baselineCommands.includes('corepack pnpm build'), 'Executable skill resources must not use the prose-only route');
  assert.equal(validateRegistry(process.cwd()).length, 0);
  const stale = structuredClone(registry); stale.auditFiles['scripts/coding-environment/workspace.ts'] = 'outdated';
  assert(validateRegistry(process.cwd(), stale).some(d => d.rule === 'audit'));
  const regressions: string[] = [];
  const regression = async (name: string, check: () => void | Promise<void>) => { try { await check(); } catch { regressions.push(name); } };
  await regression('Auth source/contracts remain fingerprintable', () => {
    put('docs/auth.md', '# Auth contract'); put('apps/api/src/auth/module.ts', 'export const fixture = true;');
    const authScope = { ownedPaths: ['apps/api/src/auth'], contracts: ['docs/auth.md'] };
    startTask(root, 'auth-sources', authScope); assert.equal(inspectTask(root, 'auth-sources').status, 'current');
    const state = captureWorkspace(root, authScope); assert(state.files.some(f => f.path === 'apps/api/src/auth/module.ts' && f.contentHash)); assert.deepEqual(state.excludedPaths, []);
  });
  await regression('Inspection identifies contract and outside-owned changes', () => {
    startTask(root, 'details', scope); const state = captureWorkspace(root, scope); saveTask(root, 'details', { ...brief, checks: [{ ...brief.checks[0], workspaceFingerprint: state.fingerprint }] });
    put('docs/contract.md', '# Detailed contract change'); put('renamed.ts', 'outside changed after checkpoint');
    const report = inspectTask(root, 'details');
    assert(report.changes.some(c => c.path === 'docs/contract.md' && c.kind === 'contract' && c.sinceBaseline && c.sinceCheckpoint));
    assert(report.changes.some(c => c.path === 'renamed.ts' && c.ownership === 'outside-owned'));
    assert.match(report.workspaceFingerprint, /^[a-f0-9]{64}$/);
  });
  await regression('Real repository shape and competing root config selection', () => {
    put('opencode.json', '{}'); assert.throws(() => assertRepositoryConfiguration(root)); rmSync(join(root, 'opencode.json'));
    for (const path of ['.agents/skills/ledger-workflow/SKILL.md', procedures]) {
      const body = readFileSync(join(root, path), 'utf8'); rmSync(join(root, path));
      try { assert.throws(() => assertRepositoryConfiguration(root)); } finally { put(path, body); }
    }
    for (const path of ['opencode.json', 'opencode.jsonc']) assert(selectChecks({ checks: registry.checks, paths: [path] }).checks.some(c => c.id === 'verify:coding-environment'));
  });
  if (existsSync(join(root, 'opencode.json'))) rmSync(join(root, 'opencode.json'));
  await regression('Missing required inputs fail before creating task state', () => {
    assert.throws(() => startTask(root, 'missing-contract', { ...scope, contracts: ['docs/typo.md'] })); assert(!existsSync(join(root, '.local/coding-environment/tasks/missing-contract')));
    for (const path of ['AGENTS.md', 'docs/project-workflow.md', procedures]) {
      const saved = readFileSync(join(root, path), 'utf8'); rmSync(join(root, path));
      try { assert.throws(() => startTask(root, 'missing-guidance', scope)); } finally { put(path, saved); }
    }
    startTask(root, 'future-owned', { ...scope, ownedPaths: ['future/new.ts'] });
    startTask(root, 'deleted-contract', scope); const oldContract = readFileSync(join(root, 'docs/contract.md'), 'utf8'); rmSync(join(root, 'docs/contract.md'));
    try { assert(inspectTask(root, 'deleted-contract').changes.some(c => c.path === 'docs/contract.md' && c.kind === 'contract')); } finally { put('docs/contract.md', oldContract); }
  });
  await regression('Branch and HEAD drift have explicit reasons', () => {
    startTask(root, 'branch-drift', scope); git(['checkout', '-b', 'isolated-branch-change']);
    assert(inspectTask(root, 'branch-drift').reasons.includes('Branch changed from baseline'));
    git(['add', 'renamed.ts']); git(['commit', '-m', 'synthetic head drift']);
    assert(inspectTask(root, 'branch-drift').reasons.includes('HEAD changed from baseline'));
  });
  assert.deepEqual(regressions, [], `Final-review regressions: ${regressions.join('; ')}`);
  console.log('Coding environment configuration/readiness/handoff fixtures passed, including 5 handoff/config regression groups.');
} finally { rmSync(root, { recursive: true, force: true }); } }
main().catch(error => { console.error(error); process.exitCode = 1; });
