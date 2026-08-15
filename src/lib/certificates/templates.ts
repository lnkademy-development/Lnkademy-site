import { randomBytes } from "crypto";
import { db } from "@/lib/db";
import { getStringSetting } from "@/lib/services/settings";
import { getPlatformLogoDataUrl } from "@/lib/certificates/logos";
import type { CertificateTemplateLike } from "@/lib/certificates/pdf";

export type CertificateType = "COURSE" | "VOLUNTEER" | "HUB" | "DIPLOMA";

export const DEFAULT_CERTIFICATE_TEMPLATES: Record<CertificateType, CertificateTemplateLike> = {
  COURSE: {
    organizationName: "LNKADEMY",
    title: "Certificate of Completion",
    recipientLabel: "This is to certify that",
    achievementLabel: "has successfully completed the course",
    accentColor: "#1a3a8f",
    fontFamily: "Inter",
  },
  VOLUNTEER: {
    organizationName: "LNKADEMY",
    title: "Certificate of Volunteer Service",
    recipientLabel: "This is to certify that",
    achievementLabel: "for their valuable contribution to",
    accentColor: "#14b8a6",
    fontFamily: "Inter",
  },
  HUB: {
    organizationName: "LNKADEMY",
    title: "Certificate of Program Completion",
    recipientLabel: "This is to certify that",
    achievementLabel: "has successfully completed the instructor program",
    accentColor: "#6366f1",
    fontFamily: "Inter",
  },
  DIPLOMA: {
    organizationName: "LNKADEMY",
    title: "Diploma Certificate",
    recipientLabel: "This is to certify that",
    achievementLabel: "has successfully completed the diploma",
    accentColor: "#b45309",
    fontFamily: "Inter",
  },
};

export function generateVerificationCode(): string {
  return randomBytes(6).toString("hex").toUpperCase();
}

export function certificateVerifyUrl(code: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
  return `${base}/verify/${code}`;
}

export async function getOrganizationName(): Promise<string> {
  const setting = await getStringSetting("platform_name", "LNKADEMY");
  return setting || "LNKADEMY";
}

/**
 * Resolves the active template for a certificate type. Prefers the flagged
 * default template for the type, otherwise any active template. Falls back to
 * a built-in design when no admin template exists yet. Always attaches the
 * Super-Admin-managed LNKADEMY platform logo as the base branding.
 */
export async function resolveCertificateTemplate(
  type: CertificateType,
  templateId?: string | null,
): Promise<CertificateTemplateLike> {
  const logoDataUrl = await getPlatformLogoDataUrl();

  if (templateId) {
    const record = await db.certificateTemplate.findUnique({
      where: { id: templateId },
    });
    if (record) {
      return { ...templateToLike(record), logoDataUrl };
    }
  }

  const active = await db.certificateTemplate.findMany({
    where: { type, isActive: true },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
    take: 1,
  });
  if (active[0]) {
    return { ...templateToLike(active[0]), logoDataUrl };
  }

  return {
    ...DEFAULT_CERTIFICATE_TEMPLATES[type],
    organizationName: await getOrganizationName(),
    logoDataUrl,
  };
}

function templateToLike(t: {
  id: string;
  organizationName: string;
  title: string;
  recipientLabel: string;
  achievementLabel: string;
  message: string | null;
  accentColor: string;
  fontFamily: string;
}): CertificateTemplateLike {
  return {
    id: t.id,
    organizationName: t.organizationName || "LNKADEMY",
    title: t.title,
    recipientLabel: t.recipientLabel,
    achievementLabel: t.achievementLabel,
    message: t.message,
    accentColor: t.accentColor,
    fontFamily: t.fontFamily,
  };
}
