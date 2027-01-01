"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { hasRole, getUserWithRoles, can } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { storage } from "@/lib/storage";
import { certificatePdfBuffer } from "@/lib/certificates/pdf";
import {
  resolveCertificateTemplate,
  generateVerificationCode,
  certificateVerifyUrl,
} from "@/lib/certificates/templates";
import { summarizeProgramCompletion } from "@/lib/services/learning-center";

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  return { userId: session.user.id, user };
}

/**
 * Issues a program-completion certificate once an instructor has completed
 * every lesson required for their hub track. Idempotent: returns the existing
 * certificate on repeat calls. Never throws for non-completion — the caller
 * invokes this best-effort after each lesson completion.
 */
// ─── Instructor: Own Hub Certificates ──────────────────

export async function getMyHubCertificates() {
  const { userId, user } = await requireInstructorSession();
  if (!hasRole(user, "INSTRUCTOR") && !can(user, "certificate.hub.view.own")) {
    throw new Error("FORBIDDEN: Instructor role required");
  }

  return db.hubCertificate.findMany({
    where: { userId },
    orderBy: { issuedAt: "desc" },
    select: {
      id: true,
      verificationCode: true,
      issuedAt: true,
      pdfUrl: true,
      program: { select: { id: true, slug: true, title: true, track: true } },
    },
  });
}

// ─── Public: Verify Hub Certificate by Code ────────────

export async function getHubCertificateByCode(code: string) {
  return db.hubCertificate.findUnique({
    where: { verificationCode: code.toUpperCase() },
    select: {
      id: true,
      verificationCode: true,
      issuedAt: true,
      pdfUrl: true,
      certificateTemplateId: true,
      user: { select: { name: true, username: true } },
      program: {
        select: { title: true, slug: true, description: true, track: true },
      },
    },
  });
}
