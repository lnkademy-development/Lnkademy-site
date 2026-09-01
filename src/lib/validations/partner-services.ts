import { z } from "zod";
import { SERVICE_REQUEST_STATUSES } from "@/lib/services/service-request-state";
import type { ServiceRequestStatus } from "@prisma/client";

const safeUrl = z.string().trim().url().max(500).optional().or(z.literal(""));

export const partnerProfileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional(),
  bio: z.string().trim().max(2000).optional(),
  keywords: z.array(z.string().trim().min(1).max(40)).max(50).default([]),
  portfolio: z
    .array(
      z.object({
        title: z.string().trim().max(200),
        url: z.string().trim().max(500).optional(),
        description: z.string().trim().max(500).optional(),
      }),
    )
    .max(20)
    .optional(),
  websiteUrl: safeUrl,
  contactName: z.string().trim().max(120).optional(),
  contactEmail: z.string().trim().email().max(254).optional().or(z.literal("")),
  contactMethods: z
    .array(
      z.object({
        type: z.enum(["email", "phone", "whatsapp", "url", "other"]),
        value: z.string().trim().max(300),
      }),
    )
    .max(10)
    .optional(),
  apiEndpointUrl: safeUrl,
  apiSharedSecret: z.string().trim().max(500).optional(),
  categoriesServed: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  slaText: z.string().trim().max(500).optional(),
  averageTurnaroundDays: z.number().int().min(1).max(730).nullable().optional(),
  integrationMode: z.enum(["API", "MANUAL", "DEEP_LINK"]),
  isActive: z.boolean().default(true),
});

/** Per-partner, per-service customization. Manages which ServiceTypes a partner
 *  offers (live PartnerServiceOffer mapping) plus per-offer pricing/detail. */
export const partnerOfferSchema = z.object({
  partnerId: z.string().min(1),
  offers: z
    .array(
      z.object({
        serviceTypeId: z.string().min(1),
        isActive: z.boolean().default(true),
        sortOrder: z.number().int().min(0),
        cost: z.number().min(0).max(1_000_000).nullable().optional(),
        description: z.string().trim().max(1000).optional().nullable(),
        deliveryNote: z.string().trim().max(500).optional().nullable(),
      }),
    )
    .max(200),
});

export const partnerLogoUploadSchema = z.object({
  data: z.string().min(1).max(8 * 1024 * 1024),
  contentType: z
    .string()
    .regex(/^image\/(png|jpeg|jpg|webp)$/i, "Unsupported image type"),
});

export const serviceTypeSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional(),
  pricingInfo: z.string().trim().max(300).optional(),
  deliveryNote: z.string().trim().max(300).optional(),
  isActive: z.boolean().default(true),
  /** Partners who offer this service (live ServiceType ↔ PartnerProfile mapping). */
  partnerIds: z.array(z.string().min(1)).min(1).max(50),
});

export const requestStatusTransitionSchema = z.object({
  status: z.enum(SERVICE_REQUEST_STATUSES as [ServiceRequestStatus, ...ServiceRequestStatus[]]),
  note: z.string().trim().max(1000).optional(),
});

export const markHandledSchema = z.object({
  note: z.string().trim().max(1000).optional(),
});

const safeUrlOpt = z.string().trim().url().max(500).optional().or(z.literal(""));

export const providerApplicationSchema = z.object({
  companyName: z.string().trim().min(2).max(200),
  contactName: z.string().trim().max(200).optional(),
  contactEmail: z.string().trim().email().max(254).optional().or(z.literal("")),
  phone: z.string().trim().max(60).optional(),
  websiteUrl: safeUrlOpt,
  bio: z.string().trim().max(3000).optional(),
  categories: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  serviceTypes: z.array(z.string().trim().min(1).max(120)).max(60).default([]),
  portfolioUrl: safeUrlOpt,
  notes: z.string().trim().max(2000).optional(),
});

export const reviewProviderApplicationSchema = z.object({
  applicationId: z.string().min(1),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().trim().max(2000).optional(),
  partnerName: z.string().trim().min(2).max(120).optional(),
});

