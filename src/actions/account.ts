"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { performSafeUserDeletion } from "@/lib/services/user-deletion";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

/**
 * Self-service account deletion. Requires the user to type DELETE as a
 * confirmation. Financial/audit records are preserved via anonymization
 * (see performSafeUserDeletion).
 */
export async function deleteMyAccount(input: {
  confirmText: string;
}): Promise<{ ok: true }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const userId = session.user.id;

  if (input.confirmText !== "DELETE") {
    throw new Error("VALIDATION_FAILED: Type DELETE to confirm");
  }

  const rl = await checkRateLimit(`account-delete:${userId}`, RATE_LIMITS.SENSITIVE);
  if (!rl.allowed) throw new Error("RATE_LIMITED: Too many attempts. Please wait.");

  await performSafeUserDeletion({
    userId,
    actorId: userId,
    action: "account.delete.self",
  });

  return { ok: true };
}

/** Summary shown on the account settings page before deletion. */
export async function getMyAccountSummary() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const userId = session.user.id;

  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      email: true,
      createdAt: true,
      wallet: { select: { balance: true } },
      _count: {
        select: {
          enrollments: true,
          certificates: true,
          coursesCreated: { where: { deletedAt: null } },
        },
      },
    },
  });
  if (!user) throw new Error("NOT_FOUND: User not found");

  return {
    name: user.name,
    email: user.email,
    memberSince: user.createdAt,
    walletBalance: user.wallet ? Number(user.wallet.balance) : null,
    enrollmentCount: user._count.enrollments,
    certificateCount: user._count.certificates,
    ownedCourseCount: user._count.coursesCreated,
  };
}
