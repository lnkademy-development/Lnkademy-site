"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Shield,
  Loader2,
  Users,
  BookOpen,
  CreditCard,
  DollarSign,
  FileText,
  GraduationCap,
  AlertTriangle,
  TrendingUp,
  ArrowRight,
  Activity,
  Inbox,
  Tag,
  Store,
  MessageSquare,
} from "lucide-react";
import { getAdminDashboardStats } from "@/actions/admin";
import { queryAuditLogs } from "@/actions/audit-viewer";
import { getAdminPendingRequestCount } from "@/actions/analytics";
import { formatPrice } from "@/lib/format";
import { usePermission } from "@/lib/hooks";
import { TiltCard } from "@/components/dashboard/tilt-card";
import { HealthIndicator } from "@/components/dashboard/health-indicator";
import { ActivityFeed } from "@/components/dashboard/activity-feed";
import { useTranslations } from "next-intl";

interface Stats {
  totalUsers: number;
  totalCourses: number;
  totalEnrollments: number;
  pendingTopUps: number;
  pendingPayouts: number;
  pendingReviews: number;
  pendingPromoPurchases: number;
  pendingInstructorApps: number;
  totalWalletBalance: number;
  pendingAnalyticsRequests: number;
  pendingServiceRequests: number;
  pendingProviderApplications: number;
}

interface AuditEntry {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  details: Record<string, unknown>;
  createdAt: Date | string;
  actor?: { name: string; email: string } | null;
}

