"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Award,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import { listCertificatesForAdmin } from "@/actions/admin";
import { useTranslations } from "next-intl";

interface Certificate {
  id: string;
  verificationCode: string;
  issuedAt: Date;
  user: { id: string; name: string; email: string };
  course: { id: string; title: string; instructor: { name: string } };
}

export default function AdminCertificatesPage() {
  const t = useTranslations("dashboard.admin");
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [total, setTotal] = useState(0);
  const [thisMonth, setThisMonth] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (p: number) => {
      setLoading(true);
      setError(null);
      try {
        const data = await listCertificatesForAdmin({ page: p });
        let filtered = data.certificates as Certificate[];

        if (search) {
          const q = search.toLowerCase();
          filtered = filtered.filter(
            (c) =>
              c.user.name.toLowerCase().includes(q) ||
              c.user.email.toLowerCase().includes(q)
          );
        }
        if (courseFilter) {
          const q = courseFilter.toLowerCase();
          filtered = filtered.filter((c) =>
            c.course.title.toLowerCase().includes(q)
          );
        }

        setCertificates(filtered);
        setTotal(data.total);
        setTotalPages(data.totalPages);

        const now = new Date();
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const allCerts = data.certificates as Certificate[];
        setThisMonth(
          allCerts.filter((c) => new Date(c.issuedAt) >= monthStart).length
        );
      } catch (e) {
        setError(String(e));
      } finally {
        setLoading(false);
      }
    },
    [search, courseFilter]
  );

  useEffect(() => {
    load(page);
  }, [page, load]);

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Award className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("certificatesTitle")}</h1>
          <p className="text-sm text-text-muted">
            {t("totalThisMonth", { total, thisMonth })}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button
            onClick={() => setError(null)}
            className="ml-2 underline"
          >
            {t("dismiss")}
          </button>
        </div>
      )}

      <div className="flex gap-3 mb-6">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="text"
            placeholder={t("searchStudent")}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <input
          type="text"
          placeholder={t("filterByCourse")}
          value={courseFilter}
          onChange={(e) => {
            setCourseFilter(e.target.value);
            setPage(1);
          }}
          className="w-full max-w-xs px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : certificates.length === 0 ? (
        <div className="text-center py-20">
          <Award className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noCertificatesFound")}</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-3 px-4 font-medium text-text-muted">{t("student")}</th>
                <th className="text-left py-3 px-4 font-medium text-text-muted">{t("course")}</th>
                <th className="text-left py-3 px-4 font-medium text-text-muted">{t("instructor")}</th>
                <th className="text-left py-3 px-4 font-medium text-text-muted">{t("issued")}</th>
                <th className="text-left py-3 px-4 font-medium text-text-muted">{t("verificationCode")}</th>
              </tr>
            </thead>
            <tbody>
              {certificates.map((cert) => (
                <tr
                  key={cert.id}
                  className="border-b border-border hover:bg-surface-muted transition-colors"
                >
                  <td className="py-3 px-4">
                    <p className="text-text font-medium">{cert.user.name}</p>
                    <p className="text-text-muted text-xs">{cert.user.email}</p>
                  </td>
                  <td className="py-3 px-4 text-text">{cert.course.title}</td>
                  <td className="py-3 px-4 text-text-muted">
                    {cert.course.instructor.name}
                  </td>
                  <td className="py-3 px-4 text-text-muted">
                    {new Date(cert.issuedAt).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-text-muted">
                    {cert.verificationCode}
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
            <ChevronLeft className="w-4 h-4" /> {t("previous")}
          </button>
          <span className="text-sm text-text-muted">
            {t("pageInfo", { current: page, total: totalPages })}
          </span>
          <button
            onClick={() => setPage(Math.min(totalPages, page + 1))}
            disabled={page === totalPages}
            className="flex items-center gap-1 px-3 py-2 text-sm text-text-muted hover:text-text disabled:opacity-50"
          >
            {t("next")} <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
