import { lstatSync, readFileSync } from 'node:fs';
import { normalizePath, safeFile } from './paths';
import { digest, normalizeScope, type TaskScope, type WorkspaceState } from './workspace';

export interface Baseline { version: 1; id: string; scope: TaskScope; baseline: WorkspaceState }
export function object(value: unknown, keys: string[], optional: string[] = []): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || keys.some(k => !(k in value)) || Object.keys(value).some(k => ![...keys, ...optional].includes(k))) throw new Error('Invalid record fields');
}
export function string(value: unknown): asserts value is string { if (typeof value !== 'string' || !value.trim() || value.length > 16000 || /\0/.test(value)) throw new Error('Invalid text field'); }
export function strings(value: unknown): asserts value is string[] { if (!Array.isArray(value) || value.length > 1000) throw new Error('Invalid list'); value.forEach(string); }
export function taskPath(root: string, id: string, file?: string): string {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(id) || /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i.test(id)) throw new Error('Invalid task ID');
  return safeFile(root, `.local/coding-environment/tasks/${id}${file ? `/${normalizePath(file)}` : ''}`);
}
export function readJson(path: string): unknown {
  if (!lstatSync(path).isFile() || lstatSync(path).nlink !== 1 || lstatSync(path).size > 2 * 1024 * 1024) throw new Error('Invalid local record');
  // Native JSON diagnostics can quote record contents, including private source fragments.
  try { return JSON.parse(readFileSync(path, 'utf8')); }
  catch { throw new Error('Invalid local record JSON'); }
}
export function validateWorkspace(value: unknown): asserts value is WorkspaceState {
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
export function baseline(root: string, id: string): Baseline {
  const data = readJson(taskPath(root, id, 'baseline.json'));
  object(data, ['version', 'id', 'scope', 'baseline']);
  if (data.version !== 1 || data.id !== id) throw new Error('Unsupported baseline schema/identity');
  const scope = normalizeScope(root, data.scope as TaskScope);
  if (JSON.stringify(scope) !== JSON.stringify(data.scope)) throw new Error('Noncanonical baseline scope');
  validateWorkspace(data.baseline);
  return data as unknown as Baseline;
}
