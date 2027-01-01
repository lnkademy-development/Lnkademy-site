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

/**
 * Issues a diploma-completion certificate once a student has COMPLETED every
 * component course of a PUBLISHED diploma they purchased. Idempotent — returns
 * the existing certificate on repeat calls. Never throws for non-completion —
 * the caller invokes this best-effort after each course certificate is issued.
 */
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
