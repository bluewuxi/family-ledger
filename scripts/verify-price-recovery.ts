import assert from "node:assert/strict";
import { fetchYahooFinanceDailyBars } from "@family-ledger/shared";
import { verifySessionHistory } from "./sessionHistoryFixtures";
import { checkMarkets, recoverHistoricalPrices, type PriceRecoveryRepository } from "../apps/jobs/src/services/priceRecoveryService";
import type { DuePriceGap } from "../apps/jobs/src/repositories/priceAcquisitionRepository";

async function main() {
  await verifySessionHistory();
  const recovery = (interval:string,close:number|null) => fetchYahooFinanceDailyBars({
    sourceSymbol:"FIX", expectedCurrency:"USD", expectedExchangeTimeZone:"America/New_York",
    fromDate:"2027-03-03",toDate:"2027-03-03",fetchedAt:"2027-03-05T00:00:00Z",allowMissingClose:true
  },{fetchFn:async()=>({ok:true,status:200,json:async()=>({chart:{result:[{
    meta:{symbol:"FIX",currency:"USD",exchangeTimezoneName:"America/New_York",dataGranularity:interval},
    timestamp:["02","03","04"].map(d=>Date.parse("2027-03-"+d+"T15:00:00Z")/1000),
    indicators:{quote:[{close:[10,close,11]}]}
  }]}})})});
  assert.deepEqual((await recovery("1d",null)).bars,[]);
  assert.equal((await recovery("1d",10.5)).bars[0].closePrice,"10.5");
  await assert.rejects(recovery("15m",null),/Incomplete security history/);
  let marketCalls = 0, predecessorLookups = 0;
  const checks = await checkMarkets("2025-11-03",false,3000,{actor:"fixture",venue:"SSE"},{
    hasMarketSession:async ()=>{ predecessorLookups++; return false; },
    listMarketChecks:async (...args)=>{
      assert.deepEqual(args,["2025-11-03","SSE","fixture",false]);
      return [{exchange:"SSE",session_date:"2025-11-03",revision:0,attempt:0,arca_disputed:false,
        predecessor:null,rule_version:"listed-v1"}];
    },
    saveSessionRecheck:async (row,revision)=>{
      assert.equal(revision,0);
      assert.deepEqual(row,{...row,status:"OPEN",eastmoney_without_close:["2025-11-03"],yahoo_outcome:"skipped"});
    }
  },async ()=>{
    marketCalls++;
    return {ok:true,status:200,json:async()=>({rc:0,data:{code:"000001",market:1,klines:["2025-11-03,11,-,12,10,40"]}})};
  });
  assert.deepEqual(checks,[]);
  assert.equal(marketCalls,1);
  assert.equal(predecessorLookups,0,"A skipped secondary cannot establish a predecessor");
  const gaps: DuePriceGap[] = ["2026-11-02", "2026-11-03"].map(targetDate => ({ source: "yahoo_finance", instrumentId: "fixture", queryKind: "daily_history", targetDate, sourceSymbol: "TEST", currency: "USD", sourceExchange: "NYSE" }));
  const outcomes: Array<{ status: string; prices?: unknown[] }> = [];
  const repository: PriceRecoveryRepository = {
    listDuePriceGaps: async () => ({rows:gaps, hasMore:false}),
    claimPriceAcquisition: async gap => ({ ...gap, targetDate: gap.targetDate!, leaseToken: gap.targetDate!, attempts: 1 }),
    completePriceAcquisition: async outcome => { outcomes.push(outcome); return true; }
  };
  const nav = {...gaps[0],source:"fundrock",targetDate:"2026-12-21",calendarTarget:{
    exchange:"INVESTNOW",priceSourceExchange:"INVESTNOW",priceSource:"custom",priceSourceSymbol:"FS_US_500",
    priceUpdateEnabled:true,assetType:"mutual_fund",underlyingExchange:"NYSE_ARCA",pricePublicationLag:1}};
  for (const [time, manual, expected] of [["05:59",false,0],["06:00",false,1],["05:59",true,1]] as const) {
    const result = await recoverHistoricalPrices({throughDate:"2026-12-21",budgetMs:2000,providers:[],manual,
      now:()=>Date.parse("2026-12-22T"+time+":00Z"),
      repository:{...repository,listDuePriceGaps:async()=>({rows:[nav],hasMore:false})}});
    assert.equal(result.attempted,expected);
  }
  for (const [known,manual,attempts] of [[false,false,1],[true,true,1],[true,false,0]] as const) {
    const result = await recoverHistoricalPrices({throughDate:"2026-12-22",budgetMs:2000,providers:[],manual,
      now:()=>Date.parse("2026-12-22T05:59Z"),repository:{...repository,
        loadFundSessions:async()=>({effectiveFrom:"2026-12-21",sessions:[
          {exchange:"NZX",session_date:"2026-12-22",status:"OPEN"},
          {exchange:"NYSE_ARCA",session_date:"2026-12-22",status:known?"OPEN":"PENDING"}
        ]}),listDuePriceGaps:async()=>({rows:[nav],hasMore:false})}});
    assert.equal(result.attempted,attempts);
  }
  const retained = {...gaps[0],targetDate:"2026-05-25",calendarTarget:{assetType:"etf",exchange:"NASDAQ",
    priceSourceExchange:null,priceSource:"yahoo_finance",priceSourceSymbol:"TEST",priceUpdateEnabled:true}};
  const historical = await recoverHistoricalPrices({throughDate:"2026-05-25",budgetMs:2000,providers:[],
    repository:{...repository,listDuePriceGaps:async()=>({rows:[retained,{...retained,targetDate:"2026-05-22"}],hasMore:false}),
      claimPriceAcquisition:async gap=>{assert.equal(gap.targetDate,"2026-05-22");return repository.claimPriceAcquisition(gap);}}});
  assert.equal(historical.attempted,1);
  for (const [status,lookup,expected] of [["CLOSED","unknown",0],["OPEN","confirmed",0],
    ["OPEN","missing",1],["OPEN","exhausted",1],["PENDING","unknown",1]] as const) {
    const gap = {...retained,targetDate:"2026-12-25",sourceExchange:"NASDAQ"};
    const report = await recoverHistoricalPrices({throughDate:gap.targetDate,budgetMs:2000,
      providers:[{source:gap.source,fetchHistory:async input=>{assert.equal(input.sessionRevision,3);return [];}}],
      repository:{...repository,listDuePriceGaps:async()=>({rows:[gap],hasMore:false}),
        loadListedEvidence:async()=>({effectiveFrom:"2026-12-01",ruleVersion:"listed-v1",
          days:[{instrumentId:gap.instrumentId,sourceSymbol:gap.sourceSymbol,date:gap.targetDate,
            venue:"NASDAQ",revision:3,status,lookup}]}),
        completePriceAcquisition:async input=>{
          assert.equal(input.listing?.sessionRevision,3);
          assert.equal(input.reason,"DATE_NOT_PUBLISHED");
          return true;
        }}});
    assert.equal(report.attempted,expected);
  }
  // MD-STATUS-001: a closed session never consumes the open date's retry slot.
  const afterHoliday = await recoverHistoricalPrices({throughDate:"2026-12-28", budgetMs:2000, limit:1, providers:[],
    repository:{...repository,listDuePriceGaps:async({offset,limit})=>({
      rows:Array.from({length:offset ? 1 : limit},(_,i)=>({...gaps[0],instrumentId:String(offset+i),sourceExchange:"NASDAQ",targetDate:offset?"2026-12-28":"2026-12-25"})),
      hasMore:offset===0
    }),
      claimPriceAcquisition:async gap=>{assert.equal(gap.targetDate,"2026-12-28");return repository.claimPriceAcquisition(gap);} }});
  assert.equal(afterHoliday.attempted,1);
  outcomes.length = 0;
  let calls = 0;
  const result = await recoverHistoricalPrices({ throughDate: "2026-11-03", budgetMs: 2000, repository, providers: [{ source: "yahoo_finance", fetchHistory: async input => {
    calls++; assert.equal(input.fromDate, "2026-11-02"); assert.equal(input.toDate, "2026-11-03");
    return [{ instrumentId: "fixture", priceDate: "2026-11-03", closePrice: "100", currency: "USD", provider: "fixture", fetchedAt: input.fetchedAt }];
  }}] });
  assert.equal(calls, 1, "Consecutive due dates share a historical request");
  assert.deepEqual(outcomes.map(o => o.status), ["unavailable", "success"], "Missing Monday does not discard Tuesday");
  assert.equal(result.incomplete, true); assert.equal(result.resolved, 1); assert.equal(result.pending, 1);
  outcomes.length = 0;
  await recoverHistoricalPrices({ throughDate: "2026-11-03", budgetMs: 2000, repository, providers: [] });
  assert.deepEqual(outcomes.map(o => o.status), ["unsupported", "unsupported"]);
  outcomes.length = 0;
  await recoverHistoricalPrices({ throughDate: "2026-11-03", budgetMs: 2000, repository, providers: [{ source: "yahoo_finance", fetchHistory: async () => { throw new Error("Private upstream failure"); } }] });
  assert.deepEqual(outcomes.map(o => o.status), ["failed", "failed"], "Every failed range member retains its own outcome");
  const followups:string[] = [];
  for (const manual of [true,false]) {
    await recoverHistoricalPrices({manual,throughDate:"2026-12-25",budgetMs:2000,
      repository:{...repository,listDuePriceGaps:async()=>({rows:[],hasMore:false})},
      sessionComparison:{budgetMs:1000,
        targets:[{venue:"LSE",fromDate:"2026-12-23",toDate:"2026-12-24",
          checkedAt:"2026-12-26T01:00:00Z",attempt:2,expectedRevision:1}],
        transport:async url=>{
          if (url.includes("yahoo")) throw new Error("synthetic");
          return {ok:true,status:200,json:async()=>({rc:0,data:{code:"FTSE",market:100,klines:["2026-12-23,20,21"]}})};
        },
        record:async (row,revision)=>{followups.push(row.status+":"+revision);}
      }});
  }
  assert.deepEqual(followups,["PENDING:1"]);
  const target = {venue:"LSE" as const,fromDate:"2026-12-23",toDate:"2026-12-24",
    checkedAt:"2026-12-26T01:00:00Z",attempt:2,expectedRevision:1};
  for (const timeout of [true,false]) {
    const report = await recoverHistoricalPrices({throughDate:"2026-12-25",budgetMs:1000,
      repository:{...repository,listDuePriceGaps:async()=>({rows:[],hasMore:false})},
      sessionComparison:{targets:[target],budgetMs:timeout ? 25 : 500,
        transport:async (_,signal)=>{
          if (timeout) await new Promise<void>(resolve=>signal.addEventListener("abort",()=>resolve(),{once:true}));
          throw new Error("synthetic");
        },
        record:async()=>{if(timeout) followups.push("late"); throw new Error("synthetic");}
      }});
    assert.deepEqual(report.comparisonFailures,["LSE"]);
    assert.equal(report.incomplete,false);
  }
  assert.deepEqual(followups,["PENDING:1"]);
  console.log("Historical range coalescing, partial coverage, unsupported history, and durable failed outcomes: passed");
}
main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
