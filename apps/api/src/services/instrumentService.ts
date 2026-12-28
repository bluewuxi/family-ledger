import {listTransactions} from "../repositories/transactionRepository";
import { logCaughtError } from "../utils/errorLogging";
import {
  ASSET_TYPES,
  marketCalendars,
  CURRENCY_CODES,
  INSTRUMENT_SHORT_NAME_MAX_LENGTH,
  MARKET_REGIONS,
  PRICE_SOURCES,
  type AssetType,
  type AuthenticatedUser,
  type CreateInstrumentInput,
  type CurrencyCode,
  type Instrument,
  type MarketRegion,
  type PriceSource,
  type UpdateInstrumentInput
} from "@family-ledger/shared";
import {
  InstrumentDuplicateError,
  InstrumentInUseError,
  InstrumentNotFoundError,
  createInstrument,
  deleteInstrument,
  findInstrumentById,
  listInstruments,
  updateInstrument
} from "../repositories/instrumentRepository";
import { ApiRequestError, investmentFieldDetails } from "../utils/apiError";

export async function getInstruments(): Promise<Instrument[]> {
  return listInstruments();
}

export async function createInvestmentInstrument(body: unknown, user: AuthenticatedUser): Promise<Instrument> {
  const input = parseCreateInstrumentInput(body);

  try {
    return await createInstrument(input, user.id);
  } catch (error) {
    logCaughtError("instrumentService.createInvestmentInstrument", error);
    if (error instanceof InstrumentDuplicateError) {
      throw new ApiRequestError(
        "VALIDATION_ERROR",
        "An instrument with the same market, exchange, and symbol already exists.",
        400, { reason: "INSTRUMENT_DUPLICATE" }
      );
    }

    throw error;
  }
}

export async function updateInvestmentInstrument(
  id: string,
  body: unknown,
  user: AuthenticatedUser
): Promise<Instrument> {
  assertUuid(id);
  const input = parseUpdateInstrumentInput(body);
  const existing = await findInstrumentById(id);

  if (!existing) {
    throw new ApiRequestError("NOT_FOUND", "Instrument was not found.", 404);
  }

  const next={...existing,...input};
  if ((existing.assetType==="cash" || next.assetType==="cash") &&
      (existing.assetType!==next.assetType || existing.currency!==next.currency) &&
      (await listTransactions({instrumentId:id})).length) {
    throw new ApiRequestError("VALIDATION_ERROR","Cash identity is referenced by ledger history.",400);
  }
  validateUnderlying(next);
  validateInstrumentIdentity({
    assetType: input.assetType ?? existing.assetType,
    symbol: input.symbol !== undefined ? input.symbol : existing.symbol,
    exchange: input.exchange !== undefined ? input.exchange : existing.exchange
  });

  try {
    return await updateInstrument(id, input, user.id);
  } catch (error) {
    logCaughtError("instrumentService.updateInvestmentInstrument", error);
    if (error instanceof InstrumentNotFoundError) {
      throw new ApiRequestError("NOT_FOUND", "Instrument was not found.", 404);
    }

    if (error instanceof InstrumentDuplicateError) {
      throw new ApiRequestError(
        "VALIDATION_ERROR",
        "An instrument with the same market, exchange, and symbol already exists.",
        400, { reason: "INSTRUMENT_DUPLICATE" }
      );
    }

    throw error;
  }
}

export async function deleteInvestmentInstrument(id: string): Promise<void> {
  assertUuid(id);

  try {
    await deleteInstrument(id);
  } catch (error) {
    logCaughtError("instrumentService.deleteInvestmentInstrument", error);
    if (error instanceof InstrumentNotFoundError) {
      throw new ApiRequestError("NOT_FOUND", "Instrument was not found.", 404);
    }

    if (error instanceof InstrumentInUseError) {
      throw new ApiRequestError(
        "VALIDATION_ERROR",
        "Instrument cannot be deleted because it has transaction or price history.",
        400, { reason: "INSTRUMENT_IN_USE" }
      );
    }

    throw error;
  }
}

