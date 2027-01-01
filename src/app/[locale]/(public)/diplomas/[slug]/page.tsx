import { notFound } from "next/navigation";
import Link from "next/link";
import { headers } from "next/headers";
import {
  Star,
  Users,
  Layers,
  GraduationCap,
  ChevronRight,
  Lock,
  PlayCircle,
  BadgeCheck,
  Award,
  Quote,
  Clock,
} from "lucide-react";
import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Fragment } from "react";
import {
  getDiplomaBySlug,
  getDiplomaReviewRollup,
  getDiplomaPurchaseContext,
} from "@/actions/diploma";
import { formatPrice } from "@/lib/format";
import { DiplomaBuyCardClient } from "@/components/diplomas/diploma-buy-card-client";
import { CourseDetailTabs } from "@/components/courses/course-detail-tabs";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

interface DiplomaDetailPageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata(props: DiplomaDetailPageProps): Promise<Metadata> {
  const { locale, slug } = await props.params;
  const diploma = await getDiplomaBySlug(slug);

  if (!diploma) {
    return buildPageMetadata({ locale, path: `/diplomas/${slug}`, title: "Diploma not found", noindex: true });
  }

  const courseCount = diploma.courses?.length ?? 0;
  const description =
    diploma.description?.slice(0, 200) ??
    `${diploma.title} — a LNKADEMY diploma program${courseCount ? ` of ${courseCount} courses` : ""}.`;

