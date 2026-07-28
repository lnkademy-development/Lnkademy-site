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
