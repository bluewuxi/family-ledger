import { dashboardCopy } from "../apps/web/src/i18n/investmentCopy";
import { readFileSync } from "node:fs";
import { parseTemplate, type JsonObject } from "./deployment-policy";
import assert from "node:assert/strict";
import { normalizeQuery } from "../apps/api/src/services/spendingValidation";
import { bankDate } from "../apps/api/src/services/spendingCsvParser";
import { formatDateTimeInTimeZone, getAppBusinessDate, getAppBusinessDayEndInstant, shiftCalendarDateMonths, getMarketDateForAppBusinessDate } from "@family-ledger/shared";
import { createGeneratePortfolioSnapshotsHandler } from "../apps/jobs/src/handlers/generatePortfolioSnapshots";
import { formatHoursMinutes, formatAppBusinessDayCountdown } from "../apps/web/src/lib/timeFormat";
import { buildProfitChartData, buildTrendChartData, calculateTrendCumulativeMovement, getLiveValuationDot } from "../apps/web/src/lib/trendChartData";

void main();

async function main(): Promise<void> {
  assert.equal(shiftCalendarDateMonths("2026-05-31", -3), "2026-02-28");
  assert.equal(shiftCalendarDateMonths("2024-05-31", -3), "2024-02-29");
  assert.throws(() => shiftCalendarDateMonths("2026-02-30", -3));
  // Spending dates use bank-specific calendar formats, never locale guessing or portfolio cutoffs.
  assert.equal(bankDate("20260924", "ccb_debit"), "2026-09-24");
  assert.equal(bankDate("20260924", "ccb_credit"), "2026-09-24");
  assert.equal(bankDate("01/02/26", "bnz"), "2026-02-01");
  assert.throws(() => bankDate("02/30/26", "bnz"));
  assert.equal(normalizeQuery({ month: "2026-06" }).from, "2026-06-01");
  assert.equal(normalizeQuery({ month: "2026-06" }).to, "2026-06-30");
  assert.equal(getAppBusinessDate("2026-05-27T21:59:59.000Z"), "2026-05-27");
  assert.equal(getAppBusinessDate("2026-05-27T22:00:00.000Z"), "2026-05-28");
  assert.equal(getAppBusinessDate("2026-05-28T01:30:00.000Z"), "2026-05-28");
  assert.equal(getAppBusinessDayEndInstant("2026-05-27T21:59:59.000Z"), "2026-05-27T22:00:00.000Z");
  assert.equal(getAppBusinessDayEndInstant("2026-05-27T22:00:00.000Z"), "2026-05-28T22:00:00.000Z");

  const timestamp = "2026-05-28T00:30:00.000Z";
  const shanghaiTime = formatDateTimeInTimeZone(timestamp, "Asia/Shanghai");
  const aucklandTime = formatDateTimeInTimeZone(timestamp, "Pacific/Auckland");
  assert.notEqual(shanghaiTime, aucklandTime);

  const template = parseTemplate(readFileSync("infra/aws/template.yaml", "utf8"));
  const parameters = template.Parameters as Record<string, JsonObject>;
  assert.equal(parameters.UpdateFxRatesScheduleExpression.Default, "cron(5 6 ? * TUE-SAT *)");
  assert.equal(parameters.UpdatePricesScheduleExpression.Default, "cron(10 6 ? * TUE-SAT *)");
  assert.equal(parameters.GeneratePortfolioSnapshotsScheduleExpression.Default, "cron(30 6 * * ? *)");
  const resources = Object.values(template.Resources as Record<string, { Type: string; Properties: JsonObject }>);
  const schedules = resources.filter(resource => resource.Type === "AWS::Scheduler::Schedule");
  assert.equal(schedules.length, 5);
  for (const { Properties: props } of schedules) {
    assert.deepEqual(props.FlexibleTimeWindow, { Mode: "OFF" });
    assert(typeof props.ScheduleExpressionTimezone === "string" ? props.ScheduleExpressionTimezone === "Pacific/Auckland" : JSON.stringify(props.ScheduleExpressionTimezone) === JSON.stringify({ Ref: "ScheduledJobsTimezone" }));
    const target = props.Target as { Input: string; RetryPolicy: { MaximumRetryAttempts: number; MaximumEventAgeInSeconds: number } };
    assert(target.Input.includes("<aws.scheduler.scheduled-time>"));
    assert(target.Input.includes("<aws.scheduler.execution-id>"));
    assert.deepEqual(target.RetryPolicy, { MaximumEventAgeInSeconds: 3600, MaximumRetryAttempts: 2 });
  }
  assert(!resources.some(resource => resource.Type === "AWS::Events::Rule"));

  assert.equal(dashboardCopy("businessDayChange", "zh-CN"), "本日变动");
  assert.equal(dashboardCopy("businessDayChange", "en"), "Current business-day change");
  assert.match(dashboardCopy("dailyEligibility", "zh-CN"), /本交易日/u);
  assert.equal(getMarketDateForAppBusinessDate("2026-10-08", "US"), "2026-10-07");
  assert.equal(getMarketDateForAppBusinessDate("2026-10-08", "UK"), "2026-10-07");
  assert.equal(getMarketDateForAppBusinessDate("2026-10-08", "CN"), "2026-10-08");
  assert.equal(getMarketDateForAppBusinessDate("2026-01-01", "US"), "2025-12-31");
  assert.doesNotMatch(dashboardCopy("businessDayChange", "zh-CN"), /今日变动/u);
  assert.equal(formatHoursMinutes(201), "03小时 21分");

  assert.equal(formatAppBusinessDayCountdown(new Date("2026-05-27T21:59:59Z")), "交易日 2026-05-27 将于 00小时 01分 结束");

  const layout = readFileSync("apps/web/src/components/Layout.tsx", "utf8");
  assert.doesNotMatch(layout, /<time/u);
  assert.doesNotMatch(layout, /setInterval\(.*60_000/u);

  const aShareOpenTime = "2026-05-29T02:18:00.000Z";
  const sameDayLiveChart = buildTrendChartData(
    [{ date: "2026-05-29", portfolioValue: 100, totalInvestment: null }],
    "110",
    "2026-05-29",
    aShareOpenTime
  );
  assert.equal(sameDayLiveChart.length, 2);
  assert.equal(sameDayLiveChart[0]?.date, "2026-05-29");
  assert.equal(sameDayLiveChart[0]?.snapshotValue, 100);
  assert.equal(sameDayLiveChart[0]?.liveValue, null);
  assert.equal(sameDayLiveChart[1]?.date, "__live_endpoint__2026-05-29");
  assert.equal(sameDayLiveChart[1]?.liveValue, 110);

  const previousDayLiveChart = buildTrendChartData(
    [{ date: "2026-05-28", portfolioValue: 100, totalInvestment: null }],
    "110",
    "2026-05-29",
    aShareOpenTime
  );
  assert.equal(previousDayLiveChart.at(-1)?.date, "2026-05-29");
  assert.equal(previousDayLiveChart.at(-1)?.liveValue, 110);

  const sampledRangeLiveChart = buildTrendChartData(
    [{ date: "2026-05-28", portfolioValue: 100, totalInvestment: null }],
    "110",
    "2026-05-29",
    aShareOpenTime,
    {}
  );
  assert.deepEqual(sampledRangeLiveChart, [
    {
      date: "2026-05-28",
      value: 100,
      snapshotValue: 100,
      liveValue: null,
      totalInvestment: null,
      snapshotDate: null
    },
    {
      date: "2026-05-29",
      value: 110,
      snapshotValue: null,
      liveValue: 110,
      totalInvestment: null,
      isSynthetic: true
    }
  ]);

  const currentPrincipalChart = buildTrendChartData([{ date: "2026-05-28", portfolioValue: 100, totalInvestment: 100 }], "120", "2026-05-29", aShareOpenTime, { currentTotalInvestment: "120" });
  assert.equal(buildProfitChartData(currentPrincipalChart).at(-1)?.profitValue, 0);
  assert.equal(buildTrendChartData([{ date: "2026-05-28", portfolioValue: 100, totalInvestment: 100 }], "120", "2026-05-29", aShareOpenTime, { currentTotalInvestment: null }).length, 1);
  const profitChart = buildProfitChartData([
    {
      date: "2026-05-28",
      value: 100,
      snapshotValue: 100,
      liveValue: null,
      totalInvestment: 80,
      snapshotDate: "2026-05-28"
    },
    {
      date: "2026-05-29",
      value: 110,
      snapshotValue: 110,
      liveValue: null,
      totalInvestment: null,
      snapshotDate: "2026-05-29"
    },
    {
      date: "2026-05-30",
      value: 140,
      snapshotValue: 140,
      liveValue: null,
      totalInvestment: 120,
      snapshotDate: "2026-05-30"
    }
  ]);
  assert.deepEqual(profitChart.map((point) => [point.date, point.profitValue]), [
    ["2026-05-28", 0],
    ["2026-05-29", null],
    ["2026-05-30", 0]
  ]);

  const unavailable = buildTrendChartData([
    { date: "2026-05-28", portfolioValue: 1000, totalInvestment: 1000 },
    { date: "2026-05-29", portfolioValue: null, totalInvestment: 1500 }
  ], null, null);
  assert.equal(calculateTrendCumulativeMovement(unavailable), null);
  assert.equal(buildProfitChartData(unavailable).at(-1)?.profitValue, null);
  const recovered = buildTrendChartData([
    { date: "2026-05-29", portfolioValue: null, totalInvestment: 1000 }
  ], "1100", "2026-05-29", aShareOpenTime);
  assert.equal(calculateTrendCumulativeMovement(recovered), "100");
  assert.equal(recovered.length, 1);
  for (const liveValue of ["1600", "1400"]) {
    const isolated = buildTrendChartData([
      { date: "2026-05-28", portfolioValue: 1000, totalInvestment: 1000 },
      { date: "2026-05-29", portfolioValue: null, totalInvestment: 1500 }
    ], liveValue, "2026-05-29", aShareOpenTime);
    assert.deepEqual(getLiveValuationDot(isolated), { r: 4 });
    assert.equal(isolated[0]?.liveValue, null);
    assert.equal(isolated.at(-1)?.liveValue, Number(liveValue));
    assert.equal(calculateTrendCumulativeMovement(isolated), String(Number(liveValue) - 1500));
  }
  assert.equal(getLiveValuationDot(unavailable), false);
  assert.deepEqual(getLiveValuationDot(sameDayLiveChart), { r: 4 });
  assert.equal(sameDayLiveChart.some(point => point.date.startsWith("__live_midpoint__")), false);
  assert.equal(buildProfitChartData(sameDayLiveChart).some((point) => point.date.startsWith("__live_midpoint__")), false);

  const staleQuoteChart = buildTrendChartData(
    [{ date: "2026-05-28", portfolioValue: 100, totalInvestment: null }],
    "110",
    "2026-05-28",
    aShareOpenTime
  );
  assert.deepEqual(staleQuoteChart, [
    {
      date: "2026-05-28",
      value: 100,
      snapshotValue: 100,
      liveValue: null,
      totalInvestment: null,
      snapshotDate: null
    }
  ]);

  let generatedSnapshotDate: string | null = null;
  const handler = createGeneratePortfolioSnapshotsHandler({
    generatePortfolioSnapshot: async (input) => {
      generatedSnapshotDate = input.snapshotDate;
      return {
        jobRun: {
          id: "job-run",
          jobName: "generate-portfolio-snapshots",
          status: "succeeded",
          triggerSource: "schedule",
          triggeredByUserId: null,
          triggerRequestId: null,
          jobStartedAt: input.startedAt ?? timestamp,
          jobFinishedAt: timestamp,
          recordsInserted: 1,
          recordsSkipped: 0,
          errorMessage: null,
          createdAt: timestamp,
          updatedAt: timestamp
        },
        snapshotId: "snapshot",
        snapshotDate: input.snapshotDate,
        accountsWritten: 0,
        valuation: {
          snapshotDate: input.snapshotDate,
          marketValueUsd: null,
          costUsd: null,
          unrealizedGainUsd: null,
          dailyChangeUsd: null,
          dailyChangePct: null,
          usdToNzdRate: "0",
          usdToCnyRate: "0",
          warnings: [],
          accounts: []
        }
      };
    }
  });

  await withMutedConsole(() =>
    handler({ id: "manual-date", time: "2026-05-28T00:30:00.000Z", detail: { snapshotDate: "2026-05-20" } })
  );
  assert.equal(generatedSnapshotDate, "2026-05-20");

  await withMutedConsole(() => handler({ id: "derived-date", time: "2026-05-27T21:59:59.000Z" }));
  assert.equal(generatedSnapshotDate, "2026-05-26");

  await withMutedConsole(() => handler({ id: "derived-new-date", time: "2026-05-27T22:00:00.000Z" }));
  assert.equal(generatedSnapshotDate, "2026-05-27");

  await withMutedConsole(() => handler({ id: "scheduled-after-cutoff", time: "2026-06-15T22:30:00.000Z" }));
  assert.equal(generatedSnapshotDate, "2026-06-15");

  console.log("Time policy verification: success");
}

async function withMutedConsole(action: () => Promise<void>): Promise<void> {
  const originalLog = console.log;
  const originalError = console.error;
  console.log = () => undefined;
  console.error = () => undefined;

  try {
    await action();
  } finally {
    console.log = originalLog;
    console.error = originalError;
  }
}
