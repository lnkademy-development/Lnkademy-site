"use client";

import { useEffect, useState } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  Lock,
  Clock,
  Sparkles,
  GraduationCap,
  BookOpen,
  Layers,
  CheckCircle2,
  SkipForward,
  Play,
  FileText,
  Eye,
  Compass,
  Award,
  Download,
} from "lucide-react";
import { getLearningProgram } from "@/actions/learning-center";
import { useTranslations } from "next-intl";

interface Lesson {
  id: string;
  title: string;
  type: string;
  isRequired: boolean;
  state: string;
  completed: boolean;
  skipped: boolean;
  videoDurationSec: number | null;
}

interface Module {
  id: string;
  title: string;
  isExemptSkippable: boolean;
  exemptSkipped: boolean;
  lessons: Lesson[];
}

interface ProgramData {
  id: string;
  slug: string;
  title: string;
  description: string;
  thumbnailUrl: string | null;
  track: string;
  status: string;
  moduleCount: number;
  lessonCount: number;
  completedLessons: number;
  requiredLessons: number;
  skippedLessons: number;
  completed: boolean;
  hubCertificate: { id: string; verificationCode: string; issuedAt: string; pdfUrl: string | null } | null;
  modules: Module[];
}

type LandingResult =
  | { accessible: true; preview: boolean; track: string; program: ProgramData }
  | { accessible: false; reason: "LOCKED" | "COMING_SOON" | "NO_TRACK" };

