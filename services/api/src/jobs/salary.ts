import type { Country } from "@job-applier/shared";

// Rough static FX to normalize salaries to USD for the "premium" threshold.
// In production this would come from a live FX feed; static is fine for filtering.
const TO_USD: Record<string, number> = {
  USD: 1,
  GBP: 1.27,
  CAD: 0.73,
  EUR: 1.08,
};

const COUNTRY_CURRENCY: Record<Country, string> = {
  US: "USD",
  GB: "GBP",
  CA: "CAD",
};

export function toUsd(amount: number | undefined, currency: string): number | undefined {
  if (amount === undefined || amount === null) return undefined;
  const rate = TO_USD[currency.toUpperCase()] ?? 1;
  return Math.round(amount * rate);
}

export function countryCurrency(country: Country): string {
  return COUNTRY_CURRENCY[country] ?? "USD";
}
