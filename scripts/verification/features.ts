import { lstatSync, readFileSync } from 'node:fs';
import { normalizePath, privatePath, safeFile } from '../coding-environment/paths';
import { headingAnchors, stripFences, type DocsPolicy } from './docs';
import type { Diagnostic, VerificationCheck } from './registry';

const catalog = 'scripts/verification/features.json';
const spec = 'docs/specs/spending.md';
const identifier = /^SPEND-[A-Z]+-(?!000)\d{3}$/;
const source = /^(?:(?:apps\/(?:api|web)|packages\/shared)\/src\/.+\.tsx?|supabase\/migrations\/[^/]+\.sql)$/;
const fixture = /^(?:scripts|apps\/web)\/(?:[^/]+\/)*verify-[^/]+\.ts$/;
type Entry = Pick<VerificationCheck, 'id' | 'entryPoints' | 'effect'>;
type Requirement = { id: string; sources: string[]; checks: string[]; manual?: string };

function fields(value: unknown, required: string[], optional: string[] = []): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && required.every(key => Object.hasOwn(value, key))
    && Object.keys(value).every(key => required.includes(key) || optional.includes(key));
}

function strings(value: unknown, empty = false): value is string[] {
  return Array.isArray(value) && (empty || value.length > 0)
    && value.every(item => typeof item === 'string' && item.trim() !== '')
    && new Set(value).size === value.length;
}

function filePath(root: string, file: string, allowed: RegExp): string {
  if (!allowed.test(file) || normalizePath(file) !== file || privatePath(file)
    || file.split('/').some(part => !/^[\w-][\w.-]*$/.test(part))) throw new Error();
  const path = safeFile(root, file);
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.nlink !== 1) throw new Error();
  return path;
}

export interface SpendingFeature {
  id: 'spending-import';
  spec: typeof spec;
  contracts: string[];
  requirements: Requirement[];
}
type FeatureResult = { feature: SpendingFeature; diagnostics: [] } | { feature?: never; diagnostics: Diagnostic[] };

const pilotIds = 'ACCESS AMOUNT CANCEL CHOICE COMMIT DATE DUP PARSE PREVIEW RECOVERY UNDO VERSION'
  .split(' ').map(area => 'SPEND-' + area + '-001');

export function checkFeatures(root: string, policy: DocsPolicy, checks: Entry[], input?: unknown): Diagnostic[] {
  return validateFeature(root, policy, checks, input).diagnostics;
}

export function loadPlanningFeature(root: string, checks: Entry[]): FeatureResult {
  const file = 'scripts/verification/docs-policy.json';
  try {
    const path = filePath(root, file, /^scripts\/verification\/docs-policy\.json$/);
    const policy = JSON.parse(readFileSync(path, 'utf8')) as DocsPolicy;
    if (Array.isArray(policy?.maintained) && policy.maintained.every(item => typeof item === 'string'))
      return validateFeature(root, policy, checks);
  } catch { /* Withhold raw parser and filesystem errors. */ }
  return { diagnostics: [{ rule: 'feature', file, message: 'Invalid or unavailable documentation policy.' }] };
}

function readCatalog(root: string): unknown {
  return JSON.parse(readFileSync(filePath(root, catalog, /^scripts\/verification\/features\.json$/), 'utf8'));
}

