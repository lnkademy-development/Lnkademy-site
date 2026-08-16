"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, Check, Globe } from "lucide-react";
import { applyLocale, writeLocaleCookie } from "@/lib/locale";

export function LanguageSwitcher() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node) &&
        menuRef.current &&
        !menuRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const switchLocale = useCallback(
    (target: string) => {
      writeLocaleCookie(target);
      setOpen(false);
      window.location.assign(applyLocale(pathname, target) + window.location.search);
    },
    [pathname]
  );

  const options = [
    { value: "en", label: t("languageEnglish") },
    { value: "ar", label: t("languageArabic") },
  ];

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t("language")}
        className="flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-surface-muted transition-colors text-sm font-medium text-text"
      >
        <Globe className="w-4 h-4 text-text-muted" />
        <span className="uppercase">{locale}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-text-muted transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            ref={menuRef}
            role="menu"
            aria-label={t("language")}
            className="absolute right-0 mt-2 w-40 bg-surface rounded-lg shadow-lg border border-border z-50 py-1"
          >
            {options.map((opt) => (
              <button
                key={opt.value}
                role="menuitem"
                onClick={() => switchLocale(opt.value)}
                className={`flex items-center justify-between w-full px-4 py-2 text-sm transition-colors ${
                  locale === opt.value
                    ? "text-primary font-medium"
                    : "text-text hover:bg-surface-muted"
                }`}
              >
                {opt.label}
                {locale === opt.value && <Check className="w-4 h-4" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
