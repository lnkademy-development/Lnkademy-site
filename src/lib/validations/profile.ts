import { z } from "zod";

export const updateProfileSchema = z.object({
  profileType: z.enum(["student", "instructor"]).optional(),
  name: z.string().min(2, "Name must be at least 2 characters").max(100).optional(),
  bio: z.string().max(2000, "Bio must be at most 2000 characters").optional(),
  visible: z.boolean().optional(),
  experience: z.string().max(5000, "Experience must be at most 5000 characters").optional().nullable(),
  domains: z.array(z.string().min(1).max(50)).max(10, "At most 10 domains").optional(),
  socialLinks: z.record(z.string(), z.string().url("Invalid URL")).optional(),
  targetUserId: z.string().min(1).optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const uploadAvatarSchema = z.object({
  data: z.string().min(1, "Avatar data is required"),
  contentType: z.string().refine(
    (ct) => ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(ct),
    "Only JPEG, PNG, WebP, and GIF images are allowed"
  ),
});
