import { db } from "@/lib/db";
import { createNotifications } from "@/lib/services/notification";

/**
 * Cooldown window (ms) — bursts of edits within this period produce a single
 * "course updated" notification per affected course.
 */
const UPDATE_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours

/**
 * Notify every enrolled student (ACTIVE or COMPLETED) that a course they are
 * enrolled in was updated by its instructor.
 *
 * Dedupe: skipped when a course_updated notification for the same course was
 * already created within the cooldown window, so rapid consecutive saves do
 * not spam students.
 *
 * Best-effort by design — callers must not let notification failures break
 * the underlying mutation; wrap call sites with .catch(console.error).
 */
export async function notifyStudentsOfCourseUpdate(
  courseId: string,
  updateMessage: string
): Promise<number> {
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { title: true, slug: true, status: true },
  });
  // Only notify for published courses (unpublished/archived courses are not
  // part of active discovery; enrolled students keep access but updates to
  // them are not broadcast).
  if (!course || course.status !== "PUBLISHED") return 0;

  const link = `/courses/${course.slug}/learn`;
  const recent = await db.notification.findFirst({
    where: {
      type: "course_updated",
      link,
      createdAt: { gt: new Date(Date.now() - UPDATE_COOLDOWN_MS) },
    },
    select: { id: true },
  });
  if (recent) return 0;

  const enrollments = await db.enrollment.findMany({
    where: { courseId, status: { in: ["ACTIVE", "COMPLETED"] } },
    select: { userId: true },
  });
  const userIds = [...new Set(enrollments.map((e) => e.userId))];
  if (userIds.length === 0) return 0;

  return createNotifications({
    type: "course_updated",
    title: `Course Updated: ${course.title}`,
    body: updateMessage,
    link,
    userIds,
  });
}
