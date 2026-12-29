import { parseArguments } from './arguments';
import { inspectReadiness, type CodingClient, type DoctorDependencies } from './doctor';
import { inspectTask, readBriefFile, saveTask, startTask, type TaskBrief } from './handoff';
import { discoverNativeTool } from './tools';

async function main(): Promise<void> {
  const args = parseArguments(process.argv.slice(2)), root = process.cwd(), options = args.options;
  let result: unknown;
  if (args.command === 'doctor') {
    const dependencies: DoctorDependencies = {
      discoverTool: discoverNativeTool,
    };
    const report = await inspectReadiness(root, { client: (options.client?.[0] ?? 'generic') as CodingClient }, dependencies);
    process.exitCode = report.exitCode; result = report;
  } else {
    const id = options.id[0];
    if (args.command === 'task start') { startTask(root, id, { ownedPaths: options.path, contracts: options.contract }); result = { version: 1, status: 'started', id }; }
    else if (args.command === 'task save') { const saved = saveTask(root, id, readBriefFile(root, id, options.brief[0]) as TaskBrief); result = { version: saved.version, status: 'saved', id }; }
    else { const inspection = inspectTask(root, id); result = inspection; if (inspection.status === 'review-required') process.exitCode = 2; }
  }
  console.log(JSON.stringify(result, null, args.json ? undefined : 2));
}
main().catch(() => {
  // Files, subprocesses and user-authored JSON may contain private text. Never echo causes.
  console.error(JSON.stringify({ version: 1, status: 'blocked', message: 'Invalid command, record or local prerequisite. Review the coding environment runbook and task scope.' }));
  process.exitCode = 2;
});
