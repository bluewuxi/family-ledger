import { useUiLanguage } from "../i18n/LanguageProvider";
import { i18n } from "../i18n/instance";
import { observeAsync } from "../lib/observeAsync";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { AccountPurposeOverview } from "@family-ledger/shared";
import { getInvestmentLabel } from "../i18n/investmentLabels";
import { PageTitle } from "../components/PageTitle";
import { loadAccountPurposeOverview } from "../lib/accountPurposeClient";
import { formatDisplayAmount } from "../lib/numberFormat";
import { usePreferences } from "../lib/preferencesContext";

export function AccountPurposePage({ purpose, embedded = false }: { purpose: "daily_expense" | "education"; embedded?: boolean }) {
  const { language } = useUiLanguage();
  const t = i18n.getFixedT(language, "transactions");
  const navigate = useNavigate();
  const { preferences } = usePreferences();
  const [overview, setOverview] = useState<AccountPurposeOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [params, setParams] = useSearchParams();
  const accountId = params.get("accountId") ?? "";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  function change(key: string, value: string) {
    setParams(old => { const next = new URLSearchParams(old); if (value) next.set(key, value); else next.delete(key); return next; });
  }
  const [error, setError] = useState(false);
  const label = getInvestmentLabel("accountPurpose", purpose, language);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false); setOverview(null); setIsAdmin(false);
    void loadAccountPurposeOverview({ purpose, currency: preferences.preferredCurrency, accountId, from, to })
      .then((data) => { if (active) { setOverview(data.overview); setIsAdmin(data.user.role === "admin"); } })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [purpose, preferences.preferredCurrency, accountId, from, to]);

  const accounts = overview?.balances.map((item) => item.account) ?? [];
  return <section>
    <header className="page-header">
      <div>{embedded ? <h2>{t("activity")}</h2> : <PageTitle route={`/${purpose === "education" ? "education" : "daily-expense"}`}>{label}</PageTitle>}<p>{t("activityHelp")}</p></div>
      <button className="primary-button" type="button" onClick={() => observeAsync((() => navigate("/transactions"))())}>{isAdmin ? t("manageActivity") : t("viewActivity")}</button>
    </header>
    <div className="filter-bar">
      <label>{t("account")}<select value={accountId} onChange={(event) => change("accountId", event.target.value)}><option value="">{t("allAccounts")}</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label>
      <label>{t("startDate")}<input type="date" value={from} onChange={(event) => change("from", event.target.value)} /></label>
      <label>{t("endDate")}<input type="date" value={to} onChange={(event) => change("to", event.target.value)} /></label>
    </div>
    {error ? <p className="form-error">{t("loadFailed")}</p> : null}
    {loading ? <p role="status">{t("loading")}</p> : null}
    <div className="table-wrap"><table><thead><tr><th>{t("account")}</th><th>{t("amountCurrency")}</th><th className="numeric-cell">{t("currentCash")}</th></tr></thead><tbody>
      {overview?.balances.length ? overview.balances.filter(({ account }) => !accountId || account.id === accountId).map(({ account, balance, currency, native }) => <tr key={account.id}><td>{account.name}</td><td>{native?.map(n => <div key={n.currency}>{n.currency} {n.quantity}</div>) ?? account.baseCurrency}</td><td className="numeric-cell">{balance === null ? "--" : `${currency} ${formatDisplayAmount(balance)}`}</td></tr>) : <tr><td colSpan={3}>{loading ? t("loading") : t("noAccount")}</td></tr>}
    </tbody></table></div>
    <h2>{t("title")}</h2>
    <div className="table-wrap"><table><thead><tr><th>{t("tradeDate")}</th><th>{t("account")}</th><th>{t("type")}</th><th>{t("currency")}</th><th className="numeric-cell">{t("amount")}</th><th>{t("notes")}</th></tr></thead><tbody>
      {overview?.flows.length ? overview.flows.map((flow) => <tr key={flow.id}><td>{flow.tradeDate}</td><td>{accounts.find((account) => account.id === flow.accountId)?.name ?? "-"}</td><td>{flow.movementKind ? t(flow.movementKind) : getInvestmentLabel("transactionType", flow.transactionType, language)} {flow.transactionType === "fee" && t("fee")}</td><td>{flow.currency}</td><td className="numeric-cell">{flow.transactionType === "deposit" ? "+" : "−"}{formatDisplayAmount(flow.grossAmount ?? flow.fee)}</td><td>{flow.notes ?? "-"}</td></tr>) : <tr><td colSpan={6}>{t("emptyActivity")}</td></tr>}
    </tbody></table></div>
  </section>;
}
