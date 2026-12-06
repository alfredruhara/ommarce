import type { TranslationKey } from "./language-context";

export const BUSINESS_CURRENCIES = [
  { code: "USD", label: "currencyUsDollar" },
  { code: "EUR", label: "currencyEuro" },
  { code: "RWF", label: "currencyRwandanFranc" },
  { code: "BIF", label: "currencyBurundianFranc" },
  { code: "KES", label: "currencyKenyanShilling" },
  { code: "TZS", label: "currencyTanzanianShilling" },
  { code: "UGX", label: "currencyUgandanShilling" },
  { code: "ETB", label: "currencyEthiopianBirr" },
  { code: "CDF", label: "currencyCongoleseFranc" },
] as const satisfies readonly { code: string; label: TranslationKey }[];

export type BusinessCurrency = (typeof BUSINESS_CURRENCIES)[number]["code"];

export function isBusinessCurrency(value: unknown): value is BusinessCurrency {
  return BUSINESS_CURRENCIES.some((currency) => currency.code === value);
}
