import { z } from "zod";

export const SOCIAL_PLATFORMS = [
  "facebook",
  "instagram",
  "linkedin",
  "x",
  "youtube",
  "tiktok",
  "whatsapp",
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const socialLinkSchema = z.object({
  platform: z.enum(SOCIAL_PLATFORMS),
  url: z.string().url("Enter a valid URL (must start with http:// or https://)"),
});

export const socialLinksSchema = z.object({
  links: z.array(socialLinkSchema).max(20),
});

export type SocialLink = z.infer<typeof socialLinkSchema>;

export const exploreConfigSchema = z.object({
  enabled: z.boolean().default(true),
  pinned: z.array(z.string().min(1)).max(50).default([]),
  hidden: z.array(z.string().min(1)).max(50).default([]),
});

export type ExploreConfig = z.infer<typeof exploreConfigSchema>;
