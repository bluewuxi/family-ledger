import assert from "node:assert/strict";
import { resolveObservedSession, sessionWindowComplete } from "@family-ledger/shared";
import { collectSessionHistory, type HistoryRequest } from "../apps/jobs/src/providers/sessionHistory";
import { checkMarkets } from "../apps/jobs/src/services/priceRecoveryService";
import type { ComparisonRecord } from "../apps/jobs/src/services/sessionComparison";

const cases = [
  ["NASDAQ","^IXIC","100.NDX","USD","America/New_York"],
  ["NYSE_ARCA","^GSPC","100.SPX","USD","America/New_York"],
  ["LSE","^FTSE","100.FTSE","GBP","Europe/London"],
  ["NZX","^NZ50","100.NZ50","NZD","Pacific/Auckland"],
  ["SSE","000001.SS","1.000001","CNY","Asia/Shanghai"],
  ["SZSE","399001.SZ","0.399001","CNY","Asia/Shanghai"]
] as const;

function yahoo(symbol: string, currency: string, zone: string, dates: string[], close: unknown[]) {
  return {chart:{error:null,result:[{
    meta:{symbol,currency,exchangeTimezoneName:zone,instrumentType:"INDEX",dataGranularity:"1d"},
    timestamp:dates.map(d => Date.parse(d + (zone === "Pacific/Auckland" ? "T00:00:00+13:00" : "T10:00:00Z")) / 1000),
    indicators:{quote:[{close}],adjclose:[{adjclose:[999]}]}
  }]}};
}

function east(id: string, klines: string[]) {
  const [market,code] = id.split(".");
  return {rc:0,data:{market:Number(market),code,klines}};
}

const response = (value: unknown) => ({ok:true,status:200,json:async () => value});
const range = {fromDate:"2026-12-18",toDate:"2026-12-25",checkedAt:"2026-12-26T02:00:00Z",attempt:1};

async function verifyInitialPredecessor() {
  const shortDay = "2026-12-24", earlier = "2026-12-23", holiday = "2026-12-28";
  async function observe(y: string[], e: string[], expected: string | null, options: {
    venue?: "NZX" | "LSE" | "NYSE_ARCA"; date?: string; saved?: string; recorded?: boolean; retry?: boolean;
    status?: string; unavailable?: boolean; lookupFailed?: boolean; disputed?: boolean;
  } = {}) {
    const venue = options.venue ?? "NZX", date = options.date ?? holiday;
    const [,symbol,id,currency,zone] = cases.find(row=>row[0]===venue)!;
    const revision = options.retry ? 3 : 0;
    let calls = 0;
    const lookups: string[][] = [];
    const writes: object[] = [];
    const failures = await checkMarkets(date,!!options.retry,3000,undefined,{
      listMarketChecks: async () => [{exchange:venue,session_date:date,revision,attempt:revision,
        predecessor:options.saved ?? null,arca_disputed:!!options.disputed,rule_version:"comparison-v1"}],
      hasMarketSession: async (exchange:string, day:string) => {
        lookups.push([exchange,day]);
        if (options.lookupFailed) throw new Error("Synthetic lookup failure");
        return !!options.recorded;
      },
      saveSessionRecheck: async (row,rev) => {
        assert.equal(rev,revision);
        writes.push(row);
      }
    },async url=>{
      calls++;
      if (url.includes("yahoo")) return response(yahoo(symbol,currency,zone,y,y.map(()=>10)));
      if (options.unavailable) throw new Error("Synthetic outage");
      return response(east(id,e.map(day=>day+",11,-")));
    },()=> "2026-12-30T00:00:00Z");
    assert.deepEqual(failures,[],venue+" "+date+" predecessor "+expected);
    assert.deepEqual([calls,writes.length],[options.status==="OPEN" ? 1 : 2,1]);
    assert.deepEqual(writes[0],{...writes[0],session_date:date,status:options.status ?? "PENDING",
      predecessor:expected,yahoo_proof:null,eastmoney_proof:null});
    const shouldLookup = options.recorded || options.lookupFailed || (expected && !options.saved);
    assert.deepEqual(lookups,shouldLookup ? [[venue,shortDay]] : []);
  }
  const history = [earlier,shortDay];
  await observe(history,history,shortDay,{status:"CLOSED"});
  await observe(history,history,shortDay,{venue:"LSE",retry:true,status:"CLOSED"});
  await observe(history,[shortDay,"2026-12-29"],null,{date:"2026-12-29",status:"OPEN"});
  await observe(history,history,null,{recorded:true});
  await observe(history,history,null,{lookupFailed:true});
  await observe(history,history,null,{venue:"NYSE_ARCA",disputed:true});
  await observe(history,history,earlier,{saved:earlier});
  await observe([earlier],[earlier],null);
  await observe(history,[earlier],null);
  await observe(history,[],null,{unavailable:true});
  await observe(history,[...history,"2026-12-25"],null);
  await observe(["2026-10-22"],["2026-10-22"],null,{date:"2026-10-23"});
}

