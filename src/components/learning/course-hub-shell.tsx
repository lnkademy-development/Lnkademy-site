"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Menu, X, ArrowLeft, CheckCircle, Play } from "lucide-react";
import { CourseHubSidebar } from "./course-hub-sidebar";
import { cn } from "@/lib/utils";

export interface CourseHubLessonOutline {
  id: string;
  title: string;
  completed: boolean;
}

export interface CourseHubModuleOutline {
  id: string;
  title: string;
  lessons: CourseHubLessonOutline[];
}

interface CourseHubShellProps {
  course: {
    slug: string;
    title: string;
    aiAssistantEnabled?: boolean;
    communityEnabled?: boolean;
  };
  modules: CourseHubModuleOutline[];
  progress: { completed: number; total: number };
  children: React.ReactNode;
}

export function CourseHubShell({ course, modules, progress, children }: CourseHubShellProps) {
  const t = useTranslations("course.hub");
  const pathname = usePathname();
  const base = `/courses/${course.slug}/learn`;

  const [open, setOpen] = useState(false);
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);

  const isMaterial = pathname === base;

  // Lock body scroll while the drawer is open.
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  // Escape closes and refocuses the trigger; Tab is trapped inside the drawer.
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        hamburgerRef.current?.focus();
        return;
      }
      if (e.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = Array.from(panel.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"));
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, close]);

  // Move focus to the first nav link when the drawer opens.
  useEffect(() => {
    if (!open) return;
    const first = panelRef.current?.querySelector<HTMLElement>("a");
    first?.focus();
  }, [open]);

  const percent = progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 0;

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col">
      {/* Top bar */}
      <header className="flex items-center gap-3 h-14 px-4 border-b border-border bg-surface flex-shrink-0">
        <button
          ref={hamburgerRef}
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="course-hub-drawer"
          aria-label={t("openMenu")}
          className="p-2 -ms-2 rounded-lg hover:bg-surface-muted transition-colors lg:hidden"
        >
          <Menu className="w-5 h-5 text-text" />
        </button>

        <Link
          href={`/courses/${course.slug}`}
          className="hidden sm:flex items-center gap-2 text-sm text-text-muted hover:text-text transition-colors"
        >
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
          <span className="hidden md:inline">{t("backToCourse")}</span>
        </Link>

        <h1 className="flex-1 min-w-0 text-sm font-semibold text-text truncate">{course.title}</h1>

        <div className="hidden sm:flex items-center gap-2 text-xs text-text-muted">
          <span>
            {progress.completed}/{progress.total}
          </span>
          <div className="w-24 h-1.5 bg-surface-muted rounded-full overflow-hidden">
            <div className="h-full bg-accent rounded-full transition-all duration-300" style={{ width: `${percent}%` }} />
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Desktop sidebar */}
        <aside className="hidden lg:block w-64 shrink-0 bg-surface border-e border-border overflow-y-auto">
          <CourseHubSidebar course={course} progress={progress} />
        </aside>

        {/* Main panel */}
        <main className="flex-1 min-w-0 overflow-y-auto">
          {children}
        </main>

        {/* Right context panel (course outline quick links) */}
        {!isMaterial && (
          <aside className="hidden xl:block w-72 shrink-0 bg-surface border-s border-border overflow-y-auto">
            <div className="p-4 border-b border-border">
              <h2 className="font-semibold text-text text-sm">{t("quickLinksTitle")}</h2>
            </div>
            <div className="divide-y divide-border">
              {modules.map((mod, idx) => (
                <div key={mod.id}>
                  <div className="px-4 py-3">
                    <p className="text-sm font-medium text-text truncate">
                      {t("moduleProgress", { number: idx + 1 })}: {mod.title}
                    </p>
                  </div>
                  <div className="pb-3">
                    {mod.lessons.map((lesson) => (
                      <Link
                        key={lesson.id}
                        href={`${base}?lesson=${lesson.id}`}
                        className="flex items-center gap-2 px-4 py-1.5 hover:bg-surface-muted transition-colors"
                      >
                        {lesson.completed ? (
                          <CheckCircle className="w-3.5 h-3.5 text-accent flex-shrink-0" aria-hidden="true" />
                        ) : (
                          <Play className="w-3.5 h-3.5 text-text-muted flex-shrink-0" aria-hidden="true" />
                        )}
                        <span className="text-sm text-text-muted truncate">{lesson.title}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>

      {/* Mobile slide-out drawer */}
      <div
        id="course-hub-drawer"
        className={cn("fixed inset-0 z-50 lg:hidden", !open && "pointer-events-none")}
        aria-hidden={!open}
        inert={!open}
      >
        <div
          className={cn("absolute inset-0 bg-black/40 transition-opacity duration-200", open ? "opacity-100" : "opacity-0")}
          onClick={close}
          aria-hidden="true"
        />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label={t("sidebarTitle")}
          className={cn(
            "absolute inset-y-0 start-0 w-80 max-w-[85vw] bg-surface border-e border-border shadow-xl overflow-y-auto transition-transform duration-200 ease-in-out",
            open ? "translate-x-0" : "-translate-x-full rtl:translate-x-full"
          )}
        >
          <div className="flex items-center justify-between h-14 px-4 border-b border-border">
            <span className="text-sm font-semibold text-text truncate">{course.title}</span>
            <button
              type="button"
              onClick={close}
              aria-label={t("closeMenu")}
              className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
            >
              <X className="w-5 h-5 text-text" />
            </button>
          </div>
          <CourseHubSidebar course={course} progress={progress} onNavigate={close} />
        </div>
      </div>
    </div>
  );
}
