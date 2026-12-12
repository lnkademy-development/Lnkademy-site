import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

const INVALID_TOKEN = {
  code: "INVALID_TOKEN",
  message: "This password reset link is invalid or has expired.",
} as const;

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}

function noStore(status: number, body: unknown, headers?: HeadersInit) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
}

/**
 * Enforce reset-token expiry before delegating to Better Auth.
 *
 * Better Auth 1.6.23 validates the token's expiry in its GET callback route but
 * the POST /reset-password endpoint only consumes the verification row. A
 * direct POST with an old token would otherwise still reset the password. This
 * route is more specific than the catch-all auth handler, so every browser
 * request to POST /api/auth/reset-password passes through here first.
 */
export async function POST(request: Request) {
  const { allowed, retryAfterMs } = await checkRateLimit(
    `password-reset-submit:${clientIp(request)}`,
    RATE_LIMITS.PASSWORD_RESET_SUBMIT
  );
  if (!allowed) {
    return noStore(
      429,
      {
        code: "TOO_MANY_REQUESTS",
        message: "Too many password reset attempts. Please wait.",
      },
      { "Retry-After": String(Math.max(1, Math.ceil(retryAfterMs / 1000))) }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return noStore(400, INVALID_TOKEN);
  }

  const token =
    typeof body === "object" && body !== null && "token" in body
      ? (body as { token?: unknown }).token
      : undefined;
  const queryToken = new URL(request.url).searchParams.get("token");
  const resolvedToken =
    typeof token === "string" && token.length > 0 ? token : queryToken;
  const newPassword =
    typeof body === "object" && body !== null && "newPassword" in body
      ? (body as { newPassword?: unknown }).newPassword
      : undefined;

  if (!resolvedToken) {
    return noStore(400, INVALID_TOKEN);
  }
  if (typeof newPassword !== "string" || newPassword.length === 0) {
    return noStore(400, INVALID_TOKEN);
  }

  const identifier = `reset-password:${resolvedToken}`;
  const verification = await db.verification.findFirst({
    where: { identifier },
    select: { id: true, expiresAt: true },
  });

  if (!verification || verification.expiresAt.getTime() <= Date.now()) {
    if (verification) {
      await db.verification.deleteMany({ where: { identifier } });
    }
    return noStore(400, INVALID_TOKEN);
  }

  try {
    await auth.api.resetPassword({
      body: { token: resolvedToken, newPassword },
    });
  } catch {
    // Never echo the token or Better Auth's internal error details.
    return noStore(400, INVALID_TOKEN);
  }

  return noStore(200, { status: true });
}
