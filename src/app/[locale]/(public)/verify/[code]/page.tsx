import Link from "next/link";
import { Award, CheckCircle, ExternalLink, Heart, GraduationCap } from "lucide-react";
import { getCertificateByCode } from "@/actions/certificate";
import { getHubCertificateByCode } from "@/actions/hub-certificates";
import { getDiplomaCertificateByCode } from "@/actions/diploma-certificates";
import { PdfDownloadButton } from "@/components/certificates/pdf-download-button";
import { resolveCertificateTemplate } from "@/lib/certificates/templates";
import { db } from "@/lib/db";
import { allowPublicRead } from "@/lib/public-read-limit";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { buildPageMetadata, STATIC_PAGE_COPY } from "@/lib/seo";

interface VerifyPageProps {
  params: Promise<{ locale: string; code: string }>;
}

/**
 * A verification page is per-certificate content: the title names the holder and
 * what they earned when the code resolves, and an unknown code stays out of the
 * index instead of becoming a soft 404 that Google remembers.
 */
export async function generateMetadata({ params }: VerifyPageProps): Promise<Metadata> {
  const { locale, code } = await params;
  const path = `/verify/${code}`;
  const copy = STATIC_PAGE_COPY.verify[locale === "ar" ? "ar" : "en"];

  // A verification page resolves several certificates; refuse before the
  // lookups rather than after them.
  if (!(await allowPublicRead("verify"))) {
    return buildPageMetadata({ locale, path, title: copy.title, description: copy.description, noindex: true });
  }

  const course = await getCertificateByCode(code);
  if (course) {
    return buildPageMetadata({
      locale,
      path,
      title: `${course.user?.name ?? ""} — ${course.course?.title ?? copy.title}`.trim(),
      description: `${copy.description} (${code.toUpperCase()})`,
    });
  }

  const hub = await getHubCertificateByCode(code);
  if (hub) {
    return buildPageMetadata({
      locale,
      path,
      title: `${hub.user?.name ?? ""} — ${hub.program?.title ?? copy.title}`.trim(),
      description: `${copy.description} (${code.toUpperCase()})`,
    });
  }

  const diploma = await getDiplomaCertificateByCode(code);
  if (diploma) {
    return buildPageMetadata({
      locale,
      path,
      title: `${diploma.user?.name ?? ""} — ${diploma.diploma?.title ?? copy.title}`.trim(),
      description: `${copy.description} (${code.toUpperCase()})`,
    });
  }

  return buildPageMetadata({ locale, path, title: copy.title, description: copy.description, noindex: true });
}