async function verifyHistoryTrial() {
  const day = "2026-12-28", previous = "2026-12-24";
  type Feed = "open" | "before" | "empty" | "offline" | "invalid" | "stall";
  async function run(primary: Feed, secondary: Feed, retry = false, time = "22:10:00") {
    const calls: string[] = [];
    const rows: ComparisonRecord[] = [];
    const failures = await checkMarkets(day,retry,primary==="stall" ? 1000 : 3000,undefined,{
      listMarketChecks:async()=>[{exchange:"NZX",session_date:day,revision:retry ? 1 : 0,attempt:retry ? 1 : 0,
        predecessor:previous,arca_disputed:false,rule_version:"comparison-v1"}],
      hasMarketSession:async()=>false,
      saveSessionRecheck:async row=>{rows.push(row as ComparisonRecord);}
    },async (url,signal)=>{
      const second = url.includes("yahoo"), feed = second ? secondary : primary;
      calls.push(second ? "yahoo" : "eastmoney");
      signal.throwIfAborted();
      if (feed==="stall") await new Promise<void>((_,reject)=>{
        const timer = setTimeout(()=>reject(new Error("No abort")),1500);
        signal.addEventListener("abort",()=>{clearTimeout(timer);reject(new Error("Timed out"));},{once:true});
      });
      if (feed==="offline") throw new Error("Synthetic failure");
      if (feed==="invalid") return response({malformed:true});
      const dates = feed==="open" ? [previous,day] : feed==="before" ? [previous] : [];
      return response(second ? yahoo("^NZ50","NZD","Pacific/Auckland",dates,dates.map(()=>12))
        : east("100.NZ50",dates.map(d=>d+",11,-")));
    },()=>day+"T"+time+"Z");
    assert.deepEqual(failures,[]);
    assert.deepEqual(calls,primary==="open" ? ["eastmoney"] : ["eastmoney","yahoo"]);
    assert.equal(rows.length,1);
    const row = rows[0]!;
    assert.deepEqual([row.yahoo_proof,row.eastmoney_proof,row.legacy_status],[null,null,"CLOSED"]);
    return row;
  }
  for (const p of ["open","before","empty","offline","invalid"] as const) {
    for (const s of ["open","before","empty","offline","invalid"] as const) {
      const row = await run(p,s);
      const expected = p==="open" || s==="open" ? "OPEN" : p==="before" && s==="before" ? "CLOSED" : "PENDING";
      assert.equal(row.status,expected,p+" / "+s);
      if (p==="open") assert.equal(row.yahoo_outcome,"skipped");
      if (expected==="CLOSED") assert.deepEqual([row.method,row.next_check_at],["DUAL_SOURCE_INFERRED",null]);
    }
  }
  assert.equal((await run("stall","open")).status,"OPEN");
  assert.equal((await run("before","before",true,"22:30:00")).status,"CLOSED");
  assert.equal((await run("before","before",false,"04:29:59")).status,"PENDING");
  assert.equal((await run("before","before",false,"04:30:00")).status,"CLOSED");
}

