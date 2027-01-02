import { selectTrendHoverDates } from "../apps/web/src/lib/trendHoverPoints";
import assert from "node:assert/strict";
import Decimal from "decimal.js";
import { buildProfitChartData, buildTrendChartData } from "../apps/web/src/lib/trendChartData";
import { buildColorSplitProfitChartData, buildColorSplitTrendChartData } from "../apps/web/src/lib/trendChartSeries";
import { convertSnapshotAmount, PORTFOLIO_TREND_RANGES, resolveSnapshotAtOrBefore } from "@family-ledger/shared";
import type { ExchangeRateRecord, InvestmentTransaction, PortfolioSnapshotSummary, PortfolioTrendPoint } from "@family-ledger/shared";
import {
  getPortfolioSnapshotsResponse,
  paginateSnapshotHistory,
  buildPortfolioTrend,
  buildSampledPortfolioPoints,
  calculatePrincipalPoints,
  getTrendRangeStart,
  type PrincipalEvent
} from "../apps/api/src/services/portfolioSnapshotService";

const rates: ExchangeRateRecord[] = [
  valuationRate("CNY", "2026-01-15", "0.1400000000"),
  valuationRate("NZD", "2026-01-15", "0.6000000000"),
  valuationRate("CNY", "2026-02-15", "0.1500000000"),
  valuationRate("NZD", "2026-02-15", "0.6000000000"),
  valuationRate("HKD", "2026-02-15", "0.1280000000"),
  valuationRate("NZD", "2026-03-15", "0.6000000000")
];

const principalEvents: PrincipalEvent[] = [
  { date: "2026-01-15", currency: "CNY", amount: decimal("7000") },
  { date: "2026-01-15", currency: "NZD", amount: decimal("500") },
  { date: "2026-02-15", currency: "USD", amount: decimal("100") },
  { date: "2026-02-15", currency: "HKD", amount: decimal("-780") }
];

const snapshots: PortfolioSnapshotSummary[] = [
  snapshot("2026-03-14", "100"),
  snapshot("2026-03-15", "110"),
  snapshot("2026-04-14", "120"),
  snapshot("2026-05-15", "130"),
  snapshot("2026-06-13", "140")
];

void main();