export function parseCreateInstrumentInput(body: unknown): CreateInstrumentInput {
  const record = asRecord(body);
  const input: CreateInstrumentInput = {
    active: record.active === undefined ? true : requiredBoolean(record.active, "active"),
    symbol: optionalString(record.symbol, "symbol"),
    name: requiredString(record.name, "name"),
    shortName: optionalShortName(record.shortName),
    description: optionalString(record.description, "description"),
    marketRegion: requiredEnum(record.marketRegion, MARKET_REGIONS, "marketRegion"),
    exchange: optionalString(record.exchange, "exchange"),
    currency: requiredEnum(record.currency, CURRENCY_CODES, "currency"),
    assetType: requiredEnum(record.assetType, ASSET_TYPES, "assetType"),
    isin: optionalString(record.isin, "isin"),
    provider: optionalString(record.provider, "provider"),
    priceSource: requiredEnum(record.priceSource, PRICE_SOURCES, "priceSource"),
    priceSourceSymbol: optionalString(record.priceSourceSymbol, "priceSourceSymbol"),
    priceSourceExchange: optionalString(record.priceSourceExchange, "priceSourceExchange"),
    priceUpdateEnabled: requiredBoolean(record.priceUpdateEnabled, "priceUpdateEnabled"),
    priceUpdatePriority: requiredNonNegativeInteger(record.priceUpdatePriority, "priceUpdatePriority"),
    sourceUrl: optionalString(record.sourceUrl, "sourceUrl"),
    sourceCheckedAt: optionalTimestamp(record.sourceCheckedAt, "sourceCheckedAt"),
    notes: optionalString(record.notes, "notes")
  };

  input.pricePublicationLag = 0;
  parseCalendarFields(record, input);
  validateUnderlying(input);
  validateInstrumentIdentity(input);
  return input;
}

export function parseUpdateInstrumentInput(body: unknown): UpdateInstrumentInput {
  const record = asRecord(body);
  const input: UpdateInstrumentInput = {};
  parseCalendarFields(record, input);
  if ("active" in record) input.active = requiredBoolean(record.active, "active");

  if ("symbol" in record) {
    input.symbol = optionalString(record.symbol, "symbol");
  }

  if ("name" in record) {
    input.name = requiredString(record.name, "name");
  }

  if ("shortName" in record) {
    input.shortName = requiredShortName(record.shortName);
  }

  if ("description" in record) {
    input.description = optionalString(record.description, "description");
  }

  if ("marketRegion" in record) {
    input.marketRegion = requiredEnum(record.marketRegion, MARKET_REGIONS, "marketRegion");
  }

  if ("exchange" in record) {
    input.exchange = optionalString(record.exchange, "exchange");
  }

  if ("currency" in record) {
    input.currency = requiredEnum(record.currency, CURRENCY_CODES, "currency");
  }

  if ("assetType" in record) {
    input.assetType = requiredEnum(record.assetType, ASSET_TYPES, "assetType");
  }

  if ("isin" in record) {
    input.isin = optionalString(record.isin, "isin");
  }

  if ("provider" in record) {
    input.provider = optionalString(record.provider, "provider");
  }

  if ("priceSource" in record) {
    input.priceSource = requiredEnum(record.priceSource, PRICE_SOURCES, "priceSource");
  }

  if ("priceSourceSymbol" in record) {
    input.priceSourceSymbol = optionalString(record.priceSourceSymbol, "priceSourceSymbol");
  }

  if ("priceSourceExchange" in record) {
    input.priceSourceExchange = optionalString(record.priceSourceExchange, "priceSourceExchange");
  }

  if ("priceUpdateEnabled" in record) {
    input.priceUpdateEnabled = requiredBoolean(record.priceUpdateEnabled, "priceUpdateEnabled");
  }

  if ("priceUpdatePriority" in record) {
    input.priceUpdatePriority = requiredNonNegativeInteger(record.priceUpdatePriority, "priceUpdatePriority");
  }

  if ("sourceUrl" in record) {
    input.sourceUrl = optionalString(record.sourceUrl, "sourceUrl");
  }

  if ("sourceCheckedAt" in record) {
    input.sourceCheckedAt = optionalTimestamp(record.sourceCheckedAt, "sourceCheckedAt");
  }

  if ("notes" in record) {
    input.notes = optionalString(record.notes, "notes");
  }

  if (Object.keys(input).length === 0) {
    throw new ApiRequestError("VALIDATION_ERROR", "At least one instrument field is required.", 400, { reason: "FIELD_INVALID", field: "request" });
  }

  return input;
}

