import { createHash } from "crypto";
import { enqueueDiplomaCertificateIssuance } from "@/lib/queue";
import { issueDiplomaCertificate } from "@/lib/certificates/issue-diploma-certificate";
import { createAuditLog } from "@/lib/services/audit";

export interface DiplomaIssuanceScheduleResult {
  queued: number;
  inline: number;
  failed: number;
}

function fingerprint(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 16);
}

async function logFailure(userId: string, diplomaId: string): Promise<void> {
  // Hashes keep the audit trail useful without writing private identifiers.
  const details = {
    user: fingerprint(userId),
    diploma: fingerprint(diplomaId),
  };
  console.error("[diploma-issuance] Issuance failed", details);
  try {
    await createAuditLog({
      actorUserId: userId,
      action: "certificate.diploma.issuance.failed",
      targetType: "DiplomaCertificateIssuance",
      targetId: fingerprint(diplomaId),
      details,
    });
  } catch {
    // Audit failure must not mask the original scheduling failure.
  }
}

/**
 * Schedules diploma issuance after a component course certificate is issued.
 * The normal path is a durable BullMQ job so course completion does not block
 * on PDF generation. If Redis is unavailable, an idempotent inline fallback
 * prevents the request from being silently lost.
 */
export async function scheduleDiplomaIssuanceAfterCourse(
  userId: string,
  diplomaIds: string[],
): Promise<DiplomaIssuanceScheduleResult> {
  const result: DiplomaIssuanceScheduleResult = { queued: 0, inline: 0, failed: 0 };

  for (const diplomaId of diplomaIds) {
    try {
      await enqueueDiplomaCertificateIssuance(userId, diplomaId);
      result.queued += 1;
      continue;
    } catch {
      console.error("[diploma-issuance] Queue unavailable; using inline fallback", {
        diploma: fingerprint(diplomaId),
      });
    }

    try {
      await issueDiplomaCertificate(userId, diplomaId);
      result.inline += 1;
    } catch {
      result.failed += 1;
      await logFailure(userId, diplomaId);
    }
  }

  return result;
}
