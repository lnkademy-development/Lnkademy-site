"use client";

import { useState, useEffect } from "react";
import { listAllCertificates, getCertificateStats } from "@/actions/super-admin";
import { Search, Award, ChevronLeft, ChevronRight } from "lucide-react";

interface CertificateEntry {
  id: string;
  verificationCode: string;
  issuedAt: string;
  user: { id: string; name: string; email: string };
  course: {
    id: string;
    title: string;
    instructor: { id: string; name: string };
  };
}

interface CertStats {
  total: number;
  thisMonth: number;
  topCourses: { courseId: string; courseTitle: string; count: number }[];
}

export default function CertificateRegistryPage() {
  const [certs, setCerts] = useState<CertificateEntry[]>([]);
  const [stats, setStats] = useState<CertStats | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ userId: "", courseId: "", startDate: "", endDate: "" });

  const pageSize = 30;

  const fetchData = async (p: number = page) => {
    setLoading(true);
    const [certResult, certStats] = await Promise.all([
      listAllCertificates({ ...filters, page: p, pageSize }),
      getCertificateStats(),
    ]);
    setCerts(certResult.certificates as unknown as CertificateEntry[]);
    setTotal(certResult.total);
    setStats(certStats as unknown as CertStats);
    setLoading(false);
  };

  useEffect(() => {
    fetchData(1);
    setPage(1);
  }, [filters]);

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text">Certificate Registry</h1>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-purple-50 rounded-xl p-4">
            <Award className="w-6 h-6 text-purple-600 mb-2" />
            <div className="text-2xl font-bold text-text">{stats.total}</div>
            <div className="text-xs text-text-muted">Total Certificates</div>
          </div>
          <div className="bg-blue-50 rounded-xl p-4">
            <div className="text-2xl font-bold text-text">{stats.thisMonth}</div>
            <div className="text-xs text-text-muted">This Month</div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <input
          type="text"
          placeholder="Student User ID"
          value={filters.userId}
          onChange={(e) => setFilters({ ...filters, userId: e.target.value })}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
        />
        <input
          type="text"
          placeholder="Course ID"
          value={filters.courseId}
          onChange={(e) => setFilters({ ...filters, courseId: e.target.value })}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
        />
        <input
          type="date"
          value={filters.startDate}
          onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
        />
        <input
          type="date"
          value={filters.endDate}
          onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
        />
      </div>

      <div className="text-sm text-text-muted">{total} certificates found</div>

      {loading ? (
        <div className="text-center py-8 text-text-muted">Loading...</div>
      ) : (
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt border-b border-border">
              <tr>
                <th className="text-left p-3 font-medium text-text-muted">Student</th>
                <th className="text-left p-3 font-medium text-text-muted">Course</th>
                <th className="text-left p-3 font-medium text-text-muted">Instructor</th>
                <th className="text-left p-3 font-medium text-text-muted">Issued</th>
                <th className="text-left p-3 font-medium text-text-muted">Verification Code</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {certs.map((cert) => (
                <tr key={cert.id} className="hover:bg-surface-alt">
                  <td className="p-3">
                    <div className="font-medium text-text text-xs">{cert.user.name ?? "N/A"}</div>
                    <div className="text-text-muted text-xs">{cert.user.email}</div>
                  </td>
                  <td className="p-3 text-text text-xs">{cert.course.title}</td>
                  <td className="p-3 text-text-muted text-xs">{cert.course.instructor.name ?? "N/A"}</td>
                  <td className="p-3 text-text-muted text-xs">{new Date(cert.issuedAt).toLocaleDateString()}</td>
                  <td className="p-3 font-mono text-xs text-purple-600">{cert.verificationCode}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4">
          <button
            onClick={() => { setPage(page - 1); fetchData(page - 1); }}
            disabled={page <= 1}
            className="flex items-center gap-1 px-3 py-1 text-sm border border-border rounded-lg disabled:opacity-50"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>
          <span className="text-sm text-text-muted">Page {page} of {totalPages}</span>
          <button
            onClick={() => { setPage(page + 1); fetchData(page + 1); }}
            disabled={page >= totalPages}
            className="flex items-center gap-1 px-3 py-1 text-sm border border-border rounded-lg disabled:opacity-50"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
