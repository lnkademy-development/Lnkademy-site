"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  GraduationCap, Wallet, Bell, BookOpen, ArrowRight, Loader2, Clock, Award, Layers,
} from "lucide-react";
import { getMyEnrollments } from "@/actions/enrollment";
import { getMyCertificates } from "@/actions/certificate";
import { getMyDiplomaEnrollmentsWithCourses } from "@/actions/diploma";
import { getMyWalletBalance, getMyWalletLedger } from "@/actions/wallet";
import { getUnreadCount, getMyNotifications } from "@/actions/notification-dashboard";
import { getRecommendedCoursesForDashboard, getMyPendingPeerReviews } from "@/actions/recommendation";
import {
  getContinueLearningFull, getPersonalizedInsight,
} from "@/actions/student-dashboard";
import type { ContinueLearningData, InsightLine as InsightData } from "@/actions/student-dashboard";
import { formatPrice } from "@/lib/format";
import { StatRing } from "@/components/dashboard/stat-ring";
import { TiltCard } from "@/components/dashboard/tilt-card";
import { RecommendationRail } from "@/components/dashboard/recommendation-rail";
import { ContinueLearningCard } from "@/components/dashboard/continue-learning-card";
import { InsightLine } from "@/components/dashboard/insight-line";
import { StudyReminderControl } from "@/components/dashboard/study-reminder-control";

interface Enrollment {
  id: string; status: string; enrolledAt: Date;
  progressPercent: number; lastActivityAt: Date | null;
  course: { id: string; title: string; slug: string; thumbnailUrl: string | null; averageRating: number; enrolledCount: number };
}
interface CertificateItem { id: string; verificationCode: string; issuedAt: Date; course: { title: string; slug: string; instructor: { name: string } } }
interface WalletBalance { balance: number; currency: string }
interface LedgerEntry { id: string; amount: number; type: string; description: string | null; createdAt: Date }
interface NotifItem { id: string; title: string; body: string; read: boolean; createdAt: Date; link: string | null }
interface RecCourse { id: string; title: string; slug: string; thumbnailUrl: string | null; averageRating: number; enrolledCount: number; price: number | null; categoryName: string | null }
interface PendingReview { id: string; title: string; submittedAt: Date; courseTitle: string; courseSlug: string; authorName: string; reviewCount: number }
interface DiplomaItem {
  id: string; enrolledAt: Date;
  diploma: {
    id: string; slug: string; title: string; coverImageUrl: string | null;
    totalCourses: number; completedCourses: number; averageProgress: number;
    courses: { id: string; title: string; slug: string; status: string | null; progressPercent: number }[];
  };
}

