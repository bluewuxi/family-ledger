import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { build } from "esbuild";
import { createRequire } from "node:module";

async function main() {
  assert(existsSync("apps/web/src/lib/distributionColors.ts"), "Distribution colors need a collision-aware allocator");
  const bundle = await build({ entryPoints: ["apps/web/src/lib/distributionColors.ts"], bundle: true, write: false, platform: "node", format: "cjs" });
  const module = { exports: {} as { buildDistributionColorMap: (scope: string, rows: { id: string; allocationType?: string }[]) => Map<string, string> } };
  new Function("module", "exports", bundle.outputFiles[0].text)(module, module.exports);
  const allocate = module.exports.buildDistributionColorMap;
  for (const scope of ["securities", "groups", "accounts"]) {
    const collision = allocate(scope, [{ id: "a" }, { id: "g" }]);
    assert.notEqual(collision.get("a"), collision.get("g"), "Old modulo-six colliding IDs need distinct slots");
    for (const count of [0, 2, 12, 24]) {
      const rows = Array.from({ length: count }, (_, i) => ({ id: `asset-${i}`, name: "Same name", marketValue: i % 3 ? "0" : null }));
      const withCash = [...rows, { id: "cash", name: "Cash", marketValue: "-1" }];
      const map = allocate(scope, withCash);
      assert.equal(map.size, count + 1);
      assert.equal(map.get("cash"), "var(--distribution-cash)");
      assert.equal(new Set(rows.map(row => map.get(row.id))).size, count);
      const hues = [...map.values()].filter(fill => fill.startsWith("hsl(")).map(fill => Number(fill.match(/^hsl\(([\d.]+)/)![1]));
      for (let i = 0; i < hues.length; i++) for (let j = i + 1; j < hues.length; j++) {
        const gap = Math.abs(hues[i] - hues[j]);
        assert(Math.min(gap, 360 - gap) >= 10, "Dense overflow colors must avoid nearly identical hue clusters");
      }
      assert.deepEqual([...map], [...allocate(scope, [...withCash].reverse())]);
      assert.deepEqual([...map], [...allocate(scope, withCash.map(row => ({ ...row, name: "Renamed", marketValue: "999" })))]);
    }
    assert.equal(allocate(scope, [{ id: "pooled", allocationType: "cash" }]).get("pooled"), "var(--distribution-cash)");
    assert.equal(allocate(scope, []).size, 0);
  }
  console.log("Distribution color identity, capacity, cash and overflow assertions passed.");
  await verifyInteraction();
}
main().catch(error => { console.error(error); process.exitCode = 1; });

async function verifyInteraction() {
  const require = createRequire(import.meta.url);
  const bundle = await build({ entryPoints: ["apps/web/src/components/DistributionPanel.tsx"], bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic", define: { "import.meta.env": "{}" }, external: ["react", "react/jsx-runtime", "recharts", "../i18n/LanguageProvider"] });
  type El = { type: unknown; props: Record<string, unknown> };
  const all = (v: unknown): El[] => Array.isArray(v) ? v.flatMap(all) : v && typeof v === "object" && "props" in v ? [v as El, ...all((v as El).props.children)] : [];
  const states: unknown[] = []; let cursor = 0; const effects: (() => void)[] = [];
  let language = "zh-CN";
  const react = { ...require("react"), useId: () => "fixture", useState: (initial: unknown) => {
    const i = cursor++;
    if (!(i in states)) states[i] = initial;
    return [states[i], (next: unknown) => { states[i] = typeof next === "function" ? (next as (v: unknown) => unknown)(states[i]) : next; }];
  }, useEffect: (effect: () => void) => { effects.push(effect); } };
  const module = { exports: {} as { DistributionPanel: (props: Record<string, unknown>) => El } };
  new Function("module", "exports", "require", bundle.outputFiles[0].text)(module, module.exports, (name: string) => name === "react" ? react : name === "../i18n/LanguageProvider" ? { useUiLanguage: () => ({ language }) } : name === "recharts" ? Object.fromEntries(["Cell", "Pie", "PieChart", "ResponsiveContainer", "Tooltip"].map(key => [key, key])) : require(name));
  const rows = [{ id: "a", name: "Alpha", marketValue: "90" }, { id: "zero", name: "Zero", marketValue: "0" }, { id: "b", name: "Beta", marketValue: "10" }];
  const render = (extra = {}) => { cursor = 0; effects.length = 0; const tree = module.exports.DistributionPanel({ title: "Test", colorScope: "securities", total: "100", loading: false, rows, ...extra }); for (const effect of effects) effect(); return tree; };
  const controls = (tree: El) => all(tree).filter(e => e.type === "button" && e.props["aria-pressed"] !== undefined);
  const fire = (el: El, event: string, value?: unknown) => (el.props[event] as (arg?: unknown) => void)(value);
  let tree = render();
  assert.equal(controls(tree).length, 2, "Only positive plotted rows expose native selection buttons");
  fire(controls(tree)[1], "onClick"); tree = render();
  assert.equal(controls(tree)[1].props["aria-pressed"], true);
  const clear = all(tree).find(e => e.props.className === "allocation-clear secondary-button")!;
  fire(clear, "onClick", { currentTarget: { closest: () => null } });
  tree = render();
  assert(controls(tree).every(e => !e.props["aria-pressed"]), "Clear near the ring releases the pin");
  fire(controls(tree)[1], "onClick"); tree = render();
  const active = (tree: El) => all(tree).filter(e => e.type === "Cell" && e.props.strokeWidth === 3);
  assert.equal(active(tree)[0]?.props.fill, all(tree).filter(e => e.type === "Cell")[1].props.fill, "Zero rows cannot shift slice identity");
  fire(controls(tree)[0], "onMouseEnter"); tree = render();
  assert.equal(active(tree)[0].props.fill, all(tree).filter(e => e.type === "Cell")[0].props.fill);
  fire(controls(tree)[0], "onMouseLeave"); fire(controls(tree)[0], "onFocus"); tree = render();
  assert.equal(active(tree)[0].props.fill, all(tree).filter(e => e.type === "Cell")[0].props.fill);
  fire(controls(tree)[0], "onBlur");
  language = "en"; tree = render({ rows: [...rows].reverse() });
  assert.equal(controls(tree)[0].props["aria-pressed"], true, "Language and value order retain pinned ID");
  fire(tree, "onKeyDown", { key: "Escape" }); tree = render();
  assert.equal(active(tree).length, 0); assert(controls(tree).every(e => !e.props["aria-pressed"]));
  const pie = all(tree).find(e => e.type === "Pie")!;
  fire(pie, "onMouseEnter", { payload: rows[2] }); tree = render(); assert.equal(active(tree).length, 1);
  fire(all(tree).find(e => e.type === "Pie")!, "onClick", { payload: rows[2] });
  render({ rows: [rows[0]] }); tree = render(); assert(controls(tree).every(e => !e.props["aria-pressed"]), "Removed selections stay cleared after reintroduction");
  fire(controls(tree)[0], "onClick"); render({ loading: true }); tree = render(); assert(controls(tree).every(e => !e.props["aria-pressed"]));
  fire(controls(tree)[0], "onClick"); render();
  const firstPanelState = [...states]; states.length = 0;
  const secondPanel = render({ colorScope: "accounts" }); assert(controls(secondPanel).every(e => !e.props["aria-pressed"]));
  fire(controls(secondPanel)[1], "onClick"); assert.equal(controls(render({ colorScope: "accounts" }))[1].props["aria-pressed"], true);
  states.splice(0, states.length, ...firstPanelState); tree = render();
  assert.equal(controls(tree)[0].props["aria-pressed"], true, "Another panel cannot replace this panel's pin");
  for (const extra of [{ total: null }, { total: "0" }, { validity: false }, { rows: [...rows, { id: "negative", name: "Negative", marketValue: "-1" }] }]) {
    tree = render(extra); assert.equal(controls(tree).length, 0); assert(!all(tree).some(e => e.type === "Pie"));
  }
  console.log("Distribution real-component preview/focus/pin/Escape/removal/validity checks passed.");
}
