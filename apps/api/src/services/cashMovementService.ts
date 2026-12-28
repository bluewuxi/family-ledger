import BaseDecimal from "decimal.js";
import { randomUUID, createHash } from "node:crypto";
import {
  movementIntentJson, isEligibleCash, calculateHoldings, compareTransactionOrder, validateTransactionTimeline,
  type CashMovement, type InvestmentTransaction, type CurrencyCode
} from "@family-ledger/shared";
import { listAccounts } from "../repositories/accountRepository";
import { listInstruments } from "../repositories/instrumentRepository";
import { listSnapshotDatesFrom } from "../repositories/portfolioSnapshotRepository";
import { listPricesForTransactionWrite } from "../repositories/priceRepository";
import { getTransactionWriteRevision, listTransactions, groupMovements, movementRpc } from "../repositories/transactionRepository";
import { prepareSnapshots, previewTransaction } from "./atomicTransactionWriteService";
import { assertUuid, requiredDate, parseDecimal } from "./transactionService";
import { requireCreationKey } from "./transactionIdempotency";
import { logCaughtError, logError } from "../utils/errorLogging";
import { ApiRequestError } from "../utils/apiError";

const Decimal = BaseDecimal.clone({ precision: 48 });

function invalid(): never { throw new ApiRequestError("VALIDATION_ERROR", "Invalid movement.", 400); }
function money(n: unknown, positive = true) {
  if (typeof n !== "string") invalid();
  return new Decimal(parseDecimal(n, "grossAmount", 6, positive)).toFixed();
}
export function parseMovement(body: Record<string, unknown>) {
  const { kind, sourceAccountId, destinationAccountId, sourceCurrency, destinationCurrency, notes } = body;
  if ((kind !== "transfer" && kind !== "exchange") || typeof sourceAccountId !== "string" || typeof destinationAccountId !== "string"
    || typeof sourceCurrency !== "string" || typeof destinationCurrency !== "string"
    || (notes != null && (typeof notes !== "string" || notes.length > 2000))) invalid();
  assertUuid(sourceAccountId, "accountId");
  assertUuid(destinationAccountId, "accountId");
  if (kind === "transfer" ? sourceAccountId === destinationAccountId || sourceCurrency !== destinationCurrency || body.receipt !== undefined
    : sourceAccountId !== destinationAccountId || sourceCurrency === destinationCurrency) invalid();
  const amount = money(body.amount);
  const receipt = kind === "exchange" ? money(body.receipt) : amount;
  return {
    kind, sourceAccountId, destinationAccountId, sourceCurrency: sourceCurrency as CurrencyCode,
    destinationCurrency: destinationCurrency as CurrencyCode, amount, receipt, fee: money(body.fee ?? "0", false),
    tradeDate: requiredDate(body.tradeDate, "tradeDate"), notes: notes?.trim() || null,
    rate: new BaseDecimal(receipt).div(amount).toFixed()
  } satisfies Omit<CashMovement, "id" | "version">;
}

