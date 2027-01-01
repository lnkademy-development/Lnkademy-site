import { randomBytes } from "crypto";
import { db } from "@/lib/db";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { issueCertificateSchema } from "@/lib/validations/wallet";
import { storage } from "@/lib/storage";
import { certificatePdfBuffer } from "@/lib/certificates/pdf";
import type { CertificatePdfData } from "@/lib/certificates/pdf";
import { resolveCertificateTemplate, certificateVerifyUrl } from "@/lib/certificates/templates";
import { resolveStorageLogoDataUrl, resolveUrlLogoDataUrl } from "@/lib/certificates/logos";
import { tryIssueDiplomaCertificate } from "@/lib/services/diploma-certificate-issuance";

/**
 * Course-certificate issuance.
 *
 * A plain server-side helper, not a server action: it takes a user id, and as an
 * action any client could name another user. Its callers (quiz, lesson and
 * review completion) pass an id they resolved from a session or from the
 * submission they just graded.
 */

function generateVerificationCode(): string {
  return randomBytes(6).toString("hex").toUpperCase();
}

const PDF_STORAGE_PREFIX = "certificates/course";

export async function storeCertificatePdf(
  certId: string,
  template: Parameters<typeof certificatePdfBuffer>[0],
  data: Parameters<typeof certificatePdfBuffer>[1],
): Promise<string> {
  const key = `${PDF_STORAGE_PREFIX}/${certId}.pdf`;
  const buffer = certificatePdfBuffer(template, data);
  await storage.upload(key, buffer, "application/pdf");
  return `/api/storage/signed?key=${encodeURIComponent(key)}`;
}

