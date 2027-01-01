import { z } from "zod";

export const paymentMethodCodeSchema = z.enum([
  "VODAFONE_CASH",
  "INSTAPAY",
  "BANK_TRANSFER",
  "QNB",
  "BANQUE_MISR",
  "OTHER",
]);

export const updatePaymentMethodSchema = z.object({
  code: paymentMethodCodeSchema,
  label: z.string().min(1, "Label is required").max(100),
  // An inactive method may legitimately have no number yet: an admin adds the
  // method first and fills the account number when the business provides it. An
  // active method without a number is refused, because a student would be told
  // to send money nowhere.
  transferNumber: z.string().max(50),
  instructions: z.string().max(500).optional(),
  isActive: z.boolean(),
  sortOrder: z.number().int().min(0).max(100),
}).refine((data) => data.isActive ? data.transferNumber.trim().length > 0 : true, {
  message: "An active payment method needs a transfer number",
  path: ["transferNumber"],
});

export type UpdatePaymentMethodInput = z.infer<typeof updatePaymentMethodSchema>;
