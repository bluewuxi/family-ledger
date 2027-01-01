import assert from "node:assert/strict";
import Decimal from "decimal.js";
import { preparePrincipal } from "../apps/api/src/services/principalService";
import { createClient } from "@supabase/supabase-js";
import { setRequestAccountAccess, withAccountAccessRequest } from "../apps/api/src/auth/accountAccessContext";
import { listAccountSnapshotRows } from "../apps/api/src/repositories/portfolioSnapshotRepository";
import { verifyUiAsyncBoundaries } from "./verification/ui-async-fixtures";
import { createResilientFetch } from "../apps/api/src/db/resilientFetch";
import { cachedRead, clearReadCache, setReadCacheIdentity } from "../apps/web/src/lib/readCache";
import { parseQuoteMode } from "../apps/api/src/services/quoteMode";
import { readHistoryCache, invalidateHistoryCache } from "../apps/api/src/services/historyCache";

async function main() {
  verifyPrincipalReuse();
  await verifySnapshotBatches();
  await verifyUiAsyncBoundaries();
  let calls = 0;
  const future = () => new Response(JSON.stringify({ code: "PGRST303", message: "JWT issued at future" }), { status: 401 });
  const retry = createResilientFetch(async () => ++calls < 3 ? future() : new Response("{}"));
  assert.equal((await retry("https://fixture.invalid/rest/v1/user_roles")).status, 200);
  assert.equal(calls, 3);
  for (const method of ["POST", "PATCH", "DELETE"]) {
    calls = 0;
    const write = createResilientFetch(async () => { calls++; return future(); });
    assert.equal((await write("https://fixture.invalid", { method })).status, 401);
    assert.equal(calls, 1);
  }
  calls = 0;
  const wrongToken = createResilientFetch(async () => { calls++; return new Response(JSON.stringify({ code: "PGRST303", message: "JWT expired" }), { status: 401 }); });
  assert.equal((await wrongToken("https://fixture.invalid")).status, 401); assert.equal(calls, 1);
  calls = 0;
  const unavailable = createResilientFetch(async () => { calls++; return future(); });
  const exhausted = await unavailable("https://fixture.invalid");
  assert.equal(calls, 4); assert.equal(exhausted.status, 503); assert.equal((await exhausted.json()).code, "DEPENDENCY_UNAVAILABLE");
  const controller = new AbortController(); calls = 0;
  const cancel = createResilientFetch(async () => { calls++; controller.abort(); return future(); });
  await assert.rejects(cancel("https://fixture.invalid", { signal: controller.signal })); assert.equal(calls, 1);

  setReadCacheIdentity("first-user"); calls = 0;
  const read = async () => ++calls;
  assert.deepEqual(await Promise.all([cachedRead("instruments", read, 60_000), cachedRead("instruments", read, 60_000)]), [1, 1]);
  assert.equal(await cachedRead("instruments", read, 60_000), 1);
  assert.equal(await cachedRead("instruments", read, 60_000, true), 2);
  setReadCacheIdentity("second-user"); assert.equal(await cachedRead("instruments", read, 60_000), 3);
  let release!: (value: number) => void;
  const pending = cachedRead("old", () => new Promise<number>(resolve => { release = resolve; }), 60_000);
  clearReadCache(); release(10); await assert.rejects(pending, /数据已更新/);
  invalidateHistoryCache(); calls = 0;
  assert.deepEqual(await Promise.all([readHistoryCache("user:USD", read), readHistoryCache("user:USD", read)]), [1, 1]);
  invalidateHistoryCache(); assert.equal(await readHistoryCache("user:USD", read), 2);
  assert.equal(parseQuoteMode(undefined), "auto"); assert.equal(parseQuoteMode("cached"), "cached");
  assert.throws(() => parseQuoteMode("other"));
  console.log("Loading performance: bounded read retries, cancellation, deduplication, cache bypass and identity/write invalidation passed.");
}

function verifyPrincipalReuse() {
  const date = "2026-02-01";
  let conversions = 0;
  const prepare = (rate: string) => preparePrincipal({
    currency: "USD", rangeStart: date, rangeEnd: "2026-02-28", inceptionDate: date,
    events: [{ date, currency: "NZD", amount: new Decimal("10") }],
    exactFxRates: [{
      id: "rate", fromCurrency: "NZD", toCurrency: "USD", rateDate: date, rateType: "valuation",
      provider: "fixture", providerRateDate: date, fetchedAt: null, createdAt: date, updatedAt: date,
      get rate() { conversions++; return rate; }
    }]
  });
  const first = prepare("0.6");
  const second = prepare("0.7");
  for (const close of [date, "2026-02-15", date, "2026-02-15"]) {
    assert.equal(first.totalAtClose(close), "6.000000");
    assert.equal(second.totalAtClose(close), "7.000000");
  }
  assert.equal(conversions, 2, "Reuse conversions within each calculation only");
}

