"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { getUserWithRoles, can } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import type { ProviderApplication } from "@prisma/client";
import {
  providerApplicationSchema,
  reviewProviderApplicationSchema,
} from "@/lib/validations/partner-services";

async function requireSessionUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  return { userId: session.user.id, user };
}

async function requireApplicantSession() {
  const { userId, user } = await requireSessionUser();
  if (!can(user, "provider.apply")) throw new Error("FORBIDDEN: Logged-in user required");
  return { userId, user };
}

async function requireAdminHubSession() {
  const { userId, user } = await requireSessionUser();
  if (!can(user, "instructor.hub.manage")) {
    throw new Error("FORBIDDEN: Admin role required");
  }
  return { userId, user };
}

export interface ProviderApplicationView {
  id: string;
  status: ProviderApplication["status"];
  companyName: string;
  contactName: string | null;
  contactEmail: string | null;
  phone: string | null;
  websiteUrl: string | null;
  bio: string | null;
  categories: string[];
  serviceTypes: string[];
  portfolioUrl: string | null;
  notes: string | null;
  reviewNote: string | null;
  partnerId: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
  applicant: { id: string; name: string | null; email: string | null; username: string | null };
  reviewer: { id: string; name: string | null } | null;
}

function toView(
  a: ProviderApplication & {
    user: { id: string; name: string | null; email: string | null; username: string | null };
    reviewedBy: { id: string; name: string | null } | null;
  },
): ProviderApplicationView {
  return {
    id: a.id,
    status: a.status,
    companyName: a.companyName,
    contactName: a.contactName,
    contactEmail: a.contactEmail,
    phone: a.phone,
    websiteUrl: a.websiteUrl,
    bio: a.bio,
    categories: a.categories,
    serviceTypes: a.serviceTypes,
    portfolioUrl: a.portfolioUrl,
    notes: a.notes,
    reviewNote: a.reviewNote,
    partnerId: a.partnerId,
    createdAt: a.createdAt,
    reviewedAt: a.reviewedAt,
    applicant: { id: a.user.id, name: a.user.name, email: a.user.email, username: a.user.username },
    reviewer: a.reviewedBy ? { id: a.reviewedBy.id, name: a.reviewedBy.name } : null,
  };
}

// ─── Submit ───────────────────────────────────────────────

