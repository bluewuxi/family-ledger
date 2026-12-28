import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  sessionBenchmarks, type MarketAction, type MarketCheck, type MarketDecision,
  type MarketImpact, type MarketReport, type SessionVenue
} from "@family-ledger/shared";
import { useUiLanguage } from "../i18n/LanguageProvider";
import { ApiClientError, apiGet, apiPost } from "../lib/apiClient";
import { observeAsync } from "../lib/observeAsync";
import { formatCalendarDate, formatLocalDateTime } from "../lib/timeFormat";
import { Drawer } from "./Drawer";
import "./MarketSessions.css";

const label = {
  OPEN: "open", CLOSED: "closed", CONFIRMED: "confirmed",
  REVOKED: "revoked", UNSAFE: "unsafe", RETRY: "retry",
  ERROR: "error", PENDING: "pending", UNKNOWN: "unknown",
  BENCHMARK: "benchmark", VENUE_TRADE: "venueTrade", REVIEWED: "reviewed",
  WEEKEND: "weekend", DUAL_SOURCE_INFERRED: "dualSourceInferred", INSUFFICIENT_EVIDENCE: "insufficientEvidence",
  VENUE_CONTROL_REQUIRED: "venueControlRequired", CONFLICT: "conflict", INVALID_HISTORY: "invalidHistory",
  UNAVAILABLE: "unavailable", COVERED: "covered", COMPLETE: "complete",
  needs_attention: "needsAttention", PRESUMED: "presumed", RESOLVED: "resolved"
} as const;

const path = "/data-maintenance/market-sessions";
const venues = Object.keys(sessionBenchmarks) as SessionVenue[];
type Listing = MarketReport["listings"][number];
type Session = MarketReport["sessions"][number];

