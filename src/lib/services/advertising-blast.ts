import { db } from "@/lib/db";
import { createNotification, getNotificationTransport } from "@/lib/services/notification";
import { createAuditLog } from "@/lib/services/audit";
import { renderAdvertisingEmailHtml } from "@/lib/services/email-html";
import { resolveMarketingEmailsForUserIds } from "@/lib/services/email-segments";
import { parseSegment, resolveSegmentUserIds } from "@/lib/services/advertising-segments";
import { isFeatureEnabled } from "@/lib/services/feature-flags";

/**
 * Email-blast dispatch (Prompt 12).
 *
 * On approval of an EMAIL_BLAST / BOTH advertising purchase this resolves the
 * purchase's targeting segment (students actively enrolled in PUBLISHED
 * courses of the segment's category), then for every recipient:
 *   1. creates an in-app `advertising_blast_sent` notification, and
 *   2. sends a real email through the pluggable notification transport
 *      (Resend in production, ConsoleLog in dev) built by
 *      `renderAdvertisingEmailHtml`.
 *
 * Marketing opt-outs are honored: user emails that unsubscribed from the
 * newsletter are excluded from the email send (the in-app notification is
 * still delivered — it is an in-product event, not marketing email).
 *
 * Per-recipient failures are captured and the purchase records
 * `blastEmailSentCount` / `blastEmailFailedCount`; `blastDispatchedAt` is set
 * on completion so a retried job can be skipped idempotently.
 */
export async function dispatchAdvertisingBlast(purchaseId: string): Promise<{
  recipients: number;
  emailsSent: number;
  emailsFailed: number;
  courseTitle: string;
}> {
  const purchase = await db.advertisingPurchase.findUnique({
    where: { id: purchaseId },
    include: {
      instructor: { select: { id: true, name: true } },
      course: { select: { id: true, title: true, slug: true } },
      plan: { select: { name: true, adType: true } },
    },
  });
  if (!purchase) throw new Error(`NOT_FOUND: Advertising purchase ${purchaseId}`);
  if (purchase.blastDispatchedAt) {
    return {
      recipients: 0,
      emailsSent: 0,
      emailsFailed: 0,
      courseTitle: purchase.course.title,
    };
  }

  const segment = parseSegment(purchase.targetingSegment);
  if (!segment) {
    throw new Error(`BAD_REQUEST: Purchase ${purchaseId} has no valid targeting segment`);
  }

  const userIds = await resolveSegmentUserIds(segment);
  const emails = await resolveMarketingEmailsForUserIds(userIds);

  // Check email advertising toggle — when off, skip email dispatch but keep in-app notifications.
  const emailAdsEnabled = await isFeatureEnabled("advertising_email_enabled");

  const origin = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const subject = `Check out "${purchase.course.title}" on LNKADEMY`;
  const html = renderAdvertisingEmailHtml({
    courseTitle: purchase.course.title,
    courseSlug: purchase.course.slug,
    instructorName: purchase.instructor.name,
    planName: purchase.plan.name,
    origin,
  });
  const transport = getNotificationTransport();

  let emailsSent = 0;
  let emailsFailed = 0;

  if (emailAdsEnabled) {
    for (const email of emails) {
      try {
        await transport.send({ to: email, subject, html });
        emailsSent += 1;
      } catch (err) {
        emailsFailed += 1;
        console.error(
          `[advertising-blast] Failed email to ${email}:`,
          err instanceof Error ? err.message : err
        );
      }
    }
  } else {
    console.log(
      `[advertising-blast] Email advertising disabled — skipping ${emails.length} email(s) for purchase ${purchaseId}`
    );
  }

  // In-app notifications go to every resolved user regardless of email opt-out.
  for (const userId of userIds) {
    await createNotification({
      userId,
      type: "advertising_blast_sent",
      title: `Check out "${purchase.course.title}"`,
      body: `Instructor ad: "${purchase.course.title}" may interest you. View it on Lnkademy.`,
      link: `/courses/${purchase.course.slug}`,
    });
  }

  await db.advertisingPurchase.update({
    where: { id: purchaseId },
    data: {
      blastDispatchedAt: new Date(),
      blastEmailSentCount: emailsSent,
      blastEmailFailedCount: emailsFailed,
    },
  });

  await createAuditLog({
    actorUserId: purchase.instructorId,
    action: "advertising.blast.dispatch",
    targetType: "AdvertisingPurchase",
    targetId: purchaseId,
    details: {
      categoryId: segment.categoryId,
      recipients: userIds.length,
      emails: emails.length,
      emailsSent,
      emailsFailed,
    },
  });

  console.log(
    `[advertising-blast] Purchase ${purchaseId} dispatched: ${userIds.length} in-app, ${emailsSent} email(s) sent, ${emailsFailed} failed`
  );

  return {
    recipients: userIds.length,
    emailsSent,
    emailsFailed,
    courseTitle: purchase.course.title,
  };
}