async function main(): Promise<void> {
  await verifySnapshotScope();
  await verifyDashboardTrendOrder();
  await verifyTrendLookups();
  await verifyPrincipalAtCloses();
  const carriedTodayCurve = buildTrendChartData([
    { date: "2026-11-03", portfolioValue: 110, totalInvestment: 100, snapshotDate: "2026-11-03" },
    { date: "2026-11-04", portfolioValue: 110, totalInvestment: 100, snapshotDate: "2026-11-03" }
  ], "120", "2026-11-04", "2026-11-04T04:00:00Z", { currentTotalInvestment: "105" });
  assert.deepEqual(carriedTodayCurve.map(point => point.date), ["2026-11-03", "2026-11-04"]);
  assert.equal(carriedTodayCurve.at(-1)?.liveValue, 120);
  assert.equal(carriedTodayCurve.at(-1)?.snapshotValue, null);
  assert.equal(carriedTodayCurve.at(-1)?.totalInvestment, 105);
  assert.deepEqual(buildProfitChartData(carriedTodayCurve).map(point => point.profitValue), [0, 5]);
  const carriedWithoutLive = buildTrendChartData([
    { date: "2026-11-04", portfolioValue: 110, totalInvestment: 100, snapshotDate: "2026-11-03" }
  ], null, null, "2026-11-04T04:00:00Z");
  assert.equal(carriedWithoutLive[0]?.snapshotDate, "2026-11-03");
  const missingPrincipalProfit = buildProfitChartData(buildTrendChartData([
    { date: "2026-06-01", portfolioValue: 100, totalInvestment: 100, snapshotDate: "2026-06-01" },
    { date: "2026-06-02", portfolioValue: 200, totalInvestment: null, snapshotDate: "2026-06-02" }
  ], null, null));
  assert.equal(missingPrincipalProfit[1]?.profitValue, null);
  const liveCurve = buildTrendChartData([
    {date:"2026-10-06",portfolioValue:120,totalInvestment:100},
    {date:"2026-10-07",portfolioValue:110,totalInvestment:100}
  ], "90", "2026-10-08", "2026-10-08T01:00:00Z", {currentTotalInvestment:"100"});
  const assetSeries = buildColorSplitTrendChartData(liveCurve);
  assert.equal(assetSeries.at(-1)?.snapshotNegativeValue, 90);
  assert.ok(assetSeries.some(point=>point.date.startsWith("__chart_crossing__")));
  assert.equal(assetSeries.at(-2)?.snapshotNegativeValue, 100);
  const profitSeries = buildColorSplitProfitChartData(buildProfitChartData(liveCurve));
  assert.equal(profitSeries.at(-1)?.profitNegativeValue, -30);
  assert.equal(profitSeries.at(-2)?.profitNegativeValue, -10);
  const crossingProfitCurve = buildTrendChartData([
    {date:"2026-10-06",portfolioValue:100,totalInvestment:100},
    {date:"2026-10-07",portfolioValue:110,totalInvestment:100}
  ], "90", "2026-10-08", "2026-10-08T01:00:00Z", {currentTotalInvestment:"100"});
  const crossingProfitSeries = buildColorSplitProfitChartData(buildProfitChartData(crossingProfitCurve));
  assert.equal(crossingProfitSeries.at(-1)?.profitNegativeValue, -10);
  assert.equal(crossingProfitSeries.at(-2)?.profitPositiveValue, 0);
  assert.equal(crossingProfitSeries.at(-2)?.profitNegativeValue, 0);
  const sameDateCurve = buildTrendChartData([
    {date:"2026-10-08",portfolioValue:110,totalInvestment:100}
  ], "120", "2026-10-08", "2026-10-08T01:00:00Z", {currentTotalInvestment:"100"});
  assert.deepEqual(buildColorSplitTrendChartData(sameDateCurve).map(p=>p.snapshotPositiveValue), [110,120]);
  assert.deepEqual(buildColorSplitProfitChartData(buildProfitChartData(sameDateCurve)).map(p=>p.profitPositiveValue), [0,10]);
  assert.equal(sameDateCurve[0]?.snapshotValue, 110);
  assert.equal(sameDateCurve[1]?.snapshotValue, null);
  const gapCurve = buildTrendChartData([
    {date:"2026-10-06",portfolioValue:120,totalInvestment:100},
    {date:"2026-10-07",portfolioValue:null,totalInvestment:100}
  ], "130", "2026-10-08", "2026-10-08T01:00:00Z", {currentTotalInvestment:"100"});
  assert.equal(buildColorSplitTrendChartData(gapCurve)[1]?.snapshotPositiveValue, null);
  assert.equal(buildColorSplitProfitChartData(buildProfitChartData(gapCurve))[1]?.profitPositiveValue, null);
  const principal = calculatePrincipalPoints({
    events: principalEvents,
    exactFxRates: rates,
    currency: "NZD",
    rangeStart: "2026-02-01",
    rangeEnd: "2026-03-15",
    inceptionDate: "2026-01-15"
  });

  assert.equal(principal.inceptionDate, "2026-01-15");
  assert.equal(principal.currentTotalInvestment, "2133.600000");
  assert.deepEqual(principal.principalPoints, [
    { date: "2026-02-01", totalInvestment: "2133.333333" },
    { date: "2026-02-15", totalInvestment: "2133.600000" },
    { date: "2026-03-15", totalInvestment: "2133.600000" }
  ]);
  assert.deepEqual(principal.warnings, []);

  const missingFx = calculatePrincipalPoints({
    events: [{ date: "2026-04-01", currency: "CNY", amount: decimal("100") }],
    exactFxRates: [],
    currency: "NZD",
    rangeStart: "2026-04-01",
    rangeEnd: "2026-04-30",
    inceptionDate: "2026-04-01"
  });

  assert.equal(missingFx.currentTotalInvestment, null);
  assert.equal(missingFx.principalPoints.every((point) => point.totalInvestment === null), true);
  assert.equal(missingFx.warnings.length, 2);

  assert.equal(getTrendRangeStart("inception", "2026-06-15", "2026-01-15"), "2026-01-15");
  assert.equal(getTrendRangeStart("3m", "2026-06-15", "2026-01-15"), "2026-03-15");

  const oneYearDaily = buildSampledPortfolioPoints({
    snapshots,
    range: "1y",
    rangeStart: "2026-03-15",
    rangeEnd: "2026-06-15"
  });

  assert.deepEqual(oneYearDaily.map((point) => [point.date, point.portfolioValue, point.snapshotDate]), [
    ["2026-03-15", "110", "2026-03-15"],
    ["2026-04-14", "120", "2026-04-14"],
    ["2026-05-15", "130", "2026-05-15"],
    ["2026-06-13", "140", "2026-06-13"],
    ["2026-06-15", "140", "2026-06-13"]
  ]);

  const shortRangeDaily = buildSampledPortfolioPoints({
    snapshots,
    range: "3m",
    rangeStart: "2026-05-22",
    rangeEnd: "2026-06-15"
  });

  assert.deepEqual(shortRangeDaily.map((point) => [point.date, point.portfolioValue, point.snapshotDate]), [
    ["2026-05-22", "130", "2026-05-15"],
    ["2026-06-13", "140", "2026-06-13"],
    ["2026-06-15", "140", "2026-06-13"]
  ]);

  const longRangeComplete = buildSampledPortfolioPoints({
    snapshots,
    range: "3y",
    rangeStart: "2024-06-15",
    rangeEnd: "2026-06-15"
  });
  const longRangeDates = longRangeComplete.map((point) => point.date);
  assert.equal(longRangeDates.includes("2026-06-08"), false);
  assert.equal(longRangeDates.includes("2026-06-15"), true);
  assert.equal(longRangeDates.includes("2026-06-13"), true);

  const historicalTrend = await buildPortfolioTrend({
    currency: "NZD",
    range: "1m",
    today: "2026-03-15",
    snapshots,
    principalTransactions: [],
    exactFxRates: []
  });

  assert.equal(historicalTrend.summary.rangeEnd, "2026-03-15");
  assert.equal(historicalTrend.points.at(-1)?.date, "2026-03-15");
  assert.equal(historicalTrend.points.some((point) => point.date > "2026-03-15"), false);

  const clampedTrend = await buildPortfolioTrend({
    currency: "NZD",
    range: "3m",
    today: "2026-06-15",
    snapshots,
    principalTransactions: [
      transaction("2026-05-22", "opening_balance", "NZD", "1000"),
      transaction("2026-05-27", "deposit", "NZD", "100")
    ],
    exactFxRates: []
  });

  assert.equal(clampedTrend.summary.rangeStart, "2026-05-22");
  assert.equal(clampedTrend.points[0]?.date, "2026-05-22");
  assert.equal(clampedTrend.points.some((point) => point.date < "2026-05-22"), false);
  assert.deepEqual(
    clampedTrend.points.find((point) => point.date === "2026-05-27"),
    {
      date: "2026-05-27",
      portfolioValue: "130",
      snapshotDate: "2026-05-15",
      liveValue: null,
      totalInvestment: "0.000000"
    }
  );

  const depositTrend = await buildPortfolioTrend({
    currency: "NZD", range: "1m", today: "2026-06-03",
    snapshots: [snapshot("2026-06-01", "1000")],
    principalTransactions: [transaction("2026-06-01", "deposit", "NZD", "1000"), transaction("2026-06-02", "deposit", "NZD", "500")],
    exactFxRates: []
  });
  assert.equal(depositTrend.points.find((point) => point.date === "2026-06-02")?.portfolioValue, "1000");
  assert.equal(depositTrend.points.at(-1)?.portfolioValue, "1000");
  assert.equal(depositTrend.points.at(-1)?.totalInvestment, "1000.000000");

  const recoveredTrend = await buildPortfolioTrend({
    currency: "NZD", range: "1m", today: "2026-06-03",
    snapshots: [snapshot("2026-06-01", "1000"), snapshot("2026-06-03", "1500")],
    principalTransactions: [transaction("2026-06-01", "deposit", "NZD", "1000"), transaction("2026-06-02", "deposit", "NZD", "500")],
    exactFxRates: []
  });
  const profit = buildProfitChartData(buildTrendChartData(recoveredTrend.points.map(toChartPoint), null, null));
  assert.deepEqual(profit.map((point) => point.profitValue), [0, 0, 0]);
  const withdrawalTrend = await buildPortfolioTrend({
    currency: "NZD", range: "1m", today: "2026-06-03",
    snapshots: [snapshot("2026-06-01", "1000")],
    principalTransactions: [transaction("2026-06-01", "deposit", "NZD", "1000"),
      { ...transaction("2026-06-02", "deposit", "NZD", "500"), transactionType: "withdrawal" }],
    exactFxRates: []
  });
  assert.equal(withdrawalTrend.points.at(-1)?.portfolioValue, "1000");
  assert.equal(withdrawalTrend.points.at(-1)?.totalInvestment, "1000.000000");

  const weekly = await buildPortfolioTrend({
    currency: "NZD", range: "3y", today: "2026-06-03",
    snapshots: [snapshot("2023-06-03", "1000"), snapshot("2026-06-01", "1500")],
    principalTransactions: [transaction("2023-06-03", "deposit", "NZD", "1000"), transaction("2026-06-01", "deposit", "NZD", "500")],
    exactFxRates: []
  });
  assert.equal(weekly.points.find((point) => point.date === "2026-06-01")?.portfolioValue, "1500");
  assert.equal(weekly.points.find((point) => point.date === "2026-06-01")?.snapshotDate, "2026-06-01");
  const history = [snapshot("2026-05-01", "100"), snapshot("2026-05-02", "110"), snapshot("2026-05-03", "120")];
  const page = paginateSnapshotHistory(history, { from: "2026-05-02", to: "2026-05-03", order: "desc", limit: 1, offset: 1 }, true);
  assert.deepEqual(page.pagination, { total: 2, limit: 1, offset: 1, hasMore: false });
  assert.equal(page.comparisons?.["snapshot-2026-05-02"]?.previousSnapshotDate, "2026-05-01");
  assert.equal(page.comparisons?.["snapshot-2026-05-02"]?.changeAmount, "10.00");
  assert.equal(page.comparisons?.["snapshot-2026-05-02"]?.changePct, "10.0000");
  // Historical FX is attached to each snapshot rather than replaced by current rates.
  const historicalFxRows = [
    { ...snapshot("2026-05-01", "0"), marketValue: convertSnapshotAmount("100", "NZD", { usdToNzdRate: "2", usdToCnyRate: "7" }) },
    { ...snapshot("2026-05-02", "0"), marketValue: convertSnapshotAmount("100", "NZD", { usdToNzdRate: "3", usdToCnyRate: "7" }) }
  ];
  assert.equal(paginateSnapshotHistory(historicalFxRows, { from: "2026-05-02", to: "2026-05-02", order: "desc", limit: 20, offset: 0 }, true).comparisons?.["snapshot-2026-05-02"]?.changeAmount, "100.00");
  const noBaseline = paginateSnapshotHistory(history, { from: "2026-05-01", to: "2026-05-03", order: "asc", limit: 1, offset: 0 }, true);
  assert.equal(noBaseline.comparisons?.["snapshot-2026-05-01"]?.changeAmount, null);
  for (const baseline of [null, "0", "-10"]) {
    const boundary = paginateSnapshotHistory([{ ...history[0]!, marketValue: baseline }, history[1]!], { from: "2026-05-02", to: "2026-05-03", order: "desc", limit: 20, offset: 0 }, true);
    assert.equal(boundary.comparisons?.["snapshot-2026-05-02"]?.changePct, null);
  }
  console.log("Portfolio trend verification: success");
}

