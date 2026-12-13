import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkDocumentation, headingAnchors, type DocsPolicy } from './verification/docs';
const root=mkdtempSync(join(tmpdir(),'ledger docs fixtures '));
try {
  mkdirSync(join(root,'docs/plans'),{recursive:true});
  writeFileSync(join(root,'package.json'),JSON.stringify({scripts:{'verify:one':'tsx fixture.ts'}}));
  writeFileSync(join(root,'docs/My File.md'),'# Same\n# Same\n# **Bold** [Link](x)\n<a id="explicit"></a>\n```md\n# Not a heading\n```');
  const anchors=headingAnchors('# Same\n# Same\n# **Bold** [Link](x)');assert(anchors.has('same-1'));assert(anchors.has('bold-link'));
  const policy:DocsPolicy={maintained:['README.md'],legacyPlans:[],exceptions:[]};
  writeFileSync(join(root,'README.md'),'# Guide\n[good](docs/My%20File.md#same-1)\n[explicit](docs/My%20File.md#explicit)\n[ref][target]\n[target]: docs/My%20File.md#bold-link\n`pnpm exec tsx anything.ts`\n`pnpm verify:one`');
  assert.deepEqual(checkDocumentation(root,policy),[]);
  writeFileSync(join(root,'docs/plans/future.md'),'**Status:** Draft\n[contract](../../README.md)\n`pnpm verify:future`');
  assert.deepEqual(checkDocumentation(root,policy),[],'Draft plan future commands are not active commands');
  writeFileSync(join(root,'docs/history.md'),'`pnpm verify:historical`\n[old](gone.md)');
  assert.deepEqual(checkDocumentation(root,policy),[],'Historical documents outside maintained scope are not active requirements');
  writeFileSync(join(root,'docs/plans/future.md'),'No status or contract');assert(checkDocumentation(root,policy).some(d=>d.rule==='plan-status'));
  writeFileSync(join(root,'docs/plans/future.md'),'**Status:** Superseded\n[contract](../../README.md)');assert(checkDocumentation(root,policy).some(d=>d.rule==='plan-replacement'));
  writeFileSync(join(root,'docs/plans/future.md'),'**Status:** Draft\n[contract](../../README.md)');
  writeFileSync(join(root,'README.md'),'[bad](missing.md)\n[anchor](docs/My%20File.md#absent)\n[undefined][missing]\n`pnpm verify:removed`');
  assert.deepEqual(checkDocumentation(root,policy).map(d=>d.rule).sort(),['anchor','command','link','reference']);
  writeFileSync(join(root,'README.md'),'[shortcut]\n[shortcut]: missing.md\n`pnpm run verify:removed`');
  assert.deepEqual(checkDocumentation(root,policy).map(d=>d.rule).sort(),['command','link']);
  assert(checkDocumentation(root,{...policy,exceptions:[{file:'README.md',rule:'link',target:'never.md',reason:'fixture',removalCondition:'now'}]}).some(d=>d.rule==='unused-exception'));
  const repositoryPolicy=JSON.parse(readFileSync('scripts/verification/docs-policy.json','utf8')) as DocsPolicy;
  for(const name of ['ledger-workflow','brainstorming','writing-plans','systematic-debugging'])assert(repositoryPolicy.maintained.includes(`.agents/skills/${name}/SKILL.md`),'Repository skill must be covered by documentation checks');
  const skill='.agents/skills/example/SKILL.md',skillPolicy:DocsPolicy={maintained:[skill],legacyPlans:['docs/plans/future.md'],exceptions:[]};
  mkdirSync(join(root,'.agents/skills/example'),{recursive:true});
  const validSkill='---\nname: example\ndescription: >-\n  Explain a concrete task.\nmetadata:\n  short-description: Example\n---\n# Example\n[contract](../../../README.md)';
  writeFileSync(join(root,skill),validSkill);assert.deepEqual(checkDocumentation(root,skillPolicy),[],'Valid YAML metadata and relative skill links pass');
  writeFileSync(join(root,skill),validSkill.replaceAll('\n','\r\n'));assert.deepEqual(checkDocumentation(root,skillPolicy),[],'Windows line endings are supported');
  for(const content of ['# Missing metadata','---\nname: [\n---','---\n- example\n---','---\nnull\n---','---\nname: example\nname: example\ndescription: Task\n---','---\nname: other\ndescription: Task\n---','---\nname: example\n---','---\nname: example\ndescription: 42\n---','---\nname: example\ndescription: " "\n---',`---\nname: example\ndescription: ${'x'.repeat(1025)}\n---`]){
    writeFileSync(join(root,skill),content);assert(checkDocumentation(root,skillPolicy).some(d=>d.rule==='skill-metadata'),'Invalid discovery metadata must fail');
  }
  writeFileSync(join(root,skill),`${validSkill}\n[broken](missing.md)\n[anchor](../../../README.md#absent)`);
  assert.deepEqual(checkDocumentation(root,skillPolicy).map(d=>d.rule).sort(),['anchor','link'],'Skill body links and anchors are checked');
  rmSync(join(root,skill));assert(checkDocumentation(root,skillPolicy).some(d=>d.rule==='scope'),'Missing maintained skill must fail');
  console.log('Documentation checker fixtures passed.');
}finally{rmSync(root,{recursive:true,force:true});}
