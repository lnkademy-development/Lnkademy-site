import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { issueCertificateSchema } from "@/lib/validations/wallet";
import {
  resolveCertificateTemplate,
  generateVerificationCode,
  certificateVerifyUrl,
} from "@/lib/certificates/templates";
import { resolveStorageLogoDataUrl, resolveUrlLogoDataUrl } from "@/lib/certificates/logos";
import { scheduleDiplomaIssuanceAfterCourse } from "@/lib/certificates/diploma-issuance-scheduler";
import { certificatePdfBuffer } from "@/lib/certificates/pdf";
import { storage } from "@/lib/storage";
import { isPrismaUniqueViolation } from "@/lib/certificates/security";

export interface CourseCertificateIssueResult {
  certificate: { id: string; verificationCode: string; issuedAt: Date } | null;
  issued: boolean;
}

interface CourseCertificateEligibility {
  userId: string;
  course: {
    id: string;
    title: string;
    level: string | null;
    category: { name: string } | null;
    instructor: {
      name: string;
      instructorProfile: {
        organization: { name: string; logoUrl: string | null } | null;
      } | null;
    };
    certificateLogoKey: string | null;
    certificateIncludeInstructorLogo: boolean;
    certificateIncludeOrganizationLogo: boolean;
  };
  recipientName: string;
  allLessons: { id: string; type: string; peerReview: unknown }[];
  organizationName: string | null;
  organizationLogoUrl: string | null;
  instructorLogoDataUrl: string | null;
}

function certificateSummary(certificate: {
  id: string;
  verificationCode: string;
  issuedAt: Date;
}) {
  return {
    id: certificate.id,
    verificationCode: certificate.verificationCode,
    issuedAt: certificate.issuedAt,
  };
}

/**
 * Verify all server-side eligibility rules at the trusted service boundary.
 * Every issuance entry point funnels through this function, so internal hooks
 * cannot bypass enrollment or completion checks.
 */
async function loadEligibility(
  userId: string,
  courseId: string,
): Promise<CourseCertificateEligibility | null> {
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      title: true,
      level: true,
      status: true,
      deletedAt: true,
      certificateAvailable: true,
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
  if (course.status !== "PUBLISHED" || course.deletedAt) return null;
  if (!course.certificateAvailable) return null;

  // Enrollment must belong to the authenticated recipient and still be active
  // or completed. Stale lesson progress alone is never enough to issue.
  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
    select: { status: true },
  });
  if (!enrollment || !["ACTIVE", "COMPLETED"].includes(enrollment.status)) {
    return null;
  }

  const recipient = await db.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });
  if (!recipient) return null;

  const allLessons = await db.lesson.findMany({
    where: { module: { courseId } },
    select: { id: true, type: true, peerReview: true },
  });
  if (allLessons.length === 0) return null;

  const requiredLessonIds: string[] = [];
  const requiredPeerReviewLessonIds: string[] = [];
  for (const lesson of allLessons) {
    if (lesson.type === "PEER_REVIEW") {
      const config = lesson.peerReview as Record<string, unknown> | null;
      if (config?.isRequiredForCompletion !== false) {
        requiredPeerReviewLessonIds.push(lesson.id);
      }
    } else {
      requiredLessonIds.push(lesson.id);
    }
  }

  if (requiredLessonIds.length > 0) {
    const completedStandard = await db.lessonProgress.count({
      where: {
        userId,
        completed: true,
        lessonId: { in: requiredLessonIds },
      },
    });
    if (completedStandard < requiredLessonIds.length) return null;
  }

  if (requiredPeerReviewLessonIds.length > 0) {
    const reviewedSubmissions = await db.projectSubmission.count({
      where: {
        userId,
        courseId,
        lessonId: { in: requiredPeerReviewLessonIds },
        status: "REVIEWED",
      },
    });
    if (reviewedSubmissions < requiredPeerReviewLessonIds.length) return null;
  }

  const organizationName =
    course.instructor.instructorProfile?.organization?.name ?? null;
  const organizationLogoUrl =
    course.instructor.instructorProfile?.organization?.logoUrl ?? null;

  const instructorLogoDataUrl =
    course.certificateIncludeInstructorLogo && course.certificateLogoKey
      ? await resolveStorageLogoDataUrl(course.certificateLogoKey)
      : null;

  return {
    userId,
    course,
    recipientName: recipient.name,
    allLessons,
    organizationName,
    organizationLogoUrl,
    instructorLogoDataUrl,
  };
}

