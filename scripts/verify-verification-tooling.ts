import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { discoverChecks, validateRegistry, fingerprint, coreCheckIds, loadRegistry, type Registry, type VerificationCheck } from './verification/registry';
import { selectChecks } from './verification/selection';
import { runChecks, executionEnvironment, nodeProcessAdapter } from './verification/runner';
import { changedPaths } from './verification/cli-git';
import { execFileSync } from 'node:child_process';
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
main().catch(error=>{console.error(error);process.exitCode=1;});
