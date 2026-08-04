import { z } from "zod";

export const badgeSchema = z.object({
  key: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9_]+$/, "Key must be lowercase alphanumeric with underscores"),
  title: z.string().min(1).max(150),
  description: z.string().max(500).optional(),
  metric: z.enum([
    "PUBLISHED_COURSES",
    "TOTAL_STUDENTS",
    "AVERAGE_RATING",
    "TOTAL_REVIEWS",
    "CERTIFIED_STUDENTS",
  ]),
  threshold: z.number().min(0),
  points: z.number().int().min(1).max(1000),
  icon: z.string().min(1).max(50).optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

export type BadgeInput = z.infer<typeof badgeSchema>;
