"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  GraduationCap,
  BookOpen,
  Users,
  DollarSign,
  ClipboardList,
  Loader2,
  ArrowRight,
  FileText,
  Star,
  TrendingUp,
  Clock,
  AlertCircle,
  BarChart3,
  Palette,
  Tag,
  Compass,
  Settings,
  Award,
  CheckCircle2,
  Megaphone,
  Bot,
  Route,
} from "lucide-react";
import { getInstructorDashboardSummary, getInstructorAnalytics, getInstructorEarnings, getMyBadgeStanding, type MyBadgeStanding } from "@/actions/instructor";
import { formatPrice } from "@/lib/format";
import { TiltCard } from "@/components/dashboard/tilt-card";
import { EarningsChart } from "@/components/dashboard/earnings-chart";
import { HubEntryCard } from "@/components/hub/hub-entry-card";
import { InstructorJourneyTimeline } from "@/components/hub/instructor-journey";
import { useTranslations } from "next-intl";

interface CourseAnalytics {
  id: string;
  title: string;
  slug: string;
  status: string;
  enrolledCount: number;
  averageRating: number;
  liveEnrollmentCount: number;
  reviewCount: number;
  price: number | null;
}

interface DashboardSummary {
  totalCourses: number;
  publishedCourses: number;
  totalEnrollments: number;
  pendingSubmissions: number;
  recentEnrollments: {
    id: string;
    enrolledAt: Date;
    user: { id: string; name: string };
    course: { id: string; title: string; slug: string };
  }[];
  walletBalance: number;
}

interface EarningsData {
  balance: number;
  netEarnings: number;
  grossEarnings: number;
  commissionTotal: number;
  totalEarnings: number;
  totalPaidOut: number;
  availableForPayout: number;
  ledgerEntries: { id: string; amount: number; type: string; description: string | null; createdAt: Date }[];
  payoutRequests: { id: string; amount: number; status: string; paymentMethod: string; createdAt: Date }[];
}

interface AnalyticsData {
  courses: CourseAnalytics[];
  totalEarnings: number;
  totalStudents: number;
  totalCourses: number;
}

