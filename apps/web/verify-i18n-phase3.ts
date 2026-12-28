import assert from "node:assert/strict";
import { build } from "esbuild";
import { createRequire } from "node:module";
import { resources } from "./src/i18n/resources";
import { validateResources } from "./src/i18n/resourceValidation";
import { DASHBOARD_WARNING_CODES, HOLDING_WARNINGS, MONTHLY_SUMMARY_WARNING_CODES, PORTFOLIO_TREND_WARNING_CODES, SNAPSHOT_WARNING_CODES, isSnapshotDataQualityWarning, type ValuedHoldingSummary, type MonthlySummaryWarning } from "@family-ledger/shared";
import { translateDashboardWarning, translateHoldingWarning, translateSnapshotWarning, translatePortfolioTrendWarning, translateMonthlySummaryWarning, translateAccountDetailWarning } from "./src/i18n/investmentWarnings";
import type { UiLanguage } from "./src/i18n/language";
const require = createRequire(new URL("./package.json", import.meta.url));
const source = `export {formatHoldingWarnings,formatHoldingLatestPrice,formatHoldingQuantity} from './apps/web/src/lib/holdingDisplay'; export {formatChartMoney,formatCompactMoney} from './apps/web/src/components/InvestmentTrendChart'; import {renderToStaticMarkup} from 'react-dom/server'; export {renderToStaticMarkup};`;
const bundle = await build({stdin:{contents:source,resolveDir:process.cwd(),loader:"tsx"},bundle:true,write:false,platform:"node",format:"cjs",jsx:"automatic",define:{"import.meta.env":JSON.stringify({DEV:false})},external:["react","react/jsx-runtime","react-dom/server","recharts"]});
interface Fixture {
  formatHoldingWarnings: (holding:ValuedHoldingSummary,language:UiLanguage)=>import("react").ReactNode;
  formatHoldingLatestPrice: (holding:ValuedHoldingSummary,presentation:"compact"|"detailed",language:UiLanguage)=>import("react").ReactNode;
  formatHoldingQuantity: (holding:ValuedHoldingSummary,language:UiLanguage)=>string;
  formatChartMoney: (value:number,language:UiLanguage)=>string;
  formatCompactMoney: (value:number)=>string;
  renderToStaticMarkup: typeof import("react-dom/server").renderToStaticMarkup;
}
const module = {exports:{} as Fixture};
new Function("module","exports","require",bundle.outputFiles[0].text)(module,module.exports,require);
const h = module.exports;
const holding = Object.freeze({warnings:["NEGATIVE_POSITION"],valuationWarnings:[],assetType:"stock",quantity:"1234.12345678",latestPrice:"12.345678",latestPriceIsEstimated:true,latestPriceDate:"2025-12-31",latestPriceKind:"quote",latestPriceSource:"Original source",quoteFetchedAt:null}) as unknown as ValuedHoldingSummary;
const before = JSON.stringify(holding);
const navNotice = { code: "FUND_NAV_AS_OF" as const, priceDate: "2026-11-13", accountId: "account", accountName: "Fund account", instrumentId: "fund", instrumentName: "Fund", instrumentShortName: "FS", currency: "NZD" as const };
const presumed = {...navNotice,code:"INSTRUMENT_ASSUMED_SUSPENDED_AS_OF" as const,
  sessionDate:"2026-11-16",missingSessions:3,attention:"reminder"};
