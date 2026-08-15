"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Tag, X } from "lucide-react";
import { validatePromoCode } from "@/actions/promo";
import { getFeatureFlagStatus } from "@/actions/feature-flags";

export interface AppliedPromo {
  code: string;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number;
}

interface PromoInputProps {
  scopeKey: string;
  disabled?: boolean;
  appliedPromo?: AppliedPromo | null;
  onPromoApplied: (promo: AppliedPromo | null) => void;
}

export function PromoInput({ scopeKey, disabled, appliedPromo = null, onPromoApplied }: PromoInputProps) {
  const t = useTranslations("promo");
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    getFeatureFlagStatus("promo_codes")
      .then((v) => {
        setEnabled(v);
        if (!v) onPromoApplied(null);
      })
      .catch(() => {});
  }, []);

  function translateError(message: string): string {
    if (message.includes("NOT_FOUND")) return t("invalidCode");
    if (message.includes("inactive")) return t("inactive");
    if (message.includes("expired")) return t("expired");
    if (message.includes("usage limit")) return t("limitReached");
    if (message.includes("not valid for this course")) return t("notForCourse");
    return t("applyError");
  }

  async function handleApply() {
    const trimmed = code.trim();
    if (!trimmed) {
      setError(t("codeRequired"));
      return;
    }
    setApplying(true);
    setError("");
    try {
      const result = await validatePromoCode(trimmed, scopeKey);
      const applied: AppliedPromo = {
        code: trimmed,
        discountType: result.discountType as "PERCENTAGE" | "FIXED",
        discountValue: result.discountValue,
      };
      onPromoApplied(applied);
      setCode("");
      setOpen(false);
    } catch (e) {
      setError(translateError(e instanceof Error ? e.message : ""));
    } finally {
      setApplying(false);
    }
  }

  function handleRemove() {
    onPromoApplied(null);
  }

  if (!enabled) {
    return null;
  }

  if (appliedPromo) {
    return (
      <div className="flex items-center justify-between gap-2 text-xs text-primary bg-primary/10 border border-primary/20 rounded-lg px-3 py-2">
        <span className="flex items-center gap-1.5 font-medium">
          <Tag className="w-3.5 h-3.5" />
          {appliedPromo.code} —{" "}
          {appliedPromo.discountType === "PERCENTAGE"
            ? t("discountPercent", { value: appliedPromo.discountValue })
            : t("discountAmount", { value: appliedPromo.discountValue.toLocaleString(), currency: "EGP" })}
        </span>
        <button
          onClick={handleRemove}
          disabled={disabled}
          aria-label={t("remove")}
          className="text-primary hover:text-red-500"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:text-primary-dark"
      >
        <Tag className="w-3.5 h-3.5" />
        {t("haveCode")}
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleApply();
            }
          }}
          placeholder={t("codePlaceholder")}
          className="flex-1 px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
        <button
          type="button"
          onClick={handleApply}
          disabled={applying || disabled}
          className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-white bg-primary rounded-lg hover:bg-primary-dark transition-colors disabled:opacity-50"
        >
          {applying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Tag className="w-3.5 h-3.5" />}
          {t("apply")}
        </button>
      </div>
      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  );
}
