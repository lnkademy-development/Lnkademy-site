"use client";

import { useState } from "react";
import {
  bulkAdminCredit,
  previewBulkAdminCredit,
  searchUsersForFunding,
  type BulkPreviewRecipient,
  type BulkCreditResult,
} from "@/actions/wallet";
import {
  Wallet,
  Loader2,
  CheckCircle2,
  XCircle,
  Trash2,
  Search,
  ClipboardPaste,
  Users,
  AlertTriangle,
} from "lucide-react";
import { usePermission } from "@/lib/hooks";
import { Forbidden } from "@/components/dashboard/forbidden";
import Link from "next/link";

interface RecipientDraft {
  userId: string;
  amount: number;
  name?: string;
  email?: string;
}

type Mode = "search" | "paste";

function parsePasted(text: string, fallbackAmount: number): RecipientDraft[] {
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const out: RecipientDraft[] = [];
  for (const line of lines) {
    const parts = line.split(/[,;\t]/).map((p) => p.trim()).filter(Boolean);
    if (parts.length === 0) continue;
    const userId = parts[0];
    if (!userId) continue;
    const amount = parts.length >= 2 ? Number(parts[1]) : fallbackAmount;
    if (!Number.isFinite(amount) || amount === 0) continue;
    out.push({ userId, amount });
  }
  const seen = new Set<string>();
  return out.filter((r) => {
    if (seen.has(r.userId)) return false;
    seen.add(r.userId);
    return true;
  });
}

