"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Loader2,
  BarChart3,
  Upload,
  Download,
  CheckCircle,
  Clock,
  AlertCircle,
  FileText,
  Settings,
  File,
  Users,
  Plus,
  Trash2,
  Eye,
  Zap,
  Target,
  PlayCircle,
  Award,
  AlertTriangle,
  Activity,
  TrendingUp,
  BookOpen,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { usePermission } from "@/lib/hooks";
import { Forbidden } from "@/components/dashboard/forbidden";
import {
  listAnalyticsRequests,
  updateRequestStatus,
  approveAnalyticsRequest,
  updateDeepAnalysisPrices,
  getDeepAnalysisPrices,
  listCoursesForAdminAnalytics,
  getCourseBehaviorAnalytics,
  listAllAnalyticsAccess,
  grantAnalyticsAccess,
  revokeAnalyticsAccess,
  listInstructorsForGrant,
  listCoursesForGrant,
  type AnalysisRequestRecord,
  type CourseBehaviorAnalytics,
  type AnalyticsAccessRecord,
} from "@/actions/analytics";

type Tab = "analytics" | "queue" | "grant" | "prices";

export default function AdminStudentAnalyticsPage() {
  const t = useTranslations("dashboard.admin.studentAnalytics");
  const { can, ready } = usePermission();
  const [activeTab, setActiveTab] = useState<Tab>("analytics");

  if (!ready) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }
  if (!can("superadmin.analytics.view")) return <Forbidden />;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3 mb-2">
        <BarChart3 className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
          <p className="text-sm text-text-muted">{t("subtitle")}</p>
        </div>
      </div>

      <div className="flex gap-2 border-b border-border overflow-x-auto">
        {([
          ["analytics", t("tabAnalytics")],
          ["queue", t("tabQueue")],
          ["grant", t("tabGrant")],
          ["prices", t("tabPrices")],
        ] as [Tab, string][]).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === key
                ? "border-primary text-primary"
                : "border-transparent text-text-muted hover:text-text"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === "analytics" && <CourseAnalyticsTab t={t} />}
      {activeTab === "queue" && <RequestQueueTab t={t} />}
      {activeTab === "grant" && <GrantAccessTab t={t} />}
      {activeTab === "prices" && <PriceSettingsTab t={t} />}
    </div>
  );
}

function CourseAnalyticsTab({ t }: { t: ReturnType<typeof useTranslations> }) {
  const [courses, setCourses] = useState<{ id: string; title: string; slug: string; enrolledCount: number; instructorName: string }[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");
  const [analytics, setAnalytics] = useState<CourseBehaviorAnalytics | null>(null);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  useEffect(() => {
    listCoursesForAdminAnalytics()
      .then((c) => {
        setCourses(c);
        if (c.length > 0) setSelectedCourseId(c[0].id);
      })
      .catch(() => {})
      .finally(() => setLoadingCourses(false));
  }, []);

  useEffect(() => {
    if (!selectedCourseId) return;
    setLoadingAnalytics(true);
    setAnalytics(null);
    getCourseBehaviorAnalytics(selectedCourseId)
      .then(setAnalytics)
      .catch(() => {})
      .finally(() => setLoadingAnalytics(false));
  }, [selectedCourseId]);

  return (
    <div className="space-y-4">
      <div className="bg-surface border border-border rounded-xl p-4">
        <label className="text-sm font-medium text-text-muted mb-2 block">{t("selectCourse")}</label>
        {loadingCourses ? (
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        ) : (
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} — {c.instructorName} ({c.enrolledCount} students)
              </option>
            ))}
          </select>
        )}
      </div>

      {loadingAnalytics && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      )}

      {analytics && <AnalyticsDashboard data={analytics} t={t} />}
    </div>
  );
}

