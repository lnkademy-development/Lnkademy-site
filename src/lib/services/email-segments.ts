import { db } from "@/lib/db";
import { resolveSegmentUserIds } from "@/lib/services/advertising-segments";
import type { EmailSegment } from "@/lib/validations/email-campaigns";

// ─── Email Campaign Recipient Segments (Prompt 11) ───────
// Each segment resolves to a real, queryable recipient list at send time.
// User-based segments exclude emails that opted out of the newsletter
// (unsubscribedAt set) to honor the marketing opt-out.

/** Minimum ML composite score (see recommendation.ts) for the ml_recommended segment. */
const RECOMMENDED_SCORE_THRESHOLD = 0.3;

async function getUnsubscribedEmails(): Promise<Set<string>> {
  const rows = await db.newsletterSubscriber.findMany({
    where: { unsubscribedAt: { not: null } },
    select: { email: true },
  });
  return new Set(rows.map((r) => r.email.toLowerCase()));
}

function dedupe(emails: string[]): string[] {
  return Array.from(new Set(emails.map((e) => e.toLowerCase().trim())));
}

/**
 * Resolve a set of user ids into the deduplicated recipient email list,
 * excluding any email that opted out of marketing (newsletter unsubscribed).
 * Shared by campaign segments and the advertising blast worker (Prompt 12).
 */
export async function resolveMarketingEmailsForUserIds(userIds: string[]): Promise<string[]> {
  if (userIds.length === 0) return [];
  const users = await db.user.findMany({
    where: { id: { in: userIds } },
    select: { email: true },
  });
  const unsubscribed = await getUnsubscribedEmails();
  return dedupe(
    users
      .map((u) => u.email.toLowerCase().trim())
      .filter((email) => email && !unsubscribed.has(email))
  );
}

/**
 * Resolve an email segment into the final, deduplicated recipient email list.
 */
export async function resolveEmailSegmentRecipients(segment: EmailSegment): Promise<string[]> {
  switch (segment.type) {
    case "all_users": {
      const users = await db.user.findMany({ select: { email: true } });
      const unsubscribed = await getUnsubscribedEmails();
      return dedupe(
        users
          .map((u) => u.email.toLowerCase().trim())
          .filter((email) => email && !unsubscribed.has(email))
      );
    }

    case "newsletter_subscribers": {
      const subs = await db.newsletterSubscriber.findMany({
        where: { unsubscribedAt: null },
        select: { email: true },
      });
      return dedupe(subs.map((s) => s.email));
    }

    case "course_students": {
      const enrollments = await db.enrollment.findMany({
        where: {
          courseId: segment.courseId,
          status: { in: ["ACTIVE", "COMPLETED"] },
        },
        select: { userId: true },
        distinct: ["userId"],
      });
      return resolveMarketingEmailsForUserIds(enrollments.map((e) => e.userId));
    }

    case "category_interest": {
      const userIds = await resolveSegmentUserIds({ categoryId: segment.categoryId });
      return resolveMarketingEmailsForUserIds(userIds);
    }

    case "ml_recommended": {
      const scores = await db.recommendationScore.findMany({
        where: { courseId: segment.courseId, compositeScore: { gte: RECOMMENDED_SCORE_THRESHOLD } },
        select: { userId: true },
        distinct: ["userId"],
      });
      return resolveMarketingEmailsForUserIds(scores.map((s) => s.userId));
    }

    case "hub_instructors": {
      // Instructor-role users (Hub members). This is the only segment that
      // deliberately excludes opted-out marketing emails but includes the
      // hub-focused audience for instructor-program announcements.
      const users = await db.user.findMany({
        where: { roleAssignments: { some: { role: "INSTRUCTOR", revokedAt: null } } },
        select: { email: true },
      });
      const unsubscribed = await getUnsubscribedEmails();
      return dedupe(
        users
          .map((u) => u.email.toLowerCase().trim())
          .filter((email) => email && !unsubscribed.has(email))
      );
    }

    default:
      return [];
  }
}

/**
 * Count recipients without materializing the full list. Used for the compose
 * preview before a broadcast is queued.
 */
export async function countEmailSegmentRecipients(segment: EmailSegment): Promise<number> {
  switch (segment.type) {
    case "all_users": {
      const [userCount, unsubscribed] = await Promise.all([
        db.user.count(),
        db.newsletterSubscriber.count({ where: { unsubscribedAt: { not: null } } }),
      ]);
      return Math.max(0, userCount - unsubscribed);
    }

    case "newsletter_subscribers": {
      return db.newsletterSubscriber.count({ where: { unsubscribedAt: null } });
    }

    case "course_students": {
      return db.enrollment.count({
        where: {
          courseId: segment.courseId,
          status: { in: ["ACTIVE", "COMPLETED"] },
        },
      });
    }

    case "category_interest": {
      const userIds = await resolveSegmentUserIds({ categoryId: segment.categoryId });
      return userIds.length;
    }

    case "ml_recommended": {
      return db.recommendationScore.count({
        where: { courseId: segment.courseId, compositeScore: { gte: RECOMMENDED_SCORE_THRESHOLD } },
      });
    }

    case "hub_instructors": {
      return db.user.count({
        where: { roleAssignments: { some: { role: "INSTRUCTOR", revokedAt: null } } },
      });
    }

    default:
      return 0;
  }
}