async function verifySnapshotBatches() {
  const ids = Array.from({ length: 365 }, (_, i) => String(i));
  const queries: URLSearchParams[] = [];
  const completed: string[] = [];
  let active = 0, peak = 0, accountCount = 1, failure: "second-batch" | "second-page" | "mixed" | undefined;
  const client = createClient("https://fixture.invalid", "synthetic", {
    // Keep SDK session scheduling out of the synthetic transport's completion order.
    accessToken: async () => null,
    global: { fetch: async url => {
      const query = new URL(String(url)).searchParams;
      queries.push(query);
      const batch = query.get("portfolio_snapshot_id")!.slice(4, -1).split(",");
      const offset = Number(query.get("offset"));
      peak = Math.max(peak, ++active);
      // For mixed failures the first worker picks up a third batch before the second fails.
      if (batch[0] === (failure === "mixed" ? "50" : "0")) await new Promise(resolve => setTimeout(resolve, 5));
      active--;
      completed.push(batch[0]);
      if (failure === "mixed" && batch[0] === "50") {
        return Response.json({ code: "DEPENDENCY_UNAVAILABLE", message: "Synthetic outage" }, {
          status: 503, headers: { "Retry-After": "0" }
        });
      }
      if ((failure === "mixed" && batch[0] === "100") || (failure === "second-batch" && batch[0] === "50") ||
          (failure === "second-page" && offset === 500)) {
        return Response.json({ message: "Synthetic failure" }, { status: 400 });
      }
      if (query.get("account_id") === "in.()") return Response.json([]);
      const rows = batch.flatMap(id => Array.from({ length: accountCount }, (_, index) => ({
        portfolio_snapshot_id: id, account_id: String(index), account_name: "Same",
        market_value_usd: id, warnings: []
      })));
      return Response.json(rows.slice(offset, offset + 500));
    } }
  });
  await withAccountAccessRequest(async () => {
    await assert.rejects(listAccountSnapshotRows(client, ["0"]), { code: "FORBIDDEN" });
    assert.equal(queries.length, 0);
    setRequestAccountAccess({ userId: "fixture", revision: 1, scope: { mode: "selected", resources: [] } });
    assert.deepEqual((await listAccountSnapshotRows(client, ["0"])).data, []);
    setRequestAccountAccess({ userId: "fixture", revision: 2, scope: { mode: "selected", resources: [{ kind: "ledger", id: "0" }] } });
    for (const size of [0, 1, 49, 50, 51, 365]) {
      queries.length = completed.length = peak = 0;
      const result = await listAccountSnapshotRows(client, ids.slice(0, size), "investment");
      assert.equal(result.error, null);
      assert.deepEqual(result.data.map(row => row.portfolio_snapshot_id), ids.slice(0, size));
      assert.equal(queries.length, Math.ceil(size / 50));
      assert.equal(peak, Math.min(2, queries.length));
      if (size > 50) assert.equal(completed[0], "50");
      for (const query of queries) {
        const fields = query.get("select")!.split(",");
        for (const field of ["snapshot_date", "created_at", "updated_at"]) {
          assert.ok(!fields.includes(field), `Read ${field} from the snapshot header only`);
        }
        assert.ok(fields.includes("investment_accounts!inner(purpose)"));
        assert.equal(query.get("account_id"), "in.(0)");
        assert.equal(query.get("investment_accounts.purpose"), "eq.investment");
        assert.equal(query.get("order"), "id.asc");
        assert.equal(query.get("limit"), "500");
      }
    }

    queries.length = 0;
    failure = "second-batch";
    const load = () => readHistoryCache("batch-failure", async () => {
      const result = await listAccountSnapshotRows(client, ids, "investment");
      if (result.error) {
        assert.deepEqual(result.data, []);
        throw new Error("Incomplete history");
      }
      return result.data;
    });
    await assert.rejects(load(), /Incomplete history/);
    assert.equal(active, 0);
    assert.equal(queries.length, 2);
    failure = undefined;
    assert.equal((await load()).length, ids.length);
    invalidateHistoryCache();

    failure = "mixed";
    completed.length = 0;
    await assert.rejects(load(), { code: "DEPENDENCY_UNAVAILABLE", statusCode: 503 });
    // SDK retries of the failed page are allowed. No later batch may start.
    assert.deepEqual([...new Set(completed)], ["0", "100", "50"]);
    assert.equal(active, 0);
    failure = undefined;
    assert.equal((await load()).length, ids.length);
    invalidateHistoryCache();

    setRequestAccountAccess({ userId: "fixture", revision: 3, scope: { mode: "all" } });
    for (accountCount of [499, 500, 501]) {
      queries.length = 0;
      const result = await listAccountSnapshotRows(client, ["1"]);
      assert.equal(result.data.length, accountCount);
      assert.equal(new Set(result.data.map(row => row.account_id)).size, accountCount);
      assert.deepEqual(queries.map(query => query.get("offset")), accountCount < 500 ? ["0"] : ["0", "500"]);
      assert.ok(queries.every(query => !query.has("account_id") && !query.has("investment_accounts.purpose")));
    }
    failure = "second-page";
    const incomplete = await listAccountSnapshotRows(client, ["1"]);
    assert.ok(incomplete.error);
    assert.deepEqual(incomplete.data, []);
  });
}
main().catch(error => { console.error(error); process.exitCode = 1; });
