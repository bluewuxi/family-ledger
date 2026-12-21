import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { safeFile } from './paths';

export const pluginPath = '.opencode/plugins/git-write-guard.ts';
export const pluginSource = "export { default } from '../../scripts/coding-environment/opencode-write-guard.ts';\n";
export const hookPath = '.codex/hooks.json';
export const templatePath = '.codex/hooks.example.json';
export const entry = 'scripts/coding-environment/codex-pre-tool-use.mts';
export const guardFiles = [entry, 'scripts/coding-environment/git-write-guard.mts',
  'scripts/coding-environment/opencode-write-guard.ts', 'scripts/coding-environment/tools.ts'];

export function registration(root?: string) {
  // Bind the reviewed checkout at registration. Never load code relative to an event or shell cwd.
  const url = root ? Buffer.from(pathToFileURL(join(root, entry)).href).toString('base64') : 'ENTRY_URL_BASE64';
  const command = `node -e "import(Buffer.from('${url}','base64').toString()).catch(()=>process.exitCode=1)"`;
  return { hooks: { PreToolUse: [{ matcher: '^apply_patch$', hooks: [
    { type: 'command', command, timeout: 6, onFailure: 'block' },
  ] }] } };
}

export function validateGuard(root: string, active = false): boolean {
  const read = (path: string) => {
    const file = safeFile(root, path);
    const stat = lstatSync(file);
    if (!stat.isFile() || stat.nlink !== 1) throw new Error('Expected a regular guard file');
    return readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
  };
  try {
    for (const path of guardFiles) read(path);
    if (read(templatePath).trim() !== JSON.stringify(registration(), null, 2)) return false;
    const plugins = safeFile(root, '.opencode/plugins');
    if (!active) {
      for (const path of [hookPath, '.opencode/plugins']) {
        try { lstatSync(safeFile(root, path)); return false; }
        catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') return false; }
      }
      return true;
    }
    return readdirSync(plugins).length === 1 && read(pluginPath) === pluginSource &&
      read(hookPath).trim() === JSON.stringify(registration(root), null, 2);
  } catch { return false; }
}
