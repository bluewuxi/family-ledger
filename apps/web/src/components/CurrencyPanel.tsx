import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { getAppBusinessDate, CURRENCY_CODES, type CurrencyCode, type CurrencyDistribution, type CurrencyTrend, type PortfolioTrendRange } from "@family-ledger/shared";
import { useUiLanguage } from "../i18n/LanguageProvider";
import { dashboardCopy as copy } from "../i18n/investmentCopy";
import { getDisplayLocale } from "../i18n/language";
import { apiGet } from "../lib/apiClient";
import { buildDistributionColorMap } from "../lib/distributionColors";
import { formatDisplayAmount, formatDisplayPercent, formatSignedDisplayAmount } from "../lib/numberFormat";
import { DistributionPanel } from "./DistributionPanel";
import { LoadingBlock } from "./LoadingState";

type Selection = CurrencyCode | "all";
const ranges = { "1m":"rangeMonth", "3m":"rangeQuarter", "1y":"rangeYear", "3y":"rangeThreeYears", "5y":"rangeFiveYears", inception:"rangeInception" } as const;

export function CurrencyPanel({distribution, selected, onSelect, loading}: {
  loading: boolean;
  distribution?: CurrencyDistribution;
  selected?: Selection;
  onSelect?: (code: Selection) => void;
}) {
  const {language} = useUiLanguage();
  const locale = getDisplayLocale(language);
  const [focus, setFocus] = useState<Selection>("all");
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState<{range:PortfolioTrendRange; end:string}>({range:"1y", end:""});
  if (loading) return <LoadingBlock label={copy("loadingDistribution",language)} />;
  if (!distribution) return <p role="status">{copy("currencyFailure", language)}</p>;
  const rows = distribution.rows.map(row => ({ ...row, id: row.currency, name: row.currency }));
  return <div className="currency-panel">
    <p className="panel-description">{copy("currencyBasis",language)}</p>
    <h3>{copy("currencyToday",language,{currency:distribution.currency})}</h3>
    {rows.length ? <>
      <DistributionPanel currency={distribution.currency} title={copy("currencyTab",language)} embedded loading={false} colorScope="currencies"
        rows={rows} total={distribution.total} validity={distribution.reason === null} reason={distribution.reason} />
      <div className="currency-split">
        {rows.map(row => <div key={row.id}>
          {onSelect ? <button type="button" className="secondary-button" aria-pressed={selected === row.currency}
            onClick={() => onSelect(selected === row.currency ? "all" : row.currency)}>{row.currency}</button>
            : <Link to={`/holdings?holdingCurrency=${row.currency}`}>{copy("currencyBreakdown",language,{currency:row.currency})}</Link>}
          <span>{copy("currencyPositions",language)} {formatDisplayAmount(row.securities,locale)}</span>
          <span>{copy("cash",language)} {formatDisplayAmount(row.cash,locale)}</span>
        </div>)}
      </div>
    </> : <p>{copy("currencyEmpty",language)}</p>}
    <button type="button" className="currency-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
      {copy("currencyHistory",language)}<span aria-hidden="true">{open ? "−" : "+"}</span>
    </button>
    {open && <CurrencyHistory {...period} setPeriod={setPeriod} currency={distribution.currency} selected={selected ?? focus} select={onSelect ?? setFocus} />}
  </div>;
}

function CurrencyHistory({currency,selected,select,range,end,setPeriod}: {
  range: PortfolioTrendRange; end: string; setPeriod: (period: {range: PortfolioTrendRange; end: string}) => void;
  currency: CurrencyDistribution["currency"]; selected: Selection; select: (code: Selection) => void;
}) {
  const {language} = useUiLanguage();
  const maxDate = new Date(Date.parse(getAppBusinessDate())-86400000).toISOString().slice(0,10);

  const [retry,setRetry] = useState(0);
  const [result,setResult] = useState<{key:string; data?: CurrencyTrend}>();
  const url = `/portfolio-snapshots?purpose=investment&includeCurrencyTrend=true&currency=${currency}&trendRange=${range}${end ? "&to="+end : ""}`;
  const key = url + "#" + retry;
  useEffect(() => {
    let active = true;
    apiGet<{currencyTrend:CurrencyTrend}>(url).then(response => {
      if (active) setResult({key, data:response.currencyTrend});
    }).catch(() => { if (active) setResult({key}); });
    return () => { active = false; };
  },[url,key]);
  return <div className="currency-history">
    <div className="currency-controls">
      <label>{copy("currencyFocus",language)}
        <select value={selected} onChange={event=>select(event.target.value as Selection)}>
          <option value="all">{copy("currencyAll",language)}</option>
          {CURRENCY_CODES.map(code=><option key={code}>{code}</option>)}
        </select>
      </label>
      <label>{copy("trendRange",language)}
        <select value={range} onChange={event=>setPeriod({end, range:event.target.value as PortfolioTrendRange})}>
          {Object.entries(ranges).map(([value,label])=><option key={value} value={value}>{copy(label,language)}</option>)}
        </select>
      </label>
      <label>{copy("currencyEnd",language)}<input type="date" max={maxDate} value={end} onChange={event=>{if (event.target.validity.valid) setPeriod({range,end:event.target.value});}} /></label>
    </div>
    {result?.key !== key ? <LoadingBlock label={copy("loadingDistribution",language)} />
      : !result.data ? <p role="alert">{copy("currencyFailure",language)} <button type="button" className="secondary-button" onClick={()=>setRetry(n=>n+1)}>{copy("retry",language)}</button></p>
      : <CurrencyChart key={key} trend={result.data} selected={selected} />}
  </div>;
}

