import { Worker, Job } from "bullmq";
import { db } from "@/lib/db";
import { getNotificationTransport } from "@/lib/services/notification";
import { renderEmailHtml } from "@/lib/services/email-html";
import { resolveEmailSegmentRecipients } from "@/lib/services/email-segments";
import { emailCampaignSchema } from "@/lib/validations/email-campaigns";
import { createAuditLog } from "@/lib/services/audit";

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

let _worker: Worker | null = null;

/**
 * Email-campaign dispatch worker (Prompt 11).
 *
 * Each job resolves the campaign's recipient segment into the final email list
 * at send time, renders the safe content blocks into HTML once, then delivers
 * per-recipient through the pluggable notification transport (Resend in
 * production, ConsoleLog in dev). Campaign status transitions QUEUED →
 * PROCESSING → SENT / PARTIAL / FAILED.
 */
export function getEmailCampaignWorker(): Worker | null {
  if (_worker) return _worker;

  try {
    _worker = new Worker(
      "email-campaign",
      async (job: Job) => {
        const { campaignId } = job.data;
        if (!campaignId) {
          console.error("[email-campaign] Missing campaignId in job data");
          return;
        }

        const campaign = await db.emailCampaign.findUnique({ where: { id: campaignId } });
        if (!campaign) {
          console.error(`[email-campaign] Campaign ${campaignId} not found`);
          return;
        }
        if (campaign.status !== "QUEUED") {
          console.log(`[email-campaign] Campaign ${campaignId} already processed (${campaign.status})`);
          return;
        }

        const parsed = emailCampaignSchema.safeParse({
          subject: campaign.subject,
          bodyBlocks: campaign.bodyBlocks,
          segment: campaign.segment,
        });
        if (!parsed.success) {
          await db.emailCampaign.update({
            where: { id: campaignId },
            data: { status: "FAILED", startedAt: new Date(), failedCount: campaign.recipientCount },
          });
          console.error(`[email-campaign] Campaign ${campaignId} failed validation`, parsed.error.flatten());
          return;
        }

        await db.emailCampaign.update({
          where: { id: campaignId },
          data: { status: "PROCESSING", startedAt: new Date() },
        });

        const recipients = await resolveEmailSegmentRecipients(parsed.data.segment);
        const html = renderEmailHtml(parsed.data.subject, parsed.data.bodyBlocks);
        const transport = getNotificationTransport();

        await db.emailCampaign.update({
          where: { id: campaignId },
          data: { recipientCount: recipients.length },
        });

        let sent = 0;
        let failed = 0;
        for (const email of recipients) {
          try {
            await transport.send({ to: email, subject: parsed.data.subject, html });
            sent += 1;
          } catch (err) {
            failed += 1;
            console.error(`[email-campaign] Failed send to ${email}:`, err instanceof Error ? err.message : err);
          }
        }

        const status = failed === 0 ? "SENT" : sent > 0 ? "PARTIAL" : "FAILED";
        await db.emailCampaign.update({
          where: { id: campaignId },
          data: { status, failedCount: failed, sentAt: new Date() },
        });

        await createAuditLog({
          actorUserId: campaign.createdByUserId,
          action: "emailCampaign.dispatch",
          targetType: "EmailCampaign",
          targetId: campaignId,
          details: {
            subject: parsed.data.subject,
            segment: parsed.data.segment,
            recipients: recipients.length,
            sent,
            failed,
            status,
          },
        });

        console.log(
          `[email-campaign] Campaign ${campaignId} → ${status}: ${sent} sent, ${failed} failed (of ${recipients.length} recipients)`
        );
      },
      {
        connection: { url: REDIS_URL },
        concurrency: 2,
      }
    );

    _worker.on("completed", (job) => {
      console.log(`[email-campaign] Job ${job.id} completed for campaign ${job.data.campaignId}`);
    });

    _worker.on("failed", (job, err) => {
      console.error(`[email-campaign] Job ${job?.id} failed:`, err.message);
      if (job?.data?.campaignId) {
        db.emailCampaign
          .update({
            where: { id: job.data.campaignId },
            data: { status: "FAILED" },
          })
          .catch(() => undefined);
      }
    });

    console.log("[email-campaign] Worker started");
    return _worker;
  } catch (err) {
    console.error("[email-campaign] Failed to start:", err);
    return null;
  }
}

// Start worker on import (server-side only)
if (typeof window === "undefined") {
  getEmailCampaignWorker();
}