async function renderAndStore(
  certificateId: string,
  verificationCode: string,
  issuedAt: Date,
  eligibility: CourseCertificateEligibility,
  template: Parameters<typeof certificatePdfBuffer>[0],
) {
  const { course, recipientName, allLessons, instructorLogoDataUrl } =
    eligibility;

  const modules = await db.module.findMany({
    where: { courseId: course.id },
    select: {
      title: true,
      lessons: {
        select: { id: true, type: true, title: true },
        orderBy: { sortOrder: "asc" },
      },
    },
    orderBy: { sortOrder: "asc" },
  });
  const syllabus: string[] = [];
  for (const mod of modules) {
    for (const lesson of mod.lessons) syllabus.push(lesson.title);
  }

  let gradeText: string | null = null;
  const quizLessons = allLessons.filter((lesson) => lesson.type === "QUIZ");
  if (quizLessons.length > 0) {
    const quizAttempts = await db.quizAttempt.findMany({
      where: {
        userId: eligibility.userId,
        lessonId: { in: quizLessons.map((lesson) => lesson.id) },
        status: { in: ["PASSED", "FAILED"] },
      },
      select: { gradePercent: true, status: true },
      orderBy: { attemptNumber: "desc" },
      distinct: ["lessonId"],
    });
    if (quizAttempts.length > 0) {
      const avgQuiz = Math.round(
        quizAttempts.reduce((sum, attempt) => sum + attempt.gradePercent, 0) /
          quizAttempts.length,
      );
      gradeText = `Quiz Average: ${avgQuiz}%`;
    }
  }

  const peerReviewLessons = allLessons.filter(
    (lesson) => lesson.type === "PEER_REVIEW",
  );
  if (peerReviewLessons.length > 0) {
    const reviewedSubmissions = await db.projectSubmission.findMany({
      where: {
        userId: eligibility.userId,
        courseId: course.id,
        lessonId: { in: peerReviewLessons.map((lesson) => lesson.id) },
        status: "REVIEWED",
      },
      select: { id: true },
    });
    if (reviewedSubmissions.length > 0) {
      const peerReviews = await db.peerReview.findMany({
        where: {
          submissionId: { in: reviewedSubmissions.map((submission) => submission.id) },
        },
        select: { score: true },
      });
      if (peerReviews.length > 0) {
        const avgPeer = (
          peerReviews.reduce((sum, review) => sum + review.score, 0) /
          peerReviews.length
        ).toFixed(1);
        const peerText = `Peer Review: ${avgPeer}/5`;
        gradeText = gradeText ? `${gradeText} | ${peerText}` : peerText;
      }
    }
  }
  if (!gradeText) gradeText = "Completed";

  const organizationLogoDataUrl =
    course.certificateIncludeOrganizationLogo && eligibility.organizationLogoUrl
      ? await resolveUrlLogoDataUrl(eligibility.organizationLogoUrl)
      : null;

  const pdfBuffer = certificatePdfBuffer(template, {
    recipientName,
    mainLine: course.title,
    instructorLogoDataUrl,
    organizationLogoDataUrl,
    organizationName: eligibility.organizationName,
    syllabus,
    gradeText,
    details: [
      { label: "Instructor", value: course.instructor.name },
      ...(eligibility.organizationName
        ? [{ label: "Certified by", value: eligibility.organizationName }]
        : []),
      { label: "Level", value: course.level ?? "" },
      ...(course.category?.name
        ? [{ label: "Category", value: course.category.name }]
        : []),
      {
        label: "Date Issued",
        value: issuedAt.toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
      },
    ],
    code: verificationCode,
    dateIssued: issuedAt.toLocaleDateString("en-US"),
    verifyUrl: certificateVerifyUrl(verificationCode),
  });

  const pdfKey = `certificates/course/${certificateId}.pdf`;
  await storage.upload(pdfKey, pdfBuffer, "application/pdf");
  return `/api/storage/signed?key=${encodeURIComponent(pdfKey)}`;
}

