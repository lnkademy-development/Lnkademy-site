import { z } from "zod";

export const createAdvertisingPlanSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().max(500).optional(),
  adType: z.enum(["TOP_PLACEMENT", "EMAIL_BLAST", "BOTH"]),
  durationDays: z.number().int().positive("Duration must be at least 1 day"),
  price: z.number().positive("Price must be positive"),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export const updateAdvertisingPlanSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).nullable().optional(),
    adType: z.enum(["TOP_PLACEMENT", "EMAIL_BLAST", "BOTH"]).optional(),
    durationDays: z.number().int().positive().optional(),
    price: z.number().positive().optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().optional(),
  })
  .refine((d) => Object.keys(d).length > 1, { message: "No update fields provided" });

export const deleteAdvertisingPlanSchema = z.object({
  id: z.string().min(1),
});

export const createAdvertisingPurchaseSchema = z.object({
  planId: z.string().min(1),
  courseId: z.string().min(1),
  targetCategoryId: z.string().min(1).optional(),
});

export const reviewAdvertisingPurchaseSchema = z.object({
  advertisingPurchaseId: z.string().min(1),
  reason: z.string().min(1).max(500).optional(),
});

export type CreateAdvertisingPlanInput = z.infer<typeof createAdvertisingPlanSchema>;
export type UpdateAdvertisingPlanInput = z.infer<typeof updateAdvertisingPlanSchema>;
export type DeleteAdvertisingPlanInput = z.infer<typeof deleteAdvertisingPlanSchema>;
export type CreateAdvertisingPurchaseInput = z.infer<typeof createAdvertisingPurchaseSchema>;
export type ReviewAdvertisingPurchaseInput = z.infer<typeof reviewAdvertisingPurchaseSchema>;
