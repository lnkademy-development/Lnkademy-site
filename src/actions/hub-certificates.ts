"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { hasRole, getUserWithRoles, can } from "@/lib/authorization";
import { requireSessionActor } from "@/lib/session";
import { issueHubCertificate } from "@/lib/certificates/issue-hub-certificate";
import {
  activeVerificationWhere,
  allowCertificateVerification,
} from "@/lib/certificates/verification";

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  return { userId: session.user.id, user };
}

/**
 * Thin Server Action boundary. The client-supplied userId is only checked
 * against the Better Auth session; issuance and role authorization live in the
 * trusted non-action service module.
 */
export async function tryIssueHubProgramCertificate(
  userId: string,
  programId: string,
): Promise<{ issued: boolean; certificateId: string | null }> {
  if (typeof userId !== "string" || typeof programId !== "string") {
    throw new Error("BAD_REQUEST: userId and programId are required");
  }
  const sessionUserId = await requireSessionActor(userId);
  return issueHubCertificate(sessionUserId, programId);
}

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
  const verificationCode = await allowCertificateVerification(code);
  if (!verificationCode) return null;

  return db.hubCertificate.findUnique({
    where: activeVerificationWhere(verificationCode),
    select: {
      verificationCode: true,
      issuedAt: true,
      user: { select: { name: true } },
      program: { select: { title: true, track: true } },
    },
  });
}