export function MarketSessions({ initial, admin }: { initial: MarketReport; admin: boolean }) {
  const { t } = useTranslation("maintenance");
  const { language } = useUiLanguage();
  const day = (value: string | null) => formatCalendarDate(value, "—", language);
  const time = (value: string) => formatLocalDateTime(value, "—", undefined, language);
  const [report, setReport] = useState(initial);
  const [date, setDate] = useState(initial.date);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<"queued"|"saved"|"conflict"|"failed"|"refreshNeeded"|null>(null);
  const [draft, setDraft] = useState<MarketDecision>();
  const [impact, setImpact] = useState<MarketImpact>();
  const dirtyDate = date !== report.date;
  const notice = message && <p role="status">{t(`market.${message}`)}</p>;

  async function request(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await work();
    } catch (error) {
      setImpact(undefined);
      setMessage(error instanceof ApiClientError && error.status === 409 ? "conflict" : "failed");
    } finally {
      setBusy(false);
    }
  }
  async function refresh(target = date) {
    const { markets } = await apiGet<{ markets: MarketReport }>(path + "?date=" + encodeURIComponent(target));
    setDate(target);
    setReport(markets);
  }
  function check(venue: MarketCheck["venue"]) {
    observeAsync(request(async () => {
      await apiPost(path, { operation: "check", venue, date: report.date });
      setMessage("queued");
    }));
  }
  function review(row: Session, action: MarketAction, item?: Listing) {
    setImpact(undefined);
    setMessage(null);
    setDraft({ date: report.date, venue: row.venue, revision: row.revision, action, reason: "",
      ...(item && { instrumentId: item.id, symbol: item.symbol, currency: item.currency, gapRevision: item.revision }) });
  }
  function submit(command: MarketDecision) {
    observeAsync(request(async () => {
      if (!impact) {
        setImpact(await apiPost<MarketImpact>(path, { ...command, operation: "preview" }));
        return;
      }
      await apiPost(path, { ...command, operation: "apply", impact });
      setDraft(undefined);
      setImpact(undefined);
      setMessage("saved");
      try { await refresh(); } catch { setMessage("refreshNeeded"); }
    }));
  }
  function action(row: Session, kind: MarketAction, item?: Listing) {
    return <button type="button" className="secondary-button compact-button" disabled={busy || dirtyDate}
      onClick={() => review(row, kind, item)}>{t(`market.action.${label[kind]}`)}</button>;
  }
  function listing(row: Session, item: Listing) {
    const reviewed = item.gap === "CONFIRMED" || item.gap === "UNSAFE";
    const missing = row.status === "OPEN" && item.basisDate !== report.date;
    return <div className="market-listing" key={item.id}>
      <strong>{item.name} · {item.symbol}</strong>
      <p>{t(item.manual ? "market.manual" : "market.basis", { date: day(item.basisDate), price: item.close ?? "—", currency: item.currency,
        countDays: item.missing })} · {item.gap ? t(`market.gap.${label[item.gap]}`) : t("market.noReview")}</p>
      {!item.manual && item.basisDate === report.date && (row.status === "CLOSED" || item.gap === "CONFIRMED") &&
        <strong>{t("market.tradeConflict")}</strong>}
      {missing && !reviewed && item.missing >= 3 &&
        <strong>{t(item.missing >= 6 ? "market.reviewRequired" : "market.reminder")}</strong>}
      {item.retry && <p>{t(`market.retry.${item.retry === "needs_attention" ? label.needs_attention : item.retry}`)}
        {item.nextAttemptAt && <> · {time(item.nextAttemptAt)}</>}</p>}
      {admin && row.active && <div className="market-controls">
        {reviewed && action(row, "REVOKED", item)}
        {missing && !reviewed && action(row, "CONFIRMED", item)}
        {missing && !reviewed && item.canRetry && action(row, "RETRY", item)}
        {item.gap !== "UNSAFE" && !(item.manual && !missing) && action(row, "UNSAFE", item)}
      </div>}
    </div>;
  }
  return <section className="market-sessions">
    <h3>{t("market.title", { date: day(report.date) })}</h3>
    <div className="market-controls">
      <label>{t("market.date")} <input type="date" max={initial.date} value={date} disabled={busy}
        onChange={event => setDate(event.target.value)} /></label>
      <button type="button" className="secondary-button compact-button" disabled={busy || !date || date > initial.date}
        onClick={() => observeAsync(request(refresh))}>{t("market.load")}</button>
      {admin && <button type="button" className="secondary-button compact-button" disabled={busy || dirtyDate}
        onClick={() => check("ALL")}>{t("market.all")}</button>}
    </div>
    {!draft && notice}
    {report.outstanding.length > 0 && <div className="market-controls">
      {report.outstanding.map(item => <button key={item.venue} type="button" className="secondary-button compact-button"
        disabled={busy} onClick={() => observeAsync(request(() => refresh(item.date)))}>
        {t("market.outstanding", { venue: item.venue, total: item.total, date: day(item.date) })}
      </button>)}
    </div>}
    <p className="field-hint">{report.effectiveFrom && report.date >= report.effectiveFrom
      ? t("market.active", { date: day(report.effectiveFrom) }) : t("market.shadow")}</p>
    {venues.map(venue => {
      const row = report.sessions.find(s => s.venue === venue);
      const items = report.listings.filter(i => i.venue === venue);
      const protectedRow = row && ["REVIEWED", "VENUE_TRADE", "DUAL_SOURCE_INFERRED"].includes(row.method);
      return <details key={venue}>
        <summary>{venue} · <strong>{row ? t(`market.state.${label[row.status]}`) : t("market.unchecked")}</strong>
          {row && <> · {t(`market.method.${label[row.method]}`)} · {time(row.checkedAt)}</>}
          {items.length > 0 && <> · {t("market.items", { total: items.length })}</>}
        </summary>
        {row && <>
          <p>Yahoo Finance · {t(`market.source.${row.yahooActivity ? "activity" : row.yahoo}`)}
            {" / "}{t("market.eastmoney")} · {t(`market.source.${row.eastmoneyActivity ? "activity" : row.eastmoney}`)}</p>
          <p>{t("market.attempt", { revision: row.revision, attempt: row.attempt })}
            {row.legacy && <> · {t("market.legacy")} {t(`market.state.${label[row.legacy]}`)}</>}
            {row.recheck && <> · {t(`market.recheck.${label[row.recheck]}`)}</>}
            {row.nextCheckAt && <> · {t("market.next", { time: time(row.nextCheckAt) })}</>}</p>
          {row.history?.map(h => <p key={h.revision} className="field-hint">
            #{h.revision} · {time(h.checkedAt)} · {t(`market.state.${label[h.status]}`)} · {t(`market.method.${label[h.method]}`)}
          </p>)}
        </>}
        {admin && <div className="market-controls">
          {!protectedRow && <button type="button" className="secondary-button compact-button" disabled={busy || dirtyDate}
            onClick={() => check(venue)}>{t("market.check", { venue })}</button>}
          {row?.active && row.method !== "VENUE_TRADE" && <>
            {(row.status !== "OPEN" || row.method !== "REVIEWED") && action(row, "OPEN")}
            {(row.status !== "CLOSED" || row.method !== "REVIEWED") &&
              (row.venue === "NYSE_ARCA" || (!row.yahooActivity && !row.eastmoneyActivity)) && action(row, "CLOSED")}
          </>}
        </div>}
        {row && items.map(item => listing(row, item))}
      </details>;
    })}
    {admin && draft && <Drawer open title={t(`market.action.${label[draft.action]}`)} busy={busy} dirty={!!draft.reason}
      onClose={() => { setDraft(undefined); setImpact(undefined); setMessage(null); }}
      footer={<button type="button" className="primary-button" disabled={busy || !draft.reason.trim() || message === "conflict"}
        onClick={() => submit(draft)}>{t(impact ? "market.apply" : "market.preview")}</button>}>
      <p>{day(draft.date)} · {draft.venue} · #{draft.revision} {draft.symbol} {draft.currency}</p>
      <label className="market-reason">{t("market.reason")}
        <textarea rows={4} maxLength={500} required disabled={busy} value={draft.reason}
          onChange={event => { setImpact(undefined); setDraft({ ...draft, reason: event.target.value }); }} />
      </label>
      {impact && <p role="status">{draft.action === "RETRY" ? t("market.queueOnly") :
        t("market.impact", { listings: impact.listings, funds: impact.funds, snapshots: impact.snapshots,
          through: impact.through ? day(impact.through) : t("market.latest") })}</p>}
      {notice}
    </Drawer>}
  </section>;
}
