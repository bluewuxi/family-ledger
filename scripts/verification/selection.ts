import type { SpendingFeature } from './features';
import type { VerificationCheck } from './registry';
export interface SelectionInput { checks: VerificationCheck[]; paths?: string[]; profile?: string; ids?: string[] }
export interface VerificationPlan { version:1; checks: VerificationCheck[]; reasons: Record<string,string[]>; blockedChecks: string[]; unmappedPaths: string[]; baselineCommands: string[]; featureMatches?: FeatureMatch[] }
export function selectChecks(input:SelectionInput):VerificationPlan {
  const plan:VerificationPlan={version:1,checks:[],reasons:{},blockedChecks:[],unmappedPaths:[],baselineCommands:[]};
  const add=(check:VerificationCheck,reason:string)=>{if(!plan.reasons[check.id]) {plan.checks.push(check);plan.reasons[check.id]=[];} plan.reasons[check.id].push(reason);};
  if(input.profile) {
    if(input.profile!=='core') throw new Error(`Unknown profile: ${input.profile}`);
    for(const check of input.checks.filter(c=>c.profiles.includes(input.profile!))) add(check,`Fixed ${input.profile} profile`);
  }
  for(const id of input.ids??[]) {const check=input.checks.find(c=>c.id===id);if(!check)throw new Error(`Unknown check: ${id}`);add(check,'Explicit selection');}
  for(const raw of input.paths??[]) {
    const path=raw.replaceAll('\\','/');
    if(/^\.agents\/skills\/[^/]+\/SKILL\.md$/.test(path)) {
      for(const c of input.checks.filter(c=>c.id==='verify:docs'))add(c,`Skill metadata and references: ${path}`);
      continue;
    }
    if(path.startsWith('.opencode/')||path.startsWith('scripts/coding-environment/')||path==='scripts/verify-coding-environment.ts'||path==='opencode.json'||path==='opencode.jsonc') {
      for(const c of input.checks.filter(c=>c.id==='verify:coding-environment'||c.id==='verify:docs'))add(c,`Coding environment: ${path}`);
      plan.baselineCommands=['corepack pnpm lint','corepack pnpm typecheck','corepack pnpm build'];
      continue;
    }
    if(/\.md$/.test(path)||path.startsWith('docs/')) {for(const c of input.checks.filter(c=>c.id==='verify:docs')) add(c,`Documentation: ${path}`);continue;}
    plan.baselineCommands=['corepack pnpm lint','corepack pnpm typecheck','corepack pnpm build'];
    let domains:string[]=[];
    if(path.startsWith('packages/shared/')) domains=['all'];
    else if(['infra/aws/rebuild-delivery.yaml','scripts/deploy-fl-ci.ts','.github/workflows/prepare-test-runtime.yml'].includes(path)) domains=['deployment'];
    else if(/auth|[Aa]ccess|[Ss]ession/.test(path)) domains=['auth'];
    else if(/transaction|[Tt]ransaction|holding|[Hh]olding|dividend|[Dd]ashboard|snapshot|[Vv]aluation|monthlySummary/.test(path)) domains=['transactions','valuation'];
    else if(path.startsWith('scripts/fl-rebuild/') || /scripts\/(bootstrap-fl-test|deploy-fl-test-ci|fl-inventory)\.ts/.test(path) || /packages\/shared\/src\/(resourceIdentity|runtimeDatabase)\.ts/.test(path)) domains=['deployment'];
    else if(/time|[Dd]ate/.test(path)) domains=['time'];
    else if(path==='eslint.config.mjs'||path.startsWith('scripts/verification/')||/^(package.json|pnpm-lock.yaml|tsconfig.*\.json|\.github\/)/.test(path)) domains=['all'];
    else {
      const owners=input.checks.filter(c=>c.entryPoints.includes(path));
      if(owners.length){for(const c of owners)add(c,`Verification entry point: ${path}`);domains=[...new Set(owners.flatMap(c=>c.domains))];}
      else plan.unmappedPaths.push(path);
    }
    for(const c of input.checks) if(domains.includes('all')&&c.effect==='local-fixture'||domains.some(d=>c.domains.includes(d))||!domains.length&&c.profiles.includes('core')) add(c,`${domains.length?'Affected domain':'Unmapped fallback'}: ${path}`);
  }
  plan.blockedChecks=plan.checks.filter(c=>c.effect!=='local-fixture').map(c=>c.id);
  return plan;
}

