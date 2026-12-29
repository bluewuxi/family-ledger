import { getAppBusinessDayEndInstant } from "@family-ledger/shared";
import { useUiLanguage } from "../i18n/LanguageProvider";
import { describeUiError, translateUiError, type UiErrorDescriptor } from "../i18n/uiErrors";
import { dashboardCopy } from "../i18n/investmentCopy";
import { observeAsync } from "./observeAsync";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiGet } from "./apiClient";

const RETRY_MS = 3 * 60_000;

interface RefreshHint {
  valuedAt?: string;
  nextRefreshAt?: string | null;
}

function refreshTiming(response: unknown) {
  const envelope = response as Record<string, unknown>;
  const valuation = (envelope.dashboard ?? envelope.accountDetail ?? envelope) as RefreshHint & {
    valuationMetadata?: RefreshHint;
    quoteRefreshWarnings?: string[];
  };
  const { valuedAt, nextRefreshAt } = valuation.valuationMetadata ?? valuation;
  // Both instants originate on the server. Only the resulting delay belongs on the client clock.
  const serverTime = valuedAt ? Date.parse(valuedAt) : Date.now();
  const delay = nextRefreshAt ? Date.parse(nextRefreshAt) - serverTime : 0;
  if (!Number.isFinite(delay)) throw new Error("Invalid refresh timing");
  return {
    delay: nextRefreshAt === null ? null : delay,
    warning: Boolean(valuation.quoteRefreshWarnings?.length),
    rollover: envelope.dashboard && valuedAt ? Date.parse(getAppBusinessDayEndInstant(valuedAt)) - serverTime : null
  };
}

/** Publish the stored valuation before waiting for provider refresh. */
export function useValuation<T>(path: string | null, autoRefresh = false) {
  const {language} = useUiLanguage();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [failureDescriptor, setError] = useState<UiErrorDescriptor | "quoteRefresh" | null>(null);
  const error = failureDescriptor === "quoteRefresh" ? dashboardCopy("quoteRefreshWarning", language) : failureDescriptor ? translateUiError(failureDescriptor, language) : null;
  const sequence = useRef(0);
  const inFlight = useRef<{ path: string; id: number } | null>(null);
  const [nextRefreshAt, setNextRefreshAt] = useState<number | null>(null);
  const rolloverAt = useRef<number | null>(null);
  const reload = useCallback(async (force = false, scheduled = false) => {
    if (!path) return;
    if (inFlight.current?.path === path && inFlight.current.id === sequence.current) return;
    const id = ++sequence.current;
    inFlight.current = { path, id };
    const current = () => id === sequence.current;
    setError(null);
    setRefreshing(true);
    try {
      const separator = path.includes("?") ? "&" : "?";
      if (!scheduled) {
        const stored = await apiGet<T>(`${path}${separator}quoteMode=cached`);
        if (!current()) return;
        setData(stored);
        setLoading(false);
        const { delay, rollover } = refreshTiming(stored);
        rolloverAt.current = rollover === null ? null : Date.now() + rollover;
        if (!force && (delay === null || delay > 0 || (autoRefresh && document.visibilityState !== "visible"))) {
          setNextRefreshAt(delay === null ? null : Date.now() + Math.max(0, delay));
          return;
        }
      }
      const fresh = await apiGet<T>(`${path}${separator}quoteMode=${force ? "refresh" : "auto"}`);
      if (!current()) return;
      setData(fresh);
      const { delay, warning, rollover } = refreshTiming(fresh);
      rolloverAt.current = rollover === null ? null : Date.now() + rollover;
      if (warning) setError("quoteRefresh");
      // A busy lease can leave a due hint unchanged even without a provider warning.
      const retry = warning || (delay !== null && delay <= 0);
      setNextRefreshAt(delay === null ? null : Date.now() + (retry ? Math.max(RETRY_MS, delay) : delay));
    } catch (failure) {
      if (current()) {
        setError(describeUiError(failure, "investmentRead"));
        // Do not re-arm an already failed rollover for immediate execution.
        if (rolloverAt.current !== null && rolloverAt.current <= Date.now()) rolloverAt.current = null;
        setNextRefreshAt(Date.now() + RETRY_MS);
      }
    } finally {
      if (current()) { setLoading(false); setRefreshing(false); }
      if (inFlight.current?.id === id) inFlight.current = null;
    }
  }, [path, autoRefresh]);
  useEffect(() => {
    setData(null); setLoading(true); setNextRefreshAt(null);
    rolloverAt.current = null;
    observeAsync(reload());
    const requests = sequence;
    return () => { requests.current++; };
  }, [reload]);
  useEffect(() => {
    if (!autoRefresh || !path || refreshing) return;
    const rollover = rolloverAt.current;
    if (nextRefreshAt === null && rollover === null) return;
    const deadline = Math.min(nextRefreshAt ?? Infinity, rollover ?? Infinity);
    let timer: number | undefined;
    function schedule() {
      window.clearTimeout(timer);
      if (document.visibilityState !== "visible") return;
      const remaining = deadline - Date.now();
      if (remaining > 0) {
        timer = window.setTimeout(schedule, Math.min(remaining, 2_147_483_647));
      } else {
        // At day change recalculate cached values even during a market closure.
        observeAsync(reload(false, rollover === null || Date.now() < rollover));
      }
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [autoRefresh, path, refreshing, nextRefreshAt, reload]);
  return { data, loading, refreshing, error, reload, nextRefreshAt };
}
