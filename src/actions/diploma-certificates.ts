"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { storage } from "@/lib/storage";
import { certificatePdfBuffer } from "@/lib/certificates/pdf";
import type { CertificatePdfData } from "@/lib/certificates/pdf";
import {
  resolveCertificateTemplate,
  generateVerificationCode,
  certificateVerifyUrl,
} from "@/lib/certificates/templates";
import { resolveStorageLogoDataUrl, resolveUrlLogoDataUrl } from "@/lib/certificates/logos";

function isPrismaUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002";
}

/**
 * Issues a diploma-completion certificate once a student has COMPLETED every
 * component course of a PUBLISHED diploma they purchased. Idempotent — returns
 * the existing certificate on repeat calls. Never throws for non-completion —
 * the caller invokes this best-effort after each course certificate is issued.
 */
export async function tryIssueDiplomaCertificate(
  userId: string,
  diplomaId: string,
): Promise<{ issued: boolean; certificateId: string | null }> {
  const existing = await db.diplomaCertificate.findUnique({
    where: { userId_diplomaId: { userId, diplomaId } },
    select: { id: true },
  });
  if (existing) return { issued: false, certificateId: existing.id };

  const diploma = await db.diploma.findUnique({
    where: { id: diplomaId },
    select: {
      id: true,
      slug: true,
      title: true,
      status: true,
      instructor: {
        select: {
          name: true,
          instructorProfile: {
            select: { organization: { select: { name: true, logoUrl: true } } },
          },
        },
      },
      courses: { select: { courseId: true, course: { select: { title: true } } } },
      certificateLogoKey: true,
      certificateIncludeInstructorLogo: true,
      certificateIncludeOrganizationLogo: true,
    },
  });
  if (!diploma) return { issued: false, certificateId: null };
  if (diploma.status !== "PUBLISHED") return { issued: false, certificateId: null };

  const organizationName = diploma.instructor.instructorProfile?.organization?.name ?? null;
  const organizationLogoUrl = diploma.instructor.instructorProfile?.organization?.logoUrl ?? null;

  const componentIds = diploma.courses.map((c) => c.courseId);
  if (componentIds.length === 0) return { issued: false, certificateId: null };

  // Must actually own the diploma (purchased it), and own it as COMPLETED/ACTIVE.
  const ownership = await db.enrollment.findFirst({
    where: { userId, diplomaId, status: { in: ["ACTIVE", "COMPLETED"] } },
    select: { id: true },
  });
  if (!ownership) return { issued: false, certificateId: null };

  const completed = await db.enrollment.count({
    where: { userId, courseId: { in: componentIds }, status: "COMPLETED" },
  });
  if (completed < componentIds.length) return { issued: false, certificateId: null };

  const recipient = await db.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });
  if (!recipient) return { issued: false, certificateId: null };

  const template = await resolveCertificateTemplate("DIPLOMA");
  const verificationCode = generateVerificationCode();
  const instructorLogoDataUrl =
    diploma.certificateIncludeInstructorLogo && diploma.certificateLogoKey
      ? await resolveStorageLogoDataUrl(diploma.certificateLogoKey)
      : null;
  const organizationLogoDataUrl = organizationLogoUrl
    ? await resolveUrlLogoDataUrl(organizationLogoUrl)
    : null;

  let certificate: { id: string; verificationCode: string; issuedAt: Date };
  try {
    certificate = await db.diplomaCertificate.create({
      data: {
        userId,
        diplomaId,
        verificationCode,
        certificateTemplateId: template.id ?? null,
        organizationName,
        organizationLogoUrl,
      },
      select: { id: true, verificationCode: true, issuedAt: true },
    });
  } catch (err: unknown) {
    // Concurrent hook (e.g. two component completions) created it first — reuse it.
    if (isPrismaUniqueViolation(err)) {
      const existing = await db.diplomaCertificate.findUnique({
        where: { userId_diplomaId: { userId, diplomaId } },
        select: { id: true },
      });
      if (existing) return { issued: false, certificateId: existing.id };
    }
    throw err;
  }

  const pdfKey = `certificates/diploma/${certificate.id}.pdf`;

  // ─── Component course titles as array ─────────────────────────
  const courseTitles = diploma.courses.map((c) => c.course.title);

  // ─── Aggregate grade across component courses ─────────────────
  let gradeText: string | null = null;
  // Get all quizzes across all component courses
  const componentCourseIds = diploma.courses.map((c) => c.courseId);
  const componentLessons = await db.lesson.findMany({
    where: { module: { courseId: { in: componentCourseIds } } },
    select: { id: true, type: true },
  });
  const quizLessonIds = componentLessons.filter((l) => l.type === "QUIZ").map((l) => l.id);
  const peerReviewLessonIds = componentLessons.filter((l) => l.type === "PEER_REVIEW").map((l) => l.id);

  if (quizLessonIds.length > 0) {
    const quizAttempts = await db.quizAttempt.findMany({
      where: {
        userId,
        lessonId: { in: quizLessonIds },
        status: { in: ["PASSED", "FAILED"] },
      },
      select: { gradePercent: true },
      distinct: ["lessonId"],
    });
    if (quizAttempts.length > 0) {
      const avgQuiz = Math.round(
        quizAttempts.reduce((sum, a) => sum + a.gradePercent, 0) / quizAttempts.length
      );
      gradeText = `Quiz Average: ${avgQuiz}%`;
    }
  }
  if (peerReviewLessonIds.length > 0) {
    const reviewedSubmissions = await db.projectSubmission.findMany({
      where: {
        userId,
        lessonId: { in: peerReviewLessonIds },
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

  const pdfBuffer = certificatePdfBuffer(template, {
    recipientName: recipient.name,
    mainLine: diploma.title,
    instructorLogoDataUrl,
    organizationLogoDataUrl,
    organizationName,
    syllabus: courseTitles,
    gradeText,
    details: [
      { label: "Diploma", value: diploma.title },
      { label: "Instructor", value: diploma.instructor.name },
      ...(organizationName ? [{ label: "Certified by", value: organizationName }] : []),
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
  });
  await storage.upload(pdfKey, pdfBuffer, "application/pdf");

  await db.diplomaCertificate.update({
    where: { id: certificate.id },
    data: { pdfUrl: `/api/storage/signed?key=${encodeURIComponent(pdfKey)}` },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "certificate.diploma.issued",
    targetType: "DiplomaCertificate",
    targetId: certificate.id,
    details: {
      userId,
      diplomaId,
      diplomaTitle: diploma.title,
      verificationCode,
    },
  });

  await createNotification({
    userId,
    type: "diploma_certificate_issued",
    title: "Diploma Certificate Issued",
    body: `Congratulations! You've earned a diploma certificate for completing "${diploma.title}".`,
    link: `/verify/${verificationCode}`,
  });

  return { issued: true, certificateId: certificate.id };
}

export async function getDiplomaCertificateByCode(code: string) {
  return db.diplomaCertificate.findUnique({
    where: { verificationCode: code.toUpperCase() },
    select: {
      id: true,
      verificationCode: true,
      issuedAt: true,
      pdfUrl: true,
      organizationName: true,
      organizationLogoUrl: true,
      certificateTemplateId: true,
      user: { select: { name: true, username: true } },
      diploma: {
        select: {
          title: true,
          slug: true,
          description: true,
          instructor: { select: { name: true, username: true } },
        },
      },
    },
  });
}

export async function getMyDiplomaCertificates() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  return db.diplomaCertificate.findMany({
    where: { userId: session.user.id },
    orderBy: { issuedAt: "desc" },
    select: {
      id: true,
      verificationCode: true,
      issuedAt: true,
      organizationName: true,
      organizationLogoUrl: true,
      diploma: {
        select: {
          title: true,
          slug: true,
          instructor: { select: { name: true } },
        },
      },
    },
  });
}

// ─── Regenerate PDF for an existing diploma certificate ────────

export async function regenerateDiplomaCertificatePdf(certificateId: string) {
  const cert = await db.diplomaCertificate.findUnique({
    where: { id: certificateId },
    select: {
      id: true,
      verificationCode: true,
      issuedAt: true,
      organizationName: true,
      organizationLogoUrl: true,
      certificateTemplateId: true,
      user: { select: { name: true } },
      diploma: {
        select: {
          title: true,
          slug: true,
          certificateLogoKey: true,
          certificateIncludeInstructorLogo: true,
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
          courses: {
            select: { course: { select: { title: true } } },
          },
        },
      },
    },
  });
  if (!cert) throw new Error("NOT_FOUND");

  const organizationName = cert.organizationName || cert.diploma.instructor.instructorProfile?.organization?.name || null;
  const organizationLogoUrl = cert.organizationLogoUrl || cert.diploma.instructor.instructorProfile?.organization?.logoUrl || null;

  const template = await resolveCertificateTemplate("DIPLOMA", cert.certificateTemplateId);
  const instructorLogoDataUrl =
    cert.diploma.certificateIncludeInstructorLogo && cert.diploma.certificateLogoKey
      ? await resolveStorageLogoDataUrl(cert.diploma.certificateLogoKey)
      : null;
  const organizationLogoDataUrl = organizationLogoUrl
    ? await resolveUrlLogoDataUrl(organizationLogoUrl)
    : null;

  const pdfKey = `certificates/diploma/${cert.id}.pdf`;
  const pdfBuffer = certificatePdfBuffer(template, {
    recipientName: cert.user.name,
    mainLine: cert.diploma.title,
    instructorLogoDataUrl,
    organizationLogoDataUrl,
    organizationName,
    details: [
      { label: "Diploma", value: cert.diploma.title },
      { label: "Instructor", value: cert.diploma.instructor.name },
      ...(organizationName ? [{ label: "Certified by", value: organizationName }] : []),
      ...(cert.diploma.courses.length > 0
        ? [{ label: "Courses", value: cert.diploma.courses.map((c) => c.course.title).join(", ") }]
        : []),
      {
        label: "Date Issued",
        value: cert.issuedAt.toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
      },
    ],
    code: cert.verificationCode,
    dateIssued: cert.issuedAt.toLocaleDateString("en-US"),
    verifyUrl: certificateVerifyUrl(cert.verificationCode),
  });
  await storage.upload(pdfKey, pdfBuffer, "application/pdf");

  await db.diplomaCertificate.update({
    where: { id: cert.id },
    data: {
      pdfUrl: `/api/storage/signed?key=${encodeURIComponent(pdfKey)}`,
      organizationName,
      organizationLogoUrl,
    },
  });

  return { pdfUrl: `/api/storage/signed?key=${encodeURIComponent(pdfKey)}` };
}

// ─── Bulk regenerate all diploma certificate PDFs (admin) ──────

export async function regenerateAllDiplomaCertificatePdfs() {
  const certs = await db.diplomaCertificate.findMany({
    select: { id: true },
    orderBy: { issuedAt: "asc" },
  });

  let regenerated = 0;
  for (const cert of certs) {
    try {
      await regenerateDiplomaCertificatePdf(cert.id);
      regenerated++;
    } catch {
      // skip failures
    }
  }
  return { total: certs.length, regenerated };
}
