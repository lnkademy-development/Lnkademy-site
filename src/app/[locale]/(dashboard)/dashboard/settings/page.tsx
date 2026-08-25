"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useTranslations } from "next-intl";
import {
  Settings,
  Loader2,
  AlertTriangle,
  Trash2,
  ShieldCheck,
  Info,
} from "lucide-react";
import { getMyAccountSummary, deleteMyAccount } from "@/actions/account";

interface AccountSummary {
  name: string;
  email: string;
  memberSince: Date;
  walletBalance: number | null;
  enrollmentCount: number;
  certificateCount: number;
  ownedCourseCount: number;
}

export default function AccountSettingsPage() {
  const t = useTranslations("accountSettings");
  const router = useRouter();
  const [summary, setSummary] = useState<AccountSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    getMyAccountSummary()
      .then(setSummary)
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async () => {
    if (confirmText !== "DELETE") return;
    setDeleting(true);
    setError(null);
    try {
      await deleteMyAccount({ confirmText });
      await authClient.signOut();
      window.location.assign("/");
    } catch (e: unknown) {
      const msg =
        e instanceof Error
          ? e.message.startsWith("VALIDATION_FAILED:")
            ? e.message.split(": ").slice(1).join(": ")
            : e.message.startsWith("RATE_LIMITED:")
              ? e.message.split(": ").slice(1).join(": ")
              : t("deleteError")
          : t("deleteError");
      setError(msg);
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Settings className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
          <p className="text-sm text-text-muted">{t("subtitle")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Account info */}
      {summary && (
        <section className="bg-surface border border-border rounded-xl p-6">
          <h2 className="font-semibold text-text mb-4 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary" />
            {t("accountInfo")}
          </h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div>
              <dt className="text-text-muted">{t("name")}</dt>
              <dd className="font-medium text-text">{summary.name}</dd>
            </div>
            <div>
              <dt className="text-text-muted">{t("email")}</dt>
              <dd className="font-medium text-text truncate">{summary.email}</dd>
            </div>
            <div>
              <dt className="text-text-muted">{t("memberSince")}</dt>
              <dd className="font-medium text-text">
                {new Date(summary.memberSince).toLocaleDateString()}
              </dd>
            </div>
            {summary.walletBalance !== null && (
              <div>
                <dt className="text-text-muted">{t("walletBalance")}</dt>
                <dd className="font-medium text-text">{summary.walletBalance.toLocaleString()} EGP</dd>
              </div>
            )}
            <div>
              <dt className="text-text-muted">{t("enrollments")}</dt>
              <dd className="font-medium text-text">{summary.enrollmentCount}</dd>
            </div>
            <div>
              <dt className="text-text-muted">{t("certificates")}</dt>
              <dd className="font-medium text-text">{summary.certificateCount}</dd>
            </div>
          </dl>
        </section>
      )}

      {/* Danger zone */}
      <section className="bg-surface border border-red-200 rounded-xl p-6">
        <h2 className="font-semibold text-red-700 mb-2 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5" />
          {t("dangerZone")}
        </h2>
        <p className="text-sm text-text-muted mb-4">{t("deleteDescription")}</p>
        <ul className="text-sm text-text-muted list-disc list-inside mb-4 space-y-1">
          <li>{t("deletePointAccess")}</li>
          <li>{t("deletePointCourses")}</li>
          <li>{t("deletePointRecords")}</li>
        </ul>
        <button
          onClick={() => setShowDeleteModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          {t("deleteButton")}
        </button>
      </section>

      {/* Delete confirmation modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-surface border border-border rounded-xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-text">{t("deleteConfirmTitle")}</h3>
            </div>

            <div className="flex items-start gap-2 mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{t("deleteIrreversible")}</span>
            </div>

            {summary?.ownedCourseCount ? (
              <p className="text-sm text-text-muted mb-4">
                {t("deleteOwnedCourses", { count: summary.ownedCourseCount })}
              </p>
            ) : null}

            <label className="block text-sm font-medium text-text mb-2">
              {t("deleteTypeConfirm")}
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              disabled={deleting}
              className="w-full px-3 py-2.5 border border-border rounded-lg bg-surface text-text mb-4 focus:outline-none focus:ring-2 focus:ring-red-400/40"
            />

            <div className="flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  setConfirmText("");
                }}
                disabled={deleting}
                className="px-4 py-2 border border-border rounded-lg text-sm text-text hover:bg-surface-muted"
              >
                {t("cancel")}
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting || confirmText !== "DELETE"}
                className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {deleting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                {deleting ? t("deleting") : t("deleteConfirmButton")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
