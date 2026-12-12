import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { readFileSync } from "node:fs";
import { hashPassword } from "better-auth/crypto";

const env = Object.fromEntries(
  readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; })
);
const REVIEWER_PASSWORD = (
  process.env.E2E_PEER_REVIEWER_PASSWORD ??
  env.E2E_PEER_REVIEWER_PASSWORD ??
  ""
).trim();
if (!REVIEWER_PASSWORD) {
  throw new Error(
    "Missing required environment variable E2E_PEER_REVIEWER_PASSWORD. " +
      "Set it explicitly before seeding peer-reviewer accounts; there is no default credential."
  );
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });

const COURSE_ID = "cms913ryt0000omdcphfv1ecb"; // java course
const INSTRUCTOR_ID = "cms8zqyyr0004lsdcq9xsq2xd"; // instructor@lnkademy.com

// Second course: "html css js" — pass/fail + anonymous + deadline + min-feedback gate
const CONFIG_COURSE_ID = "cms91yku900022fdc8pjd8jed"; // html css js
const CONFIG_INSTRUCTOR_ID = "cms8zqyyr0004lsdcq9xsq2xd"; // instructor@lnkademy.com

const TEST_STUDENTS = [
  { email: "peer-r1@lnkademy.com", name: "Peer Reviewer One", username: "peer-r1" },
  { email: "peer-r2@lnkademy.com", name: "Peer Reviewer Two", username: "peer-r2" },
  { email: "peer-r3@lnkademy.com", name: "Peer Reviewer Three", username: "peer-r3" },
];

async function main() {
  const existingSubs = await prisma.projectSubmission.findMany({ where: { courseId: COURSE_ID } });
  if (existingSubs.length > 0) {
    console.log("SUBMISSIONS EXIST - will delete to keep scenario clean:");
    for (const s of existingSubs) {
      await prisma.peerReview.deleteMany({ where: { submissionId: s.id } });
      await prisma.projectSubmission.delete({ where: { id: s.id } });
      console.log(`  deleted ${s.id}`);
    }
  }

  const cleanCrit = await prisma.rubricCriterion.count({ where: { courseId: COURSE_ID } });
  if (cleanCrit > 0) {
    await prisma.rubricCriterion.deleteMany({ where: { courseId: COURSE_ID } });
    console.log(`deleted ${cleanCrit} rubric criteria`);
  }
  const crits = [
    { title: "Code Quality", maxScore: 10, type: "NUMERIC", required: true, sortOrder: 1 },
    { title: "Functionality", maxScore: 10, type: "NUMERIC", required: true, sortOrder: 2 },
    { title: "Documentation", maxScore: 5, type: "NUMERIC", required: true, sortOrder: 3 },
  ];
  for (const c of crits) {
    await prisma.rubricCriterion.create({ data: { ...c, courseId: COURSE_ID } });
  }
  console.log("created 3 numeric rubric criteria for java course");

  await prisma.peerReviewConfig.upsert({
    where: { courseId: COURSE_ID },
    update: { minReviews: 3, anonymous: false, deadlineDays: null, minFeedbackLength: 1, eligibility: "ANY_ENROLLED" },
    create: { courseId: COURSE_ID, minReviews: 3, anonymous: false, deadlineDays: null, minFeedbackLength: 1, eligibility: "ANY_ENROLLED" },
  });
  console.log("java course review config: numeric 1-10, attributed, min 3 reviews");

  for (const r of TEST_STUDENTS) {
    let user = await prisma.user.findUnique({ where: { email: r.email } });
    if (!user) {
      user = await prisma.user.create({
        data: { email: r.email, name: r.name, username: r.username, emailVerified: true, locale: "en" },
      });
      await prisma.account.create({
        data: { accountId: user.id, providerId: "credential", userId: user.id, password: await hashPassword(REVIEWER_PASSWORD) },
      });
      await prisma.roleAssignment.create({ data: { userId: user.id, role: "STUDENT", grantedByUserId: INSTRUCTOR_ID } });
      console.log(`created ${r.email} -> ${user.id}`);
    }
    const enr = await prisma.enrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId: COURSE_ID } } });
    if (!enr) {
      await prisma.enrollment.create({ data: { userId: user.id, courseId: COURSE_ID, status: "ACTIVE", enrolledAt: new Date() } });
      await prisma.course.update({ where: { id: COURSE_ID }, data: { enrolledCount: { increment: 1 } } });
      console.log(`enrolled ${r.email} in java course`);
    }
    const enr2 = await prisma.enrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId: CONFIG_COURSE_ID } } });
    if (!enr2) {
      await prisma.enrollment.create({ data: { userId: user.id, courseId: CONFIG_COURSE_ID, status: "ACTIVE", enrolledAt: new Date() } });
      await prisma.course.update({ where: { id: CONFIG_COURSE_ID }, data: { enrolledCount: { increment: 1 } } });
      console.log(`enrolled ${r.email} in html css js course`);
    }
  }

  // ─── html css js course: pass/fail + text rubric, anonymous + deadline config ───
  const cleanCrit2 = await prisma.rubricCriterion.count({ where: { courseId: CONFIG_COURSE_ID } });
  if (cleanCrit2 > 0) {
    await prisma.rubricCriterion.deleteMany({ where: { courseId: CONFIG_COURSE_ID } });
    console.log(`deleted ${cleanCrit2} rubric criteria from html css js course`);
  }
  await prisma.projectSubmission.deleteMany({ where: { courseId: CONFIG_COURSE_ID } });
  const crits2 = [
    { title: "Code Review", maxScore: 1, type: "PASS_FAIL", required: true, sortOrder: 1 },
    { title: "Accessibility", maxScore: 1, type: "PASS_FAIL", required: true, sortOrder: 2 },
    { title: "Written Feedback", maxScore: 1, type: "TEXT", required: true, sortOrder: 3 },
  ];
  for (const c of crits2) {
    await prisma.rubricCriterion.create({ data: { ...c, courseId: CONFIG_COURSE_ID } });
  }
  console.log("created pass/fail + text rubric criteria for html css js course");

  await prisma.peerReviewConfig.upsert({
    where: { courseId: CONFIG_COURSE_ID },
    update: { minReviews: 2, anonymous: true, deadlineDays: 14, minFeedbackLength: 20, eligibility: "ANY_ENROLLED" },
    create: { courseId: CONFIG_COURSE_ID, minReviews: 2, anonymous: true, deadlineDays: 14, minFeedbackLength: 20, eligibility: "ANY_ENROLLED" },
  });
  console.log("html css js review config: pass/fail + anonymous + 14-day deadline + 20-char min feedback");
  console.log("DONE");
}
main().finally(() => prisma.$disconnect());
