export type DistributionColorScope = "securities" | "groups" | "accounts" | "currencies";
type ColorRow = { id: string; allocationType?: "account" | "instrument" | "group" | "cash" };

function hashId(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index++) hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  return hash;
}

/** Assign chart-local colors from identity, independently of display order and values. */
export function buildDistributionColorMap(scope: DistributionColorScope, rows: readonly ColorRow[]): ReadonlyMap<string, string> {
  const result = new Map<string, string>();
  if (scope === "currencies") {
    // Keep the same legend across current, exited and focused subsets.
    const slots = new Map([["NZD",2],["USD",8],["CNY",12],["HKD",11],["GBP",7],["EUR",9]]);
    for (const row of rows) result.set(row.id, `var(--distribution-${slots.get(row.id) ?? 1})`);
    return result;
  }
  const occupied = new Set<number>();
  const hues = new Set<number>();
  const nonCashCount = rows.filter(row => row.id !== "cash" && row.allocationType !== "cash").length;
  const minimumHueGap = Math.min(24, 180 / Math.max(1, nonCashCount - 12));
  for (const row of [...rows].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) {
    if (row.allocationType === "cash" || row.id === "cash") {
      result.set(row.id, "var(--distribution-cash)");
      continue;
    }
    const hash = hashId(`${scope}:${row.id}`);
    let slot = hash % 12;
    if (occupied.size < 12) {
      while (occupied.has(slot)) slot = (slot + 1) % 12;
      occupied.add(slot);
      result.set(row.id, `var(--distribution-${slot + 1})`);
    } else {
      let hue = hash % 360;
      while ([...hues].some(used => Math.min(Math.abs(used - hue), 360 - Math.abs(used - hue)) < minimumHueGap)) {
        hue = Math.round((hue + 137.508) % 360 * 1000) / 1000;
      }
      hues.add(hue);
      result.set(row.id, `hsl(${hue} var(--distribution-saturation) var(--distribution-lightness))`);
    }
  }
  return result;
}
