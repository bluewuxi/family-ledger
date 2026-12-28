import type { DashboardWarning, HoldingWarning, SnapshotWarning, PortfolioTrendWarning, MonthlySummaryWarning, AccountDetailWarning } from "@family-ledger/shared";
import { holdingsCopy as copy } from "./investmentCopy";
import { formatCalendarDate } from "../lib/timeFormat";
import type { UiLanguage } from "./language";
const holdingKeys = { NEGATIVE_POSITION: "negativePosition", COST_BASIS_UNAVAILABLE: "costUnavailable" } as const satisfies Record<HoldingWarning, string>;
const valuationKeys = { MISSING_LATEST_PRICE: "missingLatest", MISSING_PREVIOUS_PRICE: "missingPrevious", MISSING_FX_RATE: "missingFx", COST_BASIS_UNAVAILABLE: "missingCost" } as const satisfies Record<DashboardWarning["code"], string>;
export function translateHoldingWarning(warning: HoldingWarning, language: UiLanguage = "zh-CN"): string {
  return copy(Object.hasOwn(holdingKeys, warning) ? holdingKeys[warning] : "warningUnavailable", language);
}
export function translateDashboardWarning(warning: DashboardWarning, language: UiLanguage = "zh-CN"): string {
  return copy(Object.hasOwn(valuationKeys, warning.code) ? valuationKeys[warning.code] : "warningUnavailable", language, { instrument: `${warning.instrumentShortName} (${warning.currency})` });
}
function listedNotice(warning: Pick<SnapshotWarning,"priceDate"|"sessionDate"|"attention"|"missingSessions"> & {
  code: string; instrumentShortName?: string | null; date?: string | null
}, language: UiLanguage) {
  const key = warning.code === "INSTRUMENT_ASSUMED_SUSPENDED_AS_OF" ? "assumedSuspended"
    : warning.code === "INSTRUMENT_SUSPENDED_AS_OF" ? "confirmedSuspended"
    : warning.code === "PRICE_SOURCE_UNAVAILABLE_AS_OF" ? "sourceUnavailable" : "sessionConflict";
  const notice = copy(key, language, {instrument: warning.instrumentShortName ?? "--",
    day: formatCalendarDate(warning.sessionDate ?? warning.date ?? null, "--", language),
    date: formatCalendarDate(warning.priceDate ?? null, "--", language)});
  if (warning.code !== "INSTRUMENT_ASSUMED_SUSPENDED_AS_OF" || !warning.missingSessions ||
      warning.missingSessions < 3) return notice;
  return notice + " · " + copy(warning.attention === "review" ? "gapReview" : "gapReminder", language,
    {count: String(warning.missingSessions)});
}

