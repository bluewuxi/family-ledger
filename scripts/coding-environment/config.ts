import { existsSync, readFileSync, lstatSync } from 'node:fs';
import { join } from 'node:path';

export const pluginPin = 'superpowers@git+https://github.com/obra/superpowers.git#22f0b463e7a5e579904dd6211a520321035526f7';
export const sensitivePatterns = ['.env*', '*/.env*', '.local/*', '**/auth.json', '**/credentials*', '**/secrets/*', '**/*.pem', '**/*.key'];
export const policyPatterns = ['AGENTS.md', '*/AGENTS.md', '.agents/*', '.opencode/*', '.codex/*', 'docs/project-workflow.md'];
export const requiredConfigurationFiles = ['.opencode/opencode.jsonc', '.agents/skills/ledger-workflow/SKILL.md', ...['start', 'verify', 'handoff'].map(n => `.opencode/commands/ledger-${n}.md`)];

// This deliberately validates our constrained subset, not the full upstream schema.
export function validateProjectConfiguration(root: string): string[] {
  const errors: string[] = [];
  for (const path of requiredConfigurationFiles) {
    const parts = path.split('/');
    if (!existsSync(join(root, path)) || parts.some((_, i) => lstatSync(join(root, ...parts.slice(0, i + 1))).isSymbolicLink())) errors.push(`Missing or linked required file: ${path}`);
  }
  for (const path of ['opencode.json', 'opencode.jsonc', '.opencode/opencode.json', '.opencode/skills/ledger-workflow']) if (existsSync(join(root, path))) errors.push(`Competing configuration: ${path}`);
  if (errors.length) return errors;
  try {
    const config = JSON.parse(readFileSync(join(root, requiredConfigurationFiles[0]), 'utf8'));
    if (JSON.stringify(Object.keys(config).sort()) !== JSON.stringify(['$schema', 'instructions', 'permissions', 'plugins'].sort())) errors.push('Unexpected base configuration fields');
    if (config.$schema !== 'https://opencode.ai/config.json' || JSON.stringify(config.plugins) !== JSON.stringify([pluginPin]) || JSON.stringify(config.instructions) !== JSON.stringify(['AGENTS.md', 'docs/project-workflow.md'])) errors.push('Invalid instruction/schema/plugin declaration');
    const rules: unknown = config.permissions;
    if (!Array.isArray(rules) || rules.some(r => !r || Object.keys(r).sort().join(',') !== 'action,effect,resource' || !['read', 'edit', 'shell', 'subagent', 'external_directory'].includes(r.action) || typeof r.resource !== 'string' || !['allow', 'ask', 'deny'].includes(r.effect) || r.effect === 'allow' && !['read', 'edit'].includes(r.action))) errors.push('Invalid or unsafe permission rule');
    else {
      const effect = (action: string, resource: string) => rules.filter(r => r.action === action && (r.resource === '*' || r.resource === resource)).at(-1)?.effect;
      for (const action of ['shell', 'subagent', 'external_directory']) if (effect(action, '*') !== 'ask') errors.push(`Missing ${action} boundary`);
      for (const pattern of sensitivePatterns) for (const action of ['read', 'edit']) if (effect(action, pattern) !== 'ask') errors.push('Sensitive file protection missing');
      for (const pattern of policyPatterns) if (effect('edit', pattern) !== 'ask') errors.push('Policy protection missing');
    }
    for (const path of requiredConfigurationFiles.slice(1)) if (/!`|\$\(|\{env:|(?:api[_-]?key|password|token)\s*[:=]\s*["']?[^\s"'}]+/i.test(readFileSync(join(root, path), 'utf8'))) errors.push(`Unsafe command/skill content: ${path}`);
  } catch { errors.push('Invalid project configuration'); }
  return errors;
}
export function assertRepositoryConfiguration(root: string): void {
  if (validateProjectConfiguration(root).length) throw new Error('Repository coding environment configuration is invalid');
}
