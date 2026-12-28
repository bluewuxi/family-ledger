import { eligibleCash } from "@family-ledger/shared";
import { logCaughtError } from "../utils/errorLogging";
import { transactionCreateIntent } from "./transactionIdempotency";
import { findTransactionCreateReplay } from "../repositories/transactionRepository";
import Decimal from "decimal.js";
import { randomUUID } from "node:crypto";
import {
  ADJUSTMENT_DIRECTIONS,
  CURRENCY_CODES,
  TRANSACTION_TYPES,
  calculateHoldings,
  getAppBusinessDate,
  type AdjustmentDirection,
  type AuthenticatedUser,
  type CreateInstrumentPriceInput,
  type CreateInvestmentTransactionInput,
  type CurrencyCode,
  type Instrument,
  type InvestmentTransaction,
  type PaginatedResult,
  type TransactionType,
  type TransactionSortBy,
  type TransactionSortDirection,
  type UpdateInvestmentTransactionInput
} from "@family-ledger/shared";
import { findAccountById, listAccounts } from "../repositories/accountRepository";
import { findInstrumentById, listInstruments } from "../repositories/instrumentRepository";
import { findValuationRateToUsdOnDate } from "../repositories/fxRateRepository";
import {
  TransactionNotFoundError,
  TransactionConstraintError,
  TransactionReferenceError,
  getTransactionWriteRevision,
  findTransactionById,
  listTransactions,
  listGeneratedCashLegs,
  listTransactionPage
} from "../repositories/transactionRepository";
import {
  deletePriceBySourceTransactionId,
  hasInstrumentPriceOnDate,
  insertInstrumentPriceIfNotExists
} from "../repositories/priceRepository";
import { ApiRequestError, investmentFieldDetails } from "../utils/apiError";
import { writeTransactionAtomically } from "./atomicTransactionWriteService";
import { optionalAccountPurpose } from "./accountPurpose";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const maxLimit = 200;
const defaultLimit = 50;

export async function getTransactionBalances(): Promise<import("@family-ledger/shared").TransactionBalancesResponse> {
  const [accounts, instruments, transactions] = await Promise.all([
    listAccounts(), listInstruments(), listTransactions({ excludeEducation: true, to: getAppBusinessDate() })
  ]);
  const editableAccounts = accounts.filter(account => account.purpose !== "education");
  const accountCashInstruments = editableAccounts.flatMap(account => {
    const eligible = eligibleCash(account,instruments);
    const cash = eligible.filter(i => i.currency === account.baseCurrency);
    if (cash.length !== 1) {
      const error = new Error("Transaction balance cash instrument is missing or ambiguous.");
      logCaughtError("transactionService.getTransactionBalances", error);
      throw new ApiRequestError("INTERNAL_ERROR", "账户现金标的数据异常，无法读取余额，请联系管理员。", 500);
    }
    return eligible.map(instrument => ({account,instrument}));
  });
  const holdings = calculateHoldings(transactions, editableAccounts, instruments);
  const cashBalances = accountCashInstruments.map(({ account, instrument }) => {
    const holding = holdings.find(item => item.accountId === account.id && item.instrumentId === instrument.id);
    return { accountId: account.id, instrumentId: instrument.id, currency:instrument.currency, quantity: holding?.quantity ?? "0", warnings: holding?.warnings ?? [] };
  });
  return { holdings, cashBalances };
}

export function assertSingleOpeningBalance(input: CreateInvestmentTransactionInput, transactions: InvestmentTransaction[], existingId?: string, bank = false): void {
  if (input.transactionType === "opening_balance" && transactions.some(transaction =>
    transaction.accountId === input.accountId && transaction.transactionType === "opening_balance" && transaction.id !== existingId && (!bank || transaction.currency === input.currency))) {
    throw new ApiRequestError("VALIDATION_ERROR", "此账户已有期初余额，请编辑原记录；日常资金转入请选择入金。", 400, { reason: "OPENING_BALANCE_EXISTS" });
  }
}

async function checkOpeningBalance(input: CreateInvestmentTransactionInput, existingId?: string): Promise<void> {
  if (input.transactionType === "opening_balance") assertSingleOpeningBalance(input, await listTransactions({ accountId: input.accountId, transactionType: "opening_balance" }), existingId, (await findAccountById(input.accountId))?.accountType === "bank");
}

