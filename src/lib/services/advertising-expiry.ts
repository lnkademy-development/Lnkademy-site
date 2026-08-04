import { db } from "@/lib/db";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";

/**
 * Background sweep (Prompt 8): transition APPROVED advertising purchases whose
 * placement window has ended to EXPIRED. The Sponsored rail itself already
 * filters placements by `startDate <= now <= endDate`, so this job is status
 * hygiene + lifecycle notifications — not a manual admin cleanup task.
 */
export async function expireExpiredAdvertisingPurchases(): Promise<number> {
  const now = new Date();
  const expired = await db.advertisingPurchase.findMany({
    where: {
      status: "APPROVED",
      endDate: { lt: now },
    },
    include: {
      course: { select: { title: true } },
      plan: { select: { name: true } },
    },
  });

  let count = 0;
  for (const purchase of expired) {
    await db.advertisingPurchase.update({
      where: { id: purchase.id },
      data: { status: "EXPIRED" },
    });
    await createAuditLog({
      actorUserId: purchase.instructorId,
      action: "advertising.purchase.expire",
      targetType: "AdvertisingPurchase",
      targetId: purchase.id,
      details: {
        courseId: purchase.courseId,
        planId: purchase.planId,
        planName: purchase.plan.name,
        courseTitle: purchase.course.title,
        endDate: purchase.endDate,
      },
    });
    await createNotification({
      userId: purchase.instructorId,
      type: "advertising_expired",
      title: "Advertising Window Ended",
      body: `Your "${purchase.plan.name}" for "${purchase.course.title}" has ended.`,
      link: "/dashboard/instructor/advertising",
    });
    count += 1;
  }

  if (count > 0) {
    console.log(`[advertising-expiry] Expired ${count} advertising purchase(s)`);
  }
  return count;
}
