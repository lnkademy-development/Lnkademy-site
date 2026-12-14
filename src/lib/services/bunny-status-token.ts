import { createHmac, timingSafeEqual } from "node:crypto";

export const BUNNY_STATUS_TOKEN_PURPOSE = "bunny_status";
const DEFAULT_TTL_SECONDS = 6 * 60 * 60; // 6 hours: covers encoding + polling window

export type BunnyStatusTokenPayload = {
  vid: string;
  cid: string;
  uid: string;
  purpose: typeof BUNNY_STATUS_TOKEN_PURPOSE;
  exp: number; // unix seconds
};

function getSigningSecret(): string {
  const secret = process.env.STORAGE_SIGNING_SECRET ?? process.env.BETTER_AUTH_SECRET;
  if (!secret) {
    throw new Error("Bunny status signing secret is not configured");
  }
  return secret;
}

function signPayload(payloadB64: string): string {
  // Domain separation prevents cross-protocol token reuse.
  return createHmac("sha256", getSigningSecret())
    .update(`lnkademy.bunny-status.v1.${payloadB64}`)
    .digest("base64url");
}

export function signBunnyStatusToken(input: {
  videoId: string;
  courseId: string;
  uploaderUserId: string;
  ttlSeconds?: number;
  nowMs?: number;
}): string {
  const payload: BunnyStatusTokenPayload = {
    vid: input.videoId,
    cid: input.courseId,
    uid: input.uploaderUserId,
    purpose: BUNNY_STATUS_TOKEN_PURPOSE,
    exp: Math.floor((input.nowMs ?? Date.now()) / 1000) + (input.ttlSeconds ?? DEFAULT_TTL_SECONDS),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export type VerifyBunnyStatusTokenResult =
  | { ok: true; payload: BunnyStatusTokenPayload }
  | { ok: false; error: "INVALID_TOKEN" | "EXPIRED_TOKEN" | "INVALID_SIGNATURE" | "INVALID_PAYLOAD" };

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isPayload(value: unknown): value is BunnyStatusTokenPayload {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    isNonEmptyString(v.vid) &&
    isNonEmptyString(v.cid) &&
    isNonEmptyString(v.uid) &&
    v.purpose === BUNNY_STATUS_TOKEN_PURPOSE &&
    typeof v.exp === "number" &&
    Number.isFinite(v.exp) &&
    Number.isInteger(v.exp) &&
    v.exp > 0
  );
}

export function verifyBunnyStatusToken(
  token: string,
  nowMs = Date.now(),
): VerifyBunnyStatusTokenResult {
  if (typeof token !== "string" || token.length === 0 || token.length > 4096) {
    return { ok: false, error: "INVALID_TOKEN" };
  }
  const dot = token.lastIndexOf(".");
  if (dot <= 0 || dot === token.length - 1) return { ok: false, error: "INVALID_TOKEN" };

  const payloadB64 = token.slice(0, dot);
  const sig = token.slice(dot + 1);

  let expected: string;
  try {
    expected = signPayload(payloadB64);
  } catch {
    return { ok: false, error: "INVALID_TOKEN" };
  }

  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, error: "INVALID_SIGNATURE" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return { ok: false, error: "INVALID_PAYLOAD" };
  }
  if (!isPayload(parsed)) return { ok: false, error: "INVALID_PAYLOAD" };

  const nowSec = Math.floor(nowMs / 1000);
  if (parsed.exp <= nowSec) return { ok: false, error: "EXPIRED_TOKEN" };

  return { ok: true, payload: parsed };
}

export function isPlausibleBunnyVideoId(videoId: string): boolean {
  // Bunny IDs are opaque GUID-like strings in practice; do not over-constrain.
  // Reject empty/oversized/unsafe values to avoid junk reaching the upstream API.
  return typeof videoId === "string" && videoId.length >= 1 && videoId.length <= 128 && /^[A-Za-z0-9_-]+$/.test(videoId);
}
