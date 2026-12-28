import { eligibleCash, type CashMovementInput, type Instrument, type InvestmentAccount } from "@family-ledger/shared";

export function includeHistoricalCash(eligible: Instrument[], instruments: Instrument[], historicalId?: string) {
  if (!historicalId || eligible.some(item => item.id === historicalId)) return eligible;
  // Keep the original order, including the selected cash row even if it is now inactive.
  const allowed = new Set(eligible);
  return instruments.filter(item => allowed.has(item) || (item.id === historicalId && item.assetType === "cash"));
}

type Endpoint = Pick<InvestmentAccount, "id" | "accountType" | "baseCurrency">;
type OriginalCurrencies = Pick<CashMovementInput, "sourceAccountId" | "destinationAccountId" | "sourceCurrency" | "destinationCurrency">;

export function movementCurrencies(
  from: Endpoint | undefined, to: Endpoint | undefined, instruments: Instrument[], initial?: OriginalCurrencies
) {
  if (!from || !to) return [];
  function currencies(account: Endpoint) {
    const result = new Set(eligibleCash(account, instruments).map(item => item.currency));
    if (initial?.sourceAccountId === account.id) result.add(initial.sourceCurrency);
    if (initial?.destinationAccountId === account.id) result.add(initial.destinationCurrency);
    return result;
  }
  const source = currencies(from);
  if (from === to) return [...source];
  const destination = currencies(to);
  return [...source].filter(currency => destination.has(currency));
}
