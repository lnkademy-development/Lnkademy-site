import { db } from "@/lib/db";

/**
 * Live progress for a set of enrollments: completed lessons over total lessons,
 * per course.
 *
 * This is a plain server-side helper, not a server action. It used to live in
 * src/actions/enrollment.ts, where every export is callable from the browser —
 * which meant a client could ask it to compute progress for any user id it
 * liked. Callers here pass a user id they have already resolved from a session.
 */
export async function computeEnrollmentProgress(
  userId: string,
  courseIds: string[],
): Promise<Map<string, number>> {
  if (courseIds.length === 0) return new Map();

  const [totalByModule, completedLessons] = await Promise.all([
    db.lesson.groupBy({
      by: ["moduleId"],
      where: { module: { courseId: { in: courseIds } } },
      _count: { id: true },
    }),
    db.lessonProgress.findMany({
      where: {
        userId,
        completed: true,
        lesson: { module: { courseId: { in: courseIds } } },
      },
      select: { lessonId: true },
    }),
  ]);

  const moduleToCourse = await db.module.findMany({
    where: { courseId: { in: courseIds } },
    select: { id: true, courseId: true },
  });
  const moduleIdToCourseId = new Map(moduleToCourse.map((m) => [m.id, m.courseId]));

  const totalByCourse = new Map<string, number>();
  for (const row of totalByModule) {
    const courseId = moduleIdToCourseId.get(row.moduleId);
    if (courseId) {
      totalByCourse.set(courseId, (totalByCourse.get(courseId) ?? 0) + row._count.id);
    }
  }

  const completedByCourse = new Map<string, number>();
  if (completedLessons.length > 0) {
    const lessonIds = completedLessons.map((r) => r.lessonId);
    const lessonModules = await db.lesson.findMany({
      where: { id: { in: lessonIds } },
      select: { id: true, moduleId: true },
    });
    const lessonIdToCourseId = new Map(
      lessonModules
        .map((l) => [l.id, moduleIdToCourseId.get(l.moduleId)] as const)
        .filter((pair): pair is [string, string] => pair[1] !== undefined),
    );
    for (const row of completedLessons) {
      const courseId = lessonIdToCourseId.get(row.lessonId);
      if (courseId) {
        completedByCourse.set(courseId, (completedByCourse.get(courseId) ?? 0) + 1);
      }
    }
  }

  const result = new Map<string, number>();
  for (const cid of courseIds) {
    const total = totalByCourse.get(cid) ?? 0;
    const completed = completedByCourse.get(cid) ?? 0;
    result.set(cid, total > 0 ? Math.round((completed / total) * 100) : 0);
  }
  return result;
}
