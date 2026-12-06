import { z } from "zod";
import { BUSINESS_CURRENCIES, type BusinessCurrency } from "./business-currencies";

export type UsdExchangeRates = {
  date: string;
  rates: Record<BusinessCurrency, number>;
};

// Daily public rates; the second host is the provider's documented fallback.
// https://github.com/fawazahmed0/exchange-api
const RATE_URLS = [
  "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json",
  "https://latest.currency-api.pages.dev/v1/currencies/usd.min.json",
];

const ratesSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  usd: z.record(z.unknown()),
});

export function parseUsdExchangeRates(payload: unknown): UsdExchangeRates {
  const data = ratesSchema.parse(payload);
  const rates = {} as Record<BusinessCurrency, number>;

  for (const { code } of BUSINESS_CURRENCIES) {
    const rate = code === "USD" ? 1 : data.usd[code.toLowerCase()];
    if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
      throw new Error(`Missing exchange rate for ${code}`);
    }
    rates[code] = rate;
  }

  return { date: data.date, rates };
}

export async function fetchUsdExchangeRates(signal: AbortSignal): Promise<UsdExchangeRates> {
  for (const url of RATE_URLS) {
    signal.throwIfAborted();
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal.addEventListener("abort", cancel, { once: true });
    const timeout = setTimeout(cancel, 6000);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
      if (!response.ok) throw new Error("Exchange-rate request failed");
      return parseUsdExchangeRates(await response.json());
    } catch (error) {
      if (signal.aborted) throw error;
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
    }
  }

  throw new Error("Exchange rates are unavailable");
}

export function formatPlanMoney(amount: number, currency: BusinessCurrency, language: string): string {
  return new Intl.NumberFormat(language, {
    style: "currency",
    currency,
    currencyDisplay: "code",
  }).format(amount);
}
