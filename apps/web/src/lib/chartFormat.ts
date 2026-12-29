import type { CSSProperties } from "react";
import type { GainColorScheme } from "@family-ledger/shared";
import { getDisplayLocale, type UiLanguage } from "../i18n/language";
import { decimalFormat } from "./decimalFormat";

type ChartToneStyle = CSSProperties & {
  "--color-chart-positive": string;
  "--color-chart-negative": string;
};

export function getChartToneStyle(gainColorScheme: GainColorScheme): ChartToneStyle {
  const positiveColor = gainColorScheme === "red_positive" ? "var(--color-gain-red)" : "var(--color-gain-green)";
  const negativeColor = gainColorScheme === "red_positive" ? "var(--color-gain-green)" : "var(--color-gain-red)";

  return {
    "--color-chart-positive": positiveColor,
    "--color-chart-negative": negativeColor
  };
}

export function formatChartMoney(value: number, language: UiLanguage = "zh-CN"): string {
  return decimalFormat(getDisplayLocale(language), 0, 0).format(Math.round(value));
}

export function formatMetricWholeNumber(value: string | number, options: { signed?: boolean } = {}, language: UiLanguage = "zh-CN"): string {
  const numericValue = Number(String(value).trim());

  if (!Number.isFinite(numericValue)) {
    return String(value);
  }

  const roundedValue = Math.round(numericValue);
  const formatted = decimalFormat(getDisplayLocale(language), 0, 0).format(Math.abs(roundedValue));

  if (options.signed && roundedValue > 0) {
    return `+${formatted}`;
  }

  if (roundedValue < 0) {
    return `-${formatted}`;
  }

  return formatted;
}
