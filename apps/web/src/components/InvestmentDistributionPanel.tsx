import { useUiLanguage } from "../i18n/LanguageProvider";
import { dashboardCopy as copy } from "../i18n/investmentCopy";
import { useId, type KeyboardEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { InvestmentDashboardSummary } from "@family-ledger/shared";
import { DistributionPanel } from "./DistributionPanel";
import { CurrencyPanel } from "./CurrencyPanel";
import { LoadingBlock } from "./LoadingState";

const tabs = ["securities", "groups", "currency"] as const;

export function InvestmentDistributionPanel({dashboard,loading,isAdmin,onRetry}: {dashboard:InvestmentDashboardSummary|null;loading:boolean;isAdmin:boolean;onRetry:()=>void}) {
  const { language } = useUiLanguage();
  const [params,setParams] = useSearchParams();
  const id = useId();
  const active = tabs.find(tab => tab === params.get("distribution")) ?? "securities";
  const groups = active === "groups";
  function select(index: number) {
    const next = new URLSearchParams(params);
    if (index) next.set("distribution", tabs[index]);
    else next.delete("distribution");
    setParams(next,{replace:true});
  }
  function keydown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
      : (index + (event.key === "ArrowLeft" ? -1 : 1) + tabs.length) % tabs.length;
    select(next);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  }
  const distribution = dashboard?.groupDistribution;
  const unavailable = groups && (!distribution || distribution.status === "unavailable");
  return <article className="flow-card allocation-panel investment-distribution">
    <div className="trend-tabs" role="tablist" aria-label={copy("investmentDistribution", language)}>
      {tabs.map((tab,index) => <button key={tab} type="button" role="tab" id={`${id}-tab-${index}`}
        aria-selected={active === tab} aria-controls={`${id}-panel`} tabIndex={active === tab ? 0 : -1}
        onClick={()=>select(index)} onKeyDown={event=>keydown(event,index)}>
        {copy(tab === "currency" ? "currencyTab" : tab, language)}
      </button>)}
    </div>
    <section id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${tabs.indexOf(active)}`}>
      {active === "currency" ? <CurrencyPanel loading={loading} distribution={dashboard?.currencyDistribution} />
        : loading ? <LoadingBlock label={copy("loadingDistribution", language)} />
        : unavailable ? <div role="alert"><p>{copy("groupUnavailable", language)}</p><button className="secondary-button" type="button" onClick={onRetry}>{copy("retry", language)}</button></div>
        : <DistributionPanel currency={dashboard?.reportingCurrency} key={active} colorScope={active} title={copy(active, language)} embedded
            rows={groups ? distribution?.rows ?? [] : dashboard?.holdingAllocations ?? []} total={dashboard?.totalAssets}
            loading={false} validity={groups ? distribution?.canShowPercentages : undefined} reason={groups ? distribution?.reason : undefined} />}
    </section>
    <footer className="investment-distribution-footer"><p>{copy("distributionHelp", language)}</p>{groups && isAdmin ? <Link className="secondary-button" to="/instruments?tab=groups&from=distribution">{copy("manageGroups", language)}</Link>:null}</footer>
  </article>;
}
