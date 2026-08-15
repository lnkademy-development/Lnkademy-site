"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { storage } from "@/lib/storage";
import { certificatePdfBuffer } from "@/lib/certificates/pdf";
import {
  resolveCertificateTemplate,
  generateVerificationCode,
  certificateVerifyUrl,
} from "@/lib/certificates/templates";
import { resolveStorageLogoDataUrl } from "@/lib/certificates/logos";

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
      instructor: { select: { name: true } },
      courses: { select: { courseId: true } },
      certificateLogoKey: true,
      certificateIncludeInstructorLogo: true,
    },
  });
  if (!diploma) return { issued: false, certificateId: null };
  if (diploma.status !== "PUBLISHED") return { issued: false, certificateId: null };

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

  let certificate: { id: string; verificationCode: string; issuedAt: Date };
  try {
    certificate = await db.diplomaCertificate.create({
      data: {
        userId,
        diplomaId,
        verificationCode,
        certificateTemplateId: template.id ?? null,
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
  const pdfBuffer = certificatePdfBuffer(template, {
    recipientName: recipient.name,
    mainLine: diploma.title,
    instructorLogoDataUrl,
    details: [
      { label: "Diploma", value: diploma.title },
      { label: "Instructor", value: diploma.instructor.name },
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
