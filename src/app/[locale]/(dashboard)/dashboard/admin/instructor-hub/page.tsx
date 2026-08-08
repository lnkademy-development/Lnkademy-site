"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Loader2,
  AlertCircle,
  CheckCircle2,
  Bot,
  Compass,
  Library,
  Puzzle,
  Inbox,
  Tags,
  Users,
  BarChart3,
  Clock,
  Save,
  TrendingUp,
  Award,
  FileText,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  getHubStats,
  getHubLandingCms,
  updateHubLandingCms,
  type HubStatsPayload,
} from "@/actions/hub-stats";
import type { HubLandingCms } from "@/lib/validations/hub-landing";

const QUICK_LINKS: { href: string; labelKey: string; icon: typeof Compass }[] = [
  { href: "/dashboard/admin/instructor-hub-policy", labelKey: "linkPolicy", icon: Compass },
  { href: "/dashboard/admin/instructor-hub-programs", labelKey: "linkPrograms", icon: Library },
  { href: "/dashboard/admin/partner-services", labelKey: "linkPartners", icon: Puzzle },
  { href: "/dashboard/admin/service-types", labelKey: "linkServiceTypes", icon: Tags },
  { href: "/dashboard/admin/service-requests", labelKey: "linkRequests", icon: Inbox },
  { href: "/dashboard/admin/resource-library", labelKey: "linkResources", icon: Library },
  { href: "/dashboard/admin/hub-assistant", labelKey: "linkAssistant", icon: Bot },
  { href: "/dashboard/admin/badges", labelKey: "linkBadges", icon: Award },
];

