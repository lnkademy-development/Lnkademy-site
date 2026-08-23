import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { MapPinOff } from "lucide-react";

export default async function NotFound() {
  const t = await getTranslations("errors.notFound");

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="text-center max-w-md mx-auto">
        <div className="relative w-20 h-20 mx-auto mb-6">
          <div className="absolute inset-0 rounded-full bg-primary/10 animate-pulse" />
          <div className="relative w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center border-2 border-primary/20">
            <MapPinOff className="w-10 h-10 text-primary" />
          </div>
        </div>

        <h1 className="text-2xl font-bold text-text mb-2">{t("title")}</h1>
        <p className="text-text-muted text-sm mb-6 leading-relaxed">
          {t("message")}
        </p>

        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
          {t("goHome")}
        </Link>
      </div>
    </div>
  );
}
