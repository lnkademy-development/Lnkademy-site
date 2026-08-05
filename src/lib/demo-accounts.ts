/**
 * Single source of truth for documented demo-account credentials.
 *
 * Used by the demo-accounts verification safeguard (/dev/demo-accounts-verify)
 * and the Super Admin "Demo Accounts" tab. The seed script (prisma/seed.ts)
 * creates these accounts with these same passwords, but only when the
 * credential account is missing — it will NOT repair a drifted password.
 * Run the /dev/demo-accounts-verify safeguard to detect and repair drift.
 */

export const DEMO_ACCOUNT_PASSWORDS: Record<string, string> = {
  "admin@lnkademy.com": "Admin123!",
  "instructor@lnkademy.com": "Instructor123!",
  "student@lnkademy.com": "Student123!",
  "hov@lnkademy.com": "Hov123!",
  "chead@lnkademy.com": "Chead123!",
  "vicehead@lnkademy.com": "Vice123!",
  "volunteer@lnkademy.com": "Vol123!",
  "vol2@lnkademy.com": "Vol2123!",
  "test3@test.com": "Test123!",
};

export const DEMO_ACCOUNT_EMAILS = Object.keys(DEMO_ACCOUNT_PASSWORDS);
