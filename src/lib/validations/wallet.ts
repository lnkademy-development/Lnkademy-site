import { z } from "zod";

export const topUpRequestSchema = z.object({
  amount: z.number().positive("Amount must be positive").max(100000, "Amount too large"),
  paymentMethod: z.enum(["VODAFONE_CASH", "INSTAPAY", "BANK_TRANSFER", "QNB", "BANQUE_MISR", "OTHER"]),
  transactionRef: z.string().min(1, "Transaction reference is required").max(100),
  // Required: an admin cannot verify a transfer without seeing it. Accepts the
  // storage key returned by the upload route, or an absolute URL for older rows.
  receiptUrl: z
    .string()
    .min(1, "A screenshot of the transfer is required")
    .max(500, "Receipt reference is too long"),
  phoneNumber: z.string().min(1, "Phone number is required").max(20),
});

export const adminCreditSchema = z.object({
  userId: z.string().min(1),
  amount: z.number(),
  reason: z.string().min(1, "Reason is required").max(500),
}).refine((data) => data.amount !== 0, {
  message: "Amount cannot be zero",
});

export const adminDebitSchema = z.object({
  userId: z.string().min(1),
  amount: z.number().positive("Debit amount must be positive"),
  reason: z.string().min(1, "Reason is required").max(500),
});

export const bulkRecipientSchema = z
  .object({
    userId: z.string().min(1),
    amount: z.number(),
  })
  .refine((r) => r.amount !== 0, {
    message: "Amount cannot be zero",
    path: ["amount"],
  });

export const bulkAdminCreditSchema = z.object({
  recipients: z
    .array(bulkRecipientSchema)
    .min(1, "At least one recipient is required")
    .max(100, "Maximum 100 recipients per batch"),
  reason: z.string().min(1, "Reason is required").max(500),
});

export const approveTopUpSchema = z.object({
  topUpRequestId: z.string().min(1),
});

export const rejectTopUpSchema = z.object({
  topUpRequestId: z.string().min(1),
  reason: z.string().min(1, "Rejection reason is required").max(500),
});

export const enrollCourseSchema = z.object({
  courseId: z.string().min(1),
  promoCode: z.string().optional(),
  referralCode: z.string().optional(),
});

export const requestPayoutSchema = z.object({
  amount: z.number().positive("Amount must be positive"),
  paymentMethod: z.string().min(1, "Payment method is required"),
  paymentDetails: z.string().min(1, "Payment details are required"),
});

export const createPromoCodeSchema = z.object({
  code: z.string().min(3).max(50).regex(/^[A-Z0-9_-]+$/, "Code can only contain uppercase letters, numbers, underscores, and hyphens"),
  discountType: z.enum(["PERCENTAGE", "FIXED"]),
  discountValue: z.number().positive("Discount value must be positive"),
  maxUses: z.number().int().positive().nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  courseId: z.string().min(1).nullable().optional(),
});

export const updatePromoCodeSchema = z.object({
  id: z.string().min(1),
  isActive: z.boolean().optional(),
  maxUses: z.number().int().positive().nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

export const purchaseSponsoredPlacementSchema = z.object({
  courseId: z.string().min(1),
  sectionKey: z.string().min(1, "Section key is required"),
  days: z.number().int().positive("Duration must be at least 1 day"),
});

export const updateSponsoredRateSchema = z.object({
  sectionKey: z.string().min(1),
  pricePerDay: z.number().positive("Price per day must be positive"),
  isActive: z.boolean(),
});

export const payoutReviewSchema = z.object({
  payoutRequestId: z.string().min(1),
  reason: z.string().min(1, "Reason is required").max(500).optional(),
});

export const payoutProcessingSchema = z.object({
  payoutRequestId: z.string().min(1),
  transferReference: z.string().max(120).optional(),
});

export const payoutCompletedSchema = z.object({
  payoutRequestId: z.string().min(1),
  transferReference: z.string().min(1, "Transfer reference is required").max(120),
});

export const payoutFailedSchema = z.object({
  payoutRequestId: z.string().min(1),
  reason: z.string().min(1, "Reason is required").max(500),
});

export const refundEnrollmentSchema = z.object({
  enrollmentId: z.string().min(1),
  reason: z.string().min(1, "Reason is required").max(500),
});

export const deletePromoCodeSchema = z.object({
  id: z.string().min(1),
});

export const issueCertificateSchema = z.object({
  userId: z.string().min(1),
  courseId: z.string().min(1),
});

export type TopUpRequestInput = z.infer<typeof topUpRequestSchema>;
export type AdminCreditInput = z.infer<typeof adminCreditSchema>;
export type AdminDebitInput = z.infer<typeof adminDebitSchema>;
export type BulkAdminCreditInput = z.infer<typeof bulkAdminCreditSchema>;
export type EnrollCourseInput = z.infer<typeof enrollCourseSchema>;
export type RequestPayoutInput = z.infer<typeof requestPayoutSchema>;
export type CreatePromoCodeInput = z.infer<typeof createPromoCodeSchema>;
export type UpdatePromoCodeInput = z.infer<typeof updatePromoCodeSchema>;
export type PurchaseSponsoredPlacementInput = z.infer<typeof purchaseSponsoredPlacementSchema>;
export type UpdateSponsoredRateInput = z.infer<typeof updateSponsoredRateSchema>;
export type PayoutReviewInput = z.infer<typeof payoutReviewSchema>;
export type RefundEnrollmentInput = z.infer<typeof refundEnrollmentSchema>;
export type PayoutProcessingInput = z.infer<typeof payoutProcessingSchema>;
export type PayoutCompletedInput = z.infer<typeof payoutCompletedSchema>;
export type PayoutFailedInput = z.infer<typeof payoutFailedSchema>;
export type DeletePromoCodeInput = z.infer<typeof deletePromoCodeSchema>;
export type IssueCertificateInput = z.infer<typeof issueCertificateSchema>;
