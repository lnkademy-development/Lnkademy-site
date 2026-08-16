"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ChevronDown, Compass, TrendingUp, BookOpen, ArrowRight,
  Globe, Smartphone, BarChart3, Brain, Palette, Briefcase,
  Megaphone, Shield, Server, Database, Sparkles, Star, Award,
  Newspaper,
} from "lucide-react";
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

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Globe, Smartphone, BarChart3, Brain, Palette, Briefcase,
  Megaphone, Shield, Server, Database,
};

function getIcon(name: string | null) {
  if (!name) return BookOpen;
  return ICON_MAP[name] ?? BookOpen;
}

const POPULAR_SEARCHES = [
  { labelKey: "trendingWebDev", href: "/courses?category=web-development" },
  { labelKey: "trendingDataScience", href: "/courses?category=data-science" },
  { labelKey: "trendingAiMl", href: "/courses?category=ai-machine-learning" },
  { labelKey: "trendingDesign", href: "/courses?category=design" },
  { labelKey: "trendingMobile", href: "/courses?category=mobile-development" },
  { labelKey: "trendingBusiness", href: "/courses?category=business" },
];

const TRENDING_CATEGORIES = [
  { labelKey: "trendingAiMl", href: "/courses?category=ai-machine-learning", badgeKey: "badgeHot" },
  { labelKey: "trendingWebDev", href: "/courses?category=web-development", badgeKey: "badgePopular" },
  { labelKey: "trendingDataScience", href: "/courses?category=data-science", badgeKey: null },
  { labelKey: "trendingMobile", href: "/courses?category=mobile-development", badgeKey: null },
];

export function ExploreMegaMenu() {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const [categories, setCategories] = useState<MegaCategory[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [exploreConfig, setExploreConfig] = useState<ExploreConfig | null>(null);
  const [diplomasEnabled, setDiplomasEnabled] = useState(true);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const openMenu = useCallback(() => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    loadCategories();
    setOpen(true);
  }, [loadCategories]);

  const closeMenu = useCallback(() => {
    closeTimeoutRef.current = setTimeout(() => {
      setOpen(false);
    }, 150);
  }, []);

  const cancelClose = useCallback(() => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  }, []);

  const toggleMenu = useCallback(() => {
    if (open) setOpen(false);
    else openMenu();
  }, [open, openMenu]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setOpen(false);
      triggerRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        panelRef.current &&
        !panelRef.current.contains(e.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    };
  }, []);

  if (exploreConfig !== null && !exploreConfig.enabled) return null;

  const hidden = exploreConfig?.hidden ?? [];
  const pinned = exploreConfig?.pinned ?? [];

  const visibleCategories = categories.filter((cat) => !hidden.includes(cat.slug));
  const pinnedCategories = pinned
    .map((slug) => visibleCategories.find((cat) => cat.slug === slug))
    .filter((cat): cat is MegaCategory => Boolean(cat));
  const otherCategories = visibleCategories.filter((cat) => !pinned.includes(cat.slug));
  const displayCategories = [...pinnedCategories, ...otherCategories];

  const visibleTrending = TRENDING_CATEGORIES.filter((cat) => {
    const slug = cat.href.split("category=")[1] ?? "";
    return !hidden.includes(slug);
  });

  return (
    <div
      className="relative"
      onMouseEnter={openMenu}
      onMouseLeave={closeMenu}
    >
      <button
        ref={triggerRef}
        onClick={toggleMenu}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleMenu();
          }
        }}
        aria-expanded={open}
        aria-haspopup="true"
        className="flex items-center gap-1.5 text-sm font-semibold text-text hover:text-primary transition-colors py-2"
      >
        <Compass className="w-4 h-4" />
        {t("explore")}
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          ref={panelRef}
          role="menu"
          aria-label={t("explore")}
          onKeyDown={handleKeyDown}
          onMouseEnter={cancelClose}
          onMouseLeave={closeMenu}
          className="absolute top-full left-1/2 -translate-x-1/2 mt-0 w-[740px] bg-surface border border-border rounded-b-xl shadow-xl z-50 py-6 px-6 animate-in fade-in slide-in-from-top-2 duration-150"
        >
          {/* ─── Featured Diplomas band ─────────────────────── */}
          {diplomasEnabled && (
            <Link
              href="/diplomas"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="mb-5 flex items-center justify-between rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 hover:bg-primary/10 transition-colors group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Award className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-text">{t("diplomas")}</p>
                  <p className="text-xs text-text-muted">{t("diplomasTagline")}</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-primary" />
            </Link>
          )}

          {/* ─── Trending strip ─────────────────────────── */}
          <div className="mb-5 pb-4 border-b border-border">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="w-4 h-4 text-primary" />
              <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                {t("trendingCategories")}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {visibleTrending.map((cat) => (
                <Link
                  key={cat.labelKey}
                  href={cat.href}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary/5 rounded-full text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
                >
                  <Sparkles className="w-3 h-3" />
                  {t(cat.labelKey)}
                  {cat.badgeKey && (
                    <span className="text-[10px] px-1 py-0.5 bg-primary/10 rounded-full">
                      {t(cat.badgeKey)}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </div>

          {/* ─── Categories grid ────────────────────────── */}
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-3">
              <Compass className="w-4 h-4 text-primary" />
              <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                {t("allCategories")}
              </span>
            </div>

            {categories.length === 0 ? (
              <p className="text-sm text-text-muted py-4 text-center">
                {loaded ? t("noCategories") : t("loading")}
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-1">
                {displayCategories.map((cat) => {
                  const Icon = getIcon(cat.icon);
                  return (
                    <Link
                      key={cat.id}
                      href={`/courses?category=${cat.slug}`}
                      role="menuitem"
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-text hover:bg-primary/5 hover:text-primary transition-colors group"
                    >
                      <Icon className="w-4 h-4 text-text-muted group-hover:text-primary flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <span className="font-medium truncate block">{cat.name}</span>
                          <span className="text-[11px] text-text-muted">
                            {t("coursesCount", { count: cat._count.courses })}
                          </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* ─── Bottom row ─────────────────────────────── */}
          <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
            <div className="flex items-center gap-4 text-xs text-text-muted">
              <span className="flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5" />
                {t("discoverCourses")}
              </span>
              <Link
                href="/blog"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted hover:text-primary transition-colors"
              >
                <Newspaper className="w-3.5 h-3.5" />
                {t("blog")}
              </Link>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/courses"
                role="menuitem"
                onClick={() => setOpen(false)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  diplomasEnabled
                    ? "border border-primary/30 text-primary hover:bg-primary/5"
                    : "bg-primary text-white hover:bg-primary-dark"
                }`}
              >
                <BookOpen className="w-4 h-4" />
                {t("viewAllCourses")}
              </Link>
              {diplomasEnabled && (
                <Link
                  href="/diplomas"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors"
                >
                  <Award className="w-4 h-4" />
                  {t("viewAllDiplomas")}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