export async function applyAsProvider(input: unknown): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  try {
    const { userId } = await requireApplicantSession();
    await checkRateLimit(`providerApply:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const parsed = providerApplicationSchema.parse(input);

    const existing = await db.providerApplication.findFirst({
      where: { userId, status: { in: ["PENDING", "APPROVED"] } },
      select: { id: true, status: true },
    });
    if (existing) {
      return {
        ok: false,
        error: existing.status === "APPROVED" ? "ALREADY_PROVIDER" : "ALREADY_PENDING",
      };
    }

    const contactEmail = parsed.contactEmail?.trim() ? parsed.contactEmail.trim() : null;
    const websiteUrl = parsed.websiteUrl?.trim() ? parsed.websiteUrl.trim() : null;
    const portfolioUrl = parsed.portfolioUrl?.trim() ? parsed.portfolioUrl.trim() : null;

    const application = await db.providerApplication.create({
      data: {
        userId,
        companyName: parsed.companyName,
        contactName: parsed.contactName?.trim() || null,
        contactEmail,
        phone: parsed.phone?.trim() || null,
        websiteUrl,
        bio: parsed.bio?.trim() || null,
        categories: parsed.categories,
        serviceTypes: parsed.serviceTypes,
        portfolioUrl,
        notes: parsed.notes?.trim() || null,
      },
    });

    await createAuditLog({
      actorUserId: userId,
      action: "hub.provider.apply",
      targetType: "ProviderApplication",
      targetId: application.id,
      details: { companyName: application.companyName, categories: application.categories },
    });

    await createNotification({
      userId,
      type: "application_submitted",
      title: "Provider Application Submitted",
      body: "Your service-provider application has been submitted for review.",
      link: "/dashboard",
    });

    return { ok: true, id: application.id };
  } catch (error) {
    console.error("[provider-application] apply failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

// ─── My application ───────────────────────────────────────

export async function getMyProviderApplication(): Promise<ProviderApplicationView | null> {
  const { userId } = await requireApplicantSession();
  const row = await db.providerApplication.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { id: true, name: true, email: true, username: true } },
      reviewedBy: { select: { id: true, name: true } },
    },
  });
  return row ? toView(row) : null;
}

// ─── Admin: list ──────────────────────────────────────────

export async function listProviderApplications(): Promise<ProviderApplicationView[]> {
  const { userId } = await requireAdminHubSession();
  await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  const rows = await db.providerApplication.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { id: true, name: true, email: true, username: true } },
      reviewedBy: { select: { id: true, name: true } },
    },
  });
  return rows.map(toView);
}

// ─── Admin: review ────────────────────────────────────────

export async function reviewProviderApplication(
  input: unknown,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  try {
    const { userId: adminUserId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${adminUserId}`, RATE_LIMITS.ADMIN_ACTION);
    const parsed = reviewProviderApplicationSchema.parse(input);

    const application = await db.providerApplication.findUnique({
      where: { id: parsed.applicationId },
      include: { user: { select: { id: true, name: true } } },
    });
    if (!application) return { ok: false, error: "NOT_FOUND" };
    if (application.status === "APPROVED" || application.status === "REJECTED") {
      return { ok: false, error: "ALREADY_REVIEWED" };
    }

    let partnerId: string | null = null;

    if (parsed.decision === "APPROVED") {
      const name = parsed.partnerName?.trim() || application.companyName;
      const partner = await db.partnerProfile.create({
        data: {
          name,
          bio: application.bio ?? undefined,
          websiteUrl: application.websiteUrl ?? undefined,
          contactName: application.contactName ?? undefined,
          contactEmail: application.contactEmail ?? undefined,
          categoriesServed: application.categories,
          integrationMode: "MANUAL",
        },
      });
      partnerId = partner.id;

      if (application.serviceTypes.length > 0) {
        const matches = await db.serviceType.findMany({
          where: {
            name: { in: application.serviceTypes },
          },
          select: { id: true },
        });
        if (matches.length > 0) {
          await db.partnerServiceOffer.createMany({
            data: matches.map((m) => ({
              partnerId: partner.id,
              serviceTypeId: m.id,
            })),
          });
        }
      }
    }

    await db.providerApplication.update({
      where: { id: application.id },
      data: {
        status: parsed.decision,
        reviewedByUserId: adminUserId,
        reviewNote: parsed.reviewNote?.trim() || null,
        partnerId,
        reviewedAt: new Date(),
      },
    });

    await createAuditLog({
      actorUserId: adminUserId,
      action: parsed.decision === "APPROVED" ? "hub.provider.approve" : "hub.provider.reject",
      targetType: "ProviderApplication",
      targetId: application.id,
      details: {
        decision: parsed.decision,
        applicantUserId: application.user.id,
        partnerId,
      },
    });

    if (parsed.decision === "APPROVED") {
      await createNotification({
        userId: application.user.id,
        type: "application_approved",
        title: "Provider Application Approved",
        body: "Congratulations! Your service-provider application has been approved.",
        link: "/dashboard",
      });
    } else {
      await createNotification({
        userId: application.user.id,
        type: "application_rejected",
        title: "Provider Application Rejected",
        body: parsed.reviewNote
          ? `Your provider application was not approved: ${parsed.reviewNote}`
          : "Your provider application was not approved at this time.",
        link: "/dashboard",
      });
    }

    return { ok: true, id: application.id };
  } catch (error) {
    console.error("[provider-application] review failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}
