"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  BookOpen,
  Plus,
  Loader2,
  CheckCircle,
  Clock,
  Archive,
  Edit,
  Star,
  DollarSign,
  Megaphone,
  EyeOff,
  RefreshCw,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { getMyCourses } from "@/actions/instructor";
import { useFeatureFlags } from "@/lib/hooks";
import { unpublishCourse, submitForReview, deleteCourse } from "@/actions/course";

interface Course {
  id: string;
  title: string;
  slug: string;
  status: string;
  enrolledCount: number;
  averageRating: number;
  price: number | null;
  createdAt: Date;
}

export default function InstructorCoursesPage() {
  const t = useTranslations("dashboard.instructor");
  const { isEnabled } = useFeatureFlags();
  const advertiseEnabled = isEnabled("advertising_purchases") !== false;
  const tp = useTranslations("dashboard.instructor.courseLifecycle");
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Dialog state: which course + which action
  const [dialog, setDialog] = useState<{ type: "unpublish" | "delete"; course: Course } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState("");

  const loadCourses = useCallback(() => {
    setLoading(true);
    getMyCourses()
      .then((data) => setCourses(data as Course[]))
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const handleUnpublish = async () => {
    if (!dialog || dialog.type !== "unpublish") return;
    setBusyId(dialog.course.id);
    try {
      await unpublishCourse({ courseId: dialog.course.id });
      setNotice(tp("unpublishSuccess", { title: dialog.course.title }));
      setDialog(null);
      loadCourses();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusyId(null);
    }
  };

  const handleRepublish = async (course: Course) => {
    setBusyId(course.id);
    try {
      await submitForReview({ courseId: course.id });
      setNotice(tp("republishSuccess", { title: course.title }));
      setError(null);
      loadCourses();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!dialog || dialog.type !== "delete" || confirmText !== "DELETE") return;
    setBusyId(dialog.course.id);
    try {
      await deleteCourse({ courseId: dialog.course.id });
      setNotice(tp("deleteSuccess", { title: dialog.course.title }));
      setDialog(null);
      setConfirmText("");
      loadCourses();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const statusIcon = (status: string) => {
    switch (status) {
      case "PUBLISHED":
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case "DRAFT":
        return <Clock className="w-4 h-4 text-yellow-500" />;
      case "PENDING_REVIEW":
        return <Clock className="w-4 h-4 text-blue-500" />;
      case "ARCHIVED":
        return <Archive className="w-4 h-4 text-text-muted" />;
      default:
        return null;
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <BookOpen className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">{t("myCourses")}</h1>
            <p className="text-sm text-text-muted">{t("coursesTotal", { count: courses.length })}</p>
          </div>
        </div>
        <Link
          href="/dashboard/instructor/courses/new"
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          {t("newCourse")}
        </Link>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start justify-between gap-2">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="underline shrink-0">dismiss</button>
        </div>
      )}
      {notice && !error && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700 flex items-start justify-between gap-2">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="underline shrink-0">dismiss</button>
        </div>
      )}

      {courses.length === 0 ? (
        <div className="text-center py-20">
          <BookOpen className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noCoursesCreate")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {courses.map((course) => (
            <div
              key={course.id}
              className="bg-surface border border-border rounded-lg p-4 flex flex-col lg:flex-row lg:items-center gap-4"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <h3 className="font-medium text-text truncate">{course.title}</h3>
                  {statusIcon(course.status)}
                  <span className="text-xs text-text-muted bg-surface-muted px-2 py-0.5 rounded">
                    {course.status}
                  </span>
                  {course.status === "ARCHIVED" && (
                    <span className="text-xs bg-surface-muted text-text-muted px-2 py-0.5 rounded">
                      {tp("studentsKeepAccess")}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-4 text-xs text-text-muted">
                  <span>{t("studentsCount", { count: course.enrolledCount })}</span>
                  <span className="flex items-center gap-1">
                    <Star className="w-3 h-3" />
                    {course.averageRating.toFixed(1)}
                  </span>
                  <span className="flex items-center gap-1">
                    <DollarSign className="w-3 h-3" />
                    {course.price
                      ? `${(Number(course.price) * course.enrolledCount).toLocaleString()} EGP`
                      : t("free")}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  href={`/dashboard/instructor/courses/${course.id}`}
                  className="flex items-center gap-2 px-3 py-2 border border-border rounded-lg text-sm text-text hover:bg-surface-muted transition-colors"
                >
                  <Edit className="w-4 h-4" />
                  {t("manage")}
                </Link>
                {course.status === "PUBLISHED" && (
                  <button
                    onClick={() => setDialog({ type: "unpublish", course })}
                    disabled={busyId === course.id}
                    className="flex items-center gap-2 px-3 py-2 border border-border rounded-lg text-sm text-text hover:bg-surface-muted transition-colors disabled:opacity-50"
                  >
                    {busyId === course.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <EyeOff className="w-4 h-4" />
                    )}
                    {tp("unpublish")}
                  </button>
                )}
                {course.status === "ARCHIVED" && (
                  <>
                    <button
                      onClick={() => handleRepublish(course)}
                      disabled={busyId === course.id}
                      className="flex items-center gap-2 px-3 py-2 border border-primary/40 bg-primary/5 rounded-lg text-sm text-primary hover:bg-primary/10 transition-colors disabled:opacity-50"
                    >
                      {busyId === course.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4" />
                      )}
                      {tp("republish")}
                    </button>
                    <button
                      onClick={() => {
                        setConfirmText("");
                        setDialog({ type: "delete", course });
                      }}
                      disabled={busyId === course.id}
                      className="flex items-center gap-2 px-3 py-2 border border-red-200 rounded-lg text-sm text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                      {tp("delete")}
                    </button>
                  </>
                )}
                {advertiseEnabled && (
                  <Link
                    href={`/dashboard/instructor/advertising/new?course=${course.id}`}
                    className="flex items-center gap-2 px-3 py-2 border border-primary/40 bg-primary/5 rounded-lg text-sm text-primary hover:bg-primary/10 transition-colors"
                  >
                    <Megaphone className="w-4 h-4" />
                    {t("advertiseCourse")}
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Unpublish confirmation */}
      {dialog?.type === "unpublish" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-surface border border-border rounded-xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                <EyeOff className="w-5 h-5 text-amber-600" />
              </div>
              <h3 className="text-lg font-bold text-text">{tp("unpublishTitle")}</h3>
            </div>
            <p className="text-sm text-text-muted mb-2">
              {tp("unpublishBody", { title: dialog.course.title })}
            </p>
            <ul className="text-sm text-text-muted list-disc list-inside mb-5 space-y-1">
              <li>{tp("unpublishPointDiscovery")}</li>
              <li>{tp("unpublishPointEnrolled")}</li>
              <li>{tp("unpublishPointRepublish")}</li>
            </ul>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setDialog(null)}
                disabled={busyId !== null}
                className="px-4 py-2 border border-border rounded-lg text-sm text-text hover:bg-surface-muted"
              >
                {tp("cancel")}
              </button>
              <button
                onClick={handleUnpublish}
                disabled={busyId !== null}
                className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-lg text-sm font-medium hover:bg-amber-600 disabled:opacity-50"
              >
                {busyId ? <Loader2 className="w-4 h-4 animate-spin" /> : <EyeOff className="w-4 h-4" />}
                {tp("unpublish")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {dialog?.type === "delete" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-surface border border-border rounded-xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-text">{tp("deleteTitle")}</h3>
            </div>
            <p className="text-sm text-text-muted mb-2">{tp("deleteBody", { title: dialog.course.title })}</p>
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-4">
              {tp("deleteIrreversible")}
            </p>
            <label className="block text-sm font-medium text-text mb-2">
              {tp("deleteTypeConfirm")}
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              className="w-full px-3 py-2.5 border border-border rounded-lg bg-surface text-text mb-5 focus:outline-none focus:ring-2 focus:ring-red-400/40"
            />
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setDialog(null)}
                disabled={busyId !== null}
                className="px-4 py-2 border border-border rounded-lg text-sm text-text hover:bg-surface-muted"
              >
                {tp("cancel")}
              </button>
              <button
                onClick={handleDelete}
                disabled={busyId !== null || confirmText !== "DELETE"}
                className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {busyId ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                {tp("delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
