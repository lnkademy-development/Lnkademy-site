"use client";

import { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import {
  BookOpen,
  Edit,
  Users,
  Star,
  DollarSign,
  Send,
  Loader2,
  Bot,
  MessageSquare,
  Settings,
  ArrowLeft,
  CheckCircle,
  Clock,
  Archive,
  Eye,
  ClipboardList,
  HelpCircle,
} from "lucide-react";
import { getCourseForInstructor, toggleCourseAiAssistant, toggleCourseCommunity, submitForReview } from "@/actions/course";

interface CourseDetail {
  id: string;
  title: string;
  slug: string;
  status: string;
  price: number | null;
  level: string;
  language: string;
  enrolledCount: number;
  averageRating: number;
  isFeatured: boolean;
  aiAssistantEnabled: boolean;
  communityEnabled: boolean;
  createdAt: Date;
  category: { id: string; name: string; slug: string };
  _count: { modules: number; enrollments: number; reviews: number };
}

const STATUS_CONFIG: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  PUBLISHED: { icon: <CheckCircle className="w-4 h-4" />, color: "text-green-600 bg-green-50", label: "Published" },
  DRAFT: { icon: <Clock className="w-4 h-4" />, color: "text-yellow-600 bg-yellow-50", label: "Draft" },
  PENDING_REVIEW: { icon: <Clock className="w-4 h-4" />, color: "text-blue-600 bg-blue-50", label: "Pending Review" },
  ARCHIVED: { icon: <Archive className="w-4 h-4" />, color: "text-text-muted bg-surface-muted", label: "Archived" },
};

