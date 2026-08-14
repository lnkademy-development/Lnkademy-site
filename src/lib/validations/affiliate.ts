import { z } from "zod";

export const applyAsAffiliateSchema = z.object({
  motivation: z.string().min(10).max(2000),
});

export const reviewAffiliateApplicationSchema = z.object({
  applicationId: z.string().min(1),
  decision: z.enum(["APPROVED", "REJECTED"]),
  rejectionReason: z.string().max(500).optional(),
});

export const updateAffiliateProgramSchema = z.object({
  enabled: z.boolean(),
  windowDays: z.number().int().min(1).max(365),
  rate: z.number().min(0).max(1),
});

export type ApplyAsAffiliateInput = z.infer<typeof applyAsAffiliateSchema>;
export type ReviewAffiliateApplicationInput = z.infer<typeof reviewAffiliateApplicationSchema>;
export type UpdateAffiliateProgramInput = z.infer<typeof updateAffiliateProgramSchema>;
