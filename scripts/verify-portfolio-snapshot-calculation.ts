import { previewFundConfiguration, previewMarketClosureImpact } from "./fundrock-snapshot-audit-model";
import assert from "node:assert/strict";
import { readAllRows } from "../apps/api/src/repositories/readAllRows";
import { loadCurrencyTrend, reconstructCurrencyTrend } from "../apps/api/src/services/currencyHistoryService";
import {
  calculateHoldings,
  calculatePortfolioSnapshotValuation,
  withSnapshotEligibility, previewHistoricalClosures,
  convertSnapshotAmount,
  type AccountType,
  type AssetType,
  type CurrencyCode,
  type ExchangeRateRecord,
  type Instrument,
  type InvestmentAccount,
  type InvestmentTransaction,
  type JobRun,
  type MarketRegion,
  type PortfolioSnapshotValuation,
  type PriceRecord,
  type PriceSource
} from "@family-ledger/shared";
import { generatePortfolioSnapshot } from "../apps/jobs/src/services/portfolioSnapshotGenerationService";
import { maintainPortfolioSnapshots } from "../apps/jobs/src/services/snapshotRepairService";

const inventoryRows = [
  ...["FS_TOTAL_WORLD","FS_US_500","FS_NASDAQ_100"].map(symbol=>({
    id:symbol,symbol,asset_type:"pie_fund",currency:"NZD",price_source:"custom",exchange:"INVESTNOW",price_source_symbol:symbol
  })),
  {id:"kernel",symbol:"KN_SP500",asset_type:"pie_fund",currency:"NZD",active:false,price_source:"kernel_estimate",
    exchange:"KERNEL",price_source_symbol:"USF.NZ",price_source_exchange:"NZX"}
];
const preview = previewMarketClosureImpact({investment_accounts:[],transactions:[],exchange_rates:[],instrument_prices:[],
  portfolio_snapshot_headers:[],portfolio_account_snapshots:[],kernel_price_anchors:[],instruments:inventoryRows});
assert.deepEqual(preview.inventory, {pieCount:4,mutualCount:0,missing:[],duplicates:[],mismatched:[],unexpectedCount:0,matchesPreMigration:true});
const replaced = (change: Record<string,unknown>) => previewFundConfiguration([...inventoryRows.slice(0,3),{...inventoryRows[3],...change}]);
const duplicate = replaced({symbol:"FS_TOTAL_WORLD"});
assert.deepEqual(duplicate.inventory.missing,["KN_SP500"]);
assert.deepEqual(duplicate.inventory.duplicates,["FS_TOTAL_WORLD"]);
assert.equal(duplicate.funds.length,2);
assert.equal(duplicate.inventory.matchesPreMigration,false);
for (const change of [{price_source_exchange:"NYSE_ARCA"},{price_source_symbol:"KN_SP500"},{currency:"USD"},{id:"FS_US_500"}]) {
  const result = replaced(change);
  assert.equal(result.inventory.matchesPreMigration,false);
  assert(result.inventory.mismatched.includes("KN_SP500"));
  assert(!result.funds.some(f=>f.symbol==="KN_SP500"));
}
const extra = previewFundConfiguration([...inventoryRows,{symbol:"OTHER",asset_type:"pie_fund",active:false}]);
assert.equal(extra.inventory.unexpectedCount,1);
assert.equal(extra.inventory.matchesPreMigration,false);
const converted = previewFundConfiguration(inventoryRows.map(row=>({...row,asset_type:"mutual_fund"})));
assert.equal(converted.inventory.matchesPreMigration,false);
assert.equal(converted.inventory.mutualCount,4);
assert.deepEqual(converted.funds,preview.funds);
assert.equal(new Set(preview.dates.map(row=>row.date)).size,13);
assert.equal(preview.dates.filter(row=>row.evidenceRequired).length,2);
assert.deepEqual(preview.funds.map(f=>[f.symbol,f.candidateExchange,f.proposedLag]), [
  ["FS_TOTAL_WORLD","NYSE_ARCA",1], ["FS_US_500","NYSE_ARCA",1],
  ["FS_NASDAQ_100","NASDAQ",1], ["KN_SP500","NYSE_ARCA",2]
]);
const snapshotDate = "2026-05-22";
const accounts = [account("account-a", "Hatch"), account("account-b", "InvestNow")];
const instruments = [
  instrument("usd-security", "US ETF", "USD", "etf"),
  instrument("nzd-security", "NZ Fund", "NZD", "mutual_fund"),
  instrument("usd-cash", "USD Cash", "USD", "cash"),
  instrument("cny-cash", "CNY Cash", "CNY", "cash")
];
const transactions = [
  transaction("t1", "account-a", "usd-security", "buy", "2026-05-20", "2", "50", "100", "USD"),
  transaction("t2", "account-b", "nzd-security", "buy", "2026-05-20", "3", "30", "90", "NZD"),
  transaction("t3", "account-a", "usd-cash", "deposit", "2026-05-20", null, null, "10", "USD"),
  transaction("t4", "account-b", "cny-cash", "deposit", "2026-05-20", null, null, "100", "CNY"),
  transaction("future", "account-a", "usd-security", "buy", "2026-05-23", "100", "1", "100", "USD")
];
const prices = [
  price("p1", "usd-security", "2026-05-22", "70", "USD"),
  price("p2", "usd-security", "2026-05-21", "65", "USD"),
  price("future-price", "usd-security", "2026-05-23", "1000", "USD"),
  price("p3", "nzd-security", "2026-05-22", "40", "NZD"),
  price("p4", "nzd-security", "2026-05-21", "39", "NZD")
];
const rates = [
  rate("r0", "NZD", "2026-05-20", "0.5"),
  rate("r1", "NZD", "2026-05-22", "0.6"),
  rate("r2", "CNY", "2026-05-22", "0.14"),
  rate("future-rate", "NZD", "2026-05-23", "0.9")
];

