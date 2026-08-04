"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { ArrowRight, Star, BookOpen, Users, Award } from "lucide-react";

interface InstructorData {
  id: string;
  name: string;
  avatarUrl: string | null;
  domains: string[];
  totalStudents: number;
  publishedCourses: number;
  averageRating: number;
  badgePoints: number;
  badgeTitleKey: string | null;
}

export function InstructorsRail({
  title,
  subtitle,
  instructors,
  tone = "dark",
}: {
  title: string;
  subtitle?: string;
  instructors: InstructorData[];
  tone?: "light" | "dark";
}) {
  const t = useTranslations();
  if (instructors.length === 0) return null;

  const headingClass = tone === "light" ? "text-white" : "text-text";
  const linkClass = tone === "light" ? "text-white/90 hover:text-white" : "text-primary hover:text-primary/80";

  return (
    <section className="py-10">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className={`text-2xl font-bold ${headingClass}`}>{title}</h2>
            {subtitle && (
              <p className={`text-sm mt-1 ${tone === "light" ? "text-white/75" : "text-text-muted"}`}>
                {subtitle}
              </p>
            )}
          </div>
          <Link
            href="/instructors"
            className={`flex items-center gap-1 text-sm font-medium ${linkClass}`}
          >
            {t('common.viewAll')} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {instructors.map((inst) => (
            <Link
              key={inst.id}
              href={`/instructors/${inst.id}`}
              className="group bg-surface border border-border rounded-lg p-5 hover:shadow-lg transition-shadow relative"
            >
              <div className="absolute top-0 left-0 right-0 h-0.5 bg-accent scale-x-0 group-hover:scale-x-100 transition-transform duration-200 origin-center" />
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden shrink-0">
                  {inst.avatarUrl ? (
                    <img
                      src={inst.avatarUrl}
                      alt={inst.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-lg font-bold text-primary">
                      {inst.name.charAt(0)}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-text text-sm truncate group-hover:text-primary transition-colors">
                    {inst.name}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {inst.domains.length > 0 && (
                      <p className="text-xs text-text-muted truncate">
                        {inst.domains.slice(0, 2).join(" · ")}
                      </p>
                    )}
                    {inst.badgeTitleKey && (
                      <span className="inline-flex items-center gap-0.5 shrink-0 text-[10px] font-semibold text-accent bg-accent/10 rounded px-1.5 py-0.5">
                        <Award className="w-3 h-3" />
                        {t(`badge.tiers.${inst.badgeTitleKey}`)}
                      </span>
                    )}
                    {!inst.badgeTitleKey && inst.badgePoints > 0 && (
                      <span className="inline-flex items-center gap-0.5 shrink-0 text-[10px] font-semibold text-primary bg-primary/10 rounded px-1.5 py-0.5">
                        <Award className="w-3 h-3" />
                        {t('badge.points', { count: inst.badgePoints })}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs text-text-muted pt-3 border-t border-border">
                <div className="flex items-center gap-1">
                  <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                  <span className="font-medium text-text">
                    {inst.averageRating > 0
                      ? inst.averageRating.toFixed(1)
                      : t('common.new')}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <BookOpen className="w-3 h-3" />
                  {t('course.lessonCount', { count: inst.publishedCourses })}
                </div>
                <div className="flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  {inst.totalStudents}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
