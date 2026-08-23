"use client";

import { useTranslations } from "next-intl";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("errorPage");

  const isConnectionError =
    error.message?.includes("database") ||
    error.message?.includes("connect") ||
    error.message?.includes("ECONNREFUSED");

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="text-center max-w-md mx-auto">
        {/* EdTech themed icon */}
        <div className="relative w-20 h-20 mx-auto mb-6">
          <div className="absolute inset-0 rounded-full bg-error/10 animate-pulse" />
          <div className="relative w-20 h-20 rounded-full bg-error/10 flex items-center justify-center border-2 border-error/20">
            <AlertTriangle className="w-10 h-10 text-error" />
          </div>
          <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-surface border-2 border-error/30 flex items-center justify-center">
            <span className="text-xs font-bold text-error">!</span>
          </div>
        </div>

        <h1 className="text-2xl font-bold text-text mb-2">{t("title")}</h1>
        <p className="text-text-muted text-sm mb-2 leading-relaxed">
          {isConnectionError ? t("connectionError") : t("genericError")}
        </p>
        {error.digest && (
          <p className="text-xs text-text-muted/60 font-mono mb-6">Error ID: {error.digest}</p>
        )}

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={reset}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            {t("tryAgain")}
          </button>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 border border-border rounded-lg text-sm font-medium text-text-muted hover:text-text hover:border-primary/30 transition-colors"
          >
            <Home className="w-4 h-4" />
            {t("goHome")}
          </Link>
        </div>
      </div>
    </div>
  );
}
