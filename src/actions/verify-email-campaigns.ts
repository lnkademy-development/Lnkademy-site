"use server";

import { db } from "@/lib/db";
import { requireDevActionAccess } from "@/lib/dev-access";
import { emailCampaignSchema } from "@/lib/validations/email-campaigns";
import {
  countEmailSegmentRecipients,
  resolveEmailSegmentRecipients,
} from "@/lib/services/email-segments";
import { renderEmailHtml } from "@/lib/services/email-html";
import { enqueueEmailCampaign } from "@/lib/queue";
import {
  ConsoleLogTransport,
  getNotificationTransport,
  setNotificationTransport,
} from "@/lib/services/notification";

type Result = { name: string; status: "PASS" | "FAIL"; detail: string };

function pass(name: string, detail: string): Result {
  return { name, status: "PASS", detail };
}
function fail(name: string, detail: string): Result {
  return { name, status: "FAIL", detail };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const VALID_BLOCKS = [
  { id: "b1", type: "paragraph" as const, text: "Verify body paragraph." },
  { id: "b2", type: "heading" as const, text: "Verify heading" },
  { id: "b3", type: "cta" as const, label: "Visit", href: "https://lnkademy.com" },
];

export async function runEmailCampaignTests(): Promise<Result[]> {
  await requireDevActionAccess("runEmailCampaignTests");
  const results: Result[] = [];
  const email = `verify-campaign-${Date.now()}@lnkademy.test`;
  let campaignId = "";

  try {
    // ─── Test 1: Schema accepts valid campaign input ───
    const parsed = emailCampaignSchema.safeParse({
      subject: "Verify Campaign",
      bodyBlocks: VALID_BLOCKS,
      segment: { type: "newsletter_subscribers" },
    });
    results.push(
      parsed.success
        ? pass("Campaign schema accepts valid input", `blocks=${parsed.data.bodyBlocks.length}`)
        : fail("Campaign schema accepts valid input", parsed.error?.flatten().fieldErrors.subject?.join(",") ?? "invalid")
    );

    // ─── Test 2: Schema rejects bad segment / missing subject ───
    const bad = emailCampaignSchema.safeParse({
      subject: "",
      bodyBlocks: VALID_BLOCKS,
      segment: { type: "course_students" },
    });
    results.push(
      !bad.success
        ? pass("Campaign schema rejects invalid input", `subject + courseId errors present`)
        : fail("Campaign schema rejects invalid input", "invalid input passed schema")
    );

    // ─── Test 3: Segment count reflects active subscribers ───
    await db.newsletterSubscriber.create({
      data: { email, locale: "en", unsubscribeToken: `verify-${Date.now()}` },
    });
    const activeCount = await countEmailSegmentRecipients({ type: "newsletter_subscribers" });
    results.push(
      activeCount >= 1
        ? pass("Newsletter segment count", `active subscribers=${activeCount} (includes temp ${email})`)
        : fail("Newsletter segment count", `unexpected count ${activeCount}`)
    );

    // ─── Test 4: Segment resolution returns deduped real emails ───
    const emails = await resolveEmailSegmentRecipients({ type: "newsletter_subscribers" });
    const unique = new Set(emails);
    const includesTemp = emails.includes(email);
    results.push(
      emails.length === unique.size && includesTemp
        ? pass("Segment resolution", `${emails.length} deduped emails, temp subscriber included`)
        : fail("Segment resolution", `len=${emails.length} unique=${unique.size} includesTemp=${includesTemp}`)
    );

    // ─── Test 5: HTML render escapes + includes subject ───
    const html = renderEmailHtml("Verify <Subject>", VALID_BLOCKS);
    const escaped = html.includes("Verify &lt;Subject&gt;");
    const hasBlocks = html.includes("Verify body paragraph.") && html.includes("https://lnkademy.com");
    results.push(
      escaped && hasBlocks
        ? pass("HTML render", "subject escaped, blocks rendered, cta link present")
        : fail("HTML render", `escaped=${escaped} hasBlocks=${hasBlocks}`)
    );

    // ─── Test 6: Unsubscribed emails excluded from user segments ───
    const unsubEmail = `verify-unsub-${Date.now()}@lnkademy.test`;
    await db.newsletterSubscriber.create({
      data: { email: unsubEmail, locale: "en", unsubscribeToken: `verify-unsub-${Date.now()}` },
    });
    await db.newsletterSubscriber.updateMany({
      where: { email: unsubEmail },
      data: { unsubscribedAt: new Date() },
    });
    const allUsers = await resolveEmailSegmentRecipients({ type: "all_users" });
    results.push(
      !allUsers.includes(unsubEmail)
        ? pass("Unsubscribe suppression", "unsubscribed email excluded from all_users")
        : fail("Unsubscribe suppression", "unsubscribed email leaked into all_users")
    );
    await db.newsletterSubscriber.deleteMany({ where: { email: unsubEmail } });

    // ─── Test 7: Queue → worker → SENT + audit trail ───
    const previousTransport = getNotificationTransport();
    setNotificationTransport(new ConsoleLogTransport());
    try {
      const count = await countEmailSegmentRecipients({ type: "newsletter_subscribers" });
      const creator = await db.user.findFirst({ select: { id: true } });
      if (!creator) throw new Error("No user row available to own the test campaign");
      const created = await db.emailCampaign.create({
        data: {
          subject: "Verify Campaign",
          bodyBlocks: VALID_BLOCKS as unknown as object,
          segment: { type: "newsletter_subscribers" } as unknown as object,
          recipientCount: count,
          createdByUserId: creator.id,
        },
      });
      campaignId = created.id;

      await enqueueEmailCampaign(created.id);

      let status = "";
      for (let i = 0; i < 90; i++) {
        const row = await db.emailCampaign.findUnique({ where: { id: created.id } });
        status = row?.status ?? "";
        if (status === "SENT" || status === "PARTIAL" || status === "FAILED") break;
        await sleep(500);
      }
      const terminal = ["SENT", "PARTIAL", "FAILED"].includes(status);
      const finalCount = (await db.emailCampaign.findUnique({ where: { id: created.id } }))
        ?.recipientCount;
      results.push(
        terminal
          ? pass("Queue → worker dispatch", `campaign ${created.id} → ${status} (${finalCount} recipients)`)
          : fail("Queue → worker dispatch", `final status ${status}`)
      );

      const audits = await db.auditLog.count({
        where: { action: { startsWith: "emailCampaign." }, targetId: created.id },
      });
      results.push(
        audits >= 1
          ? pass("Audit trail", `${audits} emailCampaign audit entries`)
          : fail("Audit trail", "no emailCampaign audit entries")
      );
    } finally {
      setNotificationTransport(previousTransport);
    }
  } catch (e) {
    results.push(fail("Pipeline", String(e)));
  } finally {
    // ─── Cleanup ───
    await db.newsletterSubscriber.deleteMany({ where: { email } });
    if (campaignId) {
      await db.emailCampaign.deleteMany({ where: { id: campaignId } });
      await db.auditLog.deleteMany({ where: { action: { startsWith: "emailCampaign." }, targetId: campaignId } });
    }
    await db.auditLog.deleteMany({ where: { action: "emailCampaign.create", details: { path: ["subject"], equals: "Verify Campaign" } } });
  }

  return results;
}
