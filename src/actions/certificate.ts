"use server";

import { randomBytes } from "crypto";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { issueCertificateSchema } from "@/lib/validations/wallet";

// ─── Helpers ───────────────────────────────────────────

function generateVerificationCode(): string {
  return randomBytes(6).toString("hex").toUpperCase();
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
    select: { id: true, title: true, instructorId: true },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");

  const totalLessons = await db.lesson.count({
    where: { module: { courseId } },
  });

  if (totalLessons === 0) {
    return { certificate: null, issued: false };
  }

  const completedLessons = await db.lessonProgress.count({
    where: {
      userId,
      completed: true,
      lesson: { module: { courseId } },
    },
  });

  if (completedLessons < totalLessons) {
    return { certificate: null, issued: false };
  }

  const verificationCode = generateVerificationCode();

  const certificate = await db.certificate.create({
    data: {
      userId,
      courseId,
      verificationCode,
    },
    select: { id: true, verificationCode: true, issuedAt: true },
  });

  await db.enrollment.updateMany({
    where: { userId, courseId, status: "ACTIVE" },
    data: { status: "COMPLETED", completedAt: new Date() },
  });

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
