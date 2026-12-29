import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { validateProjectConfiguration } from './config';
export type CodingClient = 'generic' | 'codex' | 'opencode';
export type ReadinessStatus = 'ready' | 'blocked' | 'not-checked';
export interface ReadinessItem { id: string; status: ReadinessStatus; message: string }
export interface DoctorReport { version: 1; client: CodingClient; items: ReadinessItem[]; exitCode: 0 | 2 }
export interface DoctorDependencies {
  discoverTool(name: string): Promise<{ found: boolean; version?: string }>;
}
export async function inspectReadiness(root: string, input: { client: CodingClient }, dependencies: DoctorDependencies): Promise<DoctorReport> {
  if (!['generic', 'codex', 'opencode'].includes(input.client) || Object.keys(input).some(key => key !== 'client')) throw new Error('Invalid client selection');
  const items: ReadinessItem[] = [];
  const add = (id: string, ok: boolean, message: string) => items.push({ id, status: ok ? 'ready' : 'blocked', message });
  for (const path of ['AGENTS.md', 'docs/project-workflow.md', 'docs/operations/project-workflow-procedures.md', '.agents/skills/ledger-workflow/SKILL.md']) add(path, existsSync(join(root, path)), 'Required repository guidance');
  if (input.client === 'opencode') {
    add('configuration', validateProjectConfiguration(root).length === 0, 'Offline project workflow/permissions subset');
    let ok = false;
    try {
      const tool = await dependencies.discoverTool('opencode');
      if (tool.found && tool.version && /^\d+\.\d+\.\d+$/.test(tool.version)) {
        const [major, minor, patch] = tool.version.split('.').map(Number);
        ok = major > 2 || major === 2 && (minor > 2 || minor === 2 && patch >= 3);
      }
    } catch { /* Report local probe failures without capturing arbitrary output. */ }
    add('opencode', ok, 'Native OpenCode executable with stable version >= 2.2.3 required for project V2 configuration');
  }
  items.push({ id: 'runtime-acceptance', status: 'not-checked', message: 'Native loading, instruction discovery and client-local connections are not checked' });
  return { version: 1, client: input.client, items, exitCode: items.some(i => i.status === 'blocked') ? 2 : 0 };
}
