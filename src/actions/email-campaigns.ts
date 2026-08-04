"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { enqueueEmailCampaign } from "@/lib/queue";
import { emailCampaignSchema } from "@/lib/validations/email-campaigns";
import {
  countEmailSegmentRecipients,
  resolveEmailSegmentRecipients,
} from "@/lib/services/email-segments";
import type {
  EmailCampaignInput,
  EmailSegment,
} from "@/lib/validations/email-campaigns";
import type { SitePageBlock } from "@/lib/validations/site-pages";

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.sitePages.manage")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

function parseBlocks(raw: unknown): SitePageBlock[] {
  if (!raw) return [];
  const parsed = emailCampaignSchema.safeParse({
    subject: "tmp",
    bodyBlocks: raw,
    segment: { type: "all_users" },
  });
  if (!parsed.success) return [];
  return parsed.data.bodyBlocks;
}

function parseSegment(raw: unknown): EmailSegment | null {
  if (!raw) return null;
  const parsed = emailCampaignSchema.safeParse({
    subject: "tmp",
    bodyBlocks: [{ id: "tmp", type: "paragraph" as const, text: "tmp" }],
    segment: raw,
  });
  if (!parsed.success) return null;
  return parsed.data.segment;
}

// ─── Admin: Campaign options ─────────────────────────────

export interface EmailCampaignOption {
  id: string;
  title: string;
  slug: string;
  categoryId: string;
}

export interface EmailCampaignOptions {
  courses: EmailCampaignOption[];
  categories: { id: string; name: string; slug: string }[];
}

export async function getEmailCampaignOptions(): Promise<EmailCampaignOptions> {
  await requireAdminSession();
  const [courses, categories] = await Promise.all([
    db.course.findMany({
      where: { status: "PUBLISHED" },
      select: { id: true, title: true, slug: true, categoryId: true },
      orderBy: { title: "asc" },
    }),
    db.category.findMany({
      select: { id: true, name: true, slug: true },
      orderBy: { name: "asc" },
    }),
  ]);
  return { courses, categories };
}

// ─── Admin: Compose preview ──────────────────────────────

export interface EmailCampaignPreview {
  recipientCount: number;
}

export async function previewEmailCampaign(input: EmailCampaignInput): Promise<EmailCampaignPreview> {
  await requireAdminSession();
  const parsed = emailCampaignSchema.parse(input);
  const recipientCount = await countEmailSegmentRecipients(parsed.segment);
  return { recipientCount };
}

// ─── Admin: Create & dispatch ────────────────────────────

export async function createEmailCampaign(input: EmailCampaignInput) {
  const { userId } = await requireAdminSession();
  const parsed = emailCampaignSchema.parse(input);

  const { allowed } = await checkRateLimit(`email-campaigns:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  const recipientCount = await countEmailSegmentRecipients(parsed.segment);
  if (recipientCount === 0) throw new Error("EMPTY_SEGMENT: No recipients match this segment.");

  const created = await db.emailCampaign.create({
    data: {
      subject: parsed.subject,
      bodyBlocks: parsed.bodyBlocks as unknown as object,
      segment: parsed.segment as unknown as object,
      recipientCount,
      createdByUserId: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "emailCampaign.create",
    targetType: "EmailCampaign",
    targetId: created.id,
    details: { subject: parsed.subject, segment: parsed.segment, recipientCount },
  });

  await enqueueEmailCampaign(created.id);

  await createAuditLog({
    actorUserId: userId,
    action: "emailCampaign.queue",
    targetType: "EmailCampaign",
    targetId: created.id,
    details: { jobId: `campaign-${created.id}` },
  });

  return { id: created.id, status: "QUEUED", recipientCount };
}

// ─── Admin: History ──────────────────────────────────────

export interface EmailCampaignRow {
  id: string;
  subject: string;
  status: string;
  recipientCount: number;
  failedCount: number;
  segment: EmailSegment | null;
  queuedAt: Date;
  startedAt: Date | null;
  sentAt: Date | null;
  createdAt: Date;
  createdByName: string | null;
}

export interface EmailCampaignList {
  rows: EmailCampaignRow[];
  total: number;
  page: number;
  pageSize: number;
}

export async function listEmailCampaigns(
  options: { page?: number; pageSize?: number } = {}
): Promise<EmailCampaignList> {
  await requireAdminSession();
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 20));

  const [rows, total] = await Promise.all([
    db.emailCampaign.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { createdBy: { select: { name: true } } },
    }),
    db.emailCampaign.count(),
  ]);

  return {
    rows: rows.map((c) => ({
      id: c.id,
      subject: c.subject,
      status: c.status,
      recipientCount: c.recipientCount,
      failedCount: c.failedCount,
      segment: parseSegment(c.segment),
      queuedAt: c.queuedAt,
      startedAt: c.startedAt,
      sentAt: c.sentAt,
      createdAt: c.createdAt,
      createdByName: c.createdBy?.name ?? null,
    })),
    total,
    page,
    pageSize,
  };
}

export interface EmailCampaignDetail extends EmailCampaignRow {
  bodyBlocks: SitePageBlock[];
}

export async function getEmailCampaign(id: string): Promise<EmailCampaignDetail | null> {
  await requireAdminSession();
  if (!id) return null;
  const campaign = await db.emailCampaign.findUnique({
    where: { id },
    include: { createdBy: { select: { name: true } } },
  });
  if (!campaign) return null;
  return {
    id: campaign.id,
    subject: campaign.subject,
    status: campaign.status,
    recipientCount: campaign.recipientCount,
    failedCount: campaign.failedCount,
    segment: parseSegment(campaign.segment),
    bodyBlocks: parseBlocks(campaign.bodyBlocks),
    queuedAt: campaign.queuedAt,
    startedAt: campaign.startedAt,
    sentAt: campaign.sentAt,
    createdAt: campaign.createdAt,
    createdByName: campaign.createdBy?.name ?? null,
  };
}

// ─── Admin: Segment recipients (debug/preview) ───────────

export async function getSegmentRecipientEmails(
  segment: EmailSegment,
  limit = 20
): Promise<string[]> {
  await requireAdminSession();
  const emails = await resolveEmailSegmentRecipients(segment);
  return emails.slice(0, limit);
}
