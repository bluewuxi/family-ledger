import Decimal from "decimal.js";
import { CURRENCY_CODES, type CurrencyCode, type CurrencyDistribution, type SnapshotDisplayCurrency } from "@family-ledger/shared";

export interface CurrencyValue {
  currency: CurrencyCode;
  cash: boolean;
  usd: Decimal | null;
}

/** Aggregate the unrounded contributions used by the headline, before pooling cash. */
export function distribute(values: CurrencyValue[], currency: SnapshotDisplayCurrency, display: Decimal | null): CurrencyDistribution {
  const total = Decimal.sum(0, ...values.map(v => v.usd ?? 0));
  const missing = !display || values.some(v => v.usd === null);
  const reason = missing ? "missing_valuation" : values.some(v => v.usd?.lt(0)) ? "negative_value"
    : total.lte(0) ? "non_positive_total" : null;
  const money = (amount: Decimal | null) => amount && display ? amount.times(display).toFixed(2) : null;
  const rows = CURRENCY_CODES.flatMap(code => {
    const positions = values.filter(v => v.currency === code);
    if (!positions.length) return [];
    const subtotal = (cash: boolean) => {
      const items = positions.filter(v => v.cash === cash);
      return items.some(v => !v.usd) ? null : Decimal.sum(0, ...items.map(v => v.usd!));
    };
    const securities = subtotal(false);
    const cash = subtotal(true);
    const net = cash && securities ? cash.plus(securities) : null;
    return [{ currency: code, securities: money(securities), cash: money(cash), marketValue: money(net),
      percentageOfTotal: reason || !net ? null : net.div(total).times(100).toFixed(2) }];
  });
  return { currency, total: missing ? null : money(total), rows, reason };
}