const holdings = calculateHoldings(
  transactions.filter((record) => record.tradeDate <= snapshotDate),
  accounts,
  instruments,
  { fxRates: rates.filter((record) => record.rateDate <= snapshotDate) }
);
// MD-VALUE-001: closure only applies to the matching venue and exact prior open close.
const holiday = "2026-12-25";
const listed = { ...instruments[0], priceSource: "yahoo_finance" as const, priceSourceExchange: "NASDAQ", priceUpdateEnabled: true };
const close = { ...prices[0], priceDate: "2026-12-24", source:"Yahoo Finance", sourceSymbol:listed.priceSourceSymbol };
function checkClosure(date: string, record: PriceRecord, target: Instrument = listed) {
  const input = {snapshotDate:date, accounts, instruments:[target], prices:[record], fxRates:rates, holdings:holdings.filter(h=>h.instrumentId===target.id)};
  const valuation = withSnapshotEligibility(calculatePortfolioSnapshotValuation(input), input);
  assert.deepEqual(withSnapshotEligibility(valuation, input), valuation);
  return valuation;
}
for (const [day, prior, venue] of [
  ["05-25","05-22","NASDAQ"],["06-19","06-18","NYSE_ARCA"],["06-19","06-18","SZSE"],
  ["07-03","07-02","NASDAQ"],["08-31","08-28","LSE"],["09-07","09-04","NASDAQ"],
  ["09-25","09-24","SZSE"],...["01","02","05","06","07"].map(d => ["10-"+d,"09-30","SZSE"]),
  ["11-26","11-25","NASDAQ"],["10-26","10-23","NZX"],["10-05","09-30","SSE"]
]) {
  const target = {...listed, priceSourceExchange:venue, priceSource:(venue === "SZSE" || venue === "SSE" ? "eastmoney" : "yahoo_finance") as PriceSource};
  const record = {...close, priceDate:"2026-"+prior, source:target.priceSource==="eastmoney" ? "Eastmoney":"Yahoo Finance"};
  const input = {snapshotDate:"2026-"+day, accounts, instruments:[target], prices:[record], fxRates:rates, holdings:holdings.filter(h=>h.instrumentId===target.id)};
  const valuation = calculatePortfolioSnapshotValuation(input);
  assert.equal(withSnapshotEligibility(valuation,input).publicationStatus,"pending");
  const preview = previewHistoricalClosures(valuation,input);
  if (venue === "NZX" || venue === "SSE") assert.equal(preview.publicationStatus,"pending");
  else {
    assert.equal(preview.publicationStatus,"ready");
    assert.equal(preview.warnings.find(w=>w.code==="MARKET_CLOSED_AS_OF")?.priceDate,record.priceDate);
    assert.equal(previewHistoricalClosures(valuation,{...input,fxRates:[]}).publicationStatus,"pending");
  }
}
const exact = { ...close, priceDate: holiday };
const adjustedWinner = { ...exact, id: "adjusted", source: "manual", isAdjusted: true };
const mixed = {snapshotDate: holiday, accounts, instruments: [listed], prices: [exact, adjustedWinner],
  fxRates: rates, holdings: holdings.filter(h=>h.instrumentId === listed.id)};
assert.equal(withSnapshotEligibility(calculatePortfolioSnapshotValuation(mixed), mixed).publicationStatus, "pending");
assert.equal(checkClosure(holiday, adjustedWinner).publicationStatus, "pending");
const openVenue = {...listed, id:"open", priceSourceExchange:"HKEX"};
const partial = {...mixed, instruments:[listed,openVenue], prices:[close],
  holdings:[...mixed.holdings,{...mixed.holdings[0],instrumentId:openVenue.id}]};
const pendingMixed = withSnapshotEligibility(calculatePortfolioSnapshotValuation(partial),partial);
assert.deepEqual(pendingMixed.missingInstrumentIds,[openVenue.id]);
assert.equal(pendingMixed.publicationStatus,"pending");
const holidayValue = checkClosure(holiday, close);
assert.equal(holidayValue.publicationStatus, "ready");
assert.equal(holidayValue.warnings.find(w=>w.code==="MARKET_CLOSED_AS_OF")?.priceDate, "2026-12-24");
assert.equal(checkClosure("2026-11-26", {...close, priceDate:"2026-11-25"}).publicationStatus,"pending");
assert.equal(checkClosure(holiday, {...close, priceDate:"2026-12-23"}).missingPriceDates?.[listed.id],close.priceDate);
assert.equal(checkClosure(holiday, {...close, isAdjusted:true}).publicationStatus,"pending");
assert.equal(checkClosure(holiday, {...close, source:"manual"}).publicationStatus,"pending");
assert.equal(checkClosure(holiday, close, {...listed,priceSourceExchange:"HKEX"}).publicationStatus,"pending");
assert.equal(checkClosure(holiday, {...close,priceDate:holiday}).warnings.some(w=>w.code==="MARKET_CLOSED_AS_OF"), false);

