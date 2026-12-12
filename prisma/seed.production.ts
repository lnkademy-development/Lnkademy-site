import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { resolveProductionSeedActor, seedProductionCore } from "./seed-production";

/**
 * Production-safe seed entrypoint.
 *
 * This command only initializes platform data (settings, categories, feature
 * flags, commission rules, pricing, validity tiers, etc.). It never creates
 * users, credential accounts, role assignments, or demo accounts, and it never
 * prints passwords — under any environment configuration.
 *
 * The system-owned platform revenue account (`isSystem: true`, no credential,
 * no role) is NOT created here. When an operator genuinely needs it, they run
 * the separate, explicit bootstrap script:
 *   PLATFORM_ACCOUNT_BOOTSTRAP=true npx tsx scripts/bootstrap-platform-account.ts
 *
 * Audit-style foreign keys (updatedByUserId / createdByUserId) require an
 * existing ADMIN or SUPER_ADMIN actor. Set `SEED_ADMIN_USER_ID` to pick one
 * explicitly, otherwise the earliest active admin is used. If no actor exists,
 * the actor-attributed data is skipped and a warning is printed so the
 * operator can create the first administrator and re-run.
 */
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to run the production seed.");
}

const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });

async function main(): Promise<void> {
  console.log(
    "Running production-safe platform initialization (no users, credentials, or roles)..."
  );

  const actorUserId = await resolveProductionSeedActor(prisma);

  await seedProductionCore(prisma, { actorUserId });

  console.log("Production-safe seed completed.");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(
      "[seed] Production seed failed:",
      error instanceof Error ? error.message : error
    );
    await prisma.$disconnect();
    process.exit(1);
  });
