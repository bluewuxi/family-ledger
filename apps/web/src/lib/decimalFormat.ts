import type { DisplayLocale } from "../i18n/language";

// The public helpers use two locales and four fixed precision pairs.
const decimalFormats = new Map<string, Intl.NumberFormat>();

export function decimalFormat(locale: DisplayLocale, minimumFractionDigits: number, maximumFractionDigits: number) {
  const key = `${locale}:${minimumFractionDigits}:${maximumFractionDigits}`;
  let formatter = decimalFormats.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { minimumFractionDigits, maximumFractionDigits });
    decimalFormats.set(key, formatter);
  }
  return formatter;
}