// FX-HISTORY-001 / FX-IMPACT-001: USD deposit, saved reporting FX, missing and mismatched days.
const first = "2026-05-21", second = "2026-05-22";
const history = {
  accounts:[accounts[0]], instruments:[instruments[2]], prices:[],
  transactions:[{...transactions[2],grossAmount:"100"}, {...transactions[2],id:"next",tradeDate:second}],
  fx:[rate("a","NZD",first,"0.6666666667"), rate("b","NZD",second,"0.625"), rate("c","CNY",first,"0.125")],
  anchors:[first, second].map((date,i)=>({ snapshot_date:date, account_id:accounts[0].id, market_value_usd:i?"110":"100",
    portfolio_snapshot_headers:{usd_to_nzd_rate:i?"1.6":"1.4999999999",usd_to_cny_rate:"8"} }))
};
const trend = reconstructCurrencyTrend(history, "NZD", first, second);
const competingRates = [rate("old","NZD",second,"0.55","Alpha"),
  {...rate("new","NZD",second,"0.625","Beta"),fetchedAt:second+"T12:00:00.000Z"}];
for (const candidates of [competingRates,[...competingRates].reverse()]) {
  const alternative = {...history,fx:[history.fx[0],history.fx[2],...candidates]};
  assert.deepEqual(reconstructCurrencyTrend(alternative,"NZD",first,second),trend);
  assert.deepEqual(reconstructCurrencyTrend(alternative,"NZD",second,second).points[0],trend.points[1]);
}
assert.deepEqual(trend.effects.all, { change:"26.00", fx:"10.00", nativeChange:"16.00", rounding:"0.00" });
assert.equal(reconstructCurrencyTrend(history,"USD",first,second).effects.all?.fx,"0.00");
assert.equal(reconstructCurrencyTrend(history,"NZD",first,"2026-05-23").effects.all,undefined);
assert.equal(reconstructCurrencyTrend({...history,anchors:history.anchors.map(a=>({...a,market_value_usd:"0"}))},"NZD",first,second).points[0].status,"unreconciled");

const exit = reconstructCurrencyTrend({...history,
  instruments: [...history.instruments, instrument("nzd-cash", "Local cash", "NZD", "cash")],
  transactions: [history.transactions[0], transaction("local","account-a","nzd-cash","deposit",first,null,null,"60","NZD"),
    transaction("out","account-a","usd-cash","withdrawal",second,null,null,"100","USD")],
  anchors: history.anchors.map((a,i)=>({...a,market_value_usd:i?"37.5":"140"}))
}, "NZD", first, second);
assert.equal(exit.points[1].rows.find(r=>r.currency==="USD")?.percentageOfTotal,"0.00");
assert.deepEqual(exit.effects.USD,{change:"-150.00", fx:"10.00",nativeChange:"-160.00",rounding:"0.00"});
assert.equal(exit.effects.NZD?.fx,"0.00");
const complete = calculatePortfolioSnapshotValuation({
  snapshotDate,
  holdings,
  accounts,
  prices,
  fxRates: rates
});

assert.equal(complete.marketValueUsd, "236.000000");
assert.equal(complete.costUsd, "169.000000");
assert.equal(complete.unrealizedGainUsd, "67.000000");
assert.equal(complete.dailyChangeUsd, "11.800000");
assert.equal(complete.dailyChangePct, "5.26315789");
assert.equal(complete.usdToNzdRate, "1.6666666667");
assert.equal(complete.usdToCnyRate, "7.1428571429");
assert.equal(convertSnapshotAmount(complete.marketValueUsd, "NZD", complete), "393.33");
assert.equal(convertSnapshotAmount(complete.marketValueUsd, "CNY", complete), "1685.71");
assert.equal(complete.accounts.length, 2);
assert.equal(complete.accounts.find((row) => row.accountId === "account-a")?.marketValueUsd, "150.000000");
assert.equal(complete.accounts.find((row) => row.accountId === "account-b")?.marketValueUsd, "86.000000");
assert.equal(holdings.find((holding) => holding.instrumentId === "usd-security")?.instrumentShortName, "usd-security");
assert.deepEqual(complete.warnings, []);

const fundInstruments = instruments.map(row => row.id === "nzd-security"
  ? { ...row, priceSource: "custom" as const, priceSourceSymbol: "FS_NASDAQ_100", priceUpdateEnabled: true }
  : row);
const fundPrices = prices.filter(row => row.id !== "p3").map(row => row.instrumentId === "nzd-security" ? { ...row, source: "FundRock" } : row);
const fundCarry = withSnapshotEligibility(calculatePortfolioSnapshotValuation({ snapshotDate, holdings, accounts, prices: fundPrices, fxRates: rates }),
  { holdings, instruments: fundInstruments, prices: fundPrices, fxRates: rates });
