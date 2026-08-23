"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Loader2,
  BarChart3,
  Send,
  FileText,
  Download,
  XCircle,
  ChevronDown,
  ChevronUp,
  CheckCircle,
  Clock,
  AlertCircle,
  File,
  Eye,
  ArrowLeft,
  Users,
  TrendingUp,
  BookOpen,
  Zap,
  Target,
  PlayCircle,
  PauseCircle,
  Calendar,
  Award,
  AlertTriangle,
  Activity,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  listMyAnalyticsRequests,
  listMyAnalyticsAccess,
  listInstructorItemsForAnalysis,
  submitAnalyticsRequest,
  cancelAnalyticsRequest,
  getDeepAnalysisPrices,
  getCourseBehaviorAnalyticsForInstructor,
  type AnalysisRequestRecord,
  type CourseBehaviorAnalytics,
} from "@/actions/analytics";

interface AccessibleCourse {
  id: string;
  title: string;
  slug: string;
  enrolledCount: number;
  grantedAt: Date;
  source: string;
}

interface SelectableItem {
  id: string;
  title: string;
  type: "course" | "diploma";
}

export default function InstructorStudentAnalyticsPage() {
  const t = useTranslations("dashboard.instructor.studentAnalytics");
  const [activeTab, setActiveTab] = useState<"analytics" | "request">("analytics");
  const [accessibleCourses, setAccessibleCourses] = useState<AccessibleCourse[]>([]);
  const [requests, setRequests] = useState<AnalysisRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<CourseBehaviorAnalytics | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [access, reqs] = await Promise.all([listMyAnalyticsAccess(), listMyAnalyticsRequests()]);
      setAccessibleCourses(access.courses);
      setRequests(reqs);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    if (!selectedCourseId) { setAnalytics(null); setAnalyticsError(null); return; }
    setLoadingAnalytics(true);
    setAnalyticsError(null);
    getCourseBehaviorAnalyticsForInstructor(selectedCourseId)
      .then(setAnalytics)
      .catch((err) => setAnalyticsError(err instanceof Error ? err.message : "Failed to load analytics"))
      .finally(() => setLoadingAnalytics(false));
  }, [selectedCourseId]);

  if (loading) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  if (selectedCourseId && (analytics || loadingAnalytics || analyticsError)) {
    return (
      <div className="p-6 max-w-7xl mx-auto space-y-6">
        <button onClick={() => { setSelectedCourseId(null); setAnalytics(null); setAnalyticsError(null); }}
          className="flex items-center gap-2 text-sm text-text-muted hover:text-text transition-colors">
          <ArrowLeft className="w-4 h-4" />{t("backToList")}
        </button>
        {analyticsError && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-2 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />{analyticsError}
          </div>
        )}
        {loadingAnalytics ? (
          <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
        ) : analytics ? (
          <AnalyticsDetail data={analytics} t={t} />
        ) : null}
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3 mb-2">
        <BarChart3 className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
          <p className="text-sm text-text-muted">{t("subtitle")}</p>
        </div>
      </div>

      <div className="flex gap-2 border-b border-border">
        <button onClick={() => setActiveTab("analytics")}
          className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === "analytics" ? "border-primary text-primary" : "border-transparent text-text-muted hover:text-text"}`}>
          {t("myAnalytics")} ({accessibleCourses.length})
        </button>
        <button onClick={() => setActiveTab("request")}
          className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === "request" ? "border-primary text-primary" : "border-transparent text-text-muted hover:text-text"}`}>
          {t("newRequest")}
        </button>
      </div>

      {activeTab === "analytics" && (
        <div className="space-y-4">
          {accessibleCourses.length === 0 ? (
            <div className="bg-surface border border-border rounded-xl p-8 text-center">
              <BarChart3 className="w-12 h-12 text-text-muted mx-auto mb-3" />
              <p className="text-text-muted">{t("noAccessYet")}</p>
              <p className="text-sm text-text-muted mt-1">{t("noAccessHint")}</p>
            </div>
          ) : (
            <div className="bg-surface border border-border rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-surface-muted">
                      <th className="text-left p-3 font-medium text-text-muted">{t("tableCourse")}</th>
                      <th className="text-right p-3 font-medium text-text-muted">{t("students")}</th>
                      <th className="text-center p-3 font-medium text-text-muted">{t("tableSource")}</th>
                      <th className="text-left p-3 font-medium text-text-muted">{t("tableDate")}</th>
                      <th className="text-center p-3 font-medium text-text-muted">{t("tableActions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accessibleCourses.map((c) => (
                      <tr key={c.id} className="border-t border-border hover:bg-surface-muted transition-colors">
                        <td className="p-3"><p className="font-medium text-text">{c.title}</p></td>
                        <td className="p-3 text-right text-text">{c.enrolledCount}</td>
                        <td className="p-3 text-center">
                          <span className={`text-xs px-2 py-0.5 rounded ${c.source === "REQUEST" ? "bg-blue-50 text-blue-700" : "bg-green-50 text-green-700"}`}>
                            {c.source === "REQUEST" ? t("sourceRequest") : t("sourceGrant")}
                          </span>
                        </td>
                        <td className="p-3 text-text-muted text-xs">{new Date(c.grantedAt).toLocaleDateString()}</td>
                        <td className="p-3 text-center">
                          <button onClick={() => setSelectedCourseId(c.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface-alt border border-border rounded-lg text-xs font-medium text-text hover:bg-surface transition-colors">
                            <Eye className="w-3 h-3" />{t("tableActions")}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {requests.length > 0 && (
            <div className="bg-surface border border-border rounded-xl overflow-hidden">
              <div className="p-4 border-b border-border">
                <h2 className="font-semibold text-text">{t("myRequests")}</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-surface-muted">
                      <th className="text-left p-3 font-medium text-text-muted">{t("tableItems")}</th>
                      <th className="text-right p-3 font-medium text-text-muted">{t("tablePrice")}</th>
                      <th className="text-center p-3 font-medium text-text-muted">{t("tableStatus")}</th>
                      <th className="text-left p-3 font-medium text-text-muted">{t("tableDate")}</th>
                      <th className="text-center p-3 font-medium text-text-muted">{t("tableActions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((req) => (
                      <tr key={req.id} className="border-t border-border">
                        <td className="p-3">
                          <div className="flex flex-wrap gap-1">
                            {req.courseIds.map((ci) => (
                              <span key={ci.id} className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded ${ci.type === "course" ? "bg-blue-50 text-blue-700" : "bg-purple-50 text-purple-700"}`}>
                                {ci.type === "course" ? <FileText className="w-3 h-3" /> : <File className="w-3 h-3" />}{ci.title}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="p-3 text-right font-medium text-text">EGP {req.totalPrice}</td>
                        <td className="p-3 text-center"><StatusBadge status={req.status} t={t} /></td>
                        <td className="p-3 text-text-muted text-xs">{new Date(req.createdAt).toLocaleDateString()}</td>
                        <td className="p-3 text-center">
                          {req.status === "PENDING" && (
                            <button onClick={async () => { await cancelAnalyticsRequest(req.id); await loadData(); }}
                              className="text-xs text-red-600 hover:text-red-800 transition-colors">{t("cancel")}</button>
                          )}
                          {req.status === "DELIVERED" && req.reportFileUrl && (
                            <a href={req.reportFileUrl} target="_blank" rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors">
                              <Download className="w-3 h-3" />{t("download")}
                            </a>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "request" && <RequestForm t={t} onRequestSubmitted={loadData} />}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   Request Form
   ═══════════════════════════════════════════════════════════ */

function RequestForm({ t, onRequestSubmitted }: { t: ReturnType<typeof useTranslations>; onRequestSubmitted: () => void }) {
  const [courses, setCourses] = useState<SelectableItem[]>([]);
  const [diplomas, setDiplomas] = useState<SelectableItem[]>([]);
  const [selectedItems, setSelectedItems] = useState<SelectableItem[]>([]);
  const [message, setMessage] = useState("");
  const [prices, setPrices] = useState({ coursePrice: 50, diplomaPrice: 100 });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showItemPicker, setShowItemPicker] = useState(false);
  const [itemSearch, setItemSearch] = useState("");

  useEffect(() => {
    listInstructorItemsForAnalysis()
      .then((data) => {
        setCourses(data.courses.map((c) => ({ id: c.id, title: c.title, type: "course" as const })));
        setDiplomas(data.diplomas.map((d) => ({ id: d.id, title: d.title, type: "diploma" as const })));
      })
      .catch(() => {});
    getDeepAnalysisPrices().then(setPrices).catch(() => {});
  }, []);

  const totalPrice = selectedItems.reduce((sum, item) => sum + (item.type === "course" ? prices.coursePrice : prices.diplomaPrice), 0);

  const filteredCatalog = [...courses, ...diplomas].filter((item) =>
    item.title.toLowerCase().includes(itemSearch.toLowerCase()) && !selectedItems.some((s) => s.id === item.id)
  );

  const handleSubmit = async () => {
    if (selectedItems.length === 0 || !message.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await submitAnalyticsRequest(selectedItems.map((i) => ({ id: i.id, type: i.type })), message.trim());
      setSuccess(t("requestSubmitted"));
      setSelectedItems([]);
      setMessage("");
      onRequestSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-2 text-sm text-red-700"><AlertCircle className="w-4 h-4 shrink-0" />{error}</div>}
      {success && <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-2 text-sm text-green-700"><CheckCircle className="w-4 h-4 shrink-0" />{success}</div>}

      <div className="bg-surface border border-border rounded-xl p-6 space-y-4">
        <h2 className="font-semibold text-text">{t("selectItems")}</h2>
        <p className="text-sm text-text-muted">{t("pricingInfo", { coursePrice: prices.coursePrice, diplomaPrice: prices.diplomaPrice })}</p>

        <div className="space-y-2">
          {selectedItems.map((item) => (
            <div key={item.id} className="flex items-center justify-between bg-surface-muted rounded-lg px-3 py-2">
              <div className="flex items-center gap-2">
                {item.type === "course" ? <FileText className="w-4 h-4 text-blue-500" /> : <File className="w-4 h-4 text-purple-500" />}
                <span className="text-sm text-text">{item.title}</span>
                <span className="text-xs text-text-muted px-2 py-0.5 rounded bg-surface border border-border">{item.type === "course" ? t("course") : t("diploma")}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-text">EGP {item.type === "course" ? prices.coursePrice : prices.diplomaPrice}</span>
                <button onClick={() => setSelectedItems((prev) => prev.filter((i) => i.id !== item.id))} className="text-text-muted hover:text-red-500 transition-colors">
                  <XCircle className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <button onClick={() => setShowItemPicker(!showItemPicker)}
          className="w-full px-4 py-3 border-2 border-dashed border-border rounded-xl text-sm text-text-muted hover:border-primary hover:text-primary transition-colors flex items-center justify-center gap-2">
          {showItemPicker ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}{t("addCourseOrDiploma")}
        </button>

        {showItemPicker && (
          <div className="border border-border rounded-xl overflow-hidden">
            <input type="text" value={itemSearch} onChange={(e) => setItemSearch(e.target.value)} placeholder={t("searchItems")}
              className="w-full px-4 py-3 border-b border-border bg-surface text-text text-sm placeholder:text-text-muted" />
            <div className="max-h-60 overflow-y-auto">
              {filteredCatalog.length === 0 ? (
                <p className="p-4 text-sm text-text-muted text-center">{t("noItemsFound")}</p>
              ) : (
                filteredCatalog.map((item) => (
                  <button key={item.id} onClick={() => { setSelectedItems((prev) => [...prev, item]); setItemSearch(""); setShowItemPicker(false); }}
                    className="w-full px-4 py-3 text-left hover:bg-surface-muted transition-colors flex items-center gap-3 border-b border-border last:border-0">
                    {item.type === "course" ? <FileText className="w-4 h-4 text-blue-500" /> : <File className="w-4 h-4 text-purple-500" />}
                    <div>
                      <p className="text-sm text-text">{item.title}</p>
                      <p className="text-xs text-text-muted">{item.type === "course" ? t("course") : t("diploma")}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {selectedItems.length > 0 && (
          <div className="bg-surface-muted rounded-xl p-4 flex items-center justify-between">
            <span className="text-sm text-text-muted">{t("totalCost")}</span>
            <span className="text-lg font-bold text-text">EGP {totalPrice}</span>
          </div>
        )}
      </div>

      <div className="bg-surface border border-border rounded-xl p-6 space-y-4">
        <h2 className="font-semibold text-text">{t("analysisNote")}</h2>
        <p className="text-sm text-text-muted">{t("analysisNoteHint")}</p>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={4} placeholder={t("analysisNotePlaceholder")}
          className="w-full px-4 py-3 border border-border rounded-xl bg-surface text-text text-sm placeholder:text-text-muted resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary" />
      </div>

      <button onClick={handleSubmit} disabled={submitting || selectedItems.length === 0 || !message.trim()}
        className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-xl text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
        {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}{t("submitRequest")}
      </button>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   Status Badge
   ═══════════════════════════════════════════════════════════ */

function StatusBadge({ status, t }: { status: AnalysisRequestRecord["status"]; t: ReturnType<typeof useTranslations> }) {
  const map: Record<string, { bg: string; text: string; icon: React.ReactNode }> = {
    PENDING: { bg: "bg-amber-50 text-amber-700", text: t("statusPending"), icon: <Clock className="w-3 h-3" /> },
    IN_PROGRESS: { bg: "bg-blue-50 text-blue-700", text: t("statusInProgress"), icon: <Loader2 className="w-3 h-3 animate-spin" /> },
    DELIVERED: { bg: "bg-green-50 text-green-700", text: t("statusDelivered"), icon: <CheckCircle className="w-3 h-3" /> },
    CANCELLED: { bg: "bg-gray-50 text-gray-700", text: t("statusCancelled"), icon: <XCircle className="w-3 h-3" /> },
  };
  const s = map[status] ?? map.PENDING;
  return <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${s.bg}`}>{s.icon}{s.text}</span>;
}

/* ═══════════════════════════════════════════════════════════
   Advanced Analytics Detail
   ═══════════════════════════════════════════════════════════ */

function AnalyticsDetail({ data, t }: { data: CourseBehaviorAnalytics; t: ReturnType<typeof useTranslations> }) {
  const moduleStats = useMemo(() => {
    const modMap = new Map<string, { title: string; lessons: typeof data.lessons; totalStarted: number; totalCompleted: number; avgDropOff: number }>();
    for (const l of data.lessons) {
      const existing = modMap.get(l.moduleTitle);
      if (existing) {
        existing.lessons.push(l);
        existing.totalStarted = Math.max(existing.totalStarted, l.totalStarted);
        existing.totalCompleted = Math.min(existing.totalCompleted, l.totalCompleted);
        existing.avgDropOff = Math.round((existing.lessons.reduce((s, x) => s + x.dropOffRate, 0)) / existing.lessons.length);
      } else {
        modMap.set(l.moduleTitle, { title: l.moduleTitle, lessons: [l], totalStarted: l.totalStarted, totalCompleted: l.totalCompleted, avgDropOff: l.dropOffRate });
      }
    }
    return Array.from(modMap.values());
  }, [data.lessons]);

  const videoLessons = useMemo(() => data.lessons.filter((l) => l.type === "VIDEO"), [data.lessons]);

  const completionRate = data.totalEnrolled > 0 ? Math.round((data.totalCompleted / data.totalEnrolled) * 100) : 0;

  const maxEnrollments = useMemo(() => {
    if (data.enrollmentTrend.length === 0) return 1;
    return Math.max(...data.enrollmentTrend.map((e) => e.count), 1);
  }, [data.enrollmentTrend]);

  return (
    <div className="space-y-8">
      {/* ─── Course Header ──────────────────────────── */}
      <div>
        <h2 className="text-2xl font-bold text-text">{data.courseTitle}</h2>
        <p className="text-sm text-text-muted mt-1">{t("overview")}</p>
      </div>

      {/* ─── Key Metrics ────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <MetricCard icon={<Users className="w-5 h-5" />} label={t("enrolledStudents")} value={data.totalEnrolled} accent="border-blue-500" />
        <MetricCard icon={<Activity className="w-5 h-5" />} label={t("activeStudents")} value={data.totalActive} accent="border-green-500" />
        <MetricCard icon={<Award className="w-5 h-5" />} label={t("completedStudents")} value={data.totalCompleted} accent="border-purple-500" />
        <MetricCard icon={<TrendingUp className="w-5 h-5" />} label={t("completionRate")} value={`${completionRate}%`} accent="border-amber-500" />
        <MetricCard icon={<Target className="w-5 h-5" />} label={t("averageProgress")} value={`${data.averageProgressPercent}%`} accent="border-cyan-500" />
      </div>

      {/* ─── Student Journey Timeline ───────────────── */}
      <div className="bg-surface border border-border rounded-xl p-6">
        <div className="flex items-center gap-2 mb-1">
          <Calendar className="w-5 h-5 text-primary" />
          <h3 className="font-semibold text-text">{t("studentJourney")}</h3>
        </div>
        <p className="text-sm text-text-muted mb-5">{t("studentJourneyDesc")}</p>
        <div className="relative flex items-center justify-between px-4">
          <div className="absolute top-1/2 left-8 right-8 h-1 bg-border rounded-full -translate-y-1/2" />
          <JourneyNode icon={<PlayCircle className="w-6 h-6" />} color="bg-green-500" value={`${data.averageTimeToFirstLesson}d`} label={t("journeyFirstLesson")} desc={t("journeyFirstLessonDesc")} />
          <JourneyNode icon={<PauseCircle className="w-6 h-6" />} color="bg-amber-500" value={`${data.averageTimeToDropOff}d`} label={t("journeyDropOff")} desc={t("journeyDropOffDesc")} />
          <JourneyNode icon={<Award className="w-6 h-6" />} color="bg-purple-500" value={`${completionRate}%`} label={t("journeyCompletion")} desc={t("journeyCompletionDesc")} />
        </div>
      </div>

      {/* ─── Critical Drop-off Alert ────────────────── */}
      {data.dropOffPoint && (
        <div className="bg-gradient-to-r from-red-50 to-amber-50 border border-red-200 rounded-xl p-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="font-semibold text-red-800 text-sm">{t("criticalDropOff")}</p>
              <p className="text-sm text-red-700 mt-0.5">
                {data.dropOffPoint.moduleTitle} &rarr; {data.dropOffPoint.title}
                <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-xs font-medium">{data.dropOffPoint.dropOffRate}%</span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ─── Student Progression (Completion Funnel) ── */}
      <div className="bg-surface border border-border rounded-xl p-6">
        <div className="flex items-center gap-2 mb-1">
          <BarChart3 className="w-5 h-5 text-primary" />
          <h3 className="font-semibold text-text">{t("studentProgression")}</h3>
        </div>
        <p className="text-sm text-text-muted mb-4">{t("lessonStartedLabel", { count: data.lessons[0]?.totalStarted ?? 0 })}</p>
        <div className="space-y-3">
          {data.lessons.map((l, i) => (
            <div key={l.lessonId} className="flex items-center gap-4">
              <div className="w-32 shrink-0 text-right">
                <span className="text-xs text-text-muted truncate block" title={`${l.moduleTitle} → ${l.title}`}>{l.title}</span>
                <span className="text-[10px] text-text-muted">{l.moduleTitle}</span>
              </div>
              <div className="flex-1 relative">
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-5 bg-surface-muted rounded-full overflow-hidden relative">
                    <div className="absolute inset-y-0 left-0 bg-blue-200 rounded-full" style={{ width: `${l.totalStarted > 0 ? 100 : 0}%` }} />
                    <div className="absolute inset-y-0 left-0 bg-blue-500 rounded-full transition-all" style={{ width: `${l.completionRate}%` }} />
                  </div>
                  <span className="text-xs font-medium text-text w-12 text-right">{l.completionRate}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-4 mt-4 text-xs text-text-muted">
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-blue-200 inline-block" />{t("lessonStarted")}</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-blue-500 inline-block" />{t("lessonCompleted")}</span>
        </div>
      </div>

      {/* ─── Module Performance ─────────────────────── */}
      <div className="bg-surface border border-border rounded-xl p-6">
        <div className="flex items-center gap-2 mb-1">
          <BookOpen className="w-5 h-5 text-primary" />
          <h3 className="font-semibold text-text">{t("modulePerformance")}</h3>
        </div>
        <p className="text-sm text-text-muted mb-4">{t("moduleLessons", { count: data.lessons.length })}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {moduleStats.map((mod, i) => (
            <div key={i} className="bg-surface-muted rounded-xl p-4 space-y-3">
              <h4 className="font-medium text-text text-sm">{mod.title}</h4>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-muted">{t("moduleCompletion")}</span>
                  <span className="font-medium text-text">{mod.totalStarted > 0 ? Math.round((mod.totalCompleted / mod.totalStarted) * 100) : 0}%</span>
                </div>
                <div className="h-1.5 bg-border rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500 rounded-full" style={{ width: `${mod.totalStarted > 0 ? Math.round((mod.totalCompleted / mod.totalStarted) * 100) : 0}%` }} />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-muted">{t("moduleDropOff")}</span>
                  <span className={`font-medium ${mod.avgDropOff > 50 ? "text-red-600" : mod.avgDropOff > 25 ? "text-amber-600" : "text-green-600"}`}>{mod.avgDropOff}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ─── Video Engagement ──────────────────────── */}
      {videoLessons.length > 0 && (
        <div className="bg-surface border border-border rounded-xl p-6">
          <div className="flex items-center gap-2 mb-1">
            <PlayCircle className="w-5 h-5 text-primary" />
            <h3 className="font-semibold text-text">{t("videoEngagement")}</h3>
          </div>
          <p className="text-sm text-text-muted mb-4">{t("videoEngagementDesc")}</p>
          <div className="space-y-3">
            {videoLessons.map((l) => (
              <div key={l.lessonId} className="flex items-center gap-4">
                <div className="w-40 shrink-0 text-right">
                  <span className="text-xs text-text-muted truncate block" title={`${l.moduleTitle} → ${l.title}`}>{l.title}</span>
                  <span className="text-[10px] text-text-muted">{l.moduleTitle}</span>
                </div>
                <div className="flex-1 flex items-center gap-3">
                  <div className="flex-1 h-4 bg-surface-muted rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all ${l.avgWatchPercent >= 70 ? "bg-green-500" : l.avgWatchPercent >= 40 ? "bg-amber-500" : "bg-red-500"}`}
                      style={{ width: `${l.avgWatchPercent}%` }} />
                  </div>
                  <span className="text-xs font-medium text-text w-12 text-right">{l.avgWatchPercent}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {videoLessons.length === 0 && (
        <div className="bg-surface border border-border rounded-xl p-6 text-center">
          <PlayCircle className="w-10 h-10 text-text-muted mx-auto mb-2" />
          <p className="text-sm text-text-muted">{t("noVideoLessons")}</p>
        </div>
      )}

      {/* ─── Enrollment Trend ──────────────────────── */}
      {data.enrollmentTrend.length > 0 && (
        <div className="bg-surface border border-border rounded-xl p-6">
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp className="w-5 h-5 text-primary" />
            <h3 className="font-semibold text-text">{t("enrollmentTrend")}</h3>
          </div>
          <p className="text-sm text-text-muted mb-4">{t("enrollmentTrendDesc")}</p>
          <div className="flex items-end gap-1 h-32">
            {data.enrollmentTrend.map((e, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1" title={`${e.date}: ${e.count}`}>
                <span className="text-[9px] text-text-muted leading-none">{e.count}</span>
                <div className="w-full bg-primary/80 rounded-t transition-all" style={{ height: `${(e.count / maxEnrollments) * 100}%`, minHeight: e.count > 0 ? "4px" : "1px" }} />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between mt-2 text-[10px] text-text-muted">
            <span>{data.enrollmentTrend[0]?.date}</span>
            <span>{data.enrollmentTrend[data.enrollmentTrend.length - 1]?.date}</span>
          </div>
        </div>
      )}

      {/* ─── Quiz Results ──────────────────────────── */}
      {data.quizzes.length > 0 && (
        <div className="bg-surface border border-border rounded-xl p-6">
          <div className="flex items-center gap-2 mb-1">
            <Zap className="w-5 h-5 text-primary" />
            <h3 className="font-semibold text-text">{t("quizResults")}</h3>
          </div>
          <div className="overflow-x-auto mt-3">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-muted">
                  <th className="text-left p-3 font-medium text-text-muted">{t("quizName")}</th>
                  <th className="text-left p-3 font-medium text-text-muted">{t("quizModuleName")}</th>
                  <th className="text-right p-3 font-medium text-text-muted">{t("quizTotalAttempts")}</th>
                  <th className="text-right p-3 font-medium text-text-muted">{t("quizAverageScore")}</th>
                  <th className="text-right p-3 font-medium text-text-muted">{t("quizPassRate")}</th>
                </tr>
              </thead>
              <tbody>
                {data.quizzes.map((q) => (
                  <tr key={q.lessonId} className="border-t border-border">
                    <td className="p-3 font-medium text-text">{q.title}</td>
                    <td className="p-3 text-text-muted">{q.moduleTitle}</td>
                    <td className="p-3 text-right text-text">{q.totalAttempts}</td>
                    <td className="p-3 text-right">
                      <span className={`font-medium ${q.avgScore >= 70 ? "text-green-600" : q.avgScore >= 40 ? "text-amber-600" : "text-red-600"}`}>{q.avgScore}%</span>
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <span className={`font-medium ${q.passRate >= 70 ? "text-green-600" : q.passRate >= 40 ? "text-amber-600" : "text-red-600"}`}>{q.passRate}%</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${q.passRate >= 70 ? "bg-green-50 text-green-700" : q.passRate >= 40 ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700"}`}>
                          {q.passRate >= 70 ? t("quizExcellentPerformance") : q.passRate >= 40 ? t("quizGoodPerformance") : t("quizLowPerformance")}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── Where Students Stop ───────────────────── */}
      <div className="bg-surface border border-border rounded-xl p-6">
        <div className="flex items-center gap-2 mb-1">
          <AlertCircle className="w-5 h-5 text-primary" />
          <h3 className="font-semibold text-text">{t("whereStudentsStop")}</h3>
        </div>
        <p className="text-sm text-text-muted mb-4">{t("whereStudentsStopDesc")}</p>
        <div className="space-y-3">
          {data.lessons.map((l) => (
            <div key={l.lessonId} className="flex items-center gap-4">
              <div className="w-40 shrink-0 text-right">
                <span className="text-xs text-text-muted truncate block" title={`${l.moduleTitle} → ${l.title}`}>{l.title}</span>
                <span className="text-[10px] text-text-muted">{l.moduleTitle}</span>
              </div>
              <div className="flex-1 flex items-center gap-3">
                <div className="flex-1 h-4 bg-surface-muted rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${l.dropOffRate > 50 ? "bg-red-500" : l.dropOffRate > 25 ? "bg-amber-500" : "bg-green-500"}`}
                    style={{ width: `${l.dropOffRate}%` }} />
                </div>
                <div className="flex items-center gap-2 w-28 justify-end">
                  <span className="text-xs font-medium text-text w-10 text-right">{l.dropOffRate}%</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${l.dropOffRate > 50 ? "bg-red-50 text-red-700" : l.dropOffRate > 25 ? "bg-amber-50 text-amber-700" : "bg-green-50 text-green-700"}`}>
                    {l.dropOffRate > 50 ? t("dropOffHigh") : l.dropOffRate > 25 ? t("dropOffMedium") : t("dropOffLow")}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   Sub-components
   ═══════════════════════════════════════════════════════════ */

function MetricCard({ icon, label, value, accent }: { icon: React.ReactNode; label: string; value: string | number; accent: string }) {
  return (
    <div className={`bg-surface border border-border border-l-4 ${accent} rounded-xl p-4`}>
      <span className="mb-2 block text-text-muted">{icon}</span>
      <div className="text-2xl font-bold text-text">{value}</div>
      <div className="text-xs text-text-muted mt-0.5">{label}</div>
    </div>
  );
}

function JourneyNode({ icon, color, value, label, desc }: { icon: React.ReactNode; color: string; value: string; label: string; desc: string }) {
  return (
    <div className="relative z-10 flex flex-col items-center text-center max-w-[140px]">
      <div className={`w-12 h-12 rounded-full ${color} text-white flex items-center justify-center shadow-md mb-2`}>{icon}</div>
      <span className="text-lg font-bold text-text">{value}</span>
      <span className="text-xs font-medium text-text mt-0.5">{label}</span>
      <span className="text-[10px] text-text-muted mt-0.5 leading-tight">{desc}</span>
    </div>
  );
}
