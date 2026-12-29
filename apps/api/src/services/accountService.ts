import { fixedPurpose } from "@family-ledger/shared";
import { listTransactions } from "../repositories/transactionRepository";
import { listLatestAccountTotals } from "../repositories/portfolioSnapshotRepository";
import { resolveReportingCurrency } from "./reportingCurrencyService";
import { logCaughtError, logError } from "../utils/errorLogging";
import {
  ACCOUNT_TYPES,
  ACCOUNT_PURPOSES,
  CURRENCY_CODES,
  MARKET_REGIONS,
  type AccountType,
  type AccountPurpose,
  type AuthenticatedUser,
  type CreateInvestmentAccountInput,
  type CurrencyCode,
  type InvestmentAccount,
  type MarketRegion,
  type UpdateInvestmentAccountInput
} from "@family-ledger/shared";
import {
  AccountInUseError,
  AccountNotFoundError,
  hasAccountTransactions,
  createAccount,
  deleteAccount,
  findAccountById,
  listAccounts,
  listAccountsWithHistory,
  updateAccount
} from "../repositories/accountRepository";
import { createTradingPasswordPlaceholder, deleteTradingPasswordParameter } from "./accountTradingPasswordService";
import { ApiRequestError, investmentFieldDetails } from "../utils/apiError";

export async function getAccounts(): Promise<InvestmentAccount[]> {
  return (await listAccountsWithHistory()).filter(account => account.purpose !== "education");
}

export async function createInvestmentAccount(
  body: unknown,
  user: AuthenticatedUser
): Promise<InvestmentAccount> {
  const input = parseCreateAccountInput(body);
  rejectEducationAccount(input.purpose);
  const account = await createAccount(input, user.id);

  try {
    await createTradingPasswordPlaceholder(account.id);
  } catch (error) {
    logCaughtError("accountService.createInvestmentAccount", error);
    try {
      await deleteAccount(account.id);
    } catch (cleanupError) {
      logError("accountService.createInvestmentAccount.cleanup", cleanupError, "ERROR");
    }

    throw error;
  }

  return account;
}

export async function updateInvestmentAccount(
  id: string,
  body: unknown,
  user: AuthenticatedUser
): Promise<InvestmentAccount> {
  assertUuid(id);
  const input = parseUpdateAccountInput(body);
  const current = await findAccountById(id);
  if (!current) throw new ApiRequestError("NOT_FOUND", "Account was not found.", 404);
  rejectEducationAccount(current.purpose);
  const merged = {...current, ...input};
  validatePurpose(merged);
  if (merged.baseCurrency !== current.baseCurrency && await hasAccountTransactions(id)) {
    throw new ApiRequestError("VALIDATION_ERROR", "Base currency cannot change while the account has transactions.", 400,
      { reason: "ACCOUNT_BASE_CURRENCY_LOCKED" });
  }
  if (merged.accountType !== current.accountType) {
    const history = await listTransactions({accountId:id});
    if (history.some(t => merged.accountType === "bank" ? t.instrumentAssetType !== "cash"
      : (t.instrumentAssetType === "cash" && t.currency !== merged.baseCurrency) ||
        (t.settlementCurrency && t.settlementCurrency !== merged.baseCurrency))) {
      throw new ApiRequestError("VALIDATION_ERROR", "账户变更与历史交易冲突。", 400);
    }
  }
  rejectEducationAccount(input.purpose);

  try {
    return await updateAccount(id, input, user.id);
  } catch (error) {
    logCaughtError("accountService.updateInvestmentAccount", error);
    if (error instanceof AccountNotFoundError) {
      throw new ApiRequestError("NOT_FOUND", "Account was not found.", 404);
    }

    throw error;
  }
}

export async function deleteInvestmentAccount(id: string): Promise<void> {
  assertUuid(id);

  try {
    const account = await findAccountById(id);
    rejectEducationAccount(account?.purpose);

    if (!account) {
      await deleteTradingPasswordParameter(id);
      throw new AccountNotFoundError();
    }

    if (await hasAccountTransactions(id)) {
      throw new AccountInUseError();
    }

    await deleteAccount(id);
    await deleteTradingPasswordParameter(id);
  } catch (error) {
    logCaughtError("accountService.deleteInvestmentAccount", error);
    if (error instanceof AccountNotFoundError) {
      throw new ApiRequestError("NOT_FOUND", "Account was not found.", 404);
    }

    if (error instanceof AccountInUseError) {
      throw new ApiRequestError("VALIDATION_ERROR", "Account cannot be deleted because it is used by transactions.", 400, { reason: "ACCOUNT_IN_USE" });
    }

    throw error;
  }
}