export async function getTransactions(
  query: Record<string, string | undefined> = {}
): Promise<PaginatedResult<InvestmentTransaction> & { linkedCashLegs?: InvestmentTransaction[] }> {
  if (!hasTransactionListQuery(query)) {
    const {items} = await listTransactionPage({excludeEducation:true,limit:Number.MAX_SAFE_INTEGER,offset:0});
    return {
      items,
      pagination: {
        limit: Math.max(1, items.length),
        total: items.length,
        offset: 0,
        hasMore: false
      }
    };
  }

  const from = optionalQueryDate("from", query.from);
  const to = optionalQueryDate("to", query.to);
  validateDateRange(from, to);

  const pagination = parsePagination(query);
  const transactionType = optionalTransactionType(query.transactionType);
  const transactionTypes = optionalTransactionTypes(query.transactionTypes);
  validateTransactionTypeFilters(transactionType, transactionTypes);

  const sortBy = query.sortBy ?? "tradeDate";
  const sortDirection = query.sortDirection ?? "desc";
  if (!["tradeDate", "settlementDate", "instrument", "transactionType"].includes(sortBy)
    || !["asc", "desc"].includes(sortDirection)) {
    throw new ApiRequestError("VALIDATION_ERROR", "Invalid transaction sorting.", 400, { reason: "FIELD_INVALID", field: "request" });
  }
  const includeLinkedCashLegs = optionalBoolean("includeLinkedCashLegs", query.includeLinkedCashLegs);
  const rows = await listTransactionPage({
    kind: query.kind ? requiredEnumMovementKind(query.kind) : undefined,
    currency: query.currency ? requiredEnum(query.currency,CURRENCY_CODES,"currency") : undefined,
    excludeEducation: query.purpose !== "education",
    sortBy: sortBy as TransactionSortBy,
    sortDirection: sortDirection as TransactionSortDirection,
    purpose: optionalAccountPurpose(query.purpose),
    from,
    to,
    accountId: optionalUuid("accountId", query.accountId),
    instrumentId: optionalUuid("instrumentId", query.instrumentId),
    transactionType,
    transactionTypes,
    excludeGeneratedCashLegs: optionalBoolean("excludeGeneratedCashLegs", query.excludeGeneratedCashLegs),
    excludeCashInstruments: optionalBoolean("excludeCashInstruments", query.excludeCashInstruments),
    limit: pagination.limit,
    offset: pagination.offset
  });

  return {
    items: rows.items,
    ...(includeLinkedCashLegs ? { linkedCashLegs: await listGeneratedCashLegs(rows.items.map((row) => row.id)) } : {}),
    pagination: {
      limit: pagination.limit,
      offset: pagination.offset,
      total: rows.total,
      hasMore: pagination.offset + pagination.limit < rows.total
    }
  };
}

export async function createInvestmentTransaction(
  body: unknown,
  user: AuthenticatedUser,
  idempotencyKey?: string
): Promise<InvestmentTransaction> {
  rejectGeneratedFields(asRecord(body));
  const idempotency = transactionCreateIntent(idempotencyKey, asRecord(body));
  const replay = await findTransactionCreateReplay(user.id, idempotency);
  if (replay) return replay;
  try {
  const revision = await getTransactionWriteRevision();
  const record = asRecord(body);
  const input = parseCreateTransactionInput(record);
  const validated = await validateTransaction(input, "grossAmount" in record);

    await checkOpeningBalance(validated);
    const settlementInput = await withAutomaticSettlement(validated);

    const transaction = await writeTransactionAtomically({ operation: "create", id: randomUUID(), userId: user.id,
      revision, transaction: settlementInput, updateDerivedData: true, idempotency });
    if (!transaction) throw new Error("Atomic transaction result was missing.");
    return transaction;
  } catch (error) {
    // Another identical request may have committed while this request prepared.
    const committed = await findTransactionCreateReplay(user.id, idempotency);
    if (committed) return committed;
    logCaughtError("transactionService.createInvestmentTransaction", error);
    if (error instanceof TransactionReferenceError) {
      throw new ApiRequestError("VALIDATION_ERROR", "账户或投资标的不存在，本次操作未保存，请刷新后重试。", 400, { reason: "REFERENCE_UNAVAILABLE" });
    }

    if (error instanceof TransactionConstraintError) {
      throw new ApiRequestError("VALIDATION_ERROR", toTransactionConstraintMessage(error), 400, { reason: "FIELD_INVALID", field: "request" });
    }

    throw error;
  }
}

interface TransactionPriceDependencies {
  deleteOwnedPrice(sourceTransactionId: string): Promise<void>;
  findInstrument(instrumentId: string): Promise<Instrument | null>;
  hasPriceOnDate(input: {
    instrumentId: string;
    priceDate: string;
    currency: CurrencyCode;
  }): Promise<boolean>;
  insertPrice(input: CreateInstrumentPriceInput): Promise<void>;
}

const transactionPriceDependencies: TransactionPriceDependencies = {
  deleteOwnedPrice: deletePriceBySourceTransactionId,
  findInstrument: findInstrumentById,
  hasPriceOnDate: hasInstrumentPriceOnDate,
  insertPrice: async (input) => {
    await insertInstrumentPriceIfNotExists(input);
  }
};

export async function reconcileTransactionPrice(
  transaction: InvestmentTransaction,
  appBusinessDate = getAppBusinessDate(),
  dependencies: TransactionPriceDependencies = transactionPriceDependencies
): Promise<void> {
  await dependencies.deleteOwnedPrice(transaction.id);
  const instrument = await dependencies.findInstrument(transaction.instrumentId);

  if (!instrument) {
    throw new ApiRequestError("VALIDATION_ERROR", "Transaction instrument was not found.", 400, { reason: "REFERENCE_UNAVAILABLE" });
  }

  const priceInput = buildTransactionPriceRecordInput(transaction, instrument, appBusinessDate);

  if (!priceInput) {
    return;
  }

  const existingPrice = await dependencies.hasPriceOnDate({
    instrumentId: priceInput.instrumentId,
    priceDate: priceInput.priceDate,
    currency: priceInput.currency
  });

  if (!existingPrice) {
    await dependencies.insertPrice(priceInput);
  }
}

export function buildTransactionPriceRecordInput(
  transaction: InvestmentTransaction,
  instrument: Instrument,
  appBusinessDate = getAppBusinessDate()
): CreateInstrumentPriceInput | null {
  if (
    (transaction.transactionType !== "buy" && transaction.transactionType !== "sell") ||
    instrument.assetType === "cash" ||
    transaction.price === null ||
    transaction.tradeDate >= appBusinessDate ||
    transaction.currency !== instrument.currency
  ) {
    return null;
  }

  return {
    instrumentId: transaction.instrumentId,
    priceDate: transaction.tradeDate,
    closePrice: transaction.price,
    currency: transaction.currency,
    provider: "manual",
    sourceSymbol: instrument.symbol ?? instrument.priceSourceSymbol,
    isAdjusted: false,
    fetchedAt: transaction.createdAt,
    sourceTransactionId: transaction.id
  };
}

