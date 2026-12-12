import { db } from "@/lib/db";
import { can, getUserWithRoles, hasRole } from "@/lib/authorization";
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
import { isPrismaUniqueViolation } from "@/lib/certificates/security";

/**
 * Trusted Hub program certificate issuance core. The caller supplies a
 * session-derived user id; role authorization is rechecked here against the
 * database so internal callers cannot bypass it.
 */
export async function issueHubCertificate(
  userId: string,
  programId: string,
): Promise<{ issued: boolean; certificateId: string | null }> {
  if (typeof userId !== "string" || typeof programId !== "string") {
    throw new Error("BAD_REQUEST: userId and programId are required");
  }

  const user = await getUserWithRoles(userId);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!hasRole(user, "INSTRUCTOR") && !can(user, "certificate.hub.issue")) {
    throw new Error("FORBIDDEN: Instructor role required");
  }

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
            lessons: {
              select: { id: true, title: true, type: true, isRequired: true },
            },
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
    progressRows.map((row) => [
      row.lessonId,
      {
        lessonId: row.lessonId,
        state: row.state,
        watchedDurationSec: row.watchedDurationSec,
      },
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

  let certificate: { id: string; verificationCode: string; issuedAt: Date };
  try {
    certificate = await db.hubCertificate.create({
      data: {
        userId,
        programId,
        verificationCode,
        certificateTemplateId: template.id ?? null,
      },
      select: { id: true, verificationCode: true, issuedAt: true },
    });
  } catch (err: unknown) {
    if (isPrismaUniqueViolation(err)) {
      const winner = await db.hubCertificate.findUnique({
        where: { userId_programId: { userId, programId } },
        select: { id: true },
      });
      if (winner) return { issued: false, certificateId: winner.id };
    }
    throw err;
  }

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
