import { normalizePath, privatePath } from '../coding-environment/paths';
import type { SpendingFeature } from './features';
import type { VerificationCheck } from './registry';

type Selector = { kind: 'feature' | 'requirement' | 'source'; value: string };
type Check = Pick<VerificationCheck, 'id' | 'effect' | 'entryPoints'>;

export function parseContextArgs(args: string[]): Selector | undefined {
  const options = args[0] === '--json' ? args.slice(1) : args.at(-1) === '--json' ? args.slice(0, -1) : args;
  const [flag, value] = options;
  if (options.length !== 2 || !value || value.startsWith('-')) return;
  if (flag === '--source') {
    // Only compare strings. The catalog validator owns all filesystem checks.
    try {
      const path = normalizePath(value);
      if (!privatePath(path) && path.split('/').every(part => /^[\w-][\w.-]*$/.test(part)))
        return { kind: 'source', value: path };
    } catch { return; }
  } else if (/^[\w-]+$/.test(value)) {
    if (flag === '--feature') return { kind: 'feature', value };
    if (flag === '--requirement') return { kind: 'requirement', value };
  }
}

function byId(a: { id: string }, b: { id: string }) {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function lookupContext(selector: Selector, feature: SpendingFeature, checks: Check[]) {
  const requirements = feature.requirements.filter(rule => {
    switch (selector.kind) {
      case 'feature': return feature.id === selector.value;
      case 'requirement': return rule.id === selector.value;
      case 'source': return rule.sources.includes(selector.value);
    }
  }).sort(byId).map(rule => ({
    id: rule.id, spec: feature.spec + '#' + rule.id.toLowerCase(),
    sources: [...rule.sources], checks: [...rule.checks],
    ...(rule.manual === undefined ? {} : { manual: rule.manual }),
  }));
  if (!requirements.length) return;
  const ids = new Set(requirements.flatMap(rule => rule.checks));
  return {
    version: 1, mode: 'context', feature: feature.id, contracts: [...feature.contracts], requirements,
    checks: checks.filter(check => ids.has(check.id)).sort(byId)
      .map(({ id, effect, entryPoints }) => ({ id, effect, entryPoints: [...entryPoints] })),
    diagnostics: [],
  };
}
