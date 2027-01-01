"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createAuditLog } from "@/lib/services/audit";
import { ensureAccountProvisioned } from "@/lib/services/account-provisioning";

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

/**
 * Finish provisioning the account that just signed up.
 *
 * There is no user id parameter: the account is whatever the session says it
 * is. Provisioning itself happens in the better-auth user.create.after hook, so
 * this is only the idempotent belt-and-braces pass plus the verification flag
 * the sign-up page needs. A caller cannot act for somebody else, and a
 * signed-out caller gets nothing.
 */
export async function completeSignUp(): Promise<{ needsVerification: boolean }> {
  const session = await auth.api.getSession({ headers: await headers() });
  const userId = session?.user?.id;
  if (!userId) throw new Error("UNAUTHORIZED: No session");

  const { allowed } = await checkRateLimit(`signUp:${userId}`, RATE_LIMITS.SIGN_UP);
  if (!allowed) throw new Error("RATE_LIMITED: Too many sign-up attempts. Please wait.");

  // Idempotent: normally the create hook already did this.
  await ensureAccountProvisioned(userId);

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
