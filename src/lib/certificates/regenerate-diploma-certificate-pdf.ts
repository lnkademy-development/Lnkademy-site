import { db } from "@/lib/db";
import { parseBulkRegenerationInput } from "@/lib/certificates/bulk-regeneration";
import { storage } from "@/lib/storage";
import { certificatePdfBuffer } from "@/lib/certificates/pdf";
import {
  resolveCertificateTemplate,
  certificateVerifyUrl,
} from "@/lib/certificates/templates";
import { resolveStorageLogoDataUrl, resolveUrlLogoDataUrl } from "@/lib/certificates/logos";

/**
 * Trusted diploma-certificate PDF regeneration core. Authorization belongs in
 * the exported Server Action wrapper, never in this service.
 */
export async function regenerateDiplomaCertificatePdfCore(certificateId: string) {
  const cert = await db.diplomaCertificate.findUnique({
    where: { id: certificateId },
    select: {
      id: true,
      verificationCode: true,
      issuedAt: true,
      organizationName: true,
      organizationLogoUrl: true,
      certificateTemplateId: true,
      user: { select: { name: true } },
      diploma: {
        select: {
          title: true,
          certificateLogoKey: true,
          certificateIncludeInstructorLogo: true,
          certificateIncludeOrganizationLogo: true,
          instructor: {
            select: {
              name: true,
              instructorProfile: {
                select: {
                  organization: { select: { name: true, logoUrl: true } },
                },
              },
            },
          },
          courses: {
            select: { course: { select: { title: true } } },
          },
        },
      },
    },
  });
  if (!cert) throw new Error("NOT_FOUND: Certificate not found");

  const organizationName =
    cert.organizationName ||
    cert.diploma.instructor.instructorProfile?.organization?.name ||
    null;
  const organizationLogoUrl =
    cert.organizationLogoUrl ||
    cert.diploma.instructor.instructorProfile?.organization?.logoUrl ||
    null;

  const template = await resolveCertificateTemplate(
    "DIPLOMA",
    cert.certificateTemplateId,
  );
  const instructorLogoDataUrl =
    cert.diploma.certificateIncludeInstructorLogo &&
    cert.diploma.certificateLogoKey
      ? await resolveStorageLogoDataUrl(cert.diploma.certificateLogoKey)
      : null;
  const organizationLogoDataUrl =
    cert.diploma.certificateIncludeOrganizationLogo && organizationLogoUrl
      ? await resolveUrlLogoDataUrl(organizationLogoUrl)
      : null;

  const pdfKey = `certificates/diploma/${cert.id}.pdf`;
  const pdfBuffer = certificatePdfBuffer(template, {
    recipientName: cert.user.name,
    mainLine: cert.diploma.title,
    instructorLogoDataUrl,
    organizationLogoDataUrl,
    organizationName,
    details: [
      { label: "Diploma", value: cert.diploma.title },
      { label: "Instructor", value: cert.diploma.instructor.name },
      ...(organizationName
        ? [{ label: "Certified by", value: organizationName }]
        : []),
      ...(cert.diploma.courses.length > 0
        ? [
            {
              label: "Courses",
              value: cert.diploma.courses
                .map((c) => c.course.title)
                .join(", "),
            },
          ]
        : []),
      {
        label: "Date Issued",
        value: cert.issuedAt.toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
      },
    ],
    code: cert.verificationCode,
    dateIssued: cert.issuedAt.toLocaleDateString("en-US"),
    verifyUrl: certificateVerifyUrl(cert.verificationCode),
  });
  await storage.upload(pdfKey, pdfBuffer, "application/pdf");

  const pdfUrl = `/api/storage/signed?key=${encodeURIComponent(pdfKey)}`;
  await db.diplomaCertificate.update({
    where: { id: cert.id },
    data: {
      pdfUrl,
      organizationName,
      organizationLogoUrl,
    },
  });

  return { pdfUrl };
}

export interface DiplomaCertificateBatchResult {
  total: number;
  regenerated: number;
  failed: number;
  results: { id: string; status: "regenerated" | "failed" }[];
}

/** Bounded, sequential batch runner for the admin API with generic failures. */
export async function regenerateDiplomaCertificatePdfsByIds(
  certificateIds: unknown,
): Promise<DiplomaCertificateBatchResult> {
  // An explicitly empty per-type list is a valid no-op for combined API
  // batches; the shared parser still rejects omitted, malformed, oversized,
  // duplicate, and wholly empty batches.
  if (Array.isArray(certificateIds) && certificateIds.length === 0) {
    return { total: 0, regenerated: 0, failed: 0, results: [] };
  }
  const { diplomaCertificateIds } = parseBulkRegenerationInput({
    diplomaCertificateIds: certificateIds,
  });
  const results: DiplomaCertificateBatchResult["results"] = [];
  for (const id of diplomaCertificateIds) {
    try {
      await regenerateDiplomaCertificatePdfCore(id);
      results.push({ id, status: "regenerated" });
    } catch {
      results.push({ id, status: "failed" });
    }
  }
  return {
    total: diplomaCertificateIds.length,
    regenerated: results.filter((result) => result.status === "regenerated").length,
    failed: results.filter((result) => result.status === "failed").length,
    results,
  };
}
