import { Worker, Job } from "bullmq";
import { issueDiplomaCertificate } from "@/lib/certificates/issue-diploma-certificate";
import { isSafeDbId } from "@/lib/certificates/security";

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

export interface DiplomaIssuanceJobData {
  userId: string;
  diplomaId: string;
}

let _worker: Worker<DiplomaIssuanceJobData> | null = null;

export async function processDiplomaIssuanceJob(
  job: Job<DiplomaIssuanceJobData>,
): Promise<void> {
  if (job.name !== "issue") return;

  const { userId, diplomaId } = job.data;
  if (!isSafeDbId(userId) || !isSafeDbId(diplomaId)) {
    throw new Error("INVALID_JOB_DATA");
  }

  // Safe to retry: the issuance service is idempotent and reuses an existing
  // certificate row after a P2002 race.
  await issueDiplomaCertificate(userId, diplomaId);
}

export function getDiplomaCertificateIssuanceWorker(): Worker<DiplomaIssuanceJobData> | null {
  if (_worker) return _worker;

  try {
    _worker = new Worker<DiplomaIssuanceJobData>(
      "diploma-certificate-issuance",
      processDiplomaIssuanceJob,
      { connection: { url: REDIS_URL }, concurrency: 3 },
    );

    _worker.on("failed", (job) => {
      console.error("[diploma-issuance] Job failed", job?.id);
    });

    return _worker;
  } catch {
    console.error("[diploma-issuance] Failed to start worker");
    return null;
  }
}

// Start worker on import (server-side only), matching the existing job modules.
if (typeof window === "undefined") {
  getDiplomaCertificateIssuanceWorker();
}
