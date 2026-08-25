import { db } from "@/lib/db";
import type { UserWithRoles } from "./permissions";

export * from "./permissions";

export async function getUserWithRoles(userId: string): Promise<UserWithRoles | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      roleAssignments: {
        where: { revokedAt: null },
        select: {
          role: true,
          scopeType: true,
          scopeId: true,
          revokedAt: true,
        },
      },
    },
  });

  if (!user) return null;

  // Defense-in-depth: banned users must not pass authorization even if a
  // cached session cookie is still valid (session cookieCache = 5 minutes).
  // Deleted accounts were anonymized + had auth records removed; a stale
  // cache could still reference them for a short window.
  if (user.bannedAt) {
    throw new Error(
      user.banReason ? `ACCOUNT_BANNED: ${user.banReason}` : "ACCOUNT_BANNED"
    );
  }
  if (user.deletedAt) {
    throw new Error("ACCOUNT_DELETED");
  }

  return user as UserWithRoles | null;
}
