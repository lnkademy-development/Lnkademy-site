"use server";

import { db } from "@/lib/db";
import {
  activeVerificationWhere,
  allowCertificateVerification,
} from "@/lib/certificates/verification";

/**
 * Public volunteer certificate verification. Like the other code-based flows
 * this is unauthenticated, rate limited, expiry-aware, and returns only the
 * display fields required by `/verify/[code]`.
 */
export async function getVolunteerCertificateByCode(code: string) {
  const verificationCode = await allowCertificateVerification(code);
  if (!verificationCode) return null;

  return db.volunteerCertificate.findUnique({
    where: activeVerificationWhere(verificationCode),
    select: {
      verificationCode: true,
      issuedAt: true,
      title: true,
      message: true,
      user: { select: { name: true } },
      committee: { select: { name: true } },
      issuedBy: { select: { name: true } },
    },
  });
}
