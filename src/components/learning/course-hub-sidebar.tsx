"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  PlayCircle,
  MessageSquare,
  ClipboardCheck,
  Bot,
  BarChart3,
  StickyNote,
  Info,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CourseHubSidebarProps {
  course: {
    slug: string;
    title: string;
    aiAssistantEnabled?: boolean;
    communityEnabled?: boolean;
  };
  progress: { completed: number; total: number };
  onNavigate?: () => void;
}

export function CourseHubSidebar({ course, progress, onNavigate }: CourseHubSidebarProps) {
  const t = useTranslations("course.hub");
  const pathname = usePathname();
  const base = `/courses/${course.slug}/learn`;

  const items = [
    { key: "navMaterial", href: base, icon: PlayCircle, show: true },
    { key: "navDiscussion", href: `${base}/discussion`, icon: MessageSquare, show: course.communityEnabled !== false },
    { key: "navPeerReview", href: `${base}/peer-review`, icon: ClipboardCheck, show: true },
    { key: "navAiAssistant", href: `${base}/ai`, icon: Bot, show: course.aiAssistantEnabled !== false },
    { key: "navGrades", href: `${base}/grades`, icon: BarChart3, show: true },
    { key: "navNotes", href: `${base}/notes`, icon: StickyNote, show: true },
    { key: "navInfo", href: `${base}/info`, icon: Info, show: true },
  ];

  const percent = progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 0;

  return (
    <nav className="p-4 space-y-6">
      <div className="px-3">
        <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
          {t("sidebarTitle")}
        </h3>
        <div className="space-y-1">
          {items
            .filter((item) => item.show)
            .map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                    active ? "bg-primary text-white" : "text-text-muted hover:bg-surface-muted hover:text-text"
                  )}
                >
                  <item.icon className="w-5 h-5" aria-hidden="true" />
                  {t(item.key)}
                </Link>
              );
            })}
        </div>
      </div>

      {progress.total > 0 && (
        <div className="px-3">
          <div className="flex items-center justify-between text-xs text-text-muted mb-1.5">
            <span>{t("overallProgress")}</span>
            <span>
              {progress.completed}/{progress.total}
            </span>
          </div>
          <div className="h-1.5 bg-surface-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-accent rounded-full transition-all duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      )}
    </nav>
  );
}
