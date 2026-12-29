import { readFileSync } from 'node:fs';
import assert from "node:assert/strict";
import { build } from "esbuild";
import { createRequire } from "node:module";
for (const file of ['pages/AccountsPage.tsx','pages/InstrumentsPage.tsx','pages/TransactionsPage.tsx','pages/SettingsPage.tsx','components/ConfirmationDialog.tsx','components/investments/InvestmentGroupEditor.tsx']) assert(!/Language(?:Switch|Menu)/.test(readFileSync('apps/web/src/'+file,'utf8')), 'Ordinary overlays must have no language entry: '+file);
const require = createRequire(new URL("./package.json", import.meta.url));
const source = `
import { lazySection } from "./apps/web/src/components/lazySection";
import { renderToReadableStream } from "react-dom/server";
const Unavailable = lazySection(async () => { throw new Error("private-chunk-marker"); });
export async function renderMissingChunk() {
  const stream = await renderToReadableStream(<LanguageProvider><main>Shell<Unavailable /></main></LanguageProvider>);
  await stream.allReady;
  return new Response(stream).text();
}
import React from 'react'; import {renderToStaticMarkup} from 'react-dom/server'; import {MemoryRouter} from 'react-router-dom'; import {LanguageProvider} from './apps/web/src/i18n/LanguageProvider'; import {initializeI18n,setUiLanguage} from './apps/web/src/i18n/instance'; import {LoginPage} from './apps/web/src/pages/LoginPage'; import {ForgotPasswordPage} from './apps/web/src/pages/ForgotPasswordPage'; import {LoadingState} from './apps/web/src/components/LoadingState'; import {PaginationControls} from './apps/web/src/components/PaginationControls'; export {initializeI18n,setUiLanguage}; export function render(){return renderToStaticMarkup(<LanguageProvider><MemoryRouter><LoginPage/><ForgotPasswordPage/><LoadingState/><PaginationControls pagination={{total:45,limit:20,offset:20,hasMore:true}} loading={false} onPageChange={()=>{throw Error('Unexpected page change')}}/></MemoryRouter></LanguageProvider>);}`;
const bundle = await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'node',format:'cjs',jsx:'automatic',define:{'import.meta.env':JSON.stringify({DEV:true})},external:['react','react/jsx-runtime','react-dom/server','react-router-dom']});
const module = {exports:{} as {initializeI18n:()=>Promise<void>;setUiLanguage:(value:'en'|'zh-CN')=>Promise<void>;render:()=>string;renderMissingChunk:()=>Promise<string>}};
let requests=0;
new Function('module','exports','require','window','fetch',bundle.outputFiles[0].text)(module,module.exports,require,{location:{hostname:'localhost'},localStorage:{getItem:()=> 'en',setItem:()=>{}}},()=>{requests++;throw Error('Unexpected request');});
await module.exports.initializeI18n();
let html=module.exports.render();assert(html.includes('Log in'),'Stored English must render complete login');assert(html.includes('Contact an administrator'));assert(html.includes('Page 2 of 3'));assert(!html.includes('请输入密码'));assert(html.includes('class="language-menu'), 'Standalone auth must expose the lightweight language menu');assert(!html.includes('aria-pressed'), 'Language choices must use a menu or native select, not permanent toggle buttons');
await module.exports.setUiLanguage('zh-CN');html=module.exports.render();assert(html.includes('登录'));assert(html.includes('第 2 / 3 页'));assert.equal(requests,0);
console.log('Real React server-rendered bilingual auth/shared surfaces, stored-English first render and zero transport passed; browser state/focus acceptance remains separate');

