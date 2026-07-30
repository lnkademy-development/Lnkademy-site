import { notFound } from "next/navigation";
import Link from "next/link";
import { Award, CheckCircle, ExternalLink } from "lucide-react";
import { getCertificateByCode } from "@/actions/certificate";
import { PdfDownloadButton } from "@/components/certificates/pdf-download-button";
import { getTranslations } from "next-intl/server";

interface VerifyPageProps {
  params: Promise<{ code: string }>;
}

export default async function VerifyCertificatePage(props: VerifyPageProps) {
  const { code } = await props.params;
  const t = await getTranslations('certificates');
  const certificate = await getCertificateByCode(code);

  if (!certificate) {
    return (
      <div className="min-h-screen bg-surface-alt flex items-center justify-center p-4">
        <div className="bg-surface border border-border rounded-xl p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-full bg-error/15 flex items-center justify-center mx-auto mb-4">
            <Award className="w-8 h-8 text-error" />
          </div>
          <h1 className="text-xl font-bold text-text mb-2">{t('certificateNotFound')}</h1>
          <p className="text-text-muted mb-6">
            {t('certificateNotFoundDesc', { code: code.toUpperCase() })}
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            {t('goToHomepage')}
          </Link>
        </div>
      </div>
    );
  }

  const formattedDate = new Date(certificate.issuedAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="min-h-screen bg-surface-alt flex items-center justify-center p-4">
      <div className="bg-surface border border-border rounded-xl max-w-lg w-full overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-br from-primary to-primary-dark p-6 text-center">
          <Award className="w-12 h-12 text-white/90 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-white">{t('certificateOfCompletion')}</h1>
          <p className="text-white/70 text-sm mt-1">{t('verifiedCertificate')}</p>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Verification Code */}
          <div className="bg-success/10 border border-success/20 rounded-lg p-4 text-center">
            <div className="flex items-center justify-center gap-2 text-success mb-1">
              <CheckCircle className="w-5 h-5" />
              <span className="text-sm font-semibold">{t('verifiedBadge')}</span>
            </div>
            <p className="font-mono text-lg font-bold text-text tracking-wider">
              {certificate.verificationCode}
            </p>
          </div>

          {/* Details */}
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('recipient')}</span>
              <span className="font-medium text-text">{certificate.user.name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('course')}</span>
              <span className="font-medium text-text text-right max-w-[60%]">{certificate.course.title}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('instructor')}</span>
              <span className="font-medium text-text">{certificate.course.instructor.name}</span>
            </div>
            {certificate.course.category && (
              <div className="flex justify-between text-sm">
                <span className="text-text-muted">{t('category')}</span>
                <span className="font-medium text-text">{certificate.course.category.name}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('level')}</span>
              <span className="font-medium text-text">{certificate.course.level}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('language')}</span>
              <span className="font-medium text-text">{certificate.course.language}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('dateIssued')}</span>
              <span className="font-medium text-text">{formattedDate}</span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <PdfDownloadButton
              code={certificate.verificationCode}
              recipientName={certificate.user.name}
              courseTitle={certificate.course.title}
              instructorName={certificate.course.instructor.name}
              dateIssued={formattedDate}
              categoryName={certificate.course.category?.name ?? ""}
              level={certificate.course.level}
            />
            <Link
              href={`/courses/${certificate.course.slug}`}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 border border-border rounded-lg text-sm font-medium text-text hover:bg-surface-muted transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              {t('viewCourse')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
