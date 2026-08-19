import { z } from "zod";
import {
  CUSTOM_HTML_MAX_LENGTH,
  CUSTOM_CSS_MAX_LENGTH,
  CUSTOM_HTML_MIN_HEIGHT,
  CUSTOM_HTML_MAX_HEIGHT,
  CUSTOM_HTML_DEFAULT_HEIGHT,
} from "@/lib/sanitize/custom-html";

export const ALLOWED_SECTION_TYPES = [
  "hero",
  "stats",
  "courses",
  "bio",
  "social",
  "badges",
  "testimonials",
  "faq",
  "why_learn",
  "custom_html",
] as const;

export const ALLOWED_COLORS = [
  "#1a3a8f",
  "#2548a8",
  "#0f2a6e",
  "#2dd4bf",
  "#14b8a6",
  "#f97316",
  "#eab308",
  "#0f172a",
  "#64748b",
  "#f8fafc",
  "#22c55e",
  "#ef4444",
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#f43f5e",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#78350f",
] as const;

export const ALLOWED_FONTS = ["Inter", "Poppins", "Playfair Display", "Cairo"] as const;

export const SECTION_LAYOUTS = [
  "default",
  "grid-2",
  "grid-3",
  "grid-4",
  "centered",
  "split",
] as const;

export const HERO_LAYOUTS = ["default", "centered", "split", "compact"] as const;

export const HERO_BACKGROUNDS = [
  "inherit",
  "gradient",
  "solid",
  "dots",
  "grid",
  "waves",
  "image",
] as const;

export const HERO_CTA_TARGETS = ["top_course", "custom", "none"] as const;

const testimonialItemSchema = z.object({
  quote: z.string().min(1).max(500),
  author: z.string().min(1).max(100),
  role: z.string().max(100).optional(),
});

const faqItemSchema = z.object({
  question: z.string().min(1).max(300),
  answer: z.string().min(1).max(500),
});

const whyLearnSchema = z.object({
  heading: z.string().min(1).max(200),
  points: z.array(z.string().min(1).max(300)).max(10),
});

const customHtmlSchema = z.object({
  type: z.literal("custom_html"),
  html: z.string().max(CUSTOM_HTML_MAX_LENGTH),
  css: z.string().max(CUSTOM_CSS_MAX_LENGTH),
  height: z
    .number()
    .int()
    .min(CUSTOM_HTML_MIN_HEIGHT)
    .max(CUSTOM_HTML_MAX_HEIGHT)
    .default(CUSTOM_HTML_DEFAULT_HEIGHT),
});

/**
 * Restricts a CTA link to safe, non-executable schemes. Strips markup so a
 * value can never escape its attribute context, and rejects `javascript:`,
 * `data:`, and every other scheme not on the allowlist. Applied at save time
 * and again at render time (defense in depth).
 */
export function sanitizeCtaUrl(input: string | null | undefined): string {
  const v = String(input ?? "").trim().replace(/[<>"']/g, "");
  if (v === "") return "#";
  if (/^(https?:\/\/|mailto:|tel:)/i.test(v)) return v;
  return "#";
}

const heroDataSchema = z.object({
  type: z.literal("hero"),
  headline: z.string().max(120).optional(),
  tagline: z.string().max(300).optional(),
  ctaLabel: z.string().max(40).optional(),
  ctaTarget: z.enum(HERO_CTA_TARGETS).default("none").optional(),
  ctaUrl: z
    .string()
    .max(1000)
    .refine(
      (v) => v === "" || v === "#" || /^(https?:\/\/|mailto:|tel:)/i.test(v),
      "CTA link must use http(s), mailto:, or tel:",
    )
    .optional(),
  background: z.enum(HERO_BACKGROUNDS).default("inherit").optional(),
  layout: z.enum(HERO_LAYOUTS).default("default").optional(),
});

const coursesDataSchema = z.object({
  type: z.literal("courses"),
  courseOrder: z.array(z.string()).optional(),
});

const sectionDataSchema = z.discriminatedUnion("type", [
  heroDataSchema,
  z.object({ type: z.literal("testimonials"), items: z.array(testimonialItemSchema).max(10) }),
  z.object({ type: z.literal("faq"), items: z.array(faqItemSchema).max(10) }),
  z.object({ type: z.literal("why_learn"), ...whyLearnSchema.shape }),
  customHtmlSchema,
  coursesDataSchema,
]).optional();

export const profileSectionSchema = z.object({
  id: z.string().min(1),
  type: z.enum(ALLOWED_SECTION_TYPES),
  title: z.string().min(1).max(100),
  visible: z.boolean(),
  layout: z.enum(SECTION_LAYOUTS).default("default").optional(),
  data: sectionDataSchema,
});

const storageImageUrlSchema = z
  .string()
  .max(1000)
  .refine(
    (v) => v.startsWith("/api/storage/signed") || /^https?:\/\//.test(v),
    "Image URL must be a storage URL or absolute http(s) URL",
  );

export const profileThemeSchema = z.object({
  primaryColor: z.enum(ALLOWED_COLORS),
  accentColor: z.enum(ALLOWED_COLORS),
  fontFamily: z.enum(ALLOWED_FONTS),
  bannerStyle: z.enum(["gradient", "solid", "image"]),
  bannerImageUrl: storageImageUrlSchema.optional().nullable(),
  logoUrl: storageImageUrlSchema.optional().nullable(),
});

export const saveProfileLayoutSchema = z.object({
  sections: z.array(profileSectionSchema).max(12),
  theme: profileThemeSchema,
});

export type ProfileSection = z.infer<typeof profileSectionSchema>;
export type ProfileTheme = z.infer<typeof profileThemeSchema>;
export type SaveProfileLayoutInput = z.infer<typeof saveProfileLayoutSchema>;
export type HeroData = z.infer<typeof heroDataSchema>;
export type HeroLayout = z.infer<typeof heroDataSchema>["layout"];
export type HeroBackground = z.infer<typeof heroDataSchema>["background"];
export type HeroCtaTarget = z.infer<typeof heroDataSchema>["ctaTarget"];

export const DEFAULT_PROFILE_THEME: ProfileTheme = {
  primaryColor: "#1a3a8f",
  accentColor: "#2dd4bf",
  fontFamily: "Inter",
  bannerStyle: "gradient",
  bannerImageUrl: null,
  logoUrl: null,
};

export const DEFAULT_SECTIONS: ProfileSection[] = [
  { id: "hero", type: "hero", title: "Hero", visible: true },
  { id: "stats", type: "stats", title: "Stats", visible: true },
  { id: "badges", type: "badges", title: "Instructor Badges", visible: true },
  { id: "bio", type: "bio", title: "About", visible: true },
  { id: "courses", type: "courses", title: "Published Courses", visible: true },
  { id: "social", type: "social", title: "Connect", visible: true },
];
