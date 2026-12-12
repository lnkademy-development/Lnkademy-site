import { Queue } from "bullmq";

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

function createQueue(name: string) {
  return new Queue(name, {
    connection: { url: REDIS_URL },
    defaultJobOptions: {
      removeOnComplete: { age: 3600, count: 100 },
      removeOnFail: { age: 86400, count: 50 },
    },
  });
}

let _recommendations: Queue | null = null;

export function getRecommendationsQueue(): Queue {
  if (!_recommendations) {
    _recommendations = createQueue("recommendations");
  }
  return _recommendations;
}

export async function enqueueRecommendationRecompute(userId: string) {
  const queue = getRecommendationsQueue();
  await queue.add(
    "recompute",
    { userId },
    {
      jobId: `recompute-${userId}`,
      delay: 2000,
      deduplication: { id: `recompute-${userId}` },
    }
  );
}

export async function enqueueBulkRecommendationRecompute(userIds: string[]) {
  const queue = getRecommendationsQueue();
  const jobs = userIds.map((userId) => ({
    name: "recompute" as const,
    data: { userId },
    opts: {
      jobId: `recompute-${userId}`,
      deduplication: { id: `recompute-${userId}` },
    },
  }));
  await queue.addBulk(jobs);
}

// ─── Advertising (Prompt 8) ──────────────────────────────

let _advertisingBlast: Queue | null = null;

export function getAdvertisingBlastQueue(): Queue {
  if (!_advertisingBlast) {
    _advertisingBlast = createQueue("advertising-blast");
  }
  return _advertisingBlast;
}

export async function enqueueAdvertisingBlast(purchaseId: string) {
  const queue = getAdvertisingBlastQueue();
  await queue.add(
    "blast",
    { purchaseId },
    { jobId: `blast-${purchaseId}`, deduplication: { id: `blast-${purchaseId}` } }
  );
}

let _advertisingExpiry: Queue | null = null;

export function getAdvertisingExpiryQueue(): Queue {
  if (!_advertisingExpiry) {
    _advertisingExpiry = createQueue("advertising-expiry");
  }
  return _advertisingExpiry;
}

/**
 * Schedule the periodic expiry sweep (idempotent — bullmq dedupes the
 * repeatable job by its repeat key across restarts).
 */
export async function enqueueAdvertisingExpirySweep() {
  const queue = getAdvertisingExpiryQueue();
  await queue.add(
    "sweep",
    {},
    { repeat: { every: 15 * 60 * 1000 }, jobId: "advertising-expiry-sweep" }
  );
}

// ─── Email Campaigns (Prompt 11) ─────────────────────────

let _emailCampaign: Queue | null = null;

export function getEmailCampaignQueue(): Queue {
  if (!_emailCampaign) {
    _emailCampaign = createQueue("email-campaign");
  }
  return _emailCampaign;
}

export async function enqueueEmailCampaign(campaignId: string) {
  const queue = getEmailCampaignQueue();
  await queue.add(
    "dispatch",
    { campaignId },
    { jobId: `campaign-${campaignId}`, deduplication: { id: `campaign-${campaignId}` } }
  );
}

// ─── Study Reminders (Prompt 13) ─────────────────────────

let _studyReminder: Queue | null = null;

export function getStudyReminderQueue(): Queue {
  if (!_studyReminder) {
    _studyReminder = createQueue("study-reminder");
  }
  return _studyReminder;
}

/**
 * Schedule (or reschedule) a reminder's next occurrence. Uses the reminder id
 * as the jobId so re-adding replaces any pending job — safe on create/edit.
 * Returns the computed occurrence, or null if the reminder should never fire.
 */
export async function enqueueStudyReminder(reminderId: string) {
  const { db } = await import("@/lib/db");
  const { computeNextOccurrence } = await import("@/lib/services/study-reminders");

  const reminder = await db.studyReminder.findUnique({ where: { id: reminderId } });
  if (!reminder) return null;
  if (reminder.state !== "ACTIVE") {
    const queue = getStudyReminderQueue();
    await queue.remove(`reminder-${reminderId}`);
    return null;
  }

  const next = computeNextOccurrence(reminder, new Date());
  if (!next) {
    const queue = getStudyReminderQueue();
    await queue.remove(`reminder-${reminderId}`);
    return null;
  }

  const delay = Math.max(0, next.getTime() - Date.now());
  const queue = getStudyReminderQueue();
  await queue.add(
    "fire",
    { reminderId },
    {
      jobId: `reminder-${reminderId}`,
      delay,
      deduplication: { id: `reminder-${reminderId}` },
    }
  );
  return next;
}

/** Drop any pending job for a reminder (delete / pause / complete). */
export async function removeStudyReminderJob(reminderId: string) {
  const queue = getStudyReminderQueue();
  await queue.remove(`reminder-${reminderId}`);
}

/**
 * Periodic sweep (every 15 min) that guarantees every ACTIVE reminder has a
 * pending next-occurrence job — idempotent by jobId, so it self-heals after a
 * Redis flush or a missed reschedule.
 */
export async function enqueueStudyReminderSweep() {
  const queue = getStudyReminderQueue();
  await queue.add(
    "sweep",
    {},
    { repeat: { every: 15 * 60 * 1000 }, jobId: "study-reminder-sweep" }
  );
}

// ─── Diploma certificate issuance ─────────────────────────

let _diplomaCertificateIssuance: Queue | null = null;

export function getDiplomaCertificateIssuanceQueue(): Queue {
  if (!_diplomaCertificateIssuance) {
    _diplomaCertificateIssuance = createQueue("diploma-certificate-issuance");
  }
  return _diplomaCertificateIssuance;
}

/**
 * Durable replacement for the old fire-and-forget diploma hook. The
 * deterministic jobId + deduplication id make repeated course-completion
 * events idempotent; BullMQ retries a failed PDF generation safely because
 * `issueDiplomaCertificate` itself reuses an existing row.
 */
export async function enqueueDiplomaCertificateIssuance(
  userId: string,
  diplomaId: string,
): Promise<void> {
  const jobId = `diploma-certificate:${userId}:${diplomaId}`;
  const queue = getDiplomaCertificateIssuanceQueue();
  await queue.add(
    "issue",
    { userId, diplomaId },
    {
      jobId,
      deduplication: { id: jobId },
      attempts: 5,
      backoff: { type: "exponential", delay: 30_000 },
      removeOnComplete: { age: 3600, count: 100 },
      removeOnFail: { age: 86400, count: 50 },
    },
  );
}