export function StudentDashboard() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [wallet, setWallet] = useState<WalletBalance | null>(null);
  const [recentLedger, setRecentLedger] = useState<LedgerEntry[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<NotifItem[]>([]);
  const [recommendations, setRecommendations] = useState<RecCourse[]>([]);
  const [pendingReviews, setPendingReviews] = useState<PendingReview[]>([]);
  const [diplomas, setDiplomas] = useState<DiplomaItem[]>([]);

  const [continueLearning, setContinueLearning] = useState<ContinueLearningData | null>(null);
  const [insight, setInsight] = useState<InsightData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [
      e, c, w, l, n, notif, recs, pr,
      cl, ins, dipl,
    ] = await Promise.all([
      getMyEnrollments().catch(() => []),
      getMyCertificates().catch(() => []),
      getMyWalletBalance().catch(() => null),
      getMyWalletLedger().catch(() => []),
      getUnreadCount().catch(() => 0),
      getMyNotifications(4).catch(() => []),
      getRecommendedCoursesForDashboard(6).catch(() => []),
      getMyPendingPeerReviews().catch(() => []),
      getContinueLearningFull().catch(() => null),
      getPersonalizedInsight().catch(() => null),
      getMyDiplomaEnrollmentsWithCourses().catch(() => []),
    ]);
    setEnrollments(e as Enrollment[]);
    setCertificates(c as CertificateItem[]);
    setWallet(w);
    setRecentLedger(l as LedgerEntry[]);
    setUnreadCount(n);
    setNotifications(notif as NotifItem[]);
    setRecommendations(recs);
    setPendingReviews(pr as PendingReview[]);
    setContinueLearning(cl);
    setInsight(ins);
    setDiplomas(dipl as DiplomaItem[]);
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const activeEnrollments = enrollments.filter((e) => e.status === "ACTIVE");
  const completedEnrollments = enrollments.filter((e) => e.status === "COMPLETED");

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* ─── Insight Line ──────────────────────────────── */}
      {insight && <InsightLine insight={insight} />}

      {/* ─── Hero Banner ───────────────────────────────── */}
      <div className="bg-gradient-to-r from-accent/10 via-accent/5 to-primary/10 rounded-2xl p-6 border border-accent/20">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-accent/20 flex items-center justify-center">
            <GraduationCap className="w-7 h-7 text-accent-dark" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-text">Welcome back!</h1>
            <p className="text-sm text-text-muted mt-0.5">
              {activeEnrollments.length > 0
                ? `You have ${activeEnrollments.length} active course${activeEnrollments.length !== 1 ? "s" : ""}. Keep going!`
                : "Ready to start learning? Browse our catalog."}
            </p>
          </div>
        </div>
      </div>

      {/* ─── Stat Cards (Tilt) ─────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <TiltCard className="bg-surface border border-border rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-accent" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">Active</span>
          </div>
          <p className="text-3xl font-bold text-text">{activeEnrollments.length}</p>
          <p className="text-xs text-text-muted mt-1">courses in progress</p>
        </TiltCard>

        <TiltCard className="bg-surface border border-border rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
              <Award className="w-5 h-5 text-success" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">Completed</span>
          </div>
          <p className="text-3xl font-bold text-text">{completedEnrollments.length}</p>
          <p className="text-xs text-text-muted mt-1">certificates earned</p>
        </TiltCard>

        <TiltCard className="bg-surface border border-border rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-primary" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">Balance</span>
          </div>
          <p className="text-3xl font-bold text-text">{wallet ? formatPrice(wallet.balance) : "0 EGP"}</p>
          <Link href="/dashboard/wallet" className="text-xs text-primary hover:underline mt-1 inline-block">
            Top up wallet
          </Link>
        </TiltCard>

        <TiltCard className="bg-surface border border-border rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-warning/10 flex items-center justify-center">
              <Bell className="w-5 h-5 text-warning" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">Alerts</span>
          </div>
          <p className="text-3xl font-bold text-text">{unreadCount}</p>
          <Link href="/dashboard/notifications" className="text-xs text-primary hover:underline mt-1 inline-block">
            View notifications
          </Link>
        </TiltCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ─── Left Column (2/3) ───────────────────────── */}
        <div className="lg:col-span-2 space-y-6">
          {/* Continue Learning Card (prominent) */}
          {continueLearning && <ContinueLearningCard data={continueLearning} />}

          {/* Continue Learning List */}
          <div className="bg-surface border border-border rounded-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-text">All Courses</h2>
              <Link href="/dashboard/enrollments" className="text-sm text-primary hover:underline flex items-center gap-1">
                View all <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {activeEnrollments.length === 0 ? (
              <div className="text-center py-8">
                <BookOpen className="w-12 h-12 text-text-muted mx-auto mb-3" />
                <p className="text-sm text-text-muted mb-2">No active courses yet</p>
                <Link href="/courses" className="text-sm text-primary hover:underline">
                  Browse courses
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                  {activeEnrollments.slice(0, 5).map((enrollment) => (
                  <div
                    key={enrollment.id}
                    className="flex items-center gap-3 p-3 rounded-xl border border-border hover:bg-surface-muted transition-colors group relative"
                  >
                    <Link
                      href={`/courses/${enrollment.course.slug}/learn`}
                      className="flex items-center gap-4 flex-1 min-w-0"
                    >
                      <div className="absolute -left-0.5 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-accent opacity-0 group-hover:opacity-100 transition-opacity" />
                      <StatRing
                        value={enrollment.progressPercent ?? 0}
                        size={52}
                        strokeWidth={4}
                        color="var(--color-accent)"
                        suffix="%"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-text truncate group-hover:text-accent transition-colors">
                          {enrollment.course.title}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <Clock className="w-3 h-3 text-text-muted" />
                          <span className="text-xs text-text-muted">
                            {enrollment.lastActivityAt
                              ? `Last active ${timeAgo(enrollment.lastActivityAt)}`
                              : "Not started yet"}
                          </span>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-text-muted group-hover:text-accent transition-colors flex-shrink-0" />
                    </Link>
                    <div className="flex-shrink-0 pl-1">
                      <StudyReminderControl
                        courseId={enrollment.course.id}
                        courseTitle={enrollment.course.title}
                        courseSlug={enrollment.course.slug}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Peer Reviews Due */}
          {pendingReviews.length > 0 && (
            <div className="bg-surface border border-border rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-text">Peer Reviews Due</h2>
                <Link href={`/courses/${pendingReviews[0].courseSlug}/learn/peer-review`} className="text-xs text-primary hover:underline">Review now</Link>
                <span className="px-2 py-0.5 bg-warning/10 text-warning text-xs font-bold rounded-full">
                  {pendingReviews.length}
                </span>
              </div>
              <div className="space-y-3">
                {pendingReviews.slice(0, 3).map((review) => (
                  <Link key={review.id} href={`/dashboard/reviews/${review.id}`} className="flex items-start gap-3 p-3 rounded-xl bg-warning/5 border border-warning/10 hover:bg-warning/10 transition-colors">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-text">{review.title}</p>
                      <p className="text-xs text-text-muted mt-0.5">
                        by {review.authorName} &middot; {review.courseTitle} &middot; {review.reviewCount}/3 reviews
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Recommendations */}
          {recommendations.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-text">Recommended for You</h2>
              </div>
              <RecommendationRail courses={recommendations} />
            </div>
          )}
        </div>

        {/* ─── Right Column (1/3) ───────────────────────── */}
        <div className="space-y-6">
          {/* Wallet Activity */}
          <div className="bg-surface border border-border rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-text">Wallet Activity</h3>
              <Link href="/dashboard/wallet" className="text-xs text-primary hover:underline">View all</Link>
            </div>
            {recentLedger.length === 0 ? (
              <div className="text-center py-6">
                <Wallet className="w-8 h-8 text-text-muted mx-auto mb-2" />
                <p className="text-xs text-text-muted">No transactions yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {recentLedger.slice(0, 4).map((entry) => (
                  <div key={entry.id} className="flex items-center gap-3 py-2">
                    <div className={`w-2 h-2 rounded-full flex-shrink-0 ${entry.amount > 0 ? "bg-success" : "bg-error"}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-text truncate">{entry.description ?? entry.type.replace(/_/g, " ")}</p>
                      <p className="text-xs text-text-muted">{new Date(entry.createdAt).toLocaleDateString()}</p>
                    </div>
                    <span className={`text-sm font-semibold flex-shrink-0 ${entry.amount > 0 ? "text-success" : "text-error"}`}>
                      {entry.amount > 0 ? "+" : ""}{formatPrice(entry.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Certificates */}
          <div className="bg-surface border border-border rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-text">Certificates</h3>
              <Link href="/dashboard/certificates" className="text-xs text-primary hover:underline">View all</Link>
            </div>
            {certificates.length === 0 ? (
              <div className="text-center py-6">
                <Award className="w-8 h-8 text-text-muted mx-auto mb-2" />
                <p className="text-xs text-text-muted">No certificates yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {certificates.slice(0, 4).map((cert) => (
                  <Link key={cert.id} href={`/verify/${cert.verificationCode}`}
                    className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-surface-muted transition-colors">
                    <div className="w-9 h-9 rounded-lg bg-success/10 flex items-center justify-center flex-shrink-0">
                      <Award className="w-4 h-4 text-success" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-text truncate">{cert.course.title}</p>
                      <p className="text-xs text-text-muted">{new Date(cert.issuedAt).toLocaleDateString()}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* My Diplomas */}
          <div className="bg-surface border border-border rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-text">My Diplomas</h3>
              <Link href="/dashboard/diplomas" className="text-xs text-primary hover:underline">View all</Link>
            </div>
            {diplomas.length === 0 ? (
              <div className="text-center py-6">
                <Layers className="w-8 h-8 text-text-muted mx-auto mb-2" />
                <p className="text-xs text-text-muted">No diplomas yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {diplomas.slice(0, 3).map((item) => {
                  const d = item.diploma;
                  const progress = d.averageProgress;
                  return (
                    <Link key={item.id} href={`/diplomas/${d.slug}`}
                      className="block p-3 rounded-xl hover:bg-surface-muted transition-colors border border-border">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
                          <Layers className="w-4 h-4 text-amber-700" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-text truncate">{d.title}</p>
                          <p className="text-xs text-text-muted">{d.completedCourses}/{d.totalCourses} courses</p>
                        </div>
                        <span className="text-xs font-bold text-primary">{progress}%</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Notifications */}
          <div className="bg-surface border border-border rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-text">Notifications</h3>
              <Link href="/dashboard/notifications" className="text-xs text-primary hover:underline">View all</Link>
            </div>
            {notifications.length === 0 ? (
              <div className="text-center py-6">
                <Bell className="w-8 h-8 text-text-muted mx-auto mb-2" />
                <p className="text-xs text-text-muted">No notifications yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {notifications.map((notif) => (
                  <Link key={notif.id} href={notif.link ?? "#"}
                    className={`block p-2.5 rounded-xl transition-colors ${notif.read ? "hover:bg-surface-muted" : "bg-primary/5 hover:bg-primary/10"}`}>
                    <div className="flex items-start gap-2">
                      {!notif.read && <div className="w-2 h-2 rounded-full bg-primary mt-1.5 flex-shrink-0" />}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-text">{notif.title}</p>
                        <p className="text-xs text-text-muted mt-0.5 line-clamp-2">{notif.body}</p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function timeAgo(date: Date | string): string {
  const now = Date.now();
  const d = new Date(date).getTime();
  const diffMs = now - d;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMonth = Math.floor(diffDay / 30);
  return `${diffMonth}mo ago`;
}
