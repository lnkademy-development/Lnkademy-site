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
  "admin@lnkademy.com": process.env.DEMO_ACCOUNT_PASSWORD ?? "Demo123!",
  "instructor@lnkademy.com": process.env.DEMO_ACCOUNT_PASSWORD ?? "Demo123!",
  "student@lnkademy.com": process.env.DEMO_ACCOUNT_PASSWORD ?? "Demo123!",
  "hov@lnkademy.com": process.env.DEMO_ACCOUNT_PASSWORD ?? "Demo123!",
  "chead@lnkademy.com": process.env.DEMO_ACCOUNT_PASSWORD ?? "Demo123!",
  "vicehead@lnkademy.com": process.env.DEMO_ACCOUNT_PASSWORD ?? "Demo123!",
  "volunteer@lnkademy.com": process.env.DEMO_ACCOUNT_PASSWORD ?? "Demo123!",
  "vol2@lnkademy.com": process.env.DEMO_ACCOUNT_PASSWORD ?? "Demo123!",
  "test3@test.com": process.env.DEMO_ACCOUNT_PASSWORD ?? "Demo123!",
};

export const DEMO_ACCOUNT_EMAILS = Object.keys(DEMO_ACCOUNT_PASSWORDS);
