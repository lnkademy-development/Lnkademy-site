"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Sidebar } from "./sidebar";
import { cn } from "@/lib/utils";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);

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
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")
      );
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

  return (
    <div className="flex min-h-[calc(100vh-4rem)]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-surface border-e border-border self-start sticky top-16 max-h-[calc(100vh-4rem)] overflow-y-auto">
        <Sidebar />
      </aside>

      {/* Mobile column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden sticky top-16 z-40 flex items-center justify-between gap-2 h-14 px-4 border-b border-border bg-surface">
          <button
            ref={hamburgerRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="dashboard-drawer"
            aria-label={t("menu")}
            className="p-2 -ms-2 rounded-lg hover:bg-surface-muted transition-colors"
          >
            <Menu className="w-5 h-5 text-text" />
          </button>
          <span className="text-sm font-semibold text-text truncate">{t("dashboard")}</span>
          <span className="w-9" aria-hidden="true" />
        </header>

        <main className="flex-1">{children}</main>
      </div>

      {/* Mobile slide-out drawer */}
      <div
        id="dashboard-drawer"
        className={cn("fixed inset-0 z-50 lg:hidden", !open && "pointer-events-none")}
        aria-hidden={!open}
        inert={!open}
      >
        <div
          className={cn(
            "absolute inset-0 bg-black/40 transition-opacity duration-200",
            open ? "opacity-100" : "opacity-0"
          )}
          onClick={close}
          aria-hidden="true"
        />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label={t("menu")}
          className={cn(
            "absolute inset-y-0 start-0 w-80 max-w-[85vw] bg-surface border-e border-border shadow-xl overflow-y-auto transition-transform duration-200 ease-in-out",
            open ? "translate-x-0" : "-translate-x-full rtl:translate-x-full"
          )}
        >
          <div className="flex items-center justify-between h-14 px-4 border-b border-border">
            <span className="text-sm font-semibold text-text">{t("dashboard")}</span>
            <button
              type="button"
              onClick={close}
              aria-label={t("close")}
              className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
            >
              <X className="w-5 h-5 text-text" />
            </button>
          </div>
          <Sidebar onNavigate={close} />
        </div>
      </div>
    </div>
  );
}
