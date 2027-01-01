import { createHash } from "node:crypto";
import { RateLimiterMemory, RateLimiterRedis } from "rate-limiter-flexible";
import Redis from "ioredis";

const redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: 3,
  enableOfflineQueue: false,
  lazyConnect: true,
});

let redisConnectPromise: Promise<void> | null = null;

function ensureRedisConnected(): Promise<void> {
  if (!redisConnectPromise) {
    redisConnectPromise = redis.connect().then(
      () => undefined,
      () => undefined
    );
  }
  return redisConnectPromise;
}

export interface RateLimitConfig {
  points: number;
  duration: number;
}

const limiters = new Map<string, RateLimiterRedis>();

/**
 * The in-process stand-in used when the shared store is unreachable. Each
 * process keeps its own budget, so several instances together allow more than
 * one would, but the alternative is failing every rate-limited action with a
 * 500 while Redis is down.
 */
const memoryLimiters = new Map<string, RateLimiterMemory>();
let warnedAboutFallback = false;

async function consumeInMemory(
  key: string,
  config: RateLimitConfig
): Promise<{ allowed: boolean; retryAfterMs: number }> {
  let limiter = memoryLimiters.get(key);
  if (!limiter) {
    limiter = new RateLimiterMemory({ points: config.points, duration: config.duration });
    memoryLimiters.set(key, limiter);
  }
  try {
    await limiter.consume(key);
    return { allowed: true, retryAfterMs: 0 };
  } catch (rejRes) {
    const retryAfterMs =
      rejRes instanceof Object && "msBeforeNext" in rejRes
        ? (rejRes as { msBeforeNext: number }).msBeforeNext
        : config.duration * 1000;
    return { allowed: false, retryAfterMs };
  }
}

function getLimiter(key: string, config: RateLimitConfig): RateLimiterRedis {
  let limiter = limiters.get(key);
  if (!limiter) {
    limiter = new RateLimiterRedis({
      storeClient: redis,
      keyPrefix: `rl:${key}`,
      points: config.points,
      duration: config.duration,
    });
    limiters.set(key, limiter);
  }
  return limiter;
}

export class RateLimitStoreUnavailableError extends Error {
  constructor(cause?: unknown) {
    super("RATE_LIMIT_STORE_UNAVAILABLE: the rate-limit store (Redis) is unreachable");
    this.name = "RateLimitStoreUnavailableError";
    this.cause = cause;
  }
}

function isConnectionFailure(error: unknown): boolean {
  const e = error as { code?: string; message?: string } | null;
  const code = String(e?.code ?? "");
  const message = String(e?.message ?? "");
  return (
    ["ECONNREFUSED", "ECONNRESET", "ENOTFOUND", "ETIMEDOUT", "NR_CLOSED"].includes(code) ||
    /ECONNREFUSED|ECONNRESET|ENOTFOUND|ETIMEDOUT|Connection is closed|Stream isn't writeable/i.test(message)
  );
}

export async function checkRateLimit(
  key: string,
  config: RateLimitConfig
): Promise<{ allowed: boolean; retryAfterMs: number }> {
  const limiter = getLimiter(key, config);
  try {
    await ensureRedisConnected();
    await limiter.consume(key);
    return { allowed: true, retryAfterMs: 0 };
  } catch (rejRes: unknown) {
    // A store that cannot be reached is not the same as a user who is over the
    // limit. Answering "too many attempts" here would hide an outage behind a
    // credential error, and throwing would turn every rate-limited action into
    // a 500, so the process keeps its own budget until the store is back.
    if (isConnectionFailure(rejRes)) {
      if (!warnedAboutFallback) {
        warnedAboutFallback = true;
        console.error(
          "[rate-limit] shared store unreachable; using the in-process limiter until it returns"
        );
      }
      return await consumeInMemory(key, config);
    }

    const retryAfterMs =
      rejRes instanceof Object && "msBeforeNext" in rejRes
        ? (rejRes as { msBeforeNext: number }).msBeforeNext
        : config.duration * 1000;
    return { allowed: false, retryAfterMs };
  }
}

