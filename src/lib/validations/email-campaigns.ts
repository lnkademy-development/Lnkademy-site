import { z } from "zod";
import { sitePageBlockSchema } from "@/lib/validations/site-pages";

export const emailSegmentSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("all_users") }),
  z.object({ type: z.literal("newsletter_subscribers") }),
  z.object({ type: z.literal("course_students"), courseId: z.string().min(1) }),
  z.object({ type: z.literal("category_interest"), categoryId: z.string().min(1) }),
  z.object({ type: z.literal("ml_recommended"), courseId: z.string().min(1) }),
  z.object({ type: z.literal("hub_instructors") }),
]);

export type EmailSegment = z.infer<typeof emailSegmentSchema>;
export type EmailSegmentType = EmailSegment["type"];

export const emailCampaignSchema = z.object({
  subject: z.string().min(1).max(200),
  bodyBlocks: z.array(sitePageBlockSchema).min(1).max(50),
  segment: emailSegmentSchema,
});

export type EmailCampaignInput = z.infer<typeof emailCampaignSchema>;
