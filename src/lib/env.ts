/**
 * Production environment guard.
 *
 * Runs once at server boot (before workers or request handling). It fails
 * closed when a required production secret/config value is missing or weak,
 * so the process refuses to start rather than serving traffic with insecure
 * defaults (for example a short auth secret or an http origin).
 *
 * Error messages contain variable names only — never values.
 */

const REQUIRED_PRODUCTION_ENV = [
  "DATABASE_URL",
  "BETTER_AUTH_SECRET",
  "BETTER_AUTH_URL",
  "NEXT_PUBLIC_APP_URL",
] as const;

const MIN_AUTH_SECRET_LENGTH = 32;

export interface EnvValidationResult {
  ok: boolean;
  errors: string[];
}

function isValidHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export function validateProductionEnv(
  env: NodeJS.ProcessEnv = process.env,
): EnvValidationResult {
  const errors: string[] = [];

  for (const key of REQUIRED_PRODUCTION_ENV) {
    if (!env[key]?.trim()) errors.push(`${key} is required`);
  }

  const secret = env.BETTER_AUTH_SECRET?.trim();
  if (secret && secret.length < MIN_AUTH_SECRET_LENGTH) {
    errors.push(
      `BETTER_AUTH_SECRET must be at least ${MIN_AUTH_SECRET_LENGTH} characters`,
    );
  }

  for (const key of ["BETTER_AUTH_URL", "NEXT_PUBLIC_APP_URL"] as const) {
    const value = env[key]?.trim();
    if (value && !isValidHttpsUrl(value)) {
      errors.push(`${key} must be a valid https URL in production`);
    }
  }

  return { ok: errors.length === 0, errors };
}

/**
 * Background workers must not run on every web replica. They are opt-in in
 * production (`RUN_BACKGROUND_WORKERS=true` on a dedicated worker process);
 * development keeps the previous all-in-one behaviour.
 */
export function shouldRunBackgroundWorkers(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const flag = env.RUN_BACKGROUND_WORKERS;
  if (flag === "true") return true;
  if (flag === "false") return false;
  return env.NODE_ENV !== "production";
}

/**
 * `next build` runs with NODE_ENV=production but must not require runtime
 * secrets: the build machine is not the runtime. Boot-time validation is
 * therefore skipped only for the build phase (and still enforced when the
 * built server starts).
 */
export function isProductionBuildPhase(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.NEXT_PHASE === "phase-production-build";
}

/** Throws (fails closed) when NODE_ENV=production and config is invalid. */
export function assertProductionEnv(env: NodeJS.ProcessEnv = process.env): void {
  if (env.NODE_ENV !== "production") return;

  const { ok, errors } = validateProductionEnv(env);
  if (!ok) {
    throw new Error(
      `Refusing to start: invalid production environment (${errors.join("; ")})`,
    );
  }
}