function decimal(value: string) {
  return new Decimal(value);
}

function valuationRate(fromCurrency: ExchangeRateRecord["fromCurrency"], rateDate: string, rate: string): ExchangeRateRecord {
  return {
    id: `${fromCurrency}:${rateDate}`,
    fromCurrency,
    toCurrency: "USD",
    rateDate,
    rate,
    rateType: "valuation",
    provider: "test",
    providerRateDate: rateDate,
    fetchedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z"
  };
}

function toChartPoint(point: PortfolioTrendPoint) {
  return {
    ...point,
    portfolioValue: point.portfolioValue === null ? null : Number(point.portfolioValue),
    totalInvestment: point.totalInvestment === null ? null : Number(point.totalInvestment)
  };
}

async function verifyDashboardTrendOrder() {
  const first = transaction("2026-01-15", "deposit", "NZD", "100");
  const second = transaction("2026-02-15", "deposit", "NZD", "50");
  const third = transaction("2026-03-15", "deposit", "NZD", "10");
  const today = "2026-03-16";
  // One NZD buys four CNY at inception and three at both later deposits.
  const exactFxRates = [first, second, third].flatMap(event => [
    valuationRate("NZD", event.tradeDate, event === first ? "0.60" : "0.45"),
    valuationRate("CNY", event.tradeDate, "0.15")
  ]);
  for (const [currency, initial, later, live, principal, profit] of [
    ["NZD", "99", "150", "165", "160.000000", 6],
    ["CNY", "396", "450", "495", "580.000000", -81]
  ] as const) {
    const history = [snapshot(first.tradeDate, initial), snapshot(third.tradeDate, later)].map(row => ({ ...row, currency }));
    for (const principalTransactions of [[first, second, third], [third, second, first], [second, first, third]]) {
      const { trend } = await getPortfolioSnapshotsResponse({
        purpose: "investment", currency, includeTrend: "true", trendRange: "1y", to: today
      }, {
        listPortfolioSnapshots: async () => assert.fail("Expected the dashboard history path"),
        loadPortfolioHistory: async () => ({ snapshots: history, principalTransactions }),
        buildPortfolioTrend: input => buildPortfolioTrend({ ...input, exactFxRates })
      });
      assert.ok(trend);
      assert.equal(trend.summary.inceptionDate, first.tradeDate);
      assert.equal(trend.summary.rangeStart, first.tradeDate);
      assert.equal(trend.summary.currentTotalInvestment, principal);
      const chart = buildTrendChartData(trend.points.map(toChartPoint), live, today, today + "T04:00:00Z", {
        currentTotalInvestment: trend.summary.currentTotalInvestment
      });
      assert.equal(buildProfitChartData(chart).at(-1)?.profitValue, profit);
    }
  }
}