export default function HubProgramPage() {
  const params = useParams();
  const slug = params.slug as string;
  const t = useTranslations("instructorHub");
  const [data, setData] = useState<LandingResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getLearningProgram(slug)
      .then((d) => setData(d as LandingResult))
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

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

  if (!data) return null;

  if (!data.accessible) {
    const reason = data.reason;
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Link
          href="/dashboard/instructor/hub"
          className="flex items-center gap-2 text-sm text-text-muted hover:text-text mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          {t("backToHub")}
        </Link>
        <div className="text-center py-20 bg-surface border border-border rounded-lg">
          {reason === "LOCKED" ? (
            <>
              <Lock className="w-12 h-12 text-text-muted mx-auto mb-3" />
              <h2 className="text-xl font-bold text-text mb-2">{t("programLockedTitle")}</h2>
              <p className="text-text-muted max-w-md mx-auto">{t("programLockedDesc")}</p>
            </>
          ) : reason === "COMING_SOON" ? (
            <>
              <Clock className="w-12 h-12 text-text-muted mx-auto mb-3" />
              <h2 className="text-xl font-bold text-text mb-2">{t("programComingSoonTitle")}</h2>
              <p className="text-text-muted max-w-md mx-auto">{t("programComingSoonDesc")}</p>
            </>
          ) : (
            <>
              <Compass className="w-12 h-12 text-text-muted mx-auto mb-3" />
              <h2 className="text-xl font-bold text-text mb-2">{t("trackPending")}</h2>
              <p className="text-text-muted">{t("trackPendingDesc")}</p>
            </>
          )}
        </div>
      </div>
    );
  }

  const { program, preview, track } = data;
  const pct =
    program.requiredLessons === 0
      ? 0
      : Math.round((program.completedLessons / program.requiredLessons) * 100);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <Link
        href="/dashboard/instructor/hub"
        className="flex items-center gap-2 text-sm text-text-muted hover:text-text mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        {t("backToHub")}
      </Link>

      {preview && (
        <div className="flex items-center gap-2 p-3 mb-4 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-sm">
          <Eye className="w-4 h-4" />
          {t("previewBanner")}
        </div>
      )}

      <div className="bg-surface border border-border rounded-lg p-6 mb-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <GraduationCap className="w-10 h-10 text-primary shrink-0" />
            <div>
              <h1 className="text-2xl font-bold text-text">{program.title}</h1>
              <p className="text-sm text-text-muted mt-1">{program.description}</p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full text-sm font-medium border bg-primary/5 text-primary border-primary/30 whitespace-nowrap">
            {t(`track_${program.track}`)}
          </span>
        </div>

        <div className="flex items-center gap-4 text-xs text-text-muted mb-4">
          <span className="flex items-center gap-1">
            <Layers className="w-4 h-4" /> {t("modules", { count: program.moduleCount })}
          </span>
          <span className="flex items-center gap-1">
            <BookOpen className="w-4 h-4" /> {t("lessons", { count: program.lessonCount })}
          </span>
          {program.skippedLessons > 0 && (
            <span className="flex items-center gap-1">
              <SkipForward className="w-4 h-4" /> {t("skippedForTrack", { count: program.skippedLessons })}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 mb-4">
          <div className="flex-1 h-2 bg-surface-muted rounded-full overflow-hidden">
            <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-xs text-text-muted">
            {program.completedLessons}/{program.requiredLessons}
          </span>
          {program.completed && (
            <span className="flex items-center gap-1 text-xs text-green-600">
              <CheckCircle2 className="w-4 h-4" /> {t("completed")}
            </span>
          )}
        </div>

        <Link
          href={`/dashboard/instructor/hub/learn/${program.slug}?lesson=${firstLessonId(program)}`}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Play className="w-4 h-4" />
          {program.completedLessons > 0 ? t("continueLearning") : t("startLearning")}
        </Link>

        {program.completed && program.hubCertificate && (
          <div className="mt-4 flex flex-wrap items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-lg">
            <Award className="w-6 h-6 text-green-700 shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-green-800">{t("certificateEarned")}</p>
              <p className="text-xs text-green-700">
                {t("certificateCode", { code: program.hubCertificate.verificationCode })}
              </p>
            </div>
            {program.hubCertificate.pdfUrl && (
              <a
                href={program.hubCertificate.pdfUrl}
                download
                className="inline-flex items-center gap-2 px-4 py-2 bg-green-700 text-white rounded-lg text-sm font-medium hover:bg-green-800 transition-colors"
              >
                <Download className="w-4 h-4" />
                {t("downloadCertificate")}
              </a>
            )}
            <Link
              href={`/verify/${program.hubCertificate.verificationCode}`}
              className="inline-flex items-center gap-2 px-4 py-2 border border-green-300 text-green-800 rounded-lg text-sm font-medium hover:bg-green-100 transition-colors"
            >
              {t("verifyCertificate")}
            </Link>
          </div>
        )}
      </div>

      <div className="space-y-4">
        {program.modules.length === 0 ? (
          <EmptyState
            title={t("noModules")}
            description={t("noModulesHint")}
          />
        ) : null}
        {program.modules.map((mod, mi) => (
          <div key={mod.id} className="bg-surface border border-border rounded-lg overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3 bg-surface-muted">
              <span className="text-xs font-medium text-text-muted w-6">
                {String(mi + 1).padStart(2, "0")}
              </span>
              <h3 className="font-semibold text-text flex-1">{mod.title}</h3>
              {mod.exemptSkipped && (
                <span className="inline-flex items-center gap-1 text-xs text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                  <SkipForward className="w-3 h-3" />
                  {t("exemptSkippedModule")}
                </span>
              )}
            </div>
            <div className="divide-y divide-border">
              {mod.lessons.map((lesson) => (
                <Link
                  key={lesson.id}
                  href={`/dashboard/instructor/hub/learn/${program.slug}?lesson=${lesson.id}`}
                  className={`flex items-center gap-3 px-4 py-3 hover:bg-surface-muted transition-colors ${
                    lesson.skipped ? "opacity-60" : ""
                  }`}
                >
                  {lesson.completed && !lesson.skipped ? (
                    <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                  ) : lesson.skipped ? (
                    <SkipForward className="w-4 h-4 text-green-600 shrink-0" />
                  ) : lesson.type === "VIDEO" ? (
                    <Play className="w-4 h-4 text-text-muted shrink-0" />
                  ) : (
                    <FileText className="w-4 h-4 text-text-muted shrink-0" />
                  )}
                  <span className="flex-1 text-sm text-text">{lesson.title}</span>
                  {lesson.skipped && (
                    <span className="text-xs text-green-700">{t("skipped")}</span>
                  )}
                  {lesson.type === "VIDEO" && lesson.videoDurationSec && (
                    <span className="text-xs text-text-muted">
                      {Math.ceil(lesson.videoDurationSec / 60)} min
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function firstLessonId(program: ProgramData): string {
  for (const m of program.modules) {
    const lesson = m.lessons.find((l) => !l.skipped);
    if (lesson) return lesson.id;
  }
  return program.modules[0]?.lessons[0]?.id ?? "";
}
