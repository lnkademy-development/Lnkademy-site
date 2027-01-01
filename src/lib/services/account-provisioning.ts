import { db } from "@/lib/db";
import { createAuditLog } from "@/lib/services/audit";

export interface ProvisioningResult {
  roleCreated: boolean;
  walletCreated: boolean;
  publicProfileCreated: boolean;
}

/**
 * Give a brand-new account the rows every learner needs: the implicit STUDENT
 * role, a wallet, and a public profile.
 *
 * Runs from the better-auth `user.create.after` hook, so it happens server-side
 * for every sign-up path (email and Google alike) and no user id ever has to
 * come from the client. It is idempotent: calling it again for an existing
 * account creates nothing and returns all-false.
 */
export async function ensureAccountProvisioned(userId: string): Promise<ProvisioningResult> {
  const [existingRole, existingWallet, existingPublicProfile] = await Promise.all([
    db.roleAssignment.findFirst({ where: { userId, role: "STUDENT" }, select: { id: true } }),
    db.wallet.findUnique({ where: { userId }, select: { id: true } }),
    db.publicProfile.findUnique({ where: { userId }, select: { id: true } }),
  ]);

  const result: ProvisioningResult = {
    roleCreated: false,
    walletCreated: false,
    publicProfileCreated: false,
  };

  if (!existingRole) {
    await db.roleAssignment.create({
      data: { userId, role: "STUDENT", scopeType: "GLOBAL" },
    });
    result.roleCreated = true;
  }

  if (!existingWallet) {
    await db.wallet.create({ data: { userId, balance: 0, currency: "EGP" } });
    result.walletCreated = true;
  }

  if (!existingPublicProfile) {
    await db.publicProfile.create({ data: { userId, bio: "", visible: true } });
    result.publicProfileCreated = true;
  }

  if (result.roleCreated || result.walletCreated || result.publicProfileCreated) {
    await createAuditLog({
      actorUserId: userId,
      action: "auth.sign_up.complete",
      targetType: "User",
      targetId: userId,
      details: { ...result },
    });
  }

  return result;
}
