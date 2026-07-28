/**
 * Seed script for Phase 4c — Instructor and Student profiles.
 * Run: npx tsx prisma/seed-profiles.ts
 */
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import "dotenv/config";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const db = new PrismaClient({ adapter });

async function main() {
  console.log("Seeding instructor and student profiles...\n");

  // Find the demo users
  const instructor = await db.user.findUnique({ where: { username: "demo-instructor" } });
  const student = await db.user.findUnique({ where: { username: "demo-student" } });
  const admin = await db.user.findUnique({ where: { username: "superadmin" } });

  if (!instructor || !student || !admin) {
    throw new Error("Demo users not found. Run base seed first.");
  }

  // Create InstructorProfile for demo-instructor
  const existingInstructorProfile = await db.instructorProfile.findUnique({
    where: { userId: instructor.id },
  });

  if (!existingInstructorProfile) {
    const profile = await db.instructorProfile.create({
      data: {
        userId: instructor.id,
        bio: "Senior software engineer with 8+ years of experience in full-stack development. Passionate about teaching modern web technologies and helping students build real-world projects. Former tech lead at a major fintech startup.",
        experience: "8+ years in software engineering. Previously tech lead at PayMob. Built and shipped production systems serving 1M+ users. Open source contributor to Next.js and Prisma ecosystems.",
        domains: ["Web Development", "TypeScript", "React", "Node.js", "System Design"],
        socialLinks: {
          twitter: "https://twitter.com/demoinstructor",
          linkedin: "https://linkedin.com/in/demoinstructor",
          github: "https://github.com/demoinstructor",
        },
        verified: true,
      },
    });
    console.log(`Created InstructorProfile for ${instructor.name} (verified: true)`);
  } else {
    console.log(`InstructorProfile already exists for ${instructor.name}`);
  }

  // Create PublicProfile for demo-instructor
  const existingInstructorPublic = await db.publicProfile.findUnique({
    where: { userId: instructor.id },
  });

  if (!existingInstructorPublic) {
    await db.publicProfile.create({
      data: {
        userId: instructor.id,
        bio: "Senior software engineer and educator. Teaching modern web development.",
        visible: true,
      },
    });
    console.log(`Created PublicProfile for ${instructor.name}`);
  } else {
    console.log(`PublicProfile already exists for ${instructor.name}`);
  }

  // Create PublicProfile for demo-student
  const existingStudentPublic = await db.publicProfile.findUnique({
    where: { userId: student.id },
  });

  if (!existingStudentPublic) {
    await db.publicProfile.create({
      data: {
        userId: student.id,
        bio: "Computer science student passionate about learning new technologies. Currently focused on web development and AI.",
        visible: true,
      },
    });
    console.log(`Created PublicProfile for ${student.name}`);
  } else {
    console.log(`PublicProfile already exists for ${student.name}`);
  }

  // Create PublicProfile for superadmin (hidden by default)
  const existingAdminPublic = await db.publicProfile.findUnique({
    where: { userId: admin.id },
  });

  if (!existingAdminPublic) {
    await db.publicProfile.create({
      data: {
        userId: admin.id,
        bio: "Platform administrator.",
        visible: false,
      },
    });
    console.log(`Created PublicProfile for ${admin.name} (visible: false)`);
  } else {
    console.log(`PublicProfile already exists for ${admin.name}`);
  }

  // Verify
  const instructorProfile = await db.instructorProfile.findUnique({
    where: { userId: instructor.id },
  });
  console.log("\n--- Verification ---");
  console.log("InstructorProfile:", instructorProfile ? "EXISTS" : "MISSING");
  console.log("  verified:", instructorProfile?.verified);
  console.log("  domains:", instructorProfile?.domains);

  const publicProfiles = await db.publicProfile.findMany({
    include: { user: { select: { username: true } } },
  });
  console.log("PublicProfiles:", publicProfiles.length);
  for (const pp of publicProfiles) {
    console.log(`  ${pp.user.username}: visible=${pp.visible}, bio="${pp.bio.substring(0, 50)}..."`);
  }

  await db.$disconnect();
  await pool.end();
  console.log("\nDone!");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
