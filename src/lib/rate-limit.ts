import { RateLimiterRedis } from "rate-limiter-flexible";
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

/**
 * Process-local fallback used only when Redis is unreachable. It preserves the
 * per-instance rate limit instead of either (a) blocking every user while the
 * shared store is down or (b) failing fully open. Multi-instance deployments
 * still get the shared limiter once Redis recovers.
 *
 * The fallback is deliberately bounded: an attacker cannot grow process memory
 * without limit by sending traffic with unique keys during a Redis outage.
 * Expired windows are swept periodically (and whenever the map reaches
 * capacity), and a full map evicts its least-recently-used entry.
 */
export const LOCAL_RATE_LIMIT_MAX_KEYS = 10_000;
const LOCAL_SWEEP_INTERVAL = 64;

const localWindows = new Map<string, { count: number; resetAt: number }>();
let localSweepTick = 0;

function pruneExpiredLocalWindows(now: number): void {
  for (const [key, window] of localWindows) {
    if (window.resetAt <= now) localWindows.delete(key);
  }
}

function evictOldestLocalWindow(): void {
  const oldest = localWindows.keys().next();
  if (!oldest.done) localWindows.delete(oldest.value);
}

/**
 * Test-only helpers. They are used by the deterministic RL-01 regression tests
 * to assert capacity and expiry without relying on timing or process restarts.
 */
export function __resetLocalRateLimitFallback(): void {
  localWindows.clear();
  localSweepTick = 0;
}

export function __getLocalRateLimitFallbackSize(): number {
  return localWindows.size;
}

function consumeLocalLimit(
  key: string,
  config: RateLimitConfig,
): { allowed: boolean; retryAfterMs: number } {
  const now = Date.now();

  localSweepTick += 1;
  if (
    localSweepTick % LOCAL_SWEEP_INTERVAL === 0 ||
    localWindows.size >= LOCAL_RATE_LIMIT_MAX_KEYS
  ) {
    pruneExpiredLocalWindows(now);
  }

  const current = localWindows.get(key);
  if (!current || current.resetAt <= now) {
    if (current) localWindows.delete(key);

    // Strict cap: prune first, then evict the least-recently-used live window
    // if the map is still full. New keys always get a slot.
    while (localWindows.size >= LOCAL_RATE_LIMIT_MAX_KEYS) {
      evictOldestLocalWindow();
    }

    localWindows.set(key, {
      count: 1,
      resetAt: now + config.duration * 1000,
    });
    return { allowed: true, retryAfterMs: 0 };
  }

  if (current.count >= config.points) {
    return { allowed: false, retryAfterMs: current.resetAt - now };
  }

  current.count += 1;
  // Refresh insertion order so eviction is least-recently-used rather than
  // first-inserted.
  localWindows.delete(key);
  localWindows.set(key, current);
  return { allowed: true, retryAfterMs: 0 };
}

/**
 * rate-limiter-flexible rejects with a RateLimiterRes carrying both
 * `remainingPoints` and `msBeforeNext`. Anything else is an infrastructure
 * error (Redis down, TLS failure, etc.).
 */
function isRateLimitRejection(
  value: unknown,
): value is { msBeforeNext: number; remainingPoints: number } {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { msBeforeNext?: unknown }).msBeforeNext === "number" &&
    typeof (value as { remainingPoints?: unknown }).remainingPoints === "number"
  );
}

/**
 * Build the Redis-backed limiter for this call. Limiters are intentionally not
 * cached per key: keys include client-derived values (IPs, user ids), so a
 * process-local cache would itself grow without bound under abusive traffic.
 * The limiter's counter lives in Redis (`rl:<key>:<key>`), not in this object.
 */
function getLimiter(key: string, config: RateLimitConfig): RateLimiterRedis {
  return new RateLimiterRedis({
    storeClient: redis,
    keyPrefix: `rl:${key}`,
    points: config.points,
    duration: config.duration,
  });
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
    if (isRateLimitRejection(rejRes)) {
      return { allowed: false, retryAfterMs: rejRes.msBeforeNext };
    }

    // Infrastructure failure, not a rate-limit rejection. Do not lock users
    // out of sign-in because Redis is down; fall back to a local window.
    console.error(
      "[rate-limit] shared limiter unavailable; using local fallback",
    );
    return consumeLocalLimit(key, config);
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
  // Drop the fallback window too, otherwise a reset would not take effect
  // until the process-local window expires during a Redis outage.
  localWindows.delete(key);
  try {
    await ensureRedisConnected();
    await redis.del(`rl:${key}:${key}`);
  } catch (error) {
    console.error("[rate-limit] Failed to reset key:", error);
  }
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
  ADMIN_ACTION: { points: 10, duration: 60 } as RateLimitConfig,
  LEADERSHIP_ACTION: { points: 20, duration: 60 } as RateLimitConfig,
  ADVERTISING_PURCHASE: { points: 5, duration: 60 } as RateLimitConfig,
  NEWSLETTER_SUBSCRIBE: { points: 5, duration: 60 } as RateLimitConfig,
  HUB_ASSISTANT: { points: 12, duration: 60 } as RateLimitConfig,
  FORM_SUBMIT: { points: 10, duration: 60 } as RateLimitConfig,
  QUIZ_SUBMIT: { points: 10, duration: 60 } as RateLimitConfig,
  QUIZ_REVIEW: { points: 20, duration: 60 } as RateLimitConfig,
  CODE_EXECUTION: { points: 10, duration: 60 } as RateLimitConfig,
  CERTIFICATE_VERIFY_CLIENT: { points: 60, duration: 300 } as RateLimitConfig,
  CERTIFICATE_VERIFY_CODE: { points: 12, duration: 300 } as RateLimitConfig,
  SENSITIVE: { points: 3, duration: 300 } as RateLimitConfig,
  PASSWORD_RESET_REQUEST: { points: 5, duration: 900 } as RateLimitConfig,
  PASSWORD_RESET_SUBMIT: { points: 10, duration: 900 } as RateLimitConfig,
  AI_CHAT: { points: 30, duration: 60 } as RateLimitConfig,
  BUNNY_STATUS_POLL: { points: 30, duration: 60 } as RateLimitConfig,
} as const;
