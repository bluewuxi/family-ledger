import assert from "node:assert/strict";
import { build } from "esbuild";
import { describeUiError, translateUiError } from "../apps/web/src/i18n/uiErrors";
import type { UiLanguage } from "../apps/web/src/i18n/language";

async function main() {
  const bundle = await build({ entryPoints: ["apps/web/src/lib/useValuation.ts"], bundle: true, write: false, platform: "node", format: "cjs", define:{"import.meta.env":JSON.stringify({DEV:false})}, external: ["react", "./apiClient", "../i18n/LanguageProvider", "../i18n/uiErrors"] });
  const states: unknown[] = [], refs: Array<{ current: unknown }> = [];
  let stateIndex = 0, refIndex = 0, language: UiLanguage = "zh-CN";
  const effects: Array<() => (() => void)> = [];
  const requests: Array<{ path: string; resolve(value: unknown): void; reject(error:unknown):void }> = [];
  const react = {
    useState: (value: unknown) => {
      const index = stateIndex++;
      if (!(index in states)) states[index] = value;
      return [states[index], (next: unknown) => { states[index] = next; }];
    },
    useRef: (value: unknown) => refs[refIndex++] ??= { current: value },
    useCallback: (callback: unknown) => callback,
    useEffect: (effect: () => (() => void)) => effects.push(effect)
  };
  const module = { exports: {} as { useValuation(path: string, autoRefresh: boolean): { reload(force?: boolean): Promise<void>; error:string|null; nextRefreshAt:number|null } } };
  let onVisibility = () => {};
  let pendingTimer: (() => void) | undefined;
  let clock = Date.parse("2026-12-29T18:00:00Z");
  const browser = {
    location: { hostname: "fixture.invalid" },
    visibilityState: "visible",
    addEventListener: (_: string, callback: () => void) => { onVisibility = callback; },
    removeEventListener: () => { onVisibility = () => {}; },
    setTimeout: (callback: () => void) => { pendingTimer = callback; return 1; },
    clearTimeout: () => { pendingTimer = undefined; }
  };
  class ClientDate extends Date { static override now() { return clock; } }
  new Function("module", "exports", "require", "window", "document", "Date", bundle.outputFiles[0].text)(module, module.exports, (name: string) => {
    if (name === "react") return react;
    if (name === "../i18n/LanguageProvider") return {useUiLanguage:()=>({language})};
    if (name === "../i18n/uiErrors") return {describeUiError,translateUiError};
    if (name === "./apiClient") return { apiGet: (path: string) => new Promise((resolve,reject) => requests.push({ path, resolve, reject })) };
    throw new Error(`Unexpected fixture dependency ${name}`);
  }, browser, browser, ClientDate);
  function render(path: string) { stateIndex = refIndex = 0; effects.length = 0; return module.exports.useValuation(path, true); }
  render("/dashboard");
  const cleanup = effects[0]();
  cleanup();
  const current = render("/dashboard");
  effects[0]();
  assert.equal(requests.length, 2, "StrictMode cleanup must not deduplicate the replacement generation");
  const first = { dashboard: { marker: "stale", valuationMetadata: { nextRefreshAt: null } } };
  const second = { dashboard: { marker: "current", valuationMetadata: { nextRefreshAt: null } } };
  requests[0].resolve(first); requests[1].resolve(second);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(states[1], false, "replacement generation must leave loading state");
  assert.deepEqual(states[0], second);
  assert.equal(requests.length, 2, "daily-only valuations must not issue a provider refresh");
  const explicit = current.reload(true);
  const duplicate = current.reload(true);
  assert.equal(requests.length, 3, "same live generation is deduplicated");
  requests[2].resolve(second);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(requests[3].path, "/dashboard?quoteMode=refresh");
  requests[3].resolve(second);
  await Promise.all([explicit, duplicate]);
  const failed = current.reload();
  const failureIndex=requests.length-1;
  requests[failureIndex].reject(new Error("PRIVATE-PROVIDER-MARKER"));
  await failed;
  const chinese=render("/dashboard").error;
  const count=requests.length;
  language="en";
  const english=render("/dashboard").error;
  assert(chinese && english && chinese !== english);
  assert(!english.includes("PRIVATE-PROVIDER-MARKER"));
  assert.equal(requests.length,count,"Language render must not initiate a valuation request");
  assert.deepEqual(states[0],second,"Read errors retain available valuation data");
  const tick = () => new Promise(resolve => setTimeout(resolve, 0));
  const server = clock + 60_000;
  const response = (delay: number, warnings: string[] = []) => ({ dashboard: {
    valuationMetadata: { valuedAt: new Date(server).toISOString(), nextRefreshAt: new Date(server + delay).toISOString() },
    quoteRefreshWarnings: warnings
  } });
  const overdue = current.reload();
  requests.at(-1)!.resolve(response(0));
  await tick();
  assert.equal(requests.at(-1)!.path, "/dashboard?quoteMode=auto", "Server due now must survive a slow browser clock");
  requests.at(-1)!.resolve(response(300_000));
  await overdue;
  const remaining = () => Number(render("/dashboard").nextRefreshAt) - clock;
  assert.ok(remaining() > 295_000 && remaining() <= 300_000);
  const partial = current.reload();
  requests.at(-1)!.resolve(response(0));
  await tick();
  requests.at(-1)!.resolve(response(0, ["incomplete"]));
  await partial;
  assert.ok(remaining() > 175_000 && remaining() <= 180_000);
  const stop = effects[1]();
  assert.ok(pendingTimer);
  const before = requests.length;
  browser.visibilityState = "hidden";
  onVisibility();
  assert.equal(pendingTimer, undefined);
  clock += 181_000;
  browser.visibilityState = "visible";
  onVisibility();
  onVisibility();
  assert.equal(requests.length, before + 1, "Foreground recovery issues exactly one due request");
  assert.equal(requests.at(-1)!.path, "/dashboard?quoteMode=auto");
  requests.at(-1)!.resolve(response(600_000, ["cooldown"]));
  await tick();
  assert.equal(remaining(), 600_000);
  stop();
  const daily = current.reload();
  requests.at(-1)!.resolve({dashboard: {valuationMetadata: {
    valuedAt: "2026-12-29T21:59:59.000Z", nextRefreshAt: null
  }}});
  await daily;
  assert.equal(render("/dashboard").nextRefreshAt, null);
  const stopDaily = effects[1]();
  const dailyCount = requests.length;
  clock += 1000;
  const fire = () => pendingTimer?.();
  fire();
  assert.equal(requests.length, dailyCount + 1, "The business date rolls even for daily-only assets");
  assert.equal(requests.at(-1)!.path, "/dashboard?quoteMode=cached");
  requests.at(-1)!.resolve(second);
  await tick();
  assert.equal(requests.length, dailyCount + 1);
  stopDaily();
  console.log("Valuation StrictMode replay, stale-result rejection, daily-only reads, refresh deduplication and safe language-reactive errors: passed");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
