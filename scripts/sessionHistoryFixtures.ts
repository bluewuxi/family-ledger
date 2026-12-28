import assert from "node:assert/strict";
import { resolveObservedSession, sessionWindowComplete } from "@family-ledger/shared";
import { collectSessionHistory, type HistoryRequest } from "../apps/jobs/src/providers/sessionHistory";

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

export async function verifySessionHistory() {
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
