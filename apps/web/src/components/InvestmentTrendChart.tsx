import { useUiLanguage } from "../i18n/LanguageProvider";
import { dashboardCopy as copy } from "../i18n/investmentCopy";
import { formatChartMoney, formatMetricWholeNumber, getChartToneStyle } from "../lib/chartFormat";
export { formatChartMoney, getChartToneStyle } from "../lib/chartFormat";
import type { UiLanguage } from "../i18n/language";
import { formatCalendarDate } from "../lib/timeFormat";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useNarrowScreen } from "../lib/useNarrowScreen";
import { DefaultZIndexes, ZIndexLayer, usePlotArea, useXAxisScale, useYAxisScale, Area, AreaChart, CartesianGrid, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { GainColorScheme } from "@family-ledger/shared";
import { buildProfitChartData, isSyntheticTrendDate, type TrendChartPoint, type ProfitChartPoint } from "../lib/trendChartData";
import { buildColorSplitProfitChartData, buildColorSplitTrendChartData } from "../lib/trendChartSeries";
const trendPrincipalColor = "var(--color-chart-principal)";
const chartPositiveColor = "var(--color-chart-positive)";
const chartNegativeColor = "var(--color-chart-negative)";
const chartTooltipContentStyle = {
  maxWidth: "min(280px, calc(100vw - 160px))",
  overflowWrap: "anywhere" as const,
  whiteSpace: "normal" as const,
  border: "1px solid var(--color-border)",
  background: "var(--color-surface)",
  color: "var(--color-text)",
  boxShadow: "var(--shadow-soft)"
};
const chartTooltipLabelStyle = {
  color: "var(--color-text)",
  fontWeight: 600
};
const chartTooltipItemStyle = {
  color: "var(--color-text)",
  fontWeight: 600
};

interface TrendChartProps {
  points: TrendChartPoint[];
  profitPoints?: ProfitChartPoint[];
  view: "profit" | "assets";
  gainColorScheme: GainColorScheme;
  currency: string;
  assetsOnly?: boolean;
}

export function InvestmentTrendChart({ points, profitPoints, view, gainColorScheme, currency, assetsOnly }: TrendChartProps) {
  const { language } = useUiLanguage();
  const gradientPrefix = useId().replaceAll(":", "");
  const series = useMemo(() => {
    if (view === "assets") {
      return {
        view: "assets" as const,
        data: markCarriedSegments(buildColorSplitTrendChartData(points)),
        domain: getTrendValueDomain(points),
        valid: points.filter(p => Number.isFinite(p.liveValue ?? p.snapshotValue))
      };
    }
    const profit = profitPoints ?? buildProfitChartData(points);
    const ticks = getProfitValueTicks(getProfitValueDomain(profit));
    const domain: [number, number] = [ticks[0] ?? 0, ticks.at(-1) ?? 1];
    return {
      view: "profit" as const,
      data: markCarriedSegments(buildColorSplitProfitChartData(profit)),
      domain, ticks,
      valid: profit.filter(p => Number.isFinite(p.profitValue))
    };
  }, [view, points, profitPoints]);
  const { valid } = series;
  const hasCarried = useMemo(() => points.some(p => p.snapshotDate && p.snapshotDate !== p.date), [points]);
  const { hoverDates, selections } = useMemo(() => {
    const hoverDates = new Map<string, number>();
    const selections = new Map<string, number>();
    valid.forEach((point, index) => {
      hoverDates.set(point.date, index);
      selections.set(selectionKey(point), index);
    });
    return { hoverDates, selections };
  }, [valid]);
  const narrow = useNarrowScreen();
  const [selection, setSelection] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const saved = selection === null ? -1 : selections.get(selection) ?? -1;
  if (selection !== null && saved < 0) setSelection(null);
  const index = preview === null ? saved : hoverDates.get(preview) ?? -1;
  const current = index < 0 ? valid.length - 1 : index;
  const point = valid[current];
  const inspection = narrow && point ? <TrendCursor points={valid} selected={point} preview={setPreview} select={p => {
    setPreview(null);
    setSelection(selectionKey(p));
  }} /> : null;
  const axis = narrow ? 50 : 72;
  return <div className="trend-plot" style={{ ...getChartToneStyle(gainColorScheme), touchAction: inspection ? "pan-y pinch-zoom" : undefined }}>
    {narrow && point && <div className="trend-reader">
      <button type="button" aria-label={copy("earlierPoint", language)} disabled={!current} onClick={() => setSelection(selectionKey(valid[current - 1]))}>‹</button>
      <div aria-live="polite" aria-busy={preview !== null} aria-atomic="true">
        <span>{formatCalendarDate(point.date.replace("__live_endpoint__", ""), "-", language)}{"liveValue" in point ? point.liveValue != null && copy("liveSuffix", language) : point.isSynthetic && copy("liveSuffix", language)}</span>
        <strong>{copy(view === "profit" ? "periodProfit" : "netAssets", language)} {view === "profit" ? formatSignedTooltipMoney(point.value, language) : formatTooltipMoney(point.value, language)} {currency}</strong>
        {!assetsOnly && "totalInvestment" in point && <span>{copy("netInvestment", language)} {point.totalInvestment == null ? "—" : formatTooltipMoney(point.totalInvestment, language)}</span>}
        {point.snapshotDate && point.snapshotDate !== point.date && <span>{copy("carried", language, {date: formatCalendarDate(point.snapshotDate, "-", language)})}</span>}
      </div>
      <button type="button" aria-label={copy("laterPoint", language)} disabled={current === valid.length - 1} onClick={() => setSelection(selectionKey(valid[current + 1]))}>›</button>
      <button type="button" disabled={current === valid.length - 1} onClick={() => setSelection(null)}>{copy("latestPoint", language)}</button>
    </div>}
    {series.view === "assets" ? (
      <ResponsiveContainer width="100%" height={280}>
    <AreaChart data={series.data} margin={{ top: 16, right: 18, bottom: 8, left: 0 }}>
      <defs>
        <linearGradient id={`${gradientPrefix}-portfolioTrendPositiveFill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="8%" stopColor={chartPositiveColor} stopOpacity={0.34} />
          <stop offset="95%" stopColor={chartPositiveColor} stopOpacity={0.04} />
        </linearGradient>
        <linearGradient id={`${gradientPrefix}-portfolioTrendNegativeFill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="8%" stopColor={chartNegativeColor} stopOpacity={0.34} />
          <stop offset="95%" stopColor={chartNegativeColor} stopOpacity={0.04} />
        </linearGradient>
        <linearGradient id={`${gradientPrefix}-portfolioTrendPrincipalFill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="12%" stopColor={trendPrincipalColor} stopOpacity={0.18} />
          <stop offset="96%" stopColor={trendPrincipalColor} stopOpacity={0.03} />
        </linearGradient>
      </defs>
      <CartesianGrid stroke="var(--color-chart-grid)" vertical={false} />
      <XAxis minTickGap={narrow ? 16 : 5} fontSize={narrow ? 12 : undefined} dataKey="date" tickFormatter={value => formatTrendTickDate(value, language)} tickLine={false} />
      <YAxis
        domain={series.domain}
        tickFormatter={(value: number) => formatCompactMoney(value)}
        tickLine={false}
        width={axis} fontSize={narrow ? 12 : undefined}
      />
      {!narrow && <Tooltip cursor={{ stroke: "var(--color-border-strong)", strokeWidth: 1 }} content={({ active, payload, label }) => <TrendHoverTooltip active={active} payload={payload} label={label} dates={hoverDates} profit={false} />} />}
      <Area
        isAnimationActive={false}
        type="stepAfter"
        dataKey="totalInvestment"
        name={copy("netInvestment", language)}
        stroke="none"
        fill={`url(#${gradientPrefix}-portfolioTrendPrincipalFill)`}
        dot={false}
        activeDot={false}
        connectNulls
        tooltipType="none"
      />
      <Area
        isAnimationActive={false}
        type="monotone"
        dataKey="snapshotPositiveRange"
        name={copy("netAssets", language)}
        stroke="none"
        fill={`url(#${gradientPrefix}-portfolioTrendPositiveFill)`}
        dot={false}
        activeDot={false}
        connectNulls={false}
      />
      <Area
        isAnimationActive={false}
        type="monotone"
        dataKey="snapshotNegativeRange"
        name={copy("netAssets", language)}
        stroke="none"
        fill={`url(#${gradientPrefix}-portfolioTrendNegativeFill)`}
        dot={false}
        activeDot={false}
        connectNulls={false}
      />
      <Line
        isAnimationActive={false}
        type="monotone"
        dataKey="snapshotPositiveValue"
        name={copy("netAssets", language)}
        stroke={chartPositiveColor}
        strokeWidth={2.8}
        dot={false}
        activeDot={narrow ? false : props => renderTrendHoverDot(props, hoverDates)}
        connectNulls={false}
      />
      <Line
        isAnimationActive={false}
        type="monotone"
        dataKey="snapshotNegativeValue"
        name={copy("netAssets", language)}
        stroke={chartNegativeColor}
        strokeWidth={2.8}
        dot={false}
        activeDot={narrow ? false : props => renderTrendHoverDot(props, hoverDates)}
        connectNulls={false}
      />
      <Line
        isAnimationActive={false}
        type="stepAfter"
        dataKey="totalInvestment"
        stroke={trendPrincipalColor}
        strokeDasharray="6 5"
        strokeWidth={2.5}
        dot={false}
        activeDot={narrow ? false : props => renderTrendHoverDot(props, hoverDates)}
        connectNulls
      />
      <Line dataKey="carriedValue" type="linear" stroke="var(--color-surface)" strokeWidth={5} dot={false} activeDot={false} isAnimationActive={false} tooltipType="none" connectNulls={false} />
      <Line dataKey="carriedValue" type="linear" stroke="var(--color-muted)" strokeWidth={2.8} strokeDasharray="5 4" dot={false} activeDot={false} isAnimationActive={false} tooltipType="none" connectNulls={false} />

      {inspection}
    </AreaChart>
      </ResponsiveContainer>
    ) : (
      <ResponsiveContainer width="100%" height={280}>
    <AreaChart data={series.data} margin={{ top: 16, right: 18, bottom: 8, left: 0 }}>
      <defs>
        <linearGradient id={`${gradientPrefix}-portfolioProfitPositiveFill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="8%" stopColor={chartPositiveColor} stopOpacity={0.34} />
          <stop offset="95%" stopColor={chartPositiveColor} stopOpacity={0.04} />
        </linearGradient>
        <linearGradient id={`${gradientPrefix}-portfolioProfitNegativeFill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="8%" stopColor={chartNegativeColor} stopOpacity={0.34} />
          <stop offset="95%" stopColor={chartNegativeColor} stopOpacity={0.04} />
        </linearGradient>
      </defs>
      <CartesianGrid stroke="var(--color-chart-grid)" vertical={false} />
      <XAxis minTickGap={narrow ? 16 : 5} fontSize={narrow ? 12 : undefined} dataKey="date" tickFormatter={value => formatTrendTickDate(value, language)} tickLine={false} />
      <YAxis
        domain={series.domain}
        ticks={series.ticks}
        tickFormatter={(value: number) => formatCompactMoney(value)}
        tickLine={false}
        width={axis} fontSize={narrow ? 12 : undefined}
      />
      <ReferenceLine y={0} stroke="var(--color-chart-grid)" strokeWidth={1.4} />
      {!narrow && <Tooltip cursor={{ stroke: "var(--color-border-strong)", strokeWidth: 1 }} content={({ active, payload, label }) => <TrendHoverTooltip active={active} payload={payload} label={label} dates={hoverDates} profit={true} />} />}
      <Area
        isAnimationActive={false}
        type="monotone"
        dataKey="profitPositiveValue"
        name={copy("periodProfit", language)}
        stroke={chartPositiveColor}
        fill={`url(#${gradientPrefix}-portfolioProfitPositiveFill)`}
        strokeWidth={2.8}
        dot={false}
        activeDot={narrow ? false : props => renderTrendHoverDot(props, hoverDates)}
        connectNulls={false}
      />
      <Area
        isAnimationActive={false}
        type="monotone"
        dataKey="profitNegativeValue"
        name={copy("periodProfit", language)}
        stroke={chartNegativeColor}
        fill={`url(#${gradientPrefix}-portfolioProfitNegativeFill)`}
        strokeWidth={2.8}
        dot={false}
        activeDot={narrow ? false : props => renderTrendHoverDot(props, hoverDates)}
        connectNulls={false}
      />
      <Line dataKey="carriedValue" type="linear" stroke="var(--color-surface)" strokeWidth={5} dot={false} activeDot={false} isAnimationActive={false} tooltipType="none" connectNulls={false} />
      <Line dataKey="carriedValue" type="linear" stroke="var(--color-muted)" strokeWidth={2.8} strokeDasharray="5 4" dot={false} activeDot={false} isAnimationActive={false} tooltipType="none" connectNulls={false} />

      {inspection}
    </AreaChart>
      </ResponsiveContainer>
    )}
    {hasCarried ? <p className="quote-update-note">{copy("carriedHelp", language)}</p> : null}
  </div>;
}

function markCarriedSegments<T extends { date: string; value: number; snapshotDate?: string | null; isSynthetic?: boolean }>(points: T[]): Array<T & { carriedValue: number | null }> {
  return points.map((point, index) => {
    const next = points[index + 1];
    const carried = !point.isSynthetic && point.snapshotDate && point.snapshotDate !== point.date;
    const leadsToCarried = next && !next.isSynthetic && next.snapshotDate && next.snapshotDate !== next.date && next.snapshotDate === point.snapshotDate;
    return { ...point, carriedValue: carried || leadsToCarried ? point.value : null };
  });
}
function formatTrendTickDate(value: string, language: UiLanguage = "zh-CN"): string {
  return value.startsWith("__chart_crossing__") ? "" : isSyntheticTrendDate(value) ? copy("current", language) : language === "en" ? formatCalendarDate(value, "-", language) : value.slice(5);
}
function getTrendValueDomain(points: TrendChartPoint[]): [number, number] {
  const values = points
    .flatMap((point) => [point.snapshotValue, point.liveValue, point.totalInvestment])
    .filter((value): value is number => value !== null && Number.isFinite(value));

  if (values.length === 0) {
    return [0, 1];
  }

  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const valueRange = maxValue - minValue;

  if (valueRange === 0) {
    const padding = Math.max(Math.abs(maxValue) * 0.01, 1);
    return [minValue < 0 ? minValue - padding : Math.max(0, minValue - padding), maxValue + padding];
  }

  const padding = valueRange * 0.2;
  return [minValue < 0 ? minValue - padding : Math.max(0, minValue - padding), maxValue + padding];
}

function getProfitValueDomain(points: ProfitChartPoint[]): [number, number] {
  const values = points
    .map((point) => point.profitValue)
    .filter((value): value is number => value !== null && Number.isFinite(value));

  if (values.length === 0) {
    return [0, 1];
  }

  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const valueRange = maxValue - minValue;

  if (valueRange === 0) {
    const padding = Math.max(Math.abs(maxValue) * 0.05, 1);
    return [minValue - padding, maxValue + padding];
  }

  const padding = valueRange * 0.2;
  return [minValue - padding, maxValue + padding];
}

function getProfitValueTicks(domain: [number, number]): number[] {
  const [minValue, maxValue] = domain;
  const valueRange = maxValue - minValue;

  if (!Number.isFinite(valueRange) || valueRange <= 0) {
    return [0];
  }

  const step = getNiceTickStep(valueRange / 4);
  const lowerTick = Math.floor(minValue / step) * step;
  const upperTick = Math.ceil(maxValue / step) * step;
  const ticks: number[] = [];

  for (let tick = lowerTick; tick <= upperTick + step * 0.5; tick += step) {
    ticks.push(Math.abs(tick) < step / 1_000_000 ? 0 : tick);
  }

  if (!ticks.some((tick) => tick === 0)) {
    ticks.push(0);
    ticks.sort((left, right) => left - right);
  }

  return Array.from(new Set(ticks));
}

function getNiceTickStep(rawStep: number): number {
  if (!Number.isFinite(rawStep) || rawStep <= 0) {
    return 1;
  }

  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalizedStep = rawStep / magnitude;

  if (normalizedStep <= 1) {
    return magnitude;
  }
  if (normalizedStep <= 2) {
    return magnitude * 2;
  }
  if (normalizedStep <= 5) {
    return magnitude * 5;
  }

  return magnitude * 10;
}

function formatTooltipMoney(value: unknown, language: UiLanguage = "zh-CN"): string {
  const numericValue = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numericValue) ? formatChartMoney(numericValue, language) : "--";
}

function formatSignedTooltipMoney(value: unknown, language: UiLanguage = "zh-CN"): string {
  const numericValue = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numericValue) ? formatMetricWholeNumber(numericValue, { signed: true }, language) : "--";
}

export function formatCompactMoney(value: number): string {
  if (Math.abs(value) >= 1_000_000) {
    const scaledValue = value / 1_000_000;
    const decimals = Math.abs(scaledValue) < 10 ? 2 : Math.abs(scaledValue) < 100 ? 1 : 0;
    return `${scaledValue.toFixed(decimals)}M`;
  }
  if (Math.abs(value) >= 1_000) {
    return `${(value / 1_000).toFixed(0)}K`;
  }
  return value.toFixed(0);
}

function renderTrendHoverDot(props: unknown, dates: ReadonlyMap<string, number>): ReactNode {
  const point = props as { cx?: number; cy?: number; fill?: string; payload?: { date?: string; snapshotDate?: string | null } };
  if (point.payload?.snapshotDate && point.payload.date !== point.payload.snapshotDate) return <g />;
  return point.payload?.date && dates.has(point.payload.date) ? <circle cx={point.cx} cy={point.cy} r={5} fill={point.fill} stroke="var(--color-surface)" strokeWidth={2} /> : <g />;
}

function TrendHoverTooltip({ active, payload, label, dates, profit }: { active?: boolean; payload?: readonly { payload?: unknown }[]; label?: unknown; dates: ReadonlyMap<string, number>; profit: boolean }) {
  const { language } = useUiLanguage();
  if (!active || typeof label !== "string" || !dates.has(label)) return null;
  const point = payload?.[0]?.payload as { value?: number | null; totalInvestment?: number | null; snapshotDate?: string; isSynthetic?: boolean } | undefined;
  if (!point || point.value == null) return null;
  const separator = language === "zh-CN" ? "：" : ": ";
  return <div style={{ ...chartTooltipContentStyle, padding: "10px 12px" }}>
    <div style={chartTooltipLabelStyle}>{formatCalendarDate(label.replace("__live_endpoint__", ""), "-", language)}{point.isSynthetic ? copy("liveSuffix", language) : ""}</div>
    {point.snapshotDate && point.snapshotDate !== label ? <div>{copy("carried", language, {date:formatCalendarDate(point.snapshotDate, "-", language)})}</div> : null}
    <div style={chartTooltipItemStyle}>{profit ? copy("periodProfit", language) : copy("netAssets", language)}{separator}{profit ? formatSignedTooltipMoney(point.value, language) : formatTooltipMoney(point.value, language)}</div>
    {!profit && point.totalInvestment != null ? <div>{copy("netInvestment", language)}{separator}{formatTooltipMoney(point.totalInvestment, language)}</div> : null}
  </div>;
}

type CursorPoint = TrendChartPoint | ProfitChartPoint;

function selectionKey(point: CursorPoint) {
  return point.isSynthetic ? "live/" + point.date : point.date;
}

function TrendCursor({ points, selected, preview, select }: {
  points: CursorPoint[];
  selected: CursorPoint;
  preview: (date: string | null) => void;
  select: (point: CursorPoint) => void;
}) {
  const start = useRef<{ id: number; x: number; y: number; dragging: boolean } | null>(null);
  const frame = useRef<number | null>(null);
  const pending = useRef<string | null>(null);
  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
  }, []);
  function cancel() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    start.current = null;
    preview(null);
  }
  const area = usePlotArea();
  const x = useXAxisScale();
  const y = useYAxisScale();
  const cx = x?.(selected.date);
  if (!area || !x || !y || cx == null) return null;
  function pick(event: React.PointerEvent<SVGRectElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !area || !x) return;
    const target = area.x + (event.clientX - box.left) * area.width / box.width;
    let low = 0, high = points.length - 1;
    while (low < high) {
      const mid = (low + high) >> 1;
      const midpoint = ((x(points[mid].date) ?? 0) + (x(points[mid + 1].date) ?? 0)) / 2;
      if (target < midpoint) high = mid;
      else low = mid + 1;
    }
    return points[low];
  }
  // Keep the entire plot interactive, including the filled area and series strokes.
  return <ZIndexLayer zIndex={DefaultZIndexes.cursorLine}>
    <line x1={cx} x2={cx} y1={area.y} y2={area.y+area.height} stroke="var(--color-muted)" strokeDasharray="3 3" />
    {(!selected.snapshotDate || selected.snapshotDate === selected.date) && <circle cx={cx} cy={y(selected.value)} r={5} fill="var(--color-text)" stroke="var(--color-surface)" strokeWidth={2} />}
    <rect {...area} fill="transparent"
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return cancel();
        start.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const origin = start.current;
        if (!origin || origin.id !== event.pointerId) return;
        if (!origin.dragging) {
          const dx = Math.abs(event.clientX - origin.x), dy = Math.abs(event.clientY - origin.y);
          if (Math.max(dx, dy) < 6) return;
          if (dy >= dx) return cancel();
          origin.dragging = true;
        }
        pending.current = pick(event)?.date ?? null;
        if (frame.current === null) {
          frame.current = requestAnimationFrame(() => {
            frame.current = null;
            preview(pending.current);
          });
        }
      }}
      onPointerUp={event => {
        if (start.current?.id !== event.pointerId) return;
        const target = pick(event);
        cancel();
        if (target) select(target);
      }}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel} />
  </ZIndexLayer>;
}
