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
  "workshops",
  "experience",
  "education",
  "skills",
  "featured",
  "cta",
  "custom_text",
  "custom_media",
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

const storageImageUrlSchema = z
  .string()
  .max(1000)
  .refine(
    (v) => v.startsWith("/api/storage/signed") || /^https?:\/\//.test(v),
    "Image URL must be a storage URL or absolute http(s) URL",
  );

const listItemSchema = z.object({
  title: z.string().min(1).max(300),
  description: z.string().max(500).optional().default(""),
  link: z.string().max(1000).optional().default(""),
});

const experienceItemSchema = z.object({
  title: z.string().min(1).max(300),
  organization: z.string().max(200).optional().default(""),
  period: z.string().max(100).optional().default(""),
  description: z.string().max(500).optional().default(""),
});

const educationItemSchema = z.object({
  degree: z.string().min(1).max(300),
  school: z.string().max(200).optional().default(""),
  period: z.string().max(100).optional().default(""),
  description: z.string().max(500).optional().default(""),
});

const skillItemSchema = z.object({
  name: z.string().min(1).max(100),
  level: z.number().int().min(0).max(100).default(50),
});

const featuredItemSchema = z.object({
  title: z.string().min(1).max(300),
  description: z.string().max(500).optional().default(""),
  url: z.string().max(1000).optional().default(""),
});

const sectionDataSchema = z.discriminatedUnion("type", [
  heroDataSchema,
  z.object({ type: z.literal("testimonials"), items: z.array(testimonialItemSchema).max(10) }),
  z.object({ type: z.literal("faq"), items: z.array(faqItemSchema).max(10) }),
  z.object({ type: z.literal("why_learn"), ...whyLearnSchema.shape }),
  customHtmlSchema,
  coursesDataSchema,
  z.object({ type: z.literal("workshops"), items: z.array(listItemSchema).max(10) }),
  z.object({ type: z.literal("experience"), items: z.array(experienceItemSchema).max(10) }),
  z.object({ type: z.literal("education"), items: z.array(educationItemSchema).max(10) }),
  z.object({ type: z.literal("skills"), items: z.array(skillItemSchema).max(20) }),
  z.object({ type: z.literal("featured"), items: z.array(featuredItemSchema).max(10) }),
  z.object({
    type: z.literal("cta"),
    heading: z.string().max(200).optional().default(""),
    text: z.string().max(500).optional().default(""),
    label: z.string().max(40).optional().default(""),
    url: z.string().max(1000).optional().default(""),
  }),
  z.object({ type: z.literal("custom_text"), text: z.string().max(2000).optional().default("") }),
  z.object({
    type: z.literal("custom_media"),
    mediaUrl: storageImageUrlSchema.optional().default(""),
    caption: z.string().max(300).optional().default(""),
  }),
]).optional();

export const profileSectionSchema = z.object({
  id: z.string().min(1),
  type: z.enum(ALLOWED_SECTION_TYPES),
  title: z.string().min(1).max(100),
  visible: z.boolean(),
  layout: z.enum(SECTION_LAYOUTS).default("default").optional(),
  data: sectionDataSchema,
});

export const profileThemeSchema = z.object({
  primaryColor: z.enum(ALLOWED_COLORS),
  secondaryColor: z.enum(ALLOWED_COLORS),
  accentColor: z.enum(ALLOWED_COLORS),
  backgroundColor: z.enum(ALLOWED_COLORS),
  textColor: z.enum(ALLOWED_COLORS),
  fontFamily: z.enum(ALLOWED_FONTS),
  bannerStyle: z.enum(["gradient", "solid", "image"]),
  bannerImageUrl: storageImageUrlSchema.optional().nullable(),
  logoUrl: storageImageUrlSchema.optional().nullable(),
});

export const profileNavbarSchema = z.object({
  enabled: z.boolean(),
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1).max(60),
        sectionId: z.string().min(1),
      }),
    )
    .max(8),
});

export const saveProfileLayoutSchema = z
  .object({
    sections: z.array(profileSectionSchema).max(12),
    theme: profileThemeSchema,
    navbar: profileNavbarSchema,
  })
  .superRefine((value, ctx) => {
    const sectionIds = new Set(value.sections.map((s) => s.id));
    for (const item of value.navbar.items) {
      if (!sectionIds.has(item.sectionId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Nav item references a missing profile section",
          path: ["navbar", "items"],
        });
      }
    }
  });

export type ProfileSection = z.infer<typeof profileSectionSchema>;
export type ProfileTheme = z.infer<typeof profileThemeSchema>;
export type SaveProfileLayoutInput = z.infer<typeof saveProfileLayoutSchema>;
export type HeroData = z.infer<typeof heroDataSchema>;
export type HeroLayout = z.infer<typeof heroDataSchema>["layout"];
export type HeroBackground = z.infer<typeof heroDataSchema>["background"];
export type HeroCtaTarget = z.infer<typeof heroDataSchema>["ctaTarget"];

export const DEFAULT_NAVBAR = {
  enabled: false,
  items: [],
} satisfies ProfileNavbar;

export type ProfileNavbar = {
  enabled: boolean;
  items: { id: string; label: string; sectionId: string }[];
};

export const DEFAULT_PROFILE_THEME: ProfileTheme = {
  primaryColor: "#1a3a8f",
  secondaryColor: "#6366f1",
  accentColor: "#2dd4bf",
  backgroundColor: "#f8fafc",
  textColor: "#0f172a",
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

export type PublicProfileLayout = {
  sections: ProfileSection[];
  theme: ProfileTheme;
  navbar: ProfileNavbar;
};

/**
 * Builds the unauthenticated view of a saved instructor layout. Zod parsing
 * strips unknown JSON keys, and sections marked hidden are removed before the
 * layout can be serialized to a public page or returned by a Server Action.
 */
export function toPublicProfileLayout(raw: unknown): PublicProfileLayout {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const sections: ProfileSection[] = Array.isArray(obj.sections)
    ? obj.sections.flatMap((section) => {
        const parsed = profileSectionSchema.safeParse(section);
        return parsed.success && parsed.data.visible ? [parsed.data] : [];
      })
    : DEFAULT_SECTIONS;

  const parsedTheme = profileThemeSchema.safeParse(obj.theme);
  const parsedNavbar = profileNavbarSchema.safeParse(obj.navbar);
  const visibleSectionIds = new Set(sections.map((section) => section.id));

  return {
    sections,
    theme: parsedTheme.success ? parsedTheme.data : DEFAULT_PROFILE_THEME,
    navbar: parsedNavbar.success
      ? {
          ...parsedNavbar.data,
          items: parsedNavbar.data.items.filter((item) =>
            visibleSectionIds.has(item.sectionId)
          ),
        }
      : DEFAULT_NAVBAR,
  };
}
