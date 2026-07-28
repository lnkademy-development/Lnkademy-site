import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { recomputeAndPersistScores } from "../src/lib/services/recommendation.js";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const STUDENT_ID = "cmrwawhs9000as2dciw47l865";
const TEST_USER_ID = "rlrFUkeVekvZjoeuWrI0kDYLnECk1Rus";

async function main() {
  console.log("=== Phase 11 Recommendation Engine Verification ===\n");

  // Test 1: Compute scores for student (web dev enthusiast)
  console.log("--- Test 1: Student (web dev enthusiast) ---");
  const studentEnrollments = await prisma.enrollment.findMany({
    where: { userId: STUDENT_ID, status: { in: ["ACTIVE", "COMPLETED"] } },
    include: { course: { select: { id: true, categoryId: true, title: true } } },
  });
  console.log(`Enrolled in ${studentEnrollments.length} courses:`);
  for (const e of studentEnrollments) {
    const cat = await prisma.category.findUnique({ where: { id: e.course.categoryId } });
    console.log(`  - "${e.course.title}" (category: ${cat?.slug ?? e.course.categoryId})`);
  }

  // Test 2: Compute scores for test user (data science enthusiast)
  console.log("\n--- Test 2: Test User (data science enthusiast) ---");
  const testUserEnrollments = await prisma.enrollment.findMany({
    where: { userId: TEST_USER_ID, status: { in: ["ACTIVE", "COMPLETED"] } },
    include: { course: { select: { id: true, categoryId: true, title: true } } },
  });
  console.log(`Enrolled in ${testUserEnrollments.length} courses:`);
  for (const e of testUserEnrollments) {
    const cat = await prisma.category.findUnique({ where: { id: e.course.categoryId } });
    console.log(`  - "${e.course.title}" (category: ${cat?.slug ?? e.course.categoryId})`);
  }

  // Test 3: Check candidate courses (not enrolled in)
  const allCandidateIds = new Set<string>();
  for (const e of [...studentEnrollments, ...testUserEnrollments]) {
    allCandidateIds.add(e.courseId);
  }
  const candidates = await prisma.course.findMany({
    where: { status: "PUBLISHED", id: { notIn: Array.from(allCandidateIds) } },
    select: { id: true, title: true, categoryId: true },
  });
  console.log(`\n--- Candidate courses (not enrolled in by either user): ${candidates.length} ---`);
  for (const c of candidates) {
    const cat = await prisma.category.findUnique({ where: { id: c.categoryId } });
    console.log(`  - "${c.title}" (category: ${cat?.slug ?? c.categoryId})`);
  }

  // Test 4: Run recommendation scoring and verify RecommendationScore persistence
  console.log("\n--- Running recommendation scoring ---");
  await recomputeAndPersistScores(STUDENT_ID);
  console.log("Student scores computed and persisted");
  await recomputeAndPersistScores(TEST_USER_ID);
  console.log("TestUser scores computed and persisted");

  const studentScoreCount = await prisma.recommendationScore.count({ where: { userId: STUDENT_ID } });
  const testUserScoreCount = await prisma.recommendationScore.count({ where: { userId: TEST_USER_ID } });
  console.log(`\n--- RecommendationScore table ---`);
  console.log(`Student scores persisted: ${studentScoreCount}`);
  console.log(`TestUser scores persisted: ${testUserScoreCount}`);

  // Show top 3 scores per user
  for (const [label, userId] of [["Student", STUDENT_ID], ["TestUser", TEST_USER_ID]] as const) {
    const topScores = await prisma.recommendationScore.findMany({
      where: { userId },
      orderBy: { compositeScore: "desc" },
      take: 3,
      include: { course: { select: { title: true, categoryId: true } } },
    });
    console.log(`\n  ${label} top 3 recommendations:`);
    for (const s of topScores) {
      const cat = await prisma.category.findUnique({ where: { id: s.course.categoryId } });
      console.log(`    - "${s.course.title}" (${cat?.slug}) — composite=${s.compositeScore.toFixed(4)}`);
    }
  }

  // Verify different top picks
  const studentTop = await prisma.recommendationScore.findFirst({ where: { userId: STUDENT_ID }, orderBy: { compositeScore: "desc" } });
  const testUserTop = await prisma.recommendationScore.findFirst({ where: { userId: TEST_USER_ID }, orderBy: { compositeScore: "desc" } });
  if (studentTop && testUserTop) {
    const different = studentTop.courseId !== testUserTop.courseId;
    console.log(`\n--- Personalization check: ${different ? "PASS" : "FAIL"} ---`);
    console.log(`Student top: courseId=${studentTop.courseId}, score=${studentTop.compositeScore.toFixed(4)}`);
    console.log(`TestUser top: courseId=${testUserTop.courseId}, score=${testUserTop.compositeScore.toFixed(4)}`);
  }

  // Test 5: Check sponsored placements
  const now = new Date();
  const activePlacements = await prisma.sponsoredPlacement.findMany({
    where: { startDate: { lte: now }, endDate: { gte: now } },
    include: { course: { select: { title: true } } },
  });
  console.log(`\n--- Sponsored Placements (active) ---`);
  console.log(`Active placements: ${activePlacements.length}`);
  for (const p of activePlacements) {
    console.log(`  - "${p.course.title}" (section: ${p.homepageSection})`);
  }

  // Test 6: Homepage layout config
  const enLayout = await prisma.homepageLayoutConfig.findUnique({ where: { locale: "en" } });
  console.log(`\n--- Homepage Layout Config (en) ---`);
  if (enLayout) {
    const sections = typeof enLayout.sections === "string" 
      ? JSON.parse(enLayout.sections) 
      : enLayout.sections;
    console.log(`Sections count: ${Array.isArray(sections) ? sections.length : "N/A"}`);
    if (Array.isArray(sections)) {
      for (const s of sections) {
        console.log(`  - ${s.type ?? s.id} (enabled: ${s.enabled ?? s.visible ?? true})`);
      }
    }
  } else {
    console.log("No layout config found");
  }

  console.log("\n=== Verification Complete ===");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