/**
 * Probes whether the shared Redis-backed rate limiter is reachable. Callers
 * that cannot afford a hard block when Redis is down (e.g. AI chat) can ping
 * this first and fall back to a process-local limiter.
 */
export async function isRateLimiterAvailable(): Promise<boolean> {
  try {
    await ensureRedisConnected();
    await redis.ping();
    return true;
  } catch {
    return false;
  }
}

/**
 * Clears the consumption counter for a rate-limit key, using the same shared
 * connection that serves checkRateLimit. rate-limiter-flexible stores the
 * counter at `rl:<key>:<key>`.
 */
export async function resetRateLimitKey(key: string): Promise<void> {
  try {
    await ensureRedisConnected();
    await redis.del(`rl:${key}:${key}`);
  } catch (error) {
    console.error("[rate-limit] Failed to reset key:", error);
  }
}

/**
 * The account a sign-in attempt is aimed at, as a rate-limit key. Hashed, so
 * the store never holds a list of the site's email addresses.
 */
export function signInAccountKey(email: string): string {
  const normalized = email.trim().toLowerCase();
  const digest = createHash("sha256").update(normalized).digest("hex").slice(0, 32);
  return `signin-account:${digest}`;
}

export const RATE_LIMITS = {
  WATCH_PING: { points: 10, duration: 60 } as RateLimitConfig,
  ENROLL: { points: 5, duration: 60 } as RateLimitConfig,
  TOP_UP: { points: 3, duration: 60 } as RateLimitConfig,
  ADMIN_CREDIT: { points: 10, duration: 60 } as RateLimitConfig,
  PAYOUT: { points: 3, duration: 60 } as RateLimitConfig,
  HOMEPAGE_LAYOUT: { points: 5, duration: 60 } as RateLimitConfig,
  SIGN_UP: { points: 5, duration: 60 } as RateLimitConfig,
  SIGN_IN: { points: 10, duration: 60 } as RateLimitConfig,
  // One account, whatever address the attempts come from: 10 tries per 15
  // minutes. Cleared by a successful sign-in, and it expires on its own.
  SIGN_IN_ACCOUNT: { points: 10, duration: 900 } as RateLimitConfig,
  ADMIN_ACTION: { points: 10, duration: 60 } as RateLimitConfig,
  LEADERSHIP_ACTION: { points: 20, duration: 60 } as RateLimitConfig,
  ADVERTISING_PURCHASE: { points: 5, duration: 60 } as RateLimitConfig,
  NEWSLETTER_SUBSCRIBE: { points: 5, duration: 60 } as RateLimitConfig,
  HUB_ASSISTANT: { points: 12, duration: 60 } as RateLimitConfig,
  FORM_SUBMIT: { points: 10, duration: 60 } as RateLimitConfig,
  // Public pages that look several things up per request (certificate
  // verification, public profiles). Generous for a person, useless for a loop.
  PUBLIC_READ: { points: 60, duration: 60 } as RateLimitConfig,
  // Per-address ceilings behind the per-client ones: one address cannot be
  // flooded from a pool of clients, and a person filling a form twice an hour
  // never notices them.
  CONTACT_ADDRESS: { points: 5, duration: 3600 } as RateLimitConfig,
  NEWSLETTER_ADDRESS: { points: 3, duration: 3600 } as RateLimitConfig,
  FORM_SUBMIT_ADDRESS: { points: 5, duration: 3600 } as RateLimitConfig,
  QUIZ_SUBMIT: { points: 10, duration: 60 } as RateLimitConfig,
  QUIZ_REVIEW: { points: 20, duration: 60 } as RateLimitConfig,
  CODE_EXECUTION: { points: 10, duration: 60 } as RateLimitConfig,
  SENSITIVE: { points: 3, duration: 300 } as RateLimitConfig,
  AI_CHAT: { points: 30, duration: 60 } as RateLimitConfig,
} as const;