// Stateful hook fixtures exercise the real event handlers with no browser or live transport.
import { i18n } from "./src/i18n/instance";
import { ApiClientError } from "./src/lib/apiClient";
import { AuthClientError } from "./src/lib/authClient";
import type { UiLanguage } from "./src/i18n/language";
type ElementNode={type:unknown;props:Record<string,unknown>};
const nodes=(node:unknown):ElementNode[]=>Array.isArray(node)?node.flatMap(nodes):node&&typeof node==='object'&&'props' in node?[node as ElementNode,...nodes((node as ElementNode).props.children),...nodes((node as ElementNode).props.footer)]:[];
async function harness(entry:string, exportName:string, dependencies:Record<string,unknown>={}) {
  let language:UiLanguage='en',si=0,ri=0;
  const states:unknown[]=[],refs:Array<{current:unknown}>=[],effects:Array<()=>unknown>=[];
  const react={...require('react'),useState:(initial:unknown)=>{const i=si++;if(!(i in states))states[i]=typeof initial==='function'?(initial as ()=>unknown)():initial;return [states[i],(next:unknown)=>{states[i]=typeof next==='function'?(next as (previous:unknown)=>unknown)(states[i]):next;}];},useRef:(initial:unknown)=>refs[ri++]??={current:initial},useEffect:(effect:()=>unknown)=>{effects.push(effect);},useMemo:(factory:()=>unknown)=>factory(),useId:()=> 'fixture-id'};
  const external=['./apiClient','react','react/jsx-runtime','react-i18next','react-router-dom','*/i18n/LanguageProvider','*/lib/apiClient','*/lib/authClient','*/lib/authContext','*/lib/useWorkflowDeparture','*/components/LanguageMenu','../LanguageMenu','../ConfirmationDialog','../Drawer',...Object.keys(dependencies)];
  const result=await build({entryPoints:[entry],bundle:true,write:false,platform:'node',format:'cjs',jsx:'automatic',define:{'import.meta.env':JSON.stringify({DEV:false})},external});
  const mod={exports:{} as Record<string,(props:Record<string,unknown>)=>ElementNode>};
  new Function('module','exports','require',result.outputFiles[0].text)(mod,mod.exports,(name:string)=> {
    if(name in dependencies)return dependencies[name];
    if(name==='react')return react;
    if(name==='react-i18next')return {useTranslation:(namespace:import('i18next').Namespace)=>({t:i18n.getFixedT(language,namespace)})};
    if(name.endsWith('/i18n/LanguageProvider'))return {useUiLanguage:()=>({language})};
    if(name.endsWith('/apiClient'))return dependencies['../lib/apiClient']??{ApiClientError};
    if(name.endsWith('/lib/authClient'))return {AuthClientError};
    if(name.endsWith('/LanguageMenu'))return {LanguageMenu:'language-menu'};
    if(name==='../Drawer')return {Drawer:'drawer'};
    if(name==='../ConfirmationDialog')return {ConfirmationDialog:'confirmation'};
    if(name.endsWith('/lib/useWorkflowDeparture'))return {useWorkflowDeparture:()=>{}};
    if(name==='react-router-dom')return {Link:'a',useNavigate:()=>()=>{},useSearchParams:()=>[new URLSearchParams('logoutUnconfirmed=1&passwordChanged=1')]};
    return require(name);
  });
  return {render:(props:Record<string,unknown>={})=>{si=ri=0;return mod.exports[exportName](props);},invoke:(component:(props:Record<string,unknown>)=>ElementNode,props:Record<string,unknown>={})=>{si=ri=0;return component(props);},switch:(value:UiLanguage)=>{language=value;},mount:()=>{const pending=effects.splice(0);return pending.map(effect=>effect());},states,refs};
}
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
const click=(node:ElementNode)=>{(node.props.onClick as ()=>void)();};
const submit=(tree:ElementNode)=>{(nodes(tree).find(n=>n.type==='form')!.props.onSubmit as (event:unknown)=>void)({preventDefault:()=>{},currentTarget:{elements:{namedItem:()=>({validity:{typeMismatch:false,valid:true}})}}});};
const input=(tree:ElementNode,index:number,value:string)=>{(nodes(tree).filter(n=>n.type==='input')[index].props.onChange as (event:unknown)=>void)({target:{value}});};
const groupId='00000000-0000-4000-8000-000000000003',memberId='00000000-0000-4000-8000-000000000001';
for(const [status,code,keyText] of [[400,'VALIDATION_ERROR','Check the group name'],[403,'FORBIDDEN','You do not have access'],[404,'NOT_FOUND','no longer exists'],[409,'CONFLICT','Reload and review'],[503,'DEPENDENCY_UNAVAILABLE','result is unknown'],[0,'transport','result is unknown']] as const) {
  const calls:Array<{path:string;method:string;body:unknown}>=[];
  let reject!:(error:unknown)=>void;
  const h=await harness('apps/web/src/components/investments/InvestmentGroupEditor.tsx','InvestmentGroupEditor',{
    '../lib/apiClient':{ApiClientError,apiRequest:(path:string,options:{method:string;body:unknown})=>{calls.push({path,...options});return new Promise((_resolve,rejection)=>{reject=rejection;});}}
  });
  const props={open:true,group:{id:groupId,name:'Original',instrumentIds:[]},configuration:{revision:'4',groups:[]},instruments:[{id:memberId,shortName:'Source name',assetType:'stock',active:false}],onClose:()=>{},onSaved:()=>{throw Error('Failure cannot close draft');}};
  let tree=h.render(props);h.mount();input(tree,0,'Retained 😀');tree=h.render(props);
  (nodes(tree).find(n=>n.props.type==='checkbox')!.props.onChange as (event:unknown)=>void)({target:{checked:true}});tree=h.render(props);
  submit(tree);submit(tree);assert.equal(calls.length,1);assert.deepEqual(calls[0],{path:`/investment-groups/${groupId}`,method:'PUT',body:{name:'Retained 😀',instrumentIds:[memberId],expectedRevision:'4'}});
  h.switch('zh-CN');tree=h.render({...props,configuration:{revision:'999',groups:[]}});assert.equal(nodes(tree).find(n=>n.props.type==='submit')!.props.disabled,true);assert.equal(nodes(tree).find(n=>n.type==='input')!.props.value,'Retained 😀');assert.equal(calls.length,1);
  reject(status?new ApiClientError('secret-like-marker',code,status):new Error('secret-like-marker'));await tick();h.switch('en');tree=h.render(props);assert(JSON.stringify(tree).includes(keyText));assert(!JSON.stringify(tree).includes('secret-like-marker'));assert.equal(nodes(tree).find(n=>n.type==='input')!.props.value,'Retained 😀');
  h.switch('zh-CN');const chinese=h.render(props);assert.notEqual(JSON.stringify(chinese),JSON.stringify(tree));assert.equal(calls.length,1);
  if(status===409){assert.equal(nodes(tree).find(n=>n.props.type==='submit')!.props.disabled,true);submit(tree);assert.equal(calls.length,1);}
}
{
  let requests=0,deleted=0,reloaded=0;
  const h=await harness('apps/web/src/components/investments/InvestmentGroupEditor.tsx','InvestmentGroupEditor',{'../lib/apiClient':{ApiClientError,apiRequest:async(path:string,options:{method:string;body:unknown})=>{requests++;assert.equal(path,`/investment-groups/${groupId}`);assert.equal(options.method,'DELETE');assert.deepEqual(options.body,{expectedRevision:'4'});deleted++;return {revision:'5',group:null};}}});
  const props={open:true,group:{id:groupId,name:'Delete',instrumentIds:[]},configuration:{revision:'4',groups:[]},instruments:[],onClose:()=>{},onSaved:()=>{},onReload:()=>{reloaded++;}};
  let tree=h.render(props);h.mount();click(nodes(tree).find(n=>n.props.className==='danger-button')!);tree=h.render(props);let confirmation=nodes(tree).find(n=>n.type==='confirmation')!;assert.equal(confirmation.props.open,true);assert.equal(requests,0);assert(String(confirmation.props.message).includes('Securities and transactions will be kept'));
  h.switch('zh-CN');tree=h.render(props);confirmation=nodes(tree).find(n=>n.type==='confirmation')!;assert(String(confirmation.props.message).includes('不会删除证券或交易'));assert.equal(nodes(tree).find(n=>n.type==='drawer')!.props.suspended,true);(confirmation.props.onCancel as ()=>void)();assert.equal(requests,0);
  tree=h.render(props);click(nodes(tree).find(n=>n.props.className==='danger-button')!);tree=h.render(props);(nodes(tree).find(n=>n.type==='confirmation')!.props.onConfirm as ()=>void)();await tick();assert.equal(deleted,1);assert.equal(reloaded,0);
}
{
  let attempts=0,reject!:(error:unknown)=>void;
  const h=await harness('apps/web/src/pages/LoginPage.tsx','LoginPage',{'../lib/authClient':{AuthClientError,login:()=>{attempts++;return new Promise((_resolve,rejection)=>{reject=rejection;});}}});
  let tree=h.render();h.mount();submit(tree);tree=h.render();assert(JSON.stringify(tree).includes('Enter your email'));assert.equal(attempts,0);input(tree,0,'fixture@example.invalid');input(tree,1,'synthetic-password');tree=h.render();submit(tree);assert.equal(attempts,1);h.switch('zh-CN');tree=h.render();assert.equal(nodes(tree).filter(n=>n.type==='input')[1].props.value,'synthetic-password');assert.equal(attempts,1);reject(new AuthClientError(401,'UNAUTHORIZED'));await tick();tree=h.render();assert(JSON.stringify(tree).includes('邮箱或密码不正确'));h.switch('en');tree=h.render();assert(JSON.stringify(tree).includes('email or password is incorrect'));assert.equal(nodes(tree).filter(n=>n.type==='input')[1].props.value,'');assert.equal(attempts,1);
}
{
  let writes=0;
  const h=await harness('apps/web/src/pages/ChangePasswordPage.tsx','ChangePasswordPage',{'../lib/authContext':{useAuth:()=>({session:{mustChangePassword:true},signOut:async()=>true})},'../lib/authClient':{AuthClientError,changePassword:async()=>{writes++;return false;},getCurrentSession:()=>({})}});
  let tree=h.render();assert(JSON.stringify(tree).includes('temporary password'));submit(tree);tree=h.render();assert(JSON.stringify(tree).includes('Enter your current password'));assert.equal(writes,0);input(tree,0,'synthetic-current');
  for(const value of ['a'.repeat(7),'😀'.repeat(129)]){tree=h.render();input(tree,1,value);input(tree,2,value);tree=h.render();submit(tree);tree=h.render();assert(JSON.stringify(tree).includes('8 to 128'));assert.equal(writes,0);}
  input(tree,1,'a'.repeat(8));input(tree,2,'different');tree=h.render();submit(tree);tree=h.render();assert(JSON.stringify(tree).includes('do not match'));h.switch('zh-CN');tree=h.render();assert(JSON.stringify(tree).includes('两次输入的新密码不一致'));assert.equal(writes,0);
  input(tree,2,'a'.repeat(8));tree=h.render();submit(tree);await tick();assert.equal(writes,1);
}
console.log('Stateful real-handler fixtures: exact group transports/revision, six failure classes, pending/switch/error draft retention, delete cancel/confirm, auth pending and password validation passed');

