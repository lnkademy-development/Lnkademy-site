import { z } from "zod";

export const createDiplomaSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters").max(200),
  description: z.string().min(10, "Description must be at least 10 characters"),
  coverImageUrl: z.string().url().nullable().optional(),
  price: z.number().min(0, "Price cannot be negative").nullable(),
  pricingPolicy: z.enum(["BUNDLE_ONLY", "BUNDLE_OR_SEPARATE"]),
  courseIds: z.array(z.string().min(1)).min(1, "A diploma requires at least one course").max(20),
  certificateAvailable: z.boolean().optional(),
});

export const updateDiplomaSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(3, "Title must be at least 3 characters").max(200).optional(),
  description: z.string().min(10, "Description must be at least 10 characters").optional(),
  coverImageUrl: z.string().url().nullable().optional(),
  price: z.number().min(0, "Price cannot be negative").nullable().optional(),
  pricingPolicy: z.enum(["BUNDLE_ONLY", "BUNDLE_OR_SEPARATE"]).optional(),
  courseIds: z.array(z.string().min(1)).min(1, "A diploma requires at least one course").max(20).optional(),
  certificateAvailable: z.boolean().optional(),
  certificateIncludeInstructorLogo: z.boolean().optional(),
  certificateIncludeOrganizationLogo: z.boolean().optional(),
  certificateLogoKey: z.string().min(1).max(512).nullable().optional(),
});

export const diplomaIdSchema = z.object({
  diplomaId: z.string().min(1),
});

export const purchaseDiplomaSchema = z.object({
  diplomaId: z.string().min(1),
  promoCode: z.string().optional(),
  referralCode: z.string().optional(),
});

export type CreateDiplomaInput = z.infer<typeof createDiplomaSchema>;
export type UpdateDiplomaInput = z.infer<typeof updateDiplomaSchema>;
export type PurchaseDiplomaInput = z.infer<typeof purchaseDiplomaSchema>;
