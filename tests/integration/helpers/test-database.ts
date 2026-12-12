/**
 * Safety and setup helpers for real-PostgreSQL integration tests.
 *
 * These tests only ever run when TEST_DATABASE_URL is explicitly provided and
 * points at a loopback host with a database whose name contains "test". That
 * makes it impossible to accidentally point them at Neon or any production
 * database through DATABASE_URL/DIRECT_URL.
 */

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function getSafeTestDatabaseUrl(): string | null {
  const raw = process.env.TEST_DATABASE_URL?.trim();
  if (!raw) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("TEST_DATABASE_URL is not a valid URL");
  }

  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
    throw new Error("TEST_DATABASE_URL must use the postgres:// scheme");
  }

  const host = url.hostname.toLowerCase();
  if (!LOOPBACK_HOSTS.has(host)) {
    throw new Error(
      `Refusing to run integration tests against non-loopback host "${host}". ` +
        "Set TEST_DATABASE_URL to an isolated local/test PostgreSQL instance."
    );
  }

  const database = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
  if (!/test/i.test(database)) {
    throw new Error(
      `Refusing to run integration tests against database "${database}". ` +
        'The isolated test database name must contain "test".'
    );
  }

  return raw;
}

/**
 * Point the application's own client/auth modules at the isolated test
 * database before they are dynamically imported. Redis is pointed at a closed
 * port so rate limiting deterministically exercises the local fallback.
 */
export function applyTestDatabaseEnvironment(url: string): void {
  process.env.DATABASE_URL = url;
  process.env.DIRECT_URL = url;
  process.env.SHADOW_DATABASE_URL = url;
  process.env.TEST_DATABASE_URL = url;
  process.env.REDIS_URL = "redis://127.0.0.1:6399";
  process.env.BETTER_AUTH_SECRET =
    "integration-test-only-secret-0123456789abcdef";
  process.env.BETTER_AUTH_URL = "http://localhost:3000";
  process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
}

type ExecutableDb = {
  $executeRawUnsafe(query: string, ...values: unknown[]): Promise<number>;
};

/**
 * Clear only the isolated test database. TRUNCATE ... CASCADE from "User"
 * reaches every user-owned domain table (wallets, ledger entries, courses,
 * enrollments, sessions, accounts) without schema duplication in the tests.
 */
export async function resetTestDatabase(db: ExecutableDb): Promise<void> {
  await db.$executeRawUnsafe(
    'TRUNCATE TABLE "User", "Verification", "Category", "PlatformSetting" RESTART IDENTITY CASCADE'
  );
}

export function uniqueTestId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}