function RequestQueueTab({ t }: { t: ReturnType<typeof useTranslations> }) {
  const [requests, setRequests] = useState<AnalysisRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true);
      const status = statusFilter === "ALL" ? undefined : statusFilter;
      const data = await listAnalyticsRequests(status);
      setRequests(data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => { loadRequests(); }, [loadRequests]);

  const handleApprove = async (requestId: string) => {
    setUpdatingId(requestId);
    setError(null);
    try {
      const result = await approveAnalyticsRequest(requestId);
      setSuccess(t("approvedAccess", { count: result.accessCount }));
      await loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleStartReview = async (requestId: string) => {
    setUpdatingId(requestId);
    setError(null);
    try {
      await updateRequestStatus(requestId, "IN_PROGRESS");
      setSuccess(t("statusUpdated"));
      await loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-2 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />{error}
        </div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-2 text-sm text-green-700">
          <CheckCircle className="w-4 h-4 shrink-0" />{success}
        </div>
      )}

      <div className="flex items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
        >
          <option value="ALL">{t("filterAll")}</option>
          <option value="PENDING">{t("statusPending")}</option>
          <option value="IN_PROGRESS">{t("statusInProgress")}</option>
          <option value="DELIVERED">{t("statusDelivered")}</option>
          <option value="CANCELLED">{t("statusCancelled")}</option>
        </select>
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface-muted">
                <th className="text-left p-3 font-medium text-text-muted">{t("instructor")}</th>
                <th className="text-left p-3 font-medium text-text-muted">{t("items")}</th>
                <th className="text-left p-3 font-medium text-text-muted">{t("note")}</th>
                <th className="text-right p-3 font-medium text-text-muted">{t("price")}</th>
                <th className="text-center p-3 font-medium text-text-muted">{t("status")}</th>
                <th className="text-left p-3 font-medium text-text-muted">{t("date")}</th>
                <th className="text-center p-3 font-medium text-text-muted">{t("actions")}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="p-8 text-center"><Loader2 className="w-5 h-5 animate-spin text-primary mx-auto" /></td></tr>
              ) : requests.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-text-muted">{t("noRequests")}</td></tr>
              ) : (
                requests.map((req) => (
                  <tr key={req.id} className="border-t border-border">
                    <td className="p-3">
                      <p className="font-medium text-text text-sm">{req.instructorName}</p>
                      <p className="text-xs text-text-muted">{req.instructorEmail}</p>
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1">
                        {req.courseIds.map((ci) => (
                          <span key={ci.id} className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded ${ci.type === "course" ? "bg-blue-50 text-blue-700" : "bg-purple-50 text-purple-700"}`}>
                            {ci.type === "course" ? <FileText className="w-3 h-3" /> : <File className="w-3 h-3" />}{ci.title}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="p-3 text-text-muted text-xs max-w-[200px] truncate" title={req.message}>{req.message}</td>
                    <td className="p-3 text-right font-medium text-text">EGP {req.totalPrice}</td>
                    <td className="p-3 text-center"><StatusBadge status={req.status} t={t} /></td>
                    <td className="p-3 text-text-muted text-xs">{new Date(req.createdAt).toLocaleDateString()}</td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        {(req.status === "PENDING" || req.status === "IN_PROGRESS") && (
                          <>
                            {req.status === "PENDING" && (
                              <button onClick={() => handleStartReview(req.id)} disabled={updatingId === req.id}
                                className="text-xs text-blue-600 hover:text-blue-800 transition-colors disabled:opacity-50">
                                {updatingId === req.id ? <Loader2 className="w-3 h-3 animate-spin inline" /> : t("startReview")}
                              </button>
                            )}
                            <button onClick={() => handleApprove(req.id)} disabled={updatingId === req.id}
                              className="text-xs text-green-600 hover:text-green-800 font-medium transition-colors disabled:opacity-50">
                              {updatingId === req.id ? <Loader2 className="w-3 h-3 animate-spin inline" /> : t("approve")}
                            </button>
                          </>
                        )}
                        {req.status === "DELIVERED" && req.reportFileUrl && (
                          <a href={req.reportFileUrl} target="_blank" rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors">
                            <Download className="w-3 h-3" />{req.reportFileName ?? t("viewReport")}
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function GrantAccessTab({ t }: { t: ReturnType<typeof useTranslations> }) {
  const [instructors, setInstructors] = useState<{ id: string; name: string; email: string }[]>([]);
  const [courses, setCourses] = useState<{ id: string; title: string; slug: string; instructorName: string }[]>([]);
  const [accessList, setAccessList] = useState<AnalyticsAccessRecord[]>([]);
  const [selectedInstructor, setSelectedInstructor] = useState<string>("");
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [granting, setGranting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [i, c, a] = await Promise.all([listInstructorsForGrant(), listCoursesForGrant(), listAllAnalyticsAccess()]);
      setInstructors(i);
      setCourses(c);
      setAccessList(a);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleGrant = async () => {
    if (!selectedInstructor || selectedCourses.length === 0) return;
    setGranting(true);
    setError(null);
    try {
      const result = await grantAnalyticsAccess(selectedInstructor, selectedCourses);
      setSuccess(t("grantedAccess", { count: result.granted }));
      setSelectedCourses([]);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setGranting(false);
    }
  };

  const handleRevoke = async (instructorId: string, courseId: string) => {
    try {
      await revokeAnalyticsAccess(instructorId, [courseId]);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-2 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />{error}
        </div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-2 text-sm text-green-700">
          <CheckCircle className="w-4 h-4 shrink-0" />{success}
        </div>
      )}

      <div className="bg-surface border border-border rounded-xl p-6 space-y-4">
        <h2 className="font-semibold text-text flex items-center gap-2"><Plus className="w-4 h-4" />{t("grantNewAccess")}</h2>

        <div className="space-y-2">
          <label className="text-sm font-medium text-text-muted">{t("selectInstructor")}</label>
          <select value={selectedInstructor} onChange={(e) => setSelectedInstructor(e.target.value)}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm">
            <option value="">{t("chooseInstructor")}</option>
            {instructors.map((i) => (
              <option key={i.id} value={i.id}>{i.name} ({i.email})</option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-text-muted">{t("selectCourses")}</label>
          <div className="max-h-48 overflow-y-auto border border-border rounded-lg">
            {courses.map((c) => (
              <label key={c.id} className="flex items-center gap-3 px-3 py-2 hover:bg-surface-muted cursor-pointer border-b border-border last:border-0">
                <input
                  type="checkbox"
                  checked={selectedCourses.includes(c.id)}
                  onChange={(e) => {
                    if (e.target.checked) setSelectedCourses((prev) => [...prev, c.id]);
                    else setSelectedCourses((prev) => prev.filter((id) => id !== c.id));
                  }}
                  className="rounded border-border"
                />
                <div>
                  <p className="text-sm text-text">{c.title}</p>
                  <p className="text-xs text-text-muted">{c.instructorName}</p>
                </div>
              </label>
            ))}
          </div>
        </div>

        <button onClick={handleGrant} disabled={granting || !selectedInstructor || selectedCourses.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50">
          {granting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          {t("grantAccess")}
        </button>
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold text-text flex items-center gap-2"><Eye className="w-4 h-4" />{t("existingAccess")}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface-muted">
                <th className="text-left p-3 font-medium text-text-muted">{t("instructor")}</th>
                <th className="text-left p-3 font-medium text-text-muted">{t("course")}</th>
                <th className="text-center p-3 font-medium text-text-muted">{t("source")}</th>
                <th className="text-left p-3 font-medium text-text-muted">{t("date")}</th>
                <th className="text-center p-3 font-medium text-text-muted">{t("actions")}</th>
              </tr>
            </thead>
            <tbody>
              {accessList.length === 0 ? (
                <tr><td colSpan={5} className="p-8 text-center text-text-muted">{t("noAccess")}</td></tr>
              ) : (
                accessList.map((a) => (
                  <tr key={a.id} className="border-t border-border">
                    <td className="p-3">
                      <p className="font-medium text-text text-sm">{a.instructorName}</p>
                      <p className="text-xs text-text-muted">{a.instructorEmail}</p>
                    </td>
                    <td className="p-3 text-text text-sm">{a.courseTitle}</td>
                    <td className="p-3 text-center">
                      <span className={`text-xs px-2 py-0.5 rounded ${a.source === "REQUEST" ? "bg-blue-50 text-blue-700" : "bg-green-50 text-green-700"}`}>
                        {a.source === "REQUEST" ? t("sourceRequest") : t("sourceGrant")}
                      </span>
                    </td>
                    <td className="p-3 text-text-muted text-xs">{new Date(a.createdAt).toLocaleDateString()}</td>
                    <td className="p-3 text-center">
                      <button onClick={() => handleRevoke(a.instructorId, a.courseId)}
                        className="text-xs text-red-600 hover:text-red-800 transition-colors">
                        <Trash2 className="w-3 h-3 inline" /> {t("revoke")}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function PriceSettingsTab({ t }: { t: ReturnType<typeof useTranslations> }) {
  const [coursePrice, setCoursePrice] = useState<number>(50);
  const [diplomaPrice, setDiplomaPrice] = useState<number>(100);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    getDeepAnalysisPrices()
      .then((p) => { setCoursePrice(p.coursePrice); setDiplomaPrice(p.diplomaPrice); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await updateDeepAnalysisPrices(coursePrice, diplomaPrice);
      setSuccess(t("pricesUpdated"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;

  return (
    <div className="bg-surface border border-border rounded-xl p-6 space-y-6">
      <div className="flex items-center gap-2"><Settings className="w-5 h-5 text-text-muted" /><h2 className="font-semibold text-text">{t("priceSettingsTitle")}</h2></div>
      <p className="text-sm text-text-muted">{t("priceSettingsDesc")}</p>

      {error && <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{error}</div>}
      {success && <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-sm text-green-700">{success}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-medium text-text">{t("coursePriceLabel")}</label>
          <div className="flex items-center gap-2">
            <input type="number" value={coursePrice} onChange={(e) => setCoursePrice(Number(e.target.value))} min={0}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm" />
            <span className="text-sm text-text-muted shrink-0">EGP</span>
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-text">{t("diplomaPriceLabel")}</label>
          <div className="flex items-center gap-2">
            <input type="number" value={diplomaPrice} onChange={(e) => setDiplomaPrice(Number(e.target.value))} min={0}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm" />
            <span className="text-sm text-text-muted shrink-0">EGP</span>
          </div>
        </div>
      </div>

      <button onClick={handleSave} disabled={saving || coursePrice < 0 || diplomaPrice < 0}
        className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50">
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Settings className="w-4 h-4" />}{t("savePrices")}
      </button>
    </div>
  );
}

function StatusBadge({ status, t }: { status: AnalysisRequestRecord["status"]; t: ReturnType<typeof useTranslations> }) {
  const map: Record<string, { bg: string; text: string; icon: React.ReactNode }> = {
    PENDING: { bg: "bg-amber-50 text-amber-700", text: t("statusPending"), icon: <Clock className="w-3 h-3" /> },
    IN_PROGRESS: { bg: "bg-blue-50 text-blue-700", text: t("statusInProgress"), icon: <Loader2 className="w-3 h-3 animate-spin" /> },
    DELIVERED: { bg: "bg-green-50 text-green-700", text: t("statusDelivered"), icon: <CheckCircle className="w-3 h-3" /> },
    CANCELLED: { bg: "bg-gray-50 text-gray-700", text: t("statusCancelled"), icon: <AlertCircle className="w-3 h-3" /> },
  };
  const s = map[status] ?? map.PENDING;
  return <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${s.bg}`}>{s.icon}{s.text}</span>;
}

function AnalyticsDashboard({ data, t }: { data: CourseBehaviorAnalytics; t: ReturnType<typeof useTranslations> }) {
  const completionRate = data.totalEnrolled > 0 ? Math.round((data.totalCompleted / data.totalEnrolled) * 100) : 0;
  const videoLessons = data.lessons.filter((l) => l.type === "VIDEO");
  const maxEnrollments = data.enrollmentTrend.length > 0 ? Math.max(...data.enrollmentTrend.map((e) => e.count), 1) : 1;

  const moduleStats = (() => {
    const modMap = new Map<string, { title: string; lessons: typeof data.lessons; totalStarted: number; totalCompleted: number; avgDropOff: number }>();
    for (const l of data.lessons) {
      const existing = modMap.get(l.moduleTitle);
      if (existing) {
        existing.lessons.push(l);
        existing.totalStarted = Math.max(existing.totalStarted, l.totalStarted);
        existing.totalCompleted = Math.min(existing.totalCompleted, l.totalCompleted);
        existing.avgDropOff = Math.round(existing.lessons.reduce((s, x) => s + x.dropOffRate, 0) / existing.lessons.length);
      } else {
        modMap.set(l.moduleTitle, { title: l.moduleTitle, lessons: [l], totalStarted: l.totalStarted, totalCompleted: l.totalCompleted, avgDropOff: l.dropOffRate });
      }
    }
    return Array.from(modMap.values());
  })();

  return (
    <div className="space-y-8">
      {/* ─── Key Metrics ────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <MetricCard icon={<Users className="w-5 h-5" />} label={t("enrolledStudents")} value={data.totalEnrolled} accent="border-blue-500" />
        <MetricCard icon={<Activity className="w-5 h-5" />} label={t("activeStudents")} value={data.totalActive} accent="border-green-500" />
        <MetricCard icon={<Award className="w-5 h-5" />} label={t("completedStudents")} value={data.totalCompleted} accent="border-purple-500" />
        <MetricCard icon={<TrendingUp className="w-5 h-5" />} label={t("completionRate")} value={`${completionRate}%`} accent="border-amber-500" />
        <MetricCard icon={<Target className="w-5 h-5" />} label={t("averageProgress")} value={`${data.averageProgressPercent}%`} accent="border-cyan-500" />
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

      {/* ─── Student Progression ────────────────────── */}
      <div className="bg-surface border border-border rounded-xl p-6">
        <div className="flex items-center gap-2 mb-1">
          <BarChart3 className="w-5 h-5 text-primary" />
          <h3 className="font-semibold text-text">{t("studentProgression")}</h3>
        </div>
        <p className="text-sm text-text-muted mb-4">{t("lessonStartedLabel", { count: data.lessons[0]?.totalStarted ?? 0 })}</p>
        <div className="space-y-3">
          {data.lessons.map((l) => (
            <div key={l.lessonId} className="flex items-center gap-4">
              <div className="w-32 shrink-0 text-right">
                <span className="text-xs text-text-muted truncate block" title={`${l.moduleTitle} → ${l.title}`}>{l.title}</span>
                <span className="text-[10px] text-text-muted">{l.moduleTitle}</span>
              </div>
              <div className="flex-1 flex items-center gap-2">
                <div className="flex-1 h-5 bg-surface-muted rounded-full overflow-hidden relative">
                  <div className="absolute inset-y-0 left-0 bg-blue-200 rounded-full" style={{ width: `${l.totalStarted > 0 ? 100 : 0}%` }} />
                  <div className="absolute inset-y-0 left-0 bg-blue-500 rounded-full transition-all" style={{ width: `${l.completionRate}%` }} />
                </div>
                <span className="text-xs font-medium text-text w-12 text-right">{l.completionRate}%</span>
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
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

function MetricCard({ icon, label, value, accent }: { icon: React.ReactNode; label: string; value: string | number; accent: string }) {
  return (
    <div className={`bg-surface border border-border border-l-4 ${accent} rounded-xl p-4`}>
      <span className="mb-2 block text-text-muted">{icon}</span>
      <div className="text-2xl font-bold text-text">{value}</div>
      <div className="text-xs text-text-muted mt-0.5">{label}</div>
    </div>
  );
}