// Stop at the first invalid relationship. Only print validated identifiers and
// paths, never arbitrary input, JSON parser messages or file contents.
function validateFeature(root: string, policy: DocsPolicy, checks: Entry[], input?: unknown): FeatureResult {
  let file = catalog, target = 'catalog', field = 'JSON';
  const fail = (message: string): FeatureResult => ({ diagnostics: [{ file, rule: 'feature', target, message: field + ' ' + message }] });
  try {
    const data = input === undefined ? readCatalog(root) : input;
    field = 'version/features';
    if (!fields(data, ['version', 'features']) || data.version !== 1 ||
        !Array.isArray(data.features) || data.features.length !== 1) return fail('expected version 1 with one feature.');
    const feature: unknown = data.features[0];
    field = 'features[0]';
    if (!fields(feature, ['id', 'spec', 'contracts', 'requirements']) ||
        feature.id !== 'spending-import' || feature.spec !== spec || !policy.maintained.includes(spec))
      return fail('expected spending-import and its maintained specification.');
    field = 'contracts';
    if (!strings(feature.contracts)) return fail('expected unique section links.');
    field = 'requirements';
    if (!Array.isArray(feature.requirements) || !feature.requirements.length) return fail('expected a nonempty array.');
    const rules = new Map<string, Requirement>();
    for (const [index, item] of feature.requirements.entries()) {
      target = 'requirements[' + index + ']';
      field = 'id/fields';
      if (!fields(item, ['id', 'sources', 'checks'], ['manual']) ||
          typeof item.id !== 'string' || !identifier.test(item.id)) return fail('invalid rule.');
      target = item.id;
      if (rules.has(item.id)) return fail('duplicate rule.');
      field = 'sources';
      if (!strings(item.sources)) return fail('expected unique source files.');
      field = 'manual';
      if ('manual' in item && typeof item.manual !== 'string') return fail('expected a section link.');
      field = 'checks';
      if (!strings(item.checks, 'manual' in item)) return fail('expected unique checks or manual evidence.');
      rules.set(item.id, item as Requirement);
    }

    // Only explicitly supplied miniature catalogs may use a smaller inventory.
    if (input === undefined && (rules.size !== pilotIds.length || pilotIds.some(id => !rules.has(id)))) {
      target = 'spending-import';
      field = 'requirements';
      return fail('pilot inventory changed.');
    }
    const documents = new Map<string, string>();
    const markers = new Map<Entry, Set<string>>();
    // Keep scanning a pilot entry even when its last mapping disappears.
    for (const entry of checks) {
      if (['verify:spending', 'verify:spending-db', 'file:apps/web/verify-interface-workflows.ts'].includes(entry.id))
        markers.set(entry, new Set());
    }
    const links: [string, string, string][] = feature.contracts.map(link => ['contracts', 'spending-import', link]);
    for (const rule of rules.values()) {
      target = rule.id;
      for (const [i, path] of rule.sources.entries()) {
        field = 'sources[' + i + ']';
        filePath(root, path, source);
      }
      if (rule.manual !== undefined) links.push(['manual', rule.id, rule.manual]);
      for (const [i, id] of rule.checks.entries()) {
        field = 'checks[' + i + ']';
        const check = checks.find(entry => entry.id === id);
        if (!check || !['local-fixture', 'disposable-db'].includes(check.effect) || !check.entryPoints.length)
          return fail('expected a registered local or disposable fixture.');
        if (!markers.has(check)) markers.set(check, new Set());
        markers.get(check)!.add(rule.id);
      }
    }
    field = 'checks entryPoints';
    for (const [entry, expected] of markers) {
      target = expected.values().next().value ?? 'pilot';
      for (const path of entry.entryPoints) filePath(root, path, fixture);
    }
    for (const [index, [kind, owner, link]] of links.entries()) {
      target = owner;
      field = kind === 'contracts' ? 'contracts[' + index + ']' : kind;
      const parts = link.split('#');
      const [path, fragment] = parts;
      if (parts.length !== 2 || !fragment || !policy.maintained.includes(path)) return fail('expected a maintained section.');
      const location = filePath(root, path, /^docs\/.+\.md$/);
      file = path;
      if (!documents.has(path)) documents.set(path, readFileSync(location, 'utf8'));
      if (!headingAnchors(documents.get(path)!).has(fragment)) return fail('section missing.');
      file = catalog;
    }

    target = 'spending-import';
    file = spec;
    field = 'declaration';
    const lines = stripFences(readFileSync(filePath(root, spec, /^docs\/specs\/spending\.md$/), 'utf8')).split(/\r?\n/);
    const declared = new Set<string>();
    for (const [i, line] of lines.entries()) {
      if (!/(?:\*\*SPEND-|(?:id|name)\s*=\s*["']?spend-)/i.test(line)) continue;
      const id = line.match(/SPEND-[A-Z]+-\d{3}/i)?.[0].toUpperCase();
      target = id ?? 'line ' + (i + 1);
      if (!id || !rules.has(id)) return fail('malformed or unmapped rule.');
      const anchor = '<a id="' + id.toLowerCase() + '"></a>';
      if (line === anchor && lines[i + 1]?.startsWith('**' + id + '** ')) continue;
      if (/(?:id|name)\s*=\s*["']?spend-/i.test(line) || lines[i - 1] !== anchor || !line.startsWith('**' + id + '** ') ||
          !line.slice(id.length + 5).trim() || declared.has(id) || line.match(/\*\*SPEND-/gi)?.length !== 1)
        return fail('expected one anchor immediately followed by the matching bold rule.');
      declared.add(id);
    }
    for (target of rules.keys()) if (!declared.has(target)) return fail('missing rule.');

    for (const [check, expected] of markers) {
      field = 'checks marker';
      target = 'fixture';
      const seen = new Set<string>();
      for (file of check.entryPoints) {
        const text = readFileSync(filePath(root, file, fixture), 'utf8');
        for (const line of text.split(/\r?\n/)) {
          if (!/^\s*\/\/\s*Covers:\s*SPEND-/i.test(line)) continue;
          const id = line.trim().match(/^\/\/ Covers: (SPEND-[A-Z]+-\d{3})$/)?.[1] ?? '';
          target = identifier.test(id) ? id : 'marker';
          if (!expected.has(id)) return fail('unexpected marker.');
          if (seen.has(id)) return fail('duplicate marker.');
          seen.add(id);
        }
      }
      for (target of expected) if (!seen.has(target)) return fail('missing marker.');
    }
    return { feature: { id: feature.id, spec, contracts: feature.contracts, requirements: [...rules.values()] }, diagnostics: [] };
  } catch {
    return fail('invalid, unsafe or missing input.');
  }
}
