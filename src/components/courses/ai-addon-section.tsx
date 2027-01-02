"use client";

import { useState, useEffect } from "react";
import { actionFailureMessage } from "@/lib/action-message";
import { Bot, Sparkles, Loader2, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { getAiAddOnOptions, purchaseAiEntitlement } from "@/actions/ai-entitlement";
import { useSession } from "@/lib/auth-client";

interface AiAddOnOption {
  ruleId: string;
  label: string;
  price: number;
}

interface AiAddOnSectionProps {
  courseId: string;
  courseTitle: string;
}

export function AiAddOnSection({ courseId, courseTitle }: AiAddOnSectionProps) {
  const t = useTranslations();
  const { data: session } = useSession();
  const [options, setOptions] = useState<AiAddOnOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AiAddOnOption | null>(null);
  const [purchasing, setPurchasing] = useState(false);
  const [purchased, setPurchased] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) {
      setLoading(false);
      return;
    }
    getAiAddOnOptions(courseId)
      .then((opts) => setOptions(opts))
      .catch((e) => {
        console.error("AI add-on load error:", e);
      })
      .finally(() => setLoading(false));
  }, [courseId, session]);

  if (loading) return null;
  if (options.length === 0) return null;

  const handlePurchase = async () => {
    if (!selected) return;
    setPurchasing(true);
    setError(null);
    try {
      await purchaseAiEntitlement({
        courseId,
        ruleId: selected.ruleId,
      });
      setPurchased(true);
    } catch (e: unknown) {
      setError(
        actionFailureMessage(e, {
          rateLimited: t("errors.actions.rateLimited"),
          insufficientBalance: t("errors.actions.insufficientBalance"),
          unavailable: t("errors.actions.unavailable"),
          fallback: t("errors.actions.generic"),
        })
      );
    } finally {
      setPurchasing(false);
    }
  };

  if (purchased) {
    return (
      <div className="mt-4 p-3 bg-success/10 border border-success/30 rounded-lg">
        <div className="flex items-center gap-2 text-sm text-success font-medium">
          <Check className="w-4 h-4" />
          AI Assistant Active
        </div>
        <p className="text-xs text-text-muted mt-1">
          You have permanent AI tutor access for this course. Daily message limits apply.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4 p-3 bg-primary/5 border border-primary/20 rounded-lg">
      <div className="flex items-center gap-2 mb-2">
        <Bot className="w-4 h-4 text-primary" />
        <span className="text-sm font-medium text-text">
          AI Learning Assistant
        </span>
      </div>
      <p className="text-xs text-text-muted mb-3">
        Add an AI tutor for this course. One-time purchase — permanent access.
        Get instant help with concepts, practice questions, and study guidance.
      </p>

      <div className="space-y-2">
        {options.map((opt) => (
          <button
            key={opt.ruleId}
            onClick={() => setSelected(opt)}
            disabled={purchasing}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-sm transition-colors ${
              selected?.ruleId === opt.ruleId
                ? "border-primary bg-primary/10 text-primary"
                : "border-border hover:border-primary/50 text-text"
            }`}
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{opt.label}</span>
            </div>
            <span className="font-medium">
              {opt.price === 0 ? "Free" : `${opt.price.toLocaleString()} EGP`}
            </span>
          </button>
        ))}
      </div>

      {error && (
        <p className="text-xs text-red-600 mt-2">{error}</p>
      )}

      {selected && (
        <button
          onClick={handlePurchase}
          disabled={purchasing}
          className="w-full mt-3 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
        >
          {purchasing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          {selected.price === 0
            ? "Activate AI Tutor"
            : `Add AI Tutor — ${selected.price.toLocaleString()} EGP`}
        </button>
      )}
    </div>
  );
}