export async function cashMovement(op: "preview" | "lookup" | "create" | "update" | "delete", actor: string, raw: unknown, id?: string, key?: string) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) invalid();
  const body = raw as Record<string, unknown>;
  if (Object.keys(body).some(k => !["kind", "tradeDate", "amount", "receipt", "fee", "notes", "sourceAccountId", "destinationAccountId",
    "sourceCurrency", "destinationCurrency", "expectedVersion", "previewId"].includes(k))) invalid();
  if (op === "preview" && typeof body.previewId === "string") id = body.previewId;
  if (id) assertUuid(id, "id");
  if (id && (!Number.isSafeInteger(body.expectedVersion) || Number(body.expectedVersion) < 1)) invalid();
  if (!id && body.expectedVersion !== undefined) invalid();
  const parsed = op === "delete" ? null : parseMovement(body);
  const revision = await getTransactionWriteRevision();
  const rpc = {
    actor_id: actor, expected_revision: revision, expected_version: body.expectedVersion ?? null,
    digest: parsed ? createHash("sha256").update(movementIntentJson(parsed)).digest("hex") : null,
    retry_key: op === "create" || op === "lookup" ? requireCreationKey(key) : null
  };
  if (op === "create" || op === "lookup") {
    const replay = await movementRpc({ ...rpc, op: "lookup", payload: null, legs: [], snapshots: [] });
    if (replay || op === "lookup") return { movement: replay };
  }
  try {
    const [accounts, instruments, before] = await Promise.all([listAccounts(), listInstruments(), listTransactions()]);
    const old = before.filter(t => id && t.movementId === id);
    const prior = groupMovements(old, old)[0]?.movement;
    if (id && (!prior || body.expectedVersion !== prior.version)) throw new ApiRequestError("CONFLICT", "Movement changed.", 409);
    if (prior && parsed && prior.kind !== parsed.kind) invalid();
    const movement = {
      ...(parsed ?? prior ?? invalid()), id: id ?? randomUUID(), version: (prior?.version ?? 0) + 1,
      createdAt: old[0]?.createdAt ?? new Date().toISOString()
    };
    const noteOnly = prior && parsed && prior.tradeDate === movement.tradeDate && prior.sourceAccountId === movement.sourceAccountId &&
      prior.destinationAccountId === movement.destinationAccountId && prior.sourceCurrency === movement.sourceCurrency &&
      prior.destinationCurrency === movement.destinationCurrency && new Decimal(prior.amount).eq(movement.amount) &&
      new Decimal(prior.receipt).eq(movement.receipt) && new Decimal(prior.fee).eq(movement.fee);
    if (noteOnly && op === "update") return { movement: await movementRpc({ ...rpc, op: "note", payload: movement, legs: [], snapshots: [] }) };
    const legs: InvestmentTransaction[] = [];
    function leg(role: "debit" | "credit" | "fee") {
      const credit = role === "credit";
      const accountId = credit ? movement.destinationAccountId : movement.sourceAccountId;
      const currency = credit ? movement.destinationCurrency : movement.sourceCurrency;
      const account = accounts.find(a => a.id === accountId && a.purpose !== "education");
      if (!account || (movement.kind === "exchange" && account.accountType !== "bank")) invalid();
      const original = old.find(t => t.movementRole === role);
      const instrument = noteOnly
        ? instruments.find(i => i.id === original?.instrumentId)
        : instruments.find(i => i.currency === currency && isEligibleCash(account, i));
      if (!instrument) invalid();
      const row = previewTransaction(original?.id ?? randomUUID(), {
        accountId, instrumentId: instrument.id, currency, tradeDate: movement.tradeDate, transactionSource: "movement",
        transactionType: credit ? "deposit" : role === "fee" ? "fee" : "withdrawal",
        grossAmount: credit ? movement.receipt : role === "fee" ? null : movement.amount, fee: role === "fee" ? movement.fee : "0"
      }, actor, movement.createdAt);
      legs.push({ ...row, movementId: movement.id, movementRole: role });
    }
    if (op !== "delete") {
      leg("debit"); leg("credit");
      if (new Decimal(movement.fee).gt(0)) leg("fee");
    }
    const after = before.filter(t => !id || t.movementId !== id).concat(legs);
    const [problem] = validateTransactionTimeline({ before, after, accounts, instruments });
    if (problem) throw new ApiRequestError("VALIDATION_ERROR", "Insufficient balance.", 400, { reason: problem.reason, date: problem.tradeDate });
    if (op === "preview") {
      const holdings = calculateHoldings(after.filter(t => compareTransactionOrder(t, legs.at(-1)!) <= 0), accounts, instruments);
      const balance = (row: InvestmentTransaction) => holdings.find(h => h.accountId === row.accountId && h.instrumentId === row.instrumentId)?.quantity ?? "0";
      return { movement, debit: new Decimal(movement.amount).plus(movement.fee).toFixed(), sourceAfter: balance(legs[0]), destinationAfter: balance(legs[1]) };
    }
    const dates = await listSnapshotDatesFrom([prior?.tradeDate ?? movement.tradeDate, movement.tradeDate].sort()[0]);
    const toDate = dates.at(-1) ?? movement.tradeDate;
    const snapshots = dates.length ? await prepareSnapshots({
      transactions: after, accounts, instruments, dates, toDate,
      prices: await listPricesForTransactionWrite(after.map(t => t.instrumentId), toDate)
    }) : [];
    return { movement: await movementRpc({ ...rpc, op, payload: movement, legs, snapshots }) };
  } catch (error) {
    const replay = op === "create"
      ? await movementRpc({ ...rpc, op: "lookup", payload: null, legs: [], snapshots: [] })
      : null;
    if (replay) logError("cashMovementService.concurrentReplay", error, "INFO");
    else logCaughtError("cashMovementService.cashMovement", error);
    if (replay) return { movement: replay };
    throw error;
  }
}
