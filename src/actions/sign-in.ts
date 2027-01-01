"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import {
  checkRateLimit,
  resetRateLimitKey,
  signInAccountKey,
  RATE_LIMITS,
  RateLimitStoreUnavailableError,
} from "@/lib/rate-limit";

/**
 * Signing in with a password goes through here rather than straight from the
 * browser to Better Auth, so that one account has its own budget of attempts.
 * The per-address limit that Better Auth applies to /sign-in/email is kept and
 * checked here too, because this path never hits that route.
 */

export type SignInResult =
  | { status: "ok" }
  | {
      status: "error";
      code: "INVALID" | "LOCKED" | "RATE_LIMITED" | "UNVERIFIED" | "UNAVAILABLE" | "GENERIC";
      message: string;
    };

/** Same reasoning as the route rule: an address cannot be read, so the bucket is shared. */
async function clientAddress(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip") || "unknown";
}

function minutesFrom(ms: number): number {
  return Math.max(1, Math.ceil(ms / 60000));
}

export async function signInWithPassword(input: {
  email: string;
  password: string;
}): Promise<SignInResult> {
  const email = typeof input?.email === "string" ? input.email.trim() : "";
  const password = typeof input?.password === "string" ? input.password : "";

  // Nothing to check against, and saying why would be a worse answer than the
  // one a real address gets.
  if (!email || !password) {
    return { status: "error", code: "INVALID", message: "Invalid email or password" };
  }

  const accountKey = signInAccountKey(email);
  let accountAllowed = true;
  let accountRetryAfterMs = 0;
  let addressAllowed = true;
  let addressRetryAfterMs = 0;

  try {
    ({ allowed: addressAllowed, retryAfterMs: addressRetryAfterMs } = await checkRateLimit(
      `signin:${await clientAddress()}`,
      RATE_LIMITS.SIGN_IN
    ));
    if (addressAllowed) {
      ({ allowed: accountAllowed, retryAfterMs: accountRetryAfterMs } = await checkRateLimit(
        accountKey,
        RATE_LIMITS.SIGN_IN_ACCOUNT
      ));
    }
  } catch (error) {
    if (error instanceof RateLimitStoreUnavailableError) {
      // A store that cannot be reached is not a user who is over the limit.
      return {
        status: "error",
        code: "UNAVAILABLE",
        message: "Sign-in is temporarily unavailable. Please try again in a moment.",
      };
    }
    throw error;
  }

  if (!addressAllowed) {
    return {
      status: "error",
      code: "RATE_LIMITED",
      message: `Too many sign-in attempts. Please wait ${minutesFrom(addressRetryAfterMs)} minute${
        minutesFrom(addressRetryAfterMs) === 1 ? "" : "s"
      } and try again.`,
    };
  }

  // Identical wording whether or not this address has an account here.
  if (!accountAllowed) {
    const minutes = minutesFrom(accountRetryAfterMs);
    return {
      status: "error",
      code: "LOCKED",
      message: `Too many sign-in attempts for this account. Try again in ${minutes} minute${
        minutes === 1 ? "" : "s"
      }.`,
    };
  }

  try {
    await auth.api.signInEmail({
      body: { email, password },
      headers: await headers(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/email_not_verified|email not verified/i.test(message)) {
      return { status: "error", code: "UNVERIFIED", message: "email_not_verified" };
    }
    if (/ACCOUNT_BANNED/.test(message)) {
      const reason = message.split("ACCOUNT_BANNED:")[1]?.trim();
      return {
        status: "error",
        code: "INVALID",
        message: reason ? `This account is suspended: ${reason}` : "This account is suspended.",
      };
    }
    if (/ACCOUNT_DELETED/.test(message)) {
      return { status: "error", code: "INVALID", message: "Invalid email or password" };
    }
    if (/SIGN_IN_UNAVAILABLE|RATE_LIMITED|TOO_MANY_REQUESTS/i.test(message)) {
      return {
        status: "error",
        code: "RATE_LIMITED",
        message: "Too many sign-in attempts. Please wait a minute and try again.",
      };
    }
    return { status: "error", code: "INVALID", message: "Invalid email or password" };
  }

  // It worked, so the account budget has served its purpose.
  await resetRateLimitKey(accountKey);
  return { status: "ok" };
}
