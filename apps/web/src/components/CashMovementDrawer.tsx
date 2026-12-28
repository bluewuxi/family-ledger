import { useEffect, useRef, useState } from "react";
import { eligibleCash, getAppBusinessDate, type CashMovement, type Instrument, type InvestmentAccount, type MovementPreview } from "@family-ledger/shared";
import { Drawer } from "./Drawer";
import { apiPost, apiPut, apiDelete, ApiClientError } from "../lib/apiClient";
import { useEditDismissal } from "../lib/useEditDismissal";
import { useUiLanguage } from "../i18n/LanguageProvider";
import { i18n } from "../i18n/instance";
import { observeAsync } from "../lib/observeAsync";

export function CashMovementDrawer({ readOnly, kind, initial, accounts, instruments, close, refresh }: {
  readOnly: boolean; kind: CashMovement["kind"]; initial?: CashMovement; accounts: InvestmentAccount[]; instruments: Instrument[];
  close: () => void; refresh: () => void;
}) {
  const { language } = useUiLanguage();
  const t = i18n.getFixedT(language, "transactions");
  const exchange = kind === "exchange";
  const sources = accounts.filter(a => a.purpose !== "education" && (!exchange || a.accountType === "bank"));
  const [source, setSource] = useState(initial?.sourceAccountId ?? sources[0]?.id);
  const destinations = sources.filter(a => a.id !== source);
  const [target, setTarget] = useState(initial?.destinationAccountId ?? destinations[0]?.id);
  const from = sources.find(a => a.id === source);
  const to = exchange ? from : destinations.find(a => a.id === target) ?? destinations[0];
  const currencies = (account?: InvestmentAccount) => {
    const active = account ? eligibleCash(account, instruments).map(i => i.currency) : [];
    if (initial && account) {
      if (initial.sourceAccountId === account.id) active.push(initial.sourceCurrency);
      if (initial.destinationAccountId === account.id) active.push(initial.destinationCurrency);
    }
    return [...new Set(active)];
  };
  const options = currencies(from).filter(c => exchange || currencies(to).includes(c));
  const [sold, setSold] = useState<string>(initial?.sourceCurrency ?? "");
  const currency = options.find(c => c === sold) ?? options.find(c => c === from?.baseCurrency) ?? options[0];
  const other = currencies(to).filter(c => c !== currency);
  const [received, setReceived] = useState<string>(initial?.destinationCurrency ?? "");
  const destinationCurrency = exchange ? other.find(c => c === received) ?? other[0] : currency;
  const [amount, setAmount] = useState(initial?.amount ?? "");
  const [receipt, setReceipt] = useState(initial?.receipt ?? "");
  const [fee, setFee] = useState(initial?.fee ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [date, setDate] = useState(initial?.tradeDate ?? getAppBusinessDate());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setPreview] = useState<(MovementPreview & { command: string }) | null>(null);
  const [unknown, setUnknown] = useState(false);
  const key = useRef(crypto.randomUUID());
  const body = {
    kind, sourceAccountId: source, destinationAccountId: to?.id, sourceCurrency: currency, destinationCurrency,
    tradeDate: date, amount, fee: fee || "0", notes, ...(exchange ? { receipt } : {}), expectedVersion: initial?.version
  };
  const serialized = JSON.stringify(body);
  const preview = result?.command === serialized ? result : null;
  const dismiss = useEditDismissal(true, busy, body, close);
  const ready = !!(to && from && currency && destinationCurrency);
  const message = (err: unknown) => err instanceof ApiClientError && err.status === 409 ? t("staleMovement") :
    err instanceof ApiClientError && err.status === 400 ? t("invalidMovement", { date: err.details && "date" in err.details ? err.details.date : date }) : t("unresolved");
  useEffect(() => {
    let active = true;
    setPreview(null);
    if (!unknown) setError("");
    if (unknown || readOnly || !ready || !amount || !date || (exchange && !receipt)) return;
    const timer = setTimeout(() => {
      void apiPost<MovementPreview>("/cash-movements/preview", { ...JSON.parse(serialized), previewId: initial?.id })
        .then(value => { if (active) setPreview({ ...value, command: serialized }); })
        .catch(err => { if (active) setError(message(err)); });
    }, 300);
    return () => { active = false; clearTimeout(timer); };
    // The serialized command includes every editable field.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serialized, language, ready, unknown]);
  async function save(remove = false) {
    if (readOnly || busy || unknown || (!remove && !preview)) return;
    if (initial && !window.confirm((remove ? t("delete") : t("saveChanges")) + " · " + initial.amount + " " + initial.sourceCurrency +
      " → " + initial.receipt + " " + initial.destinationCurrency + " · " + t("fee") + " " + initial.fee + " " + initial.sourceCurrency + "\n" + t("confirmUpdate"))) return;
    setBusy(true);
    try {
      if (initial && remove) await apiDelete("/cash-movements/" + initial.id + "?expectedVersion=" + initial.version);
      else if (initial) await apiPut("/cash-movements/" + initial.id, body);
      else await apiPost("/cash-movements", body, key.current);
      refresh(); close();
    } catch (err) {
      setError(message(err));
      if (!(err instanceof ApiClientError) || ![400, 409].includes(err.status ?? 0)) {
        setUnknown(true);
        refresh();
        if (!initial) {
          // Ask for the committed receipt. Never submit a second creation on transport failure.
          try {
            const check = await apiPost<{ movement: CashMovement | null }>("/cash-movements/preview", body, key.current);
            if (check.movement) { refresh(); close(); }
          } catch { setError(t("unresolved")); }
        }
      }
    } finally { setBusy(false); }
  }
  if (readOnly && initial) return <Drawer open title={t(kind)} onClose={close}>
    <p>{initial.tradeDate}</p>
    <p>{from?.name} −{initial.amount} {initial.sourceCurrency} → {to?.name} +{initial.receipt} {initial.destinationCurrency}</p>
    <p>{t("fee")} {initial.fee} {initial.sourceCurrency}</p>
    {exchange && <p>1 {initial.sourceCurrency} = {initial.rate} {initial.destinationCurrency}</p>}
    <p>{initial.notes}</p>
  </Drawer>;
  return <Drawer open title={t(kind)} onClose={dismiss} busy={busy} footer={<>
    {initial && <button type="button" className="secondary-button" disabled={busy || unknown} onClick={() => observeAsync(save(true))}>{t("delete")}</button>}
    <button type="submit" form="movement" className="primary-button" disabled={busy || unknown || !preview}>
      {initial ? t("saveChanges") : exchange ? t("recordExchange") : t("recordTransfer")}
    </button>
  </>}>
    <form id="movement" className="transaction-form drawer-form" onSubmit={event => { event.preventDefault(); observeAsync(save()); }}>
      <label>{t("sourceAccount")}<select value={source} onChange={e => { setSource(e.target.value); setSold(""); }}>
        {sources.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      {!exchange && <label>{t("destinationAccount")}<select value={to?.id ?? ""} onChange={e => setTarget(e.target.value)}>
        {destinations.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
      <label>{t("tradeDate")}<input type="date" required value={date} onChange={e => setDate(e.target.value)} /></label>
      <label>{t("currency")}<select value={currency ?? ""} onChange={e => setSold(e.target.value)}>{options.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>{t("amount")}<input inputMode="decimal" required value={amount} onChange={e => setAmount(e.target.value)} /></label>
      <label>{t("fee")} · {currency}<input inputMode="decimal" placeholder="0" value={fee} onChange={e => setFee(e.target.value)} /></label>
      {exchange && <><label>{t("receivedCurrency")}<select value={destinationCurrency ?? ""} onChange={e => setReceived(e.target.value)}>{other.map(c => <option key={c}>{c}</option>)}</select></label>
        <label>{t("receipt")}<input inputMode="decimal" required value={receipt} onChange={e => setReceipt(e.target.value)} /></label></>}
      <label className="wide-field">{t("notes")}<input maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} /></label>
      {!ready && <p className="wide-field form-error">{t("noIntersection")}</p>}
      {error && <p role="alert" className="wide-field form-error">{error}</p>}
      {preview && <div className="wide-field bank-cash-balance-panel" aria-live="polite">
        <strong>{date} · {t("afterMovement")}</strong>
        <span>{from?.name} −{preview.debit} {currency} → {preview.sourceAfter} {currency}</span>
        <span>{to?.name} +{preview.movement.receipt} {destinationCurrency} → {preview.destinationAfter} {destinationCurrency}</span>
        {exchange && <span>1 {currency} = {preview.movement.rate} {destinationCurrency}</span>}
      </div>}
    </form>
  </Drawer>;
}
