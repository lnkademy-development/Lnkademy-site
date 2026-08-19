/**
 * Dev-only script: Regenerate all certificate PDFs with current org data.
 * Run with: npx tsx scripts/regenerate-pdfs.ts
 */

import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { resolveCertificateTemplate, certificateVerifyUrl } from "../src/lib/certificates/templates";
import { resolveStorageLogoDataUrl, resolveUrlLogoDataUrl } from "../src/lib/certificates/logos";
import { certificatePdfBuffer } from "../src/lib/certificates/pdf";
import { storage } from "../src/lib/storage";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const db = new PrismaClient({ adapter });

async function main() {
  // ─── Course Certificates ──────────────────────────────
  const courseCerts = await db.certificate.findMany({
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
    orderBy: { issuedAt: "asc" },
  });

  console.log(`Regenerating ${courseCerts.length} course certificate PDFs...`);

  for (const cert of courseCerts) {
    const orgName = cert.organizationName || cert.course.instructor.instructorProfile?.organization?.name || null;
    const orgLogoUrl = cert.organizationLogoUrl || cert.course.instructor.instructorProfile?.organization?.logoUrl || null;

    const template = await resolveCertificateTemplate("COURSE", cert.certificateTemplateId);
    const instructorLogoDataUrl =
      cert.course.certificateIncludeInstructorLogo && cert.course.certificateLogoKey
        ? await resolveStorageLogoDataUrl(cert.course.certificateLogoKey)
        : null;
    const organizationLogoDataUrl = orgLogoUrl ? await resolveUrlLogoDataUrl(orgLogoUrl) : null;

    const key = `certificates/course/${cert.id}.pdf`;
    const buffer = certificatePdfBuffer(template, {
      recipientName: cert.user.name,
      mainLine: cert.course.title,
      instructorLogoDataUrl,
      organizationLogoDataUrl,
      organizationName: orgName,
      details: [
        { label: "Instructor", value: cert.course.instructor.name },
        ...(orgName ? [{ label: "Certified by", value: orgName }] : []),
        { label: "Level", value: cert.course.level ?? "" },
        ...(cert.course.category?.name ? [{ label: "Category", value: cert.course.category.name }] : []),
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

    await storage.upload(key, buffer, "application/pdf");
    const pdfUrl = `/api/storage/signed?key=${encodeURIComponent(key)}`;
    await db.certificate.update({
      where: { id: cert.id },
      data: { pdfUrl, organizationName: orgName, organizationLogoUrl: orgLogoUrl },
    });
    console.log(`  ✓ ${cert.verificationCode} → ${orgName ?? "no org"}`);
  }

  // ─── Diploma Certificates ─────────────────────────────
  const diplomaCerts = await db.diplomaCertificate.findMany({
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
          courses: { select: { course: { select: { title: true } } } },
        },
      },
    },
    orderBy: { issuedAt: "asc" },
  });

  console.log(`\nRegenerating ${diplomaCerts.length} diploma certificate PDFs...`);

  for (const cert of diplomaCerts) {
    const orgName = cert.organizationName || cert.diploma.instructor.instructorProfile?.organization?.name || null;
    const orgLogoUrl = cert.organizationLogoUrl || cert.diploma.instructor.instructorProfile?.organization?.logoUrl || null;

    const template = await resolveCertificateTemplate("DIPLOMA", cert.certificateTemplateId);
    const instructorLogoDataUrl =
      cert.diploma.certificateIncludeInstructorLogo && cert.diploma.certificateLogoKey
        ? await resolveStorageLogoDataUrl(cert.diploma.certificateLogoKey)
        : null;
    const organizationLogoDataUrl = orgLogoUrl ? await resolveUrlLogoDataUrl(orgLogoUrl) : null;

    const key = `certificates/diploma/${cert.id}.pdf`;
    const buffer = certificatePdfBuffer(template, {
      recipientName: cert.user.name,
      mainLine: cert.diploma.title,
      instructorLogoDataUrl,
      organizationLogoDataUrl,
      organizationName: orgName,
      details: [
        { label: "Diploma", value: cert.diploma.title },
        { label: "Instructor", value: cert.diploma.instructor.name },
        ...(orgName ? [{ label: "Certified by", value: orgName }] : []),
        ...(cert.diploma.courses.length > 0
          ? [{ label: "Courses", value: cert.diploma.courses.map((c) => c.course.title).join(", ") }]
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

    await storage.upload(key, buffer, "application/pdf");
    const pdfUrl = `/api/storage/signed?key=${encodeURIComponent(key)}`;
    await db.diplomaCertificate.update({
      where: { id: cert.id },
      data: { pdfUrl, organizationName: orgName, organizationLogoUrl: orgLogoUrl },
    });
    console.log(`  ✓ ${cert.verificationCode} → ${orgName ?? "no org"}`);
  }

  console.log("\nDone! All certificate PDFs regenerated.");
}

main().catch(console.error).finally(() => db.$disconnect());
