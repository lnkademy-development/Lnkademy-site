import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const INSTRUCTOR_ID = "cmrwawhon0004s2dchu3g86kc";
const STUDENT_ID = "cmrwawhs9000as2dciw47l865";
const COURSE_SLUG = "complete-web-development-bootcamp-2026";

async function main() {
  const course = await prisma.course.findUnique({
    where: { slug: COURSE_SLUG },
    select: { id: true, title: true },
  });
  if (!course) {
    console.error(`Course with slug "${COURSE_SLUG}" not found`);
    return;
  }
  console.log(`Seeding Phase 7 data for course: ${course.title}`);

  // ─── Discussion Channel ──────────────────────────────
  const channel = await prisma.discussionChannel.upsert({
    where: { id: "seed-discussion-main" },
    update: {},
    create: {
      id: "seed-discussion-main",
      courseId: course.id,
      name: "General Discussion",
    },
  });
  console.log(`Discussion channel: ${channel.name}`);

  // ─── Discussion Messages ─────────────────────────────
  const msg1 = await prisma.discussionMessage.upsert({
    where: { id: "seed-msg-1" },
    update: {},
    create: {
      id: "seed-msg-1",
      channelId: channel.id,
      authorId: STUDENT_ID,
      content: "How do I set up a React project from scratch? I'm confused about which tool to use.",
      isPinned: false,
    },
  });

  const msg2 = await prisma.discussionMessage.upsert({
    where: { id: "seed-msg-2" },
    update: {},
    create: {
      id: "seed-msg-2",
      channelId: channel.id,
      authorId: INSTRUCTOR_ID,
      content: "Great question! I recommend using Vite for new React projects. It's fast and has excellent TypeScript support. Check the Module 1 lesson on project setup.",
      isPinned: true,
    },
  });

  await prisma.discussionMessage.upsert({
    where: { id: "seed-msg-3" },
    update: {},
    create: {
      id: "seed-msg-3",
      channelId: channel.id,
      authorId: STUDENT_ID,
      content: "Thanks! That makes sense. I'll try Vite.",
      parentMessageId: msg2.id,
      isPinned: false,
    },
  });

  await prisma.discussionMessage.upsert({
    where: { id: "seed-msg-4" },
    update: {},
    create: {
      id: "seed-msg-4",
      channelId: channel.id,
      authorId: STUDENT_ID,
      content: "Can someone explain the difference between `let` and `const` in JavaScript?",
      isPinned: false,
    },
  });

  console.log("4 discussion messages seeded");

  // ─── Rubric Criteria ─────────────────────────────────
  const criteria = [
    { id: "seed-rubric-1", courseId: course.id, title: "Code Quality", maxScore: 5, sortOrder: 0 },
    { id: "seed-rubric-2", courseId: course.id, title: "Design & UX", maxScore: 5, sortOrder: 1 },
    { id: "seed-rubric-3", courseId: course.id, title: "Functionality", maxScore: 5, sortOrder: 2 },
    { id: "seed-rubric-4", courseId: course.id, title: "Documentation", maxScore: 5, sortOrder: 3 },
  ];

  for (const c of criteria) {
    await prisma.rubricCriterion.upsert({
      where: { id: c.id },
      update: {},
      create: c,
    });
  }
  console.log(`${criteria.length} rubric criteria seeded`);

  // ─── Project Submission ──────────────────────────────
  const submission = await prisma.projectSubmission.upsert({
    where: { id: "seed-submission-1" },
    update: {},
    create: {
      id: "seed-submission-1",
      courseId: course.id,
      userId: STUDENT_ID,
      title: "E-Commerce Dashboard",
      description: "A full-stack e-commerce dashboard built with React, Node.js, and PostgreSQL. Features product management, order tracking, and analytics.",
      submissionUrl: "https://github.com/student/ecommerce-dashboard",
      status: "SUBMITTED",
    },
  });
  console.log(`Project submission: ${submission.title}`);

  // ─── Peer Review ─────────────────────────────────────
  const review = await prisma.peerReview.upsert({
    where: { submissionId_reviewerId: { submissionId: submission.id, reviewerId: INSTRUCTOR_ID } },
    update: {},
    create: {
      submissionId: submission.id,
      reviewerId: INSTRUCTOR_ID,
      rubricScores: {
        "seed-rubric-1": 4,
        "seed-rubric-2": 3,
        "seed-rubric-3": 5,
        "seed-rubric-4": 4,
      },
      feedback: "Excellent project! The code is well-structured and the functionality is solid. Design could use some improvements in the responsive layout. Documentation is thorough.",
      score: 4.0,
    },
  });
  console.log(`Peer review: score ${review.score}`);

  console.log("\nPhase 7 seed completed successfully!");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