async function verifyPrincipalAtCloses() {
  const history = [snapshot("2026-03-15", "80"), snapshot("2026-01-15", "100"),
    snapshot("2026-02-15", null), snapshot("2026-04-01", "0")];
  const first = transaction("2026-01-15", "deposit", "NZD", "10");
  const later = { ...first, tradeDate: "2026-02-15", currency: "HKD" as const };
  const missing = { ...later, tradeDate: "2026-03-01", currency: "CNY" as const };
  const latest = { ...later, tradeDate: "2026-04-01" };
  const input = { currency: "NZD" as const, range: "inception" as const, today: "2026-04-01", snapshots: history,
    principalTransactions: [latest, later, first, missing, missing], exactFxRates: rates };
  const original = structuredClone(input);
  const result = await buildPortfolioTrend(input);
  assert.equal(result.summary.currentTotalInvestment, null);
  assert.ok(result.principalPoints.every(point => point.totalInvestment === null));
  assert.deepEqual(result.summary.warnings.map(w => [w.transactionDate, w.currency]), [
    ["2026-04-01", "HKD"], ["2026-04-01", "NZD"], ["2026-03-01", "CNY"], ["2026-03-01", "NZD"]
  ]);
  assert.deepEqual(result.points.map(p => [p.snapshotDate, p.totalInvestment]), [
    ["2026-01-15", "10.000000"], ["2026-01-15", "10.000000"], ["2026-01-15", "10.000000"],
    ["2026-03-15", null], ["2026-04-01", null]
  ]);
  assert.deepEqual(input, original);

  // Count real FX lookups independently of wall time and the number of stored closes.
  let indexReads = 0, conversions = 0;
  const exactFxRates = rates.map(rate => ({
    ...rate,
    get rateDate() { indexReads++; return rate.rateDate; },
    get rate() { conversions++; return rate.rate; }
  }));
  const valid = await buildPortfolioTrend({ ...input, exactFxRates, principalTransactions: [later, first] });
  assert.equal(valid.points.at(-1)?.totalInvestment, "12.133333");
  assert.equal(indexReads, rates.length, "Build the FX index once per trend");
  assert.equal(conversions, 2, "Read the source and display rates once for the converted event");
}

