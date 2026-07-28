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
