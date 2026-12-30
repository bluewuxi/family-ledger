import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArguments } from './arguments';
import { inspectReadiness, type CodingClient, type DoctorDependencies } from './doctor';
import { inspectTask, readBriefFile, saveTask, startTask, type TaskBrief } from './handoff';
import { discoverNativeTool } from './tools';

export async function executeCli(
  argv: string[],
  root = process.cwd(),
  dependencies: DoctorDependencies = { discoverTool: discoverNativeTool },
): Promise<{ exitCode: number; result: unknown; json: boolean }> {
  const args = parseArguments(argv), options = args.options;
  let exitCode = 0;
  let result: unknown;
  if (args.command === 'doctor') {
    const report = await inspectReadiness(root, { client: options.client[0] as CodingClient }, dependencies);
    exitCode = report.exitCode; result = report;
  } else {
    const id = options.id[0];
    if (args.command === 'task start') { startTask(root, id, { ownedPaths: options.path, contracts: options.contract }); result = { version: 1, status: 'started', id }; }
    else if (args.command === 'task save') { const saved = saveTask(root, id, readBriefFile(root, id, options.brief[0]) as TaskBrief); result = { version: saved.version, status: 'saved', id }; }
    else { const inspection = inspectTask(root, id); result = inspection; if (inspection.status === 'review-required') exitCode = 2; }
  }
  return { exitCode, result, json: args.json };
}

async function main(): Promise<void> {
  const { exitCode, result, json } = await executeCli(process.argv.slice(2));
  if (exitCode) process.exitCode = exitCode;
  console.log(JSON.stringify(result, null, json ? undefined : 2));
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main().catch(() => {
    // Files, subprocesses and user-authored JSON may contain private text. Never echo causes.
    console.error(JSON.stringify({ version: 1, status: 'blocked', message: 'Invalid command, record or local prerequisite. Review the coding environment runbook and task scope.' }));
    process.exitCode = 2;
  });
}