async function verifyTrendLookups() {
  const today = "2024-03-31";
  const history = [
    snapshot("2024-03-30", null), snapshot("2024-02-29", null), snapshot("2024-03-02", "-2"),
    snapshot("2024-02-29", "0"), snapshot("2024-02-29", "99"), snapshot("2023-12-01", "100")
  ];
  const original = structuredClone(history);
  const deposits = ["2023-11-01", "2024-02-01", "2024-03-01", "2024-03-03"].map(date => transaction(date, "deposit", "NZD", "10"));
  for (const range of PORTFOLIO_TREND_RANGES) {
    const rangeStart = [getTrendRangeStart(range, today, deposits[0].tradeDate), deposits[0].tradeDate].sort()[1];
    const inRange = (date: string) => date >= rangeStart && date <= today;
    const dates = [rangeStart, ...history.map(row => row.snapshotDate).filter(inRange), today];
    const eventDates = [rangeStart, ...deposits.map(row => row.tradeDate).filter(inRange), today];
    const principalAt = (date: string) => (10 * deposits.filter(row => row.tradeDate <= date).length).toFixed(6);
    const reference = (date: string) => {
      const row = resolveSnapshotAtOrBefore(history, date, item => item.marketValue !== null).value;
      return { date, portfolioValue: row?.marketValue ?? null, snapshotDate: row?.snapshotDate ?? null, liveValue: null };
    };
    assert.deepEqual(buildSampledPortfolioPoints({ snapshots: history, range, rangeStart, rangeEnd: today }),
      [...new Set(dates)].sort().map(reference));
    const result = await buildPortfolioTrend({ currency: "NZD", range, today, snapshots: history, principalTransactions: deposits, exactFxRates: [] });
    assert.deepEqual(result, {
      points: [...new Set([...dates, ...eventDates])].sort().map(reference).map(point => ({
        ...point, totalInvestment: principalAt(point.snapshotDate ?? point.date)
      })),
      principalPoints: [...new Set(eventDates)].sort().map(date => ({ date, totalInvestment: principalAt(date) })),
      summary: { range, rangeStart, rangeEnd: today, currency: "NZD", inceptionDate: deposits[0].tradeDate,
        currentTotalInvestment: "40.000000", cumulativeMovement: null, warnings: [] }
    });
  }
  assert.deepEqual(history, original);
  const bounds = { range: "1m" as const, rangeStart: "2024-02-29", rangeEnd: today };
  assert.deepEqual(buildSampledPortfolioPoints({ ...bounds, snapshots: [] }).map(p => p.snapshotDate), [null, null]);
  assert.throws(() => buildSampledPortfolioPoints({ ...bounds, snapshots: [snapshot("2023-02-29", null)] }), /real YYYY-MM-DD/);
  assert.throws(() => buildSampledPortfolioPoints({ ...bounds, snapshots: [], rangeEnd: "2024-04-31" }), /real YYYY-MM-DD/);

  const credit = { ...deposits[1], movementId: "transfer", movementRole: "credit" as const };
  const debit = { ...credit, movementRole: "debit" as const, transactionType: "withdrawal" as const };
  const trend = (principalTransactions: InvestmentTransaction[]) => buildPortfolioTrend({
    currency: "NZD", range: "1y", today, snapshots: history, principalTransactions, exactFxRates: []
  });
  assert.equal((await trend([deposits[0], debit, credit])).summary.currentTotalInvestment, "10.000000");
  assert.equal((await trend([deposits[0], credit])).summary.currentTotalInvestment, "20.000000");
  const missing = await trend([deposits[0], { ...credit, currency: "CNY" }]);
  assert.equal(missing.points.at(-1)?.totalInvestment, null);
  assert.equal(missing.summary.warnings[0]?.code, "MISSING_PRINCIPAL_FX_RATE");

  for (const size of [90, 180, 365, 730]) {
    let reads = 0;
    const rows = Array.from({ length: size }, (_, i) => {
      const date = new Date(Date.UTC(2021, 0, i + 1)).toISOString().slice(0, 10);
      return { ...snapshot(date, String(i)), get snapshotDate() { reads++; return date; } };
    });
    const result = await buildPortfolioTrend({ currency: "NZD", range: "inception", today: rows[size - 1].snapshotDate,
      snapshots: rows, principalTransactions: [transaction(rows[0].snapshotDate, "deposit", "NZD", "10")], exactFxRates: [] });
    assert.equal(result.points.length, size);
    assert.ok(reads <= size * 30, `Sorted history of ${size} days required ${reads} date reads`);
  }
}

