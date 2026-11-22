"use client";

import { useEffect } from "react";
import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";

const STORAGE_KEY = "lnkademy-theme";

/**
 * Light/Dark mode switch.
 *
 * The `.dark` class on <html> is the single source of truth (set before paint
 * by the script in the locale layout). Icons are swapped with CSS via the
 * `dark:` variant so the button is hydration-safe and reflects the theme
 * immediately, including on the very first render.
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const t = useTranslations("nav");

  // Keep other tabs in sync when the theme changes elsewhere.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      const root = document.documentElement;
      const dark = event.newValue === "dark";
      root.classList.toggle("dark", dark);
      root.style.colorScheme = dark ? "dark" : "light";
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const toggleTheme = () => {
    const root = document.documentElement;
    const dark = !root.classList.contains("dark");
    root.classList.toggle("dark", dark);
    root.style.colorScheme = dark ? "dark" : "light";
    try {
      localStorage.setItem(STORAGE_KEY, dark ? "dark" : "light");
    } catch {
      // Storage can be blocked (private mode / disabled cookies); the theme
      // still applies for the current page view.
    }
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={t("toggleTheme")}
      title={t("toggleTheme")}
      className={`inline-flex items-center justify-center p-2 rounded-lg text-text-muted hover:text-text hover:bg-surface-muted transition-colors ${className}`}
    >
      <Moon className="w-5 h-5 dark:hidden" aria-hidden="true" />
      <Sun className="hidden w-5 h-5 dark:block" aria-hidden="true" />
    </button>
  );
}