export async function verifySessionHistory() {
  await verifyInitialPredecessor();
  await verifyHistoryTrial();
  let count = 0;
  for (const [venue,symbol,id,currency,zone] of cases) {
    const china = currency === "CNY";
    const dates = china ? ["2026-09-30","2026-12-23"] : ["2026-12-23","2026-12-24"];
    const request: HistoryRequest = {...range,venue,fromDate:china ? dates[0]! : range.fromDate};
    const calls: string[] = [];
    const results = await collectSessionHistory([request,request], async url => {
      calls.push(url);
      const u = new URL(url);
      if (u.hostname.includes("yahoo")) {
        assert.equal(decodeURIComponent(u.pathname.split("/").at(-1)!),symbol);
        assert.equal(u.searchParams.get("interval"),"1d");
        return response(yahoo(symbol,currency,zone,[...dates,dates[1]!],[10,10,10]));
      }
      assert.deepEqual(["secid","klt","fqt","beg","end"].map(k => u.searchParams.get(k)),
        [id,"101","0",request.fromDate.replaceAll("-",""),"20261225"]);
      return response(east(id,dates.map(d => d + ",11,12.34")));
    });
    assert.equal(results.length,1);
    assert.equal(calls.length,2);
    const pair = results[0]!;
    assert.equal(pair[0].source,china || venue === "NZX" ? "eastmoney" : "yahoo");
    for (const item of pair) {
      assert.equal(item.outcome,"bars");
      assert.deepEqual(item.bars.map(b => b.priceDate),dates);
      assert.equal(item.bars[0]?.closePrice,item.source === "yahoo" ? "10" : "12.34");
    }
    for (const [date,present] of [["2026-12-23",true],["2026-12-19",false],
      [china ? "2026-10-01" : "2026-12-25",false],...china ? [] : [["2026-12-24",true]]]) {
      for (const item of pair) assert.equal(item.bars.some(b => b.priceDate === date),present);
      count++;
    }
  }
  assert.equal(count,22);
  const sample = {
    venue:"NYSE_ARCA", date:"2026-12-25", ruleVersion:"fixture",
    checkedAt:"2026-12-25T22:00:00Z", predecessor:"2026-12-24",
    yahoo:{result:"absent", observationId:"y1", fresh:true, complete:true, predecessorSeen:true},
    eastmoney:{result:"absent", observationId:"e1", fresh:true, complete:true, predecessorSeen:true}
  } as const;
  const next = {...sample,checkedAt:"2026-12-25T22:15:00Z",
    yahoo:{...sample.yahoo,observationId:"y2"},eastmoney:{...sample.eastmoney,observationId:"e2"}};
  const resolve = (current: Parameters<typeof resolveObservedSession>[0]) =>
    resolveObservedSession(current, sample, 900_000).status;
  assert.equal(resolveObservedSession(sample).status,"PENDING");
  assert.equal(resolve(next),"CLOSED");
  assert.equal(resolve({...next,yahoo:sample.yahoo}),"PENDING");
  assert.equal(resolve({...next,checkedAt:"2026-12-25T22:14:59Z"}),"PENDING");
  assert.equal(resolve({...next,yahoo:{...next.yahoo,fresh:false}}),"PENDING");
  assert.equal(resolve({...next,verifiedTrade:true}),"OPEN");
  assert.equal(resolve({...next,yahoo:{result:"failed"},eastmoney:{result:"failed"}}),"ERROR");
  assert.equal(resolve({...next,yahoo:{result:"failed"},eastmoney:{result:"bar"}}),"OPEN");
  assert.equal(resolve({...next,yahoo:{result:"bar"},arcaDisputed:true}),"PENDING");
  assert.equal(resolve({...next,yahoo:{result:"bar"},arcaDisputed:true,verifiedTrade:true}),"OPEN");
  assert.equal(resolve({...next,yahoo:{result:"bar"},override:"CLOSED"}),"ERROR");
  assert.equal(resolve({...next,yahoo:{result:"bar"},checkedAt:"2026-12-25T21:14:59Z"}),"PENDING");
  for (const [venue,date,utc] of [
    ["LSE","2026-12-24","16:45"],["LSE","2026-07-01","15:45"],
    ["NASDAQ","2026-12-24","21:15"],["NYSE_ARCA","2026-07-01","20:15"],
    ["NZX","2026-12-24","04:15"],["NZX","2026-07-01","05:15"],
    ["SSE","2026-10-01","07:10"],["SZSE","2026-10-01","07:10"]
  ] as const) {
    const at = date+"T"+utc+":00Z";
    assert(!sessionWindowComplete(venue,date,new Date(Date.parse(at)-1).toISOString()));
    assert(sessionWindowComplete(venue,date,at));
    assert(!sessionWindowComplete(venue,"2027-01-01",at));
  }

  for (const checkedAt of ["2026-12-25","2026-12-25T21:14:59Z","2026-12-24T23:59:59Z"]) {
    assert.equal(resolveObservedSession(next,{...sample,checkedAt},900_000).status,"PENDING");
  }
  for (const bad of [{complete:false},{predecessorSeen:false},{fresh:false}]) {
    const prior = {...sample,eastmoney:{...sample.eastmoney,...bad}};
    assert.equal(resolveObservedSession(next,prior,900_000).status,"PENDING");
  }
  assert.equal(resolve({...next,date:"2026-12-19"}),"CLOSED");
  assert.equal(resolve({...next,date:"2026-12-19",verifiedTrade:true}),"ERROR");
  assert.equal(resolve({...next,predecessor:undefined}),"PENDING");
  assert.equal(resolveObservedSession(next,sample).status,"CLOSED");
  assert.equal(resolveObservedSession(next,{...sample,checkedAt:"2026-12-25T21:29:59Z"}).status,"PENDING");
  assert.equal(resolveObservedSession(next,{...sample,checkedAt:"2026-12-25T21:30:00Z"}).status,"CLOSED");
  assert.equal(resolveObservedSession(next,{...sample,checkedAt:"2026-12-25T22:00:01Z"},1).status,"PENDING");
  const req: HistoryRequest = {...range,venue:"LSE"};
  const probe = async (a: unknown,b: unknown) => (await collectSessionHistory([req],
    async url => response(url.includes("yahoo") ? a : b)))[0]!;
  const d = "2026-12-23";
  const bars = (v: unknown[]) => yahoo("^FTSE","GBP","Europe/London",[d,d],v);
  const em = (lines: string[]) => east("100.FTSE",lines);
  for (const [a,b] of [
    [bars([10,11]),em([d+",1,10",d+",1,11"])],
    [bars([10]),em(["2026-12-32,1,10"])],
    [bars([10,-1]),em([d+",1,NaN"])],
    [yahoo("^FTSE","GBp","Europe/London",[d],[10]),east("1.FTSE",[])],
    [yahoo("SPY","GBP","Europe/London",[d],[10]),east("100.SPX",[])]
  ]) assert.deepEqual((await probe(a,b)).map(x => x.outcome),["invalid","invalid"]);
  for (const bad of [yahoo("^FTSE","GBP","Europe/London",[d,"2026-12-24"],[10,null]),
    yahoo("^FTSE","GBP","Europe/London",[],[10])]) {
    assert.equal((await probe(bad,em([])))[0].outcome,"invalid");
  }
  assert.deepEqual((await probe(yahoo("^FTSE","GBP","Europe/London",[],[]),em([]))).map(x => x.outcome),["empty","empty"]);
  const [failed] = await collectSessionHistory([{...req,attempt:2}],async url => {
    if (url.includes("yahoo")) throw new Error("private detail");
    return {ok:false,status:429,json:async () => null};
  });
  assert.deepEqual(failed!.map(x => x.outcome),["unavailable","unavailable"]);
  assert.equal(failed![1].httpStatus,429);
  assert.equal(failed![0].attempt,2);
  assert(!JSON.stringify(failed).includes("private detail"));
  await assert.rejects(collectSessionHistory([{...req,fromDate:"2026-02-30"}],async () => response(null)),/range/);
  await assert.rejects(collectSessionHistory([{...req,checkedAt:d+"T12:00:00Z"}],async () => response(null)),/window/);
  for (const [field,line] of [
    ["open","12,-,-,-,0"],["high","-,-,15,-,0"],["low","-,-,-,9,0"],["volume","-,-,-,-,123"]
  ]) {
    const partial = yahoo("^FTSE","GBP","Europe/London",[d],[null]);
    Object.assign(partial.chart.result[0].indicators.quote[0],{[field]:[10]});
    for (const item of await probe(partial,em([d+","+line]))) {
      assert.equal(item.outcome,"bars");
      assert.deepEqual(item.bars,[{priceDate:d}]);
    }
  }
  const noClose = yahoo("^FTSE","GBP","Europe/London",[d],[null]);
  Object.assign(noClose.chart.result[0].indicators.quote[0],{close:undefined,volume:[10]});
  assert.equal((await probe(noClose,em([])))[0].outcome,"bars");
  assert.deepEqual((await probe(bars([null,null]),em([d+",-,-,-,-,0"]))).map(x=>x.outcome),["invalid","invalid"]);
  const conflicting = yahoo("^FTSE","GBP","Europe/London",[d,d],[null,null]);
  Object.assign(conflicting.chart.result[0].indicators.quote[0],{open:[10,11]});
  assert.deepEqual((await probe(conflicting,em([d+",10,-",d+",11,-"]))).map(x=>x.outcome),["invalid","invalid"]);
}
