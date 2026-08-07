"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Compass,
  Loader2,
  GraduationCap,
  BookOpen,
  Layers,
  CheckCircle2,
  AlertCircle,
  Puzzle,
  Library,
  Lock,
  Clock,
  Eye,
  Sparkles,
} from "lucide-react";
import { getInstructorHubLanding } from "@/actions/learning-center";
import { useTranslations } from "next-intl";
import { HubAssistant } from "@/components/hub/hub-assistant";

interface HubLanding {
  track: "BEGINNER" | "ADVANCED" | "EXEMPT" | null;
  hubTrackReason: string | null;
  hubTrackAssignedAt: Date | null;
  policy: {
    minYearsForAdvanced: number;
    priorTeachingRequiredForAdvanced: boolean;
    courseCreationRequiredForAdvanced: boolean;
    publishedCoursesForExempt: number;
  } | null;
  unlockedTracks: string[];
  isAdminPreview: boolean;
  programs: {
    id: string;
    slug: string;
    title: string;
    description: string;
    thumbnailUrl: string | null;
    track: string;
    status: string;
    availability: "available" | "comingSoon" | "locked";
    previewable: boolean;
    moduleCount: number;
    lessonCount: number;
    completedLessons: number;
    requiredLessons: number;
    skippedLessons: number;
    completed: boolean;
  }[];
}