assert.equal(fundCarry.publicationStatus, "ready", "Non-listed FundRock NAV may carry over a weekday");
assert.equal(fundCarry.warnings.find(row => String(row.code) === "FUND_NAV_AS_OF")?.priceDate, "2026-05-21");
assert.equal(fundCarry.accounts.find(row => row.accountId === "account-b")?.warnings.find(row => String(row.code) === "FUND_NAV_AS_OF")?.priceDate, "2026-05-21");
assert.equal(fundCarry.marketValueUsd, "234.200000");
assert.deepEqual(withSnapshotEligibility(fundCarry, { holdings, instruments: fundInstruments, prices: fundPrices, fxRates: rates }), fundCarry,
  "Repeated ordinary historical calculation must keep the actual NAV date without duplicate notices");
const historicalFundCases = [
  { snapshotDate: "2026-06-01", navDate: "2026-05-29" },
  { snapshotDate: "2026-07-10", navDate: "2026-07-09" },
  { snapshotDate: "2026-11-26", navDate: "2026-11-25" },
  { snapshotDate: "2026-11-27", navDate: "2026-11-25" },
  { snapshotDate: "2026-11-30", navDate: "2026-11-27" }
];
for (const { snapshotDate: date, navDate } of historicalFundCases) {
  const datedPrices = [price(`fund-${date}`, "nzd-security", navDate, "39", "NZD", "FundRock")];
  const fundHoldings = holdings.filter(row => row.instrumentId === "nzd-security");
  const input = { holdings: fundHoldings, instruments: fundInstruments, prices: datedPrices, fxRates: rates };
  const originalInputs = JSON.stringify(input);
  const raw = calculatePortfolioSnapshotValuation({ snapshotDate: date, holdings: fundHoldings, accounts, prices: datedPrices, fxRates: rates });
  const valued = withSnapshotEligibility(raw, input);
  assert.equal(valued.publicationStatus, "ready", `${date} must use ordinary FundRock as-of eligibility without an effective-date cutoff`);
  assert.equal(valued.marketValueUsd, "105.300000", "Historical valuation must keep the applicable as-of FX rate");
  assert.equal(valued.warnings.find(row => row.code === "FUND_NAV_AS_OF")?.priceDate, navDate);
  assert.equal(valued.accounts.find(row => row.accountId === "account-b")?.warnings.find(row => row.code === "FUND_NAV_AS_OF")?.priceDate, navDate);
  assert.deepEqual(withSnapshotEligibility(valued, input), valued);
  assert.equal(JSON.stringify(input), originalInputs, "Eligibility must not fill or mutate dated source prices");
  assert.equal(withSnapshotEligibility(raw, {...input,prices:datedPrices.map(row=>({...row,sourceSymbol:"FS_US_500"}))}).publicationStatus,"pending");
  assert.equal(withSnapshotEligibility(raw, {...input,instruments:fundInstruments.map(row=>({...row,assetType:"stock" as const}))}).publicationStatus,"pending");
  const adminis = datedPrices.map(row => ({ ...row, source: "Adminis (growth series)" }));
  assert.equal(withSnapshotEligibility(raw, { ...input, prices: adminis }).publicationStatus, "pending", "Removing the date limit must not extend Adminis weekday carry");
  assert.equal(withSnapshotEligibility(raw, { ...input, prices: adminis.map(row => ({ ...row, priceDate: date })) }).publicationStatus, "ready", "Exact-date Adminis prices retain ordinary eligibility");
}
const manualFundPrices = fundPrices.map(row => row.instrumentId === "nzd-security" ? { ...row, source: "manual" } : row);
assert.equal(withSnapshotEligibility({ ...complete, snapshotDate: "2026-11-27" }, { holdings, instruments: fundInstruments, prices: manualFundPrices, fxRates: rates }).publicationStatus, "pending", "A selected transaction price is not a published NAV");
const estimatedFundPrices = fundPrices.map(row => row.instrumentId === "nzd-security" ? { ...row, source: "FundRock", isEstimated: true } : row);
assert.equal(withSnapshotEligibility({ ...complete, snapshotDate: "2026-11-27" }, { holdings, instruments: fundInstruments, prices: estimatedFundPrices, fxRates: rates }).publicationStatus, "pending");
const adjustedFundPrices = [...fundPrices, { ...fundPrices.find(row => row.instrumentId === "nzd-security")!, id: "adjusted", priceDate: "2026-11-26", source: "FundRock", isAdjusted: true }];
assert.equal(withSnapshotEligibility({ ...complete, snapshotDate: "2026-11-27" }, { holdings, instruments: fundInstruments, prices: adjustedFundPrices, fxRates: rates }).publicationStatus, "pending");
const oldWeekendAdjusted = adjustedFundPrices.map(row => row.id === "adjusted" ? { ...row, priceDate: "2026-11-20" } : row);
assert.equal(withSnapshotEligibility({ ...complete, snapshotDate: "2026-11-21" }, { holdings, instruments: fundInstruments, prices: oldWeekendAdjusted, fxRates: rates }).publicationStatus, "pending",
  "An adjusted FundRock winner must remain ineligible on historical weekends too");