export default function AdminHomePage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { can, ready } = usePermission();
  const isSuperAdmin = ready && can("admin.audit.view");

  useEffect(() => {
    setLoading(true);
    Promise.all([
      getAdminDashboardStats().catch(() => null),
      isSuperAdmin ? queryAuditLogs({ pageSize: 8 }).catch(() => []) : Promise.resolve([]),
      getAdminPendingRequestCount().catch(() => 0),
    ])
      .then(([s, logs, pendingAnalytics]) => {
        setStats({
          ...s!,
          pendingAnalyticsRequests: pendingAnalytics,
        } as Stats);
        setAuditLogs(logs as AuditEntry[]);
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, [isSuperAdmin]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <div className="p-3 bg-error/10 border border-error/20 rounded-lg text-sm text-error">{error}</div>
      </div>
    );
  }

  const pendingTotal =
    (stats?.pendingTopUps ?? 0) +
    (stats?.pendingPayouts ?? 0) +
    (stats?.pendingReviews ?? 0) +
    (stats?.pendingPromoPurchases ?? 0) +
    (stats?.pendingInstructorApps ?? 0) +
    (stats?.pendingAnalyticsRequests ?? 0) +
    (stats?.pendingServiceRequests ?? 0) +
    (stats?.pendingProviderApplications ?? 0);

  const showHub = ready && can("instructor.hub.manage");

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">
      {/* ─── Hero ────────────────────────────────────────── */}
      <div className="bg-gradient-to-r from-hot/10 via-hot/5 to-primary/10 rounded-2xl p-6 border border-hot/20">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-hot/15 flex items-center justify-center">
            <Shield className="w-7 h-7 text-hot" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-text">Admin Control Center</h1>
            <p className="text-sm text-text-muted mt-0.5">
              {pendingTotal > 0
                ? `${pendingTotal} item${pendingTotal !== 1 ? "s" : ""} need your attention`
                : "All queues clear. Platform is healthy."}
            </p>
          </div>
        </div>
      </div>

      {/* ─── Stat Cards (Tilt) ───────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <TiltCard className="bg-surface border border-border rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Users className="w-5 h-5 text-primary" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">Users</span>
          </div>
          <p className="text-3xl font-bold text-text">{(stats?.totalUsers ?? 0).toLocaleString()}</p>
          <p className="text-xs text-text-muted mt-1">registered on platform</p>
        </TiltCard>

        <TiltCard className="bg-surface border border-border rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-accent" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">Courses</span>
          </div>
          <p className="text-3xl font-bold text-text">{(stats?.totalCourses ?? 0).toLocaleString()}</p>
          <p className="text-xs text-text-muted mt-1">{(stats?.totalEnrollments ?? 0).toLocaleString()} enrollments</p>
        </TiltCard>

        <TiltCard className="bg-surface border border-border rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-success" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">Platform Balance</span>
          </div>
          <p className="text-3xl font-bold text-text">{formatPrice(stats?.totalWalletBalance ?? 0)}</p>
          <p className="text-xs text-text-muted mt-1">total across all wallets</p>
        </TiltCard>

        <TiltCard
          className={`border rounded-xl p-5 ${
            pendingTotal > 0
              ? "bg-error/5 border-error/20"
              : "bg-surface border-border"
          }`}
        >
          <div className="flex items-center gap-3 mb-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              pendingTotal > 0 ? "bg-error/10" : "bg-surface-muted"
            }`}>
              <AlertTriangle className={`w-5 h-5 ${pendingTotal > 0 ? "text-error" : "text-success"}`} />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">Action Needed</span>
          </div>
          <p className={`text-3xl font-bold ${pendingTotal > 0 ? "text-error" : "text-success"}`}>
            {pendingTotal}
          </p>
          <p className="text-xs text-text-muted mt-1">pending items</p>
        </TiltCard>
      </div>

      {/* ─── Platform Health Queue ───────────────────────── */}
      <div className="bg-surface border border-border rounded-2xl p-6">
        <h2 className="text-lg font-bold text-text mb-4">Platform Health</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <HealthIndicator
            label="Approval Queue"
            count={pendingTotal}
            href="/dashboard/admin/approval-queue"
            icon={<AlertTriangle className="w-5 h-5" />}
            color="error"
          />
          <HealthIndicator
            label="Top-up Requests"
            count={stats?.pendingTopUps ?? 0}
            href="/dashboard/admin/approval-queue"
            icon={<CreditCard className="w-5 h-5" />}
            color="warning"
          />
          <HealthIndicator
            label="Course Reviews"
            count={stats?.pendingReviews ?? 0}
            href="/dashboard/admin/approval-queue"
            icon={<BookOpen className="w-5 h-5" />}
            color="primary"
          />
          <HealthIndicator
            label="Instructor Applications"
            count={stats?.pendingInstructorApps ?? 0}
            href="/dashboard/admin/approval-queue"
            icon={<GraduationCap className="w-5 h-5" />}
            color="error"
          />
          <HealthIndicator
            label="Payout Requests"
            count={stats?.pendingPayouts ?? 0}
            href="/dashboard/admin/approval-queue"
            icon={<DollarSign className="w-5 h-5" />}
            color="success"
          />
          <HealthIndicator
            label="Analytics Requests"
            count={stats?.pendingAnalyticsRequests ?? 0}
            href="/dashboard/admin/student-analytics"
            icon={<TrendingUp className="w-5 h-5" />}
            color="primary"
          />
          {showHub && (
            <>
              <HealthIndicator
                label="Hub Service Requests"
                count={stats?.pendingServiceRequests ?? 0}
                href="/dashboard/admin/service-requests"
                icon={<MessageSquare className="w-5 h-5" />}
                color="primary"
              />
              <HealthIndicator
                label="Provider Applications"
                count={stats?.pendingProviderApplications ?? 0}
                href="/dashboard/admin/provider-applications"
                icon={<Store className="w-5 h-5" />}
                color="warning"
              />
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ─── Left: Audit Log Feed (Super Admin) / Approval Queues (Admin) ─── */}
        {isSuperAdmin ? (
          <div className="lg:col-span-2 bg-surface border border-border rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-text flex items-center gap-2">
                <Activity className="w-5 h-5 text-text-muted" />
                Recent Activity
              </h2>
              <Link href="/dashboard/admin/audit-log" className="text-sm text-primary hover:underline flex items-center gap-1">
                Full log <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <ActivityFeed entries={auditLogs} maxItems={8} />
          </div>
        ) : (
          <div className="lg:col-span-2 bg-surface border border-border rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-text flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-text-muted" />
                Approval Queues
              </h2>
              <span className="text-sm text-text-muted">{pendingTotal > 0 ? `${pendingTotal} pending` : "all clear"}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { href: "/dashboard/admin/approval-queue", label: "Unified Approval Queue", icon: Inbox, count: pendingTotal },
                { href: "/dashboard/admin/topup-requests", label: "Top-up Requests", icon: CreditCard, count: stats?.pendingTopUps ?? 0 },
                { href: "/dashboard/admin/payouts", label: "Payout Requests", icon: DollarSign, count: stats?.pendingPayouts ?? 0 },
                { href: "/dashboard/admin/courses", label: "Course Reviews", icon: BookOpen, count: stats?.pendingReviews ?? 0 },
                { href: "/dashboard/admin/instructor-applications", label: "Instructor Applications", icon: GraduationCap, count: stats?.pendingInstructorApps ?? 0 },
                { href: "/dashboard/admin/promo-codes", label: "Promo Package Approvals", icon: Tag, count: stats?.pendingPromoPurchases ?? 0 },
                { href: "/dashboard/admin/student-analytics", label: "Analytics Requests", icon: TrendingUp, count: stats?.pendingAnalyticsRequests ?? 0 },
                ...(showHub
                  ? [
                      { href: "/dashboard/admin/service-requests", label: "Hub Service Requests", icon: MessageSquare, count: stats?.pendingServiceRequests ?? 0 },
                      { href: "/dashboard/admin/provider-applications", label: "Provider Applications", icon: Store, count: stats?.pendingProviderApplications ?? 0 },
                    ]
                  : []),
              ].map(({ href, label, icon: Icon, count }) => (
                <Link
                  key={href}
                  href={href}
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
                >
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${count > 0 ? "bg-error/10 text-error" : "bg-surface-muted text-text-muted"}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="flex-1 text-sm font-medium text-text">{label}</span>
                  <span className="text-xs font-semibold text-text-muted">{count > 0 ? count : "—"}</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* ─── Right: Quick Links ──────────────────────── */}
        <div className="space-y-6">
          {/* Revenue Summary */}
          <div className="bg-surface border border-border rounded-2xl p-6">
            <h2 className="text-lg font-bold text-text mb-4">Revenue Overview</h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between py-2">
                <span className="text-sm text-text-muted">Platform Wallet</span>
                <span className="text-sm font-semibold text-text">{formatPrice(stats?.totalWalletBalance ?? 0)}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-t border-border">
                <span className="text-sm text-text-muted">Total Enrollments</span>
                <span className="text-sm font-semibold text-text">{(stats?.totalEnrollments ?? 0).toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-t border-border">
                <span className="text-sm text-text-muted">Active Courses</span>
                <span className="text-sm font-semibold text-text">{stats?.totalCourses ?? 0}</span>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div className="bg-surface border border-border rounded-2xl p-6">
            <h2 className="text-lg font-bold text-text mb-4">Management</h2>
            <div className="space-y-2">
              <Link
                href="/dashboard/admin/users"
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
              >
                <Users className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium text-text">User Management</span>
                <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
              </Link>
              <Link
                href="/dashboard/admin/courses"
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
              >
                <BookOpen className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium text-text">Course Management</span>
                <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
              </Link>
              {showHub && (
                <>
                  <Link
                    href="/dashboard/admin/service-requests"
                    className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
                  >
                    <MessageSquare className="w-5 h-5 text-primary" />
                    <span className="text-sm font-medium text-text">Hub Service Requests</span>
                    {stats?.pendingServiceRequests ? (
                      <span className="text-xs font-semibold text-error">{stats.pendingServiceRequests}</span>
                    ) : (
                      <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
                    )}
                  </Link>
                  <Link
                    href="/dashboard/admin/provider-applications"
                    className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
                  >
                    <Store className="w-5 h-5 text-primary" />
                    <span className="text-sm font-medium text-text">Provider Applications</span>
                    {stats?.pendingProviderApplications ? (
                      <span className="text-xs font-semibold text-error">{stats.pendingProviderApplications}</span>
                    ) : (
                      <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
                    )}
                  </Link>
                </>
              )}
              {isSuperAdmin && (
                <Link
                  href="/dashboard/admin/settings"
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
                >
                  <FileText className="w-5 h-5 text-primary" />
                  <span className="text-sm font-medium text-text">Platform Settings</span>
                  <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
                </Link>
              )}
              {isSuperAdmin && (
                <Link
                  href="/dashboard/admin/audit-log"
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
                >
                  <Activity className="w-5 h-5 text-primary" />
                  <span className="text-sm font-medium text-text">Audit Log</span>
                  <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
                </Link>
              )}
              {isSuperAdmin && (
                <Link
                  href="/dashboard/admin/admin-management"
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
                >
                  <Shield className="w-5 h-5 text-primary" />
                  <span className="text-sm font-medium text-text">Admin Management</span>
                  <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
                </Link>
              )}
              {isSuperAdmin && (
                <Link
                  href="/dashboard/admin/financial-policy"
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
                >
                  <DollarSign className="w-5 h-5 text-primary" />
                  <span className="text-sm font-medium text-text">Financial Policy</span>
                  <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
                </Link>
              )}
              {isSuperAdmin && (
                <Link
                  href="/dashboard/admin/reports"
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
                >
                  <FileText className="w-5 h-5 text-primary" />
                  <span className="text-sm font-medium text-text">Reports</span>
                  <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
                </Link>
              )}
              {isSuperAdmin && (
                <Link
                  href="/dashboard/admin/analytics"
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
                >
                  <TrendingUp className="w-5 h-5 text-primary" />
                  <span className="text-sm font-medium text-text">Analytics</span>
                  <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
                </Link>
              )}
              {can("wallet.credit.admin") && (
                <Link
                  href="/dashboard/admin/direct-credit"
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-muted transition-colors"
                >
                  <DollarSign className="w-5 h-5 text-primary" />
                  <span className="text-sm font-medium text-text">Wallet Funding</span>
                  <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