export async function updateInvestmentTransaction(
  id: string,
  body: unknown,
  user: AuthenticatedUser
): Promise<InvestmentTransaction> {
  const revision = await getTransactionWriteRevision();
  assertUuid(id, "Transaction");
  const record = asRecord(body);
  rejectGeneratedFields(record);
  const patch = parseUpdateTransactionInput(record);
  const existing = await findTransactionById(id);

  if (!existing) {
    throw new ApiRequestError("NOT_FOUND", "Transaction was not found.", 404);
  }
  rejectGeneratedCashLegMutation(existing);
  await rejectLegacyEducationTransaction(existing.accountId);
  rejectTransactionTypeChange(patch, existing);

  const candidate: CreateInvestmentTransactionInput = {
    accountId: patch.accountId ?? existing.accountId,
    instrumentId: patch.instrumentId ?? existing.instrumentId,
    transactionType: existing.transactionType,
    tradeDate: patch.tradeDate ?? existing.tradeDate,
    settlementDate: patch.settlementDate !== undefined ? patch.settlementDate : existing.settlementDate,
    quantity: patch.quantity !== undefined ? patch.quantity : existing.quantity,
    price: patch.price !== undefined ? patch.price : existing.price,
    grossAmount: patch.grossAmount !== undefined ? patch.grossAmount : existing.grossAmount,
    fee: patch.fee ?? existing.fee,
    tax: patch.tax ?? existing.tax,
    currency: patch.currency ?? existing.currency,
    settlementCurrency: existing.settlementCurrency,
    settlementAmount: existing.settlementAmount,
    adjustmentDirection:
      patch.adjustmentDirection !== undefined ? patch.adjustmentDirection : existing.adjustmentDirection,
    notes: patch.notes !== undefined ? patch.notes : existing.notes
  };

  const validated = !isValuationImpactingPatch(patch) ? candidate : await validateTransaction(candidate, "grossAmount" in record, existing.instrumentId);
  const shouldUpdateDerivedData = isValuationImpactingPatch(patch);
  const updateInput = shouldUpdateDerivedData && hasSettlementInputChanges(existing, validated)
    ? await withAutomaticSettlement(validated) : validated;

  try {
    await checkOpeningBalance(updateInput, id);

    const transaction = await writeTransactionAtomically({ operation: "update", id, userId: user.id,
      revision, transaction: updateInput, existing, updateDerivedData: shouldUpdateDerivedData });
    if (!transaction) throw new Error("Atomic transaction result was missing.");
    return transaction;
  } catch (error) {
    logCaughtError("transactionService.updateInvestmentTransaction", error);
    if (error instanceof TransactionNotFoundError) {
      throw new ApiRequestError("NOT_FOUND", "Transaction was not found.", 404);
    }

    if (error instanceof TransactionReferenceError) {
      throw new ApiRequestError("VALIDATION_ERROR", "账户或投资标的不存在，本次操作未保存，请刷新后重试。", 400, { reason: "REFERENCE_UNAVAILABLE" });
    }

    if (error instanceof TransactionConstraintError) {
      throw new ApiRequestError("VALIDATION_ERROR", toTransactionConstraintMessage(error), 400, { reason: "FIELD_INVALID", field: "request" });
    }

    throw error;
  }
}

export async function deleteInvestmentTransaction(id: string, user: AuthenticatedUser): Promise<void> {
  const revision = await getTransactionWriteRevision();
  assertUuid(id, "Transaction");
  const existing = await findTransactionById(id);

  if (!existing) {
    throw new ApiRequestError("NOT_FOUND", "Transaction was not found.", 404);
  }

  rejectGeneratedCashLegMutation(existing);
  await rejectLegacyEducationTransaction(existing.accountId);

  try {
    await writeTransactionAtomically({ operation: "delete", id, userId: user.id, revision,
      transaction: null, existing, updateDerivedData: true });
  } catch (error) {
    logCaughtError("transactionService.deleteInvestmentTransaction", error);
    if (error instanceof TransactionNotFoundError) {
      throw new ApiRequestError("NOT_FOUND", "Transaction was not found.", 404);
    }

    throw error;
  }
}

async function rejectLegacyEducationTransaction(accountId: string): Promise<void> {
  if ((await findAccountById(accountId))?.purpose === "education") {
    throw new ApiRequestError("VALIDATION_ERROR", "教育储备请在家庭收支的教育收支页签管理，旧流水仅供历史核查。", 400, { reason: "LEGACY_EDUCATION_READ_ONLY" });
  }
}

async function withAutomaticSettlement(
  input: CreateInvestmentTransactionInput
): Promise<CreateInvestmentTransactionInput> {
  if (!usesAutomaticSettlement(input.transactionType)) {
    return {
      ...input,
      settlementCurrency: null,
      settlementAmount: null
    };
  }

  const account = await findAccountById(input.accountId);

  if (!account) {
    throw new ApiRequestError("VALIDATION_ERROR", "Transaction account was not found.", 400, { reason: "REFERENCE_UNAVAILABLE" });
  }

  if (account.purpose === "education") throw new ApiRequestError("VALIDATION_ERROR", "教育储备请在家庭收支的教育收支页签管理。", 400, { reason: "LEGACY_EDUCATION_READ_ONLY" });

  const settlementCurrency = account.baseCurrency;
  const tradeAmount = calculateSettlementCashAmount(input);

  if (!tradeAmount.isZero()) {
    await findCashInstrument(settlementCurrency);
  }

  const settlementAmount = await convertSettlementAmount({
    amount: tradeAmount,
    fromCurrency: input.currency,
    toCurrency: settlementCurrency,
    tradeDate: input.tradeDate
  });

  return {
    ...input,
    settlementCurrency,
    settlementAmount
  };
}

