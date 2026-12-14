const MAX_SAFE_CENTS = Number.MAX_SAFE_INTEGER;

export function assertNonNegativeCents(value: number, field = "Amount"): number {
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_SAFE_CENTS) {
    throw new Error(`${field} must be a non-negative safe integer in cents.`);
  }
  return value;
}

export function toCents(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Amount must be a finite, non-negative number.");
  }
  const cents = Math.round((amount + Number.EPSILON) * 100);
  return assertNonNegativeCents(cents);
}

export function fromCents(cents: number): number {
  return assertNonNegativeCents(cents) / 100;
}

export function formatZar(cents: number, locale = "en-ZA"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "ZAR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(fromCents(cents));
}

export function sumCents(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + assertNonNegativeCents(value), 0);
}

export function calculatePercentage(partCents: number, totalCents: number): number {
  assertNonNegativeCents(partCents, "Part");
  assertNonNegativeCents(totalCents, "Total");
  return totalCents === 0 ? 0 : (partCents / totalCents) * 100;
}
