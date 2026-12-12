"use server";

import { db } from "@/lib/db";
import { requireSessionActor, requireSessionUser } from "@/lib/session";
import { requireCertificateAdminSession } from "@/lib/certificates/auth";
import { issueDiplomaCertificate } from "@/lib/certificates/issue-diploma-certificate";
import { regenerateDiplomaCertificatePdfCore } from "@/lib/certificates/regenerate-diploma-certificate-pdf";
import { isSafeDbId } from "@/lib/certificates/security";
import {
  activeVerificationWhere,
  allowCertificateVerification,
} from "@/lib/certificates/verification";

/**
 * Thin Server Action boundary. The supplied userId must match the Better Auth
 * session; issuance itself lives in a trusted non-action service module.
 */
export async function tryIssueDiplomaCertificate(
  userId: string,
  diplomaId: string,
): Promise<{ issued: boolean; certificateId: string | null }> {
  if (typeof userId !== "string" || typeof diplomaId !== "string") {
    throw new Error("BAD_REQUEST: userId and diplomaId are required");
  }
  const sessionUserId = await requireSessionActor(userId);
  return issueDiplomaCertificate(sessionUserId, diplomaId);
}

/**
 * Public verification is code-based and intentionally unauthenticated. Only
 * display fields are selected so internal IDs, template IDs and storage URLs
 * cannot be harvested through this Server Action.
 */
export async function getDiplomaCertificateByCode(code: string) {
  const verificationCode = await allowCertificateVerification(code);
  if (!verificationCode) return null;

  return db.diplomaCertificate.findUnique({
    where: activeVerificationWhere(verificationCode),
    select: {
      verificationCode: true,
      issuedAt: true,
      organizationName: true,
      organizationLogoUrl: true,
      user: { select: { name: true } },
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

export async function getMyDiplomaCertificates() {
  const { userId } = await requireSessionUser();

  return db.diplomaCertificate.findMany({
    where: { userId },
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

// ─── Admin: Regenerate diploma certificate PDFs ────────

export async function regenerateDiplomaCertificatePdf(certificateId: string) {
  await requireCertificateAdminSession();
  if (!isSafeDbId(certificateId)) {
    throw new Error("BAD_REQUEST: Invalid certificate id");
  }
  return regenerateDiplomaCertificatePdfCore(certificateId);
}