export function buildGeneratedCashLegInput(
  parent: InvestmentTransaction,
  cashInstrument: Instrument
): CreateInvestmentTransactionInput | null {
  if (!usesAutomaticSettlement(parent.transactionType)) {
    return null;
  }

  if (!parent.settlementCurrency || !parent.settlementAmount) {
    return null;
  }

  const settlementAmount = new Decimal(parent.settlementAmount ?? "0");

  if (parent.transactionType === "dividend" && settlementAmount.isZero()) {
    return null;
  }

  return {
    accountId: parent.accountId,
    instrumentId: cashInstrument.id,
    transactionType: parent.transactionType === "buy" ? "withdrawal" : "deposit",
    tradeDate: parent.tradeDate,
    settlementDate: parent.settlementDate,
    quantity: null,
    price: null,
    grossAmount: parent.settlementAmount,
    fee: "0",
    tax: "0",
    currency: parent.settlementCurrency,
    adjustmentDirection: null,
    transactionSource: "generated_cash_leg",
    linkedTransactionId: parent.id,
    settlementCurrency: null,
    settlementAmount: null,
    notes: generatedCashLegNotes(parent.transactionType)
  };
}

async function findCashInstrument(currency: CurrencyCode): Promise<Instrument> {
  const instruments = await listInstruments();
  const matches = instruments.filter(i=>i.assetType==="cash" && i.currency===currency);
  const cashInstrument = matches.length===1 ? matches[0] : null;

  if (!cashInstrument) {
    throw new ApiRequestError("VALIDATION_ERROR", `No ${currency} cash instrument is configured.`, 400, { reason: "MISSING_CASH_INSTRUMENT", currency });
  }

  if (cashInstrument.active === false) throw new ApiRequestError("VALIDATION_ERROR", "结算现金标的已停用。", 400, { reason: "INACTIVE_CASH_INSTRUMENT", currency });
  return cashInstrument;
}

export function calculateSettlementCashAmount(input: CreateInvestmentTransactionInput): Decimal {
  const grossAmount = requiredAmount(input.grossAmount, "grossAmount");
  const fee = new Decimal(input.fee ?? "0");
  const tax = new Decimal(input.tax ?? "0");
  const amount = settlementCashAmount(input.transactionType, grossAmount, fee, tax);

  if (input.transactionType === "dividend" && amount.isNegative()) {
    throw new ApiRequestError("VALIDATION_ERROR", "Dividend tax cannot exceed grossAmount.", 400, { reason: "DIVIDEND_TAX_EXCEEDS_GROSS" });
  }

  if (input.transactionType !== "dividend" && !amount.gt(0)) {
    throw new ApiRequestError("VALIDATION_ERROR", "Settlement amount must be greater than zero.", 400, { reason: "SETTLEMENT_AMOUNT_INVALID" });
  }

  return amount;
}

function settlementCashAmount(
  transactionType: TransactionType,
  grossAmount: Decimal,
  fee: Decimal,
  tax: Decimal
): Decimal {
  if (transactionType === "sell") {
    return grossAmount.minus(fee).minus(tax);
  }

  if (transactionType === "dividend") {
    return grossAmount.minus(tax);
  }

  return grossAmount.plus(fee).plus(tax);
}

function usesAutomaticSettlement(transactionType: TransactionType): boolean {
  return transactionType === "buy" || transactionType === "sell" || transactionType === "dividend";
}

function generatedCashLegNotes(transactionType: TransactionType): string {
  if (transactionType === "buy") {
    return "\u81ea\u52a8\u73b0\u91d1\u6d41\u6c34\uff1a\u4e70\u5165\u7ed3\u7b97";
  }

  if (transactionType === "sell") {
    return "\u81ea\u52a8\u73b0\u91d1\u6d41\u6c34\uff1a\u5356\u51fa\u7ed3\u7b97";
  }

  return "\u81ea\u52a8\u73b0\u91d1\u6d41\u6c34\uff1a\u80a1\u606f\u5165\u8d26";
}

