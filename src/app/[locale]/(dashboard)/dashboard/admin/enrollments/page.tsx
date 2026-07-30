"use client";

import { useEffect, useState, useCallback } from "react";
import {
  BookOpen,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { listEnrollments } from "@/actions/admin";

interface Enrollment {
  id: string;
  userId: string;
  courseId: string;
  status: string;
  progressPercent: number;
  enrolledAt: Date;
  completedAt: Date | null;
  user: { id: string; name: string; email: string };
  course: { id: string; title: string; slug: string };
}

const STATUS_FILTERS = ["ALL", "ACTIVE", "COMPLETED", "CANCELLED", "REJECTED"];

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: "bg-green-100 text-green-700",
  COMPLETED: "bg-blue-100 text-blue-700",
  CANCELLED: "bg-gray-100 text-gray-700",
  REJECTED: "bg-red-100 text-red-700",
};

export default function AdminEnrollmentsPage() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchUser, setSearchUser] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (p: number, status: string) => {
    setLoading(true);
    try {
      const data = await listEnrollments({
        status: status === "ALL" ? undefined : status,
        page: p,
      });
      setEnrollments(data.enrollments);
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

  const filtered = searchUser
    ? enrollments.filter(
        (e) =>
          e.user.name.toLowerCase().includes(searchUser.toLowerCase()) ||
          e.user.email.toLowerCase().includes(searchUser.toLowerCase())
      )
    : enrollments;

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <BookOpen className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">Enrollments</h1>
          <p className="text-sm text-text-muted">{total} total enrollments</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">dismiss</button>
        </div>
      )}

      <div className="flex items-center gap-4 mb-6">
        <div className="flex gap-2">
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
              {s}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={searchUser}
          onChange={(e) => setSearchUser(e.target.value)}
          placeholder="Filter by student name or email..."
          className="flex-1 max-w-xs px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <BookOpen className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">No enrollments found</p>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-muted">
                <th className="text-left px-4 py-3 text-text-muted font-medium">Student</th>
                <th className="text-left px-4 py-3 text-text-muted font-medium">Course</th>
                <th className="text-left px-4 py-3 text-text-muted font-medium">Status</th>
                <th className="text-left px-4 py-3 text-text-muted font-medium">Progress</th>
                <th className="text-left px-4 py-3 text-text-muted font-medium">Enrolled</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((enr) => (
                <tr key={enr.id} className="border-b border-border last:border-0 hover:bg-surface-muted/50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-text">{enr.user.name}</p>
                    <p className="text-xs text-text-muted">{enr.user.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-text">{enr.course.title}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 text-xs rounded font-medium ${STATUS_COLORS[enr.status] ?? "bg-gray-100 text-gray-700"}`}>
                      {enr.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-1.5 bg-surface-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full"
                          style={{ width: `${enr.progressPercent}%` }}
                        />
                      </div>
                      <span className="text-xs text-text-muted">{Math.round(enr.progressPercent)}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-text-muted">
                    {new Date(enr.enrolledAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
