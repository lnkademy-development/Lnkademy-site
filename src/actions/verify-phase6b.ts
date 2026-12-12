"use server";

import { db } from "@/lib/db";
import { requireDevActionAccess } from "@/lib/dev-access";
import { getCertificateByCode, getMyCertificates } from "@/actions/certificate";
import { issueCourseCertificate } from "@/lib/certificates/issue-course-certificate";

// ─── Helpers ───────────────────────────────────────────

async function cleanupTestData(userId: string, courseId: string) {
  await db.certificate.deleteMany({ where: { userId, courseId } });
  await db.lessonProgress.deleteMany({ where: { userId, lesson: { module: { courseId } } } });
  await db.lesson.deleteMany({ where: { module: { courseId } } });
  await db.module.deleteMany({ where: { courseId } });
  await db.course.delete({ where: { id: courseId } });
}

// ─── Tests ─────────────────────────────────────────────

export async function runPhase6bTests() {
  await requireDevActionAccess("runPhase6bTests");
  const results: { name: string; passed: boolean; detail: string }[] = [];

  // Setup: create a course with 2 modules, 2 lessons each, fully completed by the student
  const instructorId = "cmrwawhon0004s2dchu3g86kc";
  const studentId = "cmrwawhs9000as2dciw47l865";

  const testCourse = await db.course.create({
    data: {
      title: "Phase 6b Test Course",
      slug: `phase6b-test-${Date.now()}`,
      categoryId: "cmrwawhwp000os2dczz6s79wh",
      instructorId,
      price: 0,
      level: "BEGINNER",
      language: "EN",
      status: "PUBLISHED",
      description: "Test course for certificate issuance",
    },
  });

  const mod1 = await db.module.create({
    data: { courseId: testCourse.id, title: "Module 1", sortOrder: 1 },
  });

  const mod2 = await db.module.create({
    data: { courseId: testCourse.id, title: "Module 2", sortOrder: 2 },
  });

  const lesson1 = await db.lesson.create({
    data: { moduleId: mod1.id, title: "Lesson 1", type: "VIDEO", sortOrder: 1, videoUrl: "https://example.com/v1.mp4", videoDurationSec: 120 },
  });

  const lesson2 = await db.lesson.create({
    data: { moduleId: mod1.id, title: "Lesson 2", type: "VIDEO", sortOrder: 2, videoUrl: "https://example.com/v2.mp4", videoDurationSec: 120 },
  });

  const lesson3 = await db.lesson.create({
    data: { moduleId: mod2.id, title: "Lesson 3", type: "VIDEO", sortOrder: 1, videoUrl: "https://example.com/v3.mp4", videoDurationSec: 120 },
  });

  const lesson4 = await db.lesson.create({
    data: { moduleId: mod2.id, title: "Lesson 4", type: "VIDEO", sortOrder: 2, videoUrl: "https://example.com/v4.mp4", videoDurationSec: 120 },
  });

  // Enroll the student in the test course
  await db.enrollment.create({
    data: { userId: studentId, courseId: testCourse.id, status: "ACTIVE" },
  });

  // ─── Test 1: Partial Completion (should NOT issue) ──

  await db.lessonProgress.create({
    data: { userId: studentId, lessonId: lesson1.id, completed: true, completedAt: new Date(), watchedDurationSec: 120 },
  });

  try {
    const result = await issueCourseCertificate({ userId: studentId, courseId: testCourse.id });
    results.push({
      name: "Partial completion does NOT issue certificate",
      passed: result.certificate === null && result.issued === false,
      detail: result.certificate === null ? "PASS — null certificate returned" : `FAIL — returned certificate`,
    });
  } catch (e) {
    results.push({ name: "Partial completion does NOT issue certificate", passed: false, detail: `ERROR: ${e}` });
  }

  // ─── Test 2: Full Completion (should issue) ─────────

  await db.lessonProgress.createMany({
    data: [
      { userId: studentId, lessonId: lesson2.id, completed: true, completedAt: new Date(), watchedDurationSec: 120 },
      { userId: studentId, lessonId: lesson3.id, completed: true, completedAt: new Date(), watchedDurationSec: 120 },
      { userId: studentId, lessonId: lesson4.id, completed: true, completedAt: new Date(), watchedDurationSec: 120 },
    ],
  });

  let firstCode = "";
  try {
    const result = await issueCourseCertificate({ userId: studentId, courseId: testCourse.id });
    firstCode = result.certificate?.verificationCode ?? "";
    results.push({
      name: "Full completion issues certificate",
      passed: result.issued === true && result.certificate !== null && firstCode.length === 12,
      detail: `issued=${result.issued}, code=${firstCode}, length=${firstCode.length}`,
    });
  } catch (e) {
    results.push({ name: "Full completion issues certificate", passed: false, detail: `ERROR: ${e}` });
  }

  // ─── Test 3: Idempotency (second call returns same, issued=false) ──

  try {
    const result = await issueCourseCertificate({ userId: studentId, courseId: testCourse.id });
    results.push({
      name: "Idempotency — second call returns same certificate",
      passed:
        result.issued === false &&
        result.certificate !== null &&
        result.certificate.verificationCode === firstCode,
      detail: `issued=${result.issued}, returnedCode=${result.certificate?.verificationCode ?? "null"}, matches=${result.certificate?.verificationCode === firstCode}`,
    });
  } catch (e) {
    results.push({ name: "Idempotency — second call returns same certificate", passed: false, detail: `ERROR: ${e}` });
  }

  // ─── Test 4: Public verification with valid code ─────

  try {
    const cert = await getCertificateByCode(firstCode);
    results.push({
      name: "Public verify — valid code returns certificate",
      passed: cert !== null && cert.user.name !== undefined && cert.course.title !== undefined,
      detail: `found=${cert !== null}, name=${cert?.user.name ?? "N/A"}, course=${cert?.course.title ?? "N/A"}`,
    });
  } catch (e) {
    results.push({ name: "Public verify — valid code returns certificate", passed: false, detail: `ERROR: ${e}` });
  }

  // ─── Test 5: Public verification with invalid code ───

  try {
    const cert = await getCertificateByCode("ZZZZZZZZZZZZ");
    results.push({
      name: "Public verify — invalid code returns null",
      passed: cert === null,
      detail: `returned=${cert === null ? "null" : "certificate"}`,
    });
  } catch (e) {
    results.push({ name: "Public verify — invalid code returns null", passed: false, detail: `ERROR: ${e}` });
  }

  // ─── Test 6: getMyCertificates returns the certificate ──

  try {
    const certs = await getMyCertificates();
    const found = certs.find((c) => c.verificationCode === firstCode);
    results.push({
      name: "getMyCertificates includes issued certificate",
      passed: found !== undefined,
      detail: `found=${found !== undefined}, total=${certs.length}`,
    });
  } catch (e) {
    results.push({ name: "getMyCertificates includes issued certificate", passed: false, detail: `ERROR: ${e}` });
  }

  // ─── Cleanup ─────────────────────────────────────────

  await cleanupTestData(studentId, testCourse.id);
  await db.enrollment.deleteMany({ where: { courseId: testCourse.id } });

  return results;
}