export interface FeatureMatch {
  path: string;
  feature: string;
  id: string;
  spec: string;
  contracts: string[];
  checks: string[];
  manual?: string;
}

// Finish after enrichment so an entry hidden by a filename rule cannot change
// domain expansion, catalog order or unresolved coverage.
export function completePathPlan(plan: VerificationPlan, paths: string[], registry: VerificationCheck[]): VerificationPlan {
  const changed = new Set(paths.map(path => path.replaceAll('\\', '/')));
  const checks = [...plan.checks];
  const reasons = structuredClone(plan.reasons);
  for (const check of registry) {
    for (const path of check.entryPoints) {
      if (!changed.has(path)) continue;
      if (!reasons[check.id]) {
        checks.push(check);
        reasons[check.id] = [];
      }
      const reason = `Verification entry point: ${path}`;
      if (!reasons[check.id].includes(reason)) reasons[check.id].push(reason);
    }
  }
  return { ...plan, checks, reasons, blockedChecks: checks.filter(c => c.effect !== 'local-fixture').map(c => c.id) };
}

// Put a compact index before the full plan without changing selection or execution order.
export function presentPlan(plan: VerificationPlan) {
  const matches = plan.featureMatches;
  if (!matches?.length) return plan;
  const catalogIds = new Set(matches.flatMap(match => match.checks));
  const blocked = new Set(plan.blockedChecks);
  const groupIds = (): { local: string[]; blocked: string[] } => ({ local: [], blocked: [] });
  const manual = new Set(matches.flatMap(match => match.manual ? [match.manual] : []));
  const catalog = { ...groupIds(), manual: [...manual] };
  const fallback = groupIds();
  for (const { id } of plan.checks) {
    const group = catalogIds.has(id) ? catalog : fallback;
    group[blocked.has(id) ? 'blocked' : 'local'].push(id);
  }
  const { version, featureMatches, ...details } = plan;
  return { version, checkGroups: { catalog, fallback }, featureMatches, ...details };
}

// The ordinary plan remains intact, including fallback checks and their reasons.
export function enrichPlan(
  baseline: VerificationPlan, paths: string[], registry: VerificationCheck[], feature: SpendingFeature,
): VerificationPlan & { featureMatches: FeatureMatch[] } {
  const checks = [...baseline.checks];
  const reasons = structuredClone(baseline.reasons);
  const resolved = new Set<string>();
  const featureMatches: FeatureMatch[] = [];
  const rules = [...feature.requirements].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const normalized = new Set(paths.map(path => path.replaceAll('\\', '/')));
  for (const path of [...normalized].sort()) {
    for (const rule of rules) {
      if (!rule.sources.includes(path)) continue;
      resolved.add(path);
      featureMatches.push({
        path, feature: feature.id, id: rule.id, spec: feature.spec + '#' + rule.id.toLowerCase(),
        contracts: [...feature.contracts], checks: [...rule.checks],
        ...(rule.manual ? { manual: rule.manual } : {}),
      });
      for (const id of rule.checks) {
        if (!reasons[id]) {
          // Validation resolved every ID against this registry before selection.
          checks.push(registry.find(check => check.id === id)!);
          reasons[id] = [];
        }
        reasons[id].push(rule.id + ': ' + path);
      }
    }
  }
  return {
    ...baseline, checks, reasons, featureMatches,
    blockedChecks: checks.filter(c => c.effect !== 'local-fixture').map(c => c.id),
    unmappedPaths: baseline.unmappedPaths.filter(path => !resolved.has(path)),
  };
}
