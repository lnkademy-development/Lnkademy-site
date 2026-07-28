import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("Seeding enrollments for recommendation testing...\n");

  const studentId = "cmrwawhs9000as2dciw47l865";
  const testUserId = "rlrFUkeVekvZjoeuWrI0kDYLnECk1Rus";

  // Courses by category for different enrollment patterns
  const webDevCourses = [
    "cmrwp5s7j0000dydc926q32l0", // Complete Web Development Bootcamp 2026
    "cmrwp5s8q000ddydcyqrnkzwj", // Advanced React Patterns & Architecture
  ];
  const mobileCourses = [
    "cmrwp5s8t000edydcej8wbbfk", // Flutter & Dart: The Complete Guide
  ];
  const dataScienceCourses = [
    "cmrwp5s8y000fdydcohdzio57", // Python for Data Science & Machine Learning
  ];
  const aiCourses = [
    "cmrwp5sa5000xdydcdirjckxc", // AI & Machine Learning
  ];
  const cyberCourses = [
    "cmrwp5s9o000tdydch3i1gk6v", // Cybersecurity Fundamentals
  ];

  // ─── Student (cmrwawhs9000as2dciw47l865): Web Dev enthusiast ───
  // Enrolled in 3 web dev courses + 1 mobile → high affinity for web-development category
  const studentEnrollments = [
    ...webDevCourses,
    ...mobileCourses,
  ];

  console.log("Creating enrollments for Demo Student (web dev enthusiast)...");
  for (const courseId of studentEnrollments) {
    const existing = await prisma.enrollment.findFirst({
      where: { userId: studentId, courseId },
    });
    if (!existing) {
      await prisma.enrollment.create({
        data: {
          userId: studentId,
          courseId,
          status: "ACTIVE",
          enrolledAt: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000), // random within last 7 days
        },
      });
      await prisma.course.update({
        where: { id: courseId },
        data: { enrolledCount: { increment: 1 } },
      });
    }
  }
  console.log(`  Enrolled student in ${studentEnrollments.length} courses (web dev + mobile)`);

  // ─── Test User (rlrFUkeVekvZjoeuWrI0kDYLnECk1Rus): Data Science enthusiast ───
  // Enrolled in 2 data science/AI courses + 1 cybersecurity → high affinity for data-science category
  const testUserEnrollments = [
    ...dataScienceCourses,
    ...aiCourses,
    ...cyberCourses,
  ];

  console.log("Creating enrollments for Test User (data science enthusiast)...");
  for (const courseId of testUserEnrollments) {
    const existing = await prisma.enrollment.findFirst({
      where: { userId: testUserId, courseId },
    });
    if (!existing) {
      await prisma.enrollment.create({
        data: {
          userId: testUserId,
          courseId,
          status: "ACTIVE",
          enrolledAt: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000),
        },
      });
      await prisma.course.update({
        where: { id: courseId },
        data: { enrolledCount: { increment: 1 } },
      });
    }
  }
  console.log(`  Enrolled test user in ${testUserEnrollments.length} courses (data science + AI + cyber)`);

  // ─── Wallets: ensure both users have enough balance ───
  for (const userId of [studentId, testUserId]) {
    const wallet = await prisma.wallet.findUnique({ where: { userId } });
    if (wallet && Number(wallet.balance) < 1000) {
      await prisma.wallet.update({
        where: { userId },
        data: { balance: 1000 },
      });
      console.log(`  Topped up wallet for ${userId} to 1000 EGP`);
    }
  }

  console.log("\nEnrollment seed complete!");
  console.log(`  Student (${studentId}): enrolled in ${studentEnrollments.length} courses (Web Dev, Mobile)`);
  console.log(`  Test User (${testUserId}): enrolled in ${testUserEnrollments.length} courses (Data Science, AI, Cyber)`);
  console.log("\nExpected: Different recommendation scores per user due to category affinity.");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
