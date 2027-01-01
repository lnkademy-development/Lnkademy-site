/**
 * Production reference-data seed.
 *
 *   npm run db:seed:prod
 *
 * Writes only what the platform needs to function: platform settings, feature
 * flags, categories, instructor badges, certificate templates, homepage
 * layouts, sponsored placement rate, commission and payout rules, promo code
 * pricing and validity tiers, payment methods, the Instructor Hub policy and
 * the Hub Assistant intent rules.
 *
 * It creates no demo accounts, no courses, no partner profiles and no content.
 * Payment methods are created with an empty transfer number: the receiving
 * numbers are the owner's to set at /dashboard/admin/payment-methods, and an
 * invented number would be shown to students as the place to send money.
 *
 * Idempotent: safe to run again after a deploy. It only fills in what is
 * missing and never overwrites values an admin has changed.
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { seedReferenceData } from "./reference-data";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

/**
 * Several reference tables require a creator/updater user id, so a database with
 * no human accounts still needs one actor row. This is that row: a system
 * account with no password and no linked login, matching the revenue account
 * the commission settlement posts to. It cannot sign in.
 */
const SYSTEM_ACTOR = {
  email: "platform@lnkademy.com",
  name: "Platform Revenue",
  username: "platform-revenue",
};

const DEMO_EMAILS = ["admin@lnkademy.com", "student@lnkademy.com", "instructor@lnkademy.com"];

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }

  console.log("Seeding production reference data (no users, no demo content, no courses).");

  const actor = await prisma.user.upsert({
    where: { email: SYSTEM_ACTOR.email },
    update: {},
    create: {
      ...SYSTEM_ACTOR,
      emailVerified: true,
      locale: "en",
      isSystem: true,
    },
  });

  const existingWallet = await prisma.wallet.findUnique({ where: { userId: actor.id } });
  if (!existingWallet) {
    await prisma.wallet.create({ data: { userId: actor.id, balance: 0, currency: "EGP" } });
  }
  console.log(`System actor ready: ${actor.email} (${actor.id}), no password, no login`);

  const summary = await seedReferenceData(prisma, {
    actorUserId: actor.id,
    transferNumbers: false,
  });

  console.log("\nReference data written:");
  for (const [key, value] of Object.entries(summary)) {
    console.log(`  ${key}: ${value}`);
  }

  const demoAccounts = await prisma.user.count({ where: { email: { in: DEMO_EMAILS } } });
  if (demoAccounts > 0) {
    console.warn(
      `\nWARNING: ${demoAccounts} demo account(s) already exist in this database. This seed did not create them, but a production database should not have them.`
    );
  }

  console.log(
    "\nDone. Next: set the payment transfer numbers at /dashboard/admin/payment-methods and create the first admin account."
  );
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
