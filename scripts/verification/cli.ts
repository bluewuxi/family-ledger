import { changedPaths } from './cli-git';
import { loadRegistry, validateRegistry, type Diagnostic, type Registry } from './registry';
import { completePathPlan, enrichPlan, presentPlan, selectChecks } from './selection';
import { runChecks } from './runner';

const messages = {
  usage: 'Supply one --feature ID, --requirement ID or --source repository path, optionally with --json.',
  'no-match': 'Check the exact ID or primary source path in the spending import catalog.',
  registry: 'Review the verification registry and effect audits with list.',
  feature: 'Review the spending import catalog and verify:docs diagnostics.',
};

function contextFailure(code: keyof typeof messages) {
  return {
    version: 1, mode: 'context', feature: null, contracts: [], requirements: [], checks: [],
    diagnostics: [{ code, message: messages[code] }],
  };
}

async function context(args: string[]) {
  // Keep even a missing audited helper out of the generic error formatter.
  let stage: 'registry' | 'feature' = 'registry';
  try {
    const { parseContextArgs, lookupContext } = await import('./context');
    const selector = parseContextArgs(args);
    if (!selector) return contextFailure('usage');
    const root = process.cwd();
    const registry = loadRegistry(root);
    if (validateRegistry(root, registry).length) return contextFailure('registry');

    stage = 'feature';
    const { feature } = (await import('./features')).loadPlanningFeature(root, registry.checks);
    if (!feature) return contextFailure('feature');
    return lookupContext(selector, feature, registry.checks) ?? contextFailure('no-match');
  } catch {
    return contextFailure(stage);
  }
}

async function main():Promise<void>{
  const args=process.argv.slice(2);if(args[0]==='--')args.shift();
  const mode = args.shift();
  if (mode === 'context') {
    const output = await context(args);
    console.log(JSON.stringify(output, null, 2));
    process.exitCode = output.feature === null ? 2 : 0;
    return;
  }
  let profile:string|undefined,base:string|undefined,task:string|undefined,changed=false,json=false;const ids:string[]=[];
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
      output = completePathPlan(output, paths, data.checks);
    }
    console.log(JSON.stringify({ ...presentPlan(output), diagnostics: errors }, null, 2));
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
