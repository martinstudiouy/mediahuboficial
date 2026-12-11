/** Precios de los planes pagos. La moneda se elige con MERCADOPAGO_CURRENCY (UYU por defecto). */
export type PaidPlan = "premium" | "pro";
export type Interval = "month" | "year";

export const PRICES: Record<string, Record<PaidPlan, Record<Interval, number>>> = {
  UYU: { premium: { month: 320, year: 3200 }, pro: { month: 800, year: 8000 } },
  USD: { premium: { month: 8, year: 80 }, pro: { month: 20, year: 200 } },
};

export function priceFor(currency: string, plan: PaidPlan, interval: Interval): number {
  return (PRICES[currency] ?? PRICES.UYU)[plan][interval];
}

export const isPaidPlan = (p: unknown): p is PaidPlan => p === "premium" || p === "pro";
export const isInterval = (i: unknown): i is Interval => i === "month" || i === "year";