  return buildPageMetadata({
    locale,
    path: `/diplomas/${diploma.slug}`,
    title: diploma.title,
    description,
    image: diploma.courses?.[0]?.course?.thumbnailUrl ?? null,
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

export default async function DiplomaDetailPage(props: DiplomaDetailPageProps) {
  const { slug } = await props.params;
  const t = await getTranslations();
  const diploma = await getDiplomaBySlug(slug);

  if (!diploma) {
    notFound();
  }

  const rollup = await getDiplomaReviewRollup(diploma.id);

  const purchaseContext = await getDiplomaPurchaseContext(diploma.id);
  const priceNum = diploma.price != null ? Number(diploma.price) : 0;
  const componentSum = diploma.courses.reduce(
    (sum, dc) => sum + Number(dc.course.price ?? 0),
    0
  );
  const totalEnrolled = diploma.courses.reduce(
    (sum, dc) => sum + (dc.course.enrolledCount ?? 0),
    0
  );

  const tabs: { id: string; label: string; panel: ReactNode }[] = [
    {
      id: "about",
      label: t("course.detail.tabs.about"),
      panel: (
        <AboutPanel
          description={diploma.description}
          instructor={diploma.instructor}
          certificateAvailable={diploma.certificateAvailable}
          pricingPolicy={diploma.pricingPolicy}
        />
      ),
    },
    {
      id: "courses",
      label: t("diploma.detail.tabs.courses"),
      panel: <CoursesPanel courses={diploma.courses} />,
    },
    {
      id: "testimonials",
      label: t("course.detail.tabs.testimonials"),
      panel: (
        <ReviewsPanel
          weightedAverage={rollup.weightedAverage}
          total={rollup.total}
          distribution={rollup.distribution}
          reviews={rollup.reviews}
        />
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-surface-alt">
      {/* Hero */}
      <section className="bg-gradient-to-br from-amber-800 via-primary-dark to-primary text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-10 lg:pt-14 lg:pb-40">
          <div className="max-w-3xl">
            <nav className="flex items-center gap-2 mb-4 text-sm text-white/70">
              <Link href="/diplomas" className="hover:text-white transition-colors">{t("nav.diplomas")}</Link>
              <ChevronRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              <span className="text-white/50">{diploma.title}</span>
            </nav>

            <div className="flex items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-100 bg-white/15 px-2 py-0.5 rounded">
                <Award className="w-3 h-3" />
                {t("diploma.badge")}
              </span>
              {diploma.pricingPolicy === "BUNDLE_ONLY" && (
                <span className="inline-flex items-center text-[11px] font-semibold text-white/90 bg-white/15 px-2 py-0.5 rounded">
                  {t("diploma.bundleOnlyBadge")}
                </span>
              )}
            </div>

            <h1 className="text-3xl md:text-4xl font-bold mb-4">{diploma.title}</h1>
            <p className="text-white/80 text-lg mb-6 line-clamp-3">{diploma.description}</p>

            <Link
              href={`/instructors/${diploma.instructor.id}`}
              className="group inline-flex items-center gap-3 mb-6"
            >
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white font-bold overflow-hidden">
                {diploma.instructor.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={diploma.instructor.avatarUrl}
                    alt={diploma.instructor.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  diploma.instructor.name.charAt(0)
                )}
              </div>
              <div className="text-start">
                <div className="flex items-center gap-1.5 font-semibold group-hover:text-white/80 transition-colors">
                  {diploma.instructor.name}
                  {diploma.instructor.verified && (
                    <BadgeCheck className="w-4 h-4 text-secondary" aria-label={t("course.detail.verifiedInstructor")} />
                  )}
                </div>
                <div className="text-xs text-white/60">
                  {diploma.instructor.badgeTitleKey
                    ? t(`badge.tiers.${diploma.instructor.badgeTitleKey}`)
                    : `@${diploma.instructor.username}`}
                </div>
              </div>
            </Link>

            {diploma.instructor.organization && (
              <Link
                href={`/organizations/${diploma.instructor.organization.slug}`}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 text-white/90 text-sm font-medium hover:bg-white/20 transition-colors mb-4"
              >
                {diploma.instructor.organization.logoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={diploma.instructor.organization.logoUrl} alt="" className="w-5 h-5 rounded object-cover" />
                )}
                {t("course.certifiedBy")} {diploma.instructor.organization.name}
              </Link>
            )}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              {rollup.total > 0 && (
                <div className="flex items-center gap-1.5">
                  <Star className="w-4 h-4 fill-secondary text-secondary" />
                  <span className="font-semibold">{rollup.weightedAverage.toFixed(1)}</span>
                  <span className="text-white/60">({t("course.reviewsCount", { count: rollup.total })})</span>
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                <span>{t("diploma.studentsCount", { count: totalEnrolled })}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Layers className="w-4 h-4" />
                <span>{t("diploma.coursesCount", { count: diploma.courses.length })}</span>
              </div>
              {diploma.certificateAvailable && (
                <div className="flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4" />
                  <span>{t("course.certificate")}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Content + sticky buy card */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-8 lg:gap-12 items-start">
          <main className="order-2 lg:order-1 min-w-0">
            <CourseDetailTabs
              tabs={tabs.map((tab) => ({ id: tab.id, label: tab.label }))}
              ariaLabel={t("diploma.detail.sectionsAria")}
            >
              {tabs.map((tab) => (
                <Fragment key={tab.id}>{tab.panel}</Fragment>
              ))}
            </CourseDetailTabs>
          </main>

          <aside className="order-1 lg:order-2 lg:-mt-56 lg:sticky lg:top-24 w-full">
            <div className="bg-surface rounded-2xl border border-border p-6 shadow-lg">
              <div className="mb-5">
                {priceNum === 0 ? (
                  <div className="text-3xl font-bold text-success">{t("diploma.free")}</div>
                ) : (
                  <>
                    <div className="text-3xl font-bold text-text">{formatPrice(priceNum)}</div>
                    <div className="text-xs text-text-muted mt-1">
                      {t("diploma.coursesSeparately", { total: formatPrice(componentSum) })}
                    </div>
                  </>
                )}
              </div>

              <DiplomaBuyCardClient
                diplomaId={diploma.id}
                diplomaSlug={diploma.slug}
                price={priceNum}
                ownedCredit={purchaseContext.ownedCredit}
                componentCount={diploma.courses.length}
                ownedComponentCount={purchaseContext.ownedComponentCount}
                alreadyEnrolled={purchaseContext.alreadyEnrolled}
                firstCourseSlug={diploma.courses.length > 0 ? diploma.courses[0].course.slug : null}
              />

              <p className="text-xs text-text-muted text-center mt-4">
                {t("course.moneyBackGuarantee")}
              </p>

              <div className="mt-6 pt-6 border-t border-border space-y-3">
                <div className="flex items-center gap-2 text-sm text-text-muted">
                  <Layers className="w-4 h-4 text-primary shrink-0" />
                  <span>{t("diploma.coursesCount", { count: diploma.courses.length })}</span>
                </div>
                {diploma.pricingPolicy === "BUNDLE_OR_SEPARATE" && (
                  <div className="flex items-center gap-2 text-sm text-text-muted">
                    <PlayCircle className="w-4 h-4 text-primary shrink-0" />
                    <span>{t("diploma.individualAvailable")}</span>
                  </div>
                )}
                {diploma.pricingPolicy === "BUNDLE_ONLY" && (
                  <div className="flex items-center gap-2 text-sm text-text-muted">
                    <Lock className="w-4 h-4 text-primary shrink-0" />
                    <span>{t("diploma.bundleOnlyNote")}</span>
                  </div>
                )}
                {diploma.certificateAvailable && (
                  <div className="flex items-center gap-2 text-sm text-text-muted">
                    <GraduationCap className="w-4 h-4 text-primary shrink-0" />
                    <span>{t("diploma.certificateNote")}</span>
                  </div>
                )}
              </div>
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
  instructor,
  certificateAvailable,
  pricingPolicy,
}: {
  description: string;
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
  certificateAvailable: boolean;
  pricingPolicy: string;
}) {
  const t = await getTranslations();

  return (
    <div className="space-y-8">
      <section className="bg-surface rounded-xl border border-border p-6">
        <SectionHeader title={t("diploma.detail.aboutTitle")} />
        <p className="text-sm text-text leading-relaxed whitespace-pre-line">{description}</p>
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-center gap-3 text-sm text-text-muted bg-surface-muted rounded-lg p-4">
            <Layers className="w-5 h-5 text-primary shrink-0" />
            <span>
              {pricingPolicy === "BUNDLE_ONLY"
                ? t("diploma.bundleOnlyNote")
                : t("diploma.bundleOrSeparateNote")}
            </span>
          </div>
          {certificateAvailable && (
            <div className="flex items-center gap-3 text-sm text-text-muted bg-surface-muted rounded-lg p-4">
              <GraduationCap className="w-5 h-5 text-primary shrink-0" />
              <span>{t("diploma.certificateNote")}</span>
            </div>
          )}
        </div>
      </section>

      <section className="bg-surface rounded-xl border border-border p-6">
        <SectionHeader title={t("course.instructor")} />
        <Link href={`/instructors/${instructor.id}`} className="group flex items-center gap-4">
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
                <BadgeCheck className="w-4 h-4 text-secondary" aria-label={t("course.detail.verifiedInstructor")} />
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
    </div>
  );
}

async function CoursesPanel({
  courses,
}: {
  courses: Array<{
    course: {
      id: string;
      title: string;
      slug: string;
      description: string;
      thumbnailUrl: string | null;
      price: number | null;
      level: string;
      enrolledCount: number;
      averageRating: number;
    };
  }>;
}) {
  const t = await getTranslations();

  return (
    <section className="bg-surface rounded-xl border border-border p-6">
      <SectionHeader title={t("diploma.detail.coursesTitle")} subtitle={t("diploma.detail.coursesSubtitle")} />
      <div className="space-y-3">
        {courses.map((dc, i) => {
          const price = dc.course.price != null ? Number(dc.course.price) : 0;
          return (
            <Link
              key={dc.course.id}
              href={`/courses/${dc.course.slug}`}
              className="flex items-center gap-4 border border-border rounded-lg p-4 hover:border-primary/40 hover:shadow-sm transition-all group"
            >
              <div className="w-14 h-14 rounded-lg bg-gradient-to-br from-primary to-primary-dark flex items-center justify-center text-white font-bold shrink-0 overflow-hidden">
                {dc.course.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={dc.course.thumbnailUrl} alt={dc.course.title} className="w-full h-full object-cover" />
                ) : (
                  i + 1
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-text group-hover:text-primary transition-colors truncate">
                  {i + 1}. {dc.course.title}
                </h3>
                <div className="flex items-center gap-3 text-xs text-text-muted mt-1">
                  {dc.course.averageRating > 0 && (
                    <span className="flex items-center gap-1">
                      <Star className="w-3 h-3 fill-secondary text-secondary" />
                      {dc.course.averageRating.toFixed(1)}
                    </span>
                  )}
                  <span>{t("diploma.studentsCount", { count: dc.course.enrolledCount ?? 0 })}</span>
                  <span>{price === 0 ? t("diploma.free") : formatPrice(price)}</span>
                </div>
              </div>
              <span className="text-xs text-text-muted shrink-0">{t("diploma.detail.viewCourse")}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

async function ReviewsPanel({
  weightedAverage,
  total,
  distribution,
  reviews,
}: {
  weightedAverage: number;
  total: number;
  distribution: Array<{ rating: number; count: number }>;
  reviews: Array<{
    id: string;
    rating: number;
    comment: string | null;
    createdAt: Date;
    course: { id: string; title: string; slug: string };
    user: { id: string; name: string | null; avatarUrl: string | null };
  }>;
}) {
  const t = await getTranslations();

  return (
    <div className="space-y-8">
      <section className="bg-surface rounded-xl border border-border p-6">
        <SectionHeader title={t("course.detail.testimonialsTitle")} subtitle={t("diploma.detail.reviewsSubtitle")} />

        {total > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-8">
            <div className="text-center">
              <div className="text-5xl font-bold text-text mb-2">{weightedAverage.toFixed(1)}</div>
              <StarRating rating={weightedAverage} size="lg" />
              <p className="text-sm text-text-muted mt-2">{t("course.rating", { count: total })}</p>
            </div>

            <div className="space-y-2">
              {distribution.map((d) => (
                <div key={d.rating} className="flex items-center gap-3">
                  <span className="text-xs text-text-muted w-8">{d.rating} ★</span>
                  <ReviewBar count={d.count} total={total} />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center py-8">
            <Quote className="w-8 h-8 text-border mb-3" aria-hidden="true" />
            <p className="text-text-muted">{t("course.detail.noTestimonials")}</p>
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
                <blockquote className="text-sm text-text-muted leading-relaxed">
                  <Link href={`/courses/${review.course.slug}`} className="text-primary hover:underline text-xs">
                    {review.course.title}
                  </Link>
                </blockquote>
                {review.comment && (
                  <blockquote className="text-sm text-text-muted leading-relaxed">{review.comment}</blockquote>
                )}
              </figure>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
