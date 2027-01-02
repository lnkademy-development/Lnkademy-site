/**
 * What to show a person when a server action fails.
 *
 * In production Next redacts the message of an action that throws, so a
 * component that prints `error.message` can end up showing a framework string
 * instead of anything useful. This maps the codes our actions use onto copy the
 * app owns, and falls back to the caller's own wording rather than the raw
 * message. Prefix matching still works in development, where nothing is
 * redacted, so the same code reads well in both.
 */
export type ActionFailure = "rate-limited" | "insufficient-balance" | "unavailable" | "other";

export function classifyActionFailure(error: unknown): ActionFailure {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (/RATE_LIMITED|TOO_MANY_REQUESTS/i.test(message)) return "rate-limited";
  if (/INSUFFICIENT_BALANCE/i.test(message)) return "insufficient-balance";
  if (/UNAVAILABLE/i.test(message)) return "unavailable";
  return "other";
}

/** Copy for a failure, given the translations the caller already has. */
export function actionFailureMessage(
  error: unknown,
  copy: {
    rateLimited?: string;
    insufficientBalance?: string;
    unavailable?: string;
    fallback: string;
  }
): string {
  switch (classifyActionFailure(error)) {
    case "rate-limited":
      return copy.rateLimited ?? copy.fallback;
    case "insufficient-balance":
      return copy.insufficientBalance ?? copy.fallback;
    case "unavailable":
      return copy.unavailable ?? copy.fallback;
    default:
      return copy.fallback;
  }
}
