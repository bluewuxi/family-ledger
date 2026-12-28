import { historicalListingCandidate, historicalClosureDates, calendarStatus, previousOpenForClosure, resolveMarketCalendar } from "../packages/shared/src/marketCalendar";
import assert from "node:assert/strict";
import { compareListedClose, type ListedDay } from "../packages/shared/src/listedSessionPrice";

function verifyListedSessionPrices() {
  const instrument = {id:"listed", active:true, assetType:"etf", priceUpdateEnabled:true, priceSource:"yahoo_finance",
    priceSourceSymbol:"FIX", priceSourceExchange:"NASDAQ", exchange:null, currency:"USD"} as const;
  const price = (day:string,closePrice:string) => ({id:day,instrumentId:"listed",priceDate:"2027-03-"+day,
    source:"Yahoo Finance",sourceSymbol:"FIX",currency:"USD" as const,closePrice,isEstimated:false,isAdjusted:false,
    updatedAt:"2027-03-11T00:00:00Z",createdAt:"2027-03-11T00:00:00Z"});
  const days: ListedDay[] = ["02","03","04","05","08","09"].map(d=>({
    instrumentId:"listed",sourceSymbol:"FIX",date:"2027-03-"+d,venue:"NASDAQ",revision:1,status:"OPEN",lookup:"missing"
  }));
  const compare = (date:string, history=days, prices=[price("01","10")]) => compareListedClose({
    instrument,prices,days:history,snapshotDate:"2027-03-"+date,effectiveFrom:"2027-03-02",fxReady:true
  });
  const cutover = (day:string) => compareListedClose({instrument,days:[],snapshotDate:"2026-12-26",
    effectiveFrom:"2026-12-26",fxReady:true,prices:[{...price("01","10"),priceDate:"2026-12-"+day}]});
  assert.equal(cutover("24")?.basis?.closePrice,"10");
  assert.equal(cutover("23")?.basis,null);
  const late = [price("01","10"),price("02","10.50"),price("05","11")];
  assert.equal(compare("04")?.basis?.closePrice,"10");
  assert.equal(compare("04",days,late)?.basis?.closePrice,"10.50");
  const unsafeBasis = days.map(day=>({...day,unsafe:day.date==="2027-03-02"}));
  assert.equal(compare("02",unsafeBasis,late)?.blocker,"unsafe_action");
  assert.equal(compare("04",unsafeBasis,late)?.basis,null);
  const manual = {...price("02","12"),source:"manual"};
  assert.equal(compare("02",days,[...late,manual]),undefined);
  assert.equal(compare("04",days,[...late,manual])?.basis,null);
  assert.equal(compare("05",days,late)?.basis?.closePrice,"11");
  assert.equal(compare("03")?.attention,"silent");
  assert.equal(compare("08")?.attention,"reminder");
  assert.equal(compare("09")?.attention,"review");
  assert.equal(compare("04",days.slice(1))?.basis,null);
  assert.equal(compare("04",days.map(d=>({...d,instrumentId:"other"})))?.basis,null);
  assert.equal(compareListedClose({instrument,prices:late,days,snapshotDate:"2027-03-04",
    effectiveFrom:"2027-03-02",fxReady:false})?.basis,null);
  assert.equal(compare("04",days,[{...price("01","10"),sourceSymbol:"OTHER"}])?.basis,null);
  assert.equal(compare("04",days,[{...price("01","10"),isEstimated:true}])?.basis,null);
  assert.equal(compare("04",days.map(d=>({...d,unsafe:true})))?.basis,null);
  assert.equal(compare("04",days.map(d=>({...d,lookup:"failed"})))?.basis,null);
  assert.equal(compare("04",days.map(d=>({...d,lookup:"failed"})))?.retry,true);
  assert.equal(compare("04",unsafeBasis,late)?.retry,false);
  const outage = compare("04",days.map(d=>({...d,lookup:"exhausted"})));
  assert.equal(outage?.missingSessions,0);
  assert.equal(outage?.trail[0].reason,"PRICE_SOURCE_UNAVAILABLE_AS_OF");
  assert.equal(outage?.trail[0].retry,true);
  const mixed = compare("04",days.map(d=>d.date.endsWith("04") ? {...d,status:"CLOSED",lookup:"unknown"} : {...d,lookup:"confirmed"}));
  assert.equal(mixed?.missingSessions,2);
  assert.deepEqual(mixed?.trail.map(d=>d.reason),["INSTRUMENT_SUSPENDED_AS_OF","INSTRUMENT_SUSPENDED_AS_OF","MARKET_CLOSED_AS_OF"]);
  assert.equal(compare("05",days.map(d=>({...d,lookup:"confirmed"})),late)?.conflict,true);
  assert.equal(compare("01"),undefined);
}
verifyListedSessionPrices();
import { isFoundationOverdue, publicationDate, type FundSessions } from "../packages/shared/src/marketCalendar";
assert.equal(isFoundationOverdue("2026-12-23","NYSE_ARCA",1,new Date("2026-12-28T09:00Z")),false);
assert.equal(isFoundationOverdue("2026-12-23","NYSE_ARCA",1,new Date("2026-12-29T08:00Z")),true);
import { evaluateSnapshotEligibility, resolveSnapshotAtOrBefore } from "../packages/shared/src/snapshotAvailability";

