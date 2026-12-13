import { randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { relative, sep } from 'node:path';
import { captureWorkspace, normalizeScope, type TaskScope, type WorkspaceState } from './workspace';
import { safeFile } from './paths';
import { baseline, taskPath, readJson, object, string, strings, validateWorkspace, type Baseline } from './records';
import { inspectCheckCurrency, readEvidence, type CheckCurrency } from '../verification/evidence';
export interface TaskBrief {
  version?: 2;
  goal: string; phase: string; ownedPaths: string[]; contracts: string[];
  decisions: string[]; nextActions: string[]; unresolved: string[];
  authorization: { sourceReferences: string[]; allowed: string[]; excluded: string[] };
  checks: { id: string; command?: string; status: 'passed' | 'failed' | 'blocked' | 'not-run'; workspaceFingerprint: string; evidenceRef?: string; inputEvidenceRef?: string }[];
  runtime: { client: string; provider: string; model: string; variant?: string };
  completion: { implementation: string; deployment: string; runtimeAcceptance: string; visualAcceptance: string };
}
export interface TaskHandoff { version: 1 | 2; id: string; scope: TaskScope; baseline: WorkspaceState; current: WorkspaceState; brief: TaskBrief }
export interface HandoffChange { path: string; ownership: 'owned' | 'outside-owned'; kind: 'instruction' | 'contract' | 'source' | 'excluded'; sinceBaseline: boolean; sinceCheckpoint: boolean }
export interface HandoffInspection { version: 1 | 2; status: 'current' | 'review-required'; reasons: string[]; staleChecks: string[]; workspaceFingerprint: string; changes: HandoffChange[]; checkCurrency?: CheckCurrency[] }
function validateBrief(root: string, id: string, scope: TaskScope, value: unknown): asserts value is TaskBrief {
  object(value, ['goal', 'phase', 'ownedPaths', 'contracts', 'decisions', 'nextActions', 'unresolved', 'authorization', 'checks', 'runtime', 'completion'], ['version']);
  if (value.version !== undefined && value.version !== 2) throw new Error('Unsupported brief version');
  for (const field of ['goal', 'phase']) string(value[field]);
  for (const field of ['ownedPaths', 'contracts', 'decisions', 'nextActions', 'unresolved']) strings(value[field]);
  const currentScope = normalizeScope(root, { ownedPaths: value.ownedPaths as string[], contracts: value.contracts as string[] });
  if (JSON.stringify(currentScope) !== JSON.stringify(scope)) throw new Error('Scope expansion requires a new task ID');
  object(value.authorization, ['sourceReferences', 'allowed', 'excluded']);
  for (const field of Object.values(value.authorization)) strings(field);
  object(value.runtime, ['client', 'provider', 'model'], ['variant']); Object.values(value.runtime).forEach(string);
  object(value.completion, ['implementation', 'deployment', 'runtimeAcceptance', 'visualAcceptance']); Object.values(value.completion).forEach(string);
  if (!Array.isArray(value.checks) || value.checks.length > 1000) throw new Error('Invalid checks');
  const ids = new Set();
  for (const check of value.checks) {
    object(check, ['id', 'status', 'workspaceFingerprint'], ['command', 'evidenceRef', ...(value.version === 2 ? ['inputEvidenceRef'] : [])]); string(check.id);
    if (ids.has(check.id)) throw new Error('Duplicate check'); ids.add(check.id);
    if (!['passed', 'failed', 'blocked', 'not-run'].includes(check.status as string) || typeof check.workspaceFingerprint !== 'string' || !/^[a-f0-9]{64}$/.test(check.workspaceFingerprint)) throw new Error('Invalid verification record');
    if (check.command !== undefined) string(check.command);
    if (check.evidenceRef !== undefined) { string(check.evidenceRef); const evidence = taskPath(root, id, check.evidenceRef); if (!existsSync(evidence) || !lstatSync(evidence).isFile()) throw new Error('Missing evidence'); }
    if (check.inputEvidenceRef !== undefined) { string(check.inputEvidenceRef); readEvidence(root, id, check as unknown as TaskBrief['checks'][number]); }
  }
  // A conservative known-shape filter supplements mandatory manual prose sanitization.
  if (/(?:PRIVATE_SENTINEL|SECRET_SENTINEL|-----BEGIN [A-Z ]*PRIVATE KEY|\bBearer\s+[A-Za-z0-9._-]+|\b(?:sk|ghp|github_pat)[-_][A-Za-z0-9_-]{8,}|(?:api[_-]?key|password|access[_-]?token|client[_-]?secret)\s*["']?\s*[:=]|https?:\/\/[^\s/]+:[^\s/]+@)/i.test(JSON.stringify(value))) throw new Error('Credential-shaped brief content rejected');
}
export function startTask(root: string, id: string, input: TaskScope): void {
  const scope = normalizeScope(root, input), state = captureWorkspace(root, scope), directory = taskPath(root, id);
  for (const path of ['AGENTS.md', 'docs/project-workflow.md', 'docs/operations/project-workflow-procedures.md', ...scope.contracts]) {
    const file = safeFile(root, path);
    if (!existsSync(file) || !lstatSync(file).isFile() || !state.files.find(f => f.path === path)?.contentHash) throw new Error('Required baseline guidance/contract is missing or unreadable');
  }
  if (Object.values(state.instructionHashes).some(hash => hash === 'missing-or-excluded')) throw new Error('Required baseline instruction is missing or unreadable');
  const parent = safeFile(root, '.local/coding-environment/tasks');
  mkdirSync(parent, { recursive: true }); mkdirSync(directory);
  const data: Baseline = { version: 1, id, scope, baseline: state };
  writeFileSync(taskPath(root, id, 'baseline.json'), `${JSON.stringify(data, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
}
export function readBriefFile(root: string, id: string, input: string): unknown {
  const directory = taskPath(root, id), file = safeFile(root, input), rel = relative(directory, file);
  if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || /^[A-Za-z]:/.test(rel)) throw new Error('Brief must be inside the task directory');
  return readJson(file);
}
export function saveTask(root: string, id: string, brief: TaskBrief): TaskHandoff {
  const base = baseline(root, id); validateBrief(root, id, base.scope, brief);
  const data: TaskHandoff = { ...base, version: brief.version === 2 ? 2 : 1, current: captureWorkspace(root, base.scope), brief };
  const target = taskPath(root, id, 'handoff.json'), temporary = taskPath(root, id, `checkpoint-${randomUUID()}.tmp`);
  if (existsSync(target) && (!lstatSync(target).isFile() || lstatSync(target).nlink !== 1)) throw new Error('Invalid handoff destination');
  try { writeFileSync(temporary, `${JSON.stringify(data, null, 2)}\n`, { flag: 'wx', mode: 0o600 }); taskPath(root, id, 'handoff.json'); renameSync(temporary, target); }
  finally { if (existsSync(temporary)) rmSync(temporary); }
  return data;
}
export function inspectTask(root: string, id: string): HandoffInspection {
  const base = baseline(root, id), current = captureWorkspace(root, base.scope), reasons: string[] = [];
  const path = taskPath(root, id, 'handoff.json'); let saved: TaskHandoff | undefined;
  if (existsSync(path)) {
    const data = readJson(path); object(data, ['version', 'id', 'scope', 'baseline', 'current', 'brief']);
    if (![1,2].includes(data.version as number) || data.id !== id || JSON.stringify(data.scope) !== JSON.stringify(base.scope) || JSON.stringify(data.baseline) !== JSON.stringify(base.baseline)) throw new Error('Invalid handoff identity/schema');
    validateWorkspace(data.current); validateBrief(root, id, base.scope, data.brief);
    if ((data.version === 2) !== (data.brief.version === 2)) throw new Error('Handoff and brief versions differ');
    saved = data as unknown as TaskHandoff;
  }
  if (current.head !== base.baseline.head) reasons.push('HEAD changed from baseline');
  if (current.branch !== base.baseline.branch) reasons.push('Branch changed from baseline');
  if (JSON.stringify(current.instructionHashes) !== JSON.stringify(base.baseline.instructionHashes)) reasons.push('Instruction sources changed from baseline');
  if (current.fingerprint !== base.baseline.fingerprint) reasons.push('Workspace sources/index/untracked state changed from baseline');
  if (saved && current.fingerprint !== saved.current.fingerprint) reasons.push('Workspace changed after checkpoint');
  if (current.excludedPaths.length) reasons.push('Excluded private or linked paths require manual review');
  const checkCurrency = saved?.version === 2 ? saved.brief.checks.map(c => inspectCheckCurrency(root, id, c, current.fingerprint, current.excludedPaths.length > 0)) : undefined;
  const staleChecks = checkCurrency ? checkCurrency.filter(c => c.currency !== 'current').map(c => c.id) : saved?.brief.checks.filter(c => c.workspaceFingerprint !== current.fingerprint || current.excludedPaths.length > 0).map(c => c.id) ?? [];
  const before = new Map(base.baseline.files.map(file => [file.path, file])), checkpoint = new Map((saved?.current.files ?? base.baseline.files).map(file => [file.path, file])), now = new Map(current.files.map(file => [file.path, file]));
  const changes: HandoffChange[] = [];
  for (const path of [...new Set([...before.keys(), ...checkpoint.keys(), ...now.keys()])].sort()) {
    const sinceBaseline = JSON.stringify(before.get(path)) !== JSON.stringify(now.get(path)), sinceCheckpoint = !!saved && JSON.stringify(checkpoint.get(path)) !== JSON.stringify(now.get(path));
    if (!sinceBaseline && !sinceCheckpoint) continue;
    const matches = (paths: string[]) => paths.some(p => path === p || path.startsWith(`${p}/`));
    const kind = now.get(path)?.excluded || before.get(path)?.excluded ? 'excluded' : path in current.instructionHashes || path in base.baseline.instructionHashes ? 'instruction' : matches(base.scope.contracts) ? 'contract' : 'source';
    changes.push({ path, ownership: matches(base.scope.ownedPaths) ? 'owned' : 'outside-owned', kind, sinceBaseline, sinceCheckpoint });
  }
  return { version: saved?.version ?? 1, status: reasons.length || staleChecks.length ? 'review-required' : 'current', reasons, staleChecks, workspaceFingerprint: current.fingerprint, changes, ...(checkCurrency ? {checkCurrency} : {}) };
}
