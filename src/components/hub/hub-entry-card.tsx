"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  Compass,
  Loader2,
  GraduationCap,
  ArrowRight,
  Bot,
  Inbox,
  FileText,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { getInstructorHubSnapshot, type InstructorHubSnapshot } from "@/actions/hub-overview";
import { useFeatureFlags } from "@/lib/hooks";

const TRACK_COLORS: Record<string, string> = {
  BEGINNER: "bg-yellow-400/90 text-yellow-950",
  ADVANCED: "bg-sky-400/90 text-sky-950",
  EXEMPT: "bg-emerald-400/90 text-emerald-950",
};

const REQUEST_COLORS: Record<string, string> = {
  REQUESTED: "bg-white/20 text-white",
  UNDER_REVIEW: "bg-white/20 text-white",
  SENT_TO_PARTNER: "bg-sky-400/80 text-sky-950",
  ACCEPTED: "bg-emerald-400/80 text-emerald-950",
  IN_PROGRESS: "bg-amber-400/80 text-amber-950",
  WAITING_FOR_CUSTOMER: "bg-purple-400/80 text-purple-950",
};

export function HubEntryCard() {
  const t = useTranslations("dashboard.instructor");
  const th = useTranslations("instructorHub");
  const [data, setData] = useState<InstructorHubSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getInstructorHubSnapshot()
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="bg-gradient-to-br from-primary to-primary-dark text-white rounded-2xl p-6 border border-primary/30 flex items-center justify-center py-14">
        <Loader2 className="w-6 h-6 animate-spin text-white/70" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-gradient-to-br from-primary to-primary-dark text-white rounded-2xl p-6 border border-primary/30">
        <HubCardHeader
          icon={<Compass className="w-6 h-6" />}
          title={th("title")}
          subtitle={t("hubCardSubtitle")}
          badge={null}
        />
        <p className="text-sm text-white/80">{t("hubCardNoTrackDesc")}</p>
        <HubCardActions />
      </div>
    );
  }

  if (!data.hasTrack) {
    return (
      <div className="bg-gradient-to-br from-primary to-primary-dark text-white rounded-2xl p-6 border border-primary/30">
        <HubCardHeader
          icon={<Compass className="w-6 h-6" />}
          title={th("title")}
          subtitle={t("hubCardSubtitle")}
          badge={null}
        />
        <div className="flex items-center gap-3 p-4 rounded-xl bg-white/10">
          <Sparkles className="w-5 h-5 text-white/90 shrink-0" />
          <div>
            <p className="text-sm font-semibold">{t("hubCardNoTrack")}</p>
            <p className="text-xs text-white/80">{t("hubCardNoTrackDesc")}</p>
          </div>
        </div>
        <HubCardActions />
      </div>
    );
  }

  const pct =
    data.nextProgram && data.nextProgram.requiredLessons > 0
      ? Math.round((data.nextProgram.completedLessons / data.nextProgram.requiredLessons) * 100)
      : 0;

  return (
    <div className="bg-gradient-to-br from-primary to-primary-dark text-white rounded-2xl p-6 border border-primary/30 shadow-lg">
      <HubCardHeader
        icon={<Compass className="w-6 h-6" />}
        title={th("title")}
        subtitle={t("hubCardSubtitle")}
        badge={
          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${TRACK_COLORS[data.track ?? ""] ?? "bg-white/20 text-white"}`}>
            {data.track ? th(`track_${data.track}`) : "—"}
          </span>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5">
        {/* Next milestone */}
        <div className="md:col-span-2 bg-white/10 rounded-xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
            <GraduationCap className="w-3.5 h-3.5" />
            {t("hubCardNextMilestone")}
          </p>
          {data.nextProgram ? (
            <Link
              href={`/dashboard/instructor/hub/${data.nextProgram.slug}`}
              className="mt-2 block group"
            >
              <p className="text-sm font-semibold flex items-center gap-1.5 group-hover:underline">
                {data.nextProgram.completed ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                    {data.nextProgram.title}
                  </>
                ) : (
                  data.nextProgram.title
                )}
                <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
              </p>
              <div className="mt-2 h-1.5 rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-all"
                  style={{ width: `${Math.min(100, pct)}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-white/80">
                {data.nextProgram.completed
                  ? t("hubCardAllComplete")
                  : data.nextProgram.nextLessonTitle
                    ? t("hubCardNextLesson", { title: data.nextProgram.nextLessonTitle })
                    : `${data.nextProgram.completedLessons}/${data.nextProgram.requiredLessons}`}
              </p>
            </Link>
          ) : (
            <p className="mt-2 text-sm text-white/80">{t("hubCardAllComplete")}</p>
          )}
        </div>

        {/* Active requests + new resource */}
        <div className="space-y-4">
          <div className="bg-white/10 rounded-xl p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
              <Inbox className="w-3.5 h-3.5" />
              {t("hubCardActiveRequests")}
            </p>
            {data.activeRequests.length > 0 ? (
              <div className="mt-2 space-y-2">
                {data.activeRequests.slice(0, 2).map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{r.serviceName}</p>
                      <p className="text-[10px] text-white/60 truncate">{r.partnerName}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                        REQUEST_COLORS[r.status] ?? "bg-white/20 text-white"
                      }`}
                    >
                      {th(`requests.status.${r.status}`)}
                    </span>
                  </div>
                ))}
                {data.activeRequests.length > 2 && (
                  <Link
                    href="/dashboard/instructor/hub/requests"
                    className="block text-[11px] font-medium text-white/90 hover:underline"
                  >
                    {th("services.viewMyRequests")} →
                  </Link>
                )}
              </div>
            ) : (
              <p className="mt-2 text-xs text-white/70">{t("hubCardNoRequests")}</p>
            )}
          </div>

          {data.newResource && (
            <Link
              href={`/dashboard/instructor/hub/resources?item=${encodeURIComponent(data.newResource.id)}`}
              className="block bg-white/10 rounded-xl p-4 hover:bg-white/15 transition-colors"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                {t("hubCardNewResource")}
              </p>
              <p className="mt-1.5 text-sm font-medium truncate">{data.newResource.title}</p>
              <p className="text-[11px] text-white/70">
                {data.newResource.categoryName ?? "—"} ·{" "}
                {t("hubCardDownloads", { count: data.newResource.downloadCount })}
              </p>
            </Link>
          )}
        </div>
      </div>

      <HubCardActions />
    </div>
  );
}

function HubCardHeader({
  icon,
  title,
  subtitle,
  badge,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  badge: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 flex-wrap">
      <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="text-xs text-white/80 mt-0.5">{subtitle}</p>
      </div>
      {badge}
    </div>
  );
}

function HubCardActions() {
  const t = useTranslations("dashboard.instructor");
  const { isEnabled } = useFeatureFlags();
  const assistantEnabled = isEnabled("ai_hub_assistant") !== false;
  return (
    <div className="flex items-center gap-3 flex-wrap mt-5">
      <Link
        href="/dashboard/instructor/hub"
        className="inline-flex items-center gap-2 px-4 py-2 bg-white text-primary rounded-xl text-sm font-semibold hover:bg-white/90 transition-colors"
      >
        <Compass className="w-4 h-4" />
        {t("hubCardExploreHub")}
      </Link>
      {assistantEnabled && (
        <Link
          href="/dashboard/instructor/hub/assistant"
          className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 text-white border border-white/30 rounded-xl text-sm font-semibold hover:bg-white/20 transition-colors"
        >
          <Bot className="w-4 h-4" />
          {t("hubCardAskAssistant")}
        </Link>
      )}
    </div>
  );
}