assert.match(translateSnapshotWarning(presumed,"zh-CN"),/疑似停牌.*连续 3 个交易日/);
assert.match(translateSnapshotWarning({...presumed,missingSessions:6,attention:"review"},"en"),/Administrator review/);
assert.doesNotMatch(translateSnapshotWarning({...presumed,missingSessions:2},"en"),/Check the price feed/);
assert.match(translateSnapshotWarning(navNotice, "zh-CN"), /2026-11-13/);
assert.match(translateSnapshotWarning(navNotice, "en"), /13 Nov 2026/);
assert.match(translateAccountDetailWarning({ ...navNotice, origin: "snapshot", message: "ignored" }, "en"), /13 Nov 2026/);
assert.equal(isSnapshotDataQualityWarning(navNotice), false);
assert.equal(isSnapshotDataQualityWarning({ code: "MISSING_LATEST_PRICE" }), true);
assert.match(h.renderToStaticMarkup(h.formatHoldingWarnings(holding,"en")),/Negative balance or position/);
assert.match(h.renderToStaticMarkup(h.formatHoldingWarnings(holding,"zh-CN")),/负数余额/);
assert.equal(h.formatHoldingQuantity(holding,"en"),"1,234.123457");
const price=h.renderToStaticMarkup(h.formatHoldingLatestPrice(holding,"detailed","en"));
assert.match(price,/12.3457/);assert.match(price,/31 Dec 2025/);assert.match(price,/Estimated/);assert.match(price,/Original source/);
assert.equal(JSON.stringify(holding),before);
for(const language of ["zh-CN","en"] as const){
 for(const value of [-1000.5,-1.5,-0.5,0,0.5,1000.5])assert.equal(h.formatChartMoney(value,language),Math.round(value).toLocaleString(language==="en"?"en-NZ":"zh-CN",{maximumFractionDigits:0}));
 for(const [value,expected] of [[999,"999"],[1000,"1K"],[999999,"1000K"],[1000000,"1.00M"],[-1000,"-1K"],[-1000000,"-1.00M"]] as const)assert.equal(h.formatCompactMoney(value),expected);
 for(const code of HOLDING_WARNINGS)assert(translateHoldingWarning(code,language));
 for(const code of DASHBOARD_WARNING_CODES){const warning={code,instrumentId:"instrument",instrumentName:"Source",instrumentShortName:"源名称",currency:"USD" as const};const text=translateDashboardWarning(warning,language);assert(text.includes("源名称"));assert(!text.includes("undefined"));}
 for(const code of SNAPSHOT_WARNING_CODES)assert(translateSnapshotWarning({code,accountId:"account",accountName:"Source account",instrumentId:"instrument",instrumentName:"Source name",instrumentShortName:"Source short",currency:"NZD"},language).includes("Source account"));
 for(const code of PORTFOLIO_TREND_WARNING_CODES)assert(translatePortfolioTrendWarning({code,transactionDate:"2026-01-01",currency:"USD"},language).includes("USD"));
 for(const code of MONTHLY_SUMMARY_WARNING_CODES){const warning:MonthlySummaryWarning={code,date:"2026-01-01",actualDate:"2025-12-31",instrumentShortName:"Original security",currency:"USD",message:"SECRET-MARKER"};const text=translateMonthlySummaryWarning(warning,language);assert(!text.includes("SECRET-MARKER"));assert(!text.includes("undefined"));if(code==="MISSING_OPENING_PRICE")assert(text.includes("Original security"));if(code==="SNAPSHOT_DATE_MISMATCH")assert(text.includes(language==="en"?"31 Dec 2025":"2025-12-31"));}
 assert(!translateAccountDetailWarning({code:"UNKNOWN",message:"SECRET-MARKER"},language).includes("SECRET-MARKER"));
 for(const namespace of ["dashboard","holdings"] as const){const bad=structuredClone(resources) as unknown as Record<string,Record<string,Record<string,unknown>>>;bad[language][namespace].title=" ";assert(validateResources(bad).some(d=>d.namespace===namespace&&d.rule==="empty"));}
}
assert.deepEqual(validateResources(resources),[]);
assert.match(translateMonthlySummaryWarning({code:"SNAPSHOT_DATE_MISMATCH",date:"2026-01-01",currency:null,message:"legacy secret"},"en"),/unavailable/);
console.log("Phase 3 resources, explicit holding presentation, chart rounding/compact boundaries and all warning codes passed");

for (const language of ["en", "zh-CN"] as const) {
 for (const origin of ["holding", "snapshot"] as const) {
  const notice=translateAccountDetailWarning({code:"NEGATIVE_POSITION", instrumentShortName:"Affected source",currency:"USD",date:"2026-01-02",origin,message:"SECRET-MARKER"}, language);
  assert(notice.includes("Affected source"), "Account warning must retain instrument");
  assert(notice.includes("USD"), "Account warning must retain currency");
  assert(notice.includes(language === "en" ? "02 Jan 2026" : "2026-01-02"), "Account warning must retain actual date");
  assert(!notice.includes("SECRET-MARKER"));
 }
}