{
  let pointer:((event:unknown)=>void)|undefined;
  class Target { closest(selector:string){return selector===".language-menu"?{}:null;} }
  const globals=globalThis as unknown as {document?:unknown;Element?:unknown}; const previous={document:globals.document,Element:globals.Element};
  try {
    globals.Element=Target; globals.document={addEventListener:(_name:string,callback:(event:unknown)=>void)=>{pointer=callback;},removeEventListener:()=>{}};
    const h=await harness('apps/web/src/components/CurrencySelect.tsx','CurrencySelect');
    const props={label:'Currency',options:['USD','NZD'],value:'USD',onChange:()=>{throw Error('Language must not change currency');}};
    let tree=h.render(props);h.mount();click(nodes(tree).find(n=>n.props['aria-haspopup']==='listbox')!);tree=h.render(props);assert(nodes(tree).some(n=>n.props.role==='listbox'));
    pointer!({target:new Target()});h.switch('zh-CN');tree=h.render(props);assert(nodes(tree).some(n=>n.props.role==='listbox'),'Clicking language controls must preserve the open currency menu');
  } finally {globals.document=previous.document;globals.Element=previous.Element;}
}


for(const role of ['admin','viewer']) {
  let reads=0,reject!:(error:unknown)=>void;
  const parameters=new URLSearchParams('tab=groups&from=distribution');
  const h=await harness('apps/web/src/pages/InstrumentsPage.tsx','InstrumentsPage',{
    '../lib/authContext':{useAuth:()=>({session:{user:{id:'fixture',role},expiresAt:'2099-01-01',mustChangePassword:false}})},
    '../lib/apiClient':{ApiClientError,apiGet:(path:string)=>{assert.equal(path,'/instruments');reads++;return new Promise((_resolve,rejection)=>{reject=rejection;});}},
    'react-router-dom':{Link:'a',useSearchParams:()=>[parameters,()=>{}]}
  });
  const workspace=h.render().type as (props:Record<string,unknown>)=>ElementNode;
  let tree=h.invoke(workspace);h.mount();
  if(role==='admin')assert(JSON.stringify(tree).includes('Loading member securities'));
  else assert(JSON.stringify(tree).includes('You do not have access'));
  assert(!nodes(tree).some(node=>node.props.className==='group-member-list'),'Pending entry cannot expose an incomplete selector');
  assert.equal(reads,1);
  reject(new ApiClientError('Ignored source error','DEPENDENCY_UNAVAILABLE',503));await tick();tree=h.invoke(workspace);
  if(role==='admin')assert(JSON.stringify(tree).includes('temporarily unavailable'));
  else assert(JSON.stringify(tree).includes('You do not have access'));
  h.switch('zh-CN');tree=h.invoke(workspace);assert(JSON.stringify(tree).includes(role==='admin'?'服务暂时不可用':'当前用户没有访问权限'));assert.equal(reads,1);assert.equal(parameters.toString(),'tab=groups&from=distribution');
}
console.log('Direct group entry loading/failure and viewer denial preserve route, omit incomplete members and issue no configuration requests');

