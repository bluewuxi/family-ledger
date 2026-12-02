import { execFile } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';

export function probeEnvironment(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(env).filter(([key]) => ['PATH', 'SYSTEMROOT', 'WINDIR', 'TEMP', 'TMP', 'PATHEXT'].includes(key.toUpperCase())));
}
const runVersion = (file: string, args: string[]): Promise<string> => new Promise((resolve, reject) => {
  execFile(file, args, { shell: false, windowsHide: true, timeout: 5000, maxBuffer: 4096, env: probeEnvironment(process.env) }, (error, stdout) => error ? reject(new Error('Version probe failed')) : resolve(stdout));
});
export async function probeVersion(file: string, run = runVersion): Promise<{ found: boolean; version?: string }> {
  try {
    const output = (await run(file, ['--version'])).trim();
    const match = output.match(/^(?:(?:opencode|codex)\s+)?v?(\d+\.\d+\.\d+)$/i);
    return match ? { found: true, version: match[1] } : { found: false };
  } catch { return { found: false }; }
}
export async function discoverNativeTool(name: string, env: NodeJS.ProcessEnv = process.env): Promise<{ found: boolean; version?: string }> {
  if (!['opencode', 'codex'].includes(name)) return { found: false };
  // Never execute .cmd/.bat/.ps1 shims or reconstruct their contents as shell text.
  for (const directory of (env.PATH ?? env.Path ?? '').split(delimiter)) {
    if (!isAbsolute(directory)) continue;
    const file = join(directory, process.platform === 'win32' ? `${name}.exe` : name);
    if (existsSync(file) && statSync(file).isFile()) return probeVersion(file);
  }
  return { found: false };
}
