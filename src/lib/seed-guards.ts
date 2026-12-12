/**
 * Fail-closed guards for database seeding and privileged bootstrap utilities.
 *
 * These helpers are deliberately dependency-free so they can be unit-tested
 * and reused by both `prisma/*` and `scripts/*` entrypoints without touching a
 * database.
 */

export const DEV_SEED_OPT_IN = "ALLOW_DEV_SEED";
export const ADMIN_BOOTSTRAP_OPT_IN = "ALLOW_ADMIN_BOOTSTRAP";
export const PLATFORM_ACCOUNT_BOOTSTRAP_OPT_IN = "PLATFORM_ACCOUNT_BOOTSTRAP";
export const DEMO_ACCOUNT_PASSWORD_ENV = "DEMO_ACCOUNT_PASSWORD";
export const MIN_BOOTSTRAP_PASSWORD_LENGTH = 16;

export type SeedEnvironment = Record<string, string | undefined>;

export class SeedSafetyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SeedSafetyError";
  }
}

export function isProductionEnvironment(env: SeedEnvironment = process.env): boolean {
  return env.NODE_ENV === "production" || env.VERCEL_ENV === "production";
}

/**
 * Only loopback/local hosts are considered safe for demo data. Anything else
 * (managed Postgres, staging, production) must be treated as non-local.
 */
export function isLocalDatabaseUrl(databaseUrl?: string): boolean {
  if (!databaseUrl) return false;
  try {
    const { hostname } = new URL(databaseUrl);
    const host = hostname.toLowerCase();
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "[::1]" ||
      host.endsWith(".localhost") ||
      host === "host.docker.internal"
    );
  } catch {
    return false;
  }
}

export function assertLocalDatabaseUrl(databaseUrl?: string): void {
  if (!isLocalDatabaseUrl(databaseUrl)) {
    throw new SeedSafetyError(
      "Refusing to run development/demo seeding against a non-local DATABASE_URL. " +
        "Point DATABASE_URL at localhost for development seeding."
    );
  }
}

/**
 * Development/demo seeds must never run in production, must be explicitly
 * opted into, and must target a local database.
 */
export function assertDevelopmentSeedEnvironment(
  env: SeedEnvironment = process.env
): void {
  if (isProductionEnvironment(env)) {
    throw new SeedSafetyError(
      "Refusing to run development/demo seeding in a production environment " +
        "(NODE_ENV or VERCEL_ENV is production)."
    );
  }
  if (env[DEV_SEED_OPT_IN] !== "true") {
    throw new SeedSafetyError(
      `Development seeding requires explicit opt-in: set ${DEV_SEED_OPT_IN}=true.`
    );
  }
  assertLocalDatabaseUrl(env.DATABASE_URL);
}

/** Development-only utility: reset demo account passwords. */
export function assertDemoPasswordResetEnvironment(
  env: SeedEnvironment = process.env
): void {
  assertDevelopmentSeedEnvironment(env);
}

/** Development-only utility: seed volunteer/leadership demo accounts. */
export function assertVolunteerSeedEnvironment(
  env: SeedEnvironment = process.env
): void {
  assertDevelopmentSeedEnvironment(env);
}

/**
 * Privileged admin bootstrap must always be explicit. There is no default
 * role, email, or password; operators must opt in and provide every value.
 */
export function assertAdminBootstrapEnvironment(
  env: SeedEnvironment = process.env
): void {
  if (env[ADMIN_BOOTSTRAP_OPT_IN] !== "true") {
    throw new SeedSafetyError(
      `Privileged admin bootstrap requires explicit opt-in: set ${ADMIN_BOOTSTRAP_OPT_IN}=true.`
    );
  }
}

/**
 * System-owned platform account bootstrap is always an explicit operator
 * action. It is never wired into the seed, migrations, or deployment startup.
 */
export function assertPlatformAccountBootstrapEnvironment(
  env: SeedEnvironment = process.env
): void {
  if (env[PLATFORM_ACCOUNT_BOOTSTRAP_OPT_IN] !== "true") {
    throw new SeedSafetyError(
      `Platform account bootstrap requires explicit opt-in: set ${PLATFORM_ACCOUNT_BOOTSTRAP_OPT_IN}=true.`
    );
  }
  if (!env.DATABASE_URL) {
    throw new SeedSafetyError(
      "DATABASE_URL is required to bootstrap the platform account."
    );
  }
}

/**
 * Read the shared development demo password, failing closed when it is unset
 * or shorter than 8 characters. Returns a narrowed `string` so callers do not
 * need non-null assertions.
 */
export function requireDemoAccountPassword(
  env: SeedEnvironment = process.env,
  context = "development seeding"
): string {
  const value = env[DEMO_ACCOUNT_PASSWORD_ENV];
  if (!value || value.length < 8) {
    throw new SeedSafetyError(
      `${DEMO_ACCOUNT_PASSWORD_ENV} must be set to at least 8 characters for ${context}.`
    );
  }
  return value;
}

/**
 * Temporary administrator passwords must be strong enough to survive the
 * window before rotation. Requires at least 16 characters and three of the
 * four common character classes.
 */
export function assertStrongPassword(
  password: string | undefined | null,
  label = "ADMIN_TEMP_PASSWORD"
): asserts password is string {
  if (!password) {
    throw new SeedSafetyError(`${label} is required.`);
  }
  if (password.length < MIN_BOOTSTRAP_PASSWORD_LENGTH) {
    throw new SeedSafetyError(
      `${label} must be at least ${MIN_BOOTSTRAP_PASSWORD_LENGTH} characters long.`
    );
  }
  const characterClasses = [
    /[a-z]/,
    /[A-Z]/,
    /[0-9]/,
    /[^A-Za-z0-9]/,
  ].filter((pattern) => pattern.test(password)).length;
  if (characterClasses < 3) {
    throw new SeedSafetyError(
      `${label} must include at least three of: lowercase letters, uppercase letters, digits, symbols.`
    );
  }
}