function requiredAmount(value: string | null | undefined, field: string): Decimal {
  if (!value) {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} is required.`, 400, investmentFieldDetails("FIELD_REQUIRED", field));
  }

  return new Decimal(value);
}

async function convertSettlementAmount(input: {
  amount: Decimal;
  fromCurrency: CurrencyCode;
  toCurrency: CurrencyCode;
  tradeDate: string;
}): Promise<string> {
  if (input.amount.isZero()) {
    return "0.000000";
  }

  if (input.fromCurrency === input.toCurrency) {
    return input.amount.toDecimalPlaces(6, Decimal.ROUND_HALF_UP).toFixed(6);
  }

  const [fromRate, toRate] = await Promise.all([
    findValuationRateToUsdOnDate(input.fromCurrency, input.tradeDate),
    findValuationRateToUsdOnDate(input.toCurrency, input.tradeDate)
  ]);

  if (!fromRate || !toRate) {
    throw new ApiRequestError(
      "VALIDATION_ERROR",
      `Missing valuation FX rate for ${input.fromCurrency}/${input.toCurrency} on or before ${input.tradeDate}.`,
      400, { reason: "MISSING_SETTLEMENT_FX", date: input.tradeDate, fromCurrency: input.fromCurrency, toCurrency: input.toCurrency }
    );
  }

  return input.amount
    .times(fromRate.rate)
    .dividedBy(toRate.rate)
    .toDecimalPlaces(6, Decimal.ROUND_HALF_UP)
    .toFixed(6);
}

function rejectGeneratedCashLegMutation(transaction: InvestmentTransaction): void {
  if (transaction.transactionSource !== "manual") {
    throw new ApiRequestError("VALIDATION_ERROR", "Generated cash transactions must be changed through the parent trade.", 400, { reason: "GENERATED_CASH_READ_ONLY" });
  }
}

function rejectTransactionTypeChange(
  patch: UpdateInvestmentTransactionInput,
  existing: InvestmentTransaction
): void {
  if (patch.transactionType !== undefined && patch.transactionType !== existing.transactionType) {
    throw new ApiRequestError("VALIDATION_ERROR", "Transaction type cannot be changed. Delete and recreate the transaction instead.", 400, { reason: "TRANSACTION_TYPE_IMMUTABLE" });
  }
}

export function hasSettlementInputChanges(existing: InvestmentTransaction, next: CreateInvestmentTransactionInput): boolean {
  const numericFields = new Set(["quantity", "price", "grossAmount", "fee", "tax"]);
  return (["accountId", "instrumentId", "tradeDate", "settlementDate", "quantity", "price", "grossAmount", "fee", "tax", "currency", "adjustmentDirection"] as const)
    .some(field => {
      const before = existing[field] ?? null;
      const after = next[field] ?? null;
      if (before === after) return false;
      return !(numericFields.has(field) && before !== null && after !== null && new Decimal(before).eq(new Decimal(after)));
    });
}

function isValuationImpactingPatch(input: UpdateInvestmentTransactionInput): boolean {
  return [
    "accountId",
    "instrumentId",
    "tradeDate",
    "settlementDate",
    "quantity",
    "price",
    "grossAmount",
    "fee",
    "tax",
    "currency",
    "adjustmentDirection"
  ].some((field) => field in input);
}

function hasTransactionListQuery(query: Record<string, string | undefined>): boolean {
  return [
    "kind","currency",
    "sortBy",
    "sortDirection",
    "includeLinkedCashLegs",
    "purpose",
    "from",
    "to",
    "accountId",
    "instrumentId",
    "transactionType",
    "transactionTypes",
    "excludeGeneratedCashLegs",
    "excludeCashInstruments",
    "limit",
    "offset"
  ].some((key) => Boolean(query[key]));
}

function optionalQueryDate(name: string, value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }

  if (!datePattern.test(value) || !isIsoDate(value)) {
    throw new ApiRequestError("VALIDATION_ERROR", `${name} must use YYYY-MM-DD format.`, 400, { reason: "FIELD_INVALID", field: "request" });
  }

  return value;
}

function validateDateRange(from: string | undefined, to: string | undefined): void {
  if (from && to && from > to) {
    throw new ApiRequestError("VALIDATION_ERROR", "from cannot be after to.", 400, { reason: "FIELD_INVALID", field: "request" });
  }
}

function optionalUuid(name: string, value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }

  assertUuid(value, name);
  return value;
}

function optionalTransactionType(value: string | undefined): TransactionType | undefined {
  if (!value) {
    return undefined;
  }

  if (!TRANSACTION_TYPES.includes(value as TransactionType)) {
    throw new ApiRequestError("VALIDATION_ERROR", "transactionType is invalid.", 400, { reason: "FIELD_INVALID", field: "request" });
  }

  return value as TransactionType;
}

function optionalTransactionTypes(value: string | undefined): TransactionType[] | undefined {
  if (!value) {
    return undefined;
  }

  const transactionTypes = value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (transactionTypes.length === 0) {
    return undefined;
  }

  for (const transactionType of transactionTypes) {
    if (!TRANSACTION_TYPES.includes(transactionType as TransactionType)) {
      throw new ApiRequestError("VALIDATION_ERROR", "transactionTypes contains an invalid transaction type.", 400, { reason: "FIELD_INVALID", field: "request" });
    }
  }

  return [...new Set(transactionTypes)] as TransactionType[];
}

function validateTransactionTypeFilters(
  transactionType: TransactionType | undefined,
  transactionTypes: TransactionType[] | undefined
): void {
  if (transactionType && transactionTypes && !transactionTypes.includes(transactionType)) {
    throw new ApiRequestError(
      "VALIDATION_ERROR",
      "transactionType must be included in transactionTypes when both filters are supplied.",
      400, { reason: "FIELD_INVALID", field: "request" }
    );
  }
}

function optionalBoolean(name: string, value: string | undefined): boolean | undefined {
  if (!value) {
    return undefined;
  }

  if (value !== "true" && value !== "false") {
    throw new ApiRequestError("VALIDATION_ERROR", `${name} must be true or false.`, 400, { reason: "FIELD_INVALID", field: "request" });
  }

  return value === "true";
}

function parsePagination(query: Record<string, string | undefined>): { limit: number; offset: number } {
  return {
    limit: parseLimit(query.limit),
    offset: parseOffset(query.offset)
  };
}

function parseLimit(value: string | undefined): number {
  if (!value) {
    return defaultLimit;
  }

  const limit = Number(value);

  if (!Number.isInteger(limit) || limit < 1 || limit > maxLimit) {
    throw new ApiRequestError("VALIDATION_ERROR", `limit must be an integer between 1 and ${maxLimit}.`, 400, { reason: "FIELD_INVALID", field: "request" });
  }

  return limit;
}

function parseOffset(value: string | undefined): number {
  if (!value) {
    return 0;
  }

  const offset = Number(value);

  if (!Number.isInteger(offset) || offset < 0) {
    throw new ApiRequestError("VALIDATION_ERROR", "offset must be a non-negative integer.", 400, { reason: "FIELD_INVALID", field: "request" });
  }

  return offset;
}

function rejectGeneratedFields(record:Record<string,unknown>) {
  if(["transactionSource","movementId","movementRole","linkedTransactionId","createdByUserId","updatedByUserId"].some(k=>k in record))
    throw new ApiRequestError("VALIDATION_ERROR","Generated fields are read-only.",400);
}

function parseCreateTransactionInput(record: Record<string, unknown>): CreateInvestmentTransactionInput {
  return {
    accountId: requiredUuid(record.accountId, "accountId"),
    instrumentId: requiredUuid(record.instrumentId, "instrumentId"),
    transactionType: requiredEnum(record.transactionType, TRANSACTION_TYPES, "transactionType"),
    tradeDate: requiredDate(record.tradeDate, "tradeDate"),
    settlementDate: optionalDate(record.settlementDate, "settlementDate"),
    quantity: optionalString(record.quantity, "quantity"),
    price: optionalString(record.price, "price"),
    grossAmount: optionalString(record.grossAmount, "grossAmount"),
    fee: optionalString(record.fee, "fee") ?? "0",
    tax: optionalString(record.tax, "tax") ?? "0",
    currency: requiredEnum(record.currency, CURRENCY_CODES, "currency"),
    adjustmentDirection: optionalEnum(record.adjustmentDirection, ADJUSTMENT_DIRECTIONS, "adjustmentDirection"),
    notes: optionalString(record.notes, "notes")
  };
}

function parseUpdateTransactionInput(record: Record<string, unknown>): UpdateInvestmentTransactionInput {
  const input: UpdateInvestmentTransactionInput = {};

  if ("accountId" in record) {
    input.accountId = requiredUuid(record.accountId, "accountId");
  }
  if ("instrumentId" in record) {
    input.instrumentId = requiredUuid(record.instrumentId, "instrumentId");
  }
  if ("transactionType" in record) {
    input.transactionType = requiredEnum(record.transactionType, TRANSACTION_TYPES, "transactionType");
  }
  if ("tradeDate" in record) {
    input.tradeDate = requiredDate(record.tradeDate, "tradeDate");
  }
  if ("settlementDate" in record) {
    input.settlementDate = optionalDate(record.settlementDate, "settlementDate");
  }
  if ("quantity" in record) {
    input.quantity = optionalString(record.quantity, "quantity");
  }
  if ("price" in record) {
    input.price = optionalString(record.price, "price");
  }
  if ("grossAmount" in record) {
    input.grossAmount = optionalString(record.grossAmount, "grossAmount");
  }
  if ("fee" in record) {
    input.fee = optionalString(record.fee, "fee") ?? "0";
  }
  if ("tax" in record) {
    input.tax = optionalString(record.tax, "tax") ?? "0";
  }
  if ("currency" in record) {
    input.currency = requiredEnum(record.currency, CURRENCY_CODES, "currency");
  }
  if ("adjustmentDirection" in record) {
    input.adjustmentDirection = optionalEnum(record.adjustmentDirection, ADJUSTMENT_DIRECTIONS, "adjustmentDirection");
  }
  if ("notes" in record) {
    input.notes = optionalString(record.notes, "notes");
  }

  if (Object.keys(input).length === 0) {
    throw new ApiRequestError("VALIDATION_ERROR", "At least one transaction field is required.", 400, { reason: "FIELD_INVALID", field: "request" });
  }

  return input;
}

async function validateTransaction(
  input: CreateInvestmentTransactionInput,
  clientSuppliedGrossAmount: boolean,
  retainedInstrumentId?: string
): Promise<CreateInvestmentTransactionInput> {
  if (input.settlementDate && input.settlementDate < input.tradeDate) {
    throw new ApiRequestError("VALIDATION_ERROR", "settlementDate cannot be before tradeDate.", 400, { reason: "SETTLEMENT_BEFORE_TRADE" });
  }

  const [account, instrument] = await Promise.all([
    findAccountById(input.accountId),
    findInstrumentById(input.instrumentId)
  ]);

  if (!account) {
    throw new ApiRequestError("VALIDATION_ERROR", "Transaction account was not found.", 400, { reason: "REFERENCE_UNAVAILABLE" });
  }

  if (!instrument) {
    throw new ApiRequestError("VALIDATION_ERROR", "Transaction instrument was not found.", 400, { reason: "REFERENCE_UNAVAILABLE" });
  }

  if (account.purpose === "education") throw new ApiRequestError("VALIDATION_ERROR", "教育储备请在家庭收支的教育收支页签管理。", 400, { reason: "LEGACY_EDUCATION_READ_ONLY" });

  assertInstrumentActivity(instrument, retainedInstrumentId);
  if ((account.accountType === "bank" && instrument.assetType !== "cash") ||
      (instrument.assetType === "cash" && !eligibleCash(account, await listInstruments()).some(i => i.id === instrument.id))) {
    throw new ApiRequestError("VALIDATION_ERROR", "此账户不支持所选标的或币种。", 400);
  }

  if (input.currency !== instrument.currency) {
    throw new ApiRequestError("VALIDATION_ERROR", "Transaction currency must match instrument currency.", 400, { reason: "CURRENCY_MISMATCH", currency: instrument.currency });
  }

  const fee = parseDecimal(input.fee ?? "0", "fee", 6, false);
  const tax = parseDecimal(input.tax ?? "0", "tax", 6, false);

  switch (input.transactionType) {
    case "opening_position": {
      requireNonCashInstrument(instrument, input.transactionType);
      rejectValue(input.price, "price", input.transactionType);
      requireZero(fee, "fee", input.transactionType);
      requireZero(tax, "tax", input.transactionType);
      rejectAdjustmentDirection(input);

      return {
        ...input,
        quantity: requiredDecimal(input.quantity, "quantity", 10, true),
        price: null,
        grossAmount: requiredDecimal(input.grossAmount, "grossAmount", 6, true),
        fee: "0",
        tax: "0",
        adjustmentDirection: null
      };
    }
    case "opening_balance":
      requireCashInstrument(instrument, input.transactionType);
      rejectValue(input.quantity, "quantity", input.transactionType);
      rejectValue(input.price, "price", input.transactionType);
      requireZero(fee, "fee", input.transactionType);
      requireZero(tax, "tax", input.transactionType);
      rejectAdjustmentDirection(input);

      return {
        ...input,
        quantity: null,
        price: null,
        grossAmount: requiredDecimal(input.grossAmount, "grossAmount", 6, true),
        fee: "0",
        tax: "0",
        adjustmentDirection: null
      };
    case "buy":
    case "sell": {
      requireNonCashInstrument(instrument, input.transactionType);

      if (clientSuppliedGrossAmount) {
        throw new ApiRequestError("VALIDATION_ERROR", "grossAmount is derived for buy and sell transactions.", 400, { reason: "FIELD_INVALID", field: "grossAmount" });
      }

      const quantity = requiredDecimal(input.quantity, "quantity", 10, true);
      const price = requiredDecimal(input.price, "price", 10, true);
      const grossAmount = new Decimal(quantity).mul(price).toDecimalPlaces(6, Decimal.ROUND_HALF_UP).toFixed(6);
      parseDecimal(grossAmount, "grossAmount", 6, true);
      rejectAdjustmentDirection(input);

      return {
        ...input,
        quantity,
        price,
        grossAmount,
        fee,
        tax,
        adjustmentDirection: null
      };
    }
    case "dividend": {
      requireNonCashInstrument(instrument, input.transactionType);
      rejectValue(input.quantity, "quantity", input.transactionType);
      rejectValue(input.price, "price", input.transactionType);
      requireZero(fee, "fee", input.transactionType);
      rejectAdjustmentDirection(input);

      const grossAmount = requiredDecimal(input.grossAmount, "grossAmount", 6, true);

      if (new Decimal(tax).greaterThan(grossAmount)) {
        throw new ApiRequestError("VALIDATION_ERROR", "Dividend tax cannot exceed grossAmount.", 400, { reason: "DIVIDEND_TAX_EXCEEDS_GROSS" });
      }

      return {
        ...input,
        quantity: null,
        price: null,
        grossAmount,
        fee: "0",
        tax,
        adjustmentDirection: null
      };
    }
    case "deposit":
    case "withdrawal":
    case "interest":
      requireCashInstrument(instrument, input.transactionType);
      rejectValue(input.quantity, "quantity", input.transactionType);
      rejectValue(input.price, "price", input.transactionType);
      requireZero(fee, "fee", input.transactionType);
      requireZero(tax, "tax", input.transactionType);
      rejectAdjustmentDirection(input);

      return {
        ...input,
        quantity: null,
        price: null,
        grossAmount: requiredDecimal(input.grossAmount, "grossAmount", 6, true),
        fee: "0",
        tax: "0",
        adjustmentDirection: null
      };
    case "fee":
      requireCashInstrument(instrument, input.transactionType);
      rejectValue(input.quantity, "quantity", input.transactionType);
      rejectValue(input.price, "price", input.transactionType);
      rejectValue(input.grossAmount, "grossAmount", input.transactionType);
      requireZero(tax, "tax", input.transactionType);
      rejectAdjustmentDirection(input);

      return {
        ...input,
        quantity: null,
        price: null,
        grossAmount: null,
        fee: requiredDecimal(input.fee, "fee", 6, true),
        tax: "0",
        adjustmentDirection: null
      };
    case "tax":
      requireCashInstrument(instrument, input.transactionType);
      rejectValue(input.quantity, "quantity", input.transactionType);
      rejectValue(input.price, "price", input.transactionType);
      rejectValue(input.grossAmount, "grossAmount", input.transactionType);
      requireZero(fee, "fee", input.transactionType);
      rejectAdjustmentDirection(input);

      return {
        ...input,
        quantity: null,
        price: null,
        grossAmount: null,
        fee: "0",
        tax: requiredDecimal(input.tax, "tax", 6, true),
        adjustmentDirection: null
      };
    case "adjustment":
      requireCashInstrument(instrument, input.transactionType);
      rejectValue(input.quantity, "quantity", input.transactionType);
      rejectValue(input.price, "price", input.transactionType);
      requireZero(fee, "fee", input.transactionType);
      requireZero(tax, "tax", input.transactionType);

      if (!input.adjustmentDirection) {
        throw new ApiRequestError("VALIDATION_ERROR", "adjustmentDirection is required for adjustment.", 400, { reason: "FIELD_INVALID", field: "adjustmentDirection" });
      }

      return {
        ...input,
        quantity: null,
        price: null,
        grossAmount: requiredDecimal(input.grossAmount, "grossAmount", 6, true),
        fee: "0",
        tax: "0"
      };
  }
}

function requireCashInstrument(instrument: Instrument, transactionType: TransactionType): void {
  if (instrument.assetType !== "cash") {
    throw new ApiRequestError(
      "VALIDATION_ERROR",
      `${transactionType} transactions require a cash instrument.`,
      400, { reason: "CASH_INSTRUMENT_REQUIRED" }
    );
  }
}

function requireNonCashInstrument(instrument: Instrument, transactionType: TransactionType): void {
  if (instrument.assetType === "cash") {
    throw new ApiRequestError(
      "VALIDATION_ERROR",
      `${transactionType} transactions require a non-cash instrument.`,
      400, { reason: "NONCASH_INSTRUMENT_REQUIRED" }
    );
  }
}

function rejectValue(value: string | null | undefined, field: string, transactionType: TransactionType): void {
  if (value !== undefined && value !== null) {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} is not allowed for ${transactionType}.`, 400, investmentFieldDetails("FIELD_INVALID", field));
  }
}

