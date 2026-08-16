import { z } from "zod";

export const paymentMethodCodeSchema = z.enum(["VODAFONE_CASH", "INSTAPAY", "BANK_TRANSFER", "OTHER"]);

export const updatePaymentMethodSchema = z.object({
  code: paymentMethodCodeSchema,
  label: z.string().min(1, "Label is required").max(100),
  transferNumber: z.string().min(1, "Transfer number is required").max(50),
  instructions: z.string().max(500).optional(),
  isActive: z.boolean(),
  sortOrder: z.number().int().min(0).max(100),
});

export type UpdatePaymentMethodInput = z.infer<typeof updatePaymentMethodSchema>;
