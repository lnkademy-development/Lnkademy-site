"use client";

import { useState, useEffect } from "react";
import {
  Users,
  BookOpen,
  GraduationCap,
  Award,
  DollarSign,
  TrendingUp,
  Clock,
  Shield,
} from "lucide-react";
import { getPlatformHealthMetrics } from "@/actions/analytics";
import { queryAuditLogs } from "@/actions/audit-viewer";
import Link from "next/link";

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

interface AuditEntry {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  createdAt: string;
  actor: { name: string; email: string };
}

export default function SuperAdminOverviewPage() {
  const [metrics, setMetrics] = useState<HealthMetrics | null>(null);
  const [recentActivity, setRecentActivity] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getPlatformHealthMetrics(),
      queryAuditLogs({ pageSize: 8 }),
    ]).then(([m, auditLogs]) => {
      setMetrics(m);
      setRecentActivity(auditLogs as unknown as AuditEntry[]);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center h-64 text-text-muted">Loading...</div>;
  }

  const statCards = [
    { label: "Total Users", value: metrics?.totalUsers ?? 0, icon: Users, color: "text-blue-600", bg: "bg-blue-50" },
    { label: "Published Courses", value: metrics?.activeCourses ?? 0, icon: BookOpen, color: "text-green-600", bg: "bg-green-50" },
    { label: "Enrollments", value: metrics?.totalEnrollments ?? 0, icon: GraduationCap, color: "text-amber-600", bg: "bg-amber-50" },
    { label: "Certificates", value: metrics?.totalCertificates ?? 0, icon: Award, color: "text-purple-600", bg: "bg-purple-50" },
    { label: "Wallet Balance", value: `${(metrics?.totalWalletBalance ?? 0).toLocaleString()} EGP`, icon: DollarSign, color: "text-emerald-600", bg: "bg-emerald-50" },
    { label: "Pending Approvals", value: (metrics?.pendingTopUps ?? 0) + (metrics?.pendingPayouts ?? 0) + (metrics?.pendingReviews ?? 0), icon: Clock, color: "text-red-600", bg: "bg-red-50" },
  ];

  const quickLinks = [
    { label: "Admin Management", href: "/dashboard/super-admin/admin-management", icon: Shield },
    { label: "Audit Log", href: "/dashboard/super-admin/audit-log", icon: TrendingUp },
    { label: "Financial Policy", href: "/dashboard/super-admin/financial-policy", icon: DollarSign },
    { label: "Reports", href: "/dashboard/super-admin/reports", icon: Award },
    { label: "Analytics", href: "/dashboard/super-admin/analytics", icon: TrendingUp },
    { label: "Certificates", href: "/dashboard/super-admin/certificates", icon: Award },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-purple-600 to-indigo-600 rounded-xl p-6 text-white">
        <h1 className="text-2xl font-bold">Super Admin Dashboard</h1>
        <p className="text-purple-100 mt-1">Platform-wide oversight and strategic control</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {statCards.map((card) => (
          <div key={card.label} className={`${card.bg} rounded-xl p-4`}>
            <card.icon className={`w-6 h-6 ${card.color} mb-2`} />
            <div className="text-2xl font-bold text-text">{card.value}</div>
            <div className="text-xs text-text-muted mt-1">{card.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <h2 className="text-lg font-semibold text-text mb-3">Recent Admin Activity</h2>
          <div className="bg-surface border border-border rounded-xl divide-y divide-border">
            {recentActivity.length === 0 ? (
              <div className="p-4 text-text-muted text-sm">No recent activity</div>
            ) : (
              recentActivity.map((entry) => (
                <div key={entry.id} className="p-3 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-medium text-text">{entry.actor.name}</span>
                    <span className="text-text-muted mx-1">performed</span>
                    <span className="font-mono text-xs bg-surface-alt px-2 py-0.5 rounded">{entry.action}</span>
                  </div>
                  <span className="text-xs text-text-muted">{new Date(entry.createdAt).toLocaleDateString()}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-text mb-3">Quick Links</h2>
          <div className="bg-surface border border-border rounded-xl divide-y divide-border">
            {quickLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex items-center gap-3 p-3 text-sm text-text hover:bg-surface-alt transition-colors"
              >
                <link.icon className="w-4 h-4 text-purple-600" />
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
