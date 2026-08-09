"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { usePermission } from "@/lib/hooks";
import { SUPER_ADMIN_ONLY_ACTIONS, type Action } from "@/lib/permissions";
import {
  LayoutDashboard,
  BookOpen,
  Wallet,
  Award,
  Bell,
  CalendarClock,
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
  FileDown,
  Mail,
  Compass,
  Flame,
  Library,
  Puzzle,
  Tags,
  Bot,
  FilePlus,
  Share2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  INSTRUCTOR_ROLES,
  VOLUNTEER_ROLES,
} from "@/lib/routes";

interface NavItem {
  labelKey: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: string[];
  actions?: Action[];
  highlight?: boolean;
}

const STUDENT_NAV: NavItem[] = [
  { labelKey: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { labelKey: "myCourses", href: "/dashboard/enrollments", icon: BookOpen },
  { labelKey: "studyReminders", href: "/dashboard/study-reminders", icon: CalendarClock },
  { labelKey: "goalsAndStreaks", href: "/dashboard/goals-and-streaks", icon: Flame },
  { labelKey: "wallet", href: "/dashboard/wallet", icon: Wallet },
  { labelKey: "certificates", href: "/dashboard/certificates", icon: Award },
  { labelKey: "notifications", href: "/dashboard/notifications", icon: Bell },
];

const INSTRUCTOR_NAV: NavItem[] = [
  { labelKey: "instructorHome", href: "/dashboard/instructor", icon: GraduationCap, roles: ["INSTRUCTOR", "INSTRUCTOR_ASSOCIATE"] },
  { labelKey: "instructorHub", href: "/dashboard/instructor/hub", icon: Compass, roles: ["INSTRUCTOR"], highlight: true },
  { labelKey: "partnerServices", href: "/dashboard/instructor/hub/services", icon: Puzzle, roles: ["INSTRUCTOR"] },
  { labelKey: "resourceLibrary", href: "/dashboard/instructor/hub/resources", icon: Library, roles: ["INSTRUCTOR"] },
  { labelKey: "myServiceRequests", href: "/dashboard/instructor/hub/requests", icon: Inbox, roles: ["INSTRUCTOR"] },
  { labelKey: "myCourses", href: "/dashboard/instructor/courses", icon: BookOpen, roles: ["INSTRUCTOR", "INSTRUCTOR_ASSOCIATE"] },
  { labelKey: "newCourse", href: "/dashboard/instructor/courses/new", icon: FilePlus, roles: ["INSTRUCTOR", "INSTRUCTOR_ASSOCIATE"] },
  { labelKey: "analytics", href: "/dashboard/instructor/analytics", icon: BarChart3, roles: ["INSTRUCTOR"] },
  { labelKey: "earnings", href: "/dashboard/instructor/earnings", icon: DollarSign, roles: ["INSTRUCTOR"] },
  { labelKey: "assistants", href: "/dashboard/instructor/assistants", icon: Users, roles: ["INSTRUCTOR"] },
  { labelKey: "promoCodes", href: "/dashboard/instructor/promo-codes", icon: Tag, roles: ["INSTRUCTOR"] },
  { labelKey: "referral", href: "/dashboard/instructor/referral", icon: Share2, roles: ["INSTRUCTOR"] },
  { labelKey: "advertising", href: "/dashboard/instructor/advertising", icon: Megaphone, roles: ["INSTRUCTOR"] },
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
  { labelKey: "adminHome", href: "/dashboard/admin", icon: Shield, actions: ["admin.users.manage"] },
  { labelKey: "approvalQueue", href: "/dashboard/admin/approval-queue", icon: Inbox, actions: ["admin.users.manage"] },
  { labelKey: "topupRequests", href: "/dashboard/admin/topup-requests", icon: CreditCard, actions: ["admin.users.manage"] },
  { labelKey: "users", href: "/dashboard/admin/users", icon: Users, actions: ["admin.users.manage"] },
  { labelKey: "courses", href: "/dashboard/admin/courses", icon: FileText, actions: ["admin.users.manage"] },
  { labelKey: "commission", href: "/dashboard/admin/commission", icon: Percent, actions: ["commission.manage"] },
  { labelKey: "instructorApps", href: "/dashboard/admin/instructor-applications", icon: GraduationCap, actions: ["instructor.application.review"] },
  { labelKey: "instructorHubPolicy", href: "/dashboard/admin/instructor-hub-policy", icon: Compass, actions: ["instructor.hub.manage"] },
  { labelKey: "instructorHubOverview", href: "/dashboard/admin/instructor-hub", icon: Compass, actions: ["instructor.hub.manage"] },
  { labelKey: "hubAssistantRules", href: "/dashboard/admin/hub-assistant", icon: Bot, actions: ["instructor.hub.manage"] },
  { labelKey: "instructorHubPrograms", href: "/dashboard/admin/instructor-hub-programs", icon: Library, actions: ["instructor.hub.manage"] },
  { labelKey: "partnerServices", href: "/dashboard/admin/partner-services", icon: Puzzle, actions: ["instructor.hub.manage"] },
  { labelKey: "serviceTypes", href: "/dashboard/admin/service-types", icon: Tags, actions: ["instructor.hub.manage"] },
  { labelKey: "serviceRequests", href: "/dashboard/admin/service-requests", icon: Inbox, actions: ["instructor.hub.manage"] },
  { labelKey: "resourceLibrary", href: "/dashboard/admin/resource-library", icon: Library, actions: ["instructor.hub.manage"] },
  { labelKey: "payouts", href: "/dashboard/admin/payouts", icon: DollarSign, actions: ["payout.approve"] },
  { labelKey: "certificates", href: "/dashboard/admin/certificates", icon: Award, actions: ["admin.users.manage"] },
  { labelKey: "affiliates", href: "/dashboard/admin/affiliates", icon: Star, actions: ["admin.users.manage"] },
  { labelKey: "volunteerOversight", href: "/dashboard/admin/volunteer-oversight", icon: Heart, actions: ["committee.view.all"] },
  { labelKey: "promoCodes", href: "/dashboard/admin/promo-codes", icon: Tag, actions: ["admin.promo.manage"] },
  { labelKey: "homepageEditor", href: "/dashboard/admin/homepage-editor", icon: Palette, actions: ["admin.homepage.edit"] },
  { labelKey: "sponsoredPricing", href: "/dashboard/admin/sponsored-pricing", icon: Megaphone, actions: ["admin.sponsored.edit"] },
  { labelKey: "advertisingPlans", href: "/dashboard/admin/advertising-plans", icon: Megaphone, actions: ["advertising.plan.manage"] },
  { labelKey: "advertisingPurchases", href: "/dashboard/admin/advertising-purchases", icon: Inbox, actions: ["advertising.purchase.approve"] },
  { labelKey: "committees", href: "/dashboard/admin/committees", icon: Users, actions: ["admin.committee.manage"] },
  { labelKey: "directCredit", href: "/dashboard/admin/direct-credit", icon: Wallet, actions: ["wallet.credit.admin"] },
  { labelKey: "bulkCredit", href: "/dashboard/admin/bulk-credit", icon: Wallet, actions: ["wallet.credit.admin"] },
  { labelKey: "instructorBadges", href: "/dashboard/admin/badges", icon: Award, actions: ["admin.badges.manage"] },
  { labelKey: "sitePages", href: "/dashboard/admin/site-pages", icon: FileText, actions: ["admin.sitePages.manage"] },
  { labelKey: "footerEditor", href: "/dashboard/admin/footer-editor", icon: FileText, actions: ["admin.sitePages.manage"] },
  { labelKey: "navConfig", href: "/dashboard/admin/nav-config", icon: Compass, actions: ["admin.sitePages.manage"] },
  { labelKey: "newsletter", href: "/dashboard/admin/newsletter", icon: Mail, actions: ["admin.sitePages.manage"] },
  { labelKey: "adminManagement", href: "/dashboard/admin/admin-management", icon: Shield, actions: ["admin.audit.view"] },
  { labelKey: "financialPolicy", href: "/dashboard/admin/financial-policy", icon: DollarSign, actions: ["admin.audit.view"] },
  { labelKey: "reports", href: "/dashboard/admin/reports", icon: FileDown, actions: ["superadmin.reports.generate"] },
  { labelKey: "analytics", href: "/dashboard/admin/analytics", icon: BarChart3, actions: ["superadmin.analytics.view"] },
  { labelKey: "auditLog", href: "/dashboard/admin/audit-log", icon: Eye, actions: ["admin.audit.view"] },
  { labelKey: "settings", href: "/dashboard/admin/settings", icon: Settings, actions: ["admin.audit.view"] },
];

export function Sidebar() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const { can, roles, isSuperAdmin, canAdminPage } = usePermission();

  const hasRole = (role: string) => {
    return roles.some((ra) => ra.role === role);
  };

  const showStudent = true;
  const showInstructor = INSTRUCTOR_ROLES.some(hasRole);
  const showVolunteer = VOLUNTEER_ROLES.some(hasRole);
  const showAdmin = can("admin.users.manage");

  const adminVisible = (item: NavItem) => {
    if (!item.actions) return false;
    const granted = item.actions.some((action) => can(action));
    if (!granted) return false;
    if (isSuperAdmin) return true;
    if (item.actions.every((action) => SUPER_ADMIN_ONLY_ACTIONS.includes(action))) return false;
    return canAdminPage(item.href);
  };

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
              {INSTRUCTOR_NAV.filter((item) => !item.roles || item.roles.some(hasRole)).map((item) => {
                const active =
                  item.href === "/dashboard/instructor"
                    ? pathname === item.href
                    : pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                      active
                        ? "bg-primary text-white"
                        : item.highlight
                          ? "bg-primary/10 text-primary border border-primary/20 hover:bg-primary/15"
                          : "text-text-muted hover:bg-surface-muted hover:text-text"
                    )}
                  >
                    <item.icon className="w-5 h-5" />
                    {t(item.labelKey)}
                  </Link>
                );
              })}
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
              {ADMIN_NAV.filter(adminVisible).map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                    pathname === item.href || pathname.startsWith(item.href)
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
