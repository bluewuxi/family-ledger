import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { parse } from 'yaml';
import { filesBelow, readScripts, safePath, type Diagnostic } from './registry';
export interface DocsPolicy { maintained:string[]; productSpecs?:string[]; legacyPlans:string[]; exceptions:{file:string;rule:string;target:string;reason:string;removalCondition:string}[] }
export function stripFences(text:string):string {
  let fence='';return text.split('\n').map(line=>{const match=line.match(/^\s*(`{3,}|~{3,})/);if(match){if(!fence)fence=match[1][0];else if(match[1][0]===fence)fence='';return '';}return fence?'':line;}).join('\n');
}
function headingSlug(raw:string):string{
  return raw.replace(/!\[[^\]]*\]\([^)]*\)/g,'').replace(/\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/<[^>]*>/g,'').replace(/[`*_~]/g,'').trim().toLowerCase().replace(/[^\p{L}\p{N}_\-\s]/gu,'').replace(/\s/g,'-');
}
function markdownHeadings(text:string):{level:number;slug:string}[]{
  const headings:{level:number;slug:string}[]=[];
  for(const match of stripFences(text).matchAll(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/gm)){
    headings.push({level:match[1].length,slug:headingSlug(match[2])});
  }
  return headings;
}
function acceptanceSubsections(headings:{level:number;slug:string}[]):Set<string>|null{
  const start=headings.findIndex(h=>h.level===2&&h.slug==='acceptance-criteria');
  if(start<0)return null;
  const subs=new Set<string>();
  for(let i=start+1;i<headings.length;i++){
    if(headings[i].level<=2)break;
    if(headings[i].level===3)subs.add(headings[i].slug);
  }
  return subs;
}
export function headingAnchors(text:string):Set<string>{
  const anchors=new Set<string>(),counts=new Map<string,number>();
  for(const {slug} of markdownHeadings(text)){
    let n=counts.get(slug)??0;while(anchors.has(n?`${slug}-${n}`:slug))n++;counts.set(slug,n+1);anchors.add(n?`${slug}-${n}`:slug);
  }
  for(const m of stripFences(text).matchAll(/<(?:a|[a-z][a-z0-9]*)\b[^>]*\b(?:id|name)=["']([^"']+)["'][^>]*>/gi))anchors.add(m[1]);
  return anchors;
}
export function checkDocumentation(root:string,policy:DocsPolicy):Diagnostic[]{
  const diagnostics:Diagnostic[]=[];const add=(rule:string,file:string,line:number,target:string,message:string)=>diagnostics.push({rule,file,line,target,message});
  const scripts=readScripts(root), maintained=new Set(policy.maintained);
  for(const file of policy.maintained){
    if(!safePath(root,file)||!existsSync(join(root,file))){add('scope',file,1,file,'Maintained document does not exist.');continue;}
    const original=readFileSync(join(root,file),'utf8'),text=stripFences(original),refs=new Map<string,string>();
    const skillName=file.match(/^\.agents\/skills\/([^/]+)\/SKILL\.md$/)?.[1];
    if(skillName){
      const frontmatter=original.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
      if(!frontmatter)add('skill-metadata',file,1,'frontmatter','Skill needs YAML frontmatter with name and description.');
      else try {
        const metadata:unknown=parse(frontmatter[1]);
        if(!metadata||typeof metadata!=='object'||Array.isArray(metadata))throw new Error('Expected metadata mapping');
        const {name,description}=metadata as Record<string,unknown>;
        if(typeof name!=='string'||name!==skillName||name.length>64||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name))add('skill-metadata',file,1,'name','Skill name must match its directory and use lowercase letters, digits and single hyphens (maximum 64 characters).');
        if(typeof description!=='string'||!description.trim()||description.length>1024||/[<>]/.test(description))add('skill-metadata',file,1,'description','Skill description must be nonempty text without angle brackets (maximum 1024 characters).');
      }catch{add('skill-metadata',file,1,'frontmatter','Invalid skill YAML metadata.');}
    }
    if(file==='docs/templates/design-spec.md'||file==='docs/templates/product-spec.md'){
      if(!/^\*\*Status:\*\*\s*\S/m.test(text))add('template-metadata',file,1,'Status','Specification template is missing a required Status field.');
      const headings=markdownHeadings(original),h2=new Set(headings.filter(h=>h.level===2).map(h=>h.slug));
      for(const req of ['objective','scope-and-exclusions','rules','observable-behavior','acceptance-criteria']){
        if(!h2.has(req))add('template-section',file,1,req,'Specification template is missing a required H2 section heading.');
      }
      const subs=acceptanceSubsections(headings);
      if(!subs||!subs.has('applicable-global-acceptance-criteria'))add('template-section',file,1,'applicable-global-acceptance-criteria','Specification template is missing H3 Applicable Global Acceptance Criteria under Acceptance Criteria.');
      const hasPrimary=!!subs&&(file==='docs/templates/product-spec.md'?subs.has('business-acceptance-criteria'):(subs.has('functional-acceptance-criteria')||subs.has('business-acceptance-criteria')));
      if(!hasPrimary)add('template-section',file,1,'primary-acceptance-criteria','Specification template is missing its H3 functional or business acceptance subsection under Acceptance Criteria.');
    }
    for(const m of text.matchAll(/^\s{0,3}\[([^\]]+)\]:\s*<?([^\s>]+)>?/gm))refs.set(m[1].trim().toLowerCase(),m[2]);
    const links:{target:string;index:number}[]=[];
    for(const m of text.matchAll(/!?\[[^\]\n]*\]\(<?([^\s)>]+)>?(?:\s+["'][^\n]*["'])?\)/g))links.push({target:m[1],index:m.index!});
    for(const m of text.matchAll(/!?\[([^\]\n]+)\]\[([^\]\n]*)\]/g)){
      const label=(m[2]||m[1]).trim().toLowerCase(),target=refs.get(label);
      if(target)links.push({target,index:m.index!});else add('reference',file,text.slice(0,m.index).split('\n').length,label,'Undefined reference link.');
    }
    for(const m of text.matchAll(/!?\[([^\]\n]+)\](?![[(:])/g)){
      const before=text.slice(Math.max(0,m.index!-1),m.index);
      if(before===']')continue;
      const target=refs.get(m[1].trim().toLowerCase());if(target)links.push({target,index:m.index!});
    }
    for(const link of links){
      if(/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(link.target))continue;
      const line=text.slice(0,link.index).split('\n').length;
      try {
        const [encodedPath,encodedFragment]=link.target.split('#'),path=decodeURIComponent(encodedPath).replaceAll('\\','/');
        const target=path?relative(root,resolve(root,dirname(file),path)).replaceAll('\\','/'):file;
        if(!safePath(root,target)||!existsSync(join(root,target))){add('link',file,line,link.target,'Missing or unsafe relative link.');continue;}
        if(encodedFragment&&/\.md$/i.test(target)&&!headingAnchors(readFileSync(join(root,target),'utf8')).has(decodeURIComponent(encodedFragment)))add('anchor',file,line,link.target,'Missing heading or HTML anchor.');
      }catch{add('link',file,line,link.target,'Invalid encoded link.');}
    }
    // Only explicit root script invocations are checked; exec/built-ins/filter calls are not root aliases.
    const builtins=new Set(['exec','install','add','remove','update','run','dlx','config','list','why','--filter','-r']);
    let commandFence='';
    const commandText=original.split('\n').map(line=>{
      const marker=line.match(/^\s*(`{3,}|~{3,})/);
      if(marker){commandFence=commandFence?'':marker[1][0];return '';}
      if(commandFence)return line;
      return [...line.matchAll(/`([^`]+)`/g)].map(match=>match[1]).join(' ');
    }).join('\n');
    for(const m of commandText.matchAll(/\b(?:corepack\s+)?pnpm\s+(?:run\s+)?([a-z][a-z\d:_-]*|--filter|-r)\b/g)){
      const name=m[1];if(builtins.has(name)||name in scripts)continue;
      add('command',file,commandText.slice(0,m.index).split('\n').length,name,'Unknown root package script.');
    }
    if(file==='docs/specs/README.md'&&policy.productSpecs?.length){
      const productSpecs=new Set(policy.productSpecs);
      const indexedTargets=new Set<string>(),indexedAcceptance=new Set<string>();
      const maintainedSection=text.match(/^##\s+Maintained product specifications\b[\s\S]*?(?=\r?\n##\s|(?![\s\S]))/m)?.[0]??'';
      const maintainedSectionTargets=new Set<string>();
      for(const m of maintainedSection.matchAll(/!?\[[^\]\n]*\]\(<?([^\s)>]+)>?(?:\s+["'][^\n]*["'])?\)/g)){
        if(/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(m[1]))continue;
        try {
          const [encodedPath]=m[1].split('#'),path=decodeURIComponent(encodedPath).replaceAll('\\','/');
          const target=path?relative(root,resolve(root,dirname(file),path)).replaceAll('\\','/'):file;
          if(/^docs\/specs\/(?!README\.md$)(?!\d{4}-\d{2}-\d{2}-)[^/]+\.md$/.test(target))maintainedSectionTargets.add(target);
        }catch{/* invalid links already reported above */}
      }
      for(const link of links){
        if(/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(link.target))continue;
        try {
          const [encodedPath,encodedFragment]=link.target.split('#'),path=decodeURIComponent(encodedPath).replaceAll('\\','/');
          const target=path?relative(root,resolve(root,dirname(file),path)).replaceAll('\\','/'):file;
          const fragment=encodedFragment?decodeURIComponent(encodedFragment):'';
          indexedTargets.add(target);
          if(['acceptance-criteria','business-acceptance-criteria','applicable-global-acceptance-criteria'].includes(fragment))indexedAcceptance.add(target);
        }catch{/* invalid links already reported above */}
      }
      for(const target of maintainedSectionTargets){
        if(!productSpecs.has(target))add('product-spec-registration',file,1,target,'Maintained product specification in index must also be registered in productSpecs policy.');
      }
      for(const spec of policy.productSpecs){
        if(!indexedTargets.has(spec))add('spec-index-coverage',file,1,spec,'Specification index is missing a registered product specification.');
        else if(!indexedAcceptance.has(spec))add('spec-index-acceptance',file,1,`${spec}#acceptance-criteria`,'Specification index is missing an acceptance-section link for a registered product specification.');
      }
    }
  }
  for(const spec of policy.productSpecs??[]){
    if(!maintained.has(spec))add('product-spec-scope',spec,1,spec,'Registered product specification must also be listed in maintained documentation policy.');
    if(!safePath(root,spec)||!existsSync(join(root,spec))){add('product-spec-scope',spec,1,spec,'Registered product specification does not exist.');continue;}
    const subs=acceptanceSubsections(markdownHeadings(readFileSync(join(root,spec),'utf8')));
    if(!subs)add('product-spec-acceptance',spec,1,'acceptance-criteria','Converted product specification is missing H2 Acceptance Criteria heading.');
    else {
      if(!subs.has('business-acceptance-criteria'))add('product-spec-acceptance',spec,1,'business-acceptance-criteria','Converted product specification is missing H3 Business Acceptance Criteria under Acceptance Criteria.');
      if(!subs.has('applicable-global-acceptance-criteria'))add('product-spec-acceptance',spec,1,'applicable-global-acceptance-criteria','Converted product specification is missing H3 Applicable Global Acceptance Criteria under Acceptance Criteria.');
    }
  }
  for(const file of filesBelow(root,'.agents/skills').filter(p=>/^\.agents\/skills\/[^/]+\/SKILL\.md$/.test(p))){
    if(!maintained.has(file))add('skill-scope',file,1,file,'Repository skill is missing from maintained documentation policy.');
  }
  for(const file of filesBelow(root,'docs/plans').filter(p=>p.endsWith('.md')&&!policy.legacyPlans.includes(p))){
    const text=readFileSync(join(root,file),'utf8');
    if(!/\*\*Status:\*\*\s*(?:Draft|Approved|Implemented|Superseded)\b/.test(text))add('plan-status',file,1,'Status','New plan needs an explicit status.');
    const links=[...text.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)].map(m=>relative(root,resolve(root,dirname(file),m[1])).replaceAll('\\','/'));
    if(!links.some(p=>maintained.has(p)))add('plan-contract',file,1,'contracts','New plan must link a maintained governing contract.');
    if(/\*\*Status:\*\*\s*Superseded\b/.test(text)&&!/\*\*Replacement:\*\*\s*\[[^\]]+\]\([^)]+\)/.test(text))add('plan-replacement',file,1,'Replacement','Superseded plan needs an explicit replacement link.');
  }
  const used=new Set<number>();
  const output=diagnostics.filter(d=>{const i=policy.exceptions.findIndex(e=>e.file===d.file&&e.rule===d.rule&&e.target===d.target&&e.reason&&e.removalCondition);if(i<0)return true;used.add(i);return false;});
  policy.exceptions.forEach((e,i)=>{if(!used.has(i))output.push({rule:'unused-exception',file:e.file,target:e.target,message:'Remove an unused or invalid documentation exception.'});});
  return output;
}
