import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { probeEnvironment } from '../coding-environment/tools';
import { normalizePath, privatePath, safeFile } from '../coding-environment/paths';
import { captureWorkspace, digest } from '../coding-environment/workspace';
import { narrativePath } from './ci-policy';
import { loadRegistry, validateRegistry } from './registry';

export type CheckInputSnapshot =
  | { version: 1; mode: 'scoped'; checkId: string; definitionFingerprint: string; inputFingerprint: string;
      head: string; branch: string; entries: { path: string; contentHash: string; indexHash?: string }[];
      runtime: { node: string; platform: string; arch: string } }
  | { version: 1; mode: 'workspace'; checkId: string; workspaceFingerprint: string; reasons: string[] };
export const runtimeIdentity = () => ({ node: process.version, platform: process.platform, arch: process.arch });

export function captureCheckInputs(root: string, checkId: string): CheckInputSnapshot {
  const data = loadRegistry(root);
  // Input currency never substitutes for global effect-audit currency.
  if (validateRegistry(root, data).length) throw new Error('Current reviewed registry is required for input capture');
  const check = data.checks.find(c => c.id === checkId), definition = data.version === 2 ? data.checkInputs?.[checkId] : undefined;
  const files = new Set(['AGENTS.md', 'docs/project-workflow.md', 'docs/operations/project-workflow-procedures.md', 'package.json', 'scripts/verification/registry-data.json', ...Object.keys(data.auditFiles), ...data.checks.flatMap(c => c.contracts)]);
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, windowsHide: true, shell: false, timeout: 15000, maxBuffer: 32 * 1024 * 1024, env: probeEnvironment(process.env), stdio: ['ignore', 'pipe', 'pipe'] }).toString().split('\0').filter(Boolean);
  for (const path of tracked) if (/(?:^|\/)(?:package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|tsconfig[^/]*\.json|eslint\.config\.mjs|\.npmrc)$/.test(path)) files.add(path);
  const trees = [...new Set(definition?.trees ?? [])].sort();
  for (const path of definition?.files ?? []) files.add(path);
  // Scope capture also inventories changed outside-owned paths for conservative fallback.
  const state = captureWorkspace(root, { ownedPaths: [...new Set([...files, ...trees])].sort(), contracts: ['docs/project-workflow.md'] });
  const fallback = (reason: string): CheckInputSnapshot => ({ version: 1, mode: 'workspace', checkId, workspaceFingerprint: state.fingerprint, reasons: [reason] });
  if (!check || !definition) return fallback('No reviewed scoped input coverage; use whole-workspace currency.');
  try {
    if (state.excludedPaths.length) return fallback('Private or linked workspace changes require review.');
    const inventory = new Set(files);
    // Explicit trees include new and deleted membership, including ignored files except known generated outputs.
    const walk = (path: string) => {
      const target = safeFile(root, path), stat = lstatSync(target);
      if (privatePath(path) || stat.isSymbolicLink() || stat.isFile() && stat.nlink !== 1) throw new Error();
      if (stat.isFile()) { inventory.add(path); return; }
      if (!stat.isDirectory()) throw new Error();
      for (const item of readdirSync(target)) {
        if (['node_modules', 'dist', 'build', '.git', '.local', '.vite', '.aws-sam', 'coverage'].includes(item) || item.endsWith('.tsbuildinfo')) continue;
        walk(`${path}/${item}`);
      }
    };
    for (const tree of trees) walk(tree);
    for (const path of inventory) {
      let directory = dirname(path).replaceAll('\\', '/');
      while (directory !== '.') {
        const instruction = `${directory}/AGENTS.md`;
        if (existsSync(safeFile(root, instruction))) files.add(instruction);
        directory = dirname(directory).replaceAll('\\', '/');
      }
    }
    for (const path of files) inventory.add(path);
    // Runtime/configuration inputs cannot be narrowed by the task brief or definition.
    for (const file of state.files) if (/(?:^|\/)(?:package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|tsconfig[^/]*\.json|eslint\.config\.mjs|\.npmrc)$/.test(file.path)) inventory.add(file.path);
    const within = (path: string) => inventory.has(path) || trees.some(t => path === t || path.startsWith(`${t}/`));
    for (const file of state.files) {
      if ((file.indexStatus !== ' ' || file.worktreeStatus !== ' ') && !within(file.path) && !narrativePath(file.path)) return fallback('Unknown changed input outside reviewed coverage.');
      if (within(file.path) && !file.contentHash) return fallback('Missing or excluded expected input.');
    }
    const entries = [...inventory].sort().map(path => {
      if (normalizePath(path) !== path || privatePath(path)) throw new Error();
      const target = safeFile(root, path), stat = lstatSync(target);
      if (!stat.isFile() || stat.nlink !== 1) throw new Error();
      const indexHash = state.files.find(f => f.path === path)?.indexHash;
      return { path, contentHash: digest(readFileSync(target)), ...(indexHash ? { indexHash } : {}) };
    });
    const definitionFingerprint = digest(JSON.stringify({ check, definition, auditScopes: data.auditScopes, automaticFiles: [...files].sort() }));
    const snapshot = { version: 1 as const, mode: 'scoped' as const, checkId, definitionFingerprint, head: state.head, branch: state.branch, entries, runtime: runtimeIdentity() };
    return { ...snapshot, inputFingerprint: digest(JSON.stringify(snapshot)) };
  } catch { return fallback('Missing, unreadable, private or unsafe scoped input.'); }
}