function rejectEducationAccount(purpose: AccountPurpose | undefined): void {
  if (purpose === "education") throw new ApiRequestError("VALIDATION_ERROR", "教育储备请在家庭收支的教育收支页签管理，旧账户仅供历史核查。", 400, { reason: "LEGACY_EDUCATION_READ_ONLY" });
}

function validatePurpose(account: Pick<InvestmentAccount,"accountType"|"purpose">) {
  const fixed = fixedPurpose(account.accountType);
  if (fixed && account.purpose !== fixed) throw new ApiRequestError("VALIDATION_ERROR", "账户类型与用途不符。", 400);
}

export function parseCreateAccountInput(body: unknown): CreateInvestmentAccountInput {
  const record = asRecord(body);
  const name = requiredString(record.name, "name");

  const accountType = requiredEnum(record.accountType, ACCOUNT_TYPES, "accountType");
  const purpose = record.purpose === undefined ? fixedPurpose(accountType) ?? "investment" : requiredEnum(record.purpose, ACCOUNT_PURPOSES, "purpose");
  validatePurpose({accountType,purpose});
  return {
    name,
    broker: optionalString(record.broker, "broker"),
    accountType, purpose,
    baseCurrency: requiredEnum(record.baseCurrency, CURRENCY_CODES, "baseCurrency"),
    marketRegion: requiredEnum(record.marketRegion, MARKET_REGIONS, "marketRegion"),
    notes: optionalString(record.notes, "notes"),
    tradingInfo: optionalString(record.tradingInfo, "tradingInfo")
  };
}

export function parseUpdateAccountInput(body: unknown): UpdateInvestmentAccountInput {
  const record = asRecord(body);
  const input: UpdateInvestmentAccountInput = {};

  if ("name" in record) {
    input.name = requiredString(record.name, "name");
  }

  if ("broker" in record) {
    input.broker = optionalString(record.broker, "broker");
  }

  if ("accountType" in record) {
    input.accountType = requiredEnum(record.accountType, ACCOUNT_TYPES, "accountType");
  }

  if ("purpose" in record) {
    input.purpose = requiredEnum(record.purpose, ACCOUNT_PURPOSES, "purpose");
  }

  if ("baseCurrency" in record) {
    input.baseCurrency = requiredEnum(record.baseCurrency, CURRENCY_CODES, "baseCurrency");
  }

  if ("marketRegion" in record) {
    input.marketRegion = requiredEnum(record.marketRegion, MARKET_REGIONS, "marketRegion");
  }

  if ("notes" in record) {
    input.notes = optionalString(record.notes, "notes");
  }

  if ("tradingInfo" in record) {
    input.tradingInfo = optionalString(record.tradingInfo, "tradingInfo");
  }

  if (Object.keys(input).length === 0) {
    throw new ApiRequestError("VALIDATION_ERROR", "At least one account field is required.", 400, { reason: "FIELD_INVALID", field: "request" });
  }

  return input;
}

function asRecord(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiRequestError("VALIDATION_ERROR", "Request body must be a JSON object.", 400, { reason: "FIELD_INVALID", field: "request" });
  }

  return body as Record<string, unknown>;
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string") {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} is required.`, 400, investmentFieldDetails("FIELD_REQUIRED", field));
  }

  const trimmed = value.trim();

  if (!trimmed) {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} cannot be empty.`, 400, investmentFieldDetails("FIELD_REQUIRED", field));
  }

  return trimmed;
}

function optionalString(value: unknown, field: string): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} must be a string.`, 400, investmentFieldDetails("FIELD_INVALID", field));
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function requiredEnum<T extends AccountType | AccountPurpose | CurrencyCode | MarketRegion>(
  value: unknown,
  allowedValues: readonly T[],
  field: string
): T {
  if (typeof value !== "string" || !allowedValues.includes(value as T)) {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} is invalid.`, 400, investmentFieldDetails("FIELD_INVALID", field));
  }

  return value as T;
}

function assertUuid(id: string): void {
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (!uuidPattern.test(id)) {
    throw new ApiRequestError("VALIDATION_ERROR", "Account id is invalid.", 400, { reason: "FIELD_INVALID", field: "request" });
  }
}

export async function getAccountTotals(input: { currency?: string; user?: AuthenticatedUser }) {
  const [accounts, currency] = await Promise.all([listAccounts(), resolveReportingCurrency(input)]);
  return listLatestAccountTotals(accounts.filter(account => account.purpose !== "education"), currency);
}
