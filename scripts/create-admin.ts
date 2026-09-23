import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";

/**
 * One-off: create (or ensure) an admin account with a SUPER_ADMIN
 * RoleAssignment and credential login, mirroring prisma/seed.ts::seedUser.
 * Usage: ADMIN_EMAIL=... ADMIN_TEMP_PASSWORD=... npx tsx scripts/create-admin.ts
 */
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

async function main(): Promise<void> {
  const email = process.env.ADMIN_EMAIL ?? "mohamed-admin@lnkademy.com";
  const name = process.env.ADMIN_NAME ?? "Mohamed Admin";
  const username = process.env.ADMIN_USERNAME ?? "mohamed-admin";
  const password = process.env.ADMIN_TEMP_PASSWORD;
  const role = process.env.ADMIN_ROLE ?? "SUPER_ADMIN";

  if (!password) {
    throw new Error("ADMIN_TEMP_PASSWORD is required");
  }

  const user = await prisma.user.upsert({
    where: { email },
    update: { name, username },
    create: {
      email,
      name,
      username,
      emailVerified: true,
      locale: "en",
    },
  });

  const existingAccount = await prisma.account.findFirst({
    where: { userId: user.id, providerId: "credential" },
  });
  const passwordHash = await hashPassword(password);
  if (!existingAccount) {
    await prisma.account.create({
      data: {
        providerId: "credential",
        accountId: user.id,
        userId: user.id,
        password: passwordHash,
      },
    });
    console.log(`  Credential account created for ${email}`);
  } else {
    await prisma.account.update({
      where: { id: existingAccount.id },
      data: { password: passwordHash },
    });
    console.log(`  Credential password reset for ${email}`);
  }

  const existingRole = await prisma.roleAssignment.findFirst({
    where: { userId: user.id, role: role as never, revokedAt: null },
  });
  if (!existingRole) {
    await prisma.roleAssignment.create({
      data: {
        userId: user.id,
        role: role as never,
        scopeType: "GLOBAL",
        grantedByUserId: null,
        notes: "Temporary super admin for Mohamed",
      },
    });
    console.log(`  ${role} role assigned to ${email}`);
  } else {
    console.log(`  ${role} role already assigned to ${email}`);
  }

  const existingWallet = await prisma.wallet.findUnique({
    where: { userId: user.id },
  });
  if (!existingWallet) {
    await prisma.wallet.create({
      data: { userId: user.id, balance: 0, currency: "EGP" },
    });
  }

  console.log(`Admin ready: ${email} (id: ${user.id})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});