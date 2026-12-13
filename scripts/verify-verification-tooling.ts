import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { discoverChecks, validateRegistry, fingerprint, coreCheckIds, loadRegistry, type Registry, type VerificationCheck } from './verification/registry';
import { loadPlanningFeature } from './verification/features';
import { enrichPlan, selectChecks } from './verification/selection';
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
  plannerCliFixture(check);
  comparePlans(repository);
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
  const invoke = (...args: string[]) => spawnSync(process.execPath,
    [tsx, join(process.cwd(), 'scripts/verification/cli.ts'), 'plan', ...args],
    { cwd, windowsHide: true, encoding: 'utf8', timeout: 15000 });
  const plan = (code: number, ...args: string[]) => {
    const result = invoke(...args);
    assert.equal(result.status, code, 'Unexpected plan exit for ' + args.join(' '));
    assert(!result.stdout.includes('PRIVATE_') && !result.stderr.includes('PRIVATE_'));
    return JSON.parse(result.stdout);
  };
  const spec = 'docs/specs/spending.md', guide = 'docs/guide.md';
  const policy = 'scripts/verification/docs-policy.json', catalog = 'scripts/verification/features.json';
  const rules = areas.map(area => ({
    id: ruleId(area), sources: [parser], checks: [check.id],
  }));
  const saveCatalog = () => put(catalog, JSON.stringify({ version: 1, features: [
    { id: 'spending-import', spec, contracts: [guide + '#guide'], requirements: rules },
  ] }));
  const declarations = () => put(spec, rules.map(({ id }) =>
    '<a id="' + id.toLowerCase() + '"></a>\n**' + id + '** Example.').join('\n\n'));
  put(parser, 'throw new Error("Do not execute sources");');
  put(guide, '# Guide');
  put(policy, JSON.stringify({ maintained: [spec, guide], exceptions: [], legacyPlans: [] }));
  declarations();
  saveCatalog();
  put('package.json', JSON.stringify({ scripts: { [check.id]: check.command } }));
  const entry = check.entryPoints[0];
  const markers = () => put(entry, rules.map(({ id }) => '// Covers: ' + id).join('\n') + '\nthrow new Error("Unexpected execution");');
  const registry = (extra: Record<string, string> = {}) => put('scripts/verification/registry-data.json', JSON.stringify({
    version: 1, checks: [check], auditFiles: { [entry]: fingerprint(cwd, entry), ...extra }, auditScopes: [],
  }));
  markers();
  registry();
  git('init');
  git('config', 'user.email', 'fixture@example.invalid');
  git('config', 'user.name', 'Fixture');
  git('add', '.');
  git('commit', '-m', 'initial');
  put(parser, 'working change');
  const working = plan(0, '--changed');
  assert.deepEqual(working.unmappedPaths, []);
  assert.equal(working.featureMatches.length, 12);
  assert.equal(working.checks.length, 1);
  git('add', parser);
  assert.deepEqual(plan(0, '--changed').featureMatches, working.featureMatches);
  git('commit', '-m', 'parser');
  assert.deepEqual(plan(0, '--base', 'HEAD^').featureMatches, working.featureMatches);
  assert.deepEqual(plan(0, '--changed').featureMatches, []);
  assert.equal(invoke('--base', 'missing-ref').status, 2);
  put(guide, '# Guide\nUpdated.');
  assert.deepEqual(plan(0, '--changed').baselineCommands, []);
  const moved = 'apps/api/src/services/renamed.ts';
  git('mv', parser, moved);
  const stale = plan(2, '--changed');
  assert.deepEqual(stale.featureMatches, []);
  assert.equal(stale.diagnostics[0].rule, 'feature');
  for (const rule of rules) rule.sources = [moved];
  saveCatalog();
  put('untracked file.ts', '');
  const renamed = plan(2, '--changed');
  assert.deepEqual(renamed.unmappedPaths.sort(), [parser, 'untracked file.ts']);
  assert.equal(renamed.featureMatches.length, 12);
  assert(renamed.featureMatches.every((row: { path: string }) => row.path === moved));
  put(catalog, '{"PRIVATE_invalid":');
  assert.deepEqual(plan(2, '--changed').featureMatches, []);
  assert(!('featureMatches' in plan(0, '--check', check.id)));
  put(entry, 'stale audit');
  const blocked = plan(2, '--changed');
  assert(blocked.diagnostics.length && blocked.diagnostics.every((d: { rule: string }) => d.rule === 'audit'));
  // An audit read of a directory fails before catalog parsing. Keep the
  // ordinary plan even though the registry cannot establish audit currency.
  markers();
  registry({ 'scripts/verification': 'unreadable' });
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
}

main().catch(error=>{console.error(error);process.exitCode=1;});
