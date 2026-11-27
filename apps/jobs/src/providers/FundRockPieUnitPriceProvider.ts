import Decimal from "decimal.js";
import { createHash } from "node:crypto";
import { getTimeZoneDateString, runPriceBatch, type CurrencyCode } from "@family-ledger/shared";
import { fetchFundRockDocument } from "../services/fundRockDocumentService";
import type { SourceArchiveStore } from "../storage/marketDataSourceArchiveStorage";
import type {
  FetchLatestInstrumentPricesInput,
  InstrumentPriceProviderPrice,
  InstrumentPriceProviderResult,
  IInstrumentPriceProvider
} from "./IInstrumentPriceProvider";

interface FetchResponseLike {
  ok: boolean;
  status: number;
  headers?: { get(name: string): string | null };
  text(): Promise<string>;
  arrayBuffer?(): Promise<ArrayBuffer>;
}

type FetchLike = (url: string) => Promise<FetchResponseLike>;

export interface FundRockPieUnitPriceProviderOptions {
  fetchFn?: FetchLike;
  endpoint?: string;
  archive?: SourceArchiveStore;
}

export const FUNDROCK_DOCUMENTS_ENDPOINT =
  "https://www.fundrock.com/fundrock-new-zealand/frnz-documents-and-reporting/";

export class FundRockPieUnitPriceProvider implements IInstrumentPriceProvider {
  readonly capabilities = { latestQuote: false, dailyHistory: false, nativeBatch: true, maximumBatchSize: 3 };
  readonly name = "FundRock";

  private readonly fetchFn: FetchLike;
  private readonly endpoint: string;
  private readonly archive?: SourceArchiveStore;

  constructor(options: FundRockPieUnitPriceProviderOptions = {}) {
    this.fetchFn = options.fetchFn ?? (url => fetch(url, { signal: AbortSignal.timeout(15_000) }));
    this.endpoint = options.endpoint ?? FUNDROCK_DOCUMENTS_ENDPOINT;
    this.archive = options.archive;
  }

  async fetchLatestPrices(input: FetchLatestInstrumentPricesInput): Promise<InstrumentPriceProviderResult> {
    if (!input.instruments.length) return { provider: this.name, fetchedAt: input.fetchedAt, prices: [], items: [] };
    const document = await fetchFundRockDocument({ endpoint: this.endpoint, fetchedAt: input.fetchedAt,
      fetchFn: this.fetchFn, archive: this.archive, context: input.sourceContext });
    const pageText = normalizeHtmlText(document.text);
    const fetchedDate = getTimeZoneDateString(input.fetchedAt, "Pacific/Auckland");
    const errors: unknown[] = [];
    const items = await runPriceBatch(input.instruments, { key: instrument => instrument.instrumentId ?? instrument.sourceSymbol, concurrency: 2, acquire: async instrument => {
      try {
        const price = extractFundUnitPrice(pageText, instrument.providerInstrumentName, instrument.sourceSymbol, instrument.currency);
        if (price.priceDate > fetchedDate) throw new Error("FundRock unit price date is in the future.");
        return price;
      } catch(error) {errors.push(error); throw error;}
    }});
    const prices = items.flatMap(item => item.status === "success" ? [item.value] : []);
    await document.record({ acquisition: "parsed", enabledTargetSignature: createHash("sha256").update(JSON.stringify(input.instruments)).digest("hex"),
      parseResults: items.map(item => item.status === "success" ? { key: item.key, status: item.status, priceDate: item.value.priceDate, unitPrice: item.value.closePrice, currency: item.value.currency } : { key: item.key, status: item.status, reason: item.reason }),
      persistence: prices.length ? "pending" : "not_started" });
    if (!prices.length && errors.length) {
      const message = errors[0] instanceof Error ? errors[0].message : "FundRock unit-price parsing failed.";
      throw new Error(`${message} (diagnostic ${document.diagnosticId}).`, { cause: errors[0] });
    }

    return {
      provider: this.name,
      fetchedAt: input.fetchedAt,
      prices, items,
      sourceObservation: { diagnosticId: document.diagnosticId,
        complete: outcomes => {
          const results = input.instruments.map(instrument => outcomes.find(item => item.instrumentId === instrument.instrumentId)
            ?? { instrumentId: instrument.instrumentId, status: "not_attempted" as const });
          return document.record({ persistence: results.every(item => item.status === "inserted" || item.status === "existing_or_corrected") ? "succeeded" : "partial_or_failed", persistenceResults: results });
        } }
    };
  }
}

function extractFundUnitPrice(
  pageText: string,
  providerInstrumentName: string,
  sourceSymbol: string,
  currency: CurrencyCode
): InstrumentPriceProviderPrice {
  if (currency !== "NZD") {
    throw new Error(`FundRock unit prices only support NZD instruments. ${sourceSymbol} uses ${currency}.`);
  }

  const escapedName = escapeRegex(providerInstrumentName);
  const rowPattern = new RegExp(
    `${escapedName}\\s+(\\d{1,2}/\\d{1,2}/(?:\\d{4}|\\d{2})|\\d{4}-\\d{2}-\\d{2})\\s+` +
      `([0-9]+(?:\\.[0-9]+)?)\\s+` +
      `[0-9]+(?:\\.[0-9]+)?\\s+` +
      `[0-9]+(?:\\.[0-9]+)?\\s+\\$`,
    "i"
  );
  const match = rowPattern.exec(pageText);

  if (!match) {
    throw new Error(`FundRock unit price row is missing for ${providerInstrumentName}.`);
  }

  return {
    sourceSymbol,
    priceDate: toIsoDate(match[1], providerInstrumentName),
    closePrice: requiredPositiveDecimal(match[2], providerInstrumentName),
    currency
  };
}

function normalizeHtmlText(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&ndash;|&#8211;/gi, "-")
    .replace(/&mdash;|&#8212;/gi, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function toIsoDate(value: string, providerInstrumentName: string): string {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/.exec(value);

  if (!match && !iso) {
    throw new Error(`FundRock unit price date is invalid for ${providerInstrumentName}.`);
  }

  // The provider's unit-price table uses M/D/YYYY (the performance table
  // elsewhere on the same page still uses D/M/YYYY).
  const month = Number(iso ? iso[2] : match![1]);
  const day = Number(iso ? iso[3] : match![2]);
  const rawYear = iso ? iso[1] : match![3];
  const year = rawYear.length === 2 ? 2000 + Number(rawYear) : Number(rawYear);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new Error(`FundRock unit price date is invalid for ${providerInstrumentName}.`);
  }

  return `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}-${day
    .toString()
    .padStart(2, "0")}`;
}

function requiredPositiveDecimal(value: string, providerInstrumentName: string): string {
  const price = new Decimal(value);

  if (!price.isFinite() || price.lte(0)) {
    throw new Error(`FundRock unit price must be positive for ${providerInstrumentName}.`);
  }

  return price.toString();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
