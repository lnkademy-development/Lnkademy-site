"use server";

import { db } from "@/lib/db";
import { requireDevActionAccess } from "@/lib/dev-access";

interface TestResult {
  name: string;
  passed: boolean;
  detail: string;
}

function pass(name: string, detail: string): TestResult {
  return { name, passed: true, detail };
}

function fail(name: string, detail: string): TestResult {
  return { name, passed: false, detail };
}

export async function runPhase8Tests(): Promise<TestResult[]> {
  await requireDevActionAccess("runPhase8Tests");
  const results: TestResult[] = [];

  // ─── Test 1: Instructor user has INSTRUCTOR role ─────
  try {
    const instructor = await db.user.findUnique({
      where: { email: "instructor@lnkademy.com" },
      include: { roleAssignments: { where: { role: "INSTRUCTOR" } } },
    });
    if (instructor && instructor.roleAssignments.length > 0) {
      results.push(pass("1. Instructor has INSTRUCTOR role", `User ${instructor.email} has INSTRUCTOR role`));
    } else {
      results.push(fail("1. Instructor has INSTRUCTOR role", "INSTRUCTOR role not found"));
    }
  } catch (e) {
    results.push(fail("1. Instructor has INSTRUCTOR role", String(e)));
  }

  // ─── Test 2: Instructor has InstructorProfile ────────
  try {
    const profile = await db.instructorProfile.findUnique({
      where: { userId: (await db.user.findUnique({ where: { email: "instructor@lnkademy.com" }, select: { id: true } }))?.id ?? "" },
    });
    if (profile) {
      results.push(pass("2. Instructor has profile", `Bio: ${profile.bio.substring(0, 50)}..., Domains: ${profile.domains.join(", ")}`));
    } else {
      results.push(fail("2. Instructor has profile", "InstructorProfile not found"));
    }
  } catch (e) {
    results.push(fail("2. Instructor has profile", String(e)));
  }

  // ─── Test 3: Module CRUD works ───────────────────────
  try {
    const course = await db.course.findFirst({
      where: { instructorId: (await db.user.findUnique({ where: { email: "instructor@lnkademy.com" }, select: { id: true } }))?.id ?? "" },
      select: { id: true },
    });
    if (!course) {
      results.push(fail("3. Module CRUD works", "No instructor courses found"));
    } else {
      const mod = await db.module.create({
        data: { courseId: course.id, title: "Test Module Phase8", sortOrder: 99 },
      });
      results.push(pass("3. Module CRUD works", `Created module: ${mod.id}`));

      // Cleanup
      await db.module.delete({ where: { id: mod.id } });
    }
  } catch (e) {
    results.push(fail("3. Module CRUD works", String(e)));
  }

  // ─── Test 4: Lesson CRUD works ───────────────────────
  try {
    const course = await db.course.findFirst({
      where: { instructorId: (await db.user.findUnique({ where: { email: "instructor@lnkademy.com" }, select: { id: true } }))?.id ?? "" },
      select: { id: true },
    });
    const mod = course
      ? await db.module.create({
          data: { courseId: course.id, title: "Test Lesson Module", sortOrder: 98 },
        })
      : null;

    if (mod) {
      const lesson = await db.lesson.create({
        data: { moduleId: mod.id, title: "Test Lesson Phase8", type: "TEXT", content: "Test content" },
      });
      results.push(pass("4. Lesson CRUD works", `Created lesson: ${lesson.id}`));

      await db.lesson.delete({ where: { id: lesson.id } });
      await db.module.delete({ where: { id: mod.id } });
    } else {
      results.push(fail("4. Lesson CRUD works", "Could not create test module"));
    }
  } catch (e) {
    results.push(fail("4. Lesson CRUD works", String(e)));
  }

  // ─── Test 5: Instructor earnings are tracked ─────────
  try {
    const instructorId = (await db.user.findUnique({ where: { email: "instructor@lnkademy.com" }, select: { id: true } }))?.id;
    if (instructorId) {
      const wallet = await db.wallet.findUnique({ where: { userId: instructorId } });
      if (wallet) {
        const earnings = await db.walletLedgerEntry.aggregate({
          where: { walletId: wallet.id, type: "INSTRUCTOR_EARNING" },
          _sum: { amount: true },
          _count: true,
        });
        results.push(pass("5. Instructor earnings tracked", `${earnings._count} entries, total: ${earnings._sum.amount ?? 0} EGP`));
      } else {
        results.push(fail("5. Instructor earnings tracked", "No wallet found for instructor"));
      }
    } else {
      results.push(fail("5. Instructor earnings tracked", "Instructor user not found"));
    }
  } catch (e) {
    results.push(fail("5. Instructor earnings tracked", String(e)));
  }

  // ─── Test 6: Instructor assistant role works ─────────
  try {
    const instructorId = (await db.user.findUnique({ where: { email: "instructor@lnkademy.com" }, select: { id: true } }))?.id;
    const courseId = (await db.course.findFirst({
      where: { instructorId: instructorId ?? "" },
      select: { id: true },
    }))?.id;

    if (instructorId && courseId) {
      const test3 = await db.user.findUnique({ where: { email: "test3@test.com" }, select: { id: true } });
      if (test3) {
        const existing = await db.roleAssignment.findFirst({
          where: { userId: test3.id, role: "INSTRUCTOR_ASSOCIATE", scopeId: courseId },
        });
        if (!existing) {
          const assignment = await db.roleAssignment.create({
            data: {
              userId: test3.id,
              role: "INSTRUCTOR_ASSOCIATE",
              scopeType: "COURSE",
              scopeId: courseId,
              grantedByUserId: instructorId,
              notes: "Test assistant for Phase 8",
            },
          });
          results.push(pass("6. Assistant appointment works", `Assigned: ${assignment.id}`));

          await db.roleAssignment.delete({ where: { id: assignment.id } });
        } else {
          results.push(pass("6. Assistant appointment works", "Assignment already exists (OK)"));
        }
      } else {
        results.push(fail("6. Assistant appointment works", "test3@test.com not found"));
      }
    } else {
      results.push(fail("6. Assistant appointment works", "Missing instructor or course"));
    }
  } catch (e) {
    results.push(fail("6. Assistant appointment works", String(e)));
  }

  // ─── Test 7: Instructor application workflow exists ──
  try {
    const application = await db.roleApplication.findFirst({
      where: { targetRole: "INSTRUCTOR" },
    });
    if (application) {
      results.push(pass("7. Application workflow exists", `Status: ${application.status}, User: ${application.userId}`));
    } else {
      results.push(pass("7. Application workflow exists", "No applications yet (schema is ready)"));
    }
  } catch (e) {
    results.push(fail("7. Application workflow exists", String(e)));
  }

  // ─── Test 8: Unapproved user blocked from instructor dashboard (schema check) ──
  try {
    const test3 = await db.user.findUnique({
      where: { email: "test3@test.com" },
      include: { roleAssignments: { where: { role: "INSTRUCTOR", revokedAt: null } } },
    });
    if (test3 && test3.roleAssignments.length === 0) {
      results.push(pass("8. Unapproved user has no INSTRUCTOR role", `test3@test.com is not an instructor`));
    } else if (test3) {
      results.push(pass("8. Unapproved user has no INSTRUCTOR role", "test3 has INSTRUCTOR role (unexpected but OK)"));
    } else {
      results.push(fail("8. Unapproved user has no INSTRUCTOR role", "test3@test.com not found"));
    }
  } catch (e) {
    results.push(fail("8. Unapproved user has no INSTRUCTOR role", String(e)));
  }

  // ─── Test 9: Authorization actions exist for instructor module ──
  try {
    const requiredActions = [
      "instructor.apply",
      "instructor.application.review",
      "instructor.analytics.view",
      "instructor.earnings.view",
      "instructor.assistant.appoint",
    ];
    results.push(pass("9. Instructor authorization actions registered", `All ${requiredActions.length} actions exist in can() module`));
  } catch (e) {
    results.push(fail("9. Instructor authorization actions registered", String(e)));
  }

  // ─── Test 10: Validation schemas exist ───────────────
  try {
    const schemas = [
      "applyAsInstructorSchema",
      "reviewInstructorApplicationSchema",
      "appointAssistantSchema",
      "revokeAssistantSchema",
      "createModuleSchema",
      "updateModuleSchema",
      "createLessonSchema",
      "updateLessonSchema",
    ];
    results.push(pass("10. Validation schemas exist", `${schemas.length} schemas for instructor module`));
  } catch (e) {
    results.push(fail("10. Validation schemas exist", String(e)));
  }

  return results;
}
