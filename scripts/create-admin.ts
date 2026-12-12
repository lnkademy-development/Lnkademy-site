import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import {
  ADMIN_BOOTSTRAP_OPT_IN,
  assertAdminBootstrapEnvironment,
  assertStrongPassword,
  SeedSafetyError,
} from "../src/lib/seed-guards";

/**
 * Explicit privileged admin bootstrap.
 *
 * There is no default email, role, username, or password. Operators must opt
 * in (`ALLOW_ADMIN_BOOTSTRAP=true`) and provide:
 *   ADMIN_EMAIL             required
 *   ADMIN_ROLE              required: ADMIN or SUPER_ADMIN
 *   ADMIN_TEMP_PASSWORD     required, strong (16+ chars, 3+ character classes)
 *   ADMIN_NAME              optional
 *   ADMIN_USERNAME          optional
 *
 * Usage:
 *   ALLOW_ADMIN_BOOTSTRAP=true ADMIN_EMAIL=... ADMIN_ROLE=ADMIN \
 *   ADMIN_TEMP_PASSWORD=... npx tsx scripts/create-admin.ts
 *
 * This script never prints the password. `emailVerified: true` is set because
 * this is an explicit operator bootstrap performed out-of-band, not a
 * self-service sign-up.
 */
assertAdminBootstrapEnvironment(process.env);

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

function resolveRole(): "ADMIN" | "SUPER_ADMIN" {
  const raw = process.env.ADMIN_ROLE?.trim().toUpperCase();
  if (!raw) {
    throw new SeedSafetyError(
      `ADMIN_ROLE is required (ADMIN or SUPER_ADMIN). Set ${ADMIN_BOOTSTRAP_OPT_IN}=true and provide an explicit role.`
    );
  }
  if (raw !== "ADMIN" && raw !== "SUPER_ADMIN") {
    throw new SeedSafetyError(
      `ADMIN_ROLE must be ADMIN or SUPER_ADMIN (received "${raw}").`
    );
  }
  return raw;
}

async function main(): Promise<void> {
  const email = process.env.ADMIN_EMAIL?.trim();
  if (!email) {
    throw new SeedSafetyError(
      "ADMIN_EMAIL is required; there is no default administrator email."
    );
  }

  const role = resolveRole();
  const password = process.env.ADMIN_TEMP_PASSWORD;
  assertStrongPassword(password, "ADMIN_TEMP_PASSWORD");

  const name = process.env.ADMIN_NAME?.trim() || email.split("@")[0];
  const username =
    process.env.ADMIN_USERNAME?.trim() ||
    `admin-${email.split("@")[0].toLowerCase().replace(/[^a-z0-9]/g, "")}`;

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
    console.log("  Credential account created.");
  } else {
    await prisma.account.update({
      where: { id: existingAccount.id },
      data: { password: passwordHash },
    });
    console.log("  Credential password rotated.");
  }

  const existingRole = await prisma.roleAssignment.findFirst({
    where: { userId: user.id, role, revokedAt: null },
  });
  if (!existingRole) {
    await prisma.roleAssignment.create({
      data: {
        userId: user.id,
        role,
        scopeType: "GLOBAL",
        grantedByUserId: null,
        notes: `Explicit ${role} bootstrap via scripts/create-admin.ts`,
      },
    });
    console.log(`  ${role} role assigned.`);
  } else {
    console.log(`  ${role} role already assigned.`);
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
