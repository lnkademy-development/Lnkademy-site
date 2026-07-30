import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { Award, CheckCircle, Heart } from "lucide-react";
import { getTranslations } from "next-intl/server";

interface VerifyPageProps {
  params: Promise<{ code: string }>;
}

export default async function VerifyVolunteerCertificatePage(props: VerifyPageProps) {
  const { code } = await props.params;
  const t = await getTranslations('certificates');

  const certificate = await db.volunteerCertificate.findUnique({
    where: { verificationCode: code.toUpperCase() },
    include: {
      user: { select: { name: true } },
      committee: { select: { name: true } },
      issuedBy: { select: { name: true } },
    },
  });

  if (!certificate) {
    return (
      <div className="min-h-screen bg-surface-alt flex items-center justify-center p-4">
        <div className="bg-surface border border-border rounded-xl p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-full bg-error/15 flex items-center justify-center mx-auto mb-4">
            <Award className="w-8 h-8 text-error" />
          </div>
          <h1 className="text-xl font-bold text-text mb-2">{t('certificateNotFound')}</h1>
          <p className="text-text-muted mb-6">
            {t('volunteerNotFoundDesc', { code: code.toUpperCase() })}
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
    year: "numeric", month: "long", day: "numeric",
  });

  return (
    <div className="min-h-screen bg-surface-alt flex items-center justify-center p-4">
      <div className="bg-surface border border-border rounded-xl max-w-lg w-full overflow-hidden">
        <div className="bg-gradient-to-br from-primary to-primary-dark p-6 text-center">
          <Heart className="w-12 h-12 text-white/90 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-white">{t('certificateOfService')}</h1>
          <p className="text-white/70 text-sm mt-1">{t('verifiedVolunteerCertificate')}</p>
        </div>

        <div className="p-6 space-y-5">
          <div className="bg-success/10 border border-success/20 rounded-lg p-4 text-center">
            <div className="flex items-center justify-center gap-2 text-success mb-1">
              <CheckCircle className="w-5 h-5" />
              <span className="text-sm font-semibold">{t('verifiedBadge')}</span>
            </div>
            <p className="font-mono text-lg font-bold text-text tracking-wider">
              {certificate.verificationCode}
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('volunteer')}</span>
              <span className="font-medium text-text">{certificate.user.name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('certificateTitle')}</span>
              <span className="font-medium text-text">{certificate.title}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('committee')}</span>
              <span className="font-medium text-text">{certificate.committee.name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('issuedBy')}</span>
              <span className="font-medium text-text">{certificate.issuedBy.name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('issuedOn')}</span>
              <span className="font-medium text-text">{formattedDate}</span>
            </div>
            {certificate.message && (
              <div className="pt-3 border-t border-border">
                <p className="text-sm text-text-muted mb-1">{t('message')}</p>
                <p className="text-sm text-text italic">&ldquo;{certificate.message}&rdquo;</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