export function translateSnapshotWarning(warning: SnapshotWarning, language: UiLanguage = "zh-CN"): string {
  if (warning.code === "INSTRUMENT_ASSUMED_SUSPENDED_AS_OF" || warning.code === "INSTRUMENT_SUSPENDED_AS_OF" ||
      warning.code === "PRICE_SOURCE_UNAVAILABLE_AS_OF" || warning.code === "SESSION_TRADE_CONFLICT")
    return warning.accountName + " · " + listedNotice(warning, language);
  if (warning.code === "MARKET_CLOSED_AS_OF") return warning.accountName + " · " + copy("marketClosedAsOf", language, {
    instrument: warning.instrumentShortName, venue: warning.venue ?? "--",
    date: formatCalendarDate(warning.priceDate ?? null, "--", language),
    day: formatCalendarDate(warning.sessionDate ?? warning.snapshotDate ?? null, "--", language)
  }) + (warning.priceSource ? " · " + warning.priceSource : "");
  const notice = warning.code === "FUND_NAV_AS_OF"
    ? copy("fundNavAsOf", language, { instrument: `${warning.instrumentShortName} (${warning.currency})`, date: formatCalendarDate(warning.priceDate ?? null, "--", language) })
    : translateDashboardWarning({ ...warning, code: warning.code }, language);
  return `${warning.accountName} · ${notice}${warning.code === "FUND_NAV_AS_OF" && warning.priceSource ? " · " + warning.priceSource : ""}`;
}
export function translatePortfolioTrendWarning(warning: PortfolioTrendWarning, language: UiLanguage = "zh-CN"): string {
  return warning.code === "MISSING_PRINCIPAL_FX_RATE" ? copy("principalFx", language, { date: formatCalendarDate(warning.transactionDate, "-", language), currency: warning.currency }) : copy("warningUnavailable", language);
}
const monthlyKeys = { SNAPSHOT_DATE_MISMATCH: "snapshotMismatch", MISSING_START_SNAPSHOT: "missingStart", MISSING_END_SNAPSHOT: "missingEnd", START_VALUE_UNAVAILABLE: "startUnavailable", END_VALUE_UNAVAILABLE: "endUnavailable", MISSING_OPENING_PRICE: "openingPrice", MISSING_PRINCIPAL_FX_RATE: "principalFx", MISSING_ADJUSTMENT_FX_RATE: "adjustmentFx", MISSING_DIVIDEND_FX_RATE: "dividendFx" } as const satisfies Record<MonthlySummaryWarning["code"], string>;
export function translateMonthlySummaryWarning(warning: MonthlySummaryWarning, language: UiLanguage = "zh-CN"): string {
  const fallback = copy("unknownFact", language);
  return copy(Object.hasOwn(monthlyKeys, warning.code) ? monthlyKeys[warning.code] : "warningUnavailable", language, { date: formatCalendarDate(warning.date ?? null, fallback, language), actualDate: formatCalendarDate(warning.actualDate ?? null, fallback, language), instrument: warning.instrumentShortName ?? fallback, currency: warning.currency ?? fallback });
}
export function translateAccountDetailWarning(warning: AccountDetailWarning, language: UiLanguage = "zh-CN"): string {
  const code = warning.code;
  let notice: string;
  const facts = [
    warning.instrumentShortName,
    warning.currency && `(${warning.currency})`,
    warning.date && formatCalendarDate(warning.date, "--", language)
  ].filter(Boolean).join(" · ");
  if (code === "INSTRUMENT_ASSUMED_SUSPENDED_AS_OF" || code === "INSTRUMENT_SUSPENDED_AS_OF" ||
      code === "PRICE_SOURCE_UNAVAILABLE_AS_OF" || code === "SESSION_TRADE_CONFLICT") {
    notice = listedNotice(warning, language);
  } else if (code === "MARKET_CLOSED_AS_OF") {
    notice = copy("marketClosedAsOf", language, { instrument: warning.instrumentShortName ?? "--", venue: "",
      date: formatCalendarDate(warning.priceDate ?? null, "--", language), day: formatCalendarDate(warning.date ?? null, "--", language) });
  } else if (code === "FUND_NAV_AS_OF") {
    notice = copy("fundNavAsOf", language, { instrument: warning.instrumentShortName ?? "--", date: formatCalendarDate(warning.priceDate ?? null, "--", language) });
  } else if (Object.hasOwn(holdingKeys, code)) {
    notice = [facts, translateHoldingWarning(code as HoldingWarning, language)].filter(Boolean).join(" · ");
  } else if (Object.hasOwn(valuationKeys, code)) {
    notice = copy(valuationKeys[code as DashboardWarning["code"]], language, { instrument: facts || copy("unknownFact", language) });
  }
  else if (code === "MISSING_PRINCIPAL_FX_RATE") notice = copy("principalFx", language, { date: formatCalendarDate(warning.date ?? null, "--", language), currency: warning.currency ?? "--" });
  else notice = copy("warningUnavailable", language);
  return warning.origin === "snapshot" ? copy("snapshotOrigin", language, {notice}) : notice;
}
