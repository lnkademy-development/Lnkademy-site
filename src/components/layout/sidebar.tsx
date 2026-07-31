"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useUserRoles } from "@/lib/hooks";
import {
  LayoutDashboard,
  BookOpen,
  Wallet,
  Award,
  Bell,
  GraduationCap,
  BarChart3,
  DollarSign,
  Users,
  Shield,
  Settings,
  FileText,
  ClipboardList,
  Star,
  Home,
  Palette,
  CreditCard,
  Tag,
  Megaphone,
  Inbox,
  Percent,
  Eye,
  Heart,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ADMIN_ROLES,
  INSTRUCTOR_ROLES,
  VOLUNTEER_ROLES,
} from "@/lib/routes";

interface NavItem {
  labelKey: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: string[];
}

const STUDENT_NAV: NavItem[] = [
  { labelKey: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { labelKey: "myCourses", href: "/dashboard/enrollments", icon: BookOpen },
  { labelKey: "wallet", href: "/dashboard/wallet", icon: Wallet },
  { labelKey: "certificates", href: "/dashboard/certificates", icon: Award },
  { labelKey: "notifications", href: "/dashboard/notifications", icon: Bell },
];

const INSTRUCTOR_NAV: NavItem[] = [
  { labelKey: "instructorHome", href: "/dashboard/instructor", icon: GraduationCap, roles: ["INSTRUCTOR", "INSTRUCTOR_ASSOCIATE"] },
  { labelKey: "myCourses", href: "/dashboard/instructor/courses", icon: BookOpen, roles: ["INSTRUCTOR", "INSTRUCTOR_ASSOCIATE"] },
  { labelKey: "analytics", href: "/dashboard/instructor/analytics", icon: BarChart3, roles: ["INSTRUCTOR"] },
  { labelKey: "earnings", href: "/dashboard/instructor/earnings", icon: DollarSign, roles: ["INSTRUCTOR"] },
  { labelKey: "assistants", href: "/dashboard/instructor/assistants", icon: Users, roles: ["INSTRUCTOR"] },
  { labelKey: "promoCodes", href: "/dashboard/instructor/promo-codes", icon: Tag, roles: ["INSTRUCTOR"] },
  { labelKey: "customizeProfile", href: "/dashboard/instructor/profile-customize", icon: Palette, roles: ["INSTRUCTOR"] },
];

const VOLUNTEER_NAV: NavItem[] = [
  { labelKey: "volunteerHome", href: "/dashboard/volunteer", icon: ClipboardList, roles: ["VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD"] },
  { labelKey: "profile", href: "/dashboard/volunteer/profile", icon: User, roles: ["VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD", "HEAD_OF_VOLUNTEERS"] },
  { labelKey: "leadership", href: "/dashboard/volunteer/leadership", icon: Users, roles: ["COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD", "HEAD_OF_VOLUNTEERS"] },
  { labelKey: "tasks", href: "/dashboard/volunteer/tasks", icon: FileText, roles: ["VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD"] },
  { labelKey: "points", href: "/dashboard/volunteer/points", icon: Star, roles: ["VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD"] },
];

const ADMIN_NAV: NavItem[] = [
  { labelKey: "adminHome", href: "/dashboard/admin", icon: Shield, roles: ["ADMIN", "SUPER_ADMIN"] },
  { labelKey: "approvalQueue", href: "/dashboard/admin/approval-queue", icon: Inbox, roles: ["ADMIN", "SUPER_ADMIN"] },
  { labelKey: "topupRequests", href: "/dashboard/admin/topup-requests", icon: CreditCard, roles: ["ADMIN", "SUPER_ADMIN"] },
  { labelKey: "users", href: "/dashboard/admin/users", icon: Users, roles: ["ADMIN", "SUPER_ADMIN"] },
  { labelKey: "courses", href: "/dashboard/admin/courses", icon: FileText, roles: ["ADMIN", "SUPER_ADMIN"] },
  { labelKey: "commission", href: "/dashboard/admin/commission", icon: Percent, roles: ["ADMIN", "SUPER_ADMIN"] },
  { labelKey: "instructorApps", href: "/dashboard/admin/instructor-applications", icon: GraduationCap, roles: ["ADMIN", "SUPER_ADMIN"] },
  { labelKey: "payouts", href: "/dashboard/admin/payouts", icon: DollarSign, roles: ["ADMIN", "SUPER_ADMIN"] },
  { labelKey: "certificates", href: "/dashboard/admin/certificates", icon: Award, roles: ["ADMIN", "SUPER_ADMIN"] },
  { labelKey: "affiliates", href: "/dashboard/admin/affiliates", icon: Star, roles: ["ADMIN", "SUPER_ADMIN"] },
  { labelKey: "volunteerOversight", href: "/dashboard/admin/volunteer-oversight", icon: Heart, roles: ["ADMIN", "SUPER_ADMIN"] },
  { labelKey: "promoCodes", href: "/dashboard/admin/promo-codes", icon: Tag, roles: ["ADMIN", "SUPER_ADMIN"] },
  { labelKey: "settings", href: "/dashboard/admin/settings", icon: Settings, roles: ["SUPER_ADMIN"] },
  { labelKey: "auditLog", href: "/dashboard/admin/audit-log", icon: Shield, roles: ["SUPER_ADMIN"] },
  { labelKey: "homepageEditor", href: "/dashboard/admin/homepage-editor", icon: Palette, roles: ["ADMIN", "SUPER_ADMIN"] },
  { labelKey: "sponsoredPricing", href: "/dashboard/admin/sponsored-pricing", icon: Megaphone, roles: ["ADMIN", "SUPER_ADMIN"] },
  { labelKey: "committees", href: "/dashboard/admin/committees", icon: Users, roles: ["HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"] },
];

export function Sidebar() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const userRoles = useUserRoles();

  const hasRole = (role: string) => {
    return userRoles.some((ra) => ra.role === role);
  };

  const showStudent = true;
  const showInstructor = INSTRUCTOR_ROLES.some(hasRole);
  const showVolunteer = VOLUNTEER_ROLES.some(hasRole);
  const showAdmin = ADMIN_ROLES.some(hasRole);

  return (
    <aside className="w-64 bg-surface border-r border-border min-h-screen p-4">
      <nav className="space-y-6">
        <div>
          <Link
            href="/dashboard"
            className={cn(
              "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
              pathname === "/dashboard"
                ? "bg-primary text-white"
                : "text-text-muted hover:bg-surface-muted hover:text-text"
            )}
          >
            <Home className="w-5 h-5" />
            {t("home")}
          </Link>
        </div>

        {showStudent && (
          <div>
            <h3 className="px-3 text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
              {t("student")}
            </h3>
            <div className="space-y-1">
              {STUDENT_NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                    pathname === item.href
                      ? "bg-primary text-white"
                      : "text-text-muted hover:bg-surface-muted hover:text-text"
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  {t(item.labelKey)}
                </Link>
              ))}
            </div>
          </div>
        )}

        {showInstructor && (
          <div>
            <h3 className="px-3 text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
              {t("instructor")}
            </h3>
            <div className="space-y-1">
              {INSTRUCTOR_NAV.filter((item) => !item.roles || item.roles.some(hasRole)).map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                    pathname === item.href
                      ? "bg-primary text-white"
                      : "text-text-muted hover:bg-surface-muted hover:text-text"
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  {t(item.labelKey)}
                </Link>
              ))}
            </div>
          </div>
        )}

        {showVolunteer && (
          <div>
            <h3 className="px-3 text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
              {t("volunteer")}
            </h3>
            <div className="space-y-1">
              {VOLUNTEER_NAV.filter((item) => !item.roles || item.roles.some(hasRole)).map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                    pathname === item.href
                      ? "bg-primary text-white"
                      : "text-text-muted hover:bg-surface-muted hover:text-text"
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  {t(item.labelKey)}
                </Link>
              ))}
            </div>
          </div>
        )}

        {showAdmin && (
          <div>
            <h3 className="px-3 text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
              {t("admin")}
            </h3>
            <div className="space-y-1">
              {ADMIN_NAV.filter((item) => !item.roles || item.roles.some(hasRole)).map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                    pathname === item.href
                      ? "bg-primary text-white"
                      : "text-text-muted hover:bg-surface-muted hover:text-text"
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  {t(item.labelKey)}
                </Link>
              ))}
            </div>
          </div>
        )}
      </nav>
    </aside>
  );
}
