import { db } from "@/lib/db";
import { parseBulkRegenerationInput } from "@/lib/certificates/bulk-regeneration";
import { storeCertificatePdf } from "@/lib/certificates/store-pdf";
import {
  resolveCertificateTemplate,
  certificateVerifyUrl,
} from "@/lib/certificates/templates";
import { resolveStorageLogoDataUrl, resolveUrlLogoDataUrl } from "@/lib/certificates/logos";

/**
 * Trusted course-certificate PDF regeneration core. No session logic lives
 * here: the exported Server Action wrappers must authorize the actor first.
 */
export async function regenerateCourseCertificatePdf(certificateId: string) {
  const cert = await db.certificate.findUnique({
    where: { id: certificateId },
    select: {
      id: true,
      verificationCode: true,
      issuedAt: true,
      organizationName: true,
      organizationLogoUrl: true,
      certificateTemplateId: true,
      user: { select: { name: true } },
      course: {
        select: {
          title: true,
          level: true,
          category: { select: { name: true } },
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
        },
      },
    },
  });
  if (!cert) throw new Error("NOT_FOUND: Certificate not found");

  const organizationName =
    cert.organizationName ||
    cert.course.instructor.instructorProfile?.organization?.name ||
    null;
  const organizationLogoUrl =
    cert.organizationLogoUrl ||
    cert.course.instructor.instructorProfile?.organization?.logoUrl ||
    null;

  const template = await resolveCertificateTemplate(
    "COURSE",
    cert.certificateTemplateId,
  );
  const instructorLogoDataUrl =
    cert.course.certificateIncludeInstructorLogo && cert.course.certificateLogoKey
      ? await resolveStorageLogoDataUrl(cert.course.certificateLogoKey)
      : null;
  const organizationLogoDataUrl =
    cert.course.certificateIncludeOrganizationLogo && organizationLogoUrl
      ? await resolveUrlLogoDataUrl(organizationLogoUrl)
      : null;

  const pdfUrl = await storeCertificatePdf(cert.id, template, {
    recipientName: cert.user.name,
    mainLine: cert.course.title,
    instructorLogoDataUrl,
    organizationLogoDataUrl,
    organizationName,
    details: [
      { label: "Instructor", value: cert.course.instructor.name },
      ...(organizationName
        ? [{ label: "Certified by", value: organizationName }]
        : []),
      { label: "Level", value: cert.course.level ?? "" },
      ...(cert.course.category?.name
        ? [{ label: "Category", value: cert.course.category.name }]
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

  await db.certificate.update({
    where: { id: cert.id },
    data: {
      pdfUrl,
      organizationName,
      organizationLogoUrl,
    },
  });

  return { pdfUrl };
}

export interface CertificateBatchResult {
  total: number;
  regenerated: number;
  failed: number;
  results: { id: string; status: "regenerated" | "failed" }[];
}

/**
 * Bounded, sequential batch runner for the admin API. One broken certificate
 * is reported to the caller without exposing the underlying error or stopping
 * the rest of the small batch.
 */
export async function regenerateCourseCertificatePdfsByIds(
  certificateIds: unknown,
): Promise<CertificateBatchResult> {
  // An explicitly empty per-type list is a valid no-op for combined API
  // batches; the shared parser still rejects omitted, malformed, oversized,
  // duplicate, and wholly empty batches.
  if (Array.isArray(certificateIds) && certificateIds.length === 0) {
    return { total: 0, regenerated: 0, failed: 0, results: [] };
  }
  const { courseCertificateIds } = parseBulkRegenerationInput({
    courseCertificateIds: certificateIds,
  });
  const results: CertificateBatchResult["results"] = [];
  for (const id of courseCertificateIds) {
    try {
      await regenerateCourseCertificatePdf(id);
      results.push({ id, status: "regenerated" });
    } catch {
      results.push({ id, status: "failed" });
    }
  }
  return {
    total: courseCertificateIds.length,
    regenerated: results.filter((result) => result.status === "regenerated").length,
    failed: results.filter((result) => result.status === "failed").length,
    results,
  };
}