function snapshot(snapshotDate: string, marketValue: string | null): PortfolioSnapshotSummary {
  return {
    id: `snapshot-${snapshotDate}`,
    snapshotDate,
    currency: "NZD",
    marketValue,
    cost: null,
    unrealizedGain: null,
    dailyChange: null,
    dailyChangePct: null,
    usdToNzdRate: "0.6000000000",
    usdToCnyRate: "0.1400000000",
    warnings: [],
    accounts: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z"
  };
}

function transaction(
  tradeDate: string,
  transactionType: "opening_balance" | "deposit",
  currency: "NZD",
  grossAmount: string
): InvestmentTransaction {
  return {
    id: `transaction-${tradeDate}`,
    accountId: "account",
    instrumentId: "cash",
    instrumentSymbol: "CASH_NZD",
    instrumentName: "NZD Cash",
    instrumentShortName: "NZD现金",
    instrumentAssetType: "cash",
    transactionType,
    tradeDate,
    settlementDate: null,
    quantity: null,
    price: null,
    grossAmount,
    fee: "0",
    tax: "0",
    currency,
    adjustmentDirection: null,
    transactionSource: "manual",
    linkedTransactionId: null,
    settlementCurrency: null,
    settlementAmount: null,
    notes: null,
    createdByUserId: null,
    updatedByUserId: null,
    createdAt: `${tradeDate}T00:00:00.000Z`,
    updatedAt: `${tradeDate}T00:00:00.000Z`
  };
}

