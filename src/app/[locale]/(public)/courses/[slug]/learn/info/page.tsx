import { notFound } from "next/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { getTranslations } from "next-intl/server";
import { CheckCircle, Clock, GraduationCap, Languages, Star, Users, Tag } from "lucide-react";
import { loadLearnCourse } from "@/lib/learn-course";

interface InfoPageProps {
  params: Promise<{ slug: string }>;
}

export default async function InfoPage({ params }: InfoPageProps) {
  const { slug } = await params;
  const t = await getTranslations("course.hub");
  const tc = await getTranslations("course");
  const tf = await getTranslations("catalog.filters");

  let data;
  try {
    data = await loadLearnCourse(slug);
  } catch {
    notFound();
  }

  const { course } = data;

  const langLabel = course.language === "EN" ? tc("languageEnglish") : tc("languageArabic");
  const levelLabel =
    course.level === "BEGINNER" ? tf("beginner") : course.level === "INTERMEDIATE" ? tf("intermediate") : tf("advanced");

  const totalLessons = data.modules.reduce((sum, m) => sum + m.lessons.length, 0);

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto p-6 space-y-6">
        <header>
          <h1 className="text-2xl font-bold text-text">{t("sectionInfoTitle")}</h1>
          <p className="text-sm text-text-muted mt-1">{t("sectionInfoSubtitle")}</p>
        </header>

        <section aria-labelledby="info-description-heading">
          <h2 id="info-description-heading" className="text-lg font-bold text-text mb-3">
            {t("description")}
          </h2>
          <div className="bg-surface border border-border rounded-xl p-6">
            <p className="text-sm text-text whitespace-pre-wrap leading-relaxed">{course.description}</p>
          </div>
        </section>

        {course.learningOutcomes.length > 0 && (
          <section aria-labelledby="info-outcomes-heading">
            <h2 id="info-outcomes-heading" className="text-lg font-bold text-text mb-3">
              {t("learningOutcomes")}
            </h2>
            <ul className="bg-surface border border-border rounded-xl p-6 space-y-2.5">
              {course.learningOutcomes.length === 0 ? (
                <li>
                  <EmptyState
                    compact
                    title={t("emptyStates.noOutcomes")}
                    description={t("emptyStates.noOutcomesHint")}
                  />
                </li>
              ) : null}
              {course.learningOutcomes.map((outcome, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-text">
                  <CheckCircle className="w-4 h-4 text-accent flex-shrink-0 mt-0.5" aria-hidden="true" />
                  {outcome}
                </li>
              ))}
            </ul>
          </section>
        )}

        {course.prerequisites.trim() && (
          <section aria-labelledby="info-prereq-heading">
            <h2 id="info-prereq-heading" className="text-lg font-bold text-text mb-3">
              {t("prerequisites")}
            </h2>
            <div className="bg-surface border border-border rounded-xl p-6">
              <p className="text-sm text-text whitespace-pre-wrap leading-relaxed">{course.prerequisites}</p>
            </div>
          </section>
        )}

        {course.targetAudience.trim() && (
          <section aria-labelledby="info-audience-heading">
            <h2 id="info-audience-heading" className="text-lg font-bold text-text mb-3">
              {t("targetAudience")}
            </h2>
            <div className="bg-surface border border-border rounded-xl p-6">
              <p className="text-sm text-text whitespace-pre-wrap leading-relaxed">{course.targetAudience}</p>
            </div>
          </section>
        )}

        <section aria-labelledby="info-details-heading">
          <h2 id="info-details-heading" className="text-lg font-bold text-text mb-3">
            {t("courseMeta")}
          </h2>
          <dl className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <div className="bg-surface border border-border rounded-xl p-4 flex items-center gap-3">
              <GraduationCap className="w-5 h-5 text-primary flex-shrink-0" aria-hidden="true" />
              <div>
                <dt className="text-xs text-text-muted">{tc("includesLevel")}</dt>
                <dd className="text-sm font-semibold text-text">{levelLabel}</dd>
              </div>
            </div>
            <div className="bg-surface border border-border rounded-xl p-4 flex items-center gap-3">
              <Languages className="w-5 h-5 text-primary flex-shrink-0" aria-hidden="true" />
              <div>
                <dt className="text-xs text-text-muted">{tc("includesLanguage")}</dt>
                <dd className="text-sm font-semibold text-text">{langLabel}</dd>
              </div>
            </div>
            {course.estimatedHours !== null && (
              <div className="bg-surface border border-border rounded-xl p-4 flex items-center gap-3">
                <Clock className="w-5 h-5 text-primary flex-shrink-0" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-text-muted">{tc("includesEstimatedHours")}</dt>
                  <dd className="text-sm font-semibold text-text">{tc("estimatedHours", { count: course.estimatedHours })}</dd>
                </div>
              </div>
            )}
            <div className="bg-surface border border-border rounded-xl p-4 flex items-center gap-3">
              <Users className="w-5 h-5 text-primary flex-shrink-0" aria-hidden="true" />
              <div>
                <dt className="text-xs text-text-muted">{tc("includesLessons")}</dt>
                <dd className="text-sm font-semibold text-text">
                  {tc("lessonCount", { count: totalLessons })}
                </dd>
              </div>
            </div>
            <div className="bg-surface border border-border rounded-xl p-4 flex items-center gap-3">
              <Star className="w-5 h-5 text-primary flex-shrink-0" aria-hidden="true" />
              <div>
                <dt className="text-xs text-text-muted">{tc("studentsCount", { count: course.enrolledCount })}</dt>
                <dd className="text-sm font-semibold text-text">
                  {course.averageRating > 0 ? `${course.averageRating.toFixed(1)}/5` : tc("noReviews")}
                </dd>
              </div>
            </div>
            <div className="bg-surface border border-border rounded-xl p-4 flex items-center gap-3">
              <Tag className="w-5 h-5 text-primary flex-shrink-0" aria-hidden="true" />
              <div>
                <dt className="text-xs text-text-muted">{t("modulesLabel")}</dt>
                <dd className="text-sm font-semibold text-text">
                  {t("moduleCount", { count: data.modules.length })}
                </dd>
              </div>
            </div>
          </dl>
        </section>

        <section aria-labelledby="info-instructor-heading">
          <h2 id="info-instructor-heading" className="text-lg font-bold text-text mb-3">
            {t("instructor")}
          </h2>
          <div className="bg-surface border border-border rounded-xl p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <span className="text-lg font-bold text-primary">
                {(course.instructor.name ?? course.instructor.username ?? "?").charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-text truncate">{course.instructor.name}</p>
              <p className="text-xs text-text-muted truncate">@{course.instructor.username}</p>
            </div>
          </div>
        </section>

        {course.tags.length > 0 && (
          <section aria-labelledby="info-tags-heading">
            <h2 id="info-tags-heading" className="text-lg font-bold text-text mb-3">
              {tc("tags")}
            </h2>
            <div className="flex flex-wrap gap-2">
              {course.tags.length === 0 ? (
                <EmptyState compact title={tc("emptyStates.noTags")} />
              ) : null}
              {course.tags.map((tag) => (
                <span key={tag} className="px-3 py-1 bg-surface border border-border rounded-full text-xs text-text-muted">
                  {tag}
                </span>
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="info-syllabus-heading">
          <h2 id="info-syllabus-heading" className="text-lg font-bold text-text mb-3">
            {tc("syllabus")}
          </h2>
          <div className="bg-surface border border-border rounded-xl divide-y divide-border">
            {data.modules.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title={t("emptyStates.noSyllabus")}
                  description={t("emptyStates.noSyllabusHint")}
                />
              </div>
            ) : null}
            {data.modules.map((mod, idx) => (
              <div key={mod.id} className="p-5">
                <p className="text-sm font-semibold text-text mb-2">
                  {t("moduleProgress", { number: idx + 1 })}: {mod.title}
                </p>
                <ul className="space-y-1.5">
                  {mod.lessons.map((lesson) => (
                    <li key={lesson.id} className="flex items-center gap-2 text-sm text-text-muted">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary/40 flex-shrink-0" aria-hidden="true" />
                      {lesson.title}
                      {lesson.videoDurationSec ? ` · ${Math.ceil(lesson.videoDurationSec / 60)} min` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
