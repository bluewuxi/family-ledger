import { CURRENCY_CODES, type TransactionBalancesResponse } from "@family-ledger/shared";

export class TransactionBalanceError extends Error {
  constructor(public readonly reason: "invalidResponse" | "invalidAccountBalance") {
    super(reason === "invalidResponse" ? "余额响应数据异常，请刷新或联系管理员。" : "账户余额数据异常，请刷新或联系管理员。");
  }
}

export function validateTransactionBalances(data: TransactionBalancesResponse): void {
  if (!data || !Array.isArray(data.cashBalances) || !Array.isArray(data.holdings)) throw new TransactionBalanceError("invalidResponse");
  const instruments=new Set<string>();
  const accounts = new Set<string>();
  for (const balance of data.cashBalances) {
    if (!balance || !balance.currency || !CURRENCY_CODES.includes(balance.currency) || instruments.has(balance.accountId+":"+balance.instrumentId) || typeof balance.accountId !== "string" || !balance.accountId || typeof balance.instrumentId !== "string" || !balance.instrumentId ||
      typeof balance.quantity !== "string" || !/^-?\d+(?:\.\d+)?$/.test(balance.quantity) || !Array.isArray(balance.warnings) || accounts.has(balance.accountId + ":" + (balance.currency ?? ""))) {
      throw new TransactionBalanceError("invalidAccountBalance");
    }
    instruments.add(balance.accountId+":"+balance.instrumentId);
    accounts.add(balance.accountId + ":" + (balance.currency ?? ""));
  }
}
