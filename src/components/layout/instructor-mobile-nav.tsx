"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  GraduationCap,
  Compass,
  BookOpen,
  FilePlus,
  DollarSign,
  BarChart3,
  Users,
  Tag,
  Megaphone,
  Share2,
  Palette,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS: {
  labelKey: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { labelKey: "instructorHome", href: "/dashboard/instructor", icon: GraduationCap },
  { labelKey: "instructorHub", href: "/dashboard/instructor/hub", icon: Compass },
  { labelKey: "myCourses", href: "/dashboard/instructor/courses", icon: BookOpen },
  { labelKey: "newCourse", href: "/dashboard/instructor/courses/new", icon: FilePlus },
  { labelKey: "earnings", href: "/dashboard/instructor/earnings", icon: DollarSign },
  { labelKey: "analytics", href: "/dashboard/instructor/analytics", icon: BarChart3 },
  { labelKey: "assistants", href: "/dashboard/instructor/assistants", icon: Users },
  { labelKey: "promoCodes", href: "/dashboard/instructor/promo-codes", icon: Tag },
  { labelKey: "advertising", href: "/dashboard/instructor/advertising", icon: Megaphone },
  { labelKey: "referral", href: "/dashboard/instructor/referral", icon: Share2 },
  { labelKey: "customizeProfile", href: "/dashboard/instructor/profile-customize", icon: Palette },
];

export function InstructorMobileNav() {
  const t = useTranslations("nav");
  const pathname = usePathname();

  return (
    <nav className="lg:hidden sticky top-16 z-40 border-b border-border bg-surface">
      <div className="flex items-center gap-1 overflow-x-auto px-3 py-2">
        {ITEMS.map((item) => {
          const active =
            item.href === "/dashboard/instructor"
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors",
                active
                  ? "bg-primary text-white"
                  : "text-text-muted hover:bg-surface-muted hover:text-text"
              )}
            >
              <item.icon className="w-3.5 h-3.5" />
              {t(item.labelKey)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
