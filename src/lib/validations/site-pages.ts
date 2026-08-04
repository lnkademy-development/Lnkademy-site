import { z } from "zod";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HREF_MAX = 2000;

const headingBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("heading"),
  text: z.string().min(1).max(200),
});

const paragraphBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("paragraph"),
  text: z.string().min(1).max(20000),
});

const imageBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("image"),
  url: z.string().max(HREF_MAX),
  alt: z.string().max(300).optional(),
  caption: z.string().max(500).optional(),
});

const listBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("list"),
  items: z.array(z.string().min(1).max(5000)).min(1).max(50),
});

const ctaBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal("cta"),
  label: z.string().min(1).max(120),
  href: z.string().max(HREF_MAX),
});

export const sitePageBlockSchema = z.discriminatedUnion("type", [
  headingBlockSchema,
  paragraphBlockSchema,
  imageBlockSchema,
  listBlockSchema,
  ctaBlockSchema,
]);

export type SitePageBlock = z.infer<typeof sitePageBlockSchema>;
export type SitePageBlockType = SitePageBlock["type"];

export const sitePageSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(100)
    .regex(SLUG_REGEX, "Slug must be lowercase alphanumeric, hyphen-separated"),
  title: z.string().min(1).max(200),
  description: z.string().max(500).optional(),
  locale: z.string().min(2).max(5).default("en"),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
  seoTitle: z.string().max(200).optional().nullable(),
  seoDescription: z.string().max(300).optional().nullable(),
  blocks: z.array(sitePageBlockSchema).max(50),
});

export type SitePageInput = z.infer<typeof sitePageSchema>;

export const updateSitePageSchema = z.object({
  id: z.string().min(1),
  data: sitePageSchema,
});

const footerLinkSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(120),
  href: z.string().max(HREF_MAX),
  external: z.boolean().default(false),
});

const footerGroupSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(120),
  links: z.array(footerLinkSchema).max(30),
});

export const siteFooterSchema = z.object({
  locale: z.string().min(2).max(5).default("en"),
  groups: z.array(footerGroupSchema).max(8),
});

export type SiteFooterInput = z.infer<typeof siteFooterSchema>;
export type SiteFooterGroup = z.infer<typeof footerGroupSchema>;
export type SiteFooterLink = z.infer<typeof footerLinkSchema>;

export const newsletterSubscribeSchema = z.object({
  email: z.string().email().max(254),
  locale: z.string().min(2).max(5).default("en"),
});

export type NewsletterSubscribeInput = z.infer<typeof newsletterSubscribeSchema>;
