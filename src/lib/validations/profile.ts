import { z } from "zod";

export const updateProfileSchema = z.object({
  profileType: z.enum(["student", "instructor"]).optional(),
  name: z.string().min(2, "Name must be at least 2 characters").max(100).optional(),
  bio: z.string().max(2000, "Bio must be at most 2000 characters").optional(),
  visible: z.boolean().optional(),
  experience: z.string().max(5000, "Experience must be at most 5000 characters").optional().nullable(),
  domains: z.array(z.string().min(1).max(50)).max(10, "At most 10 domains").optional(),
  socialLinks: z.record(z.string(), z.string().url("Invalid URL")).optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const MAX_COURSE_ORDER_ITEMS = 100;

export const courseOrderSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1, "Course ID is required")
      .max(64, "Invalid course ID")
      .regex(/^[A-Za-z0-9_-]+$/, "Invalid course ID")
  )
  .max(MAX_COURSE_ORDER_ITEMS, `At most ${MAX_COURSE_ORDER_ITEMS} courses can be ordered`)
  .refine((ids) => new Set(ids).size === ids.length, {
    message: "Duplicate course IDs are not allowed",
  });

export const uploadAvatarSchema = z.object({
  data: z.string().min(1, "Avatar data is required"),
  contentType: z.string().refine(
    (ct) => ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(ct),
    "Only JPEG, PNG, WebP, and GIF images are allowed"
  ),
});
