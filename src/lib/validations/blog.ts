import { z } from "zod";
import { sitePageBlockSchema } from "./site-pages";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const IMAGE_URL_MAX = 2000;

export const blogCategorySchema = z.object({
  name: z.string().min(1).max(120),
  slug: z.string().min(2).max(100).regex(SLUG_REGEX, "Slug must be lowercase alphanumeric, hyphen-separated"),
  sortOrder: z.number().int().min(0).max(10000).default(0),
});

export type BlogCategoryInput = z.infer<typeof blogCategorySchema>;

export const blogTagSchema = z.object({
  name: z.string().min(1).max(120),
  slug: z.string().min(1).max(100).regex(SLUG_REGEX, "Slug must be lowercase alphanumeric, hyphen-separated"),
});

export type BlogTagInput = z.infer<typeof blogTagSchema>;

export const blogArticleSchema = z.object({
  slug: z.string().min(2).max(120).regex(SLUG_REGEX, "Slug must be lowercase alphanumeric, hyphen-separated"),
  title: z.string().min(1).max(200),
  summary: z.string().max(500).default(""),
  coverImageUrl: z.string().max(IMAGE_URL_MAX).optional().nullable(),
  content: z.array(sitePageBlockSchema).max(60),
  categoryId: z.string().min(1).max(100).optional().nullable(),
  tagIds: z.array(z.string().min(1)).max(20).default([]),
  authorId: z.string().min(1).max(100).optional().nullable(),
  taskId: z.string().min(1).max(100).optional().nullable(),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
  featured: z.boolean().default(false),
  seoTitle: z.string().max(200).optional().nullable(),
  seoDescription: z.string().max(300).optional().nullable(),
});

export type BlogArticleInput = z.infer<typeof blogArticleSchema>;

export const updateBlogArticleSchema = z.object({
  id: z.string().min(1),
  data: blogArticleSchema,
});

export type UpdateBlogArticleInput = z.infer<typeof updateBlogArticleSchema>;