const disabledFundInstruments = fundInstruments.map(row => ({ ...row, priceUpdateEnabled: false }));
const disabledFundValuation = withSnapshotEligibility({ ...complete, snapshotDate: "2026-11-27" }, { holdings, instruments: disabledFundInstruments, prices: adjustedFundPrices, fxRates: rates });
assert.equal(disabledFundValuation.publicationStatus, "ready", "Disabled targets retain their pre-existing manual valuation behavior");
assert.equal(disabledFundValuation.warnings.some(row => row.code === "FUND_NAV_AS_OF"), false);
const listedFund = fundInstruments.map(row => row.id === "nzd-security" ? { ...row, priceSource: "yahoo_finance" as const } : row);
assert.equal(withSnapshotEligibility(complete, { holdings, instruments: listedFund, prices: fundPrices, fxRates: rates }).publicationStatus, "pending");
const missingFund = fundPrices.filter(row => row.instrumentId !== "nzd-security");
assert.equal(withSnapshotEligibility(complete, { holdings, instruments: fundInstruments, prices: missingFund, fxRates: rates }).publicationStatus, "pending");

const automaticInstruments = instruments.map(row => row.assetType === "cash" ? row : { ...row, priceSource: "yahoo_finance" as const, priceUpdateEnabled: true });
const saturdayHoldings = calculateHoldings([
  ...transactions.filter(row => row.tradeDate <= snapshotDate),
  transaction("weekend-deposit", "account-a", "usd-cash", "deposit", "2026-05-23", null, null, "20", "USD")
], accounts, instruments, { fxRates: rates });
const saturday = withSnapshotEligibility(calculatePortfolioSnapshotValuation({ snapshotDate: "2026-05-23", accounts,
  holdings: saturdayHoldings, prices: prices.filter(row => row.priceDate <= snapshotDate), fxRates: rates.filter(row => row.rateDate <= snapshotDate) }),
  { holdings: saturdayHoldings, instruments: automaticInstruments, prices: prices.filter(row => row.priceDate <= snapshotDate), fxRates: rates.filter(row => row.rateDate <= snapshotDate) });
assert.equal(saturday.publicationStatus, "ready");
assert.equal(saturday.marketValueUsd, "256.000000", "weekend uses current ledger, not a copied Friday snapshot");
const monday = withSnapshotEligibility({ ...saturday, snapshotDate: "2026-05-25" }, { holdings: saturdayHoldings,
  instruments: automaticInstruments, prices: prices.filter(row => row.priceDate <= snapshotDate), fxRates: rates.filter(row => row.rateDate <= snapshotDate) });
assert.equal(monday.publicationStatus, "pending");
assert.deepEqual(monday.missingInstrumentIds?.sort(), ["nzd-security", "usd-security"]);

// Historical cash liabilities can exceed the marked value of the investment.
// Snapshot persistence must retain this signed net value without clamping it.
const signedHoldings = calculateHoldings([
  transaction("signed-buy", "account-a", "usd-security", "buy", "2026-05-20", "2", "50", "100", "USD"),
  transaction("signed-cash", "account-a", "usd-cash", "withdrawal", "2026-05-20", null, null, "100", "USD")
], accounts, instruments);
const signedSnapshot = calculatePortfolioSnapshotValuation({
  snapshotDate,
  holdings: signedHoldings,
  accounts,
  prices: [price("signed-price", "usd-security", snapshotDate, "49", "USD")],
  fxRates: rates
});
assert.equal(signedSnapshot.accounts.find((row) => row.accountId === "account-a")?.marketValueUsd, "-2.000000");
assert.equal(signedSnapshot.marketValueUsd, "-2.000000");

const missingLatest = calculatePortfolioSnapshotValuation({
  snapshotDate,
  holdings,
  accounts,
  prices: prices.filter((record) => record.instrumentId !== "nzd-security"),
  fxRates: rates
});
assert.equal(missingLatest.marketValueUsd, null);
assert.equal(missingLatest.costUsd, null);
assert.equal(missingLatest.unrealizedGainUsd, null);
assert.equal(missingLatest.dailyChangeUsd, null);
assert.deepEqual(missingLatest.warnings.map((warning) => warning.code), ["MISSING_LATEST_PRICE"]);

const missingPrevious = calculatePortfolioSnapshotValuation({
  snapshotDate,
  holdings,
  accounts,
  prices: prices.filter((record) => record.id !== "p4"),
  fxRates: rates
});
assert.equal(missingPrevious.marketValueUsd, "236.000000");
assert.equal(missingPrevious.dailyChangeUsd, "10.000000");
assert.equal(missingPrevious.dailyChangePct, "4.42477876");
assert.equal(missingPrevious.unrealizedGainUsd, "67.000000");
assert.deepEqual(missingPrevious.warnings, []);

const missingFx = calculatePortfolioSnapshotValuation({
  snapshotDate,
  holdings,
  accounts,
  prices,
  fxRates: rates.filter((record) => record.fromCurrency !== "CNY")
});
assert.equal(missingFx.marketValueUsd, null);
assert.equal(missingFx.dailyChangeUsd, null);
assert.deepEqual(missingFx.warnings.map((warning) => warning.code), ["MISSING_FX_RATE"]);

