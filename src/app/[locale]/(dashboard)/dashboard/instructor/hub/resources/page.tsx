"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  FileText,
  ClipboardList,
  Wrench,
  Link2,
  Video,
  Library,
  FolderArchive,
  Music2,
  Search,
  Download,
  ExternalLink,
} from "lucide-react";
import {
  getResourceLibrary,
  trackResourceView,
  type InstructorResourceView,
  type ResourceCategoryView,
} from "@/actions/resource-library";
import { useTranslations } from "next-intl";

const TYPE_ICONS: Record<string, typeof FileText> = {
  TEMPLATE: ClipboardList,
  DOCUMENT: FileText,
  TOOL: Wrench,
  LINK: Link2,
  VIDEO: Video,
  ARCHIVE: FolderArchive,
  AUDIO: Music2,
};

export default function HubResourcesPage() {
  const t = useTranslations("instructorHub");
  const [categories, setCategories] = useState<ResourceCategoryView[]>([]);
  const [items, setItems] = useState<InstructorResourceView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const highlightedRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const viewedRef = useRef<Set<string>>(new Set());

  const load = useCallback((slug: string | null, q: string, trackViews = false) => {
    getResourceLibrary(slug ?? undefined, q || undefined)
      .then((data) => {
        setCategories(data.categories);
        setItems(data.items);
        if (trackViews) {
          for (const item of data.items) {
            if (!viewedRef.current.has(item.id)) {
              viewedRef.current.add(item.id);
              void trackResourceView(item.id).catch(() => {});
            }
          }
        }
      })
      .catch((e) => setError(String(e)));
  }, []);

  useEffect(() => {
    const itemId = new URLSearchParams(window.location.search).get("item");
    if (itemId) setHighlighted(itemId);
    load(null, "", true);
  }, [load]);

  useEffect(() => {
    if (highlighted && highlightedRef.current) {
      setTimeout(() => highlightedRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 150);
    }
  }, [highlighted, items]);

  const applyFilter = (slug: string | null) => {
    setActiveSlug(slug);
    load(slug, query);
  };

  const applySearch = () => {
    setQuery(search.trim());
    load(activeSlug, search.trim());
  };

  const refreshCounts = () => {
    setTimeout(() => load(activeSlug, query), 900);
  };

  if (error) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <AlertCircle className="w-5 h-5" />
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <Link
        href="/dashboard/instructor/hub"
        className="flex items-center gap-2 text-sm text-text-muted hover:text-text mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        {t("backToHub")}
      </Link>

      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center">
          <Library className="w-5 h-5 text-accent" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-text">{t("resources.title")}</h1>
          <p className="text-sm text-text-muted">{t("resources.subtitle")}</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            ref={searchRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") applySearch();
            }}
            placeholder={t("resources.searchPlaceholder")}
            className="w-full pl-9 pr-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
          />
        </div>
        <button
          onClick={applySearch}
          className="px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light transition-colors"
        >
          {t("resources.search")}
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        <button
          onClick={() => applyFilter(null)}
          className={`text-xs font-medium rounded-full px-3 py-1.5 border transition-colors ${
            activeSlug === null
              ? "bg-primary text-white border-primary"
              : "bg-surface border-border text-text-muted hover:border-primary/40"
          }`}
        >
          {t("resources.all")}
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => applyFilter(c.slug)}
            className={`text-xs font-medium rounded-full px-3 py-1.5 border transition-colors ${
              activeSlug === c.slug
                ? "bg-primary text-white border-primary"
                : "bg-surface border-border text-text-muted hover:border-primary/40"
            }`}
          >
            {c.name}
            <span className="ml-1 opacity-70">({c.itemCount})</span>
          </button>
        ))}
      </div>

      {!items && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      )}

      {items && items.length === 0 && (
        <p className="text-sm text-text-muted text-center py-16">{t("resources.empty")}</p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items?.map((item) => {
          const Icon = TYPE_ICONS[item.itemType] ?? FileText;
          const isHighlighted = highlighted === item.id;
          const isLink = Boolean(item.externalUrl && !item.fileUrl);
          const downloadUrl = `/api/resource-library/${item.id}/download`;
          return (
            <div
              key={item.id}
              ref={isHighlighted ? highlightedRef : undefined}
              className={`bg-surface border rounded-xl p-5 transition-all ${
                isHighlighted
                  ? "border-accent ring-2 ring-accent/30 shadow-md"
                  : "border-border hover:border-primary/40"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-accent" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h3 className="font-semibold text-text leading-snug">{item.title}</h3>
                    <span className="text-[11px] font-medium text-text-muted bg-surface-muted px-2 py-0.5 rounded-full shrink-0">
                      {t(`resources.types.${item.itemType}`)}
                    </span>
                  </div>
                  {item.categoryName && (
                    <p className="text-xs font-medium text-primary mb-1.5">{item.categoryName}</p>
                  )}
                  {item.description && (
                    <p className="text-sm text-text-muted leading-relaxed mb-3">{item.description}</p>
                  )}
                  {item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {item.tags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[11px] text-text-muted bg-surface-muted border border-border rounded-full px-2 py-0.5"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center justify-between mt-4">
                    <span className="text-[11px] text-text-muted">
                      {item.viewCount} {t("resources.views")} · {item.downloadCount}{" "}
                      {t("resources.downloads")}
                    </span>
                    {(item.fileUrl || item.externalUrl) && (
                      <a
                        href={downloadUrl}
                        target={isLink ? "_blank" : undefined}
                        rel={isLink ? "noopener noreferrer" : undefined}
                        onClick={refreshCounts}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-primary/10 text-primary rounded-lg hover:bg-primary hover:text-white transition-colors"
                      >
                        {isLink ? (
                          <ExternalLink className="w-3.5 h-3.5" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        {isLink ? t("resources.visit") : t("resources.download")}
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
