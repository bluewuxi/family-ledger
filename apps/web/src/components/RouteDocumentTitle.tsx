import { useEffect } from "react";
import { matchPath, useLocation } from "react-router-dom";
import { claimDocumentTitle, i18n } from "../i18n/instance";
import { useAuth } from "../lib/authContext";
import { useUiLanguage } from "../i18n/LanguageProvider";
import type { UiLanguage } from "../i18n/language";
import type navigation from "../i18n/resources/en/navigation";
export function routeTitleKey(path: string, search: string): keyof typeof navigation | null {
  if (path === "/accounts/new") return "accountCreate";
  if (/^\/accounts\/[^/]+$/.test(path)) return "accountDetail";
  if (/^\/holdings\/[^/]+\/[^/]+$/.test(path)) return "holdingDetail";
  if (path === "/daily-expense/import" || /^\/daily-expense\/import\/[^/]+$/.test(path)) return "import";
  if (path === "/instruments" && new URLSearchParams(search).get("tab") === "groups") return "instruments";
  const routes: Record<string, keyof typeof navigation> = {"/":"dashboard", "/dashboard":"dashboard", "/accounts":"accounts", "/holdings":"holdings", "/instruments":"instruments", "/transactions":"transactions", "/daily-expense":"dailyExpense", "/cashflows":"dailyExpense", "/education":"education", "/reports/monthly-summary":"monthly", "/data-maintenance":"maintenance", "/settings":"settings", "/about":"about"};
  return routes[path] ?? null;
}
export function resolveDocumentTitle(pathname: string, search: string, language: UiLanguage, mustChangePassword: boolean): string {
    const t = i18n.getFixedT(language, ["navigation", "common", "auth", "investmentGroups"]);
    const matches = (path: string) => matchPath(path, pathname) !== null;
    const authKey = matches("/login") ? "login" : ["/forgot-password", "/reset-password"].some(matches) ? "forgotTitle" : mustChangePassword || matches("/change-password") ? "changeTitle" : null;
    const key = routeTitleKey(pathname, search);
    const page = authKey ? t(`auth:${authKey}`) : pathname === "/instruments" && new URLSearchParams(search).get("tab") === "groups" ? t("investmentGroups:groups") : key ? t(key) : null;
    const product = t("common:productName");
    return page ? t("title", {page, product}) : product;
}
export function RouteDocumentTitle() {
  const {pathname, search} = useLocation();
  const {session} = useAuth();
  const {language} = useUiLanguage();
  const mustChangePassword = session?.mustChangePassword === true;
  useEffect(() => {
    claimDocumentTitle();
    document.title = resolveDocumentTitle(pathname, search, language, mustChangePassword);
  }, [pathname, search, language, mustChangePassword]);
  return null;
}
