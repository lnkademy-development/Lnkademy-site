import { describe, expect, it } from "vitest";
import {
  buildCertificatePdf,
  certificatePdfBuffer,
  type CertificatePdfData,
  type CertificateTemplateLike,
} from "@/lib/certificates/pdf";

const template: CertificateTemplateLike = {
  organizationName: "LNKADEMY",
  title: "Certificate of Completion",
  recipientLabel: "This is to certify that",
  achievementLabel: "has successfully completed",
  message: "Keep learning",
  accentColor: "#1a3a8f",
  fontFamily: "Inter",
};

const data: CertificatePdfData = {
  recipientName: 'Student <script>alert("x")</script>\u0001',
  mainLine: "Course <img src=x onerror=alert(1)>",
  details: [{ label: "Instructor\nInjected", value: "Teacher <b>admin</b>" }],
  message: "Congratulations\u0007",
  code: "ABC123ABC123",
  dateIssued: "1/1/2026",
  verifyUrl: "https://example.test/verify/ABC123ABC123",
};

describe("certificate PDF metadata safety", () => {
  it("renders a valid PDF from unsanitized-looking metadata", () => {
    const pdf = buildCertificatePdf(template, data);
    expect(pdf.getNumberOfPages()).toBe(1);
    expect(certificatePdfBuffer(template, data).subarray(0, 4).toString()).toBe(
      "%PDF",
    );
  });

  it("strips HTML-like and control characters before rendering", () => {
    const rendered = certificatePdfBuffer(template, data).toString("latin1");
    expect(rendered).not.toContain("<script");
    expect(rendered).not.toContain("<img");
    expect(rendered).not.toContain("<b>");
    expect(rendered).not.toContain("\u0001");
    expect(rendered).not.toContain("\u0007");
  });

  it("falls back safely for invalid colors, fonts and data URLs", () => {
    const pdf = buildCertificatePdf(
      {
        ...template,
        accentColor: "javascript:alert(1)",
        fontFamily: "UnknownFont",
        logoDataUrl: "javascript:alert(1)",
      },
      {
        ...data,
        instructorLogoDataUrl: "data:text/html;base64,PHNjcmlwdD4=",
        organizationLogoDataUrl: "not-a-data-url",
      },
    );
    expect(pdf.getNumberOfPages()).toBe(1);
  });
});