const unavailableCost = calculatePortfolioSnapshotValuation({
  snapshotDate,
  holdings: holdings.map((holding) =>
    holding.instrumentId === "nzd-security"
      ? { ...holding, costAmount: null, costAmountUsd: null, averageUnitCost: null }
      : holding
  ),
  accounts,
  prices,
  fxRates: rates
});
assert.equal(unavailableCost.marketValueUsd, "236.000000");
assert.equal(unavailableCost.costUsd, null);
assert.equal(unavailableCost.unrealizedGainUsd, null);
assert.equal(unavailableCost.dailyChangeUsd, "11.800000");
assert.deepEqual(unavailableCost.warnings.map((warning) => warning.code), ["COST_BASIS_UNAVAILABLE"]);

const duplicateProviderValuation = calculatePortfolioSnapshotValuation({
  snapshotDate,
  holdings,
  accounts,
  prices: [...prices, price("p3-provider", "nzd-security", "2026-05-22", "45", "NZD", "Provider")],
  fxRates: [...rates, rate("r1-provider", "NZD", "2026-05-22", "0.9", "Provider")]
});
assert.equal(duplicateProviderValuation.marketValueUsd, "236.000000");
assert.equal(duplicateProviderValuation.costUsd, "169.000000");
assert.equal(duplicateProviderValuation.dailyChangeUsd, "11.800000");

const reopened = calculateHoldings([
  transaction("old-buy", "account-a", "nzd-security", "buy", "2026-05-18", "1", "100", "100", "NZD"),
  transaction("old-sell", "account-a", "nzd-security", "sell", "2026-05-19", "1", "100", "100", "NZD"),
  transaction("new-buy", "account-a", "nzd-security", "buy", "2026-05-22", "1", "100", "100", "NZD")
], accounts, instruments, { fxRates: rates });
assert.equal(reopened[0]?.costAmountUsd, "60");
assert.deepEqual(reopened[0]?.warnings, []);

void main();

