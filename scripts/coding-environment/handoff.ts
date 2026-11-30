import { randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { relative, sep } from 'node:path';
import { captureWorkspace, digest, normalizeScope, type TaskScope, type WorkspaceState } from './workspace';
import { normalizePath, safeFile } from './paths';
export interface TaskBrief {
  goal: string; phase: string; ownedPaths: string[]; contracts: string[];
  decisions: string[]; nextActions: string[]; unresolved: string[];
  authorization: { sourceReferences: string[]; allowed: string[]; excluded: string[] };
  checks: { id: string; command?: string; status: 'passed' | 'failed' | 'blocked' | 'not-run'; workspaceFingerprint: string; evidenceRef?: string }[];
  runtime: { client: string; provider: string; model: string; variant?: string };
  completion: { implementation: string; deployment: string; runtimeAcceptance: string; visualAcceptance: string };
}
export interface TaskHandoff { version: 1; id: string; scope: TaskScope; baseline: WorkspaceState; current: WorkspaceState; brief: TaskBrief }
export interface HandoffChange { path: string; ownership: 'owned' | 'outside-owned'; kind: 'instruction' | 'contract' | 'source' | 'excluded'; sinceBaseline: boolean; sinceCheckpoint: boolean }
export interface HandoffInspection { version: 1; status: 'current' | 'review-required'; reasons: string[]; staleChecks: string[]; workspaceFingerprint: string; changes: HandoffChange[] }
interface Baseline { version: 1; id: string; scope: TaskScope; baseline: WorkspaceState }
function object(value: unknown, keys: string[], optional: string[] = []): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || keys.some(k => !(k in value)) || Object.keys(value).some(k => ![...keys, ...optional].includes(k))) throw new Error('Invalid record fields');
}
function string(value: unknown): asserts value is string { if (typeof value !== 'string' || !value.trim() || value.length > 16000 || /\0/.test(value)) throw new Error('Invalid text field'); }
function strings(value: unknown): asserts value is string[] { if (!Array.isArray(value) || value.length > 1000) throw new Error('Invalid list'); value.forEach(string); }
function taskPath(root: string, id: string, file?: string): string {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(id) || /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i.test(id)) throw new Error('Invalid task ID');
  return safeFile(root, `.local/coding-environment/tasks/${id}${file ? `/${normalizePath(file)}` : ''}`);
}
function readJson(path: string): unknown {
  if (!lstatSync(path).isFile() || lstatSync(path).nlink !== 1 || lstatSync(path).size > 2 * 1024 * 1024) throw new Error('Invalid local record');
  return JSON.parse(readFileSync(path, 'utf8'));
}
function validateWorkspace(value: unknown): asserts value is WorkspaceState {
  object(value, ['head', 'branch', 'fingerprint', 'files', 'instructionHashes', 'excludedPaths']);
  for (const key of ['head', 'branch', 'fingerprint']) string(value[key]);
  if (!Array.isArray(value.files) || !value.instructionHashes || typeof value.instructionHashes !== 'object' || Array.isArray(value.instructionHashes)) throw new Error('Invalid workspace');
  strings(value.excludedPaths);
  for (const file of value.files) {
    object(file, ['path', 'indexStatus', 'worktreeStatus'], ['indexHash', 'contentHash', 'excluded']);
    string(file.path); normalizePath(file.path);
    for (const key of ['indexStatus', 'worktreeStatus']) if (typeof file[key] !== 'string' || !/^[ MADRCU?!T]$/.test(file[key] as string)) throw new Error('Invalid Git status');
    for (const key of ['indexHash', 'contentHash']) if (file[key] !== undefined && (typeof file[key] !== 'string' || !/^[a-f0-9]{64}$/.test(file[key] as string))) throw new Error('Invalid hash');
    if (file.excluded !== undefined && file.excluded !== true) throw new Error('Invalid exclusion');
  }
  for (const [path, hash] of Object.entries(value.instructionHashes)) if (normalizePath(path) !== path || typeof hash !== 'string' || !/^(?:[a-f0-9]{64}|missing-or-excluded)$/.test(hash)) throw new Error('Invalid instruction hash');
  const state = { head: value.head, branch: value.branch, files: value.files, instructionHashes: value.instructionHashes, excludedPaths: value.excludedPaths };
  if (digest(JSON.stringify(state)) !== value.fingerprint) throw new Error('Workspace fingerprint mismatch');
}
function baseline(root: string, id: string): Baseline {
  const data = readJson(taskPath(root, id, 'baseline.json'));
  object(data, ['version', 'id', 'scope', 'baseline']);
  if (data.version !== 1 || data.id !== id) throw new Error('Unsupported baseline schema/identity');
  const scope = normalizeScope(root, data.scope as TaskScope);
  if (JSON.stringify(scope) !== JSON.stringify(data.scope)) throw new Error('Noncanonical baseline scope');
  validateWorkspace(data.baseline);
  return data as unknown as Baseline;
}
function validateBrief(root: string, id: string, scope: TaskScope, value: unknown): asserts value is TaskBrief {
  object(value, ['goal', 'phase', 'ownedPaths', 'contracts', 'decisions', 'nextActions', 'unresolved', 'authorization', 'checks', 'runtime', 'completion']);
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
    object(check, ['id', 'status', 'workspaceFingerprint'], ['command', 'evidenceRef']); string(check.id);
    if (ids.has(check.id)) throw new Error('Duplicate check'); ids.add(check.id);
    if (!['passed', 'failed', 'blocked', 'not-run'].includes(check.status as string) || typeof check.workspaceFingerprint !== 'string' || !/^[a-f0-9]{64}$/.test(check.workspaceFingerprint)) throw new Error('Invalid verification record');
    if (check.command !== undefined) string(check.command);
    if (check.evidenceRef !== undefined) { string(check.evidenceRef); const evidence = taskPath(root, id, check.evidenceRef); if (!existsSync(evidence) || !lstatSync(evidence).isFile()) throw new Error('Missing evidence'); }
  }
  // A conservative known-shape filter supplements mandatory manual prose sanitization.
  if (/(?:PRIVATE_SENTINEL|SECRET_SENTINEL|-----BEGIN [A-Z ]*PRIVATE KEY|\bBearer\s+[A-Za-z0-9._-]+|\b(?:sk|ghp|github_pat)[-_][A-Za-z0-9_-]{8,}|(?:api[_-]?key|password|access[_-]?token|client[_-]?secret)\s*["']?\s*[:=]|https?:\/\/[^\s/]+:[^\s/]+@)/i.test(JSON.stringify(value))) throw new Error('Credential-shaped brief content rejected');
}
export function startTask(root: string, id: string, input: TaskScope): void {
  const scope = normalizeScope(root, input), state = captureWorkspace(root, scope), directory = taskPath(root, id);
  for (const path of ['AGENTS.md', 'docs/project-workflow.md', ...scope.contracts]) {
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
  const data: TaskHandoff = { ...base, current: captureWorkspace(root, base.scope), brief };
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
    if (data.version !== 1 || data.id !== id || JSON.stringify(data.scope) !== JSON.stringify(base.scope) || JSON.stringify(data.baseline) !== JSON.stringify(base.baseline)) throw new Error('Invalid handoff identity/schema');
    validateWorkspace(data.current); validateBrief(root, id, base.scope, data.brief); saved = data as unknown as TaskHandoff;
  }
  if (current.head !== base.baseline.head) reasons.push('HEAD changed from baseline');
  if (current.branch !== base.baseline.branch) reasons.push('Branch changed from baseline');
  if (JSON.stringify(current.instructionHashes) !== JSON.stringify(base.baseline.instructionHashes)) reasons.push('Instruction sources changed from baseline');
  if (current.fingerprint !== base.baseline.fingerprint) reasons.push('Workspace sources/index/untracked state changed from baseline');
  if (saved && current.fingerprint !== saved.current.fingerprint) reasons.push('Workspace changed after checkpoint');
  if (current.excludedPaths.length) reasons.push('Excluded private or linked paths require manual review');
  const staleChecks = saved?.brief.checks.filter(c => c.workspaceFingerprint !== current.fingerprint || current.excludedPaths.length > 0).map(c => c.id) ?? [];
  const before = new Map(base.baseline.files.map(file => [file.path, file])), checkpoint = new Map((saved?.current.files ?? base.baseline.files).map(file => [file.path, file])), now = new Map(current.files.map(file => [file.path, file]));
  const changes: HandoffChange[] = [];
  for (const path of [...new Set([...before.keys(), ...checkpoint.keys(), ...now.keys()])].sort()) {
    const sinceBaseline = JSON.stringify(before.get(path)) !== JSON.stringify(now.get(path)), sinceCheckpoint = !!saved && JSON.stringify(checkpoint.get(path)) !== JSON.stringify(now.get(path));
    if (!sinceBaseline && !sinceCheckpoint) continue;
    const matches = (paths: string[]) => paths.some(p => path === p || path.startsWith(`${p}/`));
    const kind = now.get(path)?.excluded || before.get(path)?.excluded ? 'excluded' : path in current.instructionHashes || path in base.baseline.instructionHashes ? 'instruction' : matches(base.scope.contracts) ? 'contract' : 'source';
    changes.push({ path, ownership: matches(base.scope.ownedPaths) ? 'owned' : 'outside-owned', kind, sinceBaseline, sinceCheckpoint });
  }
  return { version: 1, status: reasons.length || staleChecks.length ? 'review-required' : 'current', reasons, staleChecks, workspaceFingerprint: current.fingerprint, changes };
}
