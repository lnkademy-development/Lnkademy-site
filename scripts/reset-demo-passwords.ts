import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";

/**
 * One-off: point the documented demo accounts at DEMO_ACCOUNT_PASSWORD.
 * Uses better-auth's own scrypt hasher so sign-in keeps working.
 *
 * Usage: npx tsx --env-file=.env scripts/reset-demo-passwords.ts
 */
const EMAILS = [
  "admin@lnkademy.com",
  "instructor@lnkademy.com",
  "student@lnkademy.com",
] as const;

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

async function main(): Promise<void> {
  const password = process.env.DEMO_ACCOUNT_PASSWORD;
  if (!password) {
    throw new Error("DEMO_ACCOUNT_PASSWORD is required");
  }

  for (const email of EMAILS) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new Error(`User not found: ${email}`);
    }

    const passwordHash = await hashPassword(password);
    const credential = await prisma.account.findFirst({
      where: { userId: user.id, providerId: "credential" },
    });

    if (credential) {
      await prisma.account.update({
        where: { id: credential.id },
        data: { password: passwordHash },
      });
    } else {
      await prisma.account.create({
        data: {
          userId: user.id,
          providerId: "credential",
          accountId: user.id,
          password: passwordHash,
        },
      });
    }

    console.log(`Password reset: ${email}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
