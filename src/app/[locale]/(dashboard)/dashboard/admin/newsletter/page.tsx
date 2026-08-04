"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Mail,
  Loader2,
  Trash2,
  Search,
  ChevronLeft,
  ChevronRight,
  Users,
  UserCheck,
  Megaphone,
} from "lucide-react";
import EmailComposer from "@/components/admin/email-composer";

export default function AdminNewsletterPage() {
  const [tab, setTab] = useState<"subscribers" | "compose">("subscribers");
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [active, setActive] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const load = useCallback(
    async (p = page, q = search, only = activeOnly) => {
      setLoading(true);
      setError(null);
      try {
        const { listNewsletterSubscribers } = await import("@/actions/site-pages");
        const data = await listNewsletterSubscribers({
          page: p,
          pageSize,
          search: q || undefined,
          activeOnly: only || undefined,
        });
        setRows(data.rows);
        setTotal(data.total);
        setActive(data.active);
      } catch (e) {
        setError(String(e));
      } finally {
        setLoading(false);
      }
    },
    [page, pageSize]
  );

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize]);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this subscriber permanently?")) return;
    setProcessingId(id);
    try {
      const { deleteNewsletterSubscriber } = await import("@/actions/site-pages");
      await deleteNewsletterSubscriber(id);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text flex items-center gap-2">
          <Mail className="w-6 h-6 text-primary" />
          Newsletter
        </h1>
        <p className="text-sm text-text-muted mt-1">
          Subscribers who signed up through the footer signup form, plus email broadcast campaigns.
        </p>
      </div>

      <div className="flex items-center gap-1 border border-border rounded-lg bg-surface p-1 w-fit">
        <button
          onClick={() => setTab("subscribers")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            tab === "subscribers" ? "bg-primary text-white" : "text-text-muted hover:text-text"
          }`}
        >
          <Users className="w-4 h-4" />
          Subscribers
        </button>
        <button
          onClick={() => setTab("compose")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            tab === "compose" ? "bg-primary text-white" : "text-text-muted hover:text-text"
          }`}
        >
          <Megaphone className="w-4 h-4" />
          Compose
        </button>
      </div>

      {tab === "compose" ? (
        <EmailComposer />
      ) : (
      <>
      <div className="grid sm:grid-cols-2 gap-4 max-w-md">
        <div className="border border-border rounded-xl bg-surface p-4">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Users className="w-5 h-5 text-primary" />
            </span>
            <div>
              <div className="text-2xl font-bold text-text">{total}</div>
              <div className="text-xs text-text-muted">Total subscribers</div>
            </div>
          </div>
        </div>
        <div className="border border-border rounded-xl bg-surface p-4">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center">
              <UserCheck className="w-5 h-5 text-emerald-500" />
            </span>
            <div>
              <div className="text-2xl font-bold text-text">{active}</div>
              <div className="text-xs text-text-muted">Active subscribers</div>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-52 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                setPage(1);
                load(1, search, activeOnly);
              }
            }}
            placeholder="Search by email…"
            className="w-full pl-9 pr-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-text cursor-pointer">
          <input
            type="checkbox"
            checked={activeOnly}
            onChange={(e) => {
              setActiveOnly(e.target.checked);
              setPage(1);
              load(1, search, e.target.checked);
            }}
            className="accent-primary"
          />
          Active only
        </label>
      </div>

      <div className="border border-border rounded-xl bg-surface overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-text-muted">
            <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading…
          </div>
        ) : rows.length === 0 ? (
          <div className="py-16 text-center text-text-muted text-sm">
            No subscribers{activeOnly ? " (active)" : ""} found.
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-text-muted border-b border-border">
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Locale</th>
                <th className="px-4 py-3 font-medium">Subscribed</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border last:border-b-0 hover:bg-surface-muted/50">
                  <td className="px-4 py-3 text-text font-medium">{r.email}</td>
                  <td className="px-4 py-3 text-text-muted uppercase">{r.locale}</td>
                  <td className="px-4 py-3 text-text-muted">
                    {new Date(r.subscribedAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    {r.unsubscribedAt ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-border text-text-muted">
                        Unsubscribed {new Date(r.unsubscribedAt).toLocaleDateString()}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        Active
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end">
                      <button
                        onClick={() => handleDelete(r.id)}
                        disabled={processingId === r.id}
                        className="p-2 text-text-muted hover:text-red-500 rounded-lg hover:bg-surface-muted disabled:opacity-50"
                      >
                        {processingId === r.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex items-center justify-between text-sm text-text-muted">
        <span>
          Page {page} of {totalPages} · {total} subscriber{total === 1 ? "" : "s"}
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="p-2 text-text-muted hover:text-text rounded-lg hover:bg-surface-muted disabled:opacity-30"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="p-2 text-text-muted hover:text-text rounded-lg hover:bg-surface-muted disabled:opacity-30"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
      </>
      )}
    </div>
  );
}