export default function InstructorHubPage() {
  const t = useTranslations("instructorHub");
  const [data, setData] = useState<HubLanding | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getInstructorHubLanding()
      .then((d) => setData(d as HubLanding))
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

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

  if (!data || !data.track) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="text-center py-20">
          <Compass className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <h2 className="text-xl font-bold text-text mb-2">{t("trackPending")}</h2>
          <p className="text-text-muted">{t("trackPendingDesc")}</p>
        </div>
      </div>
    );
  }

  const trackColor: Record<string, string> = {
    BEGINNER: "bg-yellow-100 text-yellow-800 border-yellow-200",
    ADVANCED: "bg-blue-100 text-blue-800 border-blue-200",
    EXEMPT: "bg-green-100 text-green-800 border-green-200",
  };

  const available = data.programs.filter((p) => p.availability === "available");
  const comingSoon = data.programs.filter((p) => p.availability === "comingSoon");
  const locked = data.programs.filter((p) => p.availability === "locked");

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Compass className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
          <p className="text-sm text-text-muted">{t("subtitle")}</p>
        </div>
      </div>

      <div className="bg-surface border border-border rounded-lg p-6 mb-8">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-medium text-text">{t("yourTrack")}</p>
          <span
            className={`px-3 py-1 rounded-full text-sm font-medium border ${trackColor[data.track]}`}
          >
            {t(`track_${data.track}`)}
          </span>
        </div>
        {data.hubTrackReason && (
          <p className="text-sm text-text-muted mb-2">{data.hubTrackReason}</p>
        )}
        {data.hubTrackAssignedAt && (
          <p className="text-xs text-text-muted">
            {t("assignedAt", { date: new Date(data.hubTrackAssignedAt).toLocaleDateString() })}
          </p>
        )}

        {data.policy && (
          <div className="mt-4 pt-4 border-t border-border space-y-1 text-xs text-text-muted">
            <p className="font-medium text-text">{t("policyTitle")}</p>
            <p>
              {t("policyMinYears", { value: data.policy.minYearsForAdvanced })}
              {" · "}
              {t("policyPriorTeaching", {
                value: data.policy.priorTeachingRequiredForAdvanced
                  ? t("policyRequired")
                  : t("policyNotRequired"),
              })}
              {" · "}
              {t("policyCourseCreation", {
                value: data.policy.courseCreationRequiredForAdvanced
                  ? t("policyRequired")
                  : t("policyNotRequired"),
              })}
            </p>
          </div>
        )}
      </div>

      <h2 className="text-lg font-semibold text-text mb-4">{t("programsTitle")}</h2>

      {available.length === 0 && comingSoon.length === 0 && (
        <div className="text-center py-16 bg-surface-muted rounded-lg mb-8">
          <BookOpen className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("programsEmpty")}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        {available.map((p) => {
          const pct =
            p.requiredLessons === 0
              ? 0
              : Math.round((p.completedLessons / p.requiredLessons) * 100);
          return (
            <Link
              key={p.id}
              href={`/dashboard/instructor/hub/${p.slug}`}
              className="bg-surface border border-border rounded-lg p-6 hover:border-primary/50 hover:shadow-sm transition-all"
            >
              <div className="flex items-start gap-3 mb-3">
                <GraduationCap className="w-8 h-8 text-primary shrink-0" />
                <div>
                  <h3 className="font-semibold text-text">{p.title}</h3>
                  <p className="text-sm text-text-muted line-clamp-2">{p.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs text-text-muted mb-3">
                <span className="flex items-center gap-1">
                  <Layers className="w-4 h-4" /> {t("modules", { count: p.moduleCount })}
                </span>
                <span className="flex items-center gap-1">
                  <BookOpen className="w-4 h-4" /> {t("lessons", { count: p.lessonCount })}
                </span>
                {p.completed && (
                  <span className="flex items-center gap-1 text-green-600">
                    <CheckCircle2 className="w-4 h-4" /> {t("completed")}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className="flex-1 h-2 bg-surface-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-xs text-text-muted">
                  {p.completedLessons}/{p.requiredLessons}
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      {comingSoon.length > 0 && (
        <>
          <h2 className="text-lg font-semibold text-text mb-4">{t("comingSoonTitle")}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            {comingSoon.map((p) => (
              <div
                key={p.id}
                className="bg-surface-muted border border-dashed border-border rounded-lg p-6"
              >
                <div className="flex items-start gap-3 mb-3">
                  <Clock className="w-8 h-8 text-text-muted shrink-0" />
                  <div>
                    <h3 className="font-semibold text-text">{p.title}</h3>
                    <p className="text-sm text-text-muted line-clamp-2">{p.description}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary bg-primary/10 px-3 py-1 rounded-full">
                    <Sparkles className="w-3.5 h-3.5" />
                    {t("comingSoonBadge")}
                  </span>
                  {p.previewable && (
                    <Link
                      href={`/dashboard/instructor/hub/${p.slug}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-text border border-border rounded-lg px-3 py-1 hover:bg-surface transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {t("previewAsAdmin")}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {locked.length > 0 && (
        <>
          <h2 className="text-lg font-semibold text-text mb-4">{t("lockedTitle")}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            {locked.map((p) => (
              <div
                key={p.id}
                className="bg-surface-muted border border-border rounded-lg p-6 opacity-80"
              >
                <div className="flex items-start gap-3 mb-2">
                  <Lock className="w-6 h-6 text-text-muted shrink-0" />
                  <div>
                    <h3 className="font-semibold text-text">{p.title}</h3>
                    <p className="text-sm text-text-muted line-clamp-2">{p.description}</p>
                  </div>
                </div>
                <p className="text-xs text-text-muted">{t("lockedHint")}</p>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link
          href="/dashboard/instructor/hub/services"
          className="bg-surface-muted rounded-lg p-6 hover:bg-surface border border-transparent hover:border-hot/40 transition-colors group"
        >
          <Puzzle className="w-6 h-6 text-hot mb-2" />
          <h3 className="font-semibold text-text mb-1 group-hover:text-hot transition-colors">
            {t("partnerServicesTitle")}
          </h3>
          <p className="text-sm text-text-muted">{t("partnerServicesDesc")}</p>
        </Link>
        <Link
          href="/dashboard/instructor/hub/resources"
          className="bg-surface-muted rounded-lg p-6 hover:bg-surface border border-transparent hover:border-accent/40 transition-colors group"
        >
          <Library className="w-6 h-6 text-accent mb-2" />
          <h3 className="font-semibold text-text mb-1 group-hover:text-accent transition-colors">
            {t("resourceLibraryTitle")}
          </h3>
          <p className="text-sm text-text-muted">{t("resourceLibraryDesc")}</p>
        </Link>
      </div>

      <HubAssistant variant="floating" />
    </div>
  );
}
