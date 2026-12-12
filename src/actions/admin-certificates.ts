"use server";

import { parseBulkRegenerationInput } from "@/lib/certificates/bulk-regeneration";
import {
  regenerateCourseCertificatePdfsByIds,
} from "@/lib/certificates/regenerate-certificate-pdf";
import {
  regenerateDiplomaCertificatePdfsByIds,
} from "@/lib/certificates/regenerate-diploma-certificate-pdf";
import { requireCertificateAdminSession } from "@/lib/certificates/auth";

/**
 * Thin admin wrapper. Session identity, granular permission and rate limiting
 * are enforced before the batch is parsed or any DB/PDF work begins. The API
 * route supplies an explicit ID list so no unbounded "regenerate everything"
 * operation is reachable over HTTP.
 */
export async function adminRegeneratePdfs(input: unknown) {
  await requireCertificateAdminSession();
  const { courseCertificateIds, diplomaCertificateIds } =
    parseBulkRegenerationInput(input);

  // Sequential execution bounds concurrent PDF work inside the capped batch.
  const courseCertificates =
    await regenerateCourseCertificatePdfsByIds(courseCertificateIds);
  const diplomaCertificates =
    await regenerateDiplomaCertificatePdfsByIds(diplomaCertificateIds);

  return { courseCertificates, diplomaCertificates };
}
