import Redis from "ioredis";
import { db } from "./db";
import { storage } from "./storage";

/**
 * Dependency checks behind /api/health.
 *
 * The rule here is that a check has to be able to fail. A health endpoint that
 * returns ok because the process is running is worse than none: a load balancer
 * keeps sending traffic to an instance that cannot serve it, and nobody looks.
 *
 * Every check is bounded, and no check ever puts a connection string, host,
 * bucket name or credential into the response: failures are reported as a fixed
 * phrase, with the detail left in the server log where operators can see it.
 */

export type CheckStatus = "ok" | "error";

export interface HealthCheckResult {
  status: CheckStatus;
  latencyMs: number;
  /** Fixed, safe description of a failure. Never an error message from a driver. */
  detail?: string;
}

export interface HealthReport {
  httpStatus: number;
  body: {
    status: "ok" | "degraded" | "error";
    service: string;
    timestamp: string;
    uptimeSeconds: number;
    checks: {
      database: HealthCheckResult;
      redis: HealthCheckResult;
      storage: HealthCheckResult & { driver: string };
    };
  };
}

/** Upper bound for a single dependency check, so the endpoint always answers. */
const CHECK_TIMEOUT_MS = 2500;

function withTimeout<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${what} timed out`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

async function checkDatabase(): Promise<HealthCheckResult> {
  const startedAt = Date.now();
  try {
    await withTimeout(db.$queryRaw`SELECT 1`, CHECK_TIMEOUT_MS, "database");
    return { status: "ok", latencyMs: Date.now() - startedAt };
  } catch (error) {
    // Prisma's message can contain the connection string, so it is logged here
    // and replaced by a fixed phrase in the response.
    console.error("[health] database check failed:", error);
    return {
      status: "error",
      latencyMs: Date.now() - startedAt,
      detail: "database did not answer a SELECT 1",
    };
  }
}

let redisClient: Redis | null = null;

function getRedisClient(): Redis {
  if (!redisClient) {
    redisClient = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      connectTimeout: CHECK_TIMEOUT_MS,
      // One attempt per health check: a probe must not pile up reconnect loops.
      retryStrategy: () => null,
    });
    // Errors are handled by the check itself; without a listener ioredis would
    // surface them as unhandled events.
    redisClient.on("error", () => undefined);
  }
  return redisClient;
}

async function checkRedis(): Promise<HealthCheckResult> {
  const startedAt = Date.now();
  try {
    let client = getRedisClient();
    if (client.status === "end") {
      redisClient = null;
      client = getRedisClient();
    }
    if (client.status === "wait") {
      await client.connect();
    }
    const reply = await withTimeout(client.ping(), CHECK_TIMEOUT_MS, "redis");
    if (reply !== "PONG") {
      throw new Error(`unexpected PING reply: ${reply}`);
    }
    return { status: "ok", latencyMs: Date.now() - startedAt };
  } catch (error) {
    console.error("[health] redis check failed:", error);
    // Drop the dead socket so the next probe starts clean.
    try {
      redisClient?.disconnect();
    } catch {
      // ignore
    }
    redisClient = null;
    return {
      status: "error",
      latencyMs: Date.now() - startedAt,
      detail: "redis did not answer PING",
    };
  }
}

async function checkStorage(): Promise<HealthCheckResult & { driver: string }> {
  const startedAt = Date.now();
  let driver = "unknown";
  try {
    driver = storage.kind;
  } catch {
    // resolveStorageDriver() throws on a bad STORAGE_DRIVER; that is a failure too.
  }
  try {
    await withTimeout(storage.healthCheck(), CHECK_TIMEOUT_MS, "storage");
    return { status: "ok", latencyMs: Date.now() - startedAt, driver };
  } catch (error) {
    console.error("[health] storage check failed:", error);
    return {
      status: "error",
      latencyMs: Date.now() - startedAt,
      driver,
      detail: "storage backend rejected a probe request",
    };
  }
}

/**
 * Run every check and decide the verdict.
 *
 * Database and Redis are required: without the database nothing renders, and
 * without Redis every sign-in and enrollment is refused by the rate limiter and
 * the queues stop. Storage is degraded rather than fatal: pages still serve, but
 * uploads (top-up proofs, certificates) fail, so the instance should not be
 * treated as fully healthy.
 */
export async function runHealthChecks(): Promise<HealthReport> {
  const [database, redis, storageCheck] = await Promise.all([
    checkDatabase(),
    checkRedis(),
    checkStorage(),
  ]);

  const requiredDown = database.status === "error" || redis.status === "error";
  const degraded = !requiredDown && storageCheck.status === "error";

  return {
    httpStatus: requiredDown ? 503 : 200,
    body: {
      status: requiredDown ? "error" : degraded ? "degraded" : "ok",
      service: "lnkademy",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      checks: { database, redis, storage: storageCheck },
    },
  };
}
