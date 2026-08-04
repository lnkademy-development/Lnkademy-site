"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  LayoutDashboard,
  BookOpen,
  CalendarClock,
  Wallet,
  Award,
  Bell,
  Flame,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS: {
  labelKey: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { labelKey: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { labelKey: "myCourses", href: "/dashboard/enrollments", icon: BookOpen },
  { labelKey: "studyReminders", href: "/dashboard/study-reminders", icon: CalendarClock },
  { labelKey: "goalsAndStreaks", href: "/dashboard/goals-and-streaks", icon: Flame },
  { labelKey: "wallet", href: "/dashboard/wallet", icon: Wallet },
  { labelKey: "certificates", href: "/dashboard/certificates", icon: Award },
  { labelKey: "notifications", href: "/dashboard/notifications", icon: Bell },
];

export function StudentMobileNav() {
  const t = useTranslations("nav");
  const pathname = usePathname();

  return (
    <nav className="lg:hidden sticky top-16 z-40 border-b border-border bg-surface">
      <div className="flex items-center gap-1 overflow-x-auto px-3 py-2">
        {ITEMS.map((item) => {
          const active = pathname === item.href;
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