export default function AdminHubOverviewPage() {
  const t = useTranslations("hubOverviewAdmin");
  const [stats, setStats] = useState<HubStatsPayload | null>(null);
  const [cms, setCms] = useState<HubLandingCms | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savingCms, setSavingCms] = useState(false);

  const reload = () => {
    getHubStats().then(setStats).catch((e) => setError(String(e)));
  };

  useEffect(() => {
    reload();
    getHubLandingCms().then(setCms).catch(() => setCms(null));
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2500);
  };

  const saveCms = async () => {
    if (!cms) return;
    setSavingCms(true);
    setError(null);
    try {
      await updateHubLandingCms(cms);
      flash(t("saved"));
    } catch (e) {
      setError(String(e));
    } finally {
      setSavingCms(false);
    }
  };

  if (!stats) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const maxTrack = Math.max(1, ...stats.overview.tracks.map((tr) => tr.count));

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text flex items-center gap-2">
            <Compass className="w-6 h-6 text-primary" />
            {t("title")}
          </h1>
          <p className="text-sm text-text-muted">{t("subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              reload();
              getHubLandingCms().then(setCms).catch(() => {});
              flash(t("refreshed"));
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-border rounded-lg hover:bg-surface-muted transition-colors"
          >
            <TrendingUp className="w-4 h-4" />
            {t("refresh")}
          </button>
        </div>
      </div>

      {/* ─── Quick links ─────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {QUICK_LINKS.map((link) => {
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              className="flex items-center gap-2 p-3 rounded-xl bg-surface border border-border hover:border-primary/30 hover:bg-surface-muted transition-colors"
            >
              <Icon className="w-4 h-4 text-primary shrink-0" />
              <span className="text-sm font-medium text-text">{t(link.labelKey)}</span>
            </Link>
          );
        })}
      </div>

      {notice && (
        <div className="flex items-center gap-2 p-3 bg-accent/10 border border-accent/30 rounded-lg text-accent text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {notice}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <AlertCircle className="w-4 h-4" />
          {error}
        </div>
      )}

      {/* ─── Landing CMS ─────────────────────────────── */}
      {cms && (
        <div className="bg-surface border border-border rounded-2xl p-6">
          <h2 className="text-lg font-bold text-text mb-4">{t("cmsTitle")}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-text-muted">{t("heroTitle")}</span>
              <input
                value={cms.heroTitle}
                onChange={(e) => setCms({ ...cms, heroTitle: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-text-muted">{t("heroSubtitle")}</span>
              <textarea
                value={cms.heroSubtitle}
                onChange={(e) => setCms({ ...cms, heroSubtitle: e.target.value })}
                rows={2}
                className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary resize-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-text-muted">{t("featuredTitle")}</span>
              <input
                value={cms.featuredTitle}
                onChange={(e) => setCms({ ...cms, featuredTitle: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-text-muted">{t("featuredHref")}</span>
              <input
                value={cms.featuredHref}
                onChange={(e) => setCms({ ...cms, featuredHref: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-text-muted">{t("featuredDescription")}</span>
              <input
                value={cms.featuredDescription}
                onChange={(e) => setCms({ ...cms, featuredDescription: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
              />
            </label>
          </div>
          <div className="flex justify-end mt-4">
            <button
              onClick={() => void saveCms()}
              disabled={savingCms}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light disabled:opacity-50 transition-colors"
            >
              {savingCms && <Loader2 className="w-4 h-4 animate-spin" />}
              <Save className="w-4 h-4" />
              {t("save")}
            </button>
          </div>
        </div>
      )}

      {/* ─── Stat cards ──────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Users className="w-4 h-4 text-primary" />
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("instructors")}</span>
          </div>
          <p className="text-2xl font-bold text-text">{stats.overview.instructorsWithTrack}</p>
          <p className="text-xs text-text-muted mt-1">{t("withTrack")}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Library className="w-4 h-4 text-accent" />
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("programs")}</span>
          </div>
          <p className="text-2xl font-bold text-text">{stats.rawCounts.programs}</p>
          <p className="text-xs text-text-muted mt-1">
            {t("publishedPrograms", { count: stats.overview.programs.published })} ·{" "}
            {t("comingSoonPrograms", { count: stats.overview.programs.comingSoon })}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <FileText className="w-4 h-4 text-warning" />
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("resources")}</span>
          </div>
          <p className="text-2xl font-bold text-text">{stats.overview.resources}</p>
          <p className="text-xs text-text-muted mt-1">{t("activeResources")}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Puzzle className="w-4 h-4 text-success" />
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("services")}</span>
          </div>
          <p className="text-2xl font-bold text-text">{stats.overview.serviceTypes}</p>
          <p className="text-xs text-text-muted mt-1">{t("serviceTypesActive")}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Puzzle className="w-4 h-4 text-accent" />
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("partners")}</span>
          </div>
          <p className="text-2xl font-bold text-text">
            {stats.overview.partners.active} <span className="text-base text-text-muted">/ {stats.overview.partners.total}</span>
          </p>
          <p className="text-xs text-text-muted mt-1">{t("partnersActive")}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Inbox className="w-4 h-4 text-primary" />
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("requests")}</span>
          </div>
          <p className="text-2xl font-bold text-text">{stats.overview.serviceRequests.total}</p>
          <p className="text-xs text-text-muted mt-1">
            {t("openRequests", { count: stats.overview.serviceRequests.open })} ·{" "}
            {t("completedRequests", { count: stats.overview.serviceRequests.completed })}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-warning" />
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("turnaround")}</span>
          </div>
          <p className="text-2xl font-bold text-text">
            {stats.overview.avgTurnaround.avgDays != null ? `${stats.overview.avgTurnaround.avgDays}d` : "—"}
          </p>
          <p className="text-xs text-text-muted mt-1">
            {t("turnaroundSamples", { count: stats.overview.avgTurnaround.samples })}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <BarChart3 className="w-4 h-4 text-success" />
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("correlation")}</span>
          </div>
          <p className="text-lg font-bold text-text">
            {stats.correlation.samples > 0 ? `${stats.correlation.used.avgRating.toFixed(1)}★` : "—"}
          </p>
          <p className="text-xs text-text-muted mt-1">
            {t("correlationNote", { count: stats.correlation.used.instructors })}
          </p>
        </div>
      </div>

      {/* ─── Track distribution ──────────────────────── */}
      <div className="bg-surface border border-border rounded-2xl p-6">
        <h2 className="text-lg font-bold text-text mb-4">{t("trackDistribution")}</h2>
        {stats.overview.tracks.length === 0 ? (
          <p className="text-sm text-text-muted text-center py-6">{t("noTrackData")}</p>
        ) : (
          <div className="space-y-3">
            {stats.overview.tracks.map((tr) => (
              <div key={tr.track}>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="font-medium text-text">{t(`track_${tr.track}`)}</span>
                  <span className="text-text-muted">{tr.count}</span>
                </div>
                <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${(tr.count / maxTrack) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ─── Top services + partners ─────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface border border-border rounded-2xl p-6">
          <h2 className="text-lg font-bold text-text mb-4">{t("topServices")}</h2>
          {stats.topServices.length === 0 ? (
            <p className="text-sm text-text-muted text-center py-6">{t("noServiceData")}</p>
          ) : (
            <div className="space-y-2">
              {stats.topServices.map((s, i) => (
                <div key={s.label} className="flex items-center gap-3 p-2 rounded-lg bg-surface-alt">
                  <span className="w-6 h-6 rounded-md bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0">
                    {i + 1}
                  </span>
                  <span className="flex-1 text-sm font-medium text-text truncate">{s.label}</span>
                  <span className="text-sm text-text-muted">{s.requestCount}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-surface border border-border rounded-2xl p-6">
          <h2 className="text-lg font-bold text-text mb-4">{t("topPartners")}</h2>
          {stats.topPartners.length === 0 ? (
            <p className="text-sm text-text-muted text-center py-6">{t("noPartnerData")}</p>
          ) : (
            <div className="space-y-2">
              {stats.topPartners.map((p, i) => (
                <div key={p.label} className="flex items-center gap-3 p-2 rounded-lg bg-surface-alt">
                  <span className="w-6 h-6 rounded-md bg-accent/10 text-accent flex items-center justify-center text-xs font-bold shrink-0">
                    {i + 1}
                  </span>
                  <span className="flex-1 text-sm font-medium text-text truncate">{p.label}</span>
                  <span className="text-sm text-text-muted">{p.requestCount}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ─── Program completion ──────────────────────── */}
      <div className="bg-surface border border-border rounded-2xl p-6">
        <h2 className="text-lg font-bold text-text mb-4">{t("completionRates")}</h2>
        {stats.programs.length === 0 ? (
          <p className="text-sm text-text-muted text-center py-6">{t("noProgramData")}</p>
        ) : (
          <div className="space-y-3">
            {stats.programs.map((p) => (
              <div key={p.programId}>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="font-medium text-text truncate">
                    {p.title}
                    <span className="text-text-muted font-normal ml-2">
                      {t(`track_${p.track}`)} · {p.status}
                    </span>
                  </span>
                  <span className="text-text-muted shrink-0 ml-2">
                    {p.completedCount}/{p.totalInstructors} · {Math.round(p.completionRate * 100)}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{ width: `${Math.min(100, p.completionRate * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ─── Intent matches + correlation ────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface border border-border rounded-2xl p-6">
          <h2 className="text-lg font-bold text-text mb-4">{t("intentMatches")}</h2>
          {stats.intents.length === 0 ? (
            <p className="text-sm text-text-muted text-center py-6">{t("noIntentData")}</p>
          ) : (
            <div className="space-y-2">
              {stats.intents.map((r) => (
                <div key={r.ruleKey ?? "unmatched"} className="flex items-center gap-3 p-2 rounded-lg bg-surface-alt">
                  <span className="flex-1 text-sm font-medium text-text truncate font-mono">{r.ruleKey ?? t("unmatched")}</span>
                  <span className="text-sm text-text-muted">{r.matches}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-surface border border-border rounded-2xl p-6">
          <h2 className="text-lg font-bold text-text mb-4">{t("usageCorrelation")}</h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-accent/5 border border-accent/20 p-4">
              <p className="text-xs font-medium text-accent uppercase tracking-wide">{t("usedServices")}</p>
              <p className="text-xl font-bold text-text mt-1">{stats.correlation.used.instructors}</p>
              <p className="text-xs text-text-muted mt-1">{t("avgRating", { value: stats.correlation.used.avgRating.toFixed(1) })}</p>
              <p className="text-xs text-text-muted">{t("avgStudents", { value: stats.correlation.used.avgStudents })}</p>
            </div>
            <div className="rounded-lg bg-surface-muted border border-border p-4">
              <p className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("noServices")}</p>
              <p className="text-xl font-bold text-text mt-1">{stats.correlation.unused.instructors}</p>
              <p className="text-xs text-text-muted mt-1">{t("avgRating", { value: stats.correlation.unused.avgRating.toFixed(1) })}</p>
              <p className="text-xs text-text-muted">{t("avgStudents", { value: stats.correlation.unused.avgStudents })}</p>
            </div>
          </div>
          <p className="text-[11px] text-text-muted mt-3">{t("correlationDisclaimer")}</p>
        </div>
      </div>
    </div>
  );
}