function requireZero(value: string, field: string, transactionType: TransactionType): void {
  if (!new Decimal(value).isZero()) {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} is not allowed for ${transactionType}.`, 400, investmentFieldDetails("FIELD_INVALID", field));
  }
}

function rejectAdjustmentDirection(input: CreateInvestmentTransactionInput): void {
  if (input.adjustmentDirection !== undefined && input.adjustmentDirection !== null) {
    throw new ApiRequestError("VALIDATION_ERROR", "adjustmentDirection is allowed only for adjustment.", 400, { reason: "FIELD_INVALID", field: "adjustmentDirection" });
  }
}

function toTransactionConstraintMessage(error: TransactionConstraintError): string {
  const constraint = error.constraint ?? "";

  if (constraint.includes("transactions_quantity_non_negative_check")) {
    return "quantity must be non-negative.";
  }

  if (constraint.includes("transactions_gross_amount_non_negative_check")) {
    return "grossAmount must be non-negative.";
  }

  return "Transaction data violates a database constraint.";
}

function asRecord(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiRequestError("VALIDATION_ERROR", "Request body must be a JSON object.", 400, { reason: "FIELD_INVALID", field: "request" });
  }

  return body as Record<string, unknown>;
}

function requiredUuid(value: unknown, field: string): string {
  if (typeof value !== "string") {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} is required.`, 400, investmentFieldDetails("FIELD_REQUIRED", field));
  }

  assertUuid(value, field);
  return value;
}

