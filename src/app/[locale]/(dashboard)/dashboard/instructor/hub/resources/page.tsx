"use client";

import { useEffect, useRef, useState } from "react";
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
} from "lucide-react";
import { getHubResources, type HubResourceBrowseView } from "@/actions/hub-assistant";
import { useTranslations } from "next-intl";

const TYPE_ICONS: Record<string, typeof FileText> = {
  TEMPLATE: ClipboardList,
  DOCUMENT: FileText,
  TOOL: Wrench,
  LINK: Link2,
  VIDEO: Video,
};

export default function HubResourcesPage() {
  const t = useTranslations("instructorHub");
  const [items, setItems] = useState<HubResourceBrowseView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const highlightedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getHubResources()
      .then((d) => {
        setItems(d);
        const itemId = new URLSearchParams(window.location.search).get("item");
        if (itemId) setHighlighted(itemId);
      })
      .catch((e) => setError(String(e)));
  }, []);

  useEffect(() => {
    if (highlighted && highlightedRef.current) {
      setTimeout(() => highlightedRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 150);
    }
  }, [highlighted, items]);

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
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