function validateInstrumentIdentity(input: Pick<CreateInstrumentInput, "assetType" | "symbol" | "exchange">): void {
  const hasSymbol = Boolean(input.symbol);
  const hasExchange = Boolean(input.exchange);

  if (hasSymbol !== hasExchange) {
    throw new ApiRequestError("VALIDATION_ERROR", "symbol and exchange must be supplied together.", 400, { reason: "INSTRUMENT_IDENTITY_REQUIRED" });
  }

  if (input.assetType !== "other" && (!hasSymbol || !hasExchange)) {
    throw new ApiRequestError("VALIDATION_ERROR", "symbol and exchange are required for this asset type.", 400, { reason: "INSTRUMENT_IDENTITY_REQUIRED" });
  }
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

function requiredShortName(value: unknown): string {
  const shortName = requiredString(value, "shortName");

  if (shortName.length > INSTRUMENT_SHORT_NAME_MAX_LENGTH) {
    throw new ApiRequestError(
      "VALIDATION_ERROR",
      `shortName must be ${INSTRUMENT_SHORT_NAME_MAX_LENGTH} characters or fewer.`,
      400, { reason: "FIELD_TOO_LONG", field: "shortName", limit: INSTRUMENT_SHORT_NAME_MAX_LENGTH }
    );
  }

  return shortName;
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

function optionalShortName(value: unknown): string | null {
  const shortName = optionalString(value, "shortName");

  if (shortName !== null && shortName.length > INSTRUMENT_SHORT_NAME_MAX_LENGTH) {
    throw new ApiRequestError(
      "VALIDATION_ERROR",
      `shortName must be ${INSTRUMENT_SHORT_NAME_MAX_LENGTH} characters or fewer.`,
      400, { reason: "FIELD_TOO_LONG", field: "shortName", limit: INSTRUMENT_SHORT_NAME_MAX_LENGTH }
    );
  }

  return shortName;
}

function optionalTimestamp(value: unknown, field: string): string | null {
  const timestamp = optionalString(value, field);

  if (!timestamp) {
    return null;
  }

  const parsed = new Date(timestamp);

  if (Number.isNaN(parsed.getTime())) {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} must be a valid timestamp.`, 400, investmentFieldDetails("FIELD_INVALID", field));
  }

  return parsed.toISOString();
}

function requiredBoolean(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} must be a boolean.`, 400, investmentFieldDetails("FIELD_INVALID", field));
  }

  return value;
}

function requiredNonNegativeInteger(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new ApiRequestError("VALIDATION_ERROR", `${field} must be a non-negative integer.`, 400, investmentFieldDetails("FIELD_INVALID", field));
  }

  return value;
}

function requiredEnum<T extends AssetType | CurrencyCode | MarketRegion | PriceSource>(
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
    throw new ApiRequestError("VALIDATION_ERROR", "Instrument id is invalid.", 400, { reason: "FIELD_INVALID", field: "request" });
  }
}

function parseCalendarFields(record: Record<string, unknown>, input: UpdateInstrumentInput) {
  if ("pricePublicationLag" in record) {
    const lag = record.pricePublicationLag;
    if (typeof lag !== "number" || !Number.isInteger(lag) || lag < 0 || lag > 32767) {
      throw new ApiRequestError("VALIDATION_ERROR", "Expected publication lag from 0 to 32767.", 400);
    }
    input.pricePublicationLag = lag;
  }
  if ("underlyingExchange" in record) {
    const venue = record.underlyingExchange;
    if (venue !== null && (typeof venue !== "string" || !marketCalendars.has(venue))) {
      throw new ApiRequestError("VALIDATION_ERROR", "Unknown underlying exchange.", 400);
    }
    input.underlyingExchange = venue;
  }
}

function validateUnderlying(input: CreateInstrumentInput) {
  if (input.underlyingExchange && input.assetType !== "mutual_fund") {
    throw new ApiRequestError("VALIDATION_ERROR", "Only off-exchange funds have an underlying exchange.", 400);
  }
}
