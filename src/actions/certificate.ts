"use server";

import { randomBytes } from "crypto";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { issueCertificateSchema } from "@/lib/validations/wallet";
import { tryIssueDiplomaCertificate } from "@/actions/diploma-certificates";
import { storage } from "@/lib/storage";
import { certificatePdfBuffer } from "@/lib/certificates/pdf";
import {
  resolveCertificateTemplate,
  certificateVerifyUrl,
} from "@/lib/certificates/templates";
import { resolveStorageLogoDataUrl } from "@/lib/certificates/logos";

// ─── Helpers ───────────────────────────────────────────

function generateVerificationCode(): string {
  return randomBytes(6).toString("hex").toUpperCase();
}

const PDF_STORAGE_PREFIX = "certificates/course";

async function storeCertificatePdf(
  certId: string,
  template: Parameters<typeof certificatePdfBuffer>[0],
  data: Parameters<typeof certificatePdfBuffer>[1],
): Promise<string> {
  const key = `${PDF_STORAGE_PREFIX}/${certId}.pdf`;
  const buffer = certificatePdfBuffer(template, data);
  await storage.upload(key, buffer, "application/pdf");
  return `/api/storage/signed?key=${encodeURIComponent(key)}`;
}

// ─── Issue Certificate (Idempotent) ────────────────────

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
      instructor: { select: { name: true } },
      certificateLogoKey: true,
      certificateIncludeInstructorLogo: true,
    },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");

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

  const certificate = await db.certificate.create({
    data: {
      userId,
      courseId,
      verificationCode,
      certificateTemplateId: template.id ?? null,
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
      details: [
        { label: "Instructor", value: course.instructor.name },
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

// ─── Public: Verify Certificate by Code ────────────────

export async function getCertificateByCode(code: string) {
  const certificate = await db.certificate.findUnique({
    where: { verificationCode: code },
    select: {
      id: true,
      verificationCode: true,
      issuedAt: true,
      pdfUrl: true,
      certificateTemplateId: true,
      user: {
        select: { name: true, username: true },
      },
      course: {
        select: {
          title: true,
          slug: true,
          description: true,
          level: true,
          language: true,
          instructor: { select: { name: true, username: true } },
          category: { select: { name: true } },
        },
      },
    },
  });

  return certificate;
}

// ─── Authenticated: Get Own Certificates ───────────────

export async function getMyCertificates() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  return db.certificate.findMany({
    where: { userId: session.user.id },
    orderBy: { issuedAt: "desc" },
    select: {
      id: true,
      verificationCode: true,
      issuedAt: true,
      course: {
        select: {
          title: true,
          slug: true,
          instructor: { select: { name: true } },
        },
      },
    },
  });
}
