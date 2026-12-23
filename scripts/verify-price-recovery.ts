import assert from "node:assert/strict";
import { recoverHistoricalPrices, type PriceRecoveryRepository } from "../apps/jobs/src/services/priceRecoveryService";
import type { DuePriceGap } from "../apps/jobs/src/repositories/priceAcquisitionRepository";

async function main() {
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
  const retained = {...gaps[0],targetDate:"2026-05-25",calendarTarget:{assetType:"etf",exchange:"NASDAQ",
    priceSourceExchange:null,priceSource:"yahoo_finance",priceSourceSymbol:"TEST",priceUpdateEnabled:true}};
  const historical = await recoverHistoricalPrices({throughDate:"2026-05-25",budgetMs:2000,providers:[],
    repository:{...repository,listDuePriceGaps:async()=>({rows:[retained,{...retained,targetDate:"2026-05-22"}],hasMore:false}),
      claimPriceAcquisition:async gap=>{assert.equal(gap.targetDate,"2026-05-22");return repository.claimPriceAcquisition(gap);}}});
  assert.equal(historical.attempted,1);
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
  console.log("Historical range coalescing, partial coverage, unsupported history, and durable failed outcomes: passed");
}
main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });

