import assert from 'node:assert/strict';
import { linkSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { discoverChecks, validateRegistry, fingerprint, coreCheckIds, loadRegistry, type Registry, type VerificationCheck } from './verification/registry';
import { loadPlanningFeature } from './verification/features';
import { lookupContext, parseContextArgs } from './verification/context';
import { completePathPlan, enrichPlan, presentPlan, selectChecks } from './verification/selection';
import { runChecks, executionEnvironment, nodeProcessAdapter } from './verification/runner';
import { changedPaths } from './verification/cli-git';
import { execFileSync, spawnSync } from 'node:child_process';
import { parse } from 'yaml';
const root = mkdtempSync(join(tmpdir(), 'ledger verification registry '));
async function assertProcessExited(pid:number, message:string):Promise<void> {
  const deadline=Date.now()+5000;
  // Group SIGKILL and descendant reaping can complete after the direct child's close event.
  for (;;) {
    try {process.kill(pid,0);} catch(error) {
      if(error && typeof error==='object' && 'code' in error && error.code==='ESRCH')return;
      throw error;
    }
    assert(Date.now()<deadline,message);
    await new Promise(resolve=>setTimeout(resolve,25));
  }
}
async function main(){try {
  mkdirSync(join(root, 'scripts'), {recursive:true});
  writeFileSync(join(root, 'package.json'), JSON.stringify({scripts:{'verify:one':'tsx scripts/verify-one.ts'}}));
  writeFileSync(join(root, 'scripts/verify-one.ts'), 'console.log("fixture");');
  assert.deepEqual(selectChecks({checks:[],paths:['apps/web/src/example.ts']}).baselineCommands, ['corepack pnpm lint','corepack pnpm typecheck','corepack pnpm build']);
  assert.deepEqual(selectChecks({checks:[],paths:['eslint.config.mjs']}).unmappedPaths, []);
  assert.deepEqual(selectChecks({checks:[],paths:['infra/aws/rebuild-delivery.yaml','scripts/deploy-fl-ci.ts','.github/workflows/prepare-test-runtime.yml']}).unmappedPaths, []);
  assert.deepEqual(selectChecks({checks:[],paths:['docs/example.md']}).baselineCommands, []);
  const data: Registry = {version:1, checks:[], auditFiles:{}, auditScopes:[]};
  assert(discoverChecks(root).length > 0);
  assert(validateRegistry(root, data).some(d=>d.rule==='inventory'));
  const check:VerificationCheck={id:'verify:one',packageScript:'verify:one',command:'tsx scripts/verify-one.ts',entryPoints:['scripts/verify-one.ts'],steps:[{tool:'tsx',args:['scripts/verify-one.ts']}],domains:['transactions'],contracts:['package.json'],effect:'local-fixture',auditFiles:['scripts/verify-one.ts'],requirements:[],timeoutMs:1000,profiles:['core']};
  data.checks=[check];data.auditFiles={'scripts/verify-one.ts':fingerprint(root,'scripts/verify-one.ts')};
  writeFileSync(join(root,'line-ending.txt'),'first\nsecond\n');const lf=fingerprint(root,'line-ending.txt');writeFileSync(join(root,'line-ending.txt'),'first\r\nsecond\r\n');assert.equal(fingerprint(root,'line-ending.txt'),lf);rmSync(join(root,'line-ending.txt'));
  assert.deepEqual(validateRegistry(root,data),[]);
  assert(validateRegistry(root,{...data,checks:[check,check]}).some(d=>d.rule==='duplicate'));
  assert(validateRegistry(root,{...data,checks:[{...check,steps:[...check.steps,{tool:'tsx',args:['hidden.ts']}]}]}).some(d=>d.rule==='steps'));
  assert(validateRegistry(root,{...data,checks:[{...check,command:'changed'}]}).some(d=>d.rule==='command'));
  writeFileSync(join(root,'scripts/verify-unknown.ts'),'');assert(validateRegistry(root,data).some(d=>d.rule==='inventory'));rmSync(join(root,'scripts/verify-unknown.ts'));
  writeFileSync(join(root,'scripts/verify-one.ts'),'changed');assert(validateRegistry(root,data).some(d=>d.rule==='audit'));
  writeFileSync(join(root,'scripts/verify-one.ts'),'console.log("fixture");');
  mkdirSync(join(root,'scripts/verification'),{recursive:true});writeFileSync(join(root,'scripts/verification/registry-data.json'),JSON.stringify(data));
  const plan=selectChecks({checks:[check],profile:'core'});let calls=0;
  const adapter={async run(){calls++;return {exitCode:0,output:'fixture output'};}};
  assert.equal((await runChecks(root,plan,adapter)).exitCode,0);assert.equal(calls,1);
  calls=0;assert.equal((await runChecks(root,{...plan,checks:[{...check,effect:'live-read'}]},adapter)).exitCode,2);assert.equal(calls,0);
  assert.equal((await runChecks(root,{...plan,checks:[{...check,steps:[{tool:'tsx',args:['forged.ts']}]}]},adapter)).exitCode,2);assert.equal(calls,0);
  assert.equal((await runChecks(root,plan,{async run(){return {exitCode:1,output:'failure'};}})).exitCode,1);
  assert.equal((await runChecks(root,plan,{async run(){throw new Error('missing dependency');}})).exitCode,2);
  assert.equal((await runChecks(root,plan,{async run(){return {exitCode:null,output:'timeout',timedOut:true};}})).exitCode,1);
  calls=0;assert.equal((await runChecks(root,plan,{preflight(){throw new Error('missing tool');},async run(){calls++;return {exitCode:0,output:''};}})).exitCode,2);assert.equal(calls,0);
  const second={...check,id:'verify:two',packageScript:'verify:two'};
  writeFileSync(join(root,'package.json'),JSON.stringify({scripts:{'verify:one':check.command,'verify:two':check.command}}));
  writeFileSync(join(root,'scripts/verification/registry-data.json'),JSON.stringify({...data,checks:[check,second]}));
  calls=0;const stopped=await runChecks(root,selectChecks({checks:[check,second],profile:'core'}),{async run(){calls++;return {exitCode:1,output:'failure'};}});
  assert.equal(calls,1);assert.equal(stopped.results[1].status,'not-run');
  writeFileSync(join(root,'package.json'),JSON.stringify({scripts:{'verify:one':check.command}}));writeFileSync(join(root,'scripts/verification/registry-data.json'),JSON.stringify(data));
  const env=executionEnvironment({PATH:'runtime',AWS_SECRET_ACCESS_KEY:'secret',NODE_OPTIONS:'--require unsafe',SUPABASE_URL:'secret',TEMP:'temp'});assert.deepEqual(env,{PATH:'runtime',TEMP:'temp'});
  const auth={...check,id:'auth',domains:['auth']},doc={...check,id:'verify:docs',domains:['docs']};
  assert(selectChecks({checks:[check,auth,doc],paths:['apps/api/src/auth/session.ts']}).checks.some(c=>c.id==='auth'));
  assert(selectChecks({checks:[check,auth,doc],paths:['apps/api/src/services/transactionService.ts']}).checks.some(c=>c.id==='verify:one'));
  assert.equal(selectChecks({checks:[check,auth,doc],paths:['docs/guide.md']}).checks.length,1);
  assert.equal(selectChecks({checks:[check,auth,doc],paths:['packages/shared/src/index.ts']}).checks.length,3);
  assert.equal(selectChecks({checks:[check,auth,doc],paths:['unknown/new.ts']}).unmappedPaths.length,1);
  assert.equal(selectChecks({checks:[check,auth,doc],paths:['README.md','apps/web/src/auth.ts']}).baselineCommands.length,3);
  assert.throws(()=>selectChecks({checks:[check],ids:['unknown']}));
  // Real Git fixture covers indexed, deleted, renamed and untracked paths with spaces.
  const git=(args:string[])=>execFileSync('git',args,{cwd:root,stdio:'pipe',windowsHide:true});
  git(['init']);git(['config','user.email','fixture@example.invalid']);git(['config','user.name','Fixture']);git(['add','.']);git(['commit','-m','fixture']);
  git(['mv','scripts/verify-one.ts','scripts/renamed check.ts']);writeFileSync(join(root,'untracked file.ts'),'');
  const paths=changedPaths(root);assert(paths.includes('scripts/verify-one.ts'));assert(paths.includes('scripts/renamed check.ts'));assert(paths.includes('untracked file.ts'));assert.throws(()=>changedPaths(root,'does-not-exist'));
  const repository=loadRegistry(process.cwd());assert.deepEqual(repository.checks.filter(c=>c.profiles.includes('core')).map(c=>c.id).sort(),[...coreCheckIds].sort());
  const action=await import('node:fs').then(fs=>fs.readFileSync(join(process.cwd(),'.github/actions/validate/action.yml'),'utf8'));
  const steps = parse(action).runs.steps as { run?: string }[];
  const commands = steps.flatMap(s => s.run?.split('\n') ?? []);
  assert(commands.includes('pnpm typecheck')); assert(commands.includes('pnpm build'));
  assert(commands.includes('pnpm verify:docs-tests'));
  assert(commands.some(c => c.includes('pnpm verify:checks -- run') && c.includes('--profile core') && c.includes('--check verify:tooling-fixtures') && c.includes('--check verify:coding-environment') && c.includes('--check verify:docs')));
  assert(!commands.includes('pnpm verify:tooling'));
  assert.equal(repository.checks.find(c => c.id === 'verify:tooling')?.steps[0].tool, 'tsc');
  assert.deepEqual(repository.checks.find(c => c.id === 'verify:tooling-fixtures')?.steps, [{tool:'tsx',args:['scripts/verify-verification-tooling.ts']}]);
  assert.equal(selectChecks({ checks: repository.checks, profile: 'core', ids: ['verify:holdings', 'verify:holdings'] }).checks.filter(c => c.id === 'verify:holdings').length, 1);
  assert(!action.includes('continue-on-error'));assert(!action.includes('configure-aws-credentials'));
  const entry = 'scripts/verify-snapshot-example.ts';
  plannerCliFixture({ ...check, entryPoints: [entry], auditFiles: [entry], domains: ['example'],
    command: 'tsx ' + entry, steps: [{ tool: 'tsx', args: [entry] }] });
  comparePlans(repository);
  compareEntryOwners(check);
  // Tool resolution uses this checkout's dependencies while the child script path contains spaces.
  const child=join(root,'benign child.ts');writeFileSync(child,'console.log("benign child output");');
  const result=await nodeProcessAdapter.run(process.cwd(),{tool:'tsx',args:[child]},5000);assert.equal(result.exitCode,0);assert.match(result.output,/benign child output/);
  writeFileSync(child,'const {spawn}=require("node:child_process");const child=spawn(process.execPath,["-e","setInterval(()=>{},1000)"]);console.log("descendant="+child.pid);setInterval(()=>{},1000);');
  const timed=await nodeProcessAdapter.run(process.cwd(),{tool:'tsx',args:[child]},1200);assert(timed.timedOut);assert.notEqual(timed.exitCode,0);
  const descendant=Number(timed.output.match(/descendant=(\d+)/)?.[1]);assert(descendant>0);await assertProcessExited(descendant,'Timeout must terminate descendants');
  const controller=new AbortController();const abortTimer=setTimeout(()=>controller.abort(),1200);
  try {const cancelled=await nodeProcessAdapter.run(process.cwd(),{tool:'tsx',args:[child]},10000,controller.signal);assert(cancelled.timedOut);const pid=Number(cancelled.output.match(/descendant=(\d+)/)?.[1]);assert(pid>0);await assertProcessExited(pid,'Cancellation must terminate descendants');}finally{clearTimeout(abortTimer);}
  console.log('Verification registry, selection, Git discovery, execution and process fixtures passed.');
} finally {rmSync(root,{recursive:true,force:true});}}

const parser = 'apps/api/src/services/spendingCsvParser.ts';
const areas = 'ACCESS AMOUNT CANCEL CHOICE COMMIT DATE DUP PARSE PREVIEW RECOVERY UNDO VERSION'.split(' ');
const ruleId = (area: string) => 'SPEND-' + area + '-001';

function compareEntryOwners(template: VerificationCheck) {
  const path = 'scripts/verify-snapshot-example.ts';
  const other = 'scripts/verify-auth-example.ts';
  const owner = { ...template, id: 'owner', entryPoints: [path, other], profiles: [], domains: ['extra'] };
  const checks: VerificationCheck[] = [
    { ...owner, id: 'restricted', effect: 'live-write', steps: [] },
    template, owner, { ...owner, id: 'sibling', entryPoints: [] },
  ];
  for (const entry of new Set(checks.flatMap(c => c.entryPoints))) {
    const paths = [entry];
    const before = selectChecks({ checks, paths });
    const original = structuredClone(before);
    const after = completePathPlan(before, paths, checks);
    assert.deepEqual(before, original);
    const owners = checks.filter(c => c.entryPoints.includes(entry));
    assert.deepEqual(after.checks, [...new Set([...before.checks, ...owners])]);
    assert.deepEqual(after.blockedChecks, after.checks.filter(c => c.effect !== 'local-fixture').map(c => c.id));
    for (const { id } of owners)
      assert.equal(after.reasons[id].filter(r => r === 'Verification entry point: ' + entry).length, 1);
  }
  const paths = [other.replaceAll('/', '\\'), path, path, 'unknown.ts'];
  const before = selectChecks({ checks, paths, profile: 'core', ids: ['owner'] });
  const after = completePathPlan(before, paths, checks);
  assert.deepEqual(after.checks.map(c => c.id), [template.id, 'owner', 'restricted']);
  assert.deepEqual(after.reasons.owner, ['Explicit selection', 'Verification entry point: ' + path, 'Verification entry point: ' + other]);
  assert.deepEqual(after.unmappedPaths, ['unknown.ts']);
  assert.deepEqual(completePathPlan(before, [path.toUpperCase()], checks), before);
  const profiled = [{ ...owner, profiles: ['core'] }];
  const selected = selectChecks({ checks: profiled, paths: [path], profile: 'core' });
  assert.deepEqual(completePathPlan(selected, [path], profiled).reasons.owner,
    ['Fixed core profile', 'Verification entry point: ' + path]);
}

function comparePlans({ checks }: Registry) {
  const result = loadPlanningFeature(process.cwd(), checks);
  assert.ok(result.feature);
  const feature = result.feature;
  const local = 'verify:spending', db = 'verify:spending-db', recovery = 'file:apps/web/verify-interface-workflows.ts';
  const service = 'apps/api/src/services/spendingImportService.ts';
  const workspace = 'apps/web/src/components/spending/SpendingImportWorkspace.tsx';
  const page = 'apps/web/src/pages/SpendingImportPage.tsx';
  const original = 'supabase/migrations/20260926090000_redesign_spending_imports.sql';
  const helper = 'apps/web/src/lib/statementCommit.ts';
  const shared = 'packages/shared/src/spending.ts';
  const manual = 'docs/local-testing.md#isolated-import-and-drawer-acceptance';
  function compare(paths: string[], ids: string[] = [], profile?: string) {
    const before = selectChecks({ checks, paths, ids, profile });
    const snapshot = structuredClone(before);
    const after = enrichPlan(before, paths, checks, feature);
    const presented = presentPlan(after);
    if (after.featureMatches.length) {
      assert('checkGroups' in presented);
      const { checkGroups: { catalog, fallback }, ...details } = presented;
      assert.deepEqual(details, after);
      const mapped = new Set(after.featureMatches.flatMap(m => m.checks));
      const expected = (matched: boolean, local: boolean) => after.checks
        .filter(c => mapped.has(c.id) === matched && (c.effect === 'local-fixture') === local).map(c => c.id);
      assert.deepEqual(catalog.local, expected(true, true));
      assert.deepEqual(catalog.blocked, expected(true, false));
      assert.deepEqual(fallback, { local: expected(false, true), blocked: expected(false, false) });
      assert.deepEqual(catalog.manual, after.featureMatches.some(m => m.manual) ? [manual] : []);
    } else assert.deepEqual(presented, after);
    assert.deepEqual(before, snapshot);
    assert.deepEqual(after.baselineCommands, before.baselineCommands);
    assert.deepEqual(after.checks.slice(0, before.checks.length), before.checks);
    assert.deepEqual(after.blockedChecks.slice(0, before.blockedChecks.length), before.blockedChecks);
    assert.equal(new Set(after.checks.map(c => c.id)).size, after.checks.length);
    for (const [id, reasons] of Object.entries(before.reasons))
      assert.deepEqual(after.reasons[id].slice(0, reasons.length), reasons);
    const added = after.checks.slice(before.checks.length).map(c => c.id);
    return { before, after, added, matches: after.featureMatches };
  }
  const cases: [string, string[], string[]][] = [
    [parser, ['AMOUNT', 'DATE', 'PARSE'], [local]],
    [service, ['CANCEL', 'COMMIT', 'PREVIEW', 'VERSION'], [local, db]],
    [original, ['DUP', 'UNDO'], [db]],
    [helper, ['RECOVERY'], [recovery]],
    [page, ['CHOICE'], []],
    [workspace, ['CHOICE', 'RECOVERY'], [recovery]],
    [shared, ['CHOICE', 'COMMIT', 'PREVIEW', 'RECOVERY'], [db]],
  ];
  for (const [path, expected, additions] of cases) {
    const { before, after, added, matches } = compare([path]);
    assert.deepEqual(matches.map(m => m.id), expected.map(ruleId));
    assert.deepEqual(added, additions);
    assert.deepEqual(after.unmappedPaths, []);
    if (path === parser) {
      assert.deepEqual(before.unmappedPaths, [parser]);
      assert.deepEqual(before.checks.map(c => c.id).sort(), [...coreCheckIds].sort());
    }
    if (additions.includes(db)) assert(after.blockedChecks.includes(db));
    if (expected.includes('CHOICE')) assert.equal(matches.find(m => m.id === ruleId('CHOICE'))?.manual, manual);
    console.log(path, 'unmapped', before.unmappedPaths.length, '->', after.unmappedPaths.length, 'added', added.join(','));
  }
  const paths = feature.requirements.flatMap(rule => rule.sources);
  const all = compare(paths);
  const snapshot = structuredClone({ feature, checks });
  function query(...args: string[]) {
    const selector = parseContextArgs(args);
    assert.ok(selector);
    const output = lookupContext(selector, feature, checks);
    assert.ok(output);
    assert.equal(output.feature, feature.id);
    assert.deepEqual(output.contracts, feature.contracts);
    assert.deepEqual(output.diagnostics, []);
    const ids = new Set(output.requirements.flatMap(rule => rule.checks));
    assert.deepEqual(output.checks, [...ids].sort().map(key => {
      const { id, effect, entryPoints } = checks.find(c => c.id === key)!;
      return { id, effect, entryPoints };
    }));
    return output;
  }
  const catalog = query('--feature', feature.id);
  assert.deepEqual(catalog.requirements.map(rule => rule.id), areas.map(ruleId).sort());
  assert.deepEqual(catalog.checks.map(c => c.id), [recovery, local, db]);
  assert.equal(paths.length, 25);
  assert.equal(new Set(paths).size, 11);
  for (const rule of feature.requirements) {
    const single = query('--requirement', rule.id);
    assert.deepEqual(single.requirements, [{ ...rule, spec: feature.spec + '#' + rule.id.toLowerCase() }]);
    assert.deepEqual(single.requirements, catalog.requirements.filter(r => r.id === rule.id));
  }
  for (const path of new Set(paths)) {
    const output = query('--source', path);
    assert.deepEqual(query('--json', '--source', path.replaceAll('/', '\\')), output);
    assert.deepEqual(output.requirements, catalog.requirements.filter(rule => rule.sources.includes(path)));
    assert.deepEqual(output.requirements.map(({ id, spec, checks, manual }) => ({
      path, id, spec, checks, feature: output.feature, contracts: output.contracts, ...(manual ? { manual } : {}),
    })), all.matches.filter(m => m.path === path));
  }
  const byArea = (area: string) => query('--requirement', ruleId(area));
  assert.deepEqual(byArea('DATE').requirements[0].sources, [parser, 'apps/api/src/services/spendingValidation.ts']);
  assert.equal(byArea('CHOICE').requirements[0].manual, manual);
  assert.deepEqual(byArea('CHOICE').checks, []);
  assert.deepEqual(byArea('PREVIEW').checks.map(c => c.effect), ['local-fixture', 'disposable-db']);
  assert.deepEqual(byArea('UNDO').checks.map(c => c.effect), ['disposable-db']);
  assert.deepEqual(query('--source', helper).checks.map(c => c.id), [recovery]);
  assert.deepEqual({ feature, checks }, snapshot);
  const pairs = all.matches.map(m => m.path + '#' + m.id);
  assert.deepEqual(pairs, feature.requirements.flatMap(rule => rule.sources.map(path => path + '#' + rule.id)).sort());
  assert.equal(new Set(all.matches.map(m => m.id)).size, 12);
  for (const match of all.matches) {
    const rule = feature.requirements.find(r => r.id === match.id)!;
    assert.equal(match.feature, 'spending-import');
    assert.equal(match.spec, feature.spec + '#' + rule.id.toLowerCase());
    assert.deepEqual(match.contracts, feature.contracts);
    assert.equal(match.contracts.length, 5);
    assert.deepEqual(match.checks, rule.checks);
    assert.equal(match.manual, rule.manual);
    for (const id of rule.checks) {
      assert.equal(all.after.reasons[id].filter(r => r === rule.id + ': ' + match.path).length, 1);
    }
  }
  const repeated = compare([parser, parser.replaceAll('/', '\\'), parser], [local], 'core');
  assert.deepEqual(repeated.added, []);
  assert.equal(repeated.after.reasons[local].length, 4);
  assert.equal(repeated.matches.length, 3);
  const unknown = 'unknown/new.ts';
  assert.deepEqual(compare([unknown, parser]).after.unmappedPaths, [unknown]);
  compare([parser, 'scripts/verify-spending.ts'], [db]);
  for (const path of [unknown, parser.toUpperCase(), 'scripts/verify-spending.ts', feature.spec,
    'docs/api.md', 'scripts/verification/features.json', 'scripts/verification/cli.ts']) {
    const { before, after } = compare([path]);
    assert.deepEqual(after, { ...before, featureMatches: [] });
  }
}

function plannerCliFixture(check: VerificationCheck) {
  const cwd = join(root, 'planner');
  const put = (file: string, text: string) => {
    mkdirSync(dirname(join(cwd, file)), { recursive: true });
    writeFileSync(join(cwd, file), text);
  };
  const git = (...args: string[]) => execFileSync('git', args, { cwd, windowsHide: true, stdio: 'pipe' });
  const tsx = createRequire(join(process.cwd(), 'package.json')).resolve('tsx/cli');
  const invoke = (mode: 'plan' | 'context', ...args: string[]) => spawnSync(process.execPath,
    [tsx, join(process.cwd(), 'scripts/verification/cli.ts'), mode, ...args],
    { cwd, windowsHide: true, encoding: 'utf8', timeout: 15000, env: { ...process.env, GIT_CEILING_DIRECTORIES: root } });
  const plan = (code: number, ...args: string[]) => {
    const result = invoke('plan', ...args);
    assert.equal(result.status, code, 'Unexpected plan exit for ' + args.join(' '));
    assert(!result.stdout.includes('PRIVATE_') && !result.stderr.includes('PRIVATE_'));
    return JSON.parse(result.stdout);
  };
  const spec = 'docs/specs/spending.md', guide = 'docs/guide.md';
  const policy = 'scripts/verification/docs-policy.json', catalog = 'scripts/verification/features.json';
  const snapshot = () => readdirSync(cwd, { recursive: true, withFileTypes: true })
    .map(item => ({ path: join(item.parentPath, item.name).slice(cwd.length + 1), file: item.isFile() }))
    .filter(({ path }) => !/^\.git(?:[\\/]|$)/.test(path))
    .map(({ path, file }) => [path, file ? fingerprint(cwd, path) : 'directory']).sort();
  const context = (failure: 'usage' | 'no-match' | 'registry' | 'feature' | null, ...args: string[]) => {
    const before = snapshot();
    const result = invoke('context', ...args);
    assert.deepEqual(snapshot(), before, 'Context must leave the scratch tree and ignored task state unchanged');
    assert.equal(result.status, failure ? 2 : 0);
    assert.equal(result.stderr, '');
    assert(!result.stdout.includes('PRIVATE_') && !result.stdout.includes(check.command!));
    const output = JSON.parse(result.stdout);
    if (failure) {
      const message = output.diagnostics[0].message;
      assert.equal(typeof message, 'string');
      assert(message.length && !message.includes('\n'));
      assert.deepEqual(output, {
        version: 1, mode: 'context', feature: null, contracts: [], requirements: [], checks: [],
        diagnostics: [{ code: failure, message }],
      });
    }
    return output;
  };
  const dateArgs = ['--requirement', ruleId('DATE')];
  for (const args of [[], ['--json'], ['--source'], ['--source', ''], ['--feature', ' '], ['--requirement', '#spend-date-001'],
    ['--other', 'PRIVATE_unknown'], ['--json', ...dateArgs, '--json'], [...dateArgs, ...dateArgs],
    [...dateArgs, '--source', parser], [...dateArgs, 'extra'], ['--source', '--json'],
    ...['--changed', '--base', '--profile', '--check', '--task'].map(flag => [...dateArgs, flag, 'PRIVATE_input'])])
    assert.equal(parseContextArgs(args), undefined);
  for (const path of ['../file', '/root', 'C:\\file', '\\\\host\\share', 'https://example.invalid', 'a//b',
    'a/./b', 'a/*.ts', 'a/[ab].ts', 'a/?.ts', '.env', '.local/task', 'apps/private/key.ts', 'a/credentials.json'])
    assert.equal(parseContextArgs(['--source', path]), undefined);
  put('.gitignore', '.local/\n');
  context('usage', '--source', '../PRIVATE_invalid', '--json');
  context('usage', ...dateArgs, '--task', 'PRIVATE_task');
  const missingRegistry = context('registry', ...dateArgs);
  // Exercise the real CLI with inert imports and its audited context helper absent.
  put('partial/cli.ts', readFileSync(join(process.cwd(), 'scripts/verification/cli.ts'), 'utf8'));
  put('partial/registry.ts', 'export const loadRegistry = null, validateRegistry = null;');
  put('partial/selection.ts', 'export const completePathPlan = null, enrichPlan = null, presentPlan = null, selectChecks = null;');
  put('partial/runner.ts', 'export const runChecks = null;');
  put('partial/cli-git.ts', 'export const changedPaths = null;');
  for (const flags of [[], ['--json']]) {
    const partial = spawnSync(process.execPath, [tsx, join(cwd, 'partial/cli.ts'), 'context', ...dateArgs, ...flags],
      { cwd, windowsHide: true, encoding: 'utf8', timeout: 15000 });
    assert.equal(partial.status, 2);
    assert.equal(partial.stderr, '');
    assert.deepEqual(JSON.parse(partial.stdout), missingRegistry);
  }
  const rules = areas.map(area => ({
    id: ruleId(area), sources: [parser], checks: [check.id],
  }));
  const saveCatalog = () => put(catalog, JSON.stringify({ version: 1, features: [
    { id: 'spending-import', spec, contracts: [guide + '#guide'], requirements: rules },
  ] }));
  const declarations = () => put(spec, rules.map(({ id }) =>
    '<a id="' + id.toLowerCase() + '"></a>\n**' + id + '** Example.').join('\n\n'));
  const trap = '\nimport { writeFileSync } from "node:fs";\nwriteFileSync("unexpected-execution", "");\nthrow new Error("PRIVATE_body");';
  put(parser, trap);
  put(guide, '# Guide');
  put(policy, JSON.stringify({ maintained: [spec, guide], exceptions: [], legacyPlans: [] }));
  declarations();
  saveCatalog();
  put('package.json', JSON.stringify({ scripts: { [check.id]: check.command } }));
  const entry = check.entryPoints[0];
  const markers = () => put(entry, rules.map(({ id }) => '// Covers: ' + id).join('\n') + trap);
  const registry = (extra: Record<string, string> = {}) => put('scripts/verification/registry-data.json', JSON.stringify({
    version: 1, checks: [check], auditFiles: { [entry]: fingerprint(cwd, entry), ...extra }, auditScopes: [],
  }));
  markers();
  registry();
  const outsideGit = context(null, ...dateArgs, '--json');
  git('init');
  git('config', 'user.email', 'fixture@example.invalid');
  git('config', 'user.name', 'Fixture');
  git('add', '.');
  git('commit', '-m', 'initial');
  // The filename heuristic selects transactions and valuation, outside this owner's domain.
  put(entry, '// staged change');
  git('add', entry);
  markers(); // Keep the working copy audited while Git reports the staged path.
  const entryPlan = plan(0, '--changed');
  assert.deepEqual(entryPlan.reasons[check.id], ['Verification entry point: ' + entry]);
  assert(!snapshot().some(item => item[0] === 'unexpected-execution'));
  git('add', entry);
  const date = context(null, ...dateArgs);
  assert.deepEqual(date, outsideGit);
  assert.deepEqual(date, {
    version: 1, mode: 'context', feature: 'spending-import', contracts: [guide + '#guide'],
    requirements: [{ id: 'SPEND-DATE-001', spec: spec + '#spend-date-001', sources: [parser], checks: [check.id] }],
    checks: [{ id: check.id, effect: 'local-fixture', entryPoints: [entry] }], diagnostics: [],
  });
  assert.equal(invoke('plan', '--source', parser).status, 2);
  context('no-match', '--feature', 'PRIVATE_unknown');
  context('no-match', '--requirement', 'spend-date-001');
  context('no-match', '--source', parser.toUpperCase());
  context('no-match', '--source', 'spendingCsvParser.ts');
  context('no-match', '--source', 'scripts/verify-one.ts');
  put('.local/tasks/example/state.json', 'PRIVATE_state');
  put('untracked file.ts', 'PRIVATE_untracked');
  assert.deepEqual(context(null, '--json', ...dateArgs), date);
  rmSync(join(cwd, 'untracked file.ts'));
  put(parser, 'working change');
  const working = plan(0, '--changed');
  assert.deepEqual(working.unmappedPaths, []);
  assert.equal(working.featureMatches.length, 12);
  assert.deepEqual(Object.keys(working).slice(0, 3), ['version', 'checkGroups', 'featureMatches']);
  assert.deepEqual(Object.keys(working.checkGroups), ['catalog', 'fallback']);
  assert.deepEqual(working.checkGroups.catalog, { local: [check.id], blocked: [], manual: [] });
  assert.equal(working.checks.length, 1);
  git('add', parser);
  assert.deepEqual(plan(0, '--changed').featureMatches, working.featureMatches);
  git('commit', '-m', 'parser');
  const basePlan = plan(0, '--base', 'HEAD^');
  assert.deepEqual(basePlan.featureMatches, working.featureMatches);
  assert.deepEqual(basePlan.checkGroups, working.checkGroups);
  const clean = plan(0, '--changed');
  assert.deepEqual(clean.featureMatches, []);
  assert(!('checkGroups' in clean));
  assert.equal(invoke('plan', '--base', 'missing-ref').status, 2);
  put(guide, '# Guide\nUpdated.');
  assert.deepEqual(plan(0, '--changed').baselineCommands, []);
  const moved = 'apps/api/src/services/renamed.ts';
  git('mv', parser, moved);
  const stale = plan(2, '--changed');
  context('feature', '--source', moved);
  assert.deepEqual(stale.featureMatches, []);
  assert(!('checkGroups' in stale));
  assert.equal(stale.diagnostics[0].rule, 'feature');
  for (const rule of rules) rule.sources = [moved];
  saveCatalog();
  put('untracked file.ts', '');
  const renamed = plan(2, '--changed');
  assert.deepEqual(renamed.unmappedPaths.sort(), [parser, 'untracked file.ts']);
  assert.equal(renamed.featureMatches.length, 12);
  assert(renamed.featureMatches.every((row: { path: string }) => row.path === moved));
  context('no-match', '--source', parser);
  assert.equal(context(null, '--source', moved).requirements.length, 12);
  const link = join(cwd, 'second-name.ts');
  linkSync(join(cwd, moved), link);
  context('feature', '--source', moved);
  rmSync(link);
  put(guide, '# PRIVATE_broken');
  context('feature', ...dateArgs);
  put(guide, '# Guide');
  put(entry, trap);
  registry();
  context('feature', ...dateArgs);
  markers();
  registry();
  rmSync(join(cwd, catalog));
  context('feature', ...dateArgs);
  put(catalog, '{"PRIVATE_invalid":');
  context('feature', '--requirement', 'SPEND-UNKNOWN-001');
  assert.deepEqual(plan(2, '--changed').featureMatches, []);
  assert(!('featureMatches' in plan(0, '--check', check.id)));
  put(entry, 'stale audit');
  context('registry', ...dateArgs);
  const blocked = plan(2, '--changed');
  assert(blocked.diagnostics.length && blocked.diagnostics.every((d: { rule: string }) => d.rule === 'audit'));
  assert(blocked.reasons[check.id].includes('Verification entry point: ' + entry));
  assert.deepEqual(blocked.featureMatches, []);
  // An audit read of a directory fails before catalog parsing. Keep the
  // ordinary plan even though the registry cannot establish audit currency.
  markers();
  registry({ 'scripts/verification': 'unreadable' });
  context('registry', ...dateArgs);
  const unreadable = plan(2, '--changed');
  assert.deepEqual(unreadable.featureMatches, []);
  assert.equal(unreadable.diagnostics[0].rule, 'audit');
  assert.deepEqual(unreadable.unmappedPaths.sort(), [parser, moved, 'untracked file.ts'].sort());
  assert.equal(unreadable.checks[0].id, check.id);
  rules.pop();
  saveCatalog();
  declarations();
  markers();
  registry();
  assert.match(plan(2, '--changed').diagnostics[0].message, /inventory/);
  context('feature', ...dateArgs);
  put('scripts/verification/registry-data.json', '{"PRIVATE_invalid":');
  context('registry', ...dateArgs);
}

main().catch(error=>{console.error(error);process.exitCode=1;});
