"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import {
  Users,
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  Wallet,
  BookOpen,
  UserPlus,
} from "lucide-react";
import { listAffiliates } from "@/actions/admin";
import { useTranslations } from "next-intl";

interface Affiliate {
  userId: string;
  name: string;
  email: string;
  joinedAt: Date;
  grantDate: Date;
  walletBalance: number;
  enrollmentCount: number;
  referralCount: number;
  assignmentId: string;
}

export default function AffiliatesPage() {
  const t = useTranslations("dashboard.admin");
  const [affiliates, setAffiliates] = useState<Affiliate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const load = useCallback(async (p: number) => {
    setLoading(true);
    try {
      const data = await listAffiliates(p);
      setAffiliates(data.affiliates);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(page);
  }, [page, load]);

  const filtered = useMemo(() => {
    if (!search.trim()) return affiliates;
    const q = search.toLowerCase();
    return affiliates.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q)
    );
  }, [affiliates, search]);

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Users className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("affiliatesTitle")}</h1>
          <p className="text-sm text-text-muted">{t("affiliatesCount", { total })}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">{t("dismiss")}</button>
        </div>
      )}

      <div className="flex gap-2 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchByUser")}
            className="w-full pl-10 pr-4 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <Users className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noAffiliates")}</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-2 px-3 text-text-muted font-medium">{t("name")}</th>
                <th className="text-left py-2 px-3 text-text-muted font-medium">{t("email")}</th>
                <th className="text-left py-2 px-3 text-text-muted font-medium">{t("joined")}</th>
                <th className="text-right py-2 px-3 text-text-muted font-medium">{t("walletBalance")}</th>
                <th className="text-right py-2 px-3 text-text-muted font-medium">{t("enrollments")}</th>
                <th className="text-right py-2 px-3 text-text-muted font-medium">{t("referrals")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.userId} className="border-b border-border hover:bg-surface-muted transition-colors">
                  <td className="py-2 px-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                        {a.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="text-text font-medium">{a.name}</span>
                    </div>
                  </td>
                  <td className="py-2 px-3 text-text-muted">{a.email}</td>
                  <td className="py-2 px-3 text-text-muted">{new Date(a.joinedAt).toLocaleDateString()}</td>
                  <td className="py-2 px-3 text-right">
                    <span className="inline-flex items-center gap-1 text-text">
                      <Wallet className="w-3 h-3 text-text-muted" />
                      {a.walletBalance.toLocaleString()} EGP
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right">
                    <span className="inline-flex items-center gap-1 text-text-muted">
                      <BookOpen className="w-3 h-3" />
                      {a.enrollmentCount}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right">
                    <span className="inline-flex items-center gap-1 text-text-muted">
                      <UserPlus className="w-3 h-3" />
                      {a.referralCount}
                    </span>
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
          <span className="text-sm text-text-muted">{t("pageInfo", { current: page, total: totalPages })}</span>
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