const productionBundle=await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'node',format:'cjs',jsx:'automatic',define:{'import.meta.env':JSON.stringify({DEV:false})},external:['react','react/jsx-runtime','react-dom/server','react-router-dom']});
const production = { exports: {} as typeof module.exports };
let stored = "en";
let storageReads = 0;
new Function("module", "exports", "require", "window", "fetch", productionBundle.outputFiles[0].text)(
  production, production.exports, require,
  { location: { hostname: "example.com" }, localStorage: {
    getItem: () => { storageReads++; return stored; },
    setItem: (_key: string, value: string) => { stored = value; }
  } },
  () => { throw Error("Unexpected public-render transport"); }
);
await production.exports.initializeI18n();
const failedSection = await production.exports.renderMissingChunk();
assert(failedSection.includes("Shell") && failedSection.includes('role="alert"'));
assert(failedSection.includes("Reload page") && !failedSection.includes("private-chunk-marker"));
const publicHtml = production.exports.render();
assert(publicHtml.includes("Log in"));
assert(publicHtml.includes('class="language-menu'));
assert.equal(storageReads, 1);
await production.exports.setUiLanguage("zh-CN");
assert(production.exports.render().includes("登录"));
assert.equal(stored, "zh-CN");
assert((await production.exports.renderMissingChunk()).includes("重新加载页面"));
await production.exports.setUiLanguage("en");
assert.equal(stored, "en");
assert.equal(production.exports.render(), publicHtml);
console.log("Production real-component render honors saved language and persists both switches without network requests.");

