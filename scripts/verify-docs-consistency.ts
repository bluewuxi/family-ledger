import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, renameSync, symlinkSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { checkDocumentation, headingAnchors, type DocsPolicy } from './verification/docs';
import { checkFeatures, loadPlanningFeature } from "./verification/features";
import { loadRegistry } from './verification/registry';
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
  const expectedSkills=['ledger-workflow','brainstorming','writing-plans','systematic-debugging','writing-specs','grill-me','verification-before-completion','requesting-code-review','sync-specs'];
  for(const name of expectedSkills)assert(repositoryPolicy.maintained.includes(`.agents/skills/${name}/SKILL.md`),`Repository skill must be covered by documentation checks: ${name}`);
  for(const doc of ['docs/specs/README.md','docs/templates/design-spec.md','docs/templates/product-spec.md','docs/operations/skill-maintenance.md'])assert(repositoryPolicy.maintained.includes(doc),`Maintained workflow document must be covered by documentation checks: ${doc}`);
  const assertProductSpecInventory=(policyToCheck:DocsPolicy,expected:string[])=>{
    for(const spec of expected){
      assert(policyToCheck.maintained.includes(spec),`Maintained product spec must be covered by maintained policy: ${spec}`);
      assert(policyToCheck.productSpecs?.includes(spec),`Converted product spec must be covered by productSpecs policy: ${spec}`);
    }
  };
  const expectedProductSpecs=['docs/specs/education-reserve.md','docs/specs/investment-overview.md','docs/specs/spending.md','docs/specs/ui-internationalization.md','docs/specs/market-data-and-snapshot-recovery.md'];
  assertProductSpecInventory(repositoryPolicy,expectedProductSpecs);
  const indexDoc='docs/specs/README.md',designTpl='docs/templates/design-spec.md',productTpl='docs/templates/product-spec.md',legacySpec='docs/specs/legacy.md',convertedSpec='docs/specs/converted.md';
  mkdirSync(join(root,'docs/specs'),{recursive:true});mkdirSync(join(root,'docs/templates'),{recursive:true});
  writeFileSync(join(root,legacySpec),'# Legacy\n\n## Rules\n\nGap: acceptance pending.\n');
  const validConvertedSpec='# Converted\n\n<a id="legacy-acceptance"></a>\n\n## Acceptance Criteria\n\n### Business Acceptance Criteria\n\n- Pass.\n\n### Applicable Global Acceptance Criteria\n\n- Global.\n';
  writeFileSync(join(root,convertedSpec),validConvertedSpec);
  writeFileSync(join(root,indexDoc),'# Index\n\n[legacy](legacy.md#rules)\n[converted](converted.md#acceptance-criteria)\n');
  const validDesignTpl='# Design\n\n**Status:** Draft\n\n## Objective\n## Scope and exclusions\n## Rules\n## Observable behavior\n## Acceptance Criteria\n### Functional Acceptance Criteria\n### Applicable Global Acceptance Criteria\n';
  const validProductTpl='# Product\n\n**Status:** Maintained\n\n## Objective\n## Scope and exclusions\n## Rules\n## Observable behavior\n## Acceptance Criteria\n### Business Acceptance Criteria\n### Applicable Global Acceptance Criteria\n';
  writeFileSync(join(root,designTpl),validDesignTpl);writeFileSync(join(root,productTpl),validProductTpl);
  const specPolicy:DocsPolicy={maintained:[indexDoc,designTpl,productTpl,legacySpec,convertedSpec],productSpecs:[convertedSpec],legacyPlans:['docs/plans/future.md'],exceptions:[]};
  assert.deepEqual(checkDocumentation(root,specPolicy),[],'Valid index, templates, legacy gap and converted product spec pass');
  writeFileSync(join(root,indexDoc),'# Index\n\n[removed](missing.md#rules)\n[broken](converted.md#absent)\n');
  assert.deepEqual(checkDocumentation(root,specPolicy).map(d=>d.rule).sort(),['anchor','link','spec-index-acceptance'],'Removed index target, broken fragment and missing acceptance link fail');
  writeFileSync(join(root,indexDoc),'# Index\n\n[legacy](legacy.md#rules)\n');
  assert(checkDocumentation(root,specPolicy).some(d=>d.rule==='spec-index-coverage'),'Missing registered product spec in index fails');
  writeFileSync(join(root,indexDoc),'# Index\n\n[legacy](legacy.md#rules)\n[converted](converted.md#legacy-acceptance)\n');
  assert(checkDocumentation(root,specPolicy).some(d=>d.rule==='spec-index-acceptance'),'Product spec index entry without acceptance-section link fails');
  writeFileSync(join(root,indexDoc),'# Index\n\n[legacy](legacy.md#rules)\n[converted](converted.md#acceptance-criteria)\n');
  assert(checkDocumentation(root,{...specPolicy,maintained:[indexDoc,designTpl,productTpl,legacySpec]}).some(d=>d.rule==='product-spec-scope'),'Product spec omitted from maintained fails');
  writeFileSync(join(root,designTpl),validDesignTpl.replace('**Status:** Draft\n\n',''));
  assert(checkDocumentation(root,specPolicy).some(d=>d.rule==='template-metadata'),'Design template missing Status fails');
  writeFileSync(join(root,designTpl),'# Design\n\n**Status:** Draft\n\n## Objective\n');
  assert(checkDocumentation(root,specPolicy).some(d=>d.rule==='template-section'),'Missing design template sections fail');
  writeFileSync(join(root,designTpl),validDesignTpl);
  writeFileSync(join(root,productTpl),validProductTpl.replace('**Status:** Maintained\n\n',''));
  assert(checkDocumentation(root,specPolicy).some(d=>d.rule==='template-metadata'),'Product template missing Status fails');
  writeFileSync(join(root,productTpl),'# Product\n\n**Status:** Maintained\n\n## Objective\n## Scope and exclusions\n## Rules\n## Observable behavior\n## Acceptance Criteria\n### Applicable Global Acceptance Criteria\n');
  assert(checkDocumentation(root,specPolicy).some(d=>d.rule==='template-section'),'Missing product template business acceptance subsection fails');
  writeFileSync(join(root,productTpl),validProductTpl);
  writeFileSync(join(root,convertedSpec),'# Converted\n\n## Acceptance Criteria\n\n### Business Acceptance Criteria\n\nGap: pending.\n\n<a id="applicable-global-acceptance-criteria"></a>\n');
  assert(checkDocumentation(root,specPolicy).some(d=>d.rule==='product-spec-acceptance'),'HTML anchor alone must not satisfy missing Applicable Global Acceptance Criteria heading');
  writeFileSync(join(root,convertedSpec),'# Converted\n\n## Acceptance Criteria\n\n### Applicable Global Acceptance Criteria\n\n- Global.\n\n## Business Acceptance Criteria\n\n- Promoted H2.\n');
  assert(checkDocumentation(root,specPolicy).some(d=>d.rule==='product-spec-acceptance'),'Promoted H2 Business Acceptance Criteria outside H3 subsection fails');
  writeFileSync(join(root,convertedSpec),'# Converted\n\n## Other\n\n### Business Acceptance Criteria\n\n- Misplaced.\n\n## Acceptance Criteria\n\n### Applicable Global Acceptance Criteria\n\n- Global.\n');
  assert(checkDocumentation(root,specPolicy).some(d=>d.rule==='product-spec-acceptance'),'Misplaced H3 Business Acceptance Criteria outside Acceptance Criteria fails');
  writeFileSync(join(root,convertedSpec),validConvertedSpec);
  const newDomain='docs/specs/new-domain.md';
  writeFileSync(join(root,newDomain),validConvertedSpec);
  const indexedWithNew='# Index\n\n## Maintained product specifications\n\n[converted](converted.md#acceptance-criteria)\n[new](new-domain.md#acceptance-criteria)\n\n## Historical\n\n[legacy](legacy.md#rules)\n';
  writeFileSync(join(root,indexDoc),indexedWithNew);
  const expandedPolicy:DocsPolicy={...specPolicy,maintained:[...specPolicy.maintained,newDomain],productSpecs:[...specPolicy.productSpecs!,newDomain]};
  assert.deepEqual(checkDocumentation(root,expandedPolicy),[],'New product domain registered in index, acceptance link and both policy lists passes');
  assertProductSpecInventory(expandedPolicy,[convertedSpec,newDomain]);
  assert.throws(()=>assertProductSpecInventory({...expandedPolicy,productSpecs:specPolicy.productSpecs},[convertedSpec,newDomain]),'Expanded inventory assertion catches missing productSpecs');
  assert.throws(()=>assertProductSpecInventory({...expandedPolicy,maintained:specPolicy.maintained},[convertedSpec,newDomain]),'Expanded inventory assertion catches missing maintained');
  assert(checkDocumentation(root,{...expandedPolicy,maintained:specPolicy.maintained}).some(d=>d.rule==='product-spec-scope'),'New product domain omitted from maintained fails');
  assert(checkDocumentation(root,{...expandedPolicy,productSpecs:specPolicy.productSpecs}).some(d=>d.rule==='product-spec-registration'),'New product domain indexed in Maintained product specifications but omitted from productSpecs fails');
  writeFileSync(join(root,newDomain),'# New\n\n## Acceptance Criteria\n\n### Business Acceptance Criteria\n\n- Pass.\n');
  assert(checkDocumentation(root,{...expandedPolicy,productSpecs:specPolicy.productSpecs}).some(d=>d.rule==='product-spec-registration'),'Invalid new product domain cannot escape validation by omitting productSpecs');
  writeFileSync(join(root,newDomain),validConvertedSpec);
  writeFileSync(join(root,indexDoc),'# Index\n\n[legacy](legacy.md#rules)\n[converted](converted.md#acceptance-criteria)\n');
  assert(checkDocumentation(root,expandedPolicy).some(d=>d.rule==='spec-index-coverage'),'New product domain omitted from index fails');
  rmSync(join(root,newDomain));
  const skill='.agents/skills/example/SKILL.md',skillPolicy:DocsPolicy={maintained:[skill],legacyPlans:['docs/plans/future.md'],exceptions:[]};
  mkdirSync(join(root,'.agents/skills/example'),{recursive:true});
  const validSkill='---\nname: example\ndescription: >-\n  Explain a concrete task.\nmetadata:\n  short-description: Example\n---\n# Example\n[contract](../../../README.md)';
  writeFileSync(join(root,skill),validSkill);assert.deepEqual(checkDocumentation(root,skillPolicy),[],'Valid YAML metadata and relative skill links pass');
  assert(checkDocumentation(root,{maintained:[],legacyPlans:['docs/plans/future.md'],exceptions:[]}).some(d=>d.rule==='skill-scope'),'Repository skill omitted from docs policy must fail');
  writeFileSync(join(root,skill),validSkill.replaceAll('\n','\r\n'));assert.deepEqual(checkDocumentation(root,skillPolicy),[],'Windows line endings are supported');
  for(const content of ['# Missing metadata','---\nname: [\n---','---\n- example\n---','---\nnull\n---','---\nname: example\nname: example\ndescription: Task\n---','---\nname: other\ndescription: Task\n---','---\nname: example\n---','---\nname: example\ndescription: 42\n---','---\nname: example\ndescription: " "\n---',`---\nname: example\ndescription: ${'x'.repeat(1025)}\n---`]){
    writeFileSync(join(root,skill),content);assert(checkDocumentation(root,skillPolicy).some(d=>d.rule==='skill-metadata'),'Invalid discovery metadata must fail');
  }
  writeFileSync(join(root,skill),`${validSkill}\n[broken](missing.md)\n[anchor](../../../README.md#absent)`);
  assert.deepEqual(checkDocumentation(root,skillPolicy).map(d=>d.rule).sort(),['anchor','link'],'Skill body links and anchors are checked');
  rmSync(join(root,skill));assert(checkDocumentation(root,skillPolicy).some(d=>d.rule==='scope'),'Missing maintained skill must fail');
  pilotFixtures(root);
  pilotInventory();
  console.log('Documentation checker fixtures passed.');
}finally{rmSync(root,{recursive:true,force:true});}