function ToggleSwitch({ enabled, onToggle, disabled }: { enabled: boolean; onToggle: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onToggle}
      disabled={disabled}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
        enabled ? "bg-primary" : "bg-gray-300"
      } ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
        enabled ? "translate-x-6" : "translate-x-1"
      }`} />
    </button>
  );
}

export default function CourseControlCenter({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getCourseForInstructor(id);
      setCourse(data as unknown as CourseDetail);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const handleToggleAi = async () => {
    if (!course) return;
    setToggling("ai");
    try {
      await toggleCourseAiAssistant(course.id, !course.aiAssistantEnabled);
      setCourse({ ...course, aiAssistantEnabled: !course.aiAssistantEnabled });
    } catch (e) {
      setError(String(e));
    } finally {
      setToggling(null);
    }
  };

  const handleToggleCommunity = async () => {
    if (!course) return;
    setToggling("community");
    try {
      await toggleCourseCommunity(course.id, !course.communityEnabled);
      setCourse({ ...course, communityEnabled: !course.communityEnabled });
    } catch (e) {
      setError(String(e));
    } finally {
      setToggling(null);
    }
  };

  const handleSubmitForReview = async () => {
    if (!course) return;
    setSubmitting(true);
    try {
      await submitForReview({ courseId: course.id });
      setCourse({ ...course, status: "PENDING_REVIEW" });
    } catch (e) {
      setError(String(e));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error && !course) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Link href="/dashboard/instructor/courses" className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text mb-4">
          <ArrowLeft className="w-4 h-4" /> Back to Courses
        </Link>
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">{error}</div>
      </div>
    );
  }

  if (!course) return null;

  const status = STATUS_CONFIG[course.status] || STATUS_CONFIG.DRAFT;

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <Link href="/dashboard/instructor/courses" className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text">
        <ArrowLeft className="w-4 h-4" /> Back to Courses
      </Link>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="underline text-xs">dismiss</button>
        </div>
      )}

      {/* ─── Course Overview ─────────────────────────── */}
      <div className="bg-surface border border-border rounded-xl p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-text">{course.title}</h1>
            <div className="flex items-center gap-2 mt-1">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                {status.icon} {status.label}
              </span>
              <span className="text-xs text-text-muted">{course.category.name}</span>
              <span className="text-xs text-text-muted">•</span>
              <span className="text-xs text-text-muted">{course.level}</span>
              <span className="text-xs text-text-muted">•</span>
              <span className="text-xs text-text-muted">{course.language === "EN" ? "English" : "Arabic"}</span>
            </div>
          </div>
          <Link
            href={`/courses/${course.slug}`}
            target="_blank"
            className="flex items-center gap-1 px-3 py-1.5 border border-border rounded-lg text-xs text-text-muted hover:text-text hover:border-primary/30 transition-colors"
          >
            <Eye className="w-3 h-3" /> View Live
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-surface-muted rounded-lg p-3">
            <div className="flex items-center gap-2 text-text-muted mb-1">
              <Users className="w-4 h-4" /> <span className="text-xs">Students</span>
            </div>
            <p className="text-xl font-bold text-text">{course.enrolledCount}</p>
          </div>
          <div className="bg-surface-muted rounded-lg p-3">
            <div className="flex items-center gap-2 text-text-muted mb-1">
              <Star className="w-4 h-4" /> <span className="text-xs">Rating</span>
            </div>
            <p className="text-xl font-bold text-text">{course.averageRating > 0 ? course.averageRating.toFixed(1) : "—"}</p>
          </div>
          <div className="bg-surface-muted rounded-lg p-3">
            <div className="flex items-center gap-2 text-text-muted mb-1">
              <DollarSign className="w-4 h-4" /> <span className="text-xs">Price</span>
            </div>
            <p className="text-xl font-bold text-text">{course.price ? `${Number(course.price).toLocaleString()} EGP` : "Free"}</p>
          </div>
          <div className="bg-surface-muted rounded-lg p-3">
            <div className="flex items-center gap-2 text-text-muted mb-1">
              <BookOpen className="w-4 h-4" /> <span className="text-xs">Modules</span>
            </div>
            <p className="text-xl font-bold text-text">{course._count.modules}</p>
          </div>
        </div>
      </div>

      {/* ─── Feature Toggles ────────────────────────── */}
      <div className="bg-surface border border-border rounded-xl p-6">
        <h2 className="text-lg font-bold text-text mb-4 flex items-center gap-2">
          <Settings className="w-5 h-5 text-text-muted" /> Feature Toggles
        </h2>
        <div className="space-y-4">
          <div className="flex items-center justify-between py-3 border-b border-border last:border-b-0">
            <div className="flex items-center gap-3">
              <Bot className="w-5 h-5 text-purple-500" />
              <div>
                <p className="font-medium text-text">AI Assistant</p>
                <p className="text-xs text-text-muted">Show AI chat panel on the learning page for students</p>
              </div>
            </div>
            <ToggleSwitch
              enabled={course.aiAssistantEnabled}
              onToggle={handleToggleAi}
              disabled={toggling === "ai"}
            />
          </div>
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-3">
              <MessageSquare className="w-5 h-5 text-blue-500" />
              <div>
                <p className="font-medium text-text">Community / Discussion</p>
                <p className="text-xs text-text-muted">Show the discussion tab on the learning page for students</p>
              </div>
            </div>
            <ToggleSwitch
              enabled={course.communityEnabled}
              onToggle={handleToggleCommunity}
              disabled={toggling === "community"}
            />
          </div>
        </div>
      </div>

      {/* ─── Quick Actions ──────────────────────────── */}
      <div className="bg-surface border border-border rounded-xl p-6">
        <h2 className="text-lg font-bold text-text mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Link
            href={`/dashboard/instructor/courses/${course.id}/edit`}
            className="flex items-center gap-3 p-4 border border-border rounded-lg hover:bg-surface-muted transition-colors"
          >
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Edit className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="font-medium text-text">Edit Content</p>
              <p className="text-xs text-text-muted">Modules, lessons, attachments</p>
            </div>
          </Link>

          <Link
            href={`/dashboard/instructor/courses/${course.id}/edit/details`}
            className="flex items-center gap-3 p-4 border border-border rounded-lg hover:bg-surface-muted transition-colors"
          >
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Settings className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="font-medium text-text">Edit Details</p>
              <p className="text-xs text-text-muted">Title, description, pricing, category</p>
            </div>
          </Link>

          {course.status === "DRAFT" && (
            <button
              onClick={handleSubmitForReview}
              disabled={submitting}
              className="flex items-center gap-3 p-4 border border-border rounded-lg hover:bg-surface-muted transition-colors text-left disabled:opacity-50"
            >
              <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                {submitting ? <Loader2 className="w-5 h-5 text-blue-500 animate-spin" /> : <Send className="w-5 h-5 text-blue-500" />}
              </div>
              <div>
                <p className="font-medium text-text">Submit for Review</p>
                <p className="text-xs text-text-muted">Send to admin for publishing</p>
              </div>
            </button>
          )}

          <Link
            href={`/dashboard/instructor/courses/${course.id}/reviews`}
            className="flex items-center gap-3 p-4 border border-border rounded-lg hover:bg-surface-muted transition-colors"
          >
            <div className="w-10 h-10 rounded-lg bg-warning/10 flex items-center justify-center">
              <ClipboardList className="w-5 h-5 text-warning" />
            </div>
            <div>
              <p className="font-medium text-text">Peer Reviews & Rubric</p>
              <p className="text-xs text-text-muted">Review submissions, assign reviewers, edit rubric</p>
            </div>
          </Link>

          <Link
            href={`/dashboard/instructor/courses/${course.id}/quiz-reviews`}
            className="flex items-center gap-3 p-4 border border-border rounded-lg hover:bg-surface-muted transition-colors"
          >
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <HelpCircle className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="font-medium text-text">Quiz Grading</p>
              <p className="text-xs text-text-muted">Review short-answer quiz submissions</p>
            </div>
          </Link>

          <Link
            href={`/courses/${course.slug}/learn`}
            target="_blank"
            className="flex items-center gap-3 p-4 border border-border rounded-lg hover:bg-surface-muted transition-colors"
          >
            <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
              <Eye className="w-5 h-5 text-green-500" />
            </div>
            <div>
              <p className="font-medium text-text">Preview as Student</p>
              <p className="text-xs text-text-muted">See the learning experience</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