async function main(): Promise<void> {
  // Exercise the real 500-row paging helper against a synthetic five-year ledger.
  const days = Array.from({length:1826}, (_,i) => new Date(Date.parse(second)+i*86400000).toISOString().slice(0,10));
  const anchors = days.map((date,i) => ({...history.anchors[1], snapshot_date:date,
    market_value_usd:String(110 + 2*(70+i%5) + 3*40*0.625 + Math.floor(i/7))}));
  const trades = [...history.transactions,transactions[0],{...transactions[1],accountId:"account-a"},
    ...days.flatMap((date,i)=>i && i%7===0 ? [transaction("deposit-"+i,"account-a","usd-cash","deposit",date,null,null,"1","USD")] : []),
    transactions[1]]; // Excluded account.
  const quotes = days.flatMap((date,i)=>[price("us-"+i,"usd-security",date,String(70+i%5),"USD"),price("nz-"+i,"nzd-security",date,"40","NZD")]);
  const dailyFx = days.flatMap((date,i)=>[rate("nz-"+i,"NZD",date,"0.625"),rate("cn-"+i,"CNY",date,"0.125")]);
  let reads = 0;
  const paged = async <T>(data:T[]) => (await readAllRows<T>({range:async (from,to)=>{
    reads++;
    return {data:data.slice(from,to+1),error:null};
  }})).data;
  const sources = {
    getSnapshotWriteRevision: async () => {reads++;return "1";},
    listAccounts: async () => {reads++;return [{ ...accounts[0], purpose:"investment" as const }];},
    listTransactions: async () => paged(trades),
    listInstruments: async () => {reads++;return instruments;},
    listCurrencyAnchors: async () => paged(anchors),
    listCurrencyHistoryPrices: async (ids:string[],from:string) => {
      assert.equal(ids.length,2);
      assert.equal(from,second);
      reads++;
      return quotes.slice(0,2).concat(await paged(quotes.slice(2)));
    },
    listHistoricalValuationRates: async (from:string) => {
      assert.equal(from,second);
      reads++;
      return dailyFx.slice(0,2).concat(await paged(dailyFx.slice(2)));
    }
  };
  const load = () => loadCurrencyTrend("fixture","NZD",second,days.at(-1)!,false,sources);
  const start = performance.now();
  const full = await load();
  const cold = performance.now();
  assert.equal(reads,27);
  assert.equal(full.points.length,1826);
  assert.equal(full.effects.all?.change,"416.00");
  assert.equal(await load(),full);
  const cached = performance.now();
  assert.equal(reads,28);
  console.log(JSON.stringify({syntheticDays:full.points.length,coldMs:Math.round(cold-start),cachedMs:Math.round(cached-cold),
    bytes:Buffer.byteLength(JSON.stringify(full)),simulatedColdReads:27,cachedReads:1}));
  let revision="1";
  await assert.rejects(loadCurrencyTrend("fixture","NZD",second,second,true,{
    ...sources, getSnapshotWriteRevision:async()=>revision,
    listCurrencyAnchors:async()=>[{...anchors[0],get market_value_usd(){revision="2";return anchors[0].market_value_usd;}}]
  }),/inputs changed/);
  // FX-HISTORY-001: current purpose controls the entire range, including cached reads.
  const moved = { ...history.transactions[0], id:"moved", accountId:accounts[1].id };
  const both = history.anchors.map(a=>({...a,account_id:moved.accountId,market_value_usd:"100"}));
  let purpose: "investment" | "daily_expense" = "investment";
  const currentMembership = {
    ...sources,
    listAccounts: async () => [{...accounts[0],purpose:"investment" as const}, {...accounts[1],purpose}],
    listTransactions: async () => [...history.transactions,moved], // Defensive filter even with an over-inclusive source.
    listCurrencyAnchors: async () => purpose === "investment" ? [...history.anchors,...both] : history.anchors,
    listCurrencyHistoryPrices: async () => [],
    listHistoricalValuationRates: async () => history.fx,
    getSnapshotWriteRevision: async () => revision
  };
  const readMembership = () => loadCurrencyTrend("purpose-fixture","NZD",first,second,false,currentMembership);
  assert.equal((await readMembership()).points[0].rows[0].marketValue,"300.00");
  purpose="daily_expense";
  revision="3";
  assert.deepEqual(await readMembership(),trend);
  purpose="investment";
  revision="4";
  const missingAnchor = await loadCurrencyTrend("purpose-fixture","NZD",first,second,false,{
    ...currentMembership, listCurrencyAnchors:async()=>history.anchors
  });
  assert.ok(missingAnchor.points.every(point=>point.status==="unreconciled" && !point.rows.length));
  assert.deepEqual(missingAnchor.effects,{});
  const normallyPublished: string[] = [];
  const historicalSnapshots = new Map<string, PortfolioSnapshotValuation>();
  const requestedDates = historicalFundCases.slice(0, 2);
  const maintained = await maintainPortfolioSnapshots({ eventTime: "2026-11-28T00:00:00Z" }, {
    now: () => 0, requestCatchup: async () => { throw new Error("No historical catchup was authorized"); },
    assertUpstreamReady: async () => {}, advance: async () => true,
    listDates: async () => requestedDates.map(row => ({ snapshot_date: row.snapshotDate, repair_token: "guard", pending_from: null })),
    generate: async date => {
      const requested = requestedDates.find(row => row.snapshotDate === date)!;
      const repository = fakeSnapshotRepository(historicalSnapshots);
      repository.listSnapshotInstruments = async () => fundInstruments;
      repository.listSnapshotPrices = async () => [
        ...prices.filter(row => row.instrumentId !== "nzd-security" && row.priceDate <= date),
        price(`fund-${date}`, "nzd-security", requested.navDate, "39", "NZD", "FundRock")
      ];
      await generatePortfolioSnapshot({ snapshotDate: date, snapshotRepository: repository, jobRunRepository: fakeJobRunRepository() });
      const valuation = historicalSnapshots.get(date)!;
      assert.equal(valuation.publicationStatus, "ready");
      assert.equal(valuation.warnings.find(row => row.code === "FUND_NAV_AS_OF")?.priceDate, requested.navDate);
      assert.equal(valuation.accounts.find(row => row.accountId === "account-b")?.warnings.find(row => row.code === "FUND_NAV_AS_OF")?.priceDate, requested.navDate);
      normallyPublished.push(date);
    }
  });
  assert.equal(maintained, 2);
  assert.deepEqual(normallyPublished, requestedDates.map(row => row.snapshotDate), "The rule must not expand the maintenance-selected date set");
  const generatedSnapshots = new Map<string, PortfolioSnapshotValuation>();
  let deadlineWrites=0;
  const deadlineRepository = fakeSnapshotRepository(generatedSnapshots);
  deadlineRepository.upsertPortfolioSnapshot = async valuation => {deadlineWrites++; return {snapshotId:"unexpected",accountsWritten:valuation.accounts.length};};
  await assert.rejects(generatePortfolioSnapshot({snapshotDate,deadline:0,snapshotRepository:deadlineRepository,jobRunRepository:fakeJobRunRepository()}),/budget exhausted/);
  assert.equal(deadlineWrites,0);
  let attempts = 0, revisionReads = 0;
  const retryRepository = fakeSnapshotRepository(generatedSnapshots);
  const originalWrite = retryRepository.upsertPortfolioSnapshot;
  retryRepository.getSnapshotWriteRevision = async () => String(++revisionReads);
  retryRepository.upsertPortfolioSnapshot = async valuation => {
    if (++attempts === 1) throw Object.assign(new Error("concurrent transaction"), {code: "40001"});
    return originalWrite(valuation);
  };
  await generatePortfolioSnapshot({snapshotDate, snapshotRepository: retryRepository,jobRunRepository: fakeJobRunRepository()});
  assert.equal(attempts,2); assert.equal(revisionReads,2,"stale publication must reread inputs");
  const firstGeneration = await generatePortfolioSnapshot({
    snapshotDate,
    startedAt: "2026-05-22T01:00:00.000Z",
    now: () => new Date("2026-05-22T01:00:01.000Z"),
    snapshotRepository: fakeSnapshotRepository(generatedSnapshots),
    jobRunRepository: fakeJobRunRepository()
  });
  const secondGeneration = await generatePortfolioSnapshot({
    snapshotDate,
    startedAt: "2026-05-22T01:05:00.000Z",
    now: () => new Date("2026-05-22T01:05:01.000Z"),
    snapshotRepository: fakeSnapshotRepository(generatedSnapshots),
    jobRunRepository: fakeJobRunRepository()
  });
  assert.equal(firstGeneration.snapshotId, secondGeneration.snapshotId);
  assert.equal(generatedSnapshots.size, 1);
  assert.equal(generatedSnapshots.get(snapshotDate)?.marketValueUsd, "236.000000");

  console.log("Portfolio snapshot calculation verification: success");
}