export default async function VerifyCertificatePage(props: VerifyPageProps) {
  const { code } = await props.params;
  const t = await getTranslations('certificates');

  if (!(await allowPublicRead("verify"))) {
    return (
      <div data-public-read-limit="verify" className="min-h-screen bg-surface-alt flex items-center justify-center p-4">
        <div className="bg-surface border border-border rounded-xl p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-full bg-error/15 flex items-center justify-center mx-auto mb-4">
            <Award className="w-8 h-8 text-error" />
          </div>
          <h1 className="text-xl font-bold text-text mb-2">{t('rateLimitedTitle')}</h1>
          <p className="text-text-muted mb-6">{t('rateLimitedDesc')}</p>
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

  const course = await getCertificateByCode(code);
  const volunteer = !course
    ? await db.volunteerCertificate.findUnique({
        where: { verificationCode: code.toUpperCase() },
        include: {
          user: { select: { name: true } },
          committee: { select: { name: true } },
          issuedBy: { select: { name: true } },
        },
      })
    : null;
  const hub = !course && !volunteer ? await getHubCertificateByCode(code) : null;
  const diploma = !course && !volunteer && !hub ? await getDiplomaCertificateByCode(code) : null;

  if (!course && !volunteer && !hub && !diploma) {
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

  if (volunteer) {
    return <VolunteerView certificate={volunteer} t={t} />;
  }

  if (hub) {
    return <HubView certificate={hub} t={t} />;
  }

  if (diploma) {
    return <DiplomaView certificate={diploma} t={t} />;
  }

  return <CourseView certificate={course!} t={t} />;
}

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

async function CourseView({
  certificate,
  t,
}: {
  certificate: NonNullable<Awaited<ReturnType<typeof getCertificateByCode>>>;
  t: Awaited<ReturnType<typeof getTranslations<"certificates">>>;
}) {
  const formattedDate = formatDate(certificate.issuedAt);
  const template = await resolveCertificateTemplate("COURSE", certificate.certificateTemplateId);

  return (
    <div className="min-h-screen bg-surface-alt flex items-center justify-center p-4">
      <div className="bg-surface border border-border rounded-xl max-w-lg w-full overflow-hidden">
        <div className="bg-gradient-to-br from-primary to-primary-dark p-6 text-center">
          <Award className="w-12 h-12 text-white/90 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-white">{t('certificateOfCompletion')}</h1>
          <p className="text-white/70 text-sm mt-1">{t('verifiedCertificate')}</p>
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
            {certificate.organizationName && (
              <div className="flex justify-between text-sm">
                <span className="text-text-muted">{t('certifiedBy')}</span>
                <span className="font-medium text-text flex items-center gap-1.5">
                  {certificate.organizationLogoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={certificate.organizationLogoUrl} alt="" className="w-4 h-4 rounded object-cover" />
                  )}
                  {certificate.organizationName}
                </span>
              </div>
            )}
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
              <span className="text-text-muted">{t('dateIssued')}</span>
              <span className="font-medium text-text">{formattedDate}</span>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <PdfDownloadButton
              template={template}
              data={{
                recipientName: certificate.user.name,
                mainLine: certificate.course.title,
                organizationName: certificate.organizationName,
                organizationLogoDataUrl: certificate.organizationLogoUrl,
                details: [
                  { label: "Instructor", value: certificate.course.instructor.name },
                  { label: "Level", value: certificate.course.level },
                  ...(certificate.course.category?.name
                    ? [{ label: "Category", value: certificate.course.category.name }]
                    : []),
                  { label: "Date Issued", value: formattedDate },
                ],
                code: certificate.verificationCode,
                dateIssued: formattedDate,
                verifyUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/verify/${certificate.verificationCode}`,
              }}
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

async function DiplomaView({
  certificate,
  t,
}: {
  certificate: NonNullable<Awaited<ReturnType<typeof getDiplomaCertificateByCode>>>;
  t: Awaited<ReturnType<typeof getTranslations<"certificates">>>;
}) {
  const formattedDate = formatDate(certificate.issuedAt);
  const template = await resolveCertificateTemplate("DIPLOMA", certificate.certificateTemplateId);

  return (
    <div className="min-h-screen bg-surface-alt flex items-center justify-center p-4">
      <div className="bg-surface border border-border rounded-xl max-w-lg w-full overflow-hidden">
        <div className="bg-gradient-to-br from-amber-700 to-amber-900 p-6 text-center">
          <GraduationCap className="w-12 h-12 text-white/90 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-white">{t('diplomaCertificate')}</h1>
          <p className="text-white/70 text-sm mt-1">{t('verifiedDiplomaCertificate')}</p>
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
              <span className="text-text-muted">{t('recipient')}</span>
              <span className="font-medium text-text">{certificate.user.name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('diploma')}</span>
              <span className="font-medium text-text text-right max-w-[60%]">{certificate.diploma.title}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('instructor')}</span>
              <span className="font-medium text-text">{certificate.diploma.instructor.name}</span>
            </div>
            {certificate.organizationName && (
              <div className="flex justify-between text-sm">
                <span className="text-text-muted">{t('certifiedBy')}</span>
                <span className="font-medium text-text flex items-center gap-1.5">
                  {certificate.organizationLogoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={certificate.organizationLogoUrl} alt="" className="w-4 h-4 rounded object-cover" />
                  )}
                  {certificate.organizationName}
                </span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('dateIssued')}</span>
              <span className="font-medium text-text">{formattedDate}</span>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <PdfDownloadButton
              template={template}
              data={{
                recipientName: certificate.user.name,
                mainLine: certificate.diploma.title,
                organizationName: certificate.organizationName,
                organizationLogoDataUrl: certificate.organizationLogoUrl,
                details: [
                  { label: "Diploma", value: certificate.diploma.title },
                  { label: "Instructor", value: certificate.diploma.instructor.name },
                  { label: "Date Issued", value: formattedDate },
                ],
                code: certificate.verificationCode,
                dateIssued: formattedDate,
                verifyUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/verify/${certificate.verificationCode}`,
              }}
            />
            <Link
              href={`/diplomas/${certificate.diploma.slug}`}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 border border-border rounded-lg text-sm font-medium text-text hover:bg-surface-muted transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              {t('viewDiploma')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

async function VolunteerView({
  certificate,
  t,
}: {
  certificate: {
    verificationCode: string;
    issuedAt: Date;
    certificateTemplateId: string | null;
    title: string;
    message: string | null;
    user: { name: string };
    committee: { name: string };
    issuedBy: { name: string };
  };
  t: Awaited<ReturnType<typeof getTranslations<"certificates">>>;
}) {
  const formattedDate = formatDate(certificate.issuedAt);
  const template = await resolveCertificateTemplate("VOLUNTEER", certificate.certificateTemplateId);

  return (
    <div className="min-h-screen bg-surface-alt flex items-center justify-center p-4">
      <div className="bg-surface border border-border rounded-xl max-w-lg w-full overflow-hidden">
        <div className="bg-gradient-to-br from-teal-600 to-teal-800 p-6 text-center">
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

          <div className="flex gap-3 pt-2">
            <PdfDownloadButton
              template={template}
              data={{
                recipientName: certificate.user.name,
                mainLine: certificate.title,
                details: [
                  { label: "Committee", value: certificate.committee.name },
                  { label: "Issued By", value: certificate.issuedBy.name },
                  { label: "Date Issued", value: formattedDate },
                ],
                message: certificate.message,
                code: certificate.verificationCode,
                dateIssued: formattedDate,
                verifyUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/verify/${certificate.verificationCode}`,
              }}
              filename={`LNKADEMY-Volunteer-Certificate-${certificate.verificationCode}.pdf`}
            />
            <Link
              href="/"
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 border border-border rounded-lg text-sm font-medium text-text hover:bg-surface-muted transition-colors"
            >
              {t('goToHomepage')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

async function HubView({
  certificate,
  t,
}: {
  certificate: {
    verificationCode: string;
    issuedAt: Date;
    certificateTemplateId: string | null;
    pdfUrl: string | null;
    user: { name: string; username: string };
    program: { title: string; slug: string; description: string; track: string };
  };
  t: Awaited<ReturnType<typeof getTranslations<"certificates">>>;
}) {
  const formattedDate = formatDate(certificate.issuedAt);
  const template = await resolveCertificateTemplate("HUB", certificate.certificateTemplateId);

  return (
    <div className="min-h-screen bg-surface-alt flex items-center justify-center p-4">
      <div className="bg-surface border border-border rounded-xl max-w-lg w-full overflow-hidden">
        <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 p-6 text-center">
          <GraduationCap className="w-12 h-12 text-white/90 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-white">{t('certificateOfProgramCompletion')}</h1>
          <p className="text-white/70 text-sm mt-1">{t('verifiedProgramCertificate')}</p>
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
              <span className="text-text-muted">{t('recipient')}</span>
              <span className="font-medium text-text">{certificate.user.name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('program')}</span>
              <span className="font-medium text-text text-right max-w-[60%]">{certificate.program.title}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('instructorTrack')}</span>
              <span className="font-medium text-text">{certificate.program.track}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">{t('dateIssued')}</span>
              <span className="font-medium text-text">{formattedDate}</span>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <PdfDownloadButton
              template={template}
              data={{
                recipientName: certificate.user.name,
                mainLine: certificate.program.title,
                details: [
                  { label: "Program", value: certificate.program.title },
                  { label: "Track", value: certificate.program.track },
                  { label: "Date Issued", value: formattedDate },
                ],
                code: certificate.verificationCode,
                dateIssued: formattedDate,
                verifyUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/verify/${certificate.verificationCode}`,
              }}
              filename={`LNKADEMY-Program-Certificate-${certificate.verificationCode}.pdf`}
            />
            <Link
              href="/"
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 border border-border rounded-lg text-sm font-medium text-text hover:bg-surface-muted transition-colors"
            >
              {t('goToHomepage')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
