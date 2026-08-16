const EGP_FORMATTER = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatPrice(amount: number): string {
  return `${EGP_FORMATTER.format(amount)} EGP`;
}

export function formatPriceRTL(amount: number): string {
  const formatted = formatPrice(amount);
  return `\u2066${formatted}\u2069`;
}

/**
 * Normalizes a payment-method transfer number for display. Fully-qualified
 * numbers (already starting with "+") are shown verbatim; local numbers are
 * prefixed with Egypt's +2 country code.
 */
export function formatTransferNumber(raw: string): string {
  const value = (raw ?? "").trim();
  if (!value) return "";
  if (value.startsWith("+")) return value;
  return `+2${value}`;
}