{
  const globals=globalThis as unknown as {document?:unknown};const previous=globals.document;
  const doc={title:''};globals.document=doc;
  try {
    let session: {mustChangePassword:boolean}|null=null;
    let pathname='/dashboard',search='';
    const h=await harness('apps/web/src/components/RouteDocumentTitle.tsx','RouteDocumentTitle',{
      '../lib/authContext':{useAuth:()=>({session})},
      'react-router-dom':{matchPath:require('react-router-dom').matchPath,useLocation:()=>({pathname,search})}
    });
    h.render();h.mount();assert.equal(doc.title,'Wealth journey · Family Ledger');
    session={mustChangePassword:true};h.render();h.mount();assert.equal(doc.title,'Change login password · Family Ledger');
    for(const language of ['en','zh-CN'] as const) {
      h.switch(language);
      for(const path of ['/dashboard','/accounts/new','/accounts/id','/holdings/a/i','/daily-expense/import/id','/unknown']) {
        pathname=path;h.render();h.mount();assert.equal(doc.title,i18n.getFixedT(language,'auth')('changeTitle')+' · '+i18n.getFixedT(language,'common')('productName'));
      }
      for(const [path,key] of [['/login','login'],['/forgot-password','forgotTitle'],['/reset-password','forgotTitle']] as const) {
        pathname=path;h.render();h.mount();assert.equal(doc.title,i18n.getFixedT(language,'auth')(key)+' · '+i18n.getFixedT(language,'common')('productName'));
      }
    }
    session={mustChangePassword:false};pathname='/unknown';h.switch('en');h.render();h.mount();assert.equal(doc.title,'Family Ledger');
    pathname='/instruments';search='?tab=groups';h.render();h.mount();assert.equal(doc.title,'Group management · Family Ledger');
    pathname='/change-password';search='';h.render();h.mount();assert.equal(doc.title,'Change login password · Family Ledger');
  } finally {globals.document=previous;}
}
console.log('Reactive document title follows delayed/forced/ordinary sessions and guest/detail/group precedence in both languages.');

