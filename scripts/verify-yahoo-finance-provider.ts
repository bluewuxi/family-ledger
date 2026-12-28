import assert from "node:assert/strict";
import { YahooFinanceInstrumentPriceProvider } from "../apps/jobs/src/providers/YahooFinanceInstrumentPriceProvider";

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});

async function main(): Promise<void> {
  const requestedUrls: string[] = [];
  const provider = new YahooFinanceInstrumentPriceProvider({
    fetchFn: async (url) => {
      requestedUrls.push(url);
      const symbol = decodeURIComponent(new URL(url).pathname.split("/").at(-1) ?? "");
      return {
        ok: true,
        status: 200,
        async json() {
          return yahooChartResponse(symbol, symbol.endsWith(".HK") ? "HKD" : "USD", 1_779_451_200, 123.45);
        }
      };
    }
  });

  const result = await provider.fetchLatestPrices({
    fetchedAt: "2026-05-23T01:00:00.000Z",
    instruments: [
      { instrumentId: "fixture-AMD", sourceSymbol: "AMD", providerInstrumentName: "Advanced Micro Devices, Inc.", currency: "USD" },
      { instrumentId: "fixture-1810.HK", sourceSymbol: "1810.HK", providerInstrumentName: "Xiaomi Corporation", currency: "HKD" }
    ]
  });

  assert.equal(result.provider, "Yahoo Finance");
  assert.equal(result.fetchedAt, "2026-05-23T01:00:00.000Z");
  assert.equal(requestedUrls.length, 2);
  assert.deepEqual(result.prices, [
    { sourceSymbol: "AMD", priceDate: "2026-05-22", closePrice: "123.45", currency: "USD" },
    { sourceSymbol: "1810.HK", priceDate: "2026-05-22", closePrice: "123.45", currency: "HKD" }
  ]);
  const history = await provider.fetchBatch({ fetchedAt: "2026-05-23T01:00:00.000Z", instruments: [{instrumentId: "amd", sourceSymbol: "AMD", providerInstrumentName: "AMD", currency: "USD"}], queries: [{kind: "daily_history", instrumentId: "amd", sourceSymbol: "AMD", fromDate: "2026-05-21", toDate: "2026-05-22"}] });
  assert.equal(history.items[0]?.status, "success");
  assert.deepEqual(history.coverage?.[0]?.coveredDates, ["2026-05-22"]);
  assert.deepEqual(history.coverage?.[0]?.missingDates, ["2026-05-21"], "A prior UTC timestamp belongs to May 20 in New York and cannot fill May 21");
  assert.ok(new URL(requestedUrls.at(-1)!).searchParams.has("period1"));
  assert.ok(new URL(requestedUrls.at(-1)!).searchParams.has("period2"));

  await assert.rejects(providerWithResponse(yahooChartResponse("AMD", "CNY", 1_779_451_200, 123.45)), /expected USD/);
  await assert.rejects(providerWithResponse(yahooChartResponse("AMD", "USD", 1_779_451_200, null, null)), /no confirmed daily close/);
  await assert.rejects(providerWithResponse(yahooChartResponse("AMD", "USD", 1_779_451_200, 0)), /must be positive/);
  await assert.rejects(providerWithResponse(yahooChartResponse("AMD", "USD", "bad", 123.45)), /timestamp is invalid/);
  await assert.rejects(providerWithResponse(yahooChartResponse("QQQM", "USD", 1_779_451_200, 123.45)), /returned QQQM/);
  await assert.rejects(
    new YahooFinanceInstrumentPriceProvider({
      fetchFn: async () => ({ ok: false, status: 503, async json() { return {}; } })
    }).fetchLatestPrices({
      fetchedAt: "2026-05-23T01:00:00.000Z",
      instruments: [{ instrumentId: "fixture-AMD", sourceSymbol: "AMD", providerInstrumentName: "Advanced Micro Devices, Inc.", currency: "USD" }]
    }),
    /status 503/
  );
  await assert.rejects(
    new YahooFinanceInstrumentPriceProvider().fetchLatestPrices({
      fetchedAt: "2026-05-23T01:00:00.000Z",
      instruments: [{ instrumentId: "fixture-161128", sourceSymbol: "161128", providerInstrumentName: "Unsupported", currency: "CNY" }]
    }),
    /unsupported currency/
  );

  console.log("Yahoo Finance provider verification: success");
}
async function providerWithResponse(response: unknown): Promise<void> {
  const provider = new YahooFinanceInstrumentPriceProvider({
    fetchFn: async () => ({ ok: true, status: 200, async json() { return response; } })
  });

  await provider.fetchLatestPrices({
    fetchedAt: "2026-05-23T01:00:00.000Z",
    instruments: [{ instrumentId: "fixture-AMD", sourceSymbol: "AMD", providerInstrumentName: "Advanced Micro Devices, Inc.", currency: "USD" }]
  });
}

function yahooChartResponse(
  symbol: string,
  currency: string,
  timestamp: unknown,
  close: unknown,
  previousClose: unknown = 120.01
): unknown {
  return {
    chart: {
      result: [
        {
          meta: {
            symbol,
            currency,
            exchangeTimezoneName: symbol.endsWith(".HK") ? "Asia/Hong_Kong" : "America/New_York"
          },
          timestamp: [1_779_321_600, timestamp],
          indicators: {
            quote: [
              {
                close: [previousClose, close]
              }
            ]
          }
        }
      ],
      error: null
    }
  };
}
