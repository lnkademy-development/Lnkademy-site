/**
 * Documented demo accounts used by the development-only seed and the
 * development verification page (`/dev/demo-accounts-verify`).
 *
 * There is intentionally NO hardcoded password fallback. The shared demo
 * password is read from `DEMO_ACCOUNT_PASSWORD`; when it is not configured,
 * callers must report that demo credentials are not configured instead of
 * inventing a credential.
 *
 * This module must never be used to expose passwords in production UI. The
 * Super Admin demo-accounts listing intentionally returns account metadata
 * only, with no password material.
 */

export const DEMO_ACCOUNT_PASSWORD_ENV = "DEMO_ACCOUNT_PASSWORD";

export const DEMO_ACCOUNT_EMAILS = [
  "admin@lnkademy.com",
  "instructor@lnkademy.com",
  "student@lnkademy.com",
  "hov@lnkademy.com",
  "chead@lnkademy.com",
  "vicehead@lnkademy.com",
  "volunteer@lnkademy.com",
  "vol2@lnkademy.com",
  "test3@test.com",
] as const;

export type DemoAccountEmail = (typeof DEMO_ACCOUNT_EMAILS)[number];

/** Configured demo password, or null when it is missing/blank. No fallback. */
export function getDemoAccountPassword(): string | null {
  const value = process.env[DEMO_ACCOUNT_PASSWORD_ENV];
  if (!value || value.trim().length === 0) return null;
  return value;
}

/**
 * Map of demo email -> configured password. Empty when no password is
 * configured. Never contains a hardcoded default.
 */
export function getDemoAccountPasswords(): Record<string, string> {
  const password = getDemoAccountPassword();
  if (!password) return {};
  return Object.fromEntries(DEMO_ACCOUNT_EMAILS.map((email) => [email, password]));
}

export function isDemoAccountEmail(email: string): email is DemoAccountEmail {
  return (DEMO_ACCOUNT_EMAILS as readonly string[]).includes(email);
}

export interface DemoAccountSummary {
  id: string;
  email: string;
  name: string;
  roles: string[];
  scopeTypes: string[];
}

export interface DemoAccountSource {
  id: string;
  email: string;
  name: string;
  roleAssignments: { role: string; scopeType: string }[];
}

/**
 * Map a user row to the password-free shape exposed to the admin UI. This is
 * the only shape `listDemoAccounts` returns; it contains no password material.
 */
export function toDemoAccountSummary(user: DemoAccountSource): DemoAccountSummary {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    roles: user.roleAssignments.map((r) => r.role),
    scopeTypes: user.roleAssignments.map((r) => r.scopeType),
  };
}
