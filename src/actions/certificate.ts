"use server";

import { randomBytes } from "crypto";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { issueCertificateSchema } from "@/lib/validations/wallet";
import { tryIssueDiplomaCertificate } from "@/lib/services/diploma-certificate-issuance";
import { storeCertificatePdf } from "@/lib/services/certificate-issuance";
import { storage } from "@/lib/storage";
import { certificatePdfBuffer } from "@/lib/certificates/pdf";
import type { CertificatePdfData } from "@/lib/certificates/pdf";
import {
  resolveCertificateTemplate,
  certificateVerifyUrl,
} from "@/lib/certificates/templates";
import { resolveStorageLogoDataUrl, resolveUrlLogoDataUrl } from "@/lib/certificates/logos";

// ─── Helpers ───────────────────────────────────────────

// ─── Issue Certificate (Idempotent) ────────────────────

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
      organizationName: true,
      organizationLogoUrl: true,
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
      organizationName: true,
      organizationLogoUrl: true,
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

// ─── Regenerate PDF for an existing course certificate ─────────

export async function regenerateCertificatePdf(certificateId: string) {
  const cert = await db.certificate.findUnique({
    where: { id: certificateId },
    select: {
      id: true,
      verificationCode: true,
      issuedAt: true,
      organizationName: true,
      organizationLogoUrl: true,
      certificateTemplateId: true,
      user: { select: { name: true } },
      course: {
        select: {
          title: true,
          level: true,
          category: { select: { name: true } },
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
        },
      },
    },
  });
  if (!cert) throw new Error("NOT_FOUND");

  const organizationName = cert.organizationName || cert.course.instructor.instructorProfile?.organization?.name || null;
  const organizationLogoUrl = cert.organizationLogoUrl || cert.course.instructor.instructorProfile?.organization?.logoUrl || null;

  const template = await resolveCertificateTemplate("COURSE", cert.certificateTemplateId);
  const instructorLogoDataUrl =
    cert.course.certificateIncludeInstructorLogo && cert.course.certificateLogoKey
      ? await resolveStorageLogoDataUrl(cert.course.certificateLogoKey)
      : null;
  const organizationLogoDataUrl = organizationLogoUrl
    ? await resolveUrlLogoDataUrl(organizationLogoUrl)
    : null;

  const pdfUrl = await storeCertificatePdf(
    cert.id,
    template,
    {
      recipientName: cert.user.name,
      mainLine: cert.course.title,
      instructorLogoDataUrl,
      organizationLogoDataUrl,
      organizationName,
      details: [
        { label: "Instructor", value: cert.course.instructor.name },
        ...(organizationName ? [{ label: "Certified by", value: organizationName }] : []),
        { label: "Level", value: cert.course.level ?? "" },
        ...(cert.course.category?.name ? [{ label: "Category", value: cert.course.category.name }] : []),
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
    },
  );

  await db.certificate.update({
    where: { id: cert.id },
    data: {
      pdfUrl,
      organizationName: organizationName,
      organizationLogoUrl: organizationLogoUrl,
    },
  });

  return { pdfUrl };
}

// ─── Bulk regenerate all course certificate PDFs (admin) ───────

export async function regenerateAllCertificatePdfs() {
  const certs = await db.certificate.findMany({
    select: { id: true },
    orderBy: { issuedAt: "asc" },
  });

  let regenerated = 0;
  for (const cert of certs) {
    try {
      await regenerateCertificatePdf(cert.id);
      regenerated++;
    } catch {
      // skip failures
    }
  }
  return { total: certs.length, regenerated };
}
