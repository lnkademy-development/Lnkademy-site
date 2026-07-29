import { z } from "zod";

export const ALLOWED_SECTION_TYPES = [
  "hero",
  "stats",
  "courses",
  "bio",
  "social",
  "testimonials",
  "faq",
  "why_learn",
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
] as const;

export const ALLOWED_FONTS = ["Inter", "Poppins", "Playfair Display", "Cairo"] as const;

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

const sectionDataSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("testimonials"), items: z.array(testimonialItemSchema).max(10) }),
  z.object({ type: z.literal("faq"), items: z.array(faqItemSchema).max(10) }),
  z.object({ type: z.literal("why_learn"), ...whyLearnSchema.shape }),
]).optional();

export const profileSectionSchema = z.object({
  id: z.string().min(1),
  type: z.enum(ALLOWED_SECTION_TYPES),
  title: z.string().min(1).max(100),
  visible: z.boolean(),
  data: sectionDataSchema,
});

export const profileThemeSchema = z.object({
  primaryColor: z.enum(ALLOWED_COLORS),
  accentColor: z.enum(ALLOWED_COLORS),
  fontFamily: z.enum(ALLOWED_FONTS),
  bannerStyle: z.enum(["gradient", "solid", "image"]),
  bannerImageUrl: z.string().url().optional().nullable(),
  logoUrl: z.string().url().optional().nullable(),
});

export const saveProfileLayoutSchema = z.object({
  sections: z.array(profileSectionSchema).max(12),
  theme: profileThemeSchema,
});

export type ProfileSection = z.infer<typeof profileSectionSchema>;
export type ProfileTheme = z.infer<typeof profileThemeSchema>;
export type SaveProfileLayoutInput = z.infer<typeof saveProfileLayoutSchema>;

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
  { id: "bio", type: "bio", title: "About", visible: true },
  { id: "courses", type: "courses", title: "Published Courses", visible: true },
  { id: "social", type: "social", title: "Connect", visible: true },
];