export default function BulkCreditPage() {
  const { can, ready } = usePermission();

  const [mode, setMode] = useState<Mode>("search");
  const [reason, setReason] = useState("");
  const [uniformAmount, setUniformAmount] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{ id: string; name: string; email: string; username: string }[]>([]);
  const [searching, setSearching] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [recipients, setRecipients] = useState<RecipientDraft[]>([]);
  const [step, setStep] = useState<"form" | "confirm" | "report">("form");
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof previewBulkAdminCredit>> | null>(null);
  const [report, setReport] = useState<{ batchId: string; results: BulkCreditResult[]; succeeded: number; failed: number; totalCredited: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!ready) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!can("wallet.credit.admin")) return <Forbidden />;

  const parsedUniform = Number(uniformAmount);

  const runSearch = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    try {
      setSearchResults(await searchUsersForFunding(q));
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const addRecipient = (userId: string, amount: number, name?: string, email?: string) => {
    setRecipients((prev) => {
      if (prev.some((r) => r.userId === userId)) return prev;
      return [...prev, { userId, amount, name, email }];
    });
    setError("");
  };

  const removeRecipient = (userId: string) => {
    setRecipients((prev) => prev.filter((r) => r.userId !== userId));
  };

  const applyPaste = () => {
    if (!pasteText.trim()) return;
    const parsed = parsePasted(pasteText, Number.isFinite(parsedUniform) && parsedUniform !== 0 ? parsedUniform : 0);
    if (parsed.length === 0) {
      setError("No valid lines found. Use 'userId,amount' per line (or just userId to use the uniform amount).");
      return;
    }
    setRecipients((prev) => {
      const seen = new Set(prev.map((r) => r.userId));
      return [
        ...prev,
        ...parsed.filter((r) => !seen.has(r.userId)),
      ];
    });
    setPasteText("");
    setError("");
  };

  const handlePreview = async () => {
    if (recipients.length === 0) {
      setError("Add at least one recipient");
      return;
    }
    if (!reason.trim()) {
      setError("A reason is required");
      return;
    }
    setError("");
    setReport(null);
    setLoading(true);
    try {
      setPreview(await previewBulkAdminCredit(recipients.map((r) => ({ userId: r.userId, amount: r.amount }))));
      setStep("confirm");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to preview credits");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview) return;
    const valid = preview.recipients.filter((p) => p.status === "VALID").map((p) => ({ userId: p.userId, amount: p.amount }));
    if (valid.length === 0) {
      setError("No valid recipients to credit");
      return;
    }
    setError("");
    setLoading(true);
    try {
      setReport(await bulkAdminCredit({ recipients: valid, reason: reason.trim() }));
      setStep("report");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to execute credits");
    } finally {
      setLoading(false);
    }
  };

  const resetAll = () => {
    setRecipients([]);
    setReason("");
    setUniformAmount("");
    setPreview(null);
    setReport(null);
    setStep("form");
    setError("");
  };

  const totalDraft = recipients.reduce((sum, r) => sum + (Number.isFinite(r.amount) ? r.amount : 0), 0);

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Wallet className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">Bulk Wallet Funding</h1>
          <p className="text-sm text-text-muted">
            Credit many user wallets in one audited batch. Each recipient receives its own
            ADMIN_ADJUSTMENT ledger entry and audit log. A confirmation summary is shown before
            anything is executed.
          </p>
        </div>
      </div>

      <div className="mb-4">
        <Link
          href="/dashboard/admin/direct-credit"
          className="text-sm text-primary hover:underline inline-flex items-center gap-1"
        >
          Just one user? Use Single Direct Credit →
        </Link>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {step === "form" && (
        <div className="space-y-4">
          <div className="bg-surface border border-border rounded-2xl p-6 space-y-4">
            <div>
              <label className="text-xs text-text-muted mb-1 block">Reason (required)</label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Required reason for this batch of credits"
                rows={2}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-text-muted mb-1 block">Uniform amount per recipient (EGP)</label>
              <input
                type="number"
                step="0.01"
                value={uniformAmount}
                onChange={(e) => setUniformAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
              <p className="text-xs text-text-muted mt-1">
                Used when adding users by search, or as the default when pasting bare User IDs.
              </p>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-2xl p-6 space-y-4">
            <div className="flex gap-2">
              <button
                onClick={() => setMode("search")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium border ${
                  mode === "search" ? "bg-primary text-white border-primary" : "text-text-muted border-border hover:bg-surface-muted"
                }`}
              >
                <Search className="w-4 h-4" /> Search & Select
              </button>
              <button
                onClick={() => setMode("paste")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium border ${
                  mode === "paste" ? "bg-primary text-white border-primary" : "text-text-muted border-border hover:bg-surface-muted"
                }`}
              >
                <ClipboardPaste className="w-4 h-4" /> Paste User IDs
              </button>
            </div>

            {mode === "search" ? (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && runSearch()}
                    placeholder="Search by name, email, username, or User ID..."
                    className="flex-1 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                  />
                  <button
                    onClick={runSearch}
                    disabled={searching}
                    className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
                  >
                    {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                    Search
                  </button>
                </div>
                {searchResults.length > 0 && (
                  <div className="border border-border rounded-lg divide-y divide-border max-h-64 overflow-y-auto">
                    {searchResults.map((u) => (
                      <div key={u.id} className="flex items-center justify-between px-3 py-2">
                        <div className="min-w-0">
                          <p className="text-sm text-text">{u.name || "Unnamed"} <span className="text-text-muted">({u.email})</span></p>
                          <p className="font-mono text-[10px] text-text-muted truncate">{u.id}</p>
                        </div>
                        <button
                          onClick={() =>
                            addRecipient(
                              u.id,
                              Number.isFinite(parsedUniform) && parsedUniform !== 0 ? parsedUniform : 0,
                              u.name,
                              u.email
                            )
                          }
                          className="flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium bg-surface-muted text-text hover:bg-primary hover:text-white"
                        >
                          <Users className="w-3 h-3" /> Add
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={"One per line — 'userId,amount' (e.g. the copyable User ID from Admin Users)\nOr bare User IDs to use the uniform amount above."}
                  rows={6}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm font-mono"
                />
                <button
                  onClick={applyPaste}
                  className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90"
                >
                  <ClipboardPaste className="w-4 h-4" /> Add Pasted Recipients
                </button>
              </div>
            )}
          </div>

          <div className="bg-surface border border-border rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-text">Recipients ({recipients.length})</h2>
              <span className="text-xs text-text-muted">Total: {totalDraft.toLocaleString()} EGP</span>
            </div>
            {recipients.length === 0 ? (
              <p className="text-sm text-text-muted py-4 text-center">No recipients added yet.</p>
            ) : (
              <div className="border border-border rounded-lg divide-y divide-border">
                {recipients.map((r) => (
                  <div key={r.userId} className="flex items-center justify-between px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-sm text-text">{r.name || "User"}</p>
                      <p className="font-mono text-[10px] text-text-muted truncate">
                        {r.userId} {r.email ? `· ${r.email}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="number"
                        step="0.01"
                        value={Number.isFinite(r.amount) ? r.amount : ""}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setRecipients((prev) => prev.map((x) => (x.userId === r.userId ? { ...x, amount: v } : x)));
                        }}
                        className="w-28 px-2 py-1 border border-border rounded-lg bg-surface text-text text-sm text-right"
                      />
                      <button
                        onClick={() => removeRecipient(r.userId)}
                        className="text-red-500 hover:text-red-600"
                        title="Remove"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <button
              onClick={handlePreview}
              disabled={loading || recipients.length === 0}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wallet className="w-4 h-4" />}
              Preview & Continue
            </button>
          </div>
        </div>
      )}

      {step === "confirm" && preview && (
        <ConfirmationStep
          preview={preview}
          loading={loading}
          onConfirm={handleConfirm}
          onBack={() => {
            setStep("form");
            setPreview(null);
          }}
        />
      )}

      {step === "report" && report && (
        <ReportStep report={report} onDone={resetAll} />
      )}
    </div>
  );
}

function ConfirmationStep({
  preview,
  loading,
  onConfirm,
  onBack,
}: {
  preview: Awaited<ReturnType<typeof previewBulkAdminCredit>>;
  loading: boolean;
  onConfirm: () => void;
  onBack: () => void;
}) {
  const valid = preview.recipients.filter((r) => r.status === "VALID");
  const invalid = preview.recipients.filter((r) => r.status === "INVALID");

  return (
    <div className="space-y-4">
      <div className="bg-surface border border-border rounded-2xl p-6 space-y-4">
        <h2 className="text-sm font-semibold text-text">Confirmation Summary</h2>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="bg-surface-muted rounded-xl p-4">
            <p className="text-2xl font-bold text-text">{valid.length}</p>
            <p className="text-xs text-text-muted">Valid</p>
          </div>
          <div className="bg-surface-muted rounded-xl p-4">
            <p className="text-2xl font-bold text-text">{invalid.length}</p>
            <p className="text-xs text-text-muted">Invalid</p>
          </div>
          <div className="bg-surface-muted rounded-xl p-4">
            <p className="text-2xl font-bold text-primary">{preview.totalAmount.toLocaleString()} EGP</p>
            <p className="text-xs text-text-muted">Total to credit</p>
          </div>
        </div>

        {invalid.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-700 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              {invalid.length} recipient(s) will be skipped and will not be credited:
              <ul className="list-disc ml-5 mt-1">
                {invalid.map((r) => (
                  <li key={r.userId} className="font-mono text-xs">
                    {r.userId} — {r.reason}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <div className="border border-border rounded-lg divide-y divide-border max-h-80 overflow-y-auto">
          {valid.map((r) => (
            <div key={r.userId} className="flex items-center justify-between px-3 py-2">
              <div className="min-w-0">
                <p className="text-sm text-text">{r.name || "User"} <span className="text-text-muted">({r.email})</span></p>
                <p className="font-mono text-[10px] text-text-muted">Current balance: {r.balance?.toLocaleString() ?? "—"} EGP · Withdrawable: {r.withdrawableBalance?.toLocaleString() ?? "—"} EGP</p>
              </div>
              <span className="text-sm font-semibold text-text">+{r.amount.toLocaleString()} EGP</span>
            </div>
          ))}
        </div>

        <p className="text-xs text-text-muted">
          Admins cannot self-credit. This batch consumes one admin-credit budget slot regardless of size.
          Each recipient gets its own ledger entry and audit record. This cannot be undone automatically.
        </p>

        <div className="flex gap-3">
          <button
            onClick={onBack}
            disabled={loading}
            className="px-4 py-2 rounded-lg text-sm font-medium border border-border text-text hover:bg-surface-muted disabled:opacity-50"
          >
            Back
          </button>
          <button
            onClick={onConfirm}
            disabled={loading || valid.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            Confirm & Credit {valid.length} Recipient{valid.length !== 1 ? "s" : ""}
          </button>
        </div>
      </div>
    </div>
  );
}

function ReportStep({
  report,
  onDone,
}: {
  report: { batchId: string; results: BulkCreditResult[]; succeeded: number; failed: number; totalCredited: number };
  onDone: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="bg-surface border border-border rounded-2xl p-6 space-y-4">
        <h2 className="text-sm font-semibold text-text">Batch Complete</h2>
        <p className="font-mono text-xs text-text-muted">Batch ID: {report.batchId}</p>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="bg-green-50 rounded-xl p-4">
            <p className="text-2xl font-bold text-green-700">{report.succeeded}</p>
            <p className="text-xs text-green-700">Succeeded</p>
          </div>
          <div className={report.failed > 0 ? "bg-red-50 rounded-xl p-4" : "bg-surface-muted rounded-xl p-4"}>
            <p className={`text-2xl font-bold ${report.failed > 0 ? "text-red-700" : "text-text"}`}>{report.failed}</p>
            <p className="text-xs text-text-muted">Failed</p>
          </div>
          <div className="bg-surface-muted rounded-xl p-4">
            <p className="text-2xl font-bold text-primary">{report.totalCredited.toLocaleString()} EGP</p>
            <p className="text-xs text-text-muted">Credited</p>
          </div>
        </div>

        <div className="border border-border rounded-lg divide-y divide-border max-h-96 overflow-y-auto">
          {report.results.map((r) => (
            <div key={r.userId} className="flex items-center justify-between px-3 py-2">
              <div className="min-w-0 flex items-center gap-2">
                {r.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                )}
                <p className="font-mono text-xs text-text truncate">{r.userId}</p>
              </div>
              <div className="text-right">
                {r.ok ? (
                  <>
                    <p className="text-xs text-green-700">Credited · {r.ledgerEntryId}</p>
                    <p className="font-mono text-[10px] text-text-muted">{r.ledgerEntryId}</p>
                  </>
                ) : (
                  <p className="text-xs text-red-700">{r.error}</p>
                )}
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={onDone}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90"
        >
          Start New Batch
        </button>
      </div>
    </div>
  );
}