const countsBundle = await build({
  loader:{".css":"empty"},
  plugins:[{name:"offline-maintenance",setup(builder) {
    builder.onLoad({filter:/[\\/]apiClient\.ts$/},()=>({contents:
      "export class ApiClientError extends Error {} export function apiGet(){throw Error('Unexpected read')} export const apiPost=apiGet;"}));
  }}],
  stdin:{contents:
  `import {MarketSessions} from './apps/web/src/components/MarketSessions';
  export function market(initial,admin){return renderToStaticMarkup(<LanguageProvider><MarketSessions initial={initial} admin={admin}/></LanguageProvider>);}
  import {renderToStaticMarkup} from 'react-dom/server'; import {LanguageProvider} from './apps/web/src/i18n/LanguageProvider'; import {setUiLanguage} from './apps/web/src/i18n/instance'; import {ValuationStatus} from './apps/web/src/components/ValuationStatus'; import {DistributionPanel} from './apps/web/src/components/DistributionPanel'; import {PaginationControls} from './apps/web/src/components/PaginationControls'; export {setUiLanguage}; export function render(count){return renderToStaticMarkup(<LanguageProvider><ValuationStatus metadata={{quotedHoldingCount:0,storedPriceHoldingCount:0,valuedAt:'2026-11-27T00:00:00Z'}} warnings={Array.from({length:count},(_,i)=>({code:'MISSING_PRICE',instrumentId:String(i)}))}/><DistributionPanel title="Source" rows={[{id:'group',name:'Original',marketValue:'0',members:Array.from({length:count},(_,i)=>({instrumentId:String(i),shortName:'Source'}))}]} total="0" loading={false}/><PaginationControls pagination={{total:count,limit:20,offset:0,hasMore:false}} loading={false} onPageChange={()=>{throw Error('Unexpected pagination')}}/></LanguageProvider>);}`,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'node',format:'cjs',jsx:'automatic',define:{'import.meta.env':JSON.stringify({DEV:false})},external:['react','react/jsx-runtime','react-dom/server','recharts']});
const countModule={exports:{} as {
  market:(initial:import("@family-ledger/shared").MarketReport,admin:boolean)=>string;
  setUiLanguage:(language:UiLanguage)=>Promise<void>;render:(count:number)=>string}};
new Function('module','exports','require',countsBundle.outputFiles[0].text)(countModule,countModule.exports,require);
const report: import("@family-ledger/shared").MarketReport = {
  date:"2026-11-10",effectiveFrom:"2026-11-01",outstanding:[],
  sessions:[{venue:"NASDAQ",revision:3,active:true,attempt:2,checkedAt:"2026-11-10T22:30:00Z",status:"OPEN",
    method:"BENCHMARK",legacy:"OPEN",history:null,nextCheckAt:null,recheck:null,yahoo:"bars",eastmoney:"skipped",
    yahooActivity:true,eastmoneyActivity:false}],
  listings:[{id:"fixture",venue:"NASDAQ",symbol:"TEST",currency:"USD",revision:1,name:"Original name",
    basisDate:"2026-11-02",manual:false,close:"10",missing:6,gap:"PRESUMED",retry:"needs_attention",
    nextAttemptAt:null,canRetry:true}]
};
for(const language of ["zh-CN","en"] as const) {
  await countModule.exports.setUiLanguage(language);
  for(const admin of [false,true]) {
    const markup=countModule.exports.market(report,admin);
    const labels=resources[language].maintenance.market;
    assert(markup.includes(labels.reviewRequired) && markup.includes(labels.source.activity));
    assert.equal(markup.includes(labels.action.confirmed),admin);
    assert.equal(markup.includes(labels.action.retry),admin);
    assert.equal(markup.includes(labels.all),admin);
    assert(!markup.includes("market.") && !markup.includes("{{"));
  }
}
for(const count of [0,1,2,45]) {
  const output=countModule.exports.render(count);
  if(count) {assert(output.includes(count+' '+(count===1?'notice;':'notices;')));assert(output.includes(count+' '+(count===1?'security ·':'securities ·')));}
  assert(output.includes(count===0?'0 records':'Page 1 of '+Math.ceil(count/20)+' · '+count+' '+(count===1?'record<':'records<')));
  assert(!output.includes('{{'));
}
console.log('Real valuation/distribution/pagination callers select singular and plural output for 0/1/2/45.');