const hoverFixture = Array.from({ length: 90 }, (_, index) => ({ date: new Date(Date.UTC(2026, 0, index + 1)).toISOString().slice(0, 10), value: index, snapshotValue: index, liveValue: null, totalInvestment: 0 }));
assert.equal(selectTrendHoverDates(hoverFixture, "1m").size, 90);
const weeklyHover = selectTrendHoverDates(hoverFixture, "3m");
assert.ok(weeklyHover.size >= 13 && weeklyHover.size <= 15);
assert.ok(weeklyHover.has(hoverFixture[0]!.date));
assert.ok(weeklyHover.has(hoverFixture[89]!.date));
assert.equal(selectTrendHoverDates(hoverFixture, "1y").size, 4);
assert.equal(selectTrendHoverDates([{ date: "2026-04-01", value: 0, snapshotValue: null, liveValue: null, totalInvestment: 0 }], "1y").size, 0);
assert.ok(selectTrendHoverDates([{ date: "2026-04-01", value: 10, snapshotValue: null, liveValue: 10, totalInvestment: 0, isSynthetic: true }], "1y").has("2026-04-01"));

async function verifySnapshotScope(): Promise<void> {
  // FX-HISTORY-001: reject ambiguous selectors before any historical read.
  const scoped = {currency:"USD",includeCurrencyTrend:"true",user:{id:"fixture"} as import("@family-ledger/shared").AuthenticatedUser};
  for (const input of [{},{purpose:"daily_expense"},{purpose:"investment",limit:"1"},{purpose:"investment",includeComparison:"true"}]) {
    await assert.rejects(getPortfolioSnapshotsResponse({...scoped,...input}), /investment purpose/);
  }
  const days = ["2026-05-01", "2026-05-02", "2026-05-03"];
  const rows = (purpose?: string) => days.map(day => snapshot(day, purpose === "investment" ? "100" : purpose === "daily_expense" ? "20" : purpose === "education" ? "5" : "125"));
  const calls: string[] = [];
  const trend = await buildPortfolioTrend({ currency: "USD", range: "1m", today: days[2], snapshots: rows("investment"), principalTransactions: [], exactFxRates: [] });
  const dependencies: NonNullable<Parameters<typeof getPortfolioSnapshotsResponse>[1]> = {
    listPortfolioSnapshots: async input => {
      calls.push(input.purpose ?? "all");
      const result = rows(input.purpose).filter(row => row.snapshotDate >= input.from && row.snapshotDate <= input.to);
      if(input.order === "desc") result.reverse();
      return input.limit === undefined ? result : result.slice(0,input.limit);
    },
    loadPortfolioHistory: async (_user, _currency, _to, bypass) => { calls.push(bypass ? "raw-bypass" : "raw-cache"); return { snapshots: rows("investment"), principalTransactions: [] }; },
    buildPortfolioTrend: async input => { assert(!input.snapshots || input.snapshots.every(row => row.marketValue === "100")); return trend; }
  };
  for(const purpose of [undefined,"investment","daily_expense","education"]) {
    for(const bypassCache of [undefined,"true"]) {
      const input = { from: days[0], to: days[2], currency: "USD", purpose, bypassCache };
      const plain = await getPortfolioSnapshotsResponse(input,dependencies);
      for(const flags of [{includeTrend:"true"},{offset:"0"},{includeComparison:"true"},{offset:"0",includeTrend:"true",includeComparison:"true"}]) {
        const response = await getPortfolioSnapshotsResponse({...input,...flags},dependencies);
        assert.deepEqual(response.snapshots,plain.snapshots, "scope changed");
        if(flags.includeTrend) assert.deepEqual(response.trend,trend);
      }
      const page = await getPortfolioSnapshotsResponse({...input,from:days[1],order:"desc",limit:"1",offset:"1",includeTrend:"true",includeComparison:"true"},dependencies);
      assert.equal(page.snapshots[0]?.snapshotDate,days[1]);
      assert.equal(page.comparisons?.[page.snapshots[0]!.id]?.previousSnapshotDate,days[0]);
      const latest = await getPortfolioSnapshotsResponse({to:days[2],currency:"USD",purpose,order:"desc",limit:"1",includeTrend:"true",bypassCache},dependencies);
      assert.equal(latest.snapshots[0]?.snapshotDate,days[2]);
    }
  }
  assert(calls.includes("raw-cache") && calls.includes("raw-bypass"));
  const defaults = await getPortfolioSnapshotsResponse({currency:"USD",includeTrend:"true"},dependencies);
  assert.equal(defaults.snapshots[0]?.snapshotDate,"2026-05-03");
  const fallback = await getPortfolioSnapshotsResponse({ from: "2026-05-04", to: "2026-05-04", currency: "USD", purpose: "investment" }, dependencies);
  assert.equal(fallback.resolution?.actualSnapshotDate, "2026-05-03");
  assert.equal(fallback.resolution?.isFallback, true);
  assert.equal(fallback.snapshots[0]?.snapshotDate, "2026-05-03");
  await assert.rejects(getPortfolioSnapshotsResponse({currency:"USD",purpose:"invalid"},dependencies));
}
