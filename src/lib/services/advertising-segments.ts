import { db } from "@/lib/db";

// ─── Advertising Targeting Segments (Prompt 8) ───────────
// This is the segment concept the email-broadcast prompt (Prompt 12) will
// consume to wire a real email transport. Today the blast dispatches in-app
// notifications through the pluggable notification transport.

export interface AdvertisingTargetingSegment {
  /** Target users with an active enrollment in a course belonging to this category. */
  categoryId: string;
}

export function serializeSegment(segment: AdvertisingTargetingSegment): string {
  return JSON.stringify(segment);
}

export function parseSegment(
  json: string | null | undefined
): AdvertisingTargetingSegment | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as AdvertisingTargetingSegment;
    if (!parsed || typeof parsed.categoryId !== "string" || !parsed.categoryId) {
      return null;
    }
    return { categoryId: parsed.categoryId };
  } catch {
    return null;
  }
}

/**
 * Resolve a targeting segment into the set of distinct student user ids.
 * Segment rule: users who have an active enrollment in a PUBLISHED course
 * belonging to the segment's category. This is the query Prompt 12's email
 * broadcast will reuse to address recipients.
 */
export async function resolveSegmentUserIds(
  segment: AdvertisingTargetingSegment
): Promise<string[]> {
  const enrollments = await db.enrollment.findMany({
    where: {
      status: "ACTIVE",
      course: { status: "PUBLISHED", categoryId: segment.categoryId },
    },
    select: { userId: true },
    distinct: ["userId"],
  });
  return enrollments.map((e) => e.userId);
}
