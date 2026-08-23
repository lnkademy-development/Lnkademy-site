/**
 * One-time backfill: set all denormalized counters to their actual values.
 *   - Course.enrolledCount = active enrollment count
 *   - InstructorProfile.totalStudents = unique active students across all their courses
 *   - InstructorProfile.publishedCourses = count of PUBLISHED courses
 *
 * Run with: npx tsx scripts/backfill-enrolled-count.ts
 */

import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const db = new PrismaClient({ adapter });

async function main() {
  // ─── 1. Course.enrolledCount ──────────────────────────
  console.log("── Step 1: Course.enrolledCount ──");
  const courseCounts = await db.$queryRaw<{ courseId: string; cnt: bigint }[]>`
    SELECT "courseId", COUNT(*)::int AS cnt
    FROM "Enrollment"
    WHERE status = 'ACTIVE'
    GROUP BY "courseId"
  `;
  console.log(`Found ${courseCounts.length} courses with active enrollments.`);

  for (const row of courseCounts) {
    await db.course.update({
      where: { id: row.courseId },
      data: { enrolledCount: Number(row.cnt) },
    });
  }
  console.log(`Updated ${courseCounts.length} course enrolledCounts.`);

  // Zero out courses with no active enrollments
  const zeroedCourses = await db.$executeRaw`
    UPDATE "Course" SET "enrolledCount" = 0
    WHERE "enrolledCount" != 0
    AND id NOT IN (
      SELECT DISTINCT "courseId" FROM "Enrollment" WHERE status = 'ACTIVE'
    )
  `;
  console.log(`Zeroed out ${zeroedCourses} courses with no active enrollments.`);

  // ─── 2. InstructorProfile.publishedCourses ────────────
  console.log("\n── Step 2: InstructorProfile.publishedCourses ──");
  const pubCounts = await db.$queryRaw<{ instructorId: string; cnt: bigint }[]>`
    SELECT "instructorId", COUNT(*)::int AS cnt
    FROM "Course"
    WHERE status = 'PUBLISHED'
    GROUP BY "instructorId"
  `;
  console.log(`Found ${pubCounts.length} instructors with published courses.`);

  for (const row of pubCounts) {
    await db.instructorProfile.update({
      where: { userId: row.instructorId },
      data: { publishedCourses: Number(row.cnt) },
    });
  }
  console.log(`Updated ${pubCounts.length} instructor publishedCourses.`);

  // Zero out instructors with no published courses
  const zeroedProfiles = await db.$executeRaw`
    UPDATE "InstructorProfile" SET "publishedCourses" = 0
    WHERE "publishedCourses" != 0
    AND "userId" NOT IN (
      SELECT DISTINCT "instructorId" FROM "Course" WHERE status = 'PUBLISHED'
    )
  `;
  console.log(`Zeroed out ${zeroedProfiles} instructor profiles with no published courses.`);

  // ─── 3. InstructorProfile.totalStudents ───────────────
  console.log("\n── Step 3: InstructorProfile.totalStudents ──");
  const studentCounts = await db.$queryRaw<{ instructorId: string; cnt: bigint }[]>`
    SELECT c."instructorId", COUNT(DISTINCT e."userId")::int AS cnt
    FROM "Enrollment" e
    JOIN "Course" c ON c.id = e."courseId"
    WHERE e.status = 'ACTIVE'
    GROUP BY c."instructorId"
  `;
  console.log(`Found ${studentCounts.length} instructors with active students.`);

  for (const row of studentCounts) {
    await db.instructorProfile.update({
      where: { userId: row.instructorId },
      data: { totalStudents: Number(row.cnt) },
    });
  }
  console.log(`Updated ${studentCounts.length} instructor totalStudents.`);

  // Zero out instructors with no active students
  const zeroedStudents = await db.$executeRaw`
    UPDATE "InstructorProfile" SET "totalStudents" = 0
    WHERE "totalStudents" != 0
    AND "userId" NOT IN (
      SELECT DISTINCT c."instructorId"
      FROM "Enrollment" e
      JOIN "Course" c ON c.id = e."courseId"
      WHERE e.status = 'ACTIVE'
    )
  `;
  console.log(`Zeroed out ${zeroedStudents} instructor profiles with no active students.`);

  // ─── 4. InstructorProfile.averageRating ───────────────
  console.log("\n── Step 4: InstructorProfile.averageRating ──");
  const ratingAvgs = await db.$queryRaw<{ instructorId: string; avg: number | null }[]>`
    SELECT c."instructorId", AVG(cr."rating")::double precision AS avg
    FROM "CourseReview" cr
    JOIN "Course" c ON c.id = cr."courseId"
    GROUP BY c."instructorId"
  `;
  console.log(`Found ${ratingAvgs.length} instructors with reviews.`);

  for (const row of ratingAvgs) {
    await db.instructorProfile.update({
      where: { userId: row.instructorId },
      data: { averageRating: row.avg ?? 0 },
    });
  }
  console.log(`Updated ${ratingAvgs.length} instructor averageRatings.`);

  // Zero out instructors with no reviews
  const zeroedRatings = await db.$executeRaw`
    UPDATE "InstructorProfile" SET "averageRating" = 0
    WHERE "averageRating" != 0
    AND "userId" NOT IN (
      SELECT DISTINCT c."instructorId"
      FROM "CourseReview" cr
      JOIN "Course" c ON c.id = cr."courseId"
    )
  `;
  console.log(`Zeroed out ${zeroedRatings} instructor profiles with no reviews.`);

  console.log("\nDone.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
