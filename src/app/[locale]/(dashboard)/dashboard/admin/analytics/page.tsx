"use client";

import { useState, useEffect } from "react";
import {
  getGrowthTrends,
  getRevenueTrends,
  getEngagementTrends,
  getPlatformHealthMetrics,
} from "@/actions/analytics";
import { TrendingUp, Users, DollarSign, MessageSquare, Loader2 } from "lucide-react";
import { usePermission } from "@/lib/hooks";
import { Forbidden } from "@/components/dashboard/forbidden";

interface DayData {
  date: string;
  count?: number;
  total?: number;
}

interface HealthMetrics {
  totalUsers: number;
  totalCourses: number;
  activeCourses: number;
  totalEnrollments: number;
  totalCertificates: number;
  pendingTopUps: number;
  pendingPayouts: number;
  pendingReviews: number;
  pendingPromoPurchases: number;
  totalWalletBalance: number;
}

export default function AnalyticsPage() {
  const { can, ready } = usePermission();
  const [days, setDays] = useState(30);
  const [growth, setGrowth] = useState<{ users: DayData[]; enrollments: DayData[]; courses: DayData[]; completions: DayData[] } | null>(null);
  const [revenue, setRevenue] = useState<{ topUps: DayData[]; payouts: DayData[]; enrollments: DayData[]; earnings: DayData[] } | null>(null);
  const [engagement, setEngagement] = useState<{ activeUsers: DayData[]; discussionMessages: DayData[]; lessonsCompleted: DayData[] } | null>(null);
  const [health, setHealth] = useState<HealthMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      getGrowthTrends(days),
      getRevenueTrends(days),
      getEngagementTrends(days),
      getPlatformHealthMetrics(),
    ]).then(([g, r, e, h]) => {
      setGrowth(g);
      setRevenue(r);
      setEngagement(e);
      setHealth(h as unknown as HealthMetrics);
      setLoading(false);
    });
  }, [days]);

  if (!ready) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  if (!can("superadmin.analytics.view")) return <Forbidden />;
  if (loading) return <div className="text-center py-8 text-text-muted">Loading...</div>;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-text">Site-Wide Analytics</h1>
        <select
          value={days}
          onChange={(e) => setDays(parseInt(e.target.value))}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>

      {health && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label: "Users", value: health.totalUsers, icon: Users, color: "text-blue-600", bg: "bg-blue-50" },
            { label: "Courses", value: health.activeCourses, icon: TrendingUp, color: "text-green-600", bg: "bg-green-50" },
            { label: "Enrollments", value: health.totalEnrollments, icon: Users, color: "text-amber-600", bg: "bg-amber-50" },
            { label: "Certificates", value: health.totalCertificates, icon: TrendingUp, color: "text-purple-600", bg: "bg-purple-50" },
            { label: "Wallet Balance", value: `${health.totalWalletBalance.toLocaleString()} EGP`, icon: DollarSign, color: "text-emerald-600", bg: "bg-emerald-50" },
          ].map((stat) => (
            <div key={stat.label} className={`${stat.bg} rounded-xl p-4`}>
              <stat.icon className={`w-5 h-5 ${stat.color} mb-1`} />
              <div className="text-xl font-bold text-text">{stat.value}</div>
              <div className="text-xs text-text-muted">{stat.label}</div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {growth && (
          <div className="bg-surface border border-border rounded-xl p-4">
            <h3 className="font-semibold text-text mb-3">Growth Trends</h3>
            <MiniChart data={growth.users} label="New Users" color="bg-blue-500" />
            <MiniChart data={growth.enrollments} label="New Enrollments" color="bg-green-500" />
            <MiniChart data={growth.completions} label="Completions" color="bg-purple-500" />
          </div>
        )}

        {revenue && (
          <div className="bg-surface border border-border rounded-xl p-4">
            <h3 className="font-semibold text-text mb-3">Revenue Trends</h3>
            <MiniChart data={revenue.topUps.map((d) => ({ date: d.date, count: d.total }))} label="Top-ups" color="bg-emerald-500" />
            <MiniChart data={revenue.enrollments.map((d) => ({ date: d.date, count: d.total }))} label="Enrollment Revenue" color="bg-blue-500" />
            <MiniChart data={revenue.payouts.map((d) => ({ date: d.date, count: d.total }))} label="Payouts" color="bg-red-500" />
          </div>
        )}

        {engagement && (
          <div className="bg-surface border border-border rounded-xl p-4">
            <h3 className="font-semibold text-text mb-3">Engagement Trends</h3>
            <MiniChart data={engagement.activeUsers} label="Active Users" color="bg-amber-500" />
            <MiniChart data={engagement.discussionMessages} label="Discussion Messages" color="bg-indigo-500" />
            <MiniChart data={engagement.lessonsCompleted} label="Lessons Completed" color="bg-teal-500" />
          </div>
        )}

        {health && (
          <div className="bg-surface border border-border rounded-xl p-4">
            <h3 className="font-semibold text-text mb-3">Platform Health</h3>
            <div className="space-y-3">
              {[
                { label: "Pending Top-ups", value: health.pendingTopUps, color: "bg-amber-500" },
                { label: "Pending Payouts", value: health.pendingPayouts, color: "bg-red-500" },
                { label: "Pending Reviews", value: health.pendingReviews, color: "bg-blue-500" },
                { label: "Pending Promo Purchases", value: health.pendingPromoPurchases, color: "bg-purple-500" },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between">
                  <span className="text-sm text-text-muted">{item.label}</span>
                  <span className="text-sm font-medium text-text">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function MiniChart({ data, label, color }: { data: DayData[]; label: string; color: string }) {
  const maxVal = Math.max(...data.map((d) => d.count ?? 0), 1);

  return (
    <div className="mb-3">
      <div className="text-xs text-text-muted mb-1">{label}</div>
      <div className="flex items-end gap-px h-12">
        {data.map((d, i) => {
          const val = d.count ?? 0;
          const height = (val / maxVal) * 100;
          return (
            <div
              key={i}
              className={`${color} rounded-t-sm flex-1 min-w-[2px] transition-all`}
              style={{ height: `${Math.max(height, 2)}%` }}
              title={`${d.date}: ${val}`}
            />
          );
        })}
      </div>
    </div>
  );
}
