/**
 * Environment-only credentials for the peer-verification E2E scripts.
 *
 * There are intentionally NO fallback values. A missing or blank variable
 * throws before any browser automation or database work starts, so demo
 * credentials are never embedded in tracked source files.
 *
 * Required variables depend on the script:
 *   E2E_ADMIN_PASSWORD          admin@lnkademy.com
 *   E2E_INSTRUCTOR_PASSWORD     instructor@lnkademy.com
 *   E2E_STUDENT_PASSWORD        student@lnkademy.com
 *   E2E_PEER_REVIEWER_PASSWORD  peer-r{1..3}@lnkademy.com
 *
 * Usage:
 *   $env:E2E_ADMIN_PASSWORD = "..."
 *   node scripts/peer-verification/config-e2e.mjs
 */
export const E2E_ENV = Object.freeze({
  adminPassword: "E2E_ADMIN_PASSWORD",
  instructorPassword: "E2E_INSTRUCTOR_PASSWORD",
  studentPassword: "E2E_STUDENT_PASSWORD",
  peerReviewerPassword: "E2E_PEER_REVIEWER_PASSWORD",
});

/** Read a required environment variable, failing closed when unset/blank. */
export function requireEnv(name) {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(
      `Missing required environment variable ${name}. ` +
        "Set it explicitly before running this E2E script; there is no default credential."
    );
  }
  return value;
}
