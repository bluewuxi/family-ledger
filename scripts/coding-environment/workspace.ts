import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { normalizePath, privatePath, safeFile } from './paths';
import { probeEnvironment } from './tools';

export interface WorkspaceFile { path: string; indexStatus: string; worktreeStatus: string; indexHash?: string; contentHash?: string; excluded?: boolean }
export interface WorkspaceState { head: string; branch: string; fingerprint: string; files: WorkspaceFile[]; instructionHashes: Record<string, string>; excludedPaths: string[] }
export interface TaskScope { ownedPaths: string[]; contracts: string[] }
export function digest(value: string | Buffer): string { return createHash('sha256').update(value).digest('hex'); }
export function normalizeScope(root: string, scope: TaskScope): TaskScope {
  if (!scope || Object.keys(scope).sort().join(',') !== 'contracts,ownedPaths') throw new Error('Invalid scope');
  const clean = (paths: string[]) => {
    if (!Array.isArray(paths) || !paths.length || paths.some(p => typeof p !== 'string')) throw new Error('Explicit paths/contracts required');
    return [...new Set(paths.map(p => { const path = normalizePath(p); if (privatePath(path)) throw new Error('Private scope is unsupported'); safeFile(root, path); return path; }))].sort();
  };
  return { ownedPaths: clean(scope.ownedPaths), contracts: clean(scope.contracts) };
}
export function captureWorkspace(root: string, input: TaskScope): WorkspaceState {
  const scope = normalizeScope(root, input);
  const git = (args: string[]) => execFileSync('git', ['-c', 'core.fsmonitor=false', '-c', 'core.untrackedCache=false', ...args], { cwd: root, shell: false, windowsHide: true, maxBuffer: 32 * 1024 * 1024, env: { ...probeEnvironment(process.env), GIT_OPTIONAL_LOCKS: '0' }, stdio: ['ignore', 'pipe', 'pipe'] }).toString('utf8').trimEnd();
  // NUL records preserve spaces, Unicode and renamed endpoints without shell parsing.
  const index = new Map<string, string>();
  for (const record of git(['ls-files', '--stage', '-z']).split('\0').filter(Boolean)) {
    const tab = record.indexOf('\t'), path = record.slice(tab + 1);
    index.set(path, `${index.get(path) ?? ''}${record.slice(0, tab)};`);
  }
  const changed = new Map<string, [string, string]>();
  const records = git(['status', '--porcelain=v1', '-z', '--untracked-files=all']).split('\0').filter(Boolean);
  for (let i = 0; i < records.length; i++) {
    const record = records[i], x = record[0], y = record[1];
    changed.set(record.slice(3), [x, y]);
    if (x === 'R' || x === 'C') { const old = records[++i]; if (!old) throw new Error('Invalid rename record'); changed.set(old, ['D', ' ']); }
  }
  const relevant = (path: string) => [...scope.ownedPaths, ...scope.contracts].some(p => path === p || path.startsWith(`${p}/`));
  const candidates = new Set([...index.keys()].filter(relevant));
  for (const path of changed.keys()) candidates.add(path);
  for (const path of scope.contracts) candidates.add(path);
  for (const path of scope.ownedPaths) if (!existsSync(safeFile(root, path)) || lstatSync(safeFile(root, path)).isFile()) candidates.add(path);
  const instructions = new Set(['AGENTS.md', 'docs/project-workflow.md', 'docs/operations/project-workflow-procedures.md']);
  for (const path of [...scope.ownedPaths, ...scope.contracts, ...[...candidates].filter(relevant)]) {
    let directory = existsSync(safeFile(root, path)) && lstatSync(safeFile(root, path)).isDirectory() ? path : dirname(path).replaceAll('\\', '/');
    while (directory !== '.') { const rule = `${directory}/AGENTS.md`; if (existsSync(safeFile(root, rule)) || index.has(rule)) instructions.add(rule); directory = dirname(directory).replaceAll('\\', '/'); }
  }
  for (const path of instructions) candidates.add(path);
  const files: WorkspaceFile[] = [], instructionHashes: Record<string, string> = {}, excludedPaths: string[] = [];
  for (const path of [...candidates].sort()) {
    // Ignored artifacts never become verification inputs, even if Git reports a tracked one.
    if (path.startsWith('.local/')) continue;
    const [indexStatus, worktreeStatus] = changed.get(path) ?? [' ', ' '];
    const file: WorkspaceFile = { path, indexStatus, worktreeStatus };
    let excluded = privatePath(path);
    try {
      const target = safeFile(root, path);
      if (!excluded && existsSync(target)) {
        if (lstatSync(target).isFile()) file.contentHash = digest(readFileSync(target)); else excluded = true;
      }
    } catch { excluded = true; }
    if (excluded) { file.excluded = true; excludedPaths.push(path); }
    else if (index.has(path)) file.indexHash = digest(index.get(path)!);
    files.push(file);
    if (instructions.has(path)) instructionHashes[path] = file.contentHash ?? 'missing-or-excluded';
  }
  const state = { head: git(['rev-parse', '--verify', 'HEAD']), branch: git(['rev-parse', '--abbrev-ref', 'HEAD']), files, instructionHashes, excludedPaths };
  return { ...state, fingerprint: digest(JSON.stringify(state)) };
}