function CurrencyChart({trend,selected}: {trend:CurrencyTrend;selected:Selection}) {
  const {language} = useUiLanguage();
  const locale = getDisplayLocale(language);
  const [index,setIndex] = useState(trend.points.length - 1);
  const point = trend.points[index];
  const codes = selected === "all" ? trend.currencies : trend.currencies.filter(code => code === selected);
  const colors = buildDistributionColorMap("currencies",trend.currencies.map(id=>({id})));
  const effect = trend.effects[selected];
  const chart = trend.points.map(p => ({
    date:p.date, ...Object.fromEntries(p.rows.map(r=>[r.currency,r.percentageOfTotal === null ? null : Number(r.percentageOfTotal)]))
  }));
  const metrics = effect && [
    [copy("assetChange",language),effect.change], [copy("currencyFx",language),effect.fx],
    [copy("currencyNative",language),effect.nativeChange], ...(Number(effect.rounding) ? [[copy("currencyRound",language),effect.rounding]] : [])
  ];
  return <>
    <p>{copy("currencyDates",language,{from:trend.from,to:trend.to})}</p>
    <p className="panel-description">{copy("currencyActual",language,{first:trend.firstAvailable ?? "—",last:trend.lastAvailable ?? "—"})}</p>
    {codes.length && point ? <>
      <ResponsiveContainer width="100%" height={218}>
        <LineChart data={chart} onMouseMove={state=>{const i=Number(state.activeTooltipIndex);if (state.activeTooltipIndex != null && trend.points[i]) setIndex(i);}}
          onClick={state=>{const i=Number(state.activeTooltipIndex);if (state.activeTooltipIndex != null && trend.points[i]) setIndex(i);}}>
          <CartesianGrid vertical={false} stroke="var(--color-border)" />
          <XAxis dataKey="date" tickFormatter={date=>String(date).slice(5)} minTickGap={22} fontSize={11}/>
          <YAxis domain={[0,100]} width={42} unit="%" fontSize={11}/>
          <Tooltip content={()=>null} />
          {codes.map(code=><Line key={code} dataKey={code} stroke={colors.get(code)} strokeWidth={2.5}
            connectNulls={false} isAnimationActive={false} dot={false} />)}
        </LineChart>
      </ResponsiveContainer>
      <label className="currency-cursor">{copy("currencyDate",language)} · {point.date}
        <input type="range" min={0} max={chart.length-1} value={index} aria-valuetext={point.date} onChange={event=>setIndex(Number(event.target.value))}/>
      </label>
      {point.status === "available" ? <>
        {point.rows.some(row=>row.percentageOfTotal === null) && <p>{copy("currencyNoShare",language)}</p>}
        {codes.map(code=>{
          const row=point.rows.find(r=>r.currency===code);
          return <div className="currency-key" key={code}><i style={{background:colors.get(code)}}/>{code}
            <span>{formatDisplayAmount(row?.marketValue,locale)} {trend.currency}</span>
            <strong>{row?.percentageOfTotal == null ? "—" : formatDisplayPercent(row.percentageOfTotal,locale)+"%"}</strong>
          </div>;
        })}
        <p className="panel-description">{copy("currencyRateDates",language)} · {Object.entries(point.rateDates).map(([code,date])=>code+" "+date).join(" · ")}</p>
      </> : <p>{copy(point.status === "missing" ? "currencyUnavailable" : "currencyMismatch",language)}</p>}
    </> : <p>{copy("currencyEmpty",language)}</p>}
    {metrics ? <dl>{metrics.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{formatSignedDisplayAmount(value,locale)} {trend.currency}</dd></div>)}</dl>
      : codes.length || !trend.firstAvailable ? <p>{copy("currencyGap",language)}</p> : null}
    <p className="panel-description">{copy("currencyHelp",language)} {copy("currencyNote",language)}</p>
  </>;
}
