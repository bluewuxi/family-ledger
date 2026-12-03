import { normalizePath, privatePath } from '../coding-environment/paths';

export interface CiSelection { mode: 'full' | 'documentation'; reasons: string[] }
export function narrativePath(path: string): boolean {
  try { if (normalizePath(path) !== path || privatePath(path) || path.split('/').at(-1)?.toLowerCase() === 'agents.md') return false; }
  catch { return false; }
  return path === 'README.md' || path === 'docs/README.md' || /^docs\/(?:plans|releases)\/.+\.md$/.test(path);
}
export function classifyCiChanges(paths: string[], complete: boolean): CiSelection {
  if (!complete) return { mode: 'full', reasons: ['Change discovery is incomplete.'] };
  if (!paths.length) return { mode: 'full', reasons: ['No changed paths were established.'] };
  if (!paths.every(narrativePath)) return { mode: 'full', reasons: ['Changes include inputs outside the narrative allowlist.'] };
  return { mode: 'documentation', reasons: ['Complete nonempty narrative-only change set.'] };
}
