import { z } from "zod";
import { ALLOWED_COLORS, ALLOWED_FONTS } from "@/lib/validations/profile-layout";

export const CERTIFICATE_TEMPLATE_TYPES = ["COURSE", "VOLUNTEER", "HUB", "DIPLOMA"] as const;

export const certificateTemplateSchema = z.object({
  type: z.enum(CERTIFICATE_TEMPLATE_TYPES),
  name: z.string().trim().min(1).max(80),
  isActive: z.boolean().default(true),
  organizationName: z.string().trim().min(1).max(80).default("LNKADEMY"),
  title: z.string().trim().min(1).max(120),
  recipientLabel: z.string().trim().min(1).max(160),
  achievementLabel: z.string().trim().min(1).max(160),
  message: z.string().trim().max(300).optional().nullable(),
  accentColor: z.enum(ALLOWED_COLORS).default("#1a3a8f"),
  fontFamily: z.enum(ALLOWED_FONTS).default("Inter"),
  isDefault: z.boolean().default(false),
});

export type CertificateTemplateInput = z.infer<typeof certificateTemplateSchema>;
