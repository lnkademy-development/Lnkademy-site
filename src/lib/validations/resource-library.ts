import { z } from "zod";

export const RESOURCE_LIBRARY_ITEM_TYPES = [
  "DOCUMENT",
  "VIDEO",
  "LINK",
  "TEMPLATE",
  "TOOL",
  "ARCHIVE",
  "AUDIO",
] as const;

export const RESOURCE_UPLOAD_EXTENSIONS = [
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".txt",
  ".md",
  ".csv",
  ".zip",
  ".rar",
  ".7z",
  ".mp3",
  ".wav",
  ".ogg",
  ".m4a",
  ".ai",
  ".fig",
  ".psd",
  ".svg",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
] as const;

const safeUrl = z.string().trim().url().max(1000).optional().or(z.literal(""));

export const resourceLibraryCategorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase, dash-separated"),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
});

export const resourceLibraryItemSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(1200).optional(),
    categoryId: z.string().trim().min(1).optional().or(z.literal("")),
    itemType: z.enum(RESOURCE_LIBRARY_ITEM_TYPES),
    tags: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
    isActive: z.boolean().default(true),
    externalUrl: safeUrl,
  })
  .refine(
    (v) =>
      v.itemType === "LINK"
        ? Boolean(v.externalUrl)
        : v.externalUrl === "" || v.externalUrl === undefined,
    { message: "Only LINK resources may carry an external URL", path: ["externalUrl"] },
  );

export const resourceLibraryFileUploadSchema = z.object({
  data: z.string().min(1).max(40 * 1024 * 1024),
  fileName: z.string().trim().min(1).max(255),
  contentType: z.string().trim().min(1).max(200),
});

export const resourceLibraryItemIdSchema = z.object({
  id: z.string().trim().min(1),
});
