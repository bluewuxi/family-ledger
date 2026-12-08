import { execFileSync } from 'node:child_process';
import { probeEnvironment } from '../coding-environment/tools.ts';

export interface CiChangeSet { paths: string[]; complete: boolean; reasons: string[]; base?: string; head?: string }
export interface CiEvent { name: string; payload: unknown }
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid event');
  return value as Record<string, unknown>;
}
function sha(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-f0-9]{40}$/.test(value) || /^0+$/.test(value)) throw new Error('Invalid commit');
  return value;
}
export function discoverCiChanges(root: string, event: CiEvent): CiChangeSet {
  const git = (args: string[]) => execFileSync('git', ['-c', 'core.fsmonitor=false', ...args], { cwd: root, windowsHide: true, shell: false, timeout: 15000, maxBuffer: 32 * 1024 * 1024, env: { ...probeEnvironment(process.env), GIT_OPTIONAL_LOCKS: '0' }, stdio: ['ignore', 'pipe', 'pipe'] }).toString('utf8');
  const diff = (base: string, head: string) => git(['diff', '--no-ext-diff', '--no-textconv', '--name-only', '--no-renames', '-z', base, head, '--']).split('\0').filter(Boolean);
  try {
    const payload = record(event.payload), checkout = git(['rev-parse', '--verify', 'HEAD']).trim();
    // A shallow boundary can hide merge-base ancestry even when the tip commits exist.
    if (git(['rev-parse', '--is-shallow-repository']).trim() !== 'false') throw new Error('Incomplete history');
    if (event.name === 'push') {
      const base = sha(payload.before), head = sha(payload.after);
      if (checkout !== head) throw new Error('Unexpected checkout');
      const paths = diff(base, head);
      return { paths: [...new Set(paths)].sort(), complete: true, reasons: [], base, head };
    }
    if (event.name === 'pull_request') {
      const pr = record(payload.pull_request), base = sha(record(pr.base).sha), head = sha(record(pr.head).sha);
      const mergeBase = sha(git(['merge-base', base, head]).trim());
      const parents = git(['show', '-s', '--format=%P', checkout]).trim().split(' ');
      if (parents.length !== 2 || parents[0] !== base || parents[1] !== head) throw new Error('Unresolved merge');
      const paths = [...diff(mergeBase, head), ...diff(parents[0], checkout)];
      return { paths: [...new Set(paths)].sort(), complete: true, reasons: [], base: mergeBase, head: checkout };
    }
  } catch { return { paths: [], complete: false, reasons: ['Event, checkout or complete history could not be verified.'] }; }
  return { paths: [], complete: false, reasons: ['Event requires full validation.'] };
}