function verifyObservedFunds() {
  const venues = ["NZX","NYSE_ARCA"];
  const valuation = "2026-12-24";
  const evidence: FundSessions = {effectiveFrom:valuation,sessions:[]};
  const record = (day:string, exchange:"NZX"|"NYSE_ARCA",status:"OPEN"|"CLOSED"|"ERROR") =>
    evidence.sessions.push({exchange,session_date:"2026-12-"+day,status});
  const due = (lag:number) => publicationDate(venues,valuation,lag,evidence);
  assert.equal(due(0),valuation);
  assert.equal(due(1),null);
  record("25","NZX","CLOSED");
  record("25","NYSE_ARCA","CLOSED");
  record("28","NZX","CLOSED");
  record("29","NZX","OPEN");
  record("30","NZX","OPEN");
  record("30","NYSE_ARCA","OPEN");
  assert.equal(due(1),null,"An unresolved US day cannot be skipped to a later known opening");
  assert.equal(publicationDate(["NZX","NZX"],valuation,1,evidence),"2026-12-29");
  assert.equal(isFoundationOverdue("2026-12-23","NYSE_ARCA",1,new Date("2026-12-29T06:00Z"),evidence),false);
  record("24","NZX","OPEN");
  record("24","NYSE_ARCA","OPEN");
  record("29","NYSE_ARCA","ERROR");
  const overdue = (time:string) => isFoundationOverdue("2026-12-23","NYSE_ARCA",1,new Date(time),evidence);
  assert.equal(overdue("2026-12-31T10:00Z"),false);
  const corrected = evidence.sessions.at(-1)!;
  corrected.status="OPEN";
  assert.equal(due(1),"2026-12-29");
  assert.equal(due(2),"2026-12-30");
  assert.equal(overdue("2026-12-29T07:59Z"),false);
  assert.equal(overdue("2026-12-29T08:00Z"),true);
  assert.equal(isFoundationOverdue(valuation,"NYSE_ARCA",1,new Date("2026-12-29T08:00Z"),evidence),false);
  assert.equal(isFoundationOverdue(null,"NYSE_ARCA",1,new Date("2026-12-31T08:00Z"),evidence),false);
  corrected.status="CLOSED";
  assert.equal(due(1),"2026-12-30");
  assert.equal(due(2),null);
  assert.equal(overdue("2026-12-29T08:00Z"),false);
  assert.equal(publicationDate(["NZX","NASDAQ"],valuation,1,evidence),null);
  assert.equal(publicationDate(["NZX"],"2027-12-31",1,{effectiveFrom:"2027-12-31",sessions:[
    {exchange:"NZX",session_date:"2028-01-03",status:"OPEN"}]}),"2028-01-03");
}
verifyObservedFunds();

