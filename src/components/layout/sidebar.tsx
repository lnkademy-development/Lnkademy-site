"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: string[];
}

const STUDENT_NAV: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "My Courses", href: "/dashboard/enrollments", icon: BookOpen },
  { label: "Wallet", href: "/dashboard/wallet", icon: Wallet },
  { label: "Certificates", href: "/dashboard/certificates", icon: Award },
  { label: "Notifications", href: "/dashboard/notifications", icon: Bell },
];

const INSTRUCTOR_NAV: NavItem[] = [
  { label: "Instructor Home", href: "/dashboard/instructor", icon: GraduationCap, roles: ["INSTRUCTOR", "INSTRUCTOR_ASSOCIATE"] },
  { label: "My Courses", href: "/dashboard/instructor/courses", icon: BookOpen, roles: ["INSTRUCTOR", "INSTRUCTOR_ASSOCIATE"] },
  { label: "Analytics", href: "/dashboard/instructor/analytics", icon: BarChart3, roles: ["INSTRUCTOR"] },
  { label: "Earnings", href: "/dashboard/instructor/earnings", icon: DollarSign, roles: ["INSTRUCTOR"] },
  { label: "Assistants", href: "/dashboard/instructor/assistants", icon: Users, roles: ["INSTRUCTOR"] },
  { label: "Promo Codes", href: "/dashboard/instructor/promo-codes", icon: Tag, roles: ["INSTRUCTOR"] },
  { label: "Customize Profile", href: "/dashboard/instructor/profile-customize", icon: Palette, roles: ["INSTRUCTOR"] },
];

const VOLUNTEER_NAV: NavItem[] = [
  { label: "Volunteer Home", href: "/dashboard/volunteer", icon: ClipboardList, roles: ["VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD"] },
  { label: "Profile", href: "/dashboard/volunteer/profile", icon: User, roles: ["VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD", "HEAD_OF_VOLUNTEERS"] },
  { label: "Leadership", href: "/dashboard/volunteer/leadership", icon: Users, roles: ["COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD", "HEAD_OF_VOLUNTEERS"] },
  { label: "Tasks", href: "/dashboard/volunteer/tasks", icon: FileText, roles: ["VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD"] },
  { label: "Points", href: "/dashboard/volunteer/points", icon: Star, roles: ["VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD"] },
];

const ADMIN_NAV: NavItem[] = [
  { label: "Admin Home", href: "/dashboard/admin", icon: Shield, roles: ["ADMIN", "SUPER_ADMIN"] },
  { label: "Approval Queue", href: "/dashboard/admin/approval-queue", icon: Inbox, roles: ["ADMIN", "SUPER_ADMIN"] },
  { label: "Users", href: "/dashboard/admin/users", icon: Users, roles: ["ADMIN", "SUPER_ADMIN"] },
  { label: "Courses", href: "/dashboard/admin/courses", icon: FileText, roles: ["ADMIN", "SUPER_ADMIN"] },
  { label: "Commission", href: "/dashboard/admin/commission", icon: Percent, roles: ["ADMIN", "SUPER_ADMIN"] },
  { label: "Instructor Apps", href: "/dashboard/admin/instructor-applications", icon: GraduationCap, roles: ["ADMIN", "SUPER_ADMIN"] },
  { label: "Payouts", href: "/dashboard/admin/payouts", icon: DollarSign, roles: ["ADMIN", "SUPER_ADMIN"] },
  { label: "Certificates", href: "/dashboard/admin/certificates", icon: Award, roles: ["ADMIN", "SUPER_ADMIN"] },
  { label: "Affiliates", href: "/dashboard/admin/affiliates", icon: Star, roles: ["ADMIN", "SUPER_ADMIN"] },
  { label: "Volunteer Oversight", href: "/dashboard/admin/volunteer-oversight", icon: Heart, roles: ["ADMIN", "SUPER_ADMIN"] },
  { label: "Promo Codes", href: "/dashboard/admin/promo-codes", icon: Tag, roles: ["SUPER_ADMIN"] },
  { label: "Settings", href: "/dashboard/admin/settings", icon: Settings, roles: ["SUPER_ADMIN"] },
  { label: "Audit Log", href: "/dashboard/admin/audit-log", icon: Shield, roles: ["SUPER_ADMIN"] },
  { label: "Homepage Editor", href: "/dashboard/admin/homepage-editor", icon: Palette, roles: ["ADMIN", "SUPER_ADMIN"] },
  { label: "Sponsored Pricing", href: "/dashboard/admin/sponsored-pricing", icon: Megaphone, roles: ["SUPER_ADMIN"] },
  { label: "Committees", href: "/dashboard/admin/committees", icon: Users, roles: ["HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN"] },
];

export function Sidebar() {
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
            Home
          </Link>
        </div>

        {showStudent && (
          <div>
            <h3 className="px-3 text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
              Student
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
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        )}

        {showInstructor && (
          <div>
            <h3 className="px-3 text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
              Instructor
            </h3>
            <div className="space-y-1">
              {INSTRUCTOR_NAV.map((item) => (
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
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        )}

        {showVolunteer && (
          <div>
            <h3 className="px-3 text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
              Volunteer
            </h3>
            <div className="space-y-1">
              {VOLUNTEER_NAV.map((item) => (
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
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        )}

        {showAdmin && (
          <div>
            <h3 className="px-3 text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
              Admin
            </h3>
            <div className="space-y-1">
              {ADMIN_NAV.map((item) => (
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
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </nav>
    </aside>
  );
}