// Menu handler contracts; browser geometry and native focus are verified separately.
{
  const globals=globalThis as unknown as Record<string,unknown>;
  const saved=Object.fromEntries(['HTMLElement','Node','document','window'].map(key=>[key,globals[key]]));
  class FakeElement { showPopover(){} hidePopover(){} }
  const listeners=new Map<string,(event:unknown)=>void>();
  const doc={documentElement:{clientWidth:305,clientHeight:740},activeElement:null as unknown,addEventListener:(key:string,fn:(event:unknown)=>void)=>listeners.set(key,fn),removeEventListener:(key:string)=>listeners.delete(key)};
  globals.HTMLElement=FakeElement;globals.Node=FakeElement;globals.document=doc;
  globals.window={innerWidth:320,innerHeight:740,addEventListener:doc.addEventListener,removeEventListener:doc.removeEventListener};
  try {
    const changes:UiLanguage[]=[];let fail=false;
    const h=await harness('apps/web/src/components/LanguageMenu.tsx','LanguageMenu',{'../i18n/LanguageProvider':{useUiLanguage:()=>({language:'en',setLanguage:async(value:UiLanguage)=>{changes.push(value);if(fail)throw Error('private-marker');}})}});
    let tree=h.render({compact:true,placement:'above'});h.mount();
    const button={focus:()=>{doc.activeElement=button;},getBoundingClientRect:()=>({left:310,top:700,bottom:744})};
    const items=[{focus:()=>{doc.activeElement=items[0];}},{focus:()=>{doc.activeElement=items[1];}}];
    let shown=0,hidden=0;
    const popup={style:{} as Record<string,string>,showPopover:()=>shown++,hidePopover:()=>hidden++,getBoundingClientRect:()=>({width:192,height:104}),querySelector:()=>items[1],querySelectorAll:()=>items};
    h.refs[0].current={contains:(target:unknown)=>target===button};h.refs[1].current=button;h.refs[2].current=popup;
    const key=(node:ElementNode,value:string)=>{(node.props.onKeyDown as (event:unknown)=>void)({key:value,preventDefault:()=>{},stopPropagation:()=>{}});};
    const trigger=()=>nodes(tree).find(n=>n.props['aria-haspopup']==='menu')!;
    key(trigger(),'ArrowDown');tree=h.render({compact:true,placement:'above'});let cleanups=h.mount();
    assert.equal(shown,1);assert.equal(doc.activeElement,items[1]);assert.equal(popup.style.left,'105px');assert.equal(popup.style.top,'590px');
    const menu=()=>nodes(tree).find(n=>n.props.role==='menu')!;
    for(const [value,index] of [['Home',0],['End',1],['ArrowDown',0],['ArrowUp',1]] as const){key(menu(),value);assert.equal(doc.activeElement,items[index]);}
    const options=nodes(tree).filter(n=>n.props.role==='menuitemradio');assert.equal(options.length,2);assert.equal(options[1].props['aria-checked'],true);
    assert.equal(nodes(options[0]).find(n=>n.type==='span')?.props.lang,'zh-CN');
    click(options[1]);await tick();assert.equal(changes.length,0,'Same language closes without a setter call');
    for(const cleanup of cleanups)if(typeof cleanup==='function')cleanup();
    click(trigger());tree=h.render();cleanups=h.mount();key(menu(),'Escape');assert.equal(doc.activeElement,button);tree=h.render();assert.equal(trigger().props['aria-expanded'],false);
    for(const cleanup of cleanups)if(typeof cleanup==='function')cleanup();
    click(trigger());tree=h.render();cleanups=h.mount();doc.activeElement=items[0];tree=h.render({disabled:true});h.mount();assert.equal(doc.activeElement,items[0],'Disabling must not return focus into inert header');assert.equal(trigger().props.disabled,true);
    for(const cleanup of cleanups)if(typeof cleanup==='function')cleanup();
    tree=h.render();click(trigger());tree=h.render();cleanups=h.mount();key(menu(),'Tab');assert.equal(doc.activeElement,button);tree=h.render();assert.equal(trigger().props['aria-expanded'],false);
    for(const cleanup of cleanups)if(typeof cleanup==='function')cleanup();
    click(trigger());tree=h.render();cleanups=h.mount();listeners.get('pointerdown')!({target:new FakeElement()});tree=h.render();assert.equal(trigger().props['aria-expanded'],false);
    for(const cleanup of cleanups)if(typeof cleanup==='function')cleanup();
    fail=true;click(nodes(tree).filter(n=>n.props.role==='menuitemradio')[0]);await tick();tree=h.render();assert(nodes(tree).some(n=>n.props.role==='alert'));assert(!JSON.stringify(tree).includes('private-marker'));assert.deepEqual(changes,['zh-CN']);assert(hidden>=4);
  } finally {for(const [key,value]of Object.entries(saved))globals[key]=value;}
}
console.log('Menu handler focus/movement/no-op/disabled/outside/cleanup/failure contracts and clamped geometry passed (isolated DOM adapters).');

