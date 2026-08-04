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