/**
 * Trusted server-side core for course certificate issuance. The caller must
 * supply an identity derived from a Better Auth session or another trusted
 * server-side source. This module is outside "use server" so it cannot be
 * invoked as a Server Action.
 */
export async function issueCourseCertificate(input: {
  userId: string;
  courseId: string;
}): Promise<CourseCertificateIssueResult> {
  const parsed = issueCertificateSchema.parse(input);
  const { userId, courseId } = parsed;

  const existing = await db.certificate.findUnique({
    where: { userId_courseId: { userId, courseId } },
    select: {
      id: true,
      verificationCode: true,
      issuedAt: true,
      pdfUrl: true,
      certificateTemplateId: true,
    },
  });

  if (existing?.pdfUrl) {
    return { certificate: certificateSummary(existing), issued: false };
  }

  const eligibility = await loadEligibility(userId, courseId);
  if (!eligibility) {
    return {
      certificate: existing ? certificateSummary(existing) : null,
      issued: false,
    };
  }

  // Repair a certificate row that was created before a failed PDF upload.
  if (existing && !existing.pdfUrl) {
    const template = await resolveCertificateTemplate(
      "COURSE",
      existing.certificateTemplateId,
    );
    const pdfUrl = await renderAndStore(
      existing.id,
      existing.verificationCode,
      existing.issuedAt,
      eligibility,
      template,
    );
    await db.certificate.update({
      where: { id: existing.id },
      data: { pdfUrl },
    });
    await db.enrollment.updateMany({
      where: { userId, courseId, status: "ACTIVE" },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    return { certificate: certificateSummary(existing), issued: false };
  }

  const verificationCode = generateVerificationCode();
  const template = await resolveCertificateTemplate("COURSE");
  const certificateId = randomUUID();

  let certificate: { id: string; verificationCode: string; issuedAt: Date };
  try {
    certificate = await db.certificate.create({
      data: {
        id: certificateId,
        userId,
        courseId,
        verificationCode,
        certificateTemplateId: template.id ?? null,
        organizationName: eligibility.organizationName,
        organizationLogoUrl: eligibility.organizationLogoUrl,
      },
      select: { id: true, verificationCode: true, issuedAt: true },
    });
  } catch (err: unknown) {
    // Concurrent issuance lost the database uniqueness race: reuse the winner.
    if (isPrismaUniqueViolation(err)) {
      const winner = await db.certificate.findUnique({
        where: { userId_courseId: { userId, courseId } },
        select: { id: true, verificationCode: true, issuedAt: true },
      });
      if (winner) return { certificate: certificateSummary(winner), issued: false };
    }
    throw err;
  }

  const pdfUrl = await renderAndStore(
    certificate.id,
    certificate.verificationCode,
    certificate.issuedAt,
    eligibility,
    template,
  );

  // Certificate visibility and enrollment completion commit together.
  await db.$transaction([
    db.certificate.update({
      where: { id: certificate.id },
      data: { pdfUrl },
    }),
    db.enrollment.updateMany({
      where: { userId, courseId, status: "ACTIVE" },
      data: { status: "COMPLETED", completedAt: new Date() },
    }),
  ]);

  // Completing a component course may complete a purchased diploma. Schedule
  // this durably (with an inline fallback) instead of a fire-and-forget promise.
  const diplomaRows = await db.diplomaCourse.findMany({
    where: { courseId, diploma: { status: "PUBLISHED" } },
    select: { diplomaId: true },
  });
  if (diplomaRows.length > 0) {
    await scheduleDiplomaIssuanceAfterCourse(
      userId,
      diplomaRows.map((row) => row.diplomaId),
    );
  }

  await createAuditLog({
    actorUserId: userId,
    action: "certificate.issued",
    targetType: "Certificate",
    targetId: certificate.id,
    details: {
      userId,
      courseId,
      courseTitle: eligibility.course.title,
      verificationCode: certificate.verificationCode,
    },
  });

  await createNotification({
    userId,
    type: "certificate_issued",
    title: "Certificate Issued",
    body: `Congratulations! You've earned a certificate for completing "${eligibility.course.title}".`,
    link: `/verify/${certificate.verificationCode}`,
  });

  return { certificate: certificateSummary(certificate), issued: true };
}
