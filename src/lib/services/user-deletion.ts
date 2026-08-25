import { db } from "@/lib/db";
import { createAuditLog } from "@/lib/services/audit";

/**
 * Safe account deletion (soft-delete / anonymize).
 *
 * Strategy rationale:
 * - Financial and historical records (WalletLedgerEntry, Enrollment,
 *   CommissionSettlement, Certificate, PayoutRequest, TopUpRequest, audit
 *   trail) MUST be preserved → the User row is kept but ANONYMIZED.
 * - Authentication records (Session, Account/OAuth) are removed and a
 *   deletedAt marker blocks any future session creation (auth.ts hook), so
 *   the account can no longer authenticate.
 * - Owned published courses are auto-unpublished (marketplace cleanup);
 *   enrollments of their students remain valid.
 * - Personal content tied to the account that has no financial meaning
 *   (notifications, study reminders, learning goals, recommendation scores,
 *   public profile) is removed.
 *
 * Used by both self-service deletion (account settings) and admin deletion.
 */
export async function performSafeUserDeletion(params: {
  userId: string;
  actorId: string;
  action: "account.delete.self" | "admin.user.delete";
}): Promise<{ ok: true }> {
  const { userId, actorId, action } = params;

  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      deletedAt: true,
      isSystem: true,
      coursesCreated: { where: { status: "PUBLISHED", deletedAt: null }, select: { id: true } },
    },
  });
  if (!user || user.deletedAt) throw new Error("NOT_FOUND: User not found");
  if (user.isSystem) throw new Error("FORBIDDEN: System accounts cannot be deleted");

  // 1. Unpublish courses owned by the user (keeps student enrollments valid).
  if (user.coursesCreated.length > 0) {
    await db.course.updateMany({
      where: { instructorId: userId, status: "PUBLISHED" },
      data: { status: "ARCHIVED" },
    });
    await db.instructorProfile
      .update({
        where: { userId },
        data: { publishedCourses: { decrement: user.coursesCreated.length } },
      })
      .catch(() => {});
  }

  // 2. Revoke all active roles.
  await db.roleAssignment.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date(), notes: "Account deleted" },
  });

  // 3. Remove authentication records (password credential + OAuth + sessions).
  await db.session.deleteMany({ where: { userId } });
  await db.account.deleteMany({ where: { userId } });

  // 4. Remove non-financial personal content.
  await db.notification.deleteMany({ where: { userId } });
  await db.studyReminder.deleteMany({ where: { userId } }).catch(() => {});
  await db.learningGoal.deleteMany({ where: { userId } }).catch(() => {});
  await db.recommendationScore.deleteMany({ where: { userId } }).catch(() => {});
  await db.publicProfile.deleteMany({ where: { userId } }).catch(() => {});

  // 5. Anonymize + mark deleted (email/username freed for re-registration).
  await db.user.update({
    where: { id: userId },
    data: {
      name: "Deleted User",
      email: `deleted-${userId}@lnkademy.invalid`,
      username: `deleted-${userId}`,
      avatarUrl: null,
      image: null,
      emailVerified: false,
      bannedAt: null,
      banReason: null,
      deletedAt: new Date(),
    },
  });

  await createAuditLog({
    actorUserId: actorId,
    action,
    targetType: "User",
    targetId: userId,
    details: {
      anonymizedEmail: `deleted-${userId}@lnkademy.invalid`,
      unpublishedCourses: user.coursesCreated.length,
    },
  });

  return { ok: true };
}
