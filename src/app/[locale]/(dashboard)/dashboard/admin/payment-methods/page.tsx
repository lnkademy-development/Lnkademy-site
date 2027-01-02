"use client";

import { useEffect, useState } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { CreditCard, Loader2, Save, Check, AlertTriangle } from "lucide-react";
import { listPaymentMethods, updatePaymentMethod } from "@/actions/payment-methods";
import { useTranslations } from "next-intl";

interface PaymentMethod {
  code: string;
  label: string;
  transferNumber: string;
  instructions: string | null;
  isActive: boolean;
  sortOrder: number;
}

const METHOD_LABELS: Record<string, string> = {
  VODAFONE_CASH: "Vodafone Cash",
  INSTAPAY: "InstaPay",
  BANK_TRANSFER: "Bank Transfer",
  QNB: "QNB",
  BANQUE_MISR: "Banque Misr",
  OTHER: "Other",
};

export default function AdminPaymentMethodsPage() {
  const t = useTranslations("dashboard.admin.paymentMethods");
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editTransferNumber, setEditTransferNumber] = useState("");
  const [editInstructions, setEditInstructions] = useState("");
  const [editActive, setEditActive] = useState(true);
  const [editSortOrder, setEditSortOrder] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savedCode, setSavedCode] = useState<string | null>(null);

  useEffect(() => {
    listPaymentMethods()
      .then((data) => setMethods(data as PaymentMethod[]))
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const startEdit = (m: PaymentMethod) => {
    setEditingCode(m.code);
    setEditLabel(m.label);
    setEditTransferNumber(m.transferNumber);
    setEditInstructions(m.instructions ?? "");
    setEditActive(m.isActive);
    setEditSortOrder(m.sortOrder);
    setSavedCode(null);
  };

  const handleSave = async (code: string) => {
    setSaving(true);
    try {
      await updatePaymentMethod({
        code: code as "VODAFONE_CASH" | "INSTAPAY" | "BANK_TRANSFER" | "QNB" | "BANQUE_MISR" | "OTHER",
        label: editLabel,
        transferNumber: editTransferNumber,
        instructions: editInstructions,
        isActive: editActive,
        sortOrder: editSortOrder,
      });
      setSavedCode(code);
      setEditingCode(null);
      const updated = await listPaymentMethods();
      setMethods(updated as PaymentMethod[]);
      setTimeout(() => setSavedCode(null), 2000);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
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
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <CreditCard className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
          <p className="text-sm text-text-muted">{t("subtitle")}</p>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <div className="flex-1">{error}</div>
          <button onClick={() => setError(null)} className="ml-2 underline">{t("dismiss")}</button>
        </div>
      )}

      <div className="space-y-3">
        {!loading && methods.length === 0 ? (
          <EmptyState
            title={t("emptyTitle")}
            description={t("emptyBody")}
          />
        ) : null}
        {methods.map((m) => (
          <div key={m.code} className="bg-surface border border-border rounded-lg p-4">
            {editingCode === m.code ? (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-mono text-sm font-medium text-primary">{m.code}</h3>
                    <span className="text-xs text-text-muted">{METHOD_LABELS[m.code] ?? m.code}</span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  <div>
                    <label className="block text-xs font-medium text-text-muted mb-1">{t("label")}</label>
                    <input
                      type="text"
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-text-muted mb-1">{t("transferNumber")}</label>
                    <input
                      type="text"
                      value={editTransferNumber}
                      onChange={(e) => setEditTransferNumber(e.target.value)}
                      placeholder="+2 1X XXX XXX XX"
                      className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                    />
                  </div>
                </div>
                <div className="mb-3">
                  <label className="block text-xs font-medium text-text-muted mb-1">{t("instructions")}</label>
                  <textarea
                    value={editInstructions}
                    onChange={(e) => setEditInstructions(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                  />
                </div>
                <div className="flex items-center gap-6 mb-3">
                  <div>
                    <label className="block text-xs font-medium text-text-muted mb-1">{t("sortOrder")}</label>
                    <input
                      type="number"
                      value={editSortOrder}
                      onChange={(e) => setEditSortOrder(Number(e.target.value))}
                      min={0}
                      max={100}
                      className="w-20 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-text-muted mb-1">{t("active")}</label>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setEditActive(!editActive)}
                        className={`relative w-12 h-6 rounded-full transition-colors ${
                          editActive ? "bg-primary" : "bg-surface-muted"
                        }`}
                      >
                        <div
                          className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                            editActive ? "left-7" : "left-1"
                          }`}
                        />
                      </button>
                      <span className="text-sm text-text">{editActive ? t("enabled") : t("disabled")}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleSave(m.code)}
                    disabled={saving}
                    className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    {t("save")}
                  </button>
                  <button
                    onClick={() => setEditingCode(null)}
                    className="px-3 py-2 text-sm text-text-muted hover:text-text"
                  >
                    {t("cancel")}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-mono text-sm font-medium text-text">{m.code}</h3>
                    <span className={`px-2 py-0.5 text-xs rounded ${m.isActive ? "bg-success/10 text-success" : "bg-surface-muted text-text-muted"}`}>
                      {m.isActive ? t("enabled") : t("disabled")}
                    </span>
                  </div>
                  <p className="text-sm text-text mt-1">{m.label} — <span className="font-mono text-primary">{m.transferNumber}</span></p>
                  {m.instructions && <p className="text-xs text-text-muted mt-0.5">{m.instructions}</p>}
                </div>
                <div className="flex items-center gap-3">
                  {savedCode === m.code && (
                    <span className="flex items-center gap-1 text-xs text-green-600">
                      <Check className="w-3 h-3" /> {t("saved")}
                    </span>
                  )}
                  <button
                    onClick={() => startEdit(m)}
                    className="px-3 py-1.5 text-sm text-primary hover:bg-primary/10 rounded-lg"
                  >
                    {t("edit")}
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
