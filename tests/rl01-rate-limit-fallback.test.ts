import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  consume: vi.fn(),
  connect: vi.fn(async () => undefined),
  ping: vi.fn(async () => "PONG"),
}));

vi.mock("ioredis", () => ({
  default: class {
    connect() {
      return mocks.connect();
    }
    ping() {
      return mocks.ping();
    }
    del() {
      return Promise.resolve(1);
    }
  },
}));

vi.mock("rate-limiter-flexible", () => ({
  RateLimiterRedis: class {
    consume(key: string) {
      return mocks.consume(key);
    }
  },
}));

import {
  LOCAL_RATE_LIMIT_MAX_KEYS,
  __getLocalRateLimitFallbackSize,
  __resetLocalRateLimitFallback,
  checkRateLimit,
  isRateLimiterAvailable,
  resetRateLimitKey,
} from "@/lib/rate-limit";

let errorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  mocks.consume.mockReset();
  mocks.connect.mockReset();
  mocks.connect.mockResolvedValue(undefined);
  mocks.ping.mockReset();
  mocks.ping.mockResolvedValue("PONG");
  errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
  __resetLocalRateLimitFallback();
});

afterEach(() => {
  errorSpy.mockRestore();
  vi.useRealTimers();
});

describe("RL-01 rate limiting distinguishes rejections from Redis outages", () => {
  it("returns the retry window when the limiter rejects", async () => {
    mocks.consume.mockRejectedValue({
      msBeforeNext: 4321,
      remainingPoints: 0,
    });

    await expect(
      checkRateLimit("reject-key", { points: 5, duration: 60 }),
    ).resolves.toEqual({ allowed: false, retryAfterMs: 4321 });
  });

  it("allows a request while the shared limiter is healthy", async () => {
    mocks.consume.mockResolvedValue({ remainingPoints: 4 });

    await expect(
      checkRateLimit("healthy-key", { points: 5, duration: 60 }),
    ).resolves.toEqual({ allowed: true, retryAfterMs: 0 });
  });

  it("falls back to a local window when Redis is unreachable", async () => {
    mocks.consume.mockRejectedValue(new Error("connect ECONNREFUSED"));
    const config = { points: 2, duration: 60 };

    await expect(checkRateLimit("outage-key", config)).resolves.toMatchObject({
      allowed: true,
    });
    await expect(checkRateLimit("outage-key", config)).resolves.toMatchObject({
      allowed: true,
    });
    const third = await checkRateLimit("outage-key", config);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterMs).toBeGreaterThan(0);
  });

  it("does not treat a generic error object as a rate-limit rejection", async () => {
    mocks.consume.mockRejectedValue({ message: "socket hang up" });

    const result = await checkRateLimit("generic-error-key", {
      points: 3,
      duration: 60,
    });
    expect(result.allowed).toBe(true);
  });

  it("reports shared limiter availability through ping", async () => {
    await expect(isRateLimiterAvailable()).resolves.toBe(true);

    mocks.ping.mockRejectedValueOnce(new Error("down"));
    await expect(isRateLimiterAvailable()).resolves.toBe(false);
  });
});

describe("RL-01 fallback memory is bounded and expires stale keys", () => {
  const outage = () => mocks.consume.mockRejectedValue(new Error("ECONNREFUSED"));

  it("expires a stale fallback window so a legitimately waiting client recovers", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    outage();
    const config = { points: 1, duration: 1 };

    await expect(checkRateLimit("expiry-key", config)).resolves.toMatchObject({
      allowed: true,
    });
    await expect(checkRateLimit("expiry-key", config)).resolves.toMatchObject({
      allowed: false,
    });

    vi.setSystemTime(new Date("2026-01-01T00:00:02.000Z"));
    await expect(checkRateLimit("expiry-key", config)).resolves.toMatchObject({
      allowed: true,
    });
  });

  it("never stores more than the strict maximum number of keys", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    outage();
    const config = { points: 1, duration: 60 };

    for (let i = 0; i < LOCAL_RATE_LIMIT_MAX_KEYS; i += 1) {
      await checkRateLimit(`capacity-key-${i}`, config);
    }
    expect(__getLocalRateLimitFallbackSize()).toBe(LOCAL_RATE_LIMIT_MAX_KEYS);

    // A brand-new key must still be admitted, evicting the least-recently-used
    // one instead of growing the map.
    await expect(checkRateLimit("capacity-key-new", config)).resolves.toMatchObject({
      allowed: true,
    });
    expect(__getLocalRateLimitFallbackSize()).toBe(LOCAL_RATE_LIMIT_MAX_KEYS);

    // The evicted key starts a fresh window even though its duration has not
    // elapsed. That proves eviction actually happened.
    await expect(checkRateLimit("capacity-key-0", config)).resolves.toMatchObject({
      allowed: true,
    });
    expect(__getLocalRateLimitFallbackSize()).toBe(LOCAL_RATE_LIMIT_MAX_KEYS);
  });

  it("prunes expired keys once the window has passed instead of retaining them", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    outage();
    const config = { points: 1, duration: 60 };

    for (let i = 0; i < LOCAL_RATE_LIMIT_MAX_KEYS; i += 1) {
      await checkRateLimit(`sweep-key-${i}`, config);
    }
    expect(__getLocalRateLimitFallbackSize()).toBe(LOCAL_RATE_LIMIT_MAX_KEYS);

    vi.setSystemTime(new Date("2026-01-01T00:02:00.000Z"));
    await checkRateLimit("sweep-key-new", config);

    // Every old window is expired, so only the new key remains.
    expect(__getLocalRateLimitFallbackSize()).toBe(1);
  });

  it("clears the fallback window when a key is explicitly reset", async () => {
    outage();
    const config = { points: 1, duration: 60 };

    await expect(checkRateLimit("reset-key", config)).resolves.toMatchObject({
      allowed: true,
    });
    await expect(checkRateLimit("reset-key", config)).resolves.toMatchObject({
      allowed: false,
    });

    await resetRateLimitKey("reset-key");

    await expect(checkRateLimit("reset-key", config)).resolves.toMatchObject({
      allowed: true,
    });
    expect(__getLocalRateLimitFallbackSize()).toBe(1);
  });
});
