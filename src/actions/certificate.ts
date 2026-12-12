"use server";

import { db } from "@/lib/db";
import { requireSessionActor, requireSessionUser } from "@/lib/session";
import { requireCertificateAdminSession } from "@/lib/certificates/auth";
import {
  issueCourseCertificate,
  type CourseCertificateIssueResult,
} from "@/lib/certificates/issue-course-certificate";
import { regenerateCourseCertificatePdf } from "@/lib/certificates/regenerate-certificate-pdf";
import { isSafeDbId } from "@/lib/certificates/security";
import {
  activeVerificationWhere,
  allowCertificateVerification,
} from "@/lib/certificates/verification";

// ─── Issue Certificate (Idempotent) ────────────────────

/**
 * Thin Server Action boundary. The client-supplied userId is only used to
 * assert that it matches the Better Auth session; all issuance work happens in
 * the trusted non-action service module.
 */
export async function issueCertificate(input: {
  userId: string;
  courseId: string;
}): Promise<CourseCertificateIssueResult> {
  if (
    !input ||
    typeof input.userId !== "string" ||
    typeof input.courseId !== "string"
  ) {
    throw new Error("BAD_REQUEST: userId and courseId are required");
  }
  const userId = await requireSessionActor(input.userId);
  return issueCourseCertificate({ userId, courseId: input.courseId });
}

// ─── Public: Verify Certificate by Code ────────────────

/**
 * Verification is intentionally public and code-based. Only the fields needed
 * to display and re-render the public certificate are returned; internal IDs,
 * template IDs and private storage URLs are never exposed.
 */
export async function getCertificateByCode(code: string) {
  const verificationCode = await allowCertificateVerification(code);
  if (!verificationCode) return null;

  return db.certificate.findUnique({
    where: activeVerificationWhere(verificationCode),
    select: {
      verificationCode: true,
      issuedAt: true,
      user: { select: { name: true } },
      organizationName: true,
      organizationLogoUrl: true,
      course: {
        select: {
          title: true,
          slug: true,
          level: true,
          instructor: { select: { name: true } },
          category: { select: { name: true } },
        },
      },
    },
  });
}

// ─── Authenticated: Get Own Certificates ───────────────

export async function getMyCertificates() {
  const { userId } = await requireSessionUser();

  return db.certificate.findMany({
    where: { userId },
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

// ─── Admin: Regenerate certificate PDFs ────────────────

export async function regenerateCertificatePdf(certificateId: string) {
  await requireCertificateAdminSession();
  if (!isSafeDbId(certificateId)) {
    throw new Error("BAD_REQUEST: Invalid certificate id");
  }
  return regenerateCourseCertificatePdf(certificateId);
}
