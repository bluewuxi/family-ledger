import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { build } from "esbuild";

type El = { type: unknown; props: Record<string, unknown> };
const all = (v: unknown): El[] => Array.isArray(v) ? v.flatMap(all) : v && typeof v === "object" && "props" in v ? [v as El, ...all((v as El).props.children)] : [];
const css = readFileSync("apps/web/src/styles.css", "utf8");
const declarations = (block: string) => Object.fromEntries([...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(match => [match[1], match[2]]));
const light = declarations(css.match(/:root \{([^}]+)\}/)![1]);
const dark = { ...light, ...declarations(css.match(/:root\[data-theme="dark"\] \{([^}]+)\}/)![1]) };
function resolve(value: string, theme: Record<string, string>): string {
  return value.replace(/var\((--[\w-]+)\)/g, (_, key: string) => { assert(theme[key], `Missing theme token ${key}`); return resolve(theme[key], theme); });
}
function luminance(hex: string): number {
  assert.match(hex, /^#[\da-f]{6}$/i);
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
}
function contrast(a: string, b: string, theme: Record<string, string>) {
  const x = luminance(resolve(a, theme)), y = luminance(resolve(b, theme));
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
async function load(path: string, language: string, narrow = false) {
  const require = createRequire(import.meta.url);
  const bundle = await build({ entryPoints: [path], bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic", define: { "import.meta.env": "{}" }, external: ["react", "react/jsx-runtime", "recharts", "react-i18next", "../i18n/LanguageProvider", "../../i18n/LanguageProvider"] });
  const module = { exports: {} as Record<string, (props: Record<string, unknown>) => El> };
  let id = 0;
  const chartNames = ["Bar", "BarChart", "XAxis", "YAxis", "CartesianGrid", "Tooltip", "Legend", "ResponsiveContainer", "Area", "AreaChart", "Line", "ReferenceLine"];
  const resources = (await import(`./src/i18n/resources/${language}/spending.ts`)).default as Record<string, string>;
  new Function("module", "exports", "require", bundle.outputFiles[0].text)(module, module.exports, (name: string) => name === "react" ? { ...require("react"), useSyncExternalStore: () => narrow, useState: () => [null, () => {}], useId: () => `chart-${id++}`, useMemo: (fn: () => unknown) => fn() } : name.endsWith("i18n/LanguageProvider") ? { useUiLanguage: () => ({ language }) } : name === "react-i18next" ? { useTranslation: () => ({ t: (key: string) => resources[key] ?? key }) } : name === "recharts" ? Object.fromEntries(chartNames.map(key => [key, key])) : require(name));
  return module.exports;
}
async function main() {
  const ratios: Record<string, number> = {};
  for (const language of ["zh-CN", "en"]) {
    const { InvestmentTrendChart } = await load("apps/web/src/components/InvestmentTrendChart.tsx", language);
    for (const gainColorScheme of ["red_positive", "green_positive"]) {
      const points = [{ date: "2026-11-01", snapshotValue: 120, liveValue: null, value: 120, totalInvestment: 100 }, { date: "2026-11-02", snapshotValue: 125.6, liveValue: null, value: 125.6, totalInvestment: 100 }];
      const tree = InvestmentTrendChart({ points, view: "assets", gainColorScheme });
      const principal = all(tree).find(e => e.type === "Line" && e.props.dataKey === "totalInvestment")!;
      assert.equal(principal.props.type, "stepAfter"); assert.equal(principal.props.strokeDasharray, "6 5");
      const gradient = all(tree).find(e => e.type === "linearGradient" && String(e.props.id).endsWith("PrincipalFill"))!;
      assert(all(gradient).filter(e => e.type === "stop").every(e => e.props.stopColor === principal.props.stroke));
      const tooltip = all(tree).find(e => e.type === "Tooltip")!;
      const wrapped = (tooltip.props.content as (p: unknown) => El)({ active: true, label: "2026-11-02", payload: [{ payload: points[1] }] });
      const content = (wrapped.type as (p: unknown) => El)(wrapped.props);
      const amounts = all(content).filter(e => e.type === "div" && all(e).length === 1 && e.props.style);
      for (const [themeName, theme] of Object.entries({ light, dark })) {
        const ratio = contrast(principal.props.stroke as string, theme["--color-surface"], theme);
        ratios[`${themeName} principal`] = ratio;
        assert(ratio >= 3, `${themeName} principal contrast ${ratio.toFixed(2)} must reach 3:1`);
        for (const amount of amounts) assert(contrast((amount.props.style as { color: string }).color, theme["--color-surface"], theme) >= 4.5, "Tooltip text must reach 4.5:1");
      }
      assert(JSON.stringify(content).includes("126"), "Whole amount tooltip rounding is preserved");
      const second = InvestmentTrendChart({ points, view: "assets", gainColorScheme });
      assert.notEqual(gradient.props.id, all(second).find(e => e.type === "linearGradient" && String(e.props.id).endsWith("PrincipalFill"))!.props.id);
      const tooltipContent = (tooltip.props.content as (p: unknown) => El)({ active: true, label: "synthetic-crossing", payload: [{ payload: points[1] }] });
      assert.equal((tooltipContent.type as (p: unknown) => unknown)(tooltipContent.props), null, "Synthetic dates have no tooltip");
      const carried = (tooltip.props.content as (p: unknown) => El)({ active: true, label: "2026-11-02", payload: [{ payload: { ...points[1], snapshotDate: "2026-11-01" } }] });
      assert(JSON.stringify((carried.type as (p: unknown) => unknown)(carried.props)).includes(language === "en" ? "01 Nov 2026" : "2026-11-01"));
    }
    const mobile = await load("apps/web/src/components/InvestmentTrendChart.tsx", language, true);
    const close = { date: "2026-11-02", value: 125.6, snapshotValue: 125.6, liveValue: null, totalInvestment: 100 };
    const gap = { ...close, date: "2026-11-01", value: 0, snapshotValue: null };
    const live = { ...close, date: "__live_endpoint__2026-11-02", snapshotValue: null, liveValue: 126, value: 126, isSynthetic: true };
    for (const view of ["assets", "profit"]) {
      const render = (points: unknown[]) => all(mobile.InvestmentTrendChart({ points, view, currency: "USD", gainColorScheme: "red_positive" }));
      const inspected = render([gap, close, live]);
      assert(!inspected.some(e => e.type === "Tooltip"));
      assert(inspected.filter(e => e.type === "Area" || e.type === "Line").every(e => e.props.activeDot === false),
        "Mobile hover dots must not intercept pointer capture above the inspection layer");
      const cursor = inspected.find(e => e.props.selected);
      assert.deepEqual((cursor!.props.points as typeof close[]).map(p => p.date), [close.date, live.date]);
      assert.equal((cursor!.props.selected as typeof close).date, live.date);
      assert(!render([gap]).some(e => e.props.selected));
      assert.equal(render([close]).filter(e => e.type === "button" && e.props.disabled).length, 3);
    }
    const { SpendingCharts } = await load("apps/web/src/components/spending/SpendingCharts.tsx", language);
    const calls: Record<string, string>[] = [];
    const aggregate = { currency: "NZD", income: "1000000.123456789", gross_spending: "123.456789", refunds: "999.000001", net_spending: "-875.543212", count: 2, pending_count: 0 };
    const result = { totals: [aggregate, { ...aggregate, currency: "USD" }], monthly: [{ ...aggregate, label: "2026-11" }, { ...aggregate, currency: "USD", label: "2026-10", refunds: "0" }], tags: [{ ...aggregate, label: null }, { ...aggregate, currency: "USD", label: "Long source category · 很长的原始标签" }] };
    const tree = SpendingCharts({ result, onFilter: (v: Record<string, string>) => calls.push(v) });
    assert.equal(calls.length, 0);
    const bars = all(tree).filter(e => e.type === "Bar"); assert.equal(bars.length, 6);
    for (const [themeName, theme] of Object.entries({ light, dark })) {
      for (const surface of ["--color-surface", "--color-selected"]) {
        assert(contrast(theme["--color-focus"], theme[surface], theme) >= 3);
        for (const gain of ["--color-gain-red", "--color-gain-green"]) {
          assert(contrast(theme[gain], theme[surface], theme) >= 4.5, themeName + gain + surface);
        }
      }
      for (const bar of bars) assert(contrast(bar.props.fill as string, theme["--color-surface"], theme) >= 3);
      ratios[`${themeName} tag/track`] = contrast(theme["--color-chart-tag-fill"], theme["--color-chart-tag-track"], theme);
      assert(ratios[`${themeName} tag/track`] >= 3);
      for (const token of ["--color-text", "--color-muted"]) assert(contrast(theme[token], theme["--color-surface"], theme) >= 4.5);
      for (let slot = 1; slot <= 12; slot++) assert(contrast(theme[`--distribution-${slot}`], theme["--color-surface"], theme) >= 3, `${themeName} distribution ${slot}`);
    }
    for (const tooltip of all(tree).filter(e => e.type === "Tooltip")) {
      assert.equal((tooltip.props.itemStyle as { color: string })?.color, "var(--color-text)");
      const format = tooltip.props.formatter as (...args: unknown[]) => unknown;
      assert.deepEqual(format(999, "Income", { dataKey: "income", payload: { exact: aggregate } }), ["1,000,000.123456789", "Income"]);
    }
    const legend = all(tree).find(e => e.type === "Legend")!;
    assert.equal(((legend.props.formatter as (name: string) => El)("Income").props.style as { color: string }).color, "var(--color-text)");
    assert.equal(calls.length, 0, "Theme/formatting/legend must not filter");
    for (let index = 0; index < bars.length; index++) {
      (bars[index].props.onClick as (entry: unknown) => void)({ payload: { month: "2026-11" } });
      assert.deepEqual(calls.at(-1), { month: "2026-11", from: "", to: "", currency: index < 3 ? "NZD" : "USD", classification: ["income", "spending", "refund"][index % 3] });
    }
    const tags = all(tree).filter(e => e.props.className === "spending-tag-bar");
    (tags[0].props.onClick as () => void)();
    assert.deepEqual(calls.at(-1), { tag: "", untagged: "true", currency: "NZD", classification: "spending" });
    assert.equal(all(SpendingCharts({ result: { totals: [], monthly: [], tags: [] }, onFilter: () => assert.fail("Empty render cannot filter") })).filter(e => e.type === "Bar").length, 0);
  }
  console.log("Theme-resolved contrast:", ratios);
  console.log("Real trend/tooltip/spending rendering preserves geometry, exact decimals and drill-down payloads.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
