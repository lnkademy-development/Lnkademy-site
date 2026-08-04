import { Worker, Job } from "bullmq";
import { db } from "@/lib/db";
import { createNotification } from "@/lib/services/notification";
import { createAuditLog } from "@/lib/services/audit";
import { parseSegment, resolveSegmentUserIds } from "@/lib/services/advertising-segments";

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

let _worker: Worker | null = null;

/**
 * Email-blast dispatch worker (Prompt 8).
 *
 * On approval of an EMAIL_BLAST / BOTH purchase, the admin action enqueues a
 * blast job. This worker resolves the purchase's targeting segment (see
 * advertising-segments.ts) and delivers an in-app notification to every
 * recipient through the pluggable notification transport. The targeting-segment
 * resolver is the concept Prompt 12 will consume to add a real email transport.
 */
export function getAdvertisingBlastWorker(): Worker | null {
  if (_worker) return _worker;

  try {
    _worker = new Worker(
      "advertising-blast",
      async (job: Job) => {
        const { purchaseId } = job.data;
        if (!purchaseId) {
          console.error("[advertising-blast] Missing purchaseId in job data");
          return;
        }

        const purchase = await db.advertisingPurchase.findUnique({
          where: { id: purchaseId },
          include: {
            course: { select: { id: true, title: true, slug: true } },
            plan: { select: { name: true, adType: true } },
          },
        });
        if (!purchase) {
          console.error(`[advertising-blast] Purchase ${purchaseId} not found`);
          return;
        }
        if (purchase.blastDispatchedAt) {
          console.log(`[advertising-blast] Blast for ${purchaseId} already dispatched`);
          return;
        }

        const segment = parseSegment(purchase.targetingSegment);
        if (!segment) {
          console.error(`[advertising-blast] Purchase ${purchaseId} has no valid targeting segment`);
          return;
        }

        const userIds = await resolveSegmentUserIds(segment);

        let delivered = 0;
        for (const userId of userIds) {
          await createNotification({
            userId,
            type: "advertising_blast_sent",
            title: `Check out "${purchase.course.title}"`,
            body: `Instructor ad: "${purchase.course.title}" may interest you. View it on Lnkademy.`,
            link: `/courses/${purchase.course.slug}`,
          });
          delivered += 1;
        }

        await db.advertisingPurchase.update({
          where: { id: purchaseId },
          data: { blastDispatchedAt: new Date() },
        });

        await createAuditLog({
          actorUserId: purchase.instructorId,
          action: "advertising.blast.dispatch",
          targetType: "AdvertisingPurchase",
          targetId: purchaseId,
          details: { categoryId: segment.categoryId, recipients: delivered },
        });

        console.log(
          `[advertising-blast] Purchase ${purchaseId} dispatched to ${delivered} recipient(s)`
        );
      },
      {
        connection: { url: REDIS_URL },
        concurrency: 3,
      }
    );

    _worker.on("completed", (job) => {
      console.log(`[advertising-blast] Job ${job.id} completed for purchase ${job.data.purchaseId}`);
    });

    _worker.on("failed", (job, err) => {
      console.error(`[advertising-blast] Job ${job?.id} failed:`, err.message);
    });

    console.log("[advertising-blast] Worker started");
    return _worker;
  } catch (err) {
    console.error("[advertising-blast] Failed to start:", err);
    return null;
  }
}

// Start worker on import (server-side only)
if (typeof window === "undefined") {
  getAdvertisingBlastWorker();
}