{
  const h=await harness('apps/web/src/components/spending/SpendingImportWorkspace.tsx','SpendingImportWorkspace',{
    '../../lib/useEventCallback':{useEventCallback:(fn:unknown)=>fn},
    '../../lib/spendingClient':{spendingClient:new Proxy({}, {get:()=>()=>{throw Error('Unexpected import request');}})},
    'react-router-dom':{useParams:()=>({}),useNavigate:()=>()=>{throw Error('Unexpected navigation');},useSearchParams:()=>[new URLSearchParams()]}
  });
  const props={accounts:[],admin:true,onSaved:()=>{throw Error('Unexpected save');},onViewRows:()=>{}};
  h.render(props);
  for(const count of [0,1,2,45]) {
    const rows=Array.from({length:Math.max(1,count)},(_,index)=>({row_number:index+1,transaction_date:'2026-11-27',description:'Source',amount:'-1.123456',classification:'spending',tag:null,duplicate_count:0}));
    h.states[4]={id:'fixture',account_id:'fixture-account',status:'preview',preview_token:'original-token',expires_at:'2099-01-01',created_at:'2026-11-27T00:00:00Z',imported_count:1,skipped_count:0,rejected_count:2,row_count:1,total_count:3,preview:{rows,errors:[],warnings:[]}};
    h.states[9]=rows.map((r,index)=>({row_number:r.row_number,classification:r.classification,tag:null,skip:index>=count,allow_duplicate:false}));
    const original=JSON.stringify([h.states[4],h.states[9]]);
    h.switch('en');let tree=h.render(props);assert(JSON.stringify(tree).includes('Confirm import ('+count+' '+(count===1?'record)':'records)')));
    h.states[4]={...(h.states[4] as object),preview:{rows:rows.slice(0,1),errors:[{row_number:2,message:'legacy'},{row_number:3,message:'legacy'}],warnings:[]}};
    tree=h.render(props);assert(JSON.stringify(tree).includes('Transactions: 1; errors: 2.'));assert(JSON.stringify(tree).includes('Imported: 1; total: 3; skipped: 0; rejected: 2; remaining: 1.'));
    h.states[4]=JSON.parse(original)[0];h.switch('zh-CN');h.render(props);h.switch('en');h.render(props);assert.equal(JSON.stringify([h.states[4],h.states[9]]),original);
  }
}
console.log('Real import selection labels cover 0/1/2/45, mixed counters and unchanged tokens/decisions across both switch directions.');
