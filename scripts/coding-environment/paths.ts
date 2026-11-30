import { existsSync, lstatSync, realpathSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

export function privatePath(path: string): boolean {
  return path.split('/').some(part => /^(?:\.env.*|\.local|\.git|node_modules|backups?|private|secrets?|credentials?.*|auth\.json|sessions?\.json|.*\.(?:pem|key|p12|pfx|bak|sqlite|db))$/i.test(part)) || /(?:^|\/)(?:source-data|private-data)(?:\/|$)/i.test(path);
}
export function normalizePath(path: string): string {
  const value = path.replaceAll('\\', '/');
  if (!value || isAbsolute(value) || /^[A-Za-z]:/.test(value) || value.startsWith('/') || [...value].some(c => c.charCodeAt(0) < 32) || /[<>:"|?*]/.test(value) || value.split('/').some(p => !p || p === '.' || p === '..' || /[. ]$/.test(p) || /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(p))) throw new Error('Unsafe relative path');
  return value;
}
export function safeFile(root: string, path: string): string {
  const normalized = normalizePath(path), base = realpathSync(root), target = resolve(base, normalized);
  const rel = relative(base, target);
  if (rel.startsWith(`..${sep}`) || rel === '..' || isAbsolute(rel)) throw new Error('Path escapes root');
  const parts = normalized.split('/');
  for (let i = 1; i <= parts.length; i++) {
    const candidate = join(base, ...parts.slice(0, i));
    if (existsSync(candidate)) { if (lstatSync(candidate).isSymbolicLink()) throw new Error('Linked path is not supported'); }
    else {
      // lstat also detects a dangling link, which existsSync deliberately follows.
      try { if (lstatSync(candidate).isSymbolicLink()) throw new Error('Linked path is not supported'); }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
    }
  }
  return target;
}
