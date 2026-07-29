import { z } from "zod";

export const createCommissionRuleSchema = z.object({
  scope: z.enum(["GLOBAL", "INSTRUCTOR", "REFERRAL"]),
  instructorId: z.string().min(1).nullable().optional(),
  rate: z.number().min(0, "Rate must be at least 0").max(1, "Rate must be at most 1 (100%)"),
  effectiveFrom: z.string().datetime().nullable().optional(),
}).refine(
  (data) => {
    if (data.scope === "INSTRUCTOR") {
      return data.instructorId != null && data.instructorId.length > 0;
    }
    return true;
  },
  { message: "instructorId is required when scope is INSTRUCTOR" }
);

export const updateCommissionRuleSchema = z.object({
  id: z.string().min(1),
  rate: z.number().min(0, "Rate must be at least 0").max(1, "Rate must be at most 1 (100%)").optional(),
  effectiveTo: z.string().datetime().nullable().optional(),
});

export const updatePricingSettingsSchema = z.object({
  baseFee: z.number().min(0, "Base fee must be non-negative"),
  perHourFee: z.number().min(0, "Per-hour fee must be non-negative"),
});

export const createValidityTierSchema = z.object({
  label: z.string().min(1, "Label is required").max(50),
  months: z.number().int().positive("Months must be positive"),
  multiplier: z.number().positive("Multiplier must be positive"),
  sortOrder: z.number().int().optional(),
});

export const updateValidityTierSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(50).optional(),
  months: z.number().int().positive().optional(),
  multiplier: z.number().positive().optional(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const deleteValidityTierSchema = z.object({
  id: z.string().min(1),
});

export const purchasePromoCodeSchema = z.object({
  courseId: z.string().min(1),
  courseHours: z.number().positive("Course hours must be positive"),
  validityTierId: z.string().min(1),
  studentCount: z.number().int().positive("Student count must be at least 1"),
  proposedCode: z
    .string()
    .min(2, "Code must be at least 2 characters")
    .max(30, "Code must be at most 30 characters")
    .transform((s) => s.toUpperCase().replace(/[^A-Z0-9_-]/g, "")),
});

export const reviewPromoPurchaseSchema = z.object({
  promoPurchaseId: z.string().min(1),
  reason: z.string().min(1, "Reason is required").max(500).optional(),
  editedCode: z
    .string()
    .min(2, "Code must be at least 2 characters")
    .max(30, "Code must be at most 30 characters")
    .transform((s) => s.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))
    .optional(),
});

export const calculatePromoPriceSchema = z.object({
  courseHours: z.number().positive("Course hours must be positive"),
  studentCount: z.number().int().positive("Student count must be at least 1"),
  validityTierId: z.string().min(1),
});

export type CreateCommissionRuleInput = z.infer<typeof createCommissionRuleSchema>;
export type UpdateCommissionRuleInput = z.infer<typeof updateCommissionRuleSchema>;
export type UpdatePricingSettingsInput = z.infer<typeof updatePricingSettingsSchema>;
export type CreateValidityTierInput = z.infer<typeof createValidityTierSchema>;
export type UpdateValidityTierInput = z.infer<typeof updateValidityTierSchema>;
export type PurchasePromoCodeInput = z.infer<typeof purchasePromoCodeSchema>;
export type ReviewPromoPurchaseInput = z.infer<typeof reviewPromoPurchaseSchema>;
export type CalculatePromoPriceInput = z.infer<typeof calculatePromoPriceSchema>;
