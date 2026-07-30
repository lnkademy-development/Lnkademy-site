"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import Link from "next/link";
import {
  LayoutDashboard,
  Shield,
  FileText,
  DollarSign,
  Award,
  Users,
  FileDown,
  BarChart3,
} from "lucide-react";

interface NavItem {
  labelKey: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SUPER_ADMIN_NAV: NavItem[] = [
  { labelKey: "overview", href: "/dashboard/super-admin", icon: LayoutDashboard },
  { labelKey: "adminManagement", href: "/dashboard/super-admin/admin-management", icon: Shield },
  { labelKey: "auditLog", href: "/dashboard/super-admin/audit-log", icon: FileText },
  { labelKey: "financialPolicy", href: "/dashboard/super-admin/financial-policy", icon: DollarSign },
  { labelKey: "certificates", href: "/dashboard/super-admin/certificates", icon: Award },
  { labelKey: "volunteerOversight", href: "/dashboard/super-admin/volunteer-oversight", icon: Users },
  { labelKey: "reports", href: "/dashboard/super-admin/reports", icon: FileDown },
  { labelKey: "analytics", href: "/dashboard/super-admin/analytics", icon: BarChart3 },
];

export function SuperAdminSidebar() {
  const t = useTranslations("nav");
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1 p-3">
      {SUPER_ADMIN_NAV.map((item) => {
        const isActive =
          item.href === "/dashboard/super-admin"
            ? pathname === "/dashboard/super-admin"
            : pathname.startsWith(item.href);
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive
                ? "bg-purple-100 text-purple-900 dark:bg-purple-900/30 dark:text-purple-200"
                : "text-text-muted hover:bg-surface-alt hover:text-text"
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{t(item.labelKey)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
