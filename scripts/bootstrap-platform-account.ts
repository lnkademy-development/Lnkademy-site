import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { assertPlatformAccountBootstrapEnvironment } from "../src/lib/seed-guards";
import {
  bootstrapPlatformAccount,
  PLATFORM_REVENUE_EMAIL,
} from "../src/lib/services/platform-account";

/**
 * Explicit one-time operator bootstrap for the system-owned platform revenue
 * account.
 *
 * The production seed never creates users. If operations genuinely need the
 * platform wallet, run this script deliberately:
 *
 *   PLATFORM_ACCOUNT_BOOTSTRAP=true npx tsx scripts/bootstrap-platform-account.ts
 *
 * Properties:
 * - Requires explicit opt-in (`PLATFORM_ACCOUNT_BOOTSTRAP=true`).
 * - Creates a system-owned user (`isSystem: true`).
 * - Creates NO login credential and assigns NO role.
 * - Idempotent: re-running reuses the existing user/wallet.
 * - Never invoked by `db:seed`, `prisma db seed`, migrations, or deployment.
 */
assertPlatformAccountBootstrapEnvironment(process.env);

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

async function main(): Promise<void> {
  const result = await bootstrapPlatformAccount(prisma);

  if (result.userCreated) {
    console.log(
      `[bootstrap] Created system-owned account ${PLATFORM_REVENUE_EMAIL} ` +
        "(no credential, no role)."
    );
  } else {
    console.log(
      `[bootstrap] System-owned account ${PLATFORM_REVENUE_EMAIL} already exists.`
    );
  }

  if (result.walletCreated) {
    console.log("[bootstrap] Created platform wallet.");
  } else {
    console.log("[bootstrap] Platform wallet already exists.");
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(
      "[bootstrap] Platform account bootstrap failed:",
      error instanceof Error ? error.message : error
    );
    await prisma.$disconnect();
    process.exit(1);
  });
