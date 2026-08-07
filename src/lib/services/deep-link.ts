import { createHmac, timingSafeEqual, randomBytes } from "crypto";

/**
 * Signed, short-lived deep-link tokens for partner hand-offs.
 *
 * The URL carries ONLY the opaque token — never instructor name/email or any
 * other sensitive request data. The token is an HMAC-signed, base64url payload
 * of `{ requestId, exp, nonce }`; the recipient resolves the real data
 * server-side via `/api/partner-deep-link/[token]`.
 *
 * The signature is derived from the same secret better-auth uses, matching the
 * "short-lived signed URL" spirit of the existing storage-token pattern while
 * being genuinely unforgeable (HMAC-SHA256 + timing-safe compare).
 */

export interface PartnerDeepLinkToken {
  token: string;
  expiresAt: Date;
}

const DEFAULT_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

function signingSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) {
    throw new Error("BETTER_AUTH_SECRET is required to sign partner deep links");
  }
  return secret;
}

function sign(payload: string): string {
  return createHmac("sha256", signingSecret()).update(payload).digest("base64url");
}

/** Mint a signed token for a request. The token itself is opaque (no request data readable). */
export function createPartnerDeepLinkToken(
  requestId: string,
  expiresInSeconds: number = DEFAULT_TTL_SECONDS,
): PartnerDeepLinkToken {
  const payload = {
    requestId,
    exp: Date.now() + expiresInSeconds * 1000,
    nonce: randomBytes(16).toString("base64url"),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = sign(encoded);
  return {
    token: `${encoded}.${sig}`,
    expiresAt: new Date(payload.exp),
  };
}

export interface PartnerDeepLinkPayload {
  requestId: string;
  exp: number;
}

/** Verify a token's signature and expiry. Returns the request id when valid. */
export function verifyPartnerDeepLinkToken(token: string): { ok: true; requestId: string } | { ok: false } {
  const dot = token.lastIndexOf(".");
  if (dot <= 0 || dot === token.length - 1) return { ok: false };
  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);

  const expected = sign(encoded);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return { ok: false };
  }

  let payload: PartnerDeepLinkPayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf-8")) as PartnerDeepLinkPayload;
  } catch {
    return { ok: false };
  }

  if (!payload?.requestId || typeof payload.exp !== "number" || payload.exp < Date.now()) {
    return { ok: false };
  }

  return { ok: true, requestId: payload.requestId };
}

/** Stored hash used to bind a minted token to a request row (so one token per request). */
export function hashPartnerDeepLinkToken(token: string): string {
  return createHmac("sha256", signingSecret()).update(`deeplink:${token}`).digest("hex");
}
