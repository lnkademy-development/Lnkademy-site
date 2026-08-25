"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createAuditLog } from "@/lib/services/audit";

export type UserRole = {
  role: string;
  scopeType: string;
  scopeId: string | null;
};

export async function getUserRoles(): Promise<UserRole[]> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) return [];

  const roleAssignments = await db.roleAssignment.findMany({
    where: {
      userId: session.user.id,
      revokedAt: null,
    },
    select: {
      role: true,
      scopeType: true,
      scopeId: true,
    },
  });

  if (roleAssignments.length === 0) return [];

  // STUDENT is the implicit baseline (every account is a Student first), so
  // the effective role feed always includes it even when no STUDENT
  // RoleAssignment row exists (e.g. admin/volunteer staff accounts).
  const hasExplicitStudent = roleAssignments.some((r) => r.role === "STUDENT");
  if (!hasExplicitStudent) {
    return [
      ...roleAssignments,
      { role: "STUDENT", scopeType: "GLOBAL", scopeId: null },
    ];
  }

  return roleAssignments;
}

export async function getMyAdminPageGrants(): Promise<string[]> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) return [];

  const grants = await db.adminPageGrant.findMany({
    where: { userId: session.user.id },
    select: { page: true },
  });

  return grants.map((g) => g.page);
}

export async function completeSignUp(userId: string): Promise<{ needsVerification: boolean }> {
  const { allowed } = await checkRateLimit(`signUp:${userId}`, RATE_LIMITS.SIGN_UP);
  if (!allowed) throw new Error("RATE_LIMITED: Too many sign-up attempts. Please wait.");

  const existingRole = await db.roleAssignment.findFirst({
    where: { userId, role: "STUDENT" },
  });

  if (!existingRole) {
    await db.roleAssignment.create({
      data: {
        userId,
        role: "STUDENT",
        scopeType: "GLOBAL",
      },
    });
  }

  const existingWallet = await db.wallet.findUnique({
    where: { userId },
  });

  if (!existingWallet) {
    await db.wallet.create({
      data: {
        userId,
        balance: 0,
        currency: "EGP",
      },
    });
  }

  const existingPublicProfile = await db.publicProfile.findUnique({
    where: { userId },
  });

  if (!existingPublicProfile) {
    await db.publicProfile.create({
      data: {
        userId,
        bio: "",
        visible: true,
      },
    });
  }

  await createAuditLog({
    actorUserId: userId,
    action: "auth.sign_up.complete",
    targetType: "User",
    targetId: userId,
    details: {
      roleCreated: !existingRole,
      walletCreated: !existingWallet,
      publicProfileCreated: !existingPublicProfile,
    },
  });

  // Check if user was already auto-verified by the user.create.after hook
  // (when signup_verification_enabled is OFF, the hook sets emailVerified: true immediately)
  const user = await db.user.findUnique({ where: { id: userId }, select: { emailVerified: true } });
  return { needsVerification: !user?.emailVerified };
}

export async function resendVerificationEmail(): Promise<{ success: boolean }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED");

  const user = await db.user.findUnique({ where: { id: session.user.id } });
  if (!user) throw new Error("USER_NOT_FOUND");
  if (user.emailVerified) return { success: true };

  await auth.api.sendVerificationEmail({
    body: {
      email: user.email,
      callbackURL: "/dashboard",
    },
  });

  return { success: true };
}
