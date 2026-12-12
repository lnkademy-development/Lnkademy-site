const SAFE_ID = "[A-Za-z0-9_-]{1,64}";
const LOGO_EXT = "(?:png|jpe?g|webp)";

const CERTIFICATE_LOGO_KEY_PATTERNS = [
  new RegExp(`^certificates/logos/lnkademy-platform\\.${LOGO_EXT}$`),
  new RegExp(
    `^certificates/logos/instructors/${SAFE_ID}/(?:course|diploma)/${SAFE_ID}\\.${LOGO_EXT}$`,
  ),
];

/** Prisma throws P2002 when a database uniqueness constraint is violated. */
export function isPrismaUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: string }).code === "P2002"
  );
}

/**
 * Verification codes are bearer capabilities generated as 12 uppercase hex
 * characters. Reject every other shape before querying any certificate table
 * and normalize case consistently.
 */
export function normalizeVerificationCode(code: unknown): string | null {
  if (typeof code !== "string") return null;
  const normalized = code.trim().toUpperCase();
  return /^[A-F0-9]{12}$/.test(normalized) ? normalized : null;
}

export function isSafeDbId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value);
}

/**
 * Certificate logos are read from storage during server-side PDF generation.
 * Only keys produced by the platform/instructor logo endpoints may be read;
 * this blocks traversal and arbitrary storage reads from user-controlled keys.
 */
export function isSafeCertificateLogoKey(key: unknown): key is string {
  return (
    typeof key === "string" &&
    key.length <= 256 &&
    !key.includes("..") &&
    CERTIFICATE_LOGO_KEY_PATTERNS.some((pattern) => pattern.test(key))
  );
}

/** Strip control characters and bound user-controlled text before rendering. */
export function sanitizePdfText(value: unknown, maxLength = 240): string {
  if (value === null || value === undefined) return "";
  const raw = typeof value === "string" ? value : String(value);
  return raw
    .replace(/[<>\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}
