import { Worker, Job } from "bullmq";
import { recomputeAndPersistScores } from "@/lib/services/recommendation";

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

let _worker: Worker | null = null;

export function getRecommendationWorker(): Worker | null {
  if (_worker) return _worker;

  try {
    _worker = new Worker(
      "recommendations",
      async (job: Job) => {
        const { userId } = job.data;
        if (!userId) {
          console.error("[recommendation-worker] Missing userId in job data");
          return;
        }
        console.log(`[recommendation-worker] Recomputing scores for user ${userId}`);
        await recomputeAndPersistScores(userId);
        console.log(`[recommendation-worker] Done for user ${userId}`);
      },
      {
        connection: { url: REDIS_URL },
        concurrency: 5,
        limiter: {
          max: 20,
          duration: 60000,
        },
      }
    );

    _worker.on("completed", (job) => {
      console.log(`[recommendation-worker] Job ${job.id} completed for user ${job.data.userId}`);
    });

    _worker.on("failed", (job, err) => {
      console.error(`[recommendation-worker] Job ${job?.id} failed:`, err.message);
    });

    console.log("[recommendation-worker] Started");
    return _worker;
  } catch (err) {
    console.error("[recommendation-worker] Failed to start:", err);
    return null;
  }
}

// Start worker on import (server-side only)
if (typeof window === "undefined") {
  getRecommendationWorker();
}
