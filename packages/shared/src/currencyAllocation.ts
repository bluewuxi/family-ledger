import type { CurrencyCode, SnapshotDisplayCurrency } from "./index";

export interface CurrencyAllocationRow {
  currency: CurrencyCode;
  securities: string | null;
  cash: string | null;
  marketValue: string | null;
  percentageOfTotal: string | null;
}
export interface CurrencyDistribution {
  currency: SnapshotDisplayCurrency;
  total: string | null;
  rows: CurrencyAllocationRow[];
  reason: "missing_valuation" | "negative_value" | "non_positive_total" | null;
}
export interface CurrencyEffect {
  change: string;
  fx: string;
  nativeChange: string;
  rounding: string;
}
export interface CurrencyPoint {
  date: string;
  status: "available" | "missing" | "unreconciled";
  rows: CurrencyAllocationRow[];
  rateDates: Partial<Record<CurrencyCode, string>>;
}
export interface CurrencyTrend {
  currency: SnapshotDisplayCurrency;
  from: string;
  to: string;
  firstAvailable: string | null;
  lastAvailable: string | null;
  points: CurrencyPoint[];
  currencies: CurrencyCode[];
  effects: Partial<Record<CurrencyCode | "all", CurrencyEffect>>;
}