export function assertUuid(value: string, field: string): void {
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (!uuidPattern.test(value)) {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} id is invalid.`, 400, investmentFieldDetails("FIELD_INVALID", field));
  }
}

export function requiredDate(value: unknown, field: string): string {
  if (typeof value !== "string" || !isIsoDate(value)) {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} must be a valid ISO date.`, 400, investmentFieldDetails("FIELD_INVALID", field));
  }

  return value;
}

function optionalDate(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  return requiredDate(value, field);
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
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

function requiredDecimal(value: string | null | undefined, field: string, scale: number, positive: boolean): string {
  if (!value) {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} is required.`, 400, investmentFieldDetails("FIELD_REQUIRED", field));
  }

  return parseDecimal(value, field, scale, positive);
}

export function parseDecimal(value: string, field: string, scale: number, positive: boolean): string {
  if (!/^(?:0|[1-9]\d*)(?:\.\d+)?$/u.test(value)) {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} must be a non-negative decimal string.`, 400, investmentFieldDetails("DECIMAL_INVALID", field));
  }

  const [integerPart, decimalPart = ""] = value.split(".");

  if (decimalPart.length > scale || integerPart.length > 28 - scale) {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} exceeds supported precision.`, 400, { reason: "DECIMAL_PRECISION", field: investmentFieldDetails("FIELD_INVALID", field).field, scale });
  }

  const parsed = new Decimal(value);

  if (positive && !parsed.gt(0)) {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} must be greater than zero.`, 400, investmentFieldDetails("POSITIVE_AMOUNT_REQUIRED", field));
  }

  return parsed.toString();
}

function requiredEnum<T extends TransactionType | CurrencyCode>(
  value: unknown,
  allowedValues: readonly T[],
  field: string
): T {
  if (typeof value !== "string" || !allowedValues.includes(value as T)) {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} is invalid.`, 400, investmentFieldDetails("FIELD_INVALID", field));
  }

  return value as T;
}

function optionalEnum<T extends AdjustmentDirection>(
  value: unknown,
  allowedValues: readonly T[],
  field: string
): T | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string" || !allowedValues.includes(value as T)) {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} is invalid.`, 400, investmentFieldDetails("FIELD_INVALID", field));
  }

  return value as T;
}

export function assertInstrumentActivity(instrument: Pick<Instrument, "id" | "active">, retainedInstrumentId?: string): void {
  if (instrument.active === false && instrument.id !== retainedInstrumentId) throw new ApiRequestError("VALIDATION_ERROR", "投资标的已停用，请选择启用的标的。", 400, { reason: "INACTIVE_INSTRUMENT" });
}

function requiredEnumMovementKind(kind:string) {
  if (kind === "transfer" || kind === "exchange") return kind;
  throw new ApiRequestError("VALIDATION_ERROR","Invalid movement kind.",400);
}
