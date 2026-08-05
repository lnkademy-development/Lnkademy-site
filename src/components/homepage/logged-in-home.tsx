"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { Search, ArrowRight, BookOpen, Trophy, Sparkles } from "lucide-react";
import { SectionRenderer } from "./section-renderer";
import type { HomepageData } from "@/actions/homepage";
import type { StudentRecommendations } from "@/actions/homepage";

interface LoggedInHomeProps {
  data: HomepageData;
  recommendations: StudentRecommendations;
  userId: string;
}

export function LoggedInHome({ data, recommendations }: LoggedInHomeProps) {
  const t = useTranslations();
  const th = useTranslations('homepage');
  const tl = useTranslations('homepage.loggedIn');
  const hasContinueLearning = recommendations.continueLearning.length > 0;
  const hasRecs = recommendations.personalizedRecs.length > 0;

  return (
    <div>
      {/* Hello bar */}
      <section className="bg-gradient-to-br from-primary to-primary-dark text-white py-12 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-3xl md:text-4xl font-bold">{tl('greeting')}</h1>
            <span className="w-2 h-2 rounded-full bg-accent" />
          </div>
          <p className="text-lg text-white/80 mb-6">
            {tl('greetingSubtitle')}
          </p>
          <Link
            href="/courses"
            className="inline-flex items-center gap-2 px-6 py-3 bg-white text-primary rounded-lg font-semibold hover:bg-white/90 transition-colors"
          >
            <Search className="w-5 h-5" />
            {tl('browseCourses')}
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-6 py-8 space-y-12">
        {/* Continue Learning */}
        {hasContinueLearning && (
          <section>
            <div className="flex items-center gap-2 mb-5">
              <BookOpen className="w-5 h-5 text-primary" />
              <h2 className="text-xl font-bold">{tl('continueLearning')}</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {recommendations.continueLearning.slice(0, 3).map((course) => (
                <Link
                  key={course.courseId}
                  href={`/courses/${course.courseSlug}/learn`}
                  className="group bg-surface-muted rounded-xl overflow-hidden border border-border hover:border-primary/30 transition-all relative"
                >
                  <div className="absolute top-0 left-0 right-0 h-0.5 bg-accent scale-x-0 group-hover:scale-x-100 transition-transform duration-200 origin-center" />
                  <div className="aspect-video bg-surface-muted relative overflow-hidden">
                    {course.thumbnailUrl ? (
                      <img
                        src={course.thumbnailUrl}
                        alt={course.courseTitle}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-text-muted">
                        <BookOpen className="w-8 h-8" />
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-semibold text-sm line-clamp-2 mb-2 text-text">
                      {course.courseTitle}
                    </h3>
                    <div className="w-full bg-border rounded-full h-2">
                      <div
                        className="bg-accent h-2 rounded-full transition-all"
                        style={{ width: `${course.progressPercent}%` }}
                      />
                    </div>
                    <p className="text-xs text-text-muted mt-1">
                      {tl('completeLabel', { percent: Math.round(course.progressPercent) })}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
            {recommendations.continueLearning.length > 3 && (
              <div className="mt-4 text-center">
                <Link
                  href="/dashboard/enrollments"
                  className="text-sm font-medium text-primary hover:underline"
                >
                  {tl('viewAllCourses')} →
                </Link>
              </div>
            )}
          </section>
        )}

        {/* Personalized Recommendations */}
        {hasRecs && (
          <section>
            <div className="flex items-center gap-2 mb-5">
              <Sparkles className="w-5 h-5 text-primary" />
              <h2 className="text-xl font-bold">{tl('recommendedForYou')}</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {recommendations.personalizedRecs.slice(0, 4).map((course) => (
                <Link
                  key={course.id}
                  href={`/courses/${course.slug}`}
                  className="group bg-surface-muted rounded-xl overflow-hidden border border-border hover:border-primary/30 transition-all relative"
                >
                  <div className="absolute top-0 left-0 right-0 h-0.5 bg-accent scale-x-0 group-hover:scale-x-100 transition-transform duration-200 origin-center" />
                  <div className="aspect-video bg-surface-muted relative overflow-hidden">
                    {course.thumbnailUrl ? (
                      <img
                        src={course.thumbnailUrl}
                        alt={course.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-text-muted">
                        <BookOpen className="w-8 h-8" />
                      </div>
                    )}
                  </div>
                  <div className="p-4 space-y-1.5">
                    <h3 className="font-semibold text-sm line-clamp-2 text-text">
                      {course.title}
                    </h3>
                    <p className="text-xs text-text-muted">
                      {course.instructor.name}
                    </p>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="flex items-center gap-1">
                        <Trophy className="w-3 h-3 text-amber-500" />
                        {Number(course.averageRating).toFixed(1)}
                      </span>
                      <span className="text-text-muted">
                        {t('course.studentsEnrolled', { count: course.enrolledCount })}
                      </span>
                    </div>
                    <p className="font-bold text-sm text-primary">
                      {Number(course.price) > 0 ? `${Number(course.price).toLocaleString()} EGP` : t('course.free')}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Value Proposition (shown below personalized content) */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-surface-muted rounded-xl p-6 text-center border border-border">
            <Trophy className="w-10 h-10 text-primary mx-auto mb-3" />
            <h3 className="font-bold mb-2 text-text">{tl('featureCertificateTitle')}</h3>
            <p className="text-sm text-text-muted">
              {tl('featureCertificateDesc')}
            </p>
          </div>
          <div className="bg-surface-muted rounded-xl p-6 text-center border border-border">
            <Sparkles className="w-10 h-10 text-primary mx-auto mb-3" />
            <h3 className="font-bold mb-2 text-text">{tl('featureAiTitle')}</h3>
            <p className="text-sm text-text-muted">
              {tl('featureAiDesc')}
            </p>
          </div>
          <div className="bg-surface-muted rounded-xl p-6 text-center border border-border">
            <BookOpen className="w-10 h-10 text-primary mx-auto mb-3" />
            <h3 className="font-bold mb-2 text-text">{tl('featurePeerTitle')}</h3>
            <p className="text-sm text-text-muted">
              {tl('featurePeerDesc')}
            </p>
          </div>
        </section>
      </div>

      {/* CMS-driven sections (trending, new releases, instructors, etc.) */}
      <SectionRenderer sections={data.sections} data={data} />
    </div>
  );
}
