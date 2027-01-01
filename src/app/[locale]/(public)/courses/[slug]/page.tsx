import { notFound } from "next/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import Link from "next/link";
import { headers } from "next/headers";
import {
  Star,
  Users,
  Clock,
  BarChart3,
  Globe,
  PlayCircle,
  ChevronDown,
  ChevronRight,
  Lock,
  CheckCircle,
  BadgeCheck,
  Award,
  Tags,
  HelpCircle,
  Target,
  GraduationCap,
  Infinity as InfinityIcon,
  Smartphone,
  Quote,
} from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Fragment } from "react";
import { getCourseBySlug, getReviewStats, getRelatedCourses } from "@/actions/course";
import { getCourseDiplomas } from "@/actions/diploma";
import { formatPrice } from "@/lib/format";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { EnrollButtonClient } from "@/components/courses/enroll-button-client";
import { AiAddOnSection } from "@/components/courses/ai-addon-section";
import { CourseReviewForm } from "@/components/courses/course-review-form";
import { CourseCard } from "@/components/homepage/course-card";
import { CourseDetailTabs } from "@/components/courses/course-detail-tabs";
import { CourseDiplomaBanner } from "@/components/diplomas/course-diploma-banner";
import { ModuleLessons } from "@/components/learning/module-lessons";
import { getCspNonce } from "@/lib/csp";
import { buildPageMetadata } from "@/lib/seo";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

interface CourseDetailPageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata(props: CourseDetailPageProps): Promise<Metadata> {
  const { locale, slug } = await props.params;
  const course = await getCourseBySlug(slug);

  if (!course || course.status !== "PUBLISHED") {
    return buildPageMetadata({
      locale,
      path: `/courses/${slug}`,
      title: "Course not found",
      noindex: true,
    });
  }

  const priceNum = course.price != null ? Number(course.price) : 0;
  const instructor = course.instructor?.name ?? null;
  const level = course.level ? course.level.charAt(0) + course.level.slice(1).toLowerCase() : null;
  const priceLine = priceNum === 0 ? "Free" : `${priceNum.toLocaleString("en-US")} EGP`;

  // Built from the course itself: name, instructor, level and price, with the
  // course's own description underneath.
  const description = [
    `${course.title}${instructor ? ` by ${instructor}` : ""} on LNKADEMY.`,
    level ? `${level} level.` : null,
    `${priceLine}.`,
    course.description ? course.description.slice(0, 120) : null,
  ]
    .filter(Boolean)
    .join(" ")
    .slice(0, 300);

  return buildPageMetadata({
    locale,
    path: `/courses/${course.slug}`,
    title: course.title,
    description,
    image: course.thumbnailUrl ?? null,
    keywords: [course.title, ...(instructor ? [instructor] : []), "LNKADEMY", "course", "Egypt"].filter(Boolean),
  });
}

