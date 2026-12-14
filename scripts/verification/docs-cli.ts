import { readFileSync } from 'node:fs';
import { checkDocumentation, type DocsPolicy } from './docs';
import { checkFeatures } from './features';
import { loadRegistry } from './registry';
const policy=JSON.parse(readFileSync('scripts/verification/docs-policy.json','utf8')) as DocsPolicy;
const root = process.cwd();
const errors = [...checkDocumentation(root, policy), ...checkFeatures(root, policy, loadRegistry(root).checks)];
for(const error of errors)console.error(`${error.file}:${error.line??1} [${error.rule}] ${error.target??''}: ${error.message}`);
if(errors.length)process.exitCode=1;else console.log('Documentation consistency passed (offline references, spending import traceability, skill metadata, commands, and new-plan metadata).');