function pilotFixtures(root: string) {
  const spec = 'docs/specs/spending.md', doc = 'docs/guide.md', source = 'apps/api/src/parser.ts';
  const local = 'scripts/verify-local.ts', db = 'scripts/verify-db.ts', web = 'apps/web/verify-interface-workflows.ts';
  const checks = [
    { id: 'verify:spending', entryPoints: [local], effect: 'local-fixture' },
    { id: 'verify:spending-db', entryPoints: [db], effect: 'disposable-db' },
    { id: 'file:' + web, entryPoints: [web], effect: 'local-fixture' },
  ] satisfies Parameters<typeof checkFeatures>[2];
  const policy = { maintained: [spec, doc], legacyPlans: [], exceptions: [] };
  const id = 'SPEND-DATE-001', manual = 'SPEND-CHOICE-001';
  const declaration = '<a id="spend-date-001"></a>\n**SPEND-DATE-001** Store 1 February.';
  const choice = '<a id="spend-choice-001"></a>\n**SPEND-CHOICE-001** Skip initially.';
  const marker = '// Covers: ' + id + '\n';
  const put = (path: string, text: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  put(doc, '# Guide');
  put(source, 'throw new Error("Do not execute");');
  for (const path of [local, db, web]) put(path, marker + 'throw new Error("Do not execute");');
  const rule = { id, sources: [source], checks: checks.map(c => c.id) };
  const interaction = { id: manual, sources: [source], checks: [], manual: doc + '#guide' };
  const feature = { id: 'spending-import', spec, contracts: [doc + '#guide'], requirements: [rule, interaction] };
  const catalog = { version: 1, features: [feature] };
  const run = (data: unknown = catalog) => checkFeatures(root, policy, checks, data);
  const withRule = (patch: object) => run({ ...catalog, features: [{ ...feature, requirements: [{ ...rule, ...patch }, interaction] }] });
  const setSpec = (body: string) => put(spec, 'Untagged rule.\n\n' + body + '\n\n' + choice);
  setSpec(declaration);
  assert.deepEqual(run(), []);
  setSpec(declaration.replace('1 February', '2026-02-01'));
  assert.deepEqual(run(), [], 'Example wording requires semantic review');
  for (const body of ['', declaration.replace('date-', 'wrong-'), declaration + '\n' + declaration,
    '~~~md\n' + declaration + '\n~~~', declaration.replace('** ', '**\n'), declaration.replaceAll('001', '002')]) {
    setSpec(body);
    assert.ok(run().length, 'Missing, retired, malformed or repeated declaration');
  }
  setSpec(declaration);
  for (const data of [null, { ...catalog, version: 2 }, { ...catalog, extra: true },
    { ...catalog, features: [feature, feature] }, { ...catalog, features: [{ ...feature, contracts: [doc + '#absent'] }] },
    { ...catalog, features: [{ ...feature, requirements: [rule, rule] }] }]) assert.ok(run(data).length);
  for (const patch of [{ id: 'SPEND-A-000' }, { checks: [] }, { checks: ['unknown'] }, { checks: [checks[0].id, checks[0].id] },
    { manual: doc + '#missing' }, { manual: 1 }, { sources: [] }, { sources: [source, source] }, { unexpected: true }])
    assert.ok(withRule(patch).length);
  // Make the unsafe paths resolve to real files so existence alone cannot reject them.
  put('apps/api/src/private/data.ts', '');
  put('apps/api/src/.env.ts', '');
  put('apps/api/src/[ab].ts', '');
  put('apps/api/parser.ts', '');
  put('scripts/private/verify-local.ts', marker);
  const unsafe = [{ ...checks[0], entryPoints: ['scripts/private/verify-local.ts'] }, ...checks.slice(1)];
  assert.ok(checkFeatures(root, policy, unsafe, catalog).length);
  for (const path of ['apps/api/src/private/data.ts', 'apps/api/src/*.ts', 'apps/api/src/../parser.ts',
    'apps/api/src/[ab].ts', 'apps/api/src/.env.ts', '/absolute.ts', 'scripts/verify-local.ts', 'C:\\private.ts']) {
    const errors = withRule({ sources: [path] });
    assert.equal(errors[0]?.target, id);
    assert.ok(!JSON.stringify(errors).includes(path));
  }
  const moved = 'apps/api/src/renamed.ts';
  renameSync(join(root, source), join(root, moved));
  assert.equal(run()[0]?.target, id);
  assert.deepEqual(run({ ...catalog, features: [{ ...feature, requirements: feature.requirements.map(r => ({ ...r, sources: [moved] })) }] }), []);
  renameSync(join(root, moved), join(root, source));
  const link = 'apps/web/src/linked';
  mkdirSync(join(root, 'apps/web/src'), { recursive: true });
  try {
    symlinkSync(join(root, 'apps/api/src'), join(root, link), 'junction');
    assert.ok(withRule({ sources: [link + '/parser.ts'] }).length);
  } catch (error) {
    if (!['EPERM', 'ENOTSUP', 'EACCES'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error;
    console.warn('Linked path fixture unavailable on this platform.');
  }
  const orphan = withRule({ checks: rule.checks.slice(0, 2) });
  assert.equal(orphan[0]?.file, web, 'Detect a marker after the last mapping to a fixture is removed');
  assert.equal(orphan[0]?.target, id);
  for (const text of ['', marker + '// Covers: ' + manual, marker + marker, marker.replace('Covers', 'covers')]) {
    put(local, text);
    assert.ok(run().length, 'Reject missing, unrelated or repeated markers');
  }
}

// Keep an independent inventory so deleting a declaration and its catalog row
// together cannot silently shrink the real pilot.
function pilotInventory() {
  const expected = 'ACCESS AMOUNT CANCEL CHOICE COMMIT DATE DUP PARSE PREVIEW RECOVERY UNDO VERSION'
    .split(' ').map(area => 'SPEND-' + area + '-001');
  const root = process.cwd();
  const result = loadPlanningFeature(root, loadRegistry(root).checks);
  assert.ok(result.feature, 'Real spending pilot must validate');
  assert.deepEqual(result.feature.requirements.map(rule => rule.id).sort(), expected);
}
