import { certificatePdfBuffer } from "@/lib/certificates/pdf";
import { storage } from "@/lib/storage";

const PDF_STORAGE_PREFIX = "certificates/course";

export async function storeCertificatePdf(
  certId: string,
  template: Parameters<typeof certificatePdfBuffer>[0],
  data: Parameters<typeof certificatePdfBuffer>[1],
): Promise<string> {
  const key = `${PDF_STORAGE_PREFIX}/${certId}.pdf`;
  const buffer = certificatePdfBuffer(template, data);
  await storage.upload(key, buffer, "application/pdf");
  return `/api/storage/signed?key=${encodeURIComponent(key)}`;
}
