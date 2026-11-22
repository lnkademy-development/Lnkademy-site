"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import {
  X,
  Compass,
  ChevronDown,
  LogOut,
  LayoutDashboard,
  User,
  CircleUser,
  Award,
  Newspaper,
  Languages,
  Moon,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { applyLocale, writeLocaleCookie } from "@/lib/locale";
import { getCategories } from "@/actions/category";
import { getExploreConfig } from "@/actions/nav-config";
import { getFeatureFlagStatus } from "@/actions/feature-flags";
import type { ExploreConfig } from "@/lib/validations/nav-config";

interface MegaCategory {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  _count: { courses: number };
}

interface MobileMenuProps {
  open: boolean;
  onClose: () => void;
  session: { user: { name?: string | null; email?: string | null } } | null;
  onSignOut: () => void;
  profileHref?: string;
}

export function MobileMenu({
  open,
  onClose,
  session,
  onSignOut,
  profileHref = "/dashboard",
}: MobileMenuProps) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const [exploreOpen, setExploreOpen] = useState(false);
  const [categories, setCategories] = useState<MegaCategory[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [exploreConfig, setExploreConfig] = useState<ExploreConfig | null>(null);
  const [diplomasEnabled, setDiplomasEnabled] = useState(true);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    getExploreConfig()
      .then(setExploreConfig)
      .catch(() => {});
    getFeatureFlagStatus("diplomas")
      .then(setDiplomasEnabled)
      .catch(() => {});
  }, []);

  const loadCategories = useCallback(async () => {
    if (loaded) return;
    try {
      const cats = await getCategories();
      setCategories(cats);
      setLoaded(true);
    } catch {
      // Silent fail
    }
  }, [loaded]);

  const toggleExplore = useCallback(() => {
    if (!exploreOpen) loadCategories();
    setExploreOpen(!exploreOpen);
  }, [exploreOpen, loadCategories]);

  const switchLocale = useCallback(
    (target: string) => {
      writeLocaleCookie(target);
      onClose();
      window.location.assign(applyLocale(pathname, target) + window.location.search);
    },
    [pathname, onClose]
  );

  // Focus trap
  useEffect(() => {
    if (open) {
      closeButtonRef.current?.focus();
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  const exploreEnabled = exploreConfig === null || exploreConfig.enabled;
  const hidden = exploreConfig?.hidden ?? [];
  const pinned = exploreConfig?.pinned ?? [];
  const visibleCategories = categories.filter((cat) => !hidden.includes(cat.slug));
  const pinnedCategories = pinned
    .map((slug) => visibleCategories.find((cat) => cat.slug === slug))
    .filter((cat): cat is MegaCategory => Boolean(cat));
  const displayCategories = [...pinnedCategories, ...visibleCategories.filter((cat) => !pinned.includes(cat.slug))];

  return (
    <div className="fixed inset-0 z-[60] md:hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel */}
      <div
        ref={panelRef}
        className="absolute inset-y-0 start-0 w-80 max-w-[85vw] bg-surface border-e border-border shadow-xl overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 h-14 border-b border-border">
          <Link href="/" onClick={onClose} className="flex items-center gap-2">
            <Image
              src="/lnkademy-logo.png"
              alt="LNKADEMY"
              width={28}
              height={28}
              className="rounded-lg"
            />
            <span className="text-lg font-bold text-primary">LNKADEMY</span>
          </Link>
          <button
            ref={closeButtonRef}
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
            aria-label={t("close")}
          >
            <X className="w-5 h-5 text-text" />
          </button>
        </div>

        <nav className="py-2">
          {/* Explore / Categories accordion */}
          {exploreEnabled ? (
            <div>
            <button
              onClick={toggleExplore}
              className="flex items-center justify-between w-full px-4 py-3 text-sm font-medium text-text hover:bg-surface-muted transition-colors"
            >
                <span className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-text-muted" />
                  {t("explore")}
                </span>
              <ChevronDown
                className={`w-4 h-4 text-text-muted transition-transform duration-200 ${
                  exploreOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {exploreOpen && (
              <div className="pb-2">
                {categories.length === 0 ? (
                  <p className="px-8 py-2 text-xs text-text-muted">
                    {loaded ? t("noCategories") : t("loading")}
                  </p>
                ) : (
                  <div className="space-y-0.5">
                    {displayCategories.map((cat) => (
                      <Link
                        key={cat.id}
                        href={`/courses?category=${cat.slug}`}
                        onClick={onClose}
                        className="flex items-center justify-between px-8 py-2 text-sm text-text-muted hover:text-primary hover:bg-primary/5 transition-colors"
                      >
                        <span>{cat.name}</span>
                        <span className="text-xs text-text-muted">
                          {cat._count.courses}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
                <Link
                  href="/courses"
                  onClick={onClose}
                  className="block px-8 py-2 text-sm font-medium text-primary hover:text-primary/80 transition-colors"
                >
                  {t("allCourses")} →
                </Link>
              </div>
            )}
          </div>
          ) : (
            <Link
              href="/courses"
              onClick={onClose}
              className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-text hover:bg-surface-muted transition-colors"
            >
              <Compass className="w-4 h-4 text-text-muted" />
              {t("allCourses")}
            </Link>
          )}

          {diplomasEnabled && (
            <Link
              href="/diplomas"
              onClick={onClose}
              className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-text hover:bg-surface-muted transition-colors"
            >
              <Award className="w-4 h-4 text-text-muted" />
              {t("diplomas")}
            </Link>
          )}

          <Link
            href="/blog"
            onClick={onClose}
            className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-text hover:bg-surface-muted transition-colors"
          >
            <Newspaper className="w-4 h-4 text-text-muted" />
            {t("blog")}
          </Link>

          <div className="px-4 py-3 flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-medium text-text">
              <Languages className="w-4 h-4 text-text-muted" />
              {t("language")}
            </span>
            <div className="flex items-center gap-1">
              {["en", "ar"].map((code) => (
                <button
                  key={code}
                  onClick={() => switchLocale(code)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    locale === code
                      ? "bg-primary text-white"
                      : "text-text-muted hover:bg-surface-muted"
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="px-4 py-3 flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-medium text-text">
              <Moon className="w-4 h-4 text-text-muted" />
              {t("theme")}
            </span>
            <ThemeToggle />
          </div>

          {/* Divider */}
          <div className="my-2 border-t border-border" />

          {/* Auth section */}
          {session ? (
            <>
              <div className="px-4 py-2">
                <p className="text-sm font-medium text-text">
                  {session.user.name}
                </p>
                <p className="text-xs text-text-muted">
                  {session.user.email}
                </p>
              </div>
              <Link
                href={profileHref}
                onClick={onClose}
                className="flex items-center gap-2 px-4 py-3 text-sm text-text hover:bg-surface-muted transition-colors"
              >
                <CircleUser className="w-4 h-4 text-text-muted" />
                {t("profile")}
              </Link>
              <Link
                href="/dashboard"
                onClick={onClose}
                className="flex items-center gap-2 px-4 py-3 text-sm text-text hover:bg-surface-muted transition-colors"
              >
                <LayoutDashboard className="w-4 h-4 text-text-muted" />
                {t("dashboard")}
              </Link>
              <Link
                href="/dashboard/wallet"
                onClick={onClose}
                className="flex items-center gap-2 px-4 py-3 text-sm text-text hover:bg-surface-muted transition-colors"
              >
                <User className="w-4 h-4 text-text-muted" />
                {t("wallet")}
              </Link>
              <button
                onClick={() => {
                  onClose();
                  onSignOut();
                }}
                className="flex items-center gap-2 w-full px-4 py-3 text-sm text-error hover:bg-surface-muted transition-colors"
              >
                <LogOut className="w-4 h-4" />
                {t("signOut")}
              </button>
            </>
          ) : (
            <div className="px-4 py-3 space-y-2">
              <Link
                href="/sign-in"
                onClick={onClose}
                className="block w-full text-center px-4 py-2.5 text-sm font-medium text-text border border-border rounded-lg hover:bg-surface-muted transition-colors"
              >
                {t("signIn")}
              </Link>
              <Link
                href="/sign-up"
                onClick={onClose}
                className="block w-full text-center px-4 py-2.5 text-sm font-medium text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors"
              >
                {t("getStarted")}
              </Link>
            </div>
          )}
        </nav>
      </div>
    </div>
  );
}
