import { useUiLanguage } from "../i18n/LanguageProvider";
import { dashboardCopy as copy, dashboardCountCopy } from "../i18n/investmentCopy";
import { getDisplayLocale } from "../i18n/language";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { GroupDistribution } from "@family-ledger/shared";
import { LoadingBlock } from "./LoadingState";
import { formatDisplayWholeAmount, formatDisplayPercent } from "../lib/numberFormat";
import { useEffect, useId, useState } from "react";
import { buildDistributionColorMap, type DistributionColorScope } from "../lib/distributionColors";

export function DistributionPanel({ currency, title, description, rows, total, loading, embedded = false, validity, reason, colorScope }: {
  currency?: string;
  colorScope: DistributionColorScope;
  title: string; description?: string; rows: { id: string; name: string; allocationType?: "account" | "instrument" | "group" | "cash"; groupId?: string | null; marketValue: string | null; percentageOfTotal?: string | null; members?: Array<{instrumentId:string;shortName:string}> }[];
  total: string | null | undefined; loading: boolean;
  embedded?: boolean; validity?: boolean; reason?: GroupDistribution["reason"];
}) {
  const { language } = useUiLanguage();
  const helpId = useId();
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const missing = rows.some(row => row.marketValue === null) || total == null;
  const negative = rows.some(row => row.marketValue !== null && Number(row.marketValue) < 0);
  const valid = validity ?? (!missing && !negative && Number(total) > 0);
  const data = rows.map(row => ({ ...row, name: row.allocationType === "cash" ? copy("cash", language) : row.name, value: row.marketValue === null ? null : Number(row.marketValue) }));
  const plotted = valid && !loading ? data.filter(row => row.value !== null && row.value > 0) : [];
  const selectable = new Set(plotted.map(row => row.id));
  const colors = buildDistributionColorMap(colorScope, rows);
  const active = [hovered, focused, selected].find(id => id !== null && selectable.has(id)) ?? null;
  useEffect(() => {
    const available = new Set(valid && !loading ? rows.filter(row => row.marketValue !== null && Number(row.marketValue) > 0).map(row => row.id) : []);
    setHovered(id => id !== null && available.has(id) ? id : null);
    setFocused(id => id !== null && available.has(id) ? id : null);
    setSelected(id => id !== null && available.has(id) ? id : null);
  }, [rows, valid, loading]);
  function clear() { setHovered(null); setFocused(null); setSelected(null); }
  function toggle(id: string) { if (selectable.has(id)) setSelected(previous => previous === id ? null : id); }
  function sectorId(entry: { payload?: { id?: string } }): string | null {
    const id = entry.payload?.id;
    return id && selectable.has(id) ? id : null;
  }
  const shown = plotted.find(row => row.id === active);
  const share = (row: typeof data[number]) => formatDisplayPercent(row.percentageOfTotal !== undefined
    ? row.percentageOfTotal : Number(row.marketValue) / Number(total) * 100, getDisplayLocale(language)) + "%";
  const Container = embedded ? "div" : "article";
  return <Container className={embedded ? "allocation-content" : "flow-card allocation-panel"} onMouseLeave={() => { setHovered(null); setFocused(null); }} onKeyDown={event => { if (event.key === "Escape") clear(); }}>
    {!embedded ? <div className="allocation-heading"><h2>{title}</h2></div> : null}
    {description ? <p className="panel-description">{description}</p> : null}
    {loading ? <LoadingBlock label={copy("loadingTitle", language, {title})} /> : <>
      {!valid ? <p className="panel-description">{copy("suppressed", language, {reason:missing ? copy("incompleteValues", language) : negative || reason === "negative_value" ? copy("negativeValues", language) : copy("nonPositiveTotal", language)})}</p> :
        <div className="allocation-overview" tabIndex={-1}>
          <div className="allocation-ring">
          <ResponsiveContainer width="100%" height="100%"><PieChart accessibilityLayer={false}><Pie isAnimationActive={false} rootTabIndex={-1} data={plotted} dataKey="value" nameKey="name" innerRadius="60%" outerRadius="92%" paddingAngle={2} onMouseEnter={entry => setHovered(sectorId(entry))} onMouseLeave={() => setHovered(null)} onClick={entry => { const id = sectorId(entry); if (id) toggle(id); }}>
          {plotted.map(row => <Cell key={row.id} fill={colors.get(row.id)} stroke={active === row.id ? "var(--color-text)" : "var(--color-surface)"} strokeWidth={active === row.id ? 3 : 1} fillOpacity={1} />)}
        </Pie><Tooltip separator={language === "zh-CN" ? "：" : ": "} formatter={value => formatDisplayWholeAmount(Number(value), getDisplayLocale(language))} itemStyle={{ color: "var(--color-text)" }} labelStyle={{ color: "var(--color-text)" }} contentStyle={{ maxWidth: "min(280px, calc(100vw - 160px))", overflowWrap: "anywhere", whiteSpace: "normal", background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-text)" }} /></PieChart></ResponsiveContainer>
          <strong>{shown ? share(shown) : currency}</strong>
          </div>
          <div className="allocation-pick">
            <span>{shown ? copy(selected === active ? "pinTitle" : "previewTitle", language) : title}</span>
            {shown && <strong>{shown.name}</strong>}
            <span>{formatDisplayWholeAmount(shown ? shown.marketValue : total ?? null, getDisplayLocale(language))} {currency}</span>
            {selected && selectable.has(selected) && <button type="button" className="allocation-clear secondary-button" onClick={event => {
              event.currentTarget.closest<HTMLElement>(".allocation-overview")?.focus({ preventScroll: true });
              clear();
            }}>{copy("clearDistributionSelection", language)}</button>}
          </div>
        </div>}
      {plotted.length ? <p className="allocation-help" id={helpId}><span>{copy("distributionInteraction", language)}</span><span>{copy("touchHelp", language)}</span></p> : null}
      <div className="allocation-list">{data.map((row) => {
        const Row = selectable.has(row.id) ? "button" : "div";
        return <Row className={`allocation-row${active === row.id ? " allocation-row-active" : ""}`} key={row.id} {...(Row === "button" ? { type: "button" as const, "aria-pressed": selected === row.id, "aria-describedby": helpId, onClick: () => toggle(row.id), onFocus: () => setFocused(row.id), onBlur: () => setFocused(null), onMouseEnter: () => setHovered(row.id), onMouseLeave: () => setHovered(null) } : {})}>
        <span><i style={{ background: colors.get(row.id) }} /><span className="allocation-label">{row.name}{row.members?.length ? <small className="allocation-members">{dashboardCountCopy("members", language, {count:row.members.length,names:row.members.map(member=>member.shortName).join(language === "en" ? ", " : "、")})}</small> : null}</span></span>
        <strong>{formatDisplayWholeAmount(row.marketValue, getDisplayLocale(language))}{valid ? <small>{share(row)}</small> : null}</strong>
      </Row>; })}</div>
    </>}
  </Container>;
}