function fakeSnapshotRepository(store: Map<string, PortfolioSnapshotValuation>) {
  return {
    getSnapshotWriteRevision: async () => "1",
    listSnapshotAccounts: async () => accounts,
    listSnapshotInstruments: async () => instruments,
    listSnapshotTransactions: async (date: string) => transactions.filter((record) => record.tradeDate <= date),
    listSnapshotPrices: async (date: string) => prices.filter((record) => record.priceDate <= date),
    listSnapshotExchangeRates: async (date: string) => rates.filter((record) => record.rateDate <= date),
    upsertPortfolioSnapshot: async (valuation: PortfolioSnapshotValuation) => {
      store.set(valuation.snapshotDate, valuation);
      return { snapshotId: `snapshot-${valuation.snapshotDate}`, accountsWritten: valuation.accounts.length };
    }
  };
}

function fakeJobRunRepository() {
  return {
    createJobRun: async (input: { jobName: string; jobStartedAt: string }): Promise<JobRun> =>
      jobRun("job-started", input.jobName, "started", input.jobStartedAt),
    finishJobRun: async (
      id: string,
      input: {
        status: "succeeded" | "failed";
        finishedAt: string;
        recordsInserted?: number;
        recordsSkipped?: number;
        errorMessage?: string | null;
      }
    ): Promise<JobRun> => ({
      ...jobRun(id, "generate-portfolio-snapshots", input.status, "2026-05-22T01:00:00.000Z"),
      jobFinishedAt: input.finishedAt,
      recordsInserted: input.recordsInserted ?? 0,
      recordsSkipped: input.recordsSkipped ?? 0,
      errorMessage: input.errorMessage ?? null
    })
  };
}

function account(id: string, name: string): InvestmentAccount {
  return {
    id,
    name,
    broker: null,
    accountType: "brokerage" satisfies AccountType,
    baseCurrency: "USD",
    marketRegion: "US",
    notes: null,
    createdByUserId: null,
    updatedByUserId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z"
  };
}

function instrument(
  id: string,
  name: string,
  currency: CurrencyCode,
  assetType: AssetType
): Instrument {
  return {
    id,
    symbol: id,
    name,
    shortName: id,
    description: null,
    marketRegion: "US" satisfies MarketRegion,
    exchange: "TEST",
    currency,
    assetType,
    isin: null,
    provider: null,
    priceSource: "manual" satisfies PriceSource,
    priceSourceSymbol: id,
    priceSourceExchange: null,
    priceUpdateEnabled: false,
    priceUpdatePriority: 9,
    sourceUrl: null,
    sourceCheckedAt: null,
    createdByUserId: null,
    updatedByUserId: null,
    notes: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z"
  };
}

function transaction(
  id: string,
  accountId: string,
  instrumentId: string,
  transactionType: InvestmentTransaction["transactionType"],
  tradeDate: string,
  quantity: string | null,
  priceValue: string | null,
  grossAmount: string | null,
  currency: CurrencyCode
): InvestmentTransaction {
  return {
    id,
    accountId,
    instrumentId,
    transactionType,
    tradeDate,
    settlementDate: null,
    quantity,
    price: priceValue,
    grossAmount,
    fee: "0",
    tax: "0",
    currency,
    adjustmentDirection: null,
    notes: null,
    createdByUserId: null,
    updatedByUserId: null,
    createdAt: `${tradeDate}T00:00:00.000Z`,
    updatedAt: `${tradeDate}T00:00:00.000Z`
  };
}

function price(
  id: string,
  instrumentId: string,
  priceDate: string,
  closePrice: string,
  currency: CurrencyCode,
  source = "manual"
): PriceRecord {
  return {
    id,
    instrumentId,
    priceDate,
    closePrice,
    currency,
    source,
    sourceSymbol: null,
    isAdjusted: false,
    createdAt: `${priceDate}T00:00:00.000Z`,
    updatedAt: `${priceDate}T00:00:00.000Z`
  };
}

function rate(
  id: string,
  fromCurrency: CurrencyCode,
  rateDate: string,
  rateValue: string,
  provider = "manual"
): ExchangeRateRecord {
  return {
    id,
    rateDate,
    fromCurrency,
    toCurrency: "USD",
    rate: rateValue,
    rateType: "valuation",
    provider,
    providerRateDate: rateDate,
    fetchedAt: `${rateDate}T00:00:00.000Z`,
    createdAt: `${rateDate}T00:00:00.000Z`,
    updatedAt: `${rateDate}T00:00:00.000Z`
  };
}

function jobRun(
  id: string,
  jobName: string,
  status: JobRun["status"],
  startedAt: string
): JobRun {
  return {
    id,
    jobName,
    status,
    jobStartedAt: startedAt,
    jobFinishedAt: null,
    recordsInserted: 0,
    recordsSkipped: 0,
    errorMessage: null,
    createdAt: startedAt,
    updatedAt: startedAt
  };
}
