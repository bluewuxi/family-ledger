import { changedPaths } from './cli-git';
import { loadRegistry, validateRegistry, type Diagnostic, type Registry } from './registry';
import { enrichPlan, selectChecks } from './selection';
import { runChecks } from './runner';
async function main():Promise<void>{
  const args=process.argv.slice(2);if(args[0]==='--')args.shift();
  const mode=args.shift();let profile:string|undefined,base:string|undefined,task:string|undefined,changed=false,json=false;const ids:string[]=[];
  while(args.length){const arg=args.shift();if(arg==='--json'){json=true;continue;}if(arg==='--changed'){changed=true;continue;}if(['--profile','--base','--check','--task'].includes(arg??'')){const value=args.shift();if(!value||value.startsWith('-'))throw new Error(`Missing value: ${arg}`);if(arg==='--profile'){if(profile)throw new Error('Repeated profile');profile=value;}if(arg==='--base'){if(base)throw new Error('Repeated base');base=value;}if(arg==='--task'){if(task)throw new Error('Repeated task');task=value;}if(arg==='--check')ids.push(value);continue;}throw new Error(`Unknown option: ${arg}`);}
  if(!['list','plan','run'].includes(mode??''))throw new Error('Use list, plan, or run.');
  if(task&&mode!=='run')throw new Error('Task evidence is only supported for run.');
  if(mode==='list'&&(profile||base||changed||ids.length)||mode==='run'&&(base||changed)||mode!=='list'&&!profile&&!ids.length&&!base&&!changed)throw new Error('Invalid selection for mode.');
  const root = process.cwd();
  const pathPlan = mode === 'plan' && (changed || !!base);
  let data: Registry;
  try {
    data = loadRegistry(root);
  } catch (error) {
    if (!pathPlan) throw error;
    throw new Error('Verification registry unavailable or invalid.', { cause: error });
  }
  let errors: Diagnostic[] = [];
  if (mode !== 'run') {
    try {
      errors = validateRegistry(root, data);
    } catch (error) {
      if (!pathPlan) throw error;
      // A failed audit read must not hide recommendations from a usable registry.
      errors = [{ rule: 'audit', file: 'registry', message: 'Unable to validate registry or read audited inputs.' }];
    }
  }
  if (mode === 'list') {
    console.log(JSON.stringify({ version: 1, checks: data.checks, diagnostics: errors }, null, 2));
    process.exitCode = errors.length ? 2 : 0;
    return;
  }
  const paths = pathPlan ? changedPaths(root, base) : undefined;
  let plan;
  try {
    plan = selectChecks({ checks: data.checks, profile, ids, paths });
  } catch (error) {
    if (!pathPlan || !errors.length) throw error;
    throw new Error('Cannot select checks from invalid registry.', { cause: error });
  }
  if (mode === 'plan') {
    let output = plan;
    if (paths) {
      const result = errors.length ? undefined : (await import('./features')).loadPlanningFeature(root, data.checks);
      if (result?.feature) output = enrichPlan(plan, paths, data.checks, result.feature);
      else {
        errors.push(...(result?.diagnostics ?? []));
        output = { ...plan, featureMatches: [] };
      }
    }
    console.log(JSON.stringify({ ...output, diagnostics: errors }, null, 2));
    process.exitCode = errors.length || output.unmappedPaths.length ? 2 : 0;
    return;
  }
  const controller=new AbortController();const abort=()=>controller.abort();process.once('SIGINT',abort);process.once('SIGTERM',abort);
  try {
    const result=await runChecks(root,plan,undefined,controller.signal,task?{task}:undefined);
    if(json)console.log(JSON.stringify(result));else {for(const check of result.results)console.log(`${check.status}: ${check.id} (${check.durationMs}ms)\n${check.output}`);for(const diagnostic of result.diagnostics)console.error(diagnostic);}
    process.exitCode=result.exitCode;
  }finally{process.removeListener('SIGINT',abort);process.removeListener('SIGTERM',abort);}
}
main().catch(error=>{const message=error instanceof Error?error.message:'Verification failed.';if(process.argv.includes('--json'))console.log(JSON.stringify({version:1,exitCode:2,diagnostics:[message],results:[]}));else console.error(message);process.exitCode=2;});
