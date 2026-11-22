"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { usePermission, useFeatureFlags } from "@/lib/hooks";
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
  ChevronDown,
  Flag,
  Layers,
  ClipboardCheck,
  ToggleLeft,
  Newspaper,
  Building2,
  HelpCircle,
  MapPin,
  MessageSquare,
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
  featureFlag?: string;
}

interface NavGroup {
  labelKey: string;
  items: NavItem[];
}

const STUDENT_NAV: NavItem[] = [
  { labelKey: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { labelKey: "myCourses", href: "/dashboard/enrollments", icon: BookOpen },
  { labelKey: "myDiplomas", href: "/dashboard/diplomas", icon: Layers, featureFlag: "diplomas" },
  { labelKey: "notifications", href: "/dashboard/notifications", icon: Bell },
  { labelKey: "howToUse", href: "/dashboard/help", icon: HelpCircle },
  { labelKey: "accountSettings", href: "/dashboard/settings", icon: Settings },
];

const STUDENT_GROUPS: NavGroup[] = [
  {
    labelKey: "groups.account",
    items: [
      { labelKey: "wallet", href: "/dashboard/wallet", icon: Wallet },
      { labelKey: "certificates", href: "/dashboard/certificates", icon: Award },
    ],
  },
  {
    labelKey: "groups.learning",
    items: [
      { labelKey: "studyReminders", href: "/dashboard/study-reminders", icon: CalendarClock },
      { labelKey: "goalsAndStreaks", href: "/dashboard/goals-and-streaks", icon: Flame },
    ],
  },
];

const INSTRUCTOR_NAV: NavItem[] = [
  { labelKey: "instructorHome", href: "/dashboard/instructor", icon: GraduationCap, roles: ["INSTRUCTOR", "INSTRUCTOR_ASSOCIATE"] },
  { labelKey: "instructorHub", href: "/dashboard/instructor/hub", icon: Compass, roles: ["INSTRUCTOR"], highlight: true },
  { labelKey: "programCertificates", href: "/dashboard/instructor/certificates", icon: Award, roles: ["INSTRUCTOR"] },
  { labelKey: "myCourses", href: "/dashboard/instructor/courses", icon: BookOpen, roles: ["INSTRUCTOR", "INSTRUCTOR_ASSOCIATE"] },
  { labelKey: "myDiplomas", href: "/dashboard/instructor/diplomas", icon: Layers, roles: ["INSTRUCTOR"], featureFlag: "diplomas" },
  { labelKey: "coursesGeneralAnalytics", href: "/dashboard/instructor/analytics", icon: BarChart3, roles: ["INSTRUCTOR"] },
  { labelKey: "earnings", href: "/dashboard/instructor/earnings", icon: DollarSign, roles: ["INSTRUCTOR"] },
  { labelKey: "howToUse", href: "/dashboard/help", icon: HelpCircle, roles: ["INSTRUCTOR"] },
];

const INSTRUCTOR_GROUPS: NavGroup[] = [
  {
    labelKey: "groups.hub",
    items: [
      { labelKey: "partnerServices", href: "/dashboard/instructor/hub/services", icon: Puzzle, roles: ["INSTRUCTOR"] },
      { labelKey: "nearbyPlaces", href: "/dashboard/instructor/hub/nearby-places", icon: MapPin, roles: ["INSTRUCTOR"], featureFlag: "recording_places" },
      { labelKey: "resourceLibrary", href: "/dashboard/instructor/hub/resources", icon: Library, roles: ["INSTRUCTOR"] },
      { labelKey: "myServiceRequests", href: "/dashboard/instructor/hub/requests", icon: Inbox, roles: ["INSTRUCTOR"] },
    ],
  },
  {
    labelKey: "groups.tools",
    items: [
      { labelKey: "newCourse", href: "/dashboard/instructor/courses/new", icon: FilePlus, roles: ["INSTRUCTOR", "INSTRUCTOR_ASSOCIATE"] },
      { labelKey: "assistants", href: "/dashboard/instructor/assistants", icon: Users, roles: ["INSTRUCTOR"], featureFlag: "instructor_assistants" },
      { labelKey: "promoCodes", href: "/dashboard/instructor/promo-codes", icon: Tag, roles: ["INSTRUCTOR"], featureFlag: "promo_codes" },
      { labelKey: "referral", href: "/dashboard/instructor/referral", icon: Share2, roles: ["INSTRUCTOR"], featureFlag: "instructor_referral" },
      { labelKey: "advertising", href: "/dashboard/instructor/advertising", icon: Megaphone, roles: ["INSTRUCTOR"], featureFlag: "advertising_purchases" },
      { labelKey: "studentAnalytics", href: "/dashboard/instructor/student-analytics", icon: BarChart3, roles: ["INSTRUCTOR"] },
      { labelKey: "customizeProfile", href: "/dashboard/instructor/profile-customize", icon: Palette, roles: ["INSTRUCTOR"] },
    ],
  },
];

const AFFILIATE_NAV: NavItem[] = [
  { labelKey: "affiliateHome", href: "/dashboard/affiliate", icon: Share2, roles: ["AFFILIATE"] },
  { labelKey: "howToUse", href: "/dashboard/help", icon: HelpCircle, roles: ["AFFILIATE"] },
];

const AFFILIATE_GROUPS: NavGroup[] = [
  {
    labelKey: "groups.account",
    items: [
      { labelKey: "wallet", href: "/dashboard/wallet", icon: Wallet, roles: ["AFFILIATE"] },
    ],
  },
];

const VOLUNTEER_NAV: NavItem[] = [
  { labelKey: "volunteerHome", href: "/dashboard/volunteer", icon: ClipboardList, roles: ["VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD"] },
  { labelKey: "profile", href: "/dashboard/volunteer/profile", icon: User, roles: ["VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD", "HEAD_OF_VOLUNTEERS"] },
  { labelKey: "leadership", href: "/dashboard/volunteer/leadership", icon: Users, roles: ["COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD", "HEAD_OF_VOLUNTEERS"] },
  { labelKey: "tasks", href: "/dashboard/volunteer/tasks", icon: FileText, roles: ["VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD"] },
  { labelKey: "points", href: "/dashboard/volunteer/points", icon: Star, roles: ["VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD"] },
  { labelKey: "howToUse", href: "/dashboard/help", icon: HelpCircle, roles: ["VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD"] },
];

const ADMIN_NAV: NavItem[] = [
  { labelKey: "adminHome", href: "/dashboard/admin", icon: Shield, actions: ["admin.users.manage"] },
  { labelKey: "approvalQueue", href: "/dashboard/admin/approval-queue", icon: Inbox, actions: ["admin.users.manage"] },
  { labelKey: "analytics", href: "/dashboard/admin/analytics", icon: BarChart3, actions: ["superadmin.analytics.view"] },
  { labelKey: "reports", href: "/dashboard/admin/reports", icon: FileDown, actions: ["superadmin.reports.generate"] },
];

const ADMIN_GROUPS: NavGroup[] = [
  {
    labelKey: "groups.management",
    items: [
      { labelKey: "users", href: "/dashboard/admin/users", icon: Users, actions: ["admin.users.manage"] },
      { labelKey: "adminManagement", href: "/dashboard/admin/admin-management", icon: Shield, actions: ["admin.audit.view"] },
      { labelKey: "affiliates", href: "/dashboard/admin/affiliates", icon: Star, actions: ["admin.users.manage"] },
      { labelKey: "affiliateProgram", href: "/dashboard/admin/affiliate-program", icon: Settings, actions: ["affiliate.program.manage"] },
      { labelKey: "instructorApps", href: "/dashboard/admin/instructor-applications", icon: GraduationCap, actions: ["instructor.application.review"] },
      { labelKey: "committees", href: "/dashboard/admin/committees", icon: Users, actions: ["admin.committee.manage"] },
      { labelKey: "volunteerOversight", href: "/dashboard/admin/volunteer-oversight", icon: Heart, actions: ["committee.view.all"] },
      { labelKey: "reportedReviews", href: "/dashboard/admin/reported-reviews", icon: Flag, actions: ["review.report.resolve"] },
      { labelKey: "organizations", href: "/dashboard/admin/organizations", icon: Building2, actions: ["instructor.hub.manage"] },
    ],
  },
  {
    labelKey: "groups.finance",
    items: [
      { labelKey: "topupRequests", href: "/dashboard/admin/topup-requests", icon: CreditCard, actions: ["admin.users.manage"] },
      { labelKey: "payouts", href: "/dashboard/admin/payouts", icon: DollarSign, actions: ["payout.approve"] },
      { labelKey: "commission", href: "/dashboard/admin/commission", icon: Percent, actions: ["commission.manage"] },
      { labelKey: "financialPolicy", href: "/dashboard/admin/financial-policy", icon: DollarSign, actions: ["admin.audit.view"] },
      { labelKey: "walletAdjustment", href: "/dashboard/admin/direct-credit", icon: Wallet, actions: ["wallet.credit.admin", "wallet.debit.admin"] },
      { labelKey: "bulkCredit", href: "/dashboard/admin/bulk-credit", icon: Wallet, actions: ["wallet.credit.admin"] },
      { labelKey: "paymentMethods", href: "/dashboard/admin/payment-methods", icon: CreditCard, actions: ["admin.settings.edit"] },
      { labelKey: "sponsoredPricing", href: "/dashboard/admin/sponsored-pricing", icon: Megaphone, actions: ["admin.sponsored.edit"] },
    ],
  },
  {
    labelKey: "groups.catalog",
    items: [
      { labelKey: "courses", href: "/dashboard/admin/courses", icon: FileText, actions: ["admin.users.manage"] },
      { labelKey: "certificates", href: "/dashboard/admin/certificates", icon: Award, actions: ["admin.users.manage"] },
      { labelKey: "certificateTemplates", href: "/dashboard/admin/certificate-templates", icon: Award, actions: ["certificate.template.manage"] },
      { labelKey: "promoCodes", href: "/dashboard/admin/promo-codes", icon: Tag, actions: ["admin.promo.manage"] },
      { labelKey: "instructorBadges", href: "/dashboard/admin/badges", icon: Award, actions: ["admin.badges.manage"] },
      { labelKey: "advertisingPlans", href: "/dashboard/admin/advertising-plans", icon: Megaphone, actions: ["advertising.plan.manage"] },
      { labelKey: "advertisingPurchases", href: "/dashboard/admin/advertising-purchases", icon: Inbox, actions: ["advertising.purchase.approve"] },
    ],
  },
  {
    labelKey: "groups.content",
    items: [
      { labelKey: "homepageEditor", href: "/dashboard/admin/homepage-editor", icon: Palette, actions: ["admin.homepage.edit"] },
      { labelKey: "sitePages", href: "/dashboard/admin/site-pages", icon: FileText, actions: ["admin.sitePages.manage"] },
      { labelKey: "footerEditor", href: "/dashboard/admin/footer-editor", icon: FileText, actions: ["admin.sitePages.manage"] },
      { labelKey: "navConfig", href: "/dashboard/admin/nav-config", icon: Compass, actions: ["admin.sitePages.manage"] },
      { labelKey: "newsletter", href: "/dashboard/admin/newsletter", icon: Mail, actions: ["admin.sitePages.manage"] },
      { labelKey: "dynamicForms", href: "/dashboard/admin/dynamic-forms", icon: ClipboardList, actions: ["admin.sitePages.manage"] },
      { labelKey: "blog", href: "/dashboard/admin/blog", icon: Newspaper, actions: ["blog.manage"] },
      { labelKey: "helpContent", href: "/dashboard/admin/help-content", icon: HelpCircle, actions: ["admin.sitePages.manage"] },
    ],
  },
  {
    labelKey: "groups.hub",
    items: [
      { labelKey: "instructorHubOverview", href: "/dashboard/admin/instructor-hub", icon: Compass, actions: ["instructor.hub.manage"] },
      { labelKey: "instructorHubPolicy", href: "/dashboard/admin/instructor-hub-policy", icon: Compass, actions: ["instructor.hub.manage"] },
      { labelKey: "instructorIntakeQuestions", href: "/dashboard/admin/instructor-intake", icon: ClipboardCheck, actions: ["instructor.hub.manage"] },
      { labelKey: "instructorHubPrograms", href: "/dashboard/admin/instructor-hub-programs", icon: Library, actions: ["instructor.hub.manage"] },
      { labelKey: "hubAssistantRules", href: "/dashboard/admin/hub-assistant", icon: Bot, actions: ["instructor.hub.manage"] },
      { labelKey: "partnerServices", href: "/dashboard/admin/partner-services", icon: Puzzle, actions: ["instructor.hub.manage"] },
      { labelKey: "serviceTypes", href: "/dashboard/admin/service-types", icon: Tags, actions: ["instructor.hub.manage"] },
      { labelKey: "serviceRequests", href: "/dashboard/admin/service-requests", icon: Inbox, actions: ["instructor.hub.manage"] },
      { labelKey: "recordingPlaces", href: "/dashboard/admin/recording-places", icon: MapPin, actions: ["instructor.hub.manage"] },
      { labelKey: "resourceLibrary", href: "/dashboard/admin/resource-library", icon: Library, actions: ["instructor.hub.manage"] },
    ],
  },
  {
    labelKey: "groups.system",
    items: [
      { labelKey: "sendNotification", href: "/dashboard/admin/send-notification", icon: Bell, actions: ["notification.send.admin"] },
      { labelKey: "announcements", href: "/dashboard/admin/announcements", icon: Megaphone, actions: ["announcement.manage"] },
      { labelKey: "announcementBar", href: "/dashboard/admin/announcement-bar", icon: Megaphone, actions: ["announcement.manage"] },
      { labelKey: "studentAnalytics", href: "/dashboard/admin/student-analytics", icon: BarChart3, actions: ["superadmin.analytics.view"] },
      { labelKey: "supportRequests", href: "/dashboard/admin/support-requests", icon: MessageSquare, actions: ["admin.sitePages.manage"] },
      { labelKey: "auditLog", href: "/dashboard/admin/audit-log", icon: Eye, actions: ["admin.audit.view"] },
      { labelKey: "settings", href: "/dashboard/admin/settings", icon: Settings, actions: ["admin.audit.view"] },
      { labelKey: "aiPricing", href: "/dashboard/admin/ai-pricing", icon: Bot, actions: ["admin.audit.view"] },
      { labelKey: "featureFlags", href: "/dashboard/admin/feature-flags", icon: ToggleLeft, actions: ["featureflag.manage"] },
    ],
  },
];

const SECTION_HOME_HREFS = new Set([
  "/dashboard",
  "/dashboard/instructor",
  "/dashboard/volunteer",
  "/dashboard/admin",
]);

interface SidebarProps {
  onNavigate?: () => void;
}

export function Sidebar({ onNavigate }: SidebarProps) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const { can, roles, isSuperAdmin, canAdminPage } = usePermission();
  const { isEnabled } = useFeatureFlags();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const hasRole = (role: string) => roles.some((ra) => ra.role === role);

  const showStudent = true;
  const showInstructor = INSTRUCTOR_ROLES.some(hasRole);
  const showAffiliate = hasRole("AFFILIATE");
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

  const roleVisible = (item: NavItem) => !item.roles || item.roles.some(hasRole);

  const flagVisible = (item: NavItem) => {
    if (!item.featureFlag) return true;
    return isEnabled(item.featureFlag) !== false;
  };

  const visible = (item: NavItem) => roleVisible(item) && flagVisible(item);

  const isActive = (item: NavItem) => {
    if (SECTION_HOME_HREFS.has(item.href)) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(item.href + "/");
  };

  const renderLink = (item: NavItem) => {
    const active = isActive(item);
    return (
      <Link
        key={item.href}
        href={item.href}
        prefetch={false}
        onClick={onNavigate}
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
  };

  const renderGroup = (group: NavGroup, visible: (item: NavItem) => boolean) => {
    const items = group.items.filter(visible);
    if (items.length === 0) return null;
    const containsActive = items.some(isActive);
    const open = openGroups[group.labelKey] ?? containsActive;
    return (
      <div key={group.labelKey} className="mb-1">
        <button
          type="button"
          onClick={() =>
            setOpenGroups((prev) => ({
              ...prev,
              [group.labelKey]: !(prev[group.labelKey] ?? containsActive),
            }))
          }
          aria-expanded={open}
          className="flex items-center justify-between w-full px-3 py-2 rounded-lg text-xs font-semibold text-text-muted uppercase tracking-wider hover:text-text transition-colors"
        >
          <span>{t(group.labelKey)}</span>
          <ChevronDown
            className={cn(
              "w-4 h-4 transition-transform duration-200",
              open && "rotate-180"
            )}
          />
        </button>
        {open && <div className="space-y-1 mt-1">{items.map(renderLink)}</div>}
      </div>
    );
  };

  return (
    <nav className="p-4 space-y-6">
      <div>
        <Link
          href="/dashboard"
          prefetch={false}
          onClick={onNavigate}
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
          <div className="space-y-1">{STUDENT_NAV.filter(visible).map(renderLink)}</div>
          {STUDENT_GROUPS.map((group) => renderGroup(group, visible))}
        </div>
      )}

      {showInstructor && (
        <div>
          <h3 className="px-3 text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
            {t("instructor")}
          </h3>
          <div className="space-y-1">{INSTRUCTOR_NAV.filter(visible).map(renderLink)}</div>
          {INSTRUCTOR_GROUPS.map((group) => renderGroup(group, visible))}
        </div>
      )}

      {showVolunteer && (
        <div>
          <h3 className="px-3 text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
            {t("volunteer")}
          </h3>
          <div className="space-y-1">{VOLUNTEER_NAV.filter(roleVisible).map(renderLink)}</div>
        </div>
      )}

      {showAffiliate && (
        <div>
          <h3 className="px-3 text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
            {t("affiliate")}
          </h3>
          <div className="space-y-1">{AFFILIATE_NAV.filter(roleVisible).map(renderLink)}</div>
          {AFFILIATE_GROUPS.map((group) => renderGroup(group, roleVisible))}
        </div>
      )}

      {showAdmin && (
        <div>
          <h3 className="px-3 text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
            {t("admin")}
          </h3>
          <div className="space-y-1">{ADMIN_NAV.filter(adminVisible).map(renderLink)}</div>
          {ADMIN_GROUPS.map((group) => renderGroup(group, adminVisible))}
        </div>
      )}
    </nav>
  );
}
