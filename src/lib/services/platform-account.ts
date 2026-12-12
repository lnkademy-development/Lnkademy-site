import type { PrismaClient } from "@prisma/client";

/**
 * System-owned platform revenue account.
 *
 * This account is operationally required by wallet/commission code, but it is
 * NOT a login: it never gets a credential account or a role. Creation lives in
 * this dedicated helper so neither the production seed nor any migration can
 * create users implicitly. Operators run the explicit bootstrap script
 * `scripts/bootstrap-platform-account.ts`.
 */
export const PLATFORM_REVENUE_EMAIL = "platform@lnkademy.com";
export const PLATFORM_REVENUE_USERNAME = "platform-revenue";
export const PLATFORM_REVENUE_NAME = "Platform Revenue";

export interface PlatformAccountBootstrapResult {
  userId: string;
  userCreated: boolean;
  walletCreated: boolean;
}

/**
 * Create the system-owned platform account and wallet if they are missing.
 * Idempotent: existing rows are reused without modification.
 */
export async function bootstrapPlatformAccount(
  prisma: PrismaClient
): Promise<PlatformAccountBootstrapResult> {
  const existing = await prisma.user.findUnique({
    where: { email: PLATFORM_REVENUE_EMAIL },
    select: { id: true, isSystem: true },
  });

  let userId: string;
  let userCreated = false;

  if (existing) {
    if (!existing.isSystem) {
      throw new Error(
        `Refusing to bootstrap platform account: ${PLATFORM_REVENUE_EMAIL} ` +
          "already exists but is not marked as a system account."
      );
    }
    userId = existing.id;
  } else {
    const created = await prisma.user.create({
      data: {
        email: PLATFORM_REVENUE_EMAIL,
        name: PLATFORM_REVENUE_NAME,
        username: PLATFORM_REVENUE_USERNAME,
        emailVerified: true,
        locale: "en",
        isSystem: true,
      },
      select: { id: true },
    });
    userId = created.id;
    userCreated = true;
  }

  const wallet = await prisma.wallet.findUnique({
    where: { userId },
    select: { id: true },
  });

  let walletCreated = false;
  if (!wallet) {
    await prisma.wallet.create({
      data: { userId, balance: 0, currency: "EGP" },
    });
    walletCreated = true;
  }

  return { userId, userCreated, walletCreated };
}