const inputs = [{ instrumentId: "security", requiresDailyPrice: true, priceDate: "2026-10-30" }];
assert.equal(evaluateSnapshotEligibility({ snapshotDate: "2026-10-31", inputs }).status, "ready");
assert.equal(evaluateSnapshotEligibility({ snapshotDate: "2026-11-02", inputs }).status, "pending");
assert.equal(evaluateSnapshotEligibility({ snapshotDate: "2026-11-02", inputs: [{ ...inputs[0], priceDate: "2026-11-02" }] }).status, "ready");
assert.equal(evaluateSnapshotEligibility({ snapshotDate: "2026-10-31", inputs: [{ ...inputs[0], priceDate: null }] }).status, "pending");
assert.equal(evaluateSnapshotEligibility({ snapshotDate: "2026-10-31", inputs: [{ ...inputs[0], priceDate: "2026-11-02" }] }).status, "pending");
assert.throws(() => evaluateSnapshotEligibility({ snapshotDate: "2026-02-30", inputs }));
assert.equal(evaluateSnapshotEligibility({ snapshotDate: "2026-10-31", inputs, fxInputs: [{ currency: "NZD", rateDate: null }] }).status, "pending");
assert.equal(evaluateSnapshotEligibility({ snapshotDate: "2026-10-31", inputs, fxInputs: [{ currency: "NZD", rateDate: "2026-11-02" }] }).status, "pending");
const history = [{ snapshotDate: "2026-11-03", amount: "120" }, { snapshotDate: "2026-10-30", amount: "100" }];
const carried = resolveSnapshotAtOrBefore(history, "2026-11-02");
assert.equal(carried.actualSnapshotDate, "2026-10-30");
assert.equal(carried.isFallback, true);
assert.equal(carried.value?.amount, "100");
assert.equal(resolveSnapshotAtOrBefore(history, "2026-10-29").value, null);
assert.equal(resolveSnapshotAtOrBefore(history, "2026-11-03").isFallback, false);
assert.equal(resolveSnapshotAtOrBefore([{ snapshotDate: "2026-11-03", valid: false }], "2026-11-03", row => row.valid).value, null);
assert.equal(previousOpenForClosure("SSE", "2026-10-07"), "2026-09-30");
// MD-CALENDAR-001: session dates are local to the venue, including adjacent closures.
assert.equal(previousOpenForClosure("NASDAQ", "2026-12-24"), null);
assert.equal(previousOpenForClosure("LSE", "2026-12-28"), "2026-12-24");
assert.equal(previousOpenForClosure("NASDAQ", "2027-01-01"), "2026-12-31");
assert.equal(previousOpenForClosure("SZSE", "2026-10-07"), "2026-09-30");
for (const venue of ["SSE", "SZSE"]) {
  const listing = { assetType:"etf", exchange:venue, priceSource:"eastmoney", priceSourceExchange:null,
    priceSourceSymbol:"SYM", priceUpdateEnabled:true };
  for (const [prior, first, last, reopen] of [
    ["2026-12-31","01-01","01-01","01-04"], ["2027-02-04","02-05","02-12","02-15"],
    ["2027-04-02","04-05","04-05","04-06"], ["2027-04-30","05-03","05-05","05-06"],
    ["2027-06-08","06-09","06-09","06-10"], ["2027-09-14","09-15","09-15","09-16"],
    ["2027-09-30","10-01","10-07","10-08"]
  ] as const) {
    for (const day of [first, last]) {
      assert.equal(resolveMarketCalendar(listing, "2027-" + day).requiredClose, prior, venue + " " + day);
    }
    assert.equal(resolveMarketCalendar(listing, "2027-" + reopen).requiredClose, null);
  }
  assert.equal(calendarStatus(venue,"2026-12-31",[]).urgency,"current");
  assert.equal(calendarStatus(venue,"2027-11-01",[]).annualUpdate,true);
  assert.equal(resolveMarketCalendar(listing,"2028-01-03").complete,false);
}
assert.equal(previousOpenForClosure("HKEX", "2026-12-25"), null);
assert.equal(previousOpenForClosure("NASDAQ", "2030-12-25"), null);
assert.equal(previousOpenForClosure("NZX","2026-10-26"), "2026-10-23");
for (const symbol of ["FS_US_500","FS_NASDAQ_100","FS_TOTAL_WORLD","USF.NZ","NEW"]) {
  const kernel = symbol === "USF.NZ";
  const underlyingExchange = symbol === "FS_NASDAQ_100" || symbol === "NEW" ? "NASDAQ" : "NYSE_ARCA";
  const target = { assetType:"mutual_fund", exchange:kernel ? "KERNEL" : "INVESTNOW",
    priceSourceExchange:kernel ? "NZX" : "INVESTNOW", priceSource:kernel ? "kernel_estimate" : "custom",
    priceSourceSymbol:symbol, priceUpdateEnabled:true, underlyingExchange, pricePublicationLag:kernel ? 2 : 1 };
  const rule = resolveMarketCalendar(target,"2026-12-21");
  assert.deepEqual(rule.expectedPublication, {date:kernel ? "2026-12-23" : "2026-12-22",time:"19:00",zone:"Pacific/Auckland"});
  assert.deepEqual(resolveMarketCalendar(target,"2026-11-26").closures,[underlyingExchange]);
  assert.deepEqual(resolveMarketCalendar(target,"2026-10-26").closures,["NZX"]);
  assert.deepEqual(resolveMarketCalendar(target,"2026-12-25").closures,["NZX",underlyingExchange]);
  assert.equal(resolveMarketCalendar(target,"2026-12-25").requiredClose,null);
  assert.equal(resolveMarketCalendar(target,"2026-10-23").expectedPublication?.date,kernel ? "2026-10-28" : "2026-10-27");
  assert.equal(resolveMarketCalendar(target,"2026-12-31").expectedPublication?.date,kernel ? "2027-01-06" : "2027-01-05");
  assert.equal(resolveMarketCalendar({...target,pricePublicationLag:0},"2026-12-21").expectedPublication?.date,"2026-12-21");
  assert.equal(resolveMarketCalendar({...target,priceUpdateEnabled:false},"2026-12-21").expectedPublication,null);
  assert.equal(resolveMarketCalendar({...target,underlyingExchange:"SSE"},"2026-12-31").expectedPublication?.date,kernel ? "2027-01-06" : "2027-01-05");
  assert.equal(resolveMarketCalendar({...target,underlyingExchange:"SSE"},"2027-12-31").expectedPublication,null);
  for (const underlyingExchange of [null,"NZX"]) assert.deepEqual(resolveMarketCalendar({...target,underlyingExchange},"2026-12-21").venues,["NZX"]);
}
for (const [remaining, urgency] of [[61,"review"],[60,"due"],[31,"due"],[30,"urgent"],[8,"urgent"],[7,"critical"],[0,"critical"],[-1,"gap"]] as const) {
  const day = new Date(Date.UTC(2027,11,31-remaining)).toISOString().slice(0,10);
  assert.equal(calendarStatus("SSE",day,[]).urgency,urgency);
}
assert.equal(calendarStatus("SSE","2026-11-01",[]).annualUpdate,false);
assert.equal(historicalClosureDates.length,13);
const nasdaq = {assetType:"etf",priceSource:"yahoo_finance",exchange:"NASDAQ",priceSourceExchange:null,priceSourceSymbol:"SYM",priceUpdateEnabled:true};
for (const day of ["2026-01-19","2026-05-26","2026-12-22","2025-11-26","2027-11-26"]) {
  assert.equal(historicalListingCandidate(nasdaq,day),null);
}
assert.equal(historicalListingCandidate(nasdaq,"2026-06-19"),"2026-06-18");
assert.equal(historicalListingCandidate({...nasdaq,exchange:"LSE"},"2026-06-19"),null);
console.log("Snapshot availability fixtures passed.");
