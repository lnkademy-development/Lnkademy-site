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
export async function tryIssueHubProgramCertificate(
  userId: string,
  programId: string,
): Promise<{ issued: boolean; certificateId: string | null }> {
  const existing = await db.hubCertificate.findUnique({
    where: { userId_programId: { userId, programId } },
    select: { id: true },
  });
  if (existing) return { issued: false, certificateId: existing.id };

  const [program, profile, progressRows] = await Promise.all([
    db.learningProgram.findUnique({
      where: { id: programId },
      select: {
        id: true,
        slug: true,
        title: true,
        track: true,
        status: true,
        modules: {
          orderBy: { sortOrder: "asc" },
          select: {
            title: true,
            isExemptSkippable: true,
            lessons: { select: { id: true, title: true, type: true, isRequired: true } },
          },
        },
      },
    }),
    db.instructorProfile.findUnique({
      where: { userId },
      select: { hubTrack: true },
    }),
    db.instructorHubProgress.findMany({
      where: { userId, programId },
      select: { lessonId: true, state: true, watchedDurationSec: true },
    }),
  ]);

  if (!program) return { issued: false, certificateId: null };
  if (program.status !== "PUBLISHED") return { issued: false, certificateId: null };
  if (!profile?.hubTrack) return { issued: false, certificateId: null };

  const progressMap = new Map(
    progressRows.map((r) => [
      r.lessonId,
      { lessonId: r.lessonId, state: r.state, watchedDurationSec: r.watchedDurationSec },
    ]),
  );

  const summary = summarizeProgramCompletion(
    { slug: program.slug, track: program.track, modules: program.modules },
    profile.hubTrack,
    progressMap,
  );
  if (!summary.completed) return { issued: false, certificateId: null };

  const recipient = await db.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });
  if (!recipient) return { issued: false, certificateId: null };

  const template = await resolveCertificateTemplate("HUB");
  const verificationCode = generateVerificationCode();

  const certificate = await db.hubCertificate.create({
    data: {
      userId,
      programId,
      verificationCode,
      certificateTemplateId: template.id ?? null,
    },
    select: { id: true, verificationCode: true, issuedAt: true },
  });

  const pdfKey = `certificates/hub/${certificate.id}.pdf`;
  const pdfBuffer = certificatePdfBuffer(template, {
    recipientName: recipient.name,
    mainLine: program.title,
    details: [
      { label: "Program", value: program.title },
      { label: "Instructor Track", value: profile.hubTrack },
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

  await db.hubCertificate.update({
    where: { id: certificate.id },
    data: { pdfUrl: `/api/storage/signed?key=${encodeURIComponent(pdfKey)}` },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "certificate.hub.issued",
    targetType: "HubCertificate",
    targetId: certificate.id,
    details: {
      userId,
      programId,
      programTitle: program.title,
      verificationCode,
    },
  });

  await createNotification({
    userId,
    type: "certificate_issued",
    title: "Program Completion Certificate",
    body: `Congratulations! You've earned a certificate for completing "${program.title}".`,
    link: `/verify/${verificationCode}`,
  });

  return { issued: true, certificateId: certificate.id };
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
