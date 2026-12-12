import { createHash } from "crypto";
import { headers } from "next/headers";
import {
  checkRateLimit,
  isRateLimiterAvailable,
  RATE_LIMITS,
  type RateLimitConfig,
} from "@/lib/rate-limit";
import { normalizeVerificationCode } from "@/lib/certificates/security";

/**
 * Verification codes are short-lived bearer capabilities. Expiry is derived
 * from the immutable `issuedAt` timestamp already present on every certificate
 * model, so no schema migration is required and regeneration cannot silently
 * extend a code's lifetime.
 */
export const VERIFICATION_CODE_TTL_MS = 2 * 365 * 24 * 60 * 60 * 1000;

const fallbackBuckets = new Map<string, { windowStart: number; count: number }>();

function hashPart(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
}

async function requestClientId(): Promise<string> {
  try {
    const requestHeaders = await headers();
    // Deployment must overwrite these with a trusted proxy value; they are
    // only used as a rate-limit bucket key, never as an identity.
    const forwarded = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
    const realIp = requestHeaders.get("x-real-ip")?.trim();
    return forwarded || realIp || "unknown";
  } catch {
    return "unknown";
  }
}

function consumeLocal(key: string, config: RateLimitConfig): boolean {
  // Bound the fallback map so malformed traffic cannot grow memory forever.
  if (fallbackBuckets.size > 5000) fallbackBuckets.clear();

  const now = Date.now();
  const bucket = fallbackBuckets.get(key);
  if (!bucket || now - bucket.windowStart >= config.duration * 1000) {
    fallbackBuckets.set(key, { windowStart: now, count: 1 });
    return true;
  }
  if (bucket.count < config.points) {
    bucket.count += 1;
    return true;
  }
  return false;
}

async function consume(key: string, config: RateLimitConfig): Promise<boolean> {
  if (!(await isRateLimiterAvailable())) {
    return consumeLocal(key, config);
  }
  const { allowed } = await checkRateLimit(key, config);
  return allowed;
}

/**
 * Applies both per-client and per-code limits before any certificate table is
 * queried. Malformed input is still rate limited, but never reaches the DB.
 * Returns the normalized code when verification may proceed; `null` otherwise.
 */
export async function allowCertificateVerification(code: unknown): Promise<string | null> {
  const verificationCode = normalizeVerificationCode(code);
  const clientId = await requestClientId();
  const rawFingerprint = hashPart(
    typeof code === "string" ? code.slice(0, 256) : String(code).slice(0, 256),
  );
  const codeBucket = verificationCode ?? `invalid:${rawFingerprint}`;

  const clientAllowed = await consume(
    `certificateVerify:client:${hashPart(clientId)}`,
    RATE_LIMITS.CERTIFICATE_VERIFY_CLIENT,
  );
  if (!clientAllowed) return null;

  const codeAllowed = await consume(
    `certificateVerify:code:${hashPart(codeBucket)}`,
    RATE_LIMITS.CERTIFICATE_VERIFY_CODE,
  );
  if (!codeAllowed) return null;

  return verificationCode;
}

/** Prisma filter shared by all public verification lookups. */
export function activeVerificationWhere(verificationCode: string, now = new Date()) {
  return {
    verificationCode,
    issuedAt: {
      gte: new Date(now.getTime() - VERIFICATION_CODE_TTL_MS),
      lte: now,
    },
  } as const;
}
