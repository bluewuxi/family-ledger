import { decimalFormat } from "./decimalFormat";
import type { DisplayLocale } from "../i18n/language";

export function formatDisplayPrice(value: string | number | null | undefined, locale: DisplayLocale = "zh-CN"): string {
  return formatDisplayDecimal(value, 4, 0, locale);
}

export function formatDisplayAmount(value: string | number | null | undefined, locale: DisplayLocale = "zh-CN"): string {
  return formatDisplayDecimal(value, 3, 0, locale);
}

export function formatDisplayWholeAmount(value: string | number | null | undefined, locale: DisplayLocale = "zh-CN"): string {
  const formatted = formatDisplayDecimal(value, 0, 0, locale);
  return isFormattedZero(formatted) ? "0" : formatted;
}

export function formatSignedDisplayWholeAmount(value: string | number | null | undefined, locale: DisplayLocale = "zh-CN"): string {
  return formatSignedDisplayDecimal(value, input => formatDisplayWholeAmount(input, locale));
}

export function formatDisplayPercent(value: string | number | null | undefined, locale: DisplayLocale = "zh-CN"): string {
  return formatDisplayDecimal(value, 1, 1, locale);
}

export function formatSignedDisplayAmount(value: string | number | null | undefined, locale: DisplayLocale = "zh-CN"): string {
  return formatSignedDisplayDecimal(value, input => formatDisplayAmount(input, locale));
}

export function formatSignedDisplayPercent(value: string | number | null | undefined, locale: DisplayLocale = "zh-CN"): string {
  return formatSignedDisplayDecimal(value, input => formatDisplayPercent(input, locale));
}

function formatDisplayDecimal(
  value: string | number | null | undefined,
  maximumFractionDigits: number,
  minimumFractionDigits = 0,
  locale: DisplayLocale = "zh-CN"
): string {
  if (value === null || value === undefined) {
    return "--";
  }

  const normalized = String(value).trim();
  if (!normalized) {
    return "--";
  }

  const numericValue = Number(normalized);
  if (!Number.isFinite(numericValue)) {
    return normalized;
  }

  return decimalFormat(locale, minimumFractionDigits, maximumFractionDigits).format(numericValue);
}

function formatSignedDisplayDecimal(
  value: string | number | null | undefined,
  formatter: (input: string | number | null | undefined) => string
): string {
  if (value === null || value === undefined) {
    return "--";
  }

  const numericValue = Number(String(value).trim());
  const formatted = formatter(value);
  const displayZero = isFormattedZero(formatted);
  const normalizedFormatted = displayZero && formatted.startsWith("-") ? formatted.slice(1) : formatted;

  return Number.isFinite(numericValue) && numericValue > 0 && !displayZero ? `+${normalizedFormatted}` : normalizedFormatted;
}

function isFormattedZero(value: string): boolean {
  const normalized = value.replace(/,/g, "");
  return normalized !== "" && Number(normalized) === 0;
}
