import { config } from "dotenv";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { getAppBusinessDate } from "../packages/shared/src/index";
import { testDatabaseSql } from "./education-reserve-test-db";
import { prepareFundRockSnapshotAudit, previewMarketClosureImpact } from "./fundrock-snapshot-audit-model";
import type { Export } from "./kernel-nta-repair-model";

async function main() {
  const args = process.argv.slice(2);
  if (args.length !== 2 || args[0] !== "--output" || !args[1]) throw new Error("Use --output <new ignored manifest path>; this tool has no apply mode.");
  const path = resolve(args[1]);
  execFileSync("git", ["check-ignore", "--quiet", path], { windowsHide: true });
  if (existsSync(path)) throw new Error("Refusing to overwrite an audit manifest.");
  config({ path: ".env.test", override: true, quiet: true });
  if (!process.env.SUPABASE_DB_PASSWORD_SSM_PARAM?.includes("/test_") || process.env.SUPABASE_DB_NAME !== "postgres") throw new Error("Expected the configured TEST database.");
  const sql = await testDatabaseSql();
  const snapshot = JSON.parse(sql("begin isolation level repeatable read read only; select jsonb_build_object('ledger',e,'revision',get_ledger_write_revision()::text,'fingerprint',md5(e::text)) from export_ledger_backup() e; rollback;")) as { ledger: Export; revision: string; fingerprint: string };
  const fetchedAt = new Date().toISOString();
  const completed = new Date(`${getAppBusinessDate(new Date(fetchedAt))}T00:00:00Z`); completed.setUTCDate(completed.getUTCDate()-1);
  const through = completed.toISOString().slice(0,10);
  const from = snapshot.ledger.transactions.map(row => String(row.trade_date)).sort()[0];
  if (!from || from > through) throw new Error("No completed ledger dates to audit.");
  const preview = prepareFundRockSnapshotAudit(snapshot.ledger, from, through);
  const implementationFiles = Object.fromEntries(["packages/shared/src/historicalNav.ts", "packages/shared/src/marketCalendar.ts", "scripts/fundrock-snapshot-audit-model.ts", "scripts/kernel-nta-repair-model.ts", "packages/shared/src/snapshotAvailability.ts", "packages/shared/src/index.ts"]
    .map(file => [file, createHash("sha256").update(readFileSync(file, "utf8").replaceAll("\r\n", "\n")).digest("hex")]));
  const manifest = { version: 1, mode: "read_only", environment: "test", head: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8", windowsHide: true }).trim(),
    fetchedAt, snapshot, preview, historical: previewMarketClosureImpact(snapshot.ledger, snapshot.revision), implementationFiles, actionsApplied: [] };
  const body = JSON.stringify(manifest, null, 2);
  mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, body, { flag: "wx" });
  console.log(JSON.stringify({ output: path, sha256: createHash("sha256").update(body).digest("hex"), from, through,
    checkedDates: preview.checkedDates, counts: preview.counts, newlyEligibleDates: preview.newlyEligibleDates,
    blocked: preview.remainingBlockedDates, failedSnapshotRunCount: preview.failedSnapshotRunCount, writesApplied: 0 }, null, 2));
}
main().catch(() => { console.error("Read-only FundRock snapshot audit failed; sensitive details suppressed. No repair was attempted."); process.exitCode = 1; });
