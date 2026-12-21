import { spawnSync } from 'node:child_process';
import { isAbsolute } from 'node:path';
import { probeEnvironment } from './tools.ts';

export const reasons = {
  detached: 'HEAD is detached. Resolve the checkout before editing. Reads remain available.',
  unverified: 'Cannot verify HEAD. Check Git and the checkout before editing.',
};

type Probe = { status: number | null; signal: string | null; error?: Error; stdout: string; stderr: string };

function probe(cwd: string): Probe {
  return spawnSync('git', ['symbolic-ref', '--quiet', 'HEAD'], {
    cwd, env: { ...probeEnvironment(process.env), GIT_CONFIG_NOSYSTEM: '1',
      GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null' },
    shell: false, windowsHide: true, encoding: 'utf8', timeout: 2000, maxBuffer: 4096,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

export function headState(directory: unknown, run = probe): 'attached' | keyof typeof reasons {
  if (typeof directory !== 'string' || !isAbsolute(directory) ||
      (process.platform === 'win32' && !/^[A-Za-z]:[\\/]/.test(directory))) return 'unverified';
  try {
    const { status, signal, error, stdout, stderr } = run(directory);
    if (error || signal || stderr !== '') return 'unverified';
    if (status === 1 && stdout === '') return 'detached';
    const ref = stdout.replace(/\r?\n$/, '');
    if (status === 0 && ref.startsWith('refs/heads/') &&
        !/[\p{Cc} ~^:?*[\\]|\.\.|@\{|\.lock(?:\/|$)|\/\.|\/\/|[/.]$/u.test(ref)) return 'attached';
  } catch { /* Never expose process or path diagnostics to the caller. */ }
  return 'unverified';
}
