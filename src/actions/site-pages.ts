"use server";

import { auth } from "@/lib/auth";
import { clientKeyFromHeaders } from "@/lib/api/client-key";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import {
  sitePageSchema,
  siteFooterSchema,
  newsletterSubscribeSchema,
} from "@/lib/validations/site-pages";
import type { SitePageInput, SiteFooterInput, SiteFooterGroup } from "@/lib/validations/site-pages";
import type { SitePageBlock, NewsletterSubscribeInput } from "@/lib/validations/site-pages";

// ─── Shared helpers ─────────────────────────────────────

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
  const parsed = sitePageSchema.safeParse({
    slug: "tmp",
    title: "tmp",
    locale: "en",
    status: "DRAFT",
    blocks: raw,
  });
  if (!parsed.success) return [];
  return parsed.data.blocks;
}

function parseFooterGroups(raw: unknown): SiteFooterGroup[] {
  if (!raw) return [];
  const parsed = siteFooterSchema.safeParse({ locale: "en", groups: raw });
  if (!parsed.success) return [];
  return parsed.data.groups;
}

async function ensureUniquePageSlug(locale: string, baseSlug: string, excludeId?: string): Promise<string> {
  let candidate = baseSlug;
  let counter = 2;
  while (true) {
    const existing = await db.sitePage.findUnique({
      where: { locale_slug: { locale, slug: candidate } },
      select: { id: true },
    });
    if (!existing || existing.id === excludeId) return candidate;
    candidate = `${baseSlug}-${counter}`;
    counter++;
  }
}

// ─── Public reads (no auth) ─────────────────────────────

export interface PublishedSitePage {
  slug: string;
  title: string;
  description: string;
  blocks: SitePageBlock[];
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: Date | null;
}

export async function getPublishedSitePage(slug: string, locale = "en"): Promise<PublishedSitePage | null> {
  if (!slug?.trim()) return null;
  const page = await db.sitePage.findUnique({
    where: { locale_slug: { locale, slug } },
  });
  if (!page || page.status !== "PUBLISHED") return null;
  return {
    slug: page.slug,
    title: page.title,
    description: page.description,
    blocks: parseBlocks(page.blocks),
    seoTitle: page.seoTitle,
    seoDescription: page.seoDescription,
    publishedAt: page.publishedAt,
  };
}

export interface SiteFooterData {
  locale: string;
  groups: SiteFooterGroup[];
}

export async function getSiteFooter(locale = "en"): Promise<SiteFooterData | null> {
  const config = await db.siteFooterConfig.findUnique({ where: { locale } });
  if (!config) return null;
  return {
    locale: config.locale,
    groups: parseFooterGroups(config.groups),
  };
}

// ─── Admin: Site Pages ──────────────────────────────────

export interface SitePageAdminListItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  locale: string;
  status: string;
  publishedAt: Date | null;
  updatedAt: Date;
  updatedByUserId: string;
}

export async function listSitePages(locale = "en"): Promise<SitePageAdminListItem[]> {
  await requireAdminSession();
  const pages = await db.sitePage.findMany({
    where: { locale },
    orderBy: { updatedAt: "desc" },
  });
  return pages.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    description: p.description,
    locale: p.locale,
    status: p.status,
    publishedAt: p.publishedAt,
    updatedAt: p.updatedAt,
    updatedByUserId: p.updatedByUserId,
  }));
}

export interface SitePageAdminDetail extends SitePageAdminListItem {
  blocks: SitePageBlock[];
  seoTitle: string | null;
  seoDescription: string | null;
}

export async function getSitePage(id: string): Promise<SitePageAdminDetail | null> {
  await requireAdminSession();
  if (!id) return null;
  const page = await db.sitePage.findUnique({ where: { id } });
  if (!page) return null;
  return {
    id: page.id,
    slug: page.slug,
    title: page.title,
    description: page.description,
    locale: page.locale,
    status: page.status,
    publishedAt: page.publishedAt,
    updatedAt: page.updatedAt,
    updatedByUserId: page.updatedByUserId,
    blocks: parseBlocks(page.blocks),
    seoTitle: page.seoTitle,
    seoDescription: page.seoDescription,
  };
}

