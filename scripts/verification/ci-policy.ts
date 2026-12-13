import { normalizePath, privatePath } from '../coding-environment/paths.ts';

export interface CiSelection { mode: 'full' | 'documentation'; reasons: string[] }
export function nonDeploymentPath(path: string): boolean {
  try { if (normalizePath(path) !== path || privatePath(path)) return false; }
  catch { return false; }
  // Markdown instructions and client configuration are not application release inputs.
  // The removed Codex override remains listed so its deletion does not trigger publication.
  return /\.md$/i.test(path) || ['.codex/config.toml', '.opencode/opencode.jsonc', 'opencode.json', 'opencode.jsonc'].includes(path);
}
export function classifyDeploymentChanges(paths: string[], complete: boolean): 'required' | 'skip' {
  return complete && paths.length > 0 && paths.every(nonDeploymentPath) ? 'skip' : 'required';
}
export function narrativePath(path: string): boolean {
  try { if (normalizePath(path) !== path || privatePath(path) || path.split('/').some(part => part.startsWith('.') || /^(?:agents|skill)\.md$/i.test(part))) return false; }
  catch { return false; }
  return path === 'README.md' || /^docs\/.+\.md$/.test(path);
}
export function classifyCiChanges(paths: string[], complete: boolean): CiSelection {
  if (!complete) return { mode: 'full', reasons: ['Change discovery is incomplete.'] };
  if (!paths.length) return { mode: 'full', reasons: ['No changed paths were established.'] };
  if (!paths.every(narrativePath)) return { mode: 'full', reasons: ['Changes include inputs outside the narrative allowlist.'] };
  return { mode: 'documentation', reasons: ['Complete nonempty narrative-only change set.'] };
}
