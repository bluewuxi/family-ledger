import assert from "node:assert/strict";
import { createGeneratePortfolioSnapshotsHandler } from "../apps/jobs/src/handlers/generatePortfolioSnapshots";
import { maintainPortfolioSnapshots, assertCompletedSnapshotDate, completedSnapshotDate, type SnapshotMaintenanceDependencies } from "../apps/jobs/src/services/snapshotRepairService";

import { readLatestScheduledEvent } from "../apps/api/src/repositories/snapshotCoverageRepository";
import { summarizeCoverage } from "../apps/api/src/services/snapshotCoverageService";
async function main() {
  // MD-STATUS-001: count pending once even if an invalid header still exists.
  const time = "2026-12-23T22:30:00.000Z";
  const success = {id:"last",trigger_request_id:"snapshot:"+time,status:"succeeded",records_inserted:0};
  const rows = [
    {...success,id:"invalid",trigger_request_id:"snapshot:2026-12-9T22:30:00.000Z"},
    {...success,id:"impossible",trigger_request_id:"snapshot:2026-12-32T22:30:00.000Z"},
    success,
    ...Array.from({length:56},(_,i)=>({...success,id:String(i),status:"failed",records_inserted:2})),
    {...success,id:"prior",trigger_request_id:"snapshot:2026-12-09T22:30:00.000Z",records_inserted:9}
  ];
  const latestEvent = await readLatestScheduledEvent(async (from,to)=>rows.slice(from,to+1));
  assert.deepEqual(latestEvent,{time,attempts:57,status:"succeeded",processed:0});
  assert.equal(await readLatestScheduledEvent(async ()=>rows.slice(0,2)),null);
  const coverage = summarizeCoverage("2026-12-23", {first:"2026-12-21", targets:[],gaps:[],
    headers:[{snapshot_date:"2026-12-21",is_available:true},{snapshot_date:"2026-12-22",is_available:false}],
    pending:[{snapshot_date:"2026-12-22"}], event:latestEvent});
  assert.deepEqual([coverage.available,coverage.pending,coverage.missing,coverage.earliestGap,coverage.event?.processed],[1,1,1,"2026-12-22",0]);
  const gap = {instrument_id:"listed",target_date:"2026-12-25",source:"yahoo_finance",reason:null};
  const requests = summarizeCoverage("2026-12-28", {first:undefined, headers:[],pending:[],event:null,
    targets:[{id:"listed",asset_type:"stock",name:"Listing",price_source_symbol:"SYM",underlying_exchange:null,price_publication_lag:0,price_source:gap.source,price_source_exchange:"NASDAQ",exchange:null,price_update_enabled:true}],
    gaps:[gap,{...gap,target_date:"2026-11-26",reason:"USER_CONFIRMED_MARKET_CLOSURE"},{...gap,target_date:"2026-12-28"}]});
  assert.deepEqual([requests.expectedClosures,requests.labeledClosures,requests.otherRequests],[1,1,1]);
  const fundData: Parameters<typeof summarizeCoverage>[1] = {first:undefined,headers:[],pending:[],gaps:[],event:null,
    targets:[{id:"fund",name:"New fund",price_source:"custom",price_source_symbol:"FS_TOTAL_WORLD",asset_type:"mutual_fund",
      price_source_exchange:"INVESTNOW",price_update_enabled:true,exchange:"INVESTNOW",underlying_exchange:"SSE",price_publication_lag:1}]
  };
  const foundation = {...fundData.targets[0],underlying_exchange:"NASDAQ"};
  const kernel = {...foundation,id:"kernel",name:"Kernel",exchange:"KERNEL",price_source:"kernel_estimate",
    price_source_exchange:"NZX",price_source_symbol:"USF.NZ",price_publication_lag:2};
  const observed = (day:number,latest="2026-12-23") =>
    summarizeCoverage("2026-12-"+day,{...fundData,targets:[foundation,kernel],
      funds:{effectiveFrom:"2026-12-24",sessions:days,latestNav:{fund:latest}}},
      "2026-12-"+(day+1),new Date("2026-12-"+(day+1)+"T06:00Z")).publications!;
  const days: import("@family-ledger/shared").FundSessions["sessions"] = [
    {exchange:"NZX",session_date:"2026-12-25",status:"CLOSED"},
    {exchange:"NZX",session_date:"2026-12-28",status:"CLOSED"},
    {exchange:"NZX",session_date:"2026-12-29",status:"OPEN"}
  ];
  for (const exchange of ["NZX","NASDAQ"] as const) {
    days.push({exchange,session_date:"2026-12-24",status:"OPEN"});
  }
  assert.deepEqual(observed(28).map(p=>[p.lag,p.date,p.time,p.manual,p.overdue]),
    [[1,null,null,false,false],[2,null,null,true,undefined]]);
  days.push({exchange:"NASDAQ",session_date:"2026-12-29",status:"OPEN"});
  assert.deepEqual(observed(29).map(p=>[p.valuationDate,p.date]),[["2026-12-24","2026-12-29"],["2026-12-24",null]]);
  assert.equal(observed(29,"2026-12-24")[0].overdue,false);
  assert.equal(observed(29,"2026-12-29")[0].valuationDate,null);
  const crossing = observed(29,"2026-12-22")[0];
  assert.deepEqual([crossing.valuationDate,crossing.date,crossing.overdue],["2026-12-23","2026-12-24",true]);
  const firstSession = days.find(s=>s.exchange==="NASDAQ" && s.session_date==="2026-12-24")!;
  firstSession.status="PENDING";
  const unresolved = observed(29,"2026-12-22")[0];
  assert.deepEqual([unresolved.valuationDate,unresolved.date,unresolved.overdue],["2026-12-23",null,false]);
  firstSession.status="OPEN";
  for (const exchange of ["NZX","NASDAQ"] as const) days.push({exchange,session_date:"2026-12-30",status:"OPEN"});
  assert.deepEqual(observed(30).map(p=>[p.date,p.time,p.manual,p.overdue,p.latestNav]),
    [["2026-12-29","19:00",false,true,"2026-12-23"],["2026-12-30",null,true,undefined,undefined]]);
  const renewed = summarizeCoverage("2026-12-31",fundData,"2027-01-01");
  assert.deepEqual(renewed.calendarsDue,[]);
  assert.equal(renewed.publications?.[0].date,"2027-01-05");
  const expired = summarizeCoverage("2027-12-31",fundData,"2028-01-01");
  assert.equal(expired.calendars?.[0].urgency,"gap");
  assert.deepEqual(expired.calendarsDue,["NZX","SSE"]);
  for (const [active,status,expected] of [[false,"OPEN",2],[true,"PENDING",2],[true,"OPEN",1]] as const) {
    const covered = summarizeCoverage("2027-12-31",fundData,"2028-01-01",new Date(),{
      date:"2027-12-31",effectiveFrom:active?"2027-12-01":null,outstanding:[],listings:[],sessions:[{
        venue:"SSE",active,status,method:status==="OPEN"?"BENCHMARK":"INSUFFICIENT_EVIDENCE",revision:1,
        attempt:1,checkedAt:"2027-12-31T22:30:00Z",nextCheckAt:null,recheck:null,legacy:"OPEN",history:null,
        yahoo:"skipped",eastmoney:"bars",yahooActivity:false,eastmoneyActivity:status==="OPEN"}]
    });
    assert.equal(covered.calendarsDue.length,expected);
    assert.ok(covered.calendarsDue.includes("NZX"));
  }
  assert.deepEqual(expired.publications,[]);
  for (const date of ["2026-06-21","2026-12-21"]) {
    assert.equal(completedSnapshotDate(date+"T22:30:00Z"),date);
    assert.notEqual(completedSnapshotDate(date+"T21:59:59Z"),date);
  }
  assert.equal(completedSnapshotDate("2026-11-02T22:30:00Z"),"2026-11-02");
  assertCompletedSnapshotDate("2024-02-29","2024-03-01");
  assert.throws(() => assertCompletedSnapshotDate("2026-02-29","2026-11-02"));
  assert.throws(() => assertCompletedSnapshotDate("2026-11-03","2026-11-02"));
  const written: string[] = [], advanced: Array<string|null> = [];
  let tick=0, changed=false, fail=false;
  const dependencies: SnapshotMaintenanceDependencies = {
    requestCatchup: async () => {},
    listDates: async through => { assert.equal(through,"2026-11-01"); return ["2026-10-31","2026-11-01"].map(snapshot_date=>({snapshot_date,repair_token:"9007199254740993",pending_from:"2026-10-31"})); },
    generate: async date => { if(fail) throw new Error("crash"); written.push(date); },
    advance: async (token,next) => { assert.equal(token,"9007199254740993"); advanced.push(next); return !changed; },
    assertUpstreamReady: async () => {}, now: () => tick++
  };
  const followUps: string[] = [];
  assert.equal(await maintainPortfolioSnapshots({eventTime:"2026-11-01T22:30:00Z",scheduled:true},{
    ...dependencies,checkMarkets:async (date,followUp)=>{followUps.push(date+"/"+followUp);return [];}
  }),2);
  assert.deepEqual(followUps,["2026-11-01/true"]);
  assert.deepEqual(written,["2026-10-31","2026-11-01"]);
  assert.deepEqual(advanced,["2026-11-01","2026-11-02"]);
  written.length=advanced.length=0;changed=true;
  assert.equal(await maintainPortfolioSnapshots({eventTime:"2026-11-01T22:30:00Z"},dependencies),1);
  assert.equal(written.length,1,"new invalidation stops stale progress");
  changed=false;fail=true;advanced.length=0;
  await assert.rejects(maintainPortfolioSnapshots({eventTime:"2026-11-01T22:30:00Z"},dependencies),/crash/);
  assert.equal(advanced.length,0,"failed work remains pending");
  const pendingDates: string[] = [];
  const pendingDependencies: SnapshotMaintenanceDependencies = {
    ...dependencies,
    now: () => 0,
    generate: async date => {
      if (date === "2026-10-31") throw Object.assign(new Error("Inputs absent"), { code: "SNAPSHOT_PENDING" });
      pendingDates.push(date);
    },
    advance: async () => true
  };
  await assert.rejects(maintainPortfolioSnapshots({eventTime:"2026-11-01T22:30:00Z"},pendingDependencies), error => (error as {code?:string}).code === "SNAPSHOT_PENDING");
  assert.deepEqual(pendingDates,["2026-11-01"],"a durable pending date cannot starve later complete dates");
  const completed = new Set<string>();
  const replay = { ...pendingDependencies,
    listDates: async () => ["2026-10-26","2026-11-26"].filter(date=>!completed.has(date))
      .map(snapshot_date=>({snapshot_date,repair_token:"2",pending_from:null})),
    generate: async (date:string) => { completed.add(date); }
  };
  assert.equal(await maintainPortfolioSnapshots({eventTime:time},replay),2);
  assert.equal(await maintainPortfolioSnapshots({eventTime:time},replay),0);
  assert.equal(completed.size,2);
  fail=false;tick=0;written.length=0;
  assert.equal(await maintainPortfolioSnapshots({eventTime:"2026-11-01T22:30:00Z",budgetMs:1},dependencies),0);
  assert.equal(written.length,0);
  // A one-time operator request must survive the 30-date batch limit. Existing
  // recent snapshots mean a later ordinary run cannot rediscover older gaps.
  const day = (offset:number) => new Date(Date.UTC(2026,7,1+offset)).toISOString().slice(0,10);
  let pending: string|null=null, token=0;
  const saved = new Set<string>([day(90)]);
  const persistent: SnapshotMaintenanceDependencies & {requestCatchup(from:string):Promise<void>} = {
    requestCatchup: async from => {pending=pending && pending<from ? pending:from;token++;},
    listDates: async (through,from) => Array.from({length:92},(_,i)=>day(i))
      .filter(date=>date<=through && ((pending && date>=pending) || (from && date>=from && !saved.has(date))))
      .slice(0,30).map(snapshot_date=>({snapshot_date,pending_from:pending,repair_token:String(token)})),
    generate: async date => {saved.add(date);},
    advance: async (expected,next) => {if(expected!==String(token))return false;pending=next;return true;},
    now:()=>0,assertUpstreamReady:async()=>{}
  };
  assert.equal(await maintainPortfolioSnapshots({eventTime:"2026-10-31T22:30:00Z",catchupFrom:day(0)},persistent),30);
  assert.equal(await maintainPortfolioSnapshots({eventTime:"2026-10-31T22:30:00Z"},persistent),30,"ordinary invocation resumes an explicit historical request");
  assert.equal(await maintainPortfolioSnapshots({eventTime:"2026-10-31T22:30:00Z"},persistent),30);
  assert.equal(await maintainPortfolioSnapshots({eventTime:"2026-10-31T22:30:00Z"},persistent),2);
  assert.equal(saved.size,92);
  persistent.assertUpstreamReady=async()=>{throw new Error("upstream failed");};
  await assert.rejects(maintainPortfolioSnapshots({eventTime:"2026-10-31T22:30:00Z",catchupFrom:day(0)},persistent),/upstream failed/);
  assert.equal(pending,day(0),"upstream deferral cannot discard an accepted catchup request");
  persistent.assertUpstreamReady=async()=>{};
  assert.equal(await maintainPortfolioSnapshots({eventTime:"2026-10-31T22:30:00Z"},persistent),30);
  const scheduled: boolean[] = [];
  const handler = createGeneratePortfolioSnapshotsHandler({
    generatePortfolioSnapshot: async () => { throw new Error("Unexpected single-date path"); },
    maintain: async input => { scheduled.push(input.scheduled === true); return 0; }
  });
  const event = { id: "scheduler", time: "2026-11-01T22:30:00Z" };
  await handler(event);
  await handler({});
  await handler({...event, detail:{catchupFrom:day(0)}});
  assert.deepEqual(scheduled, [true,false,false]);
  console.log("Snapshot catchup dates, token conflicts, crash recovery, and bounded work: passed");
}
void main();