export async function createSitePage(input: SitePageInput) {
  const { userId } = await requireAdminSession();
  const parsed = sitePageSchema.parse(input);

  const { allowed } = await checkRateLimit(`site-pages:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  const slug = await ensureUniquePageSlug(parsed.locale, parsed.slug);
  const created = await db.sitePage.create({
    data: {
      slug,
      title: parsed.title,
      description: parsed.description ?? "",
      blocks: parsed.blocks as unknown as object,
      locale: parsed.locale,
      status: parsed.status,
      seoTitle: parsed.seoTitle ?? null,
      seoDescription: parsed.seoDescription ?? null,
      publishedAt: parsed.status === "PUBLISHED" ? new Date() : null,
      updatedByUserId: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: parsed.status === "PUBLISHED" ? "sitePage.publish" : "sitePage.create",
    targetType: "SitePage",
    targetId: created.id,
    details: { slug, locale: parsed.locale, blockCount: parsed.blocks.length },
  });

  return { id: created.id, slug };
}

export async function updateSitePage(id: string, input: SitePageInput) {
  const { userId } = await requireAdminSession();
  const parsed = sitePageSchema.parse(input);

  const existing = await db.sitePage.findUnique({ where: { id } });
  if (!existing) throw new Error("NOT_FOUND: Page not found");

  const { allowed } = await checkRateLimit(`site-pages:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  const duplicate = await db.sitePage.findUnique({
    where: { locale_slug: { locale: parsed.locale, slug: parsed.slug } },
    select: { id: true },
  });
  if (duplicate && duplicate.id !== id) {
    throw new Error("SLUG_TAKEN: A page with this slug already exists in this locale");
  }

  const statusChanged = existing.status !== parsed.status;
  const updated = await db.sitePage.update({
    where: { id },
    data: {
      slug: parsed.slug,
      title: parsed.title,
      description: parsed.description ?? "",
      blocks: parsed.blocks as unknown as object,
      locale: parsed.locale,
      status: parsed.status,
      seoTitle: parsed.seoTitle ?? null,
      seoDescription: parsed.seoDescription ?? null,
      publishedAt:
        parsed.status === "PUBLISHED" && !existing.publishedAt ? new Date() : existing.publishedAt,
      updatedByUserId: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: statusChanged ? (parsed.status === "PUBLISHED" ? "sitePage.publish" : "sitePage.unpublish") : "sitePage.update",
    targetType: "SitePage",
    targetId: updated.id,
    details: {
      slug: parsed.slug,
      locale: parsed.locale,
      status: parsed.status,
      blockCount: parsed.blocks.length,
      statusChanged,
    },
  });

  return { id: updated.id, slug: updated.slug, status: updated.status };
}

export async function deleteSitePage(id: string) {
  const { userId } = await requireAdminSession();
  if (!id) throw new Error("INVALID_ID: Page id required");

  const existing = await db.sitePage.findUnique({ where: { id } });
  if (!existing) throw new Error("NOT_FOUND: Page not found");

  await db.sitePage.delete({ where: { id } });

  await createAuditLog({
    actorUserId: userId,
    action: "sitePage.delete",
    targetType: "SitePage",
    targetId: id,
    details: { slug: existing.slug, locale: existing.locale },
  });

  return { id };
}

// ─── Admin: Footer editor ───────────────────────────────

export async function saveSiteFooter(input: SiteFooterInput) {
  const { userId } = await requireAdminSession();
  const parsed = siteFooterSchema.parse(input);

  const { allowed } = await checkRateLimit(`footer:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  const saved = await db.siteFooterConfig.upsert({
    where: { locale: parsed.locale },
    update: { groups: parsed.groups as unknown as object, updatedByUserId: userId },
    create: {
      locale: parsed.locale,
      groups: parsed.groups as unknown as object,
      updatedByUserId: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "footer.update",
    targetType: "SiteFooterConfig",
    targetId: saved.id,
    details: { locale: parsed.locale, groupCount: parsed.groups.length },
  });

  return { id: saved.id, locale: saved.locale, groups: parsed.groups };
}

export async function getSiteFooterForAdmin(locale = "en"): Promise<SiteFooterData | null> {
  await requireAdminSession();
  return getSiteFooter(locale);
}

// ─── Newsletter (public) ────────────────────────────────

export type NewsletterSubscribeResult =
  | { status: "subscribed"; id: string }
  | { status: "already_subscribed"; id: string }
  | { status: "reactivated"; id: string };

export async function subscribeNewsletter(
  input: NewsletterSubscribeInput
): Promise<NewsletterSubscribeResult> {
  const parsed = newsletterSubscribeSchema.parse(input);
  const email = parsed.email.toLowerCase().trim();
  const locale = parsed.locale;

  // The address in the body is attacker-chosen, so the budget belongs to the
  // client; the address keeps its own small ceiling on top.
  const client = clientKeyFromHeaders(await headers());
  const { allowed } = await checkRateLimit(`newsletter:${client}`, RATE_LIMITS.NEWSLETTER_SUBSCRIBE);
  if (!allowed) throw new Error("RATE_LIMITED: Too many subscription attempts. Please wait.");
  const byAddress = await checkRateLimit(`newsletter-address:${email}`, RATE_LIMITS.NEWSLETTER_ADDRESS);
  if (!byAddress.allowed) throw new Error("RATE_LIMITED: Too many subscription attempts for this address. Please try again later.");

  const existing = await db.newsletterSubscriber.findUnique({ where: { email } });

  if (existing) {
    if (existing.unsubscribedAt) {
      const reactivated = await db.newsletterSubscriber.update({
        where: { id: existing.id },
        data: { unsubscribedAt: null, locale },
      });
      return { status: "reactivated", id: reactivated.id };
    }
    return { status: "already_subscribed", id: existing.id };
  }

  const created = await db.newsletterSubscriber.create({
    data: {
      email,
      locale,
      unsubscribeToken: crypto.randomUUID(),
    },
  });

  return { status: "subscribed", id: created.id };
}

export async function unsubscribeNewsletter(token: string): Promise<{ unsubscribed: boolean }> {
  if (!token?.trim()) return { unsubscribed: false };
  const result = await db.newsletterSubscriber.updateMany({
    where: { unsubscribeToken: token, unsubscribedAt: null },
    data: { unsubscribedAt: new Date() },
  });
  return { unsubscribed: result.count > 0 };
}

// ─── Admin: Newsletter subscribers ──────────────────────

export interface NewsletterSubscriberRow {
  id: string;
  email: string;
  locale: string;
  subscribedAt: Date;
  unsubscribedAt: Date | null;
  unsubscribeToken: string;
}

export interface NewsletterSubscriberList {
  rows: NewsletterSubscriberRow[];
  total: number;
  active: number;
  page: number;
  pageSize: number;
}

export async function listNewsletterSubscribers(
  options: { page?: number; pageSize?: number; search?: string; activeOnly?: boolean } = {}
): Promise<NewsletterSubscriberList> {
  await requireAdminSession();
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 20));

  const where = {
    ...(options.activeOnly
      ? { unsubscribedAt: null as Date | null }
      : {}),
    ...(options.search?.trim()
      ? { email: { contains: options.search.trim(), mode: "insensitive" as const } }
      : {}),
  };

  const [rows, total, active] = await Promise.all([
    db.newsletterSubscriber.findMany({
      where,
      orderBy: { subscribedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.newsletterSubscriber.count({ where }),
    db.newsletterSubscriber.count({ where: { unsubscribedAt: null } }),
  ]);

  return {
    rows: rows.map((r) => ({
      id: r.id,
      email: r.email,
      locale: r.locale,
      subscribedAt: r.subscribedAt,
      unsubscribedAt: r.unsubscribedAt,
      unsubscribeToken: r.unsubscribeToken,
    })),
    total,
    active,
    page,
    pageSize,
  };
}

export async function deleteNewsletterSubscriber(id: string) {
  const { userId } = await requireAdminSession();
  if (!id) throw new Error("INVALID_ID: Subscriber id required");
  const existing = await db.newsletterSubscriber.findUnique({ where: { id } });
  if (!existing) throw new Error("NOT_FOUND: Subscriber not found");
  await db.newsletterSubscriber.delete({ where: { id } });
  await createAuditLog({
    actorUserId: userId,
    action: "newsletter.delete",
    targetType: "NewsletterSubscriber",
    targetId: id,
    details: { email: existing.email },
  });
  return { id };
}
