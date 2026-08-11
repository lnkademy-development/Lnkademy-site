import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(".env", "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")];
    })
);

const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true },
    take: 20,
  });
  console.log("USERS:");
  for (const u of users) console.log(`  ${u.email} | ${u.name} | ${u.id}`);

  const subs = await prisma.projectSubmission.findMany({
    select: { id: true, title: true, courseId: true, userId: true, status: true, reviews: { select: { reviewerId: true } } },
  });
  console.log("SUBMISSIONS:");
  for (const s of subs) console.log(`  ${s.id} | ${s.title} | course=${s.courseId} | user=${s.userId} | ${s.status} | reviews=${s.reviews.length}`);

  const crit = await prisma.rubricCriterion.groupBy({ by: ["courseId"], _count: { _all: true } });
  console.log("RUBRICS:", JSON.stringify(crit));

  const enroll = await prisma.enrollment.findMany({
    select: { courseId: true, userId: true, status: true },
  });
  console.log("ENROLLMENTS:");
  for (const e of enroll.slice(0, 40)) console.log(`  course=${e.courseId} | user=${e.userId} | ${e.status}`);

  const courses = await prisma.course.findMany({
    where: { status: "PUBLISHED" },
    select: { id: true, title: true, slug: true, instructorId: true },
    take: 10,
  });
  console.log("PUBLISHED COURSES:");
  for (const c of courses) console.log(`  ${c.id} | ${c.title} | ${c.slug} | instructor=${c.instructorId}`);

  const userToEmail = new Map(users.map((u) => [u.id, u.email]));
  console.log("\nWHICH SUBMISSION USERS ARE IN USERS LIST?");
  for (const s of subs) console.log(`  sub ${s.title} user=${userToEmail.get(s.userId) ?? "NOT-FOUND"}`);
}
main().finally(() => prisma.$disconnect());