function StarRating({ rating, size = "sm" }: { rating: number; size?: "sm" | "lg" }) {
  const sizeClass = size === "lg" ? "w-5 h-5" : "w-4 h-4";
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${sizeClass} ${
            star <= Math.round(rating) ? "fill-secondary text-secondary" : "text-border"
          }`}
        />
      ))}
    </div>
  );
}

function ReviewBar({ count, total }: { count: number; total: number }) {
  const pct = total > 0 ? (count / total) * 100 : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-2 bg-surface-muted rounded-full overflow-hidden">
        <div className="h-full bg-secondary rounded-full" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-text-muted w-8 text-right">{count}</span>
    </div>
  );
}

export default async function CourseDetailPage(props: CourseDetailPageProps) {
  const nonce = await getCspNonce();
  const { slug } = await props.params;
  const t = await getTranslations();
  const course = await getCourseBySlug(slug);

  if (!course || course.status !== "PUBLISHED") {
    notFound();
  }

  const [reviewStats, related, session, courseDiplomas] = await Promise.all([
    getReviewStats(course.id),
    getRelatedCourses(course.id, 4),
    auth.api.getSession({ headers: await headers() }),
    getCourseDiplomas(course.id),
  ]);

  const hasBundleOnlyDiploma = courseDiplomas.some(
    (d) => d.pricingPolicy === "BUNDLE_ONLY"
  );

  let viewerCanReview = false;
  if (session?.user?.id && session.user.id !== course.instructorId) {
    const [enrollment, existingReview] = await Promise.all([
      db.enrollment.findUnique({
        where: { userId_courseId: { userId: session.user.id, courseId: course.id } },
        select: { id: true },
      }),
      db.courseReview.findUnique({
        where: { courseId_userId: { courseId: course.id, userId: session.user.id } },
        select: { id: true },
      }),
    ]);
    viewerCanReview = !!enrollment && !existingReview;
  }

  const totalLessons = course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
  const totalDurationSec = course.modules.reduce(
    (sum, m) => sum + m.lessons.reduce((ls, l) => ls + (l.videoDurationSec ?? 0), 0),
    0
  );
  const totalDurationHrs = Math.floor(totalDurationSec / 3600);
  const totalDurationMin = Math.floor((totalDurationSec % 3600) / 60);

  const langLabel = course.language === "EN" ? t('course.languageEnglish') : t('course.languageArabic');
  const levelLabel =
    course.level === "BEGINNER" ? t('catalog.filters.beginner') :
    course.level === "INTERMEDIATE" ? t('catalog.filters.intermediate') :
    t('catalog.filters.advanced');
  const lastUpdatedDate = course.publishedAt
    ? new Date(course.publishedAt).toLocaleDateString("en-US", { year: "numeric", month: "long" })
    : null;

  const priceNum = course.price != null ? Number(course.price) : 0;

  // ── Tab configuration (server-rendered panels passed as children) ──
  const tabs: { id: string; label: string; panel: ReactNode }[] = [
    {
      id: "about",
      label: t('course.detail.tabs.about'),
      panel: (
        <AboutPanel
          description={course.description}
          prerequisites={course.prerequisites}
          targetAudience={course.targetAudience}
          faqs={course.faqs}
          instructor={course.instructor}
          instructorUrl={`/instructors/${course.instructor.id}`}
          coInstructors={course.coInstructors}
        />
      ),
    },
  ];

  if (course.learningOutcomes.length > 0) {
    tabs.push({
      id: "outcomes",
      label: t('course.detail.tabs.outcomes'),
      panel: (
        <OutcomesPanel
          outcomes={course.learningOutcomes}
          estimatedHours={course.estimatedHours}
          certificateAvailable={course.certificateAvailable}
        />
      ),
    });
  }

  tabs.push({
    id: "modules",
    label: t('course.detail.tabs.modules'),
    panel: <ModulesPanel modules={course.modules} slug={course.slug} />,
  });

  tabs.push({
    id: "testimonials",
    label: t('course.detail.tabs.testimonials'),
    panel: (
      <TestimonialsPanel
        averageRating={course.averageRating}
        reviewStats={reviewStats}
        reviews={course.reviews}
        viewerCanReview={viewerCanReview}
        courseId={course.id}
      />
    ),
  });

  if (related.length > 0) {
    tabs.push({
      id: "recommendations",
      label: t('course.detail.tabs.recommendations'),
      panel: <RecommendationsPanel courses={related} />,
    });
  }

  return (
    <div className="min-h-screen bg-surface-alt">
      {/* JSON-LD Course Schema */}
      <script
        nonce={nonce}
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Course",
            name: course.title,
            description: course.description,
            provider: {
              "@type": "Organization",
              name: "LNKADEMY",
              url: BASE_URL,
            },
            instructor: {
              "@type": "Person",
              name: course.instructor.name,
              url: `${BASE_URL}/instructors/${course.instructor.id}`,
            },
            category: course.category.name,
            courseLevel: course.level,
            inLanguage: course.language === "EN" ? "en" : "ar",
            numberOfLessons: totalLessons,
            duration: totalDurationSec > 0 ? `PT${Math.floor(totalDurationSec / 60)}M` : undefined,
            aggregateRating: reviewStats.total > 0 ? {
              "@type": "AggregateRating",
              ratingValue: course.averageRating,
              reviewCount: reviewStats.total,
              bestRating: 5,
              worstRating: 1,
            } : undefined,
            offers: {
              "@type": "Offer",
              price: priceNum,
              priceCurrency: "EGP",
              availability: "https://schema.org/InStock",
              url: `${BASE_URL}/courses/${course.slug}`,
            },
            image: course.thumbnailUrl || undefined,
            url: `${BASE_URL}/courses/${course.slug}`,
          }),
        }}
      />

      {/* Hero */}
      <section className="bg-gradient-to-br from-primary-dark to-primary text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-10 lg:pt-14 lg:pb-40">
          <div className="max-w-3xl">
            <nav className="flex items-center gap-2 mb-4 text-sm text-white/70">
              <Link href="/courses" className="hover:text-white transition-colors">{t('nav.courses')}</Link>
              <ChevronRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              <Link href={`/courses?category=${course.category.slug}`} className="hover:text-white transition-colors">
                {course.category.name}
              </Link>
              <ChevronRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              <span className="text-white/50">{course.title}</span>
            </nav>

            <h1 className="text-3xl md:text-4xl font-bold mb-4">{course.title}</h1>
            <p className="text-white/80 text-lg mb-6 line-clamp-3">{course.description}</p>

            <Link
              href={`/instructors/${course.instructor.id}`}
              className="group inline-flex items-center gap-3 mb-6"
            >
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white font-bold overflow-hidden">
                {course.instructor.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={course.instructor.avatarUrl}
                    alt={course.instructor.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  course.instructor.name.charAt(0)
                )}
              </div>
              <div className="text-start">
                <div className="flex items-center gap-1.5 font-semibold group-hover:text-white/80 transition-colors">
                  {course.instructor.name}
                  {course.instructor.verified && (
                    <BadgeCheck className="w-4 h-4 text-secondary" aria-label={t('course.detail.verifiedInstructor')} />
                  )}
                </div>
                <div className="text-xs text-white/60">
                  {course.instructor.badgeTitleKey
                    ? t(`badge.tiers.${course.instructor.badgeTitleKey}`)
                    : `@${course.instructor.username}`}
                </div>
              </div>
            </Link>

            {course.instructor.organization && (
              <Link
                href={`/organizations/${course.instructor.organization.slug}`}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 text-white/90 text-sm font-medium hover:bg-white/20 transition-colors mb-4"
              >
                {course.instructor.organization.logoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={course.instructor.organization.logoUrl} alt="" className="w-5 h-5 rounded object-cover" />
                )}
                {t('course.certifiedBy')} {course.instructor.organization.name}
              </Link>
            )}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              {course.averageRating > 0 && (
                <div className="flex items-center gap-1.5">
                  <Star className="w-4 h-4 fill-secondary text-secondary" />
                  <span className="font-semibold">{course.averageRating.toFixed(1)}</span>
                  <span className="text-white/60">({t('course.reviewsCount', { count: reviewStats.total })})</span>
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                <span>{t('course.studentsCount', { count: course.enrolledCount })}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Globe className="w-4 h-4" />
                <span>{langLabel}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4" />
                <span>{levelLabel}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                <span>{t('course.detail.selfPaced')}</span>
              </div>
            </div>

            <div className="mt-4 text-sm text-white/60">
              {lastUpdatedDate
                ? t('catalog.lastUpdated', { date: lastUpdatedDate })
                : t('catalog.lastUpdatedRecently')}
            </div>
          </div>
        </div>
      </section>

      {/* Content + sticky enroll card */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-8 lg:gap-12 items-start">
          <main className="order-2 lg:order-1 min-w-0">
            <CourseDetailTabs
              tabs={tabs.map((tab) => ({ id: tab.id, label: tab.label }))}
              ariaLabel={t('course.detail.sectionsAria')}
            >
              {tabs.map((tab) => (
                <Fragment key={tab.id}>{tab.panel}</Fragment>
              ))}
            </CourseDetailTabs>
          </main>

          <aside className="order-1 lg:order-2 lg:-mt-56 lg:sticky lg:top-24 w-full">
            <div className="bg-surface rounded-2xl border border-border p-6 shadow-lg">
              {hasBundleOnlyDiploma ? (
                <CourseDiplomaBanner diplomas={courseDiplomas} />
              ) : (
                <>
                  <div className="mb-5">
                    {priceNum === 0 ? (
                      <div className="text-3xl font-bold text-success">{t('course.free')}</div>
                    ) : (
                      <div className="text-3xl font-bold text-text">{formatPrice(priceNum)}</div>
                    )}
                  </div>

                  <EnrollButtonClient courseId={course.id} courseSlug={course.slug} price={priceNum} />

                  <AiAddOnSection courseId={course.id} courseTitle={course.title} />

                  {courseDiplomas.length > 0 && (
                    <div className="mt-4">
                      <CourseDiplomaBanner diplomas={courseDiplomas} />
                    </div>
                  )}
                </>
              )}

              <p className="text-xs text-text-muted text-center mt-4">
                {t('course.moneyBackGuarantee')}
              </p>

              <div className="mt-6 pt-6 border-t border-border space-y-3">
                <div className="flex items-center gap-2 text-sm text-text-muted">
                  <Clock className="w-4 h-4 text-primary shrink-0" />
                  <span>
                    {totalDurationHrs > 0 ? `${totalDurationHrs}h ` : ""}
                    {totalDurationMin}m {t('course.videoContent')}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm text-text-muted">
                  <PlayCircle className="w-4 h-4 text-primary shrink-0" />
                  <span>{t('course.lessonCount', { count: totalLessons })}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-text-muted">
                  <BarChart3 className="w-4 h-4 text-primary shrink-0" />
                  <span>{t('course.includesLevel')}: {levelLabel}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-text-muted">
                  <Globe className="w-4 h-4 text-primary shrink-0" />
                  <span>{t('course.includesLanguage')}: {langLabel}</span>
                </div>
                {course.estimatedHours && (
                  <div className="flex items-center gap-2 text-sm text-text-muted">
                    <Clock className="w-4 h-4 text-primary shrink-0" />
                    <span>{t('course.estimatedHours', { count: course.estimatedHours })}</span>
                  </div>
                )}
                {course.certificateAvailable && (
                  <div className="flex items-center gap-2 text-sm text-text-muted">
                    <GraduationCap className="w-4 h-4 text-primary shrink-0" />
                    <span>{t('course.certificate')}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-sm text-text-muted">
                  <InfinityIcon className="w-4 h-4 text-primary shrink-0" />
                  <span>{t('course.detail.selfPaced')}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-text-muted">
                  <Smartphone className="w-4 h-4 text-primary shrink-0" />
                  <span>{t('course.detail.deviceAccess')}</span>
                </div>
              </div>

              {course.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-4 mt-4 border-t border-border">
                  {course.tags.map((tag) => (
                    <span key={tag} className="px-2 py-0.5 text-[11px] bg-surface-muted text-text-muted rounded">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

// ── Tab panels (server components) ──────────────────────────────────────

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      <h2 className="text-2xl font-bold text-text">{title}</h2>
      {subtitle && <p className="text-sm text-text-muted mt-1">{subtitle}</p>}
    </div>
  );
}

async function AboutPanel({
  description,
  prerequisites,
  targetAudience,
  faqs,
  instructor,
  instructorUrl,
  coInstructors,
}: {
  description: string;
  prerequisites: string;
  targetAudience: string;
  faqs: { question: string; answer: string }[];
  instructor: {
    id: string;
    name: string;
    username: string;
    avatarUrl: string | null;
    verified: boolean;
    badgeTitleKey: string | null;
    bio: string | null;
    experience: string | null;
  };
  instructorUrl: string;
  coInstructors?: Array<{
    id: string;
    name: string;
    username: string;
    avatarUrl: string | null;
    verified: boolean;
    bio: string | null;
    experience: string | null;
    role: string;
    badgeTitleKey: string | null;
  }>;
}) {
  const t = await getTranslations();

  return (
    <div className="space-y-8">
      <section className="bg-surface rounded-xl border border-border p-6">
        <SectionHeader title={t('course.detail.aboutTitle')} />
        <p className="text-sm text-text leading-relaxed whitespace-pre-line">{description}</p>
      </section>

      {(prerequisites || targetAudience) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {prerequisites && (
            <section className="bg-surface rounded-xl border border-border p-6">
              <h3 className="text-lg font-bold text-text mb-3 flex items-center gap-2">
                <Lock className="w-5 h-5 text-primary" />
                {t('course.requirements')}
              </h3>
              <p className="text-sm text-text-muted leading-relaxed whitespace-pre-line">{prerequisites}</p>
            </section>
          )}
          {targetAudience && (
            <section className="bg-surface rounded-xl border border-border p-6">
              <h3 className="text-lg font-bold text-text mb-3 flex items-center gap-2">
                <Target className="w-5 h-5 text-primary" />
                {t('course.audience')}
              </h3>
              <p className="text-sm text-text-muted leading-relaxed whitespace-pre-line">{targetAudience}</p>
            </section>
          )}
        </div>
      )}

      <section className="bg-surface rounded-xl border border-border p-6">
        <SectionHeader title={t('course.instructor')} />
        <Link href={instructorUrl} className="group flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-primary flex items-center justify-center text-white text-xl font-bold overflow-hidden">
            {instructor.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={instructor.avatarUrl} alt={instructor.name} className="w-full h-full object-cover" />
            ) : (
              instructor.name.charAt(0)
            )}
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-semibold text-text group-hover:text-primary transition-colors">
              {instructor.name}
              {instructor.verified && (
                <BadgeCheck className="w-4 h-4 text-secondary" aria-label={t('course.detail.verifiedInstructor')} />
              )}
            </div>
            <div className="text-sm text-text-muted">@{instructor.username}</div>
            {instructor.badgeTitleKey && (
              <span className="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-primary bg-primary/10 rounded px-2 py-0.5">
                <Award className="w-3 h-3" />
                {t(`badge.tiers.${instructor.badgeTitleKey}`)}
              </span>
            )}
          </div>
        </Link>
        {instructor.bio && (
          <p className="mt-4 text-sm text-text-muted leading-relaxed whitespace-pre-line">{instructor.bio}</p>
        )}
        {instructor.experience && (
          <p className="mt-2 text-sm text-text-muted leading-relaxed whitespace-pre-line">{instructor.experience}</p>
        )}
      </section>

      {coInstructors && coInstructors.length > 0 && (
        <section className="bg-surface rounded-xl border border-border p-6">
          <SectionHeader title={t('course.coInstructors')} />
          <div className="space-y-4">
            {coInstructors.map((ci) => (
              <Link key={ci.id} href={`/instructors/${ci.id}`} className="group flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center text-white text-lg font-bold overflow-hidden">
                  {ci.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={ci.avatarUrl} alt={ci.name} className="w-full h-full object-cover" />
                  ) : (
                    ci.name.charAt(0)
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-1.5 font-semibold text-text group-hover:text-primary transition-colors">
                    {ci.name}
                    {ci.verified && (
                      <BadgeCheck className="w-4 h-4 text-secondary" aria-label={t('course.detail.verifiedInstructor')} />
                    )}
                    <span className="text-xs text-text-muted font-normal capitalize">({ci.role})</span>
                  </div>
                  <div className="text-sm text-text-muted">@{ci.username}</div>
                  {ci.badgeTitleKey && (
                    <span className="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-primary bg-primary/10 rounded px-2 py-0.5">
                      <Award className="w-3 h-3" />
                      {t(`badge.tiers.${ci.badgeTitleKey}`)}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
          {coInstructors.some((ci) => ci.bio) && (
            <div className="mt-4 space-y-3">
              {coInstructors.filter((ci) => ci.bio).map((ci) => (
                <div key={ci.id}>
                  <p className="text-xs font-medium text-text-muted">{ci.name}:</p>
                  <p className="text-sm text-text-muted leading-relaxed whitespace-pre-line">{ci.bio}</p>
                  {ci.experience && (
                    <p className="text-sm text-text-muted leading-relaxed whitespace-pre-line mt-1">{ci.experience}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {faqs.length > 0 && (
        <section className="bg-surface rounded-xl border border-border p-6">
          <SectionHeader title={t('course.faqs')} />
          <div className="space-y-3">
            {faqs.map((faq, i) => (
              <details key={i} className="group border border-border rounded-lg">
                <summary className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-surface-muted transition-colors">
                  <div className="flex items-center gap-3">
                    <HelpCircle className="w-4 h-4 text-text-muted flex-shrink-0" />
                    <span className="font-medium text-text text-sm">{faq.question}</span>
                  </div>
                  <ChevronDown className="w-4 h-4 text-text-muted group-open:rotate-180 transition-transform" />
                </summary>
                <div className="px-4 py-3 border-t border-border text-sm text-text-muted whitespace-pre-line">
                  {faq.answer}
                </div>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

async function OutcomesPanel({
  outcomes,
  estimatedHours,
  certificateAvailable,
}: {
  outcomes: string[];
  estimatedHours: number | null;
  certificateAvailable: boolean;
}) {
  const t = await getTranslations();

  return (
    <div className="space-y-8">
      <section className="bg-surface rounded-xl border border-border p-6">
        <SectionHeader title={t('course.detail.outcomesTitle')} subtitle={t('course.detail.outcomesSubtitle')} />
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {outcomes.map((outcome, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <CheckCircle className="w-5 h-5 text-success flex-shrink-0 mt-0.5" />
              <span className="text-sm text-text">{outcome}</span>
            </li>
          ))}
        </ul>
      </section>

      {(estimatedHours || certificateAvailable) && (
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {estimatedHours && (
            <div className="bg-surface rounded-xl border border-border p-6 flex items-center gap-4">
              <Clock className="w-8 h-8 text-primary" />
              <div>
                <div className="text-2xl font-bold text-text">
                  {t('course.estimatedHours', { count: estimatedHours })}
                </div>
                <div className="text-xs text-text-muted">{t('course.includesEstimatedHours')}</div>
              </div>
            </div>
          )}
          {certificateAvailable && (
            <div className="bg-surface rounded-xl border border-border p-6 flex items-center gap-4">
              <GraduationCap className="w-8 h-8 text-primary" />
              <div>
                <div className="text-2xl font-bold text-text">{t('course.certificate')}</div>
                <div className="text-xs text-text-muted">{t('course.includesCertificate')}</div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

async function ModulesPanel({ modules, slug }: { modules: Array<{
  id: string;
  title: string;
  lessons: Array<{ id: string; title: string; type: string; isPreview: boolean; videoDurationSec: number | null }>;
}>; slug: string }) {
  const t = await getTranslations();

  return (
    <section className="bg-surface rounded-xl border border-border p-6">
      <SectionHeader title={t('course.detail.modulesTitle')} subtitle={t('course.detail.modulesSubtitle')} />
      <div className="space-y-3">
        {modules.length === 0 ? (
          <EmptyState
            title={t('emptyStates.noModules')}
            description={t('emptyStates.noModulesHint')}
          />
        ) : null}
        {modules.map((mod, i) => (
          <ModuleLessons
            key={mod.id}
            lessons={mod.lessons}
            slug={slug}
            moduleNumber={i + 1}
            moduleTitle={mod.title}
            lessonCountLabel={t('course.lessonCount', { count: mod.lessons.length })}
            previewLabel={t('catalog.preview')}
          />
        ))}
      </div>
    </section>
  );
}

async function TestimonialsPanel({
  averageRating,
  reviewStats,
  reviews,
  viewerCanReview,
  courseId,
}: {
  averageRating: number;
  reviewStats: { total: number; distribution: Array<{ rating: number; count: number }> };
  reviews: Array<{ id: string; rating: number; comment: string | null; createdAt: Date; user: { id: string; name: string | null; avatarUrl: string | null } }>;
  viewerCanReview: boolean;
  courseId: string;
}) {
  const t = await getTranslations();

  return (
    <div className="space-y-8">
      <section className="bg-surface rounded-xl border border-border p-6">
        <SectionHeader title={t('course.detail.testimonialsTitle')} subtitle={t('course.detail.testimonialsSubtitle')} />

        {reviewStats.total > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-8">
            <div className="text-center">
              <div className="text-5xl font-bold text-text mb-2">{averageRating.toFixed(1)}</div>
              <StarRating rating={averageRating} size="lg" />
              <p className="text-sm text-text-muted mt-2">{t('course.rating', { count: reviewStats.total })}</p>
            </div>

            <div className="space-y-2">
              {reviewStats.distribution.map((d) => (
                <div key={d.rating} className="flex items-center gap-3">
                  <span className="text-xs text-text-muted w-8">{d.rating} ★</span>
                  <ReviewBar count={d.count} total={reviewStats.total} />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center py-8">
            <Quote className="w-8 h-8 text-border mb-3" aria-hidden="true" />
            <p className="text-text-muted">{t('course.detail.noTestimonials')}</p>
          </div>
        )}

        {reviews.length > 0 && (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((review) => (
              <figure key={review.id} className="border border-border rounded-lg p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-8 h-8 rounded-full bg-surface-muted flex items-center justify-center text-sm font-medium text-text">
                    {review.user.name?.charAt(0) ?? "U"}
                  </div>
                  <figcaption>
                    <div className="text-sm font-medium text-text">{review.user.name}</div>
                    <StarRating rating={review.rating} />
                  </figcaption>
                </div>
                {review.comment && (
                  <blockquote className="text-sm text-text-muted leading-relaxed">{review.comment}</blockquote>
                )}
              </figure>
            ))}
          </div>
        )}

        {viewerCanReview && (
          <div className="mt-8 border-t border-border pt-6">
            <h3 className="font-semibold text-text text-sm mb-1">{t('course.detail.reviewCta')}</h3>
            <p className="text-xs text-text-muted mb-4">{t('course.detail.reviewCtaHint')}</p>
            <CourseReviewForm courseId={courseId} />
          </div>
        )}
      </section>
    </div>
  );
}

async function RecommendationsPanel({ courses }: { courses: Array<{
  id: string; title: string; slug: string; thumbnailUrl: string | null; price: number; level: string; language: string;
  enrolledCount: number; averageRating: number; description: string;
  category: { id: string; name: string; slug: string };
  instructor: { id: string; name: string; username: string; verified: boolean; badgePoints: number; badgeTitleKey: string | null };
}> }) {
  const t = await getTranslations();

  return (
    <section>
      <SectionHeader title={t('course.detail.recommendationsTitle')} subtitle={t('course.detail.recommendationsSubtitle')} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-4">
        {courses.map((c) => (
          <CourseCard key={c.id} course={c} />
        ))}
      </div>
    </section>
  );
}