export async function issueCertificate(input: {
  userId: string;
  courseId: string;
}): Promise<{ certificate: { id: string; verificationCode: string; issuedAt: Date } | null; issued: boolean }> {
  const parsed = issueCertificateSchema.parse(input);
  const { userId, courseId } = parsed;

  const existing = await db.certificate.findUnique({
    where: { userId_courseId: { userId, courseId } },
    select: { id: true, verificationCode: true, issuedAt: true },
  });

  if (existing) {
    return { certificate: existing, issued: false };
  }

  const course = await db.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      title: true,
      instructorId: true,
      level: true,
      category: { select: { name: true } },
      instructor: {
        select: {
          name: true,
          instructorProfile: {
            select: {
              organization: { select: { name: true, logoUrl: true } },
            },
          },
        },
      },
      certificateLogoKey: true,
      certificateIncludeInstructorLogo: true,
      certificateIncludeOrganizationLogo: true,
    },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");

  const organizationName = course.instructor.instructorProfile?.organization?.name ?? null;
  const organizationLogoUrl = course.instructor.instructorProfile?.organization?.logoUrl ?? null;

  const recipient = await db.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });
  if (!recipient) throw new Error("NOT_FOUND: User not found");

  // Fetch all lessons in the course with their types and peer review configs
  const allLessons = await db.lesson.findMany({
    where: { module: { courseId } },
    select: { id: true, type: true, peerReview: true },
  });

  if (allLessons.length === 0) {
    return { certificate: null, issued: false };
  }

  // Identify required lessons:
  // - Non-PEER_REVIEW lessons are always required
  // - PEER_REVIEW lessons are required only when isRequiredForCompletion = true
  const requiredLessonIds: string[] = [];
  const requiredPeerReviewLessonIds: string[] = [];

  for (const lesson of allLessons) {
    if (lesson.type === "PEER_REVIEW") {
      const config = lesson.peerReview as Record<string, unknown> | null;
      const isRequired = config?.isRequiredForCompletion !== false; // default true
      if (isRequired) {
        requiredPeerReviewLessonIds.push(lesson.id);
      }
    } else {
      requiredLessonIds.push(lesson.id);
    }
  }

  // Check non-PEER_REVIEW lessons: all must be completed
  if (requiredLessonIds.length > 0) {
    const completedStandard = await db.lessonProgress.count({
      where: {
        userId,
        completed: true,
        lessonId: { in: requiredLessonIds },
      },
    });
    if (completedStandard < requiredLessonIds.length) {
      return { certificate: null, issued: false };
    }
  }

  // Check required PEER_REVIEW lessons: each must have a REVIEWED submission
  if (requiredPeerReviewLessonIds.length > 0) {
    const reviewedSubmissions = await db.projectSubmission.count({
      where: {
        userId,
        lessonId: { in: requiredPeerReviewLessonIds },
        status: "REVIEWED",
      },
    });
    if (reviewedSubmissions < requiredPeerReviewLessonIds.length) {
      return { certificate: null, issued: false };
    }
  }

  const verificationCode = generateVerificationCode();
  const template = await resolveCertificateTemplate("COURSE");
  const instructorLogoDataUrl =
    course.certificateIncludeInstructorLogo && course.certificateLogoKey
      ? await resolveStorageLogoDataUrl(course.certificateLogoKey)
      : null;
  // Always resolve org logo when org has a logo URL, regardless of toggle.
  // The toggle only controls whether the logo is rendered; "Certified by" always shows.
  const organizationLogoDataUrl = organizationLogoUrl
    ? await resolveUrlLogoDataUrl(organizationLogoUrl)
    : null;

  // ─── Syllabus: module/chapter titles ──────────────────────────
  const modules = await db.module.findMany({
    where: { courseId },
    select: {
      title: true,
      lessons: { select: { id: true, type: true, title: true }, orderBy: { sortOrder: "asc" } },
    },
    orderBy: { sortOrder: "asc" },
  });
  const syllabus: string[] = [];
  let lessonIdx = 0;
  for (const mod of modules) {
    for (const lesson of mod.lessons) {
      lessonIdx++;
      syllabus.push(`${lesson.title}`);
    }
  }

  // ─── Grade computation ────────────────────────────────────────
  let gradeText: string | null = null;
  // Quiz scores
  const quizLessons = allLessons.filter((l) => l.type === "QUIZ");
  if (quizLessons.length > 0) {
    const quizAttempts = await db.quizAttempt.findMany({
      where: {
        userId,
        lessonId: { in: quizLessons.map((l) => l.id) },
        status: { in: ["PASSED", "FAILED"] },
      },
      select: { gradePercent: true, status: true },
      orderBy: { attemptNumber: "desc" },
      distinct: ["lessonId"],
    });
    if (quizAttempts.length > 0) {
      const avgQuiz = Math.round(
        quizAttempts.reduce((sum, a) => sum + a.gradePercent, 0) / quizAttempts.length
      );
      gradeText = `Quiz Average: ${avgQuiz}%`;
    }
  }
  // Peer review scores
  const peerReviewLessons = allLessons.filter((l) => l.type === "PEER_REVIEW");
  if (peerReviewLessons.length > 0) {
    const reviewedSubmissions = await db.projectSubmission.findMany({
      where: {
        userId,
        lessonId: { in: peerReviewLessons.map((l) => l.id) },
        status: "REVIEWED",
      },
      select: { id: true },
    });
    if (reviewedSubmissions.length > 0) {
      const peerReviews = await db.peerReview.findMany({
        where: { submissionId: { in: reviewedSubmissions.map((s) => s.id) } },
        select: { score: true },
      });
      if (peerReviews.length > 0) {
        const avgPeer = (peerReviews.reduce((sum, r) => sum + r.score, 0) / peerReviews.length).toFixed(1);
        const peerText = `Peer Review: ${avgPeer}/5`;
        gradeText = gradeText ? `${gradeText} | ${peerText}` : peerText;
      }
    }
  }
  if (!gradeText) {
    gradeText = "Completed";
  }

  const certificate = await db.certificate.create({
    data: {
      userId,
      courseId,
      verificationCode,
      certificateTemplateId: template.id ?? null,
      organizationName,
      organizationLogoUrl,
    },
    select: { id: true, verificationCode: true, issuedAt: true },
  });

  const pdfUrl = await storeCertificatePdf(
    certificate.id,
    template,
    {
      recipientName: recipient.name,
      mainLine: course.title,
      instructorLogoDataUrl,
      organizationLogoDataUrl,
      organizationName,
      syllabus,
      gradeText,
      details: [
        { label: "Instructor", value: course.instructor.name },
        ...(organizationName ? [{ label: "Certified by", value: organizationName }] : []),
        { label: "Level", value: course.level ?? "" },
        ...(course.category?.name ? [{ label: "Category", value: course.category.name }] : []),
        {
          label: "Date Issued",
          value: certificate.issuedAt.toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
          }),
        },
      ],
      code: verificationCode,
      dateIssued: certificate.issuedAt.toLocaleDateString("en-US"),
      verifyUrl: certificateVerifyUrl(verificationCode),
    },
  );

  await db.certificate.update({
    where: { id: certificate.id },
    data: { pdfUrl },
  });

  await db.enrollment.updateMany({
    where: { userId, courseId, status: "ACTIVE" },
    data: { status: "COMPLETED", completedAt: new Date() },
  });

  // Best-effort: completing a component course may complete a purchased diploma.
  db.diplomaCourse
    .findMany({
      where: { courseId, diploma: { status: "PUBLISHED" } },
      select: { diplomaId: true },
    })
    .then((rows) =>
      Promise.all(rows.map((r) => tryIssueDiplomaCertificate(userId, r.diplomaId)))
    )
    .catch(console.error);

  await createAuditLog({
    actorUserId: userId,
    action: "certificate.issued",
    targetType: "Certificate",
    targetId: certificate.id,
    details: {
      userId,
      courseId,
      courseTitle: course.title,
      verificationCode: certificate.verificationCode,
    },
  });

  await createNotification({
    userId,
    type: "certificate_issued",
    title: "Certificate Issued",
    body: `Congratulations! You've earned a certificate for completing "${course.title}".`,
    link: `/verify/${certificate.verificationCode}`,
  });

  return { certificate, issued: true };
}