export default function InstructorDashboardPage() {
  const t = useTranslations("dashboard.instructor");
  const tb = useTranslations("badge");
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [earnings, setEarnings] = useState<EarningsData | null>(null);
  const [badgeStanding, setBadgeStanding] = useState<MyBadgeStanding | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      getInstructorDashboardSummary().catch(() => null),
      getInstructorAnalytics()
        .then((raw) => {
          const d = raw as Record<string, unknown>;
          d.totalEarnings = Number(d.totalEarnings);
          if (d.courses) {
            (d.courses as Record<string, unknown>[]).forEach((c) => {
              c.price = c.price != null ? Number(c.price) : null;
            });
          }
          return d as unknown as AnalyticsData;
        })
        .catch(() => null),
      getInstructorEarnings().catch(() => null),
      getMyBadgeStanding().catch(() => null),
    ])
      .then(([s, a, e, b]) => {
        setSummary(s);
        setAnalytics(a);
        setEarnings(e);
        setBadgeStanding(b);
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center">
          <GraduationCap className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{error}</p>
          <p className="text-sm text-text-muted mt-2">{t("instructorRoleRequired")}</p>
          <Link href="/apply/instructor" className="mt-4 inline-block px-4 py-2 bg-primary text-white rounded-lg text-sm">
            {t("applyAsInstructor")}
          </Link>
        </div>
      </div>
    );
  }

  const drafts = analytics?.courses.filter((c) => c.status !== "PUBLISHED") ?? [];
  const published = analytics?.courses.filter((c) => c.status === "PUBLISHED") ?? [];
  const allCourses = analytics?.courses ?? [];
  const pendingPayouts = earnings?.payoutRequests.filter((pr) => pr.status === "PENDING_APPROVAL").length ?? 0;

  const statusStyle = (status: string) => {
    switch (status) {
      case "PUBLISHED":
        return "bg-green-50 text-green-700";
      case "PENDING_REVIEW":
        return "bg-blue-50 text-blue-700";
      case "DRAFT":
        return "bg-yellow-50 text-yellow-700";
      case "ARCHIVED":
        return "bg-surface-muted text-text-muted";
      default:
        return "bg-surface-muted text-text-muted";
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">
      {/* ─── Hero ────────────────────────────────────────── */}
      <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-accent/10 rounded-2xl p-6 border border-primary/20">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary/15 flex items-center justify-center">
            <GraduationCap className="w-7 h-7 text-primary" />
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
            <p className="text-sm text-text-muted mt-0.5">
              {t("dashboardSubtitle", { courses: summary?.totalCourses ?? 0, students: summary?.totalEnrollments ?? 0, earnings: formatPrice(earnings?.totalEarnings ?? 0) })}
            </p>
          </div>
          <Link
            href="/dashboard/instructor/courses"
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            {t("manageCourses")}
          </Link>
          <Link
            href="/dashboard/instructor/promo-codes"
            className="flex items-center gap-2 px-4 py-2 bg-primary/15 text-primary rounded-xl text-sm font-medium hover:bg-primary/25 transition-colors"
          >
            <Tag className="w-4 h-4" />
            {t("promoCodeNav")}
          </Link>
          <Link
            href="/dashboard/instructor/profile-customize"
            className="flex items-center gap-2 px-4 py-2 bg-primary/15 text-primary rounded-xl text-sm font-medium hover:bg-primary/25 transition-colors"
          >
            <Palette className="w-4 h-4" />
            {t("customizeProfile")}
          </Link>
        </div>
      </div>

      {/* ─── Instructor Success Hub — flagship entry card ── */}
      <HubEntryCard />

      {/* ─── Stat Cards (Tilt) ───────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <TiltCard className="bg-surface border border-border rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-primary" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("coursesLabel")}</span>
          </div>
          <p className="text-3xl font-bold text-text">{summary?.totalCourses ?? 0}</p>
          <p className="text-xs text-text-muted mt-1">{t("published", { count: summary?.publishedCourses ?? 0 })}</p>
        </TiltCard>

        <TiltCard className="bg-surface border border-border rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
              <Users className="w-5 h-5 text-accent" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("studentsLabel")}</span>
          </div>
          <p className="text-3xl font-bold text-text">{analytics?.totalStudents ?? summary?.totalEnrollments ?? 0}</p>
          <p className="text-xs text-text-muted mt-1">{t("acrossAllCourses")}</p>
        </TiltCard>

        <TiltCard className="bg-surface border border-border rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-success" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("earningsLabel")}</span>
          </div>
          <p className="text-3xl font-bold text-text">{formatPrice(earnings?.netEarnings ?? 0)}</p>
          <p className="text-xs text-text-muted mt-1">
            Gross: {formatPrice(earnings?.grossEarnings ?? 0)} − Commission: {formatPrice(earnings?.commissionTotal ?? 0)}
          </p>
          <p className="text-xs text-text-muted mt-0.5">{t("available", { amount: formatPrice(earnings?.availableForPayout ?? 0) })}</p>
        </TiltCard>

        <TiltCard className="bg-surface border border-border rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-warning/10 flex items-center justify-center">
              <FileText className="w-5 h-5 text-warning" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("pendingLabel")}</span>
          </div>
          <p className="text-3xl font-bold text-text">{summary?.pendingSubmissions ?? 0}</p>
          <p className="text-xs text-text-muted mt-1">{t("submissionsToReview")}</p>
        </TiltCard>
      </div>

      {/* ─── Manage Courses (per-course control center) ── */}
      <div className="bg-surface border border-border rounded-2xl p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-text flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            {t("manageCourses")}
          </h2>
          <Link href="/dashboard/instructor/courses" className="text-sm text-primary hover:underline flex items-center gap-1">
            {t("viewAllCourses")} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        {allCourses.length === 0 ? (
          <div className="text-center py-8">
            <BookOpen className="w-12 h-12 text-text-muted mx-auto mb-3" />
            <p className="text-sm text-text-muted">{t("noCoursesCreate")}</p>
            <Link
              href="/dashboard/instructor/courses/new"
              className="mt-4 inline-block px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              {t("createNewCourse")}
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {allCourses.map((course) => (
              <div key={course.id} className="flex items-center gap-3 p-3 rounded-xl bg-surface-alt">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-text truncate">{course.title}</p>
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${statusStyle(course.status)}`}>
                      {course.status.replace("_", " ")}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-xs text-text-muted">
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {t("studentsCount", { count: course.liveEnrollmentCount })}
                    </span>
                    <span className="flex items-center gap-1">
                      <Star className="w-3 h-3 text-warning fill-warning" />
                      {course.averageRating > 0 ? course.averageRating.toFixed(1) : "—"}
                    </span>
                    <span className="flex items-center gap-1">
                      <DollarSign className="w-3 h-3" />
                      {course.price != null
                        ? `${(Number(course.price) * course.liveEnrollmentCount).toLocaleString()} EGP`
                        : t("free")}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/dashboard/instructor/courses/${course.id}`}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-medium text-text hover:bg-surface-muted hover:border-primary/30 transition-colors"
                  >
                    <Settings className="w-3 h-3" />
                    {t("manage")}
                  </Link>
                  <Link
                    href={`/dashboard/instructor/advertising/new?course=${course.id}`}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-primary/40 bg-primary/5 rounded-lg text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
                  >
                    <Megaphone className="w-3 h-3" />
                    {t("advertiseCourse")}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ─── Instructor Badges ─────────────────────────── */}
      <div className="bg-surface border border-border rounded-2xl p-6">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
          <h2 className="text-lg font-bold text-text flex items-center gap-2">
            <Award className="w-5 h-5 text-primary" />
            {t("badgesTitle")}
          </h2>
          {badgeStanding && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 text-xs font-semibold rounded-full bg-primary/10 text-primary">
                {t("badgesPointsOf", { count: badgeStanding.points, max: badgeStanding.maxAchievablePoints })}
              </span>
              {badgeStanding.titleKey && (
                <span className="px-3 py-1 text-xs font-semibold rounded-full bg-accent/10 text-accent">
                  {tb(`tiers.${badgeStanding.titleKey}`)}
                </span>
              )}
            </div>
          )}
        </div>

        {badgeStanding && (
          <>
            <div className="mb-6">
              <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{
                    width: `${Math.min(100, (badgeStanding.points / Math.max(1, badgeStanding.maxAchievablePoints)) * 100)}%`,
                  }}
                />
              </div>
              {badgeStanding.nextTier ? (
                <p className="text-xs text-text-muted mt-2">
                  {t("badgesNextTier", { count: badgeStanding.nextTier.minPoints })} ·{" "}
                  {tb(`tiers.${badgeStanding.nextTier.key}`)}
                </p>
              ) : (
                <p className="text-xs text-success mt-2">{t("badgesMaxTier")}</p>
              )}
            </div>

            {badgeStanding.badges.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {badgeStanding.badges.map((badge) => {
                  const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
                  return (
                    <div
                      key={badge.id}
                      className={`rounded-lg border p-4 ${
                        badge.earned
                          ? "bg-surface-muted border-primary/30"
                          : "bg-surface-muted/40 border-border opacity-70"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                            badge.earned ? "bg-primary/15 text-primary" : "bg-border/40 text-text-muted"
                          }`}
                        >
                          <Award className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <h3
                              className={`text-sm font-semibold truncate ${
                                badge.earned ? "text-text" : "text-text-muted"
                              }`}
                            >
                              {badge.title}
                            </h3>
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-secondary/15 text-secondary shrink-0">
                              +{badge.points} pts
                            </span>
                          </div>
                          <p className="text-xs text-text-muted mt-1 line-clamp-2">{badge.description}</p>
                          {badge.earned ? (
                            badge.awardedAt ? (
                              <p className="text-[10px] text-success flex items-center gap-1 mt-1.5">
                                <CheckCircle2 className="w-3 h-3" />
                                {t("badgesEarnedOn", { date: new Date(badge.awardedAt).toLocaleDateString() })}
                              </p>
                            ) : (
                              <p className="text-[10px] text-success flex items-center gap-1 mt-1.5">
                                <CheckCircle2 className="w-3 h-3" />
                                {t("badgesNotEarned")}
                              </p>
                            )
                          ) : (
                            <div className="mt-1.5">
                              <div className="flex items-center justify-between text-[10px] text-text-muted">
                                <span>{t("badgesNotEarned")}</span>
                                <span>
                                  {t("badgesInProgress", {
                                    value: fmt(Math.min(badge.metricValue, badge.threshold)),
                                    threshold: fmt(badge.threshold),
                                  })}
                                </span>
                              </div>
                              <div className="h-1 rounded-full bg-border/50 overflow-hidden mt-1">
                                <div
                                  className="h-full rounded-full bg-accent/70 transition-all"
                                  style={{
                                    width: `${Math.min(100, (badge.metricValue / Math.max(1, badge.threshold)) * 100)}%`,
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-text-muted text-center py-4">{t("badgesNone")}</p>
            )}
          </>
        )}
      </div>

      {/* ─── Instructor Journey Timeline ─────────────── */}
      <div className="bg-surface border border-border rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-text flex items-center gap-2">
            <Route className="w-5 h-5 text-primary" />
            {t("journeyTitle")}
          </h2>
        </div>
        <p className="text-sm text-text-muted mb-5">{t("journeySubtitle")}</p>
        <InstructorJourneyTimeline />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ─── Left Column: Earnings Chart + Course Performance ── */}
        <div className="lg:col-span-2 space-y-6">
          {/* Earnings Chart */}
          <div className="bg-surface border border-border rounded-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-text">{t("earningsOverTime")}</h2>
              <Link href="/dashboard/instructor/earnings" className="text-sm text-primary hover:underline flex items-center gap-1">
                {t("viewDetails")} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <EarningsChart entries={earnings?.ledgerEntries?.filter((e) => e.type === "INSTRUCTOR_EARNING") ?? []} />
          </div>

          {/* Course Performance */}
          <div className="bg-surface border border-border rounded-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-text">{t("coursePerformance")}</h2>
              <Link href="/dashboard/instructor/analytics" className="text-sm text-primary hover:underline flex items-center gap-1">
                {t("fullAnalytics")} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {published.length === 0 ? (
              <div className="text-center py-8">
                <BarChart3 className="w-12 h-12 text-text-muted mx-auto mb-3" />
                <p className="text-sm text-text-muted">{t("noPublishedCourses")}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {published.slice(0, 5).map((course) => (
                  <div key={course.id} className="flex items-center gap-4 p-3 rounded-xl bg-surface-alt">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-text truncate">{course.title}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="flex items-center gap-1 text-xs text-text-muted">
                          <Users className="w-3 h-3" />
                          {course.liveEnrollmentCount}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-text-muted">
                          <Star className="w-3 h-3 text-warning fill-warning" />
                          {course.averageRating > 0 ? course.averageRating.toFixed(1) : "—"}
                        </span>
                        <span className="text-xs text-text-muted">
                          {course.reviewCount} reviews
                        </span>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-semibold text-text">
                        {course.price != null ? formatPrice(course.price) : "Free"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ─── Right Column: Pending Items + Recent Enrollments ── */}
        <div className="space-y-6">
          {/* Pending Action Items */}
          <div className="bg-surface border border-border rounded-2xl p-6">
            <h2 className="text-lg font-bold text-text mb-4">{t("needsYourAttention")}</h2>
            <div className="space-y-2">
              {summary?.pendingSubmissions ?? 0 > 0 ? (
                <Link
                  href="/dashboard/instructor/courses"
                  className="flex items-center gap-3 p-3 rounded-xl bg-warning/5 border border-warning/10 hover:bg-warning/10 transition-colors"
                >
                  <AlertCircle className="w-4 h-4 text-warning flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-text">{t("peerReviewsPending")}</p>
                    <p className="text-xs text-text-muted">{t("submissionsAwaitingReview", { count: summary?.pendingSubmissions ?? 0 })}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-warning" />
                </Link>
              ) : null}

              {drafts.length > 0 && (
                <Link
                  href="/dashboard/instructor/courses"
                  className="flex items-center gap-3 p-3 rounded-xl bg-primary/5 border border-primary/10 hover:bg-primary/10 transition-colors"
                >
                  <FileText className="w-4 h-4 text-primary flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-text">{t("unpublishedDrafts")}</p>
                    <p className="text-xs text-text-muted">{t("coursesReadyToPublish", { count: drafts.length })}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-primary" />
                </Link>
              )}

              {pendingPayouts > 0 && (
                <Link
                  href="/dashboard/instructor/earnings"
                  className="flex items-center gap-3 p-3 rounded-xl bg-accent/5 border border-accent/10 hover:bg-accent/10 transition-colors"
                >
                  <DollarSign className="w-4 h-4 text-accent flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-text">{t("payoutRequestsPending")}</p>
                    <p className="text-xs text-text-muted">{t("requestsInReview", { count: pendingPayouts })}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-accent" />
                </Link>
              )}

              {(summary?.pendingSubmissions ?? 0) === 0 && drafts.length === 0 && pendingPayouts === 0 && (
                <div className="text-center py-4">
                  <p className="text-sm text-success font-medium">{t("allCaughtUp")}</p>
                </div>
              )}
            </div>
          </div>

          {/* Recent Enrollments */}
          <div className="bg-surface border border-border rounded-2xl p-6">
            <h2 className="text-lg font-bold text-text mb-4">{t("recentEnrollments")}</h2>
            {summary?.recentEnrollments.length === 0 ? (
              <p className="text-sm text-text-muted text-center py-4">{t("noEnrollmentsYet")}</p>
            ) : (
              <div className="space-y-2">
                {summary?.recentEnrollments.map((enrollment) => (
                  <div key={enrollment.id} className="flex items-center gap-3 py-2.5">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-bold text-primary">
                        {enrollment.user.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-text truncate">{enrollment.user.name}</p>
                      <p className="text-xs text-text-muted truncate">{enrollment.course.title}</p>
                    </div>
                    <span className="text-xs text-text-muted flex-shrink-0">
                      {new Date(enrollment.enrolledAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div className="bg-surface border border-border rounded-2xl p-6">
            <h2 className="text-lg font-bold text-text mb-4">{t("quickActions")}</h2>
            <div className="space-y-2">
              <Link
                href="/dashboard/instructor/courses"
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
              >
                <BookOpen className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium text-text">{t("manageCourses")}</span>
                <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
              </Link>
              <Link
                href="/dashboard/instructor/courses/new"
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
              >
                <ClipboardList className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium text-text">{t("createNewCourse")}</span>
                <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
              </Link>
              <Link
                href="/dashboard/instructor/hub"
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
              >
                <Compass className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium text-text">{t("instructorHub")}</span>
                <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
              </Link>
              <Link
                href="/dashboard/instructor/hub/assistant"
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
              >
                <Bot className="w-5 h-5 text-hot" />
                <span className="text-sm font-medium text-text">{t("askAssistant")}</span>
                <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
              </Link>
              <Link
                href="/dashboard/instructor/earnings"
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
              >
                <DollarSign className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium text-text">{t("earningsAndPayouts")}</span>
                <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
              </Link>
              <Link
                href="/dashboard/instructor/analytics"
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
              >
                <TrendingUp className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium text-text">{t("viewAnalytics")}</span>
                <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
              </Link>
              <Link
                href="/dashboard/instructor/profile-customize"
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
              >
                <Palette className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium text-text">{t("customizeProfile")}</span>
                <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
              </Link>
              <Link
                href="/dashboard/instructor/promo-codes/new"
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
              >
                <Tag className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium text-text">{t("createPromoCode")}</span>
                <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
