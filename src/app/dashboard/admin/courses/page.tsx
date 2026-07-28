"use client";

import { useEffect, useState, useCallback } from "react";
import {
  FileText,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
  CheckCircle,
  XCircle,
  Star,
  StarOff,
} from "lucide-react";
import { listAllCourses, featureCourse, unfeatureCourse } from "@/actions/admin";
import { publishCourse, unpublishCourse } from "@/actions/course";
import Link from "next/link";

interface Course {
  id: string;
  title: string;
  slug: string;
  status: string;
  isFeatured: boolean;
  price: number;
  averageRating: number;
  enrolledCount: number;
  createdAt: Date;
  updatedAt: Date;
  instructor: { id: string; name: string; email: string };
  category: { id: string; name: string; slug: string } | null;
  _count: { enrollments: number; reviews: number; modules: number };
}

const STATUS_FILTERS = ["ALL", "PENDING_REVIEW", "DRAFT", "PUBLISHED", "ARCHIVED"];

const STATUS_COLORS: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700",
  PENDING_REVIEW: "bg-yellow-100 text-yellow-700",
  PUBLISHED: "bg-green-100 text-green-700",
  ARCHIVED: "bg-red-100 text-red-700",
};

export default function AdminCoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const load = useCallback(async (p: number, status: string) => {
    setLoading(true);
    try {
      const data = await listAllCourses(status === "ALL" ? undefined : status, p);
      setCourses(data.courses);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(page, statusFilter);
  }, [page, statusFilter, load]);

  const handlePublish = async (courseId: string) => {
    setProcessingId(courseId);
    try {
      await publishCourse({ courseId });
      await load(page, statusFilter);
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleUnpublish = async (courseId: string) => {
    setProcessingId(courseId);
    try {
      await unpublishCourse({ courseId, reason: "Unpublished by admin" });
      await load(page, statusFilter);
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleFeature = async (courseId: string) => {
    setProcessingId(courseId);
    try {
      await featureCourse(courseId);
      await load(page, statusFilter);
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleUnfeature = async (courseId: string) => {
    setProcessingId(courseId);
    try {
      await unfeatureCourse(courseId);
      await load(page, statusFilter);
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <FileText className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">Course Review Queue</h1>
          <p className="text-sm text-text-muted">{total} courses</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">dismiss</button>
        </div>
      )}

      <div className="flex gap-2 mb-6">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            onClick={() => { setStatusFilter(s); setPage(1); }}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              statusFilter === s
                ? "bg-primary text-white"
                : "bg-surface-muted text-text-muted hover:text-text"
            }`}
          >
            {s.replace("_", " ")}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : courses.length === 0 ? (
        <div className="text-center py-20">
          <FileText className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">No courses found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {courses.map((course) => (
            <div key={course.id} className="bg-surface border border-border rounded-lg p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <Link
                      href={`/courses/${course.slug}`}
                      className="font-medium text-text hover:text-primary"
                    >
                      {course.title}
                    </Link>
                    <span className={`px-2 py-0.5 text-xs rounded font-medium ${STATUS_COLORS[course.status] ?? "bg-gray-100 text-gray-700"}`}>
                      {course.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="text-xs text-text-muted">
                    by {course.instructor.name} | {course.category?.name ?? "Uncategorized"} | {course._count.modules} modules | {course._count.enrollments} enrolled | {course._count.reviews} reviews
                  </p>
                  <p className="text-xs text-text-muted mt-1">
                    Price: {course.price > 0 ? `${course.price.toLocaleString()} EGP` : "Free"} | Rating: {course.averageRating > 0 ? course.averageRating.toFixed(1) : "N/A"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/courses/${course.slug}`}
                    className="p-2 text-text-muted hover:text-primary rounded-lg hover:bg-surface-muted"
                  >
                    <Eye className="w-4 h-4" />
                  </Link>
                  {course.status === "PUBLISHED" && (
                    <button
                      onClick={() => course.isFeatured ? handleUnfeature(course.id) : handleFeature(course.id)}
                      disabled={processingId === course.id}
                      className={`p-2 rounded-lg text-xs font-medium disabled:opacity-50 ${
                        course.isFeatured
                          ? "text-amber-600 hover:bg-amber-50 border border-amber-200"
                          : "text-text-muted hover:text-amber-600 hover:bg-amber-50"
                      }`}
                      title={course.isFeatured ? "Remove from featured" : "Feature on homepage"}
                    >
                      {course.isFeatured ? <StarOff className="w-4 h-4" /> : <Star className="w-4 h-4" />}
                    </button>
                  )}
                  {course.status === "PENDING_REVIEW" && (
                    <button
                      onClick={() => handlePublish(course.id)}
                      disabled={processingId === course.id}
                      className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-medium hover:bg-green-700 disabled:opacity-50"
                    >
                      {processingId === course.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <CheckCircle className="w-3 h-3" />
                      )}
                      Publish
                    </button>
                  )}
                  {course.status === "PUBLISHED" && (
                    <button
                      onClick={() => handleUnpublish(course.id)}
                      disabled={processingId === course.id}
                      className="flex items-center gap-1 px-3 py-1.5 border border-red-200 text-red-600 rounded-lg text-xs font-medium hover:bg-red-50 disabled:opacity-50"
                    >
                      <XCircle className="w-3 h-3" />
                      Unpublish
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4 mt-6">
          <button
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page === 1}
            className="flex items-center gap-1 px-3 py-2 text-sm text-text-muted hover:text-text disabled:opacity-50"
          >
            <ChevronLeft className="w-4 h-4" /> Prev
          </button>
          <span className="text-sm text-text-muted">Page {page} of {totalPages}</span>
          <button
            onClick={() => setPage(Math.min(totalPages, page + 1))}
            disabled={page === totalPages}
            className="flex items-center gap-1 px-3 py-2 text-sm text-text-muted hover:text-text disabled:opacity-50"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
