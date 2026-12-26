import { historicalListingCandidate, historicalClosureDates, calendarStatus, previousOpenForClosure, resolveMarketCalendar } from "../packages/shared/src/marketCalendar";
import assert from "node:assert/strict";
import { isFoundationOverdue } from "../packages/shared/src/marketCalendar";
assert.equal(isFoundationOverdue("2026-12-23","NYSE_ARCA",1,new Date("2026-12-28T09:00Z")),false);
assert.equal(isFoundationOverdue("2026-12-23","NYSE_ARCA",1,new Date("2026-12-29T08:00Z")),true);
import { evaluateSnapshotEligibility, resolveSnapshotAtOrBefore } from "../packages/shared/src/snapshotAvailability";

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
