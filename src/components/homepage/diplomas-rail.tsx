"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DiplomaCard, type DiplomaCardData } from "@/components/diplomas/diploma-card";

type Tone = "light" | "dark";

export function DiplomasRail({
  title,
  subtitle,
  diplomas,
  viewAllHref,
  accentLeft,
  limit = 4,
  tone = "dark",
}: {
  title: string;
  subtitle?: string;
  diplomas: DiplomaCardData[];
  viewAllHref?: string;
  accentLeft?: boolean;
  limit?: number;
  tone?: Tone;
}) {
  const t = useTranslations();
  if (diplomas.length === 0) return null;

  const headingClass = tone === "light" ? "text-white" : "text-text";
  const linkClass = tone === "light" ? "text-white/90 hover:text-white" : "text-primary hover:text-primary/80";

  return (
    <section className="py-10">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            {accentLeft && <span className="w-1 h-7 rounded-full bg-accent flex-shrink-0" />}
            <div>
              <h2 className={`text-2xl font-bold ${headingClass}`}>{title}</h2>
              {subtitle && (
                <p className={`text-sm mt-1 ${tone === "light" ? "text-white/75" : "text-text-muted"}`}>
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {viewAllHref && (
            <Link
              href={viewAllHref}
              className={`flex items-center gap-1 text-sm font-medium ${linkClass}`}
            >
              {t('common.viewAll')} <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {diplomas.slice(0, limit).map((diploma) => (
            <DiplomaCard key={diploma.id} diploma={diploma} />
          ))}
        </div>
      </div>
    </section>
  );
}
