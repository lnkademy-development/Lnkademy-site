import { Worker, Job } from "bullmq";
import { expireExpiredAdvertisingPurchases } from "@/lib/services/advertising-expiry";
import { enqueueAdvertisingExpirySweep } from "@/lib/queue";

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

let _worker: Worker | null = null;

/**
 * Periodic expiry worker (Prompt 8). Runs a repeating sweep every 15 minutes
 * that flips APPROVED advertising purchases with an ended window to EXPIRED.
 * The Sponsored rail never depends on this job — its query already filters
 * placements by date — so expiry is purely a background job, not manual
 * cleanup.
 */
export function getAdvertisingExpiryWorker(): Worker | null {
  if (_worker) return _worker;

  try {
    _worker = new Worker(
      "advertising-expiry",
      async (job: Job) => {
        if (job.name !== "sweep") return;
        console.log("[advertising-expiry] Running expiry sweep");
        await expireExpiredAdvertisingPurchases();
      },
      {
        connection: { url: REDIS_URL },
        concurrency: 1,
      }
    );

    _worker.on("completed", (job) => {
      console.log(`[advertising-expiry] Sweep ${job.id} completed`);
    });

    _worker.on("failed", (job, err) => {
      console.error(`[advertising-expiry] Sweep ${job?.id} failed:`, err.message);
    });

    console.log("[advertising-expiry] Worker started");
    void enqueueAdvertisingExpirySweep();
    return _worker;
  } catch (err) {
    console.error("[advertising-expiry] Failed to start:", err);
    return null;
  }
}

// Start worker on import (server-side only)
if (typeof window === "undefined") {
  getAdvertisingExpiryWorker();
}
