"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, ArrowLeft, Info, Megaphone, DollarSign, Clock, Users } from "lucide-react";
import {
  getAdvertisingPlans,
  getMyCoursesForAdvertising,
  getAdvertisingTargetCategories,
  createAdvertisingPurchaseRequest,
} from "@/actions/advertising";
import { formatPrice } from "@/lib/format";
import { useTranslations } from "next-intl";

interface AdvertisingPlan {
  id: string;
  name: string;
  description: string | null;
  adType: "TOP_PLACEMENT" | "EMAIL_BLAST" | "BOTH";
  durationDays: number;
  price: number;
  isActive: boolean;
  sortOrder: number;
}

interface CourseOption {
  id: string;
  title: string;
  slug: string;
  price: number;
  categoryId: string;
}

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
}

type AdType = "TOP_PLACEMENT" | "EMAIL_BLAST" | "BOTH";

const AD_TYPE_KEYS: Record<AdType, string> = {
  TOP_PLACEMENT: "topPlacement",
  EMAIL_BLAST: "emailBlast",
  BOTH: "both",
};

export default function NewAdvertisingPurchasePage() {
  const router = useRouter();
  const t = useTranslations("dashboard.instructor");
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [plans, setPlans] = useState<AdvertisingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [courseId, setCourseId] = useState("");
  const [adType, setAdType] = useState<AdType>("TOP_PLACEMENT");
  const [planId, setPlanId] = useState("");
  const [targetCategoryId, setTargetCategoryId] = useState("");
  const searchParams = useSearchParams();
  const presetCourseId = searchParams.get("course");

  useEffect(() => {
    Promise.all([
      getMyCoursesForAdvertising(),
      getAdvertisingTargetCategories(),
      getAdvertisingPlans(),
    ])
      .then(([cs, cats, ps]) => {
        setCourses(cs as unknown as CourseOption[]);
        setCategories(cats as unknown as CategoryOption[]);
        setPlans(ps as unknown as AdvertisingPlan[]);
        const preselected = cs.find((c) => c.id === presetCourseId);
        if (preselected) {
          setCourseId(preselected.id);
        } else if (cs.length > 0) {
          setCourseId(cs[0].id);
        }
        if (cats.length > 0) setTargetCategoryId(cats[0].id);
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const plansForType = useMemo(
    () => plans.filter((p) => p.adType === adType),
    [plans, adType]
  );

  const selectedPlan = plans.find((p) => p.id === planId);
  const needsSegment = adType === "EMAIL_BLAST" || adType === "BOTH";

  useEffect(() => {
    if (!plansForType.some((p) => p.id === planId)) {
      setPlanId(plansForType[0]?.id ?? "");
    }
  }, [plansForType, planId]);

  const handleSubmit = async () => {
    if (!planId) {
      setError("Please select a plan");
      return;
    }
    if (needsSegment && !targetCategoryId) {
      setError("Please select a targeting category");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await createAdvertisingPurchaseRequest({
        planId,
        courseId,
        targetCategoryId: needsSegment ? targetCategoryId : undefined,
      });
      router.push("/dashboard/instructor/advertising");
    } catch (e) {
      setError(String(e));
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (courses.length === 0) {
    return (
      <div className="max-w-2xl mx-auto text-center py-16">
        <Info className="w-16 h-16 text-text-muted mx-auto mb-4" />
        <h2 className="text-xl font-bold text-text mb-2">{t("noPublishedCoursesAdvertising")}</h2>
        <p className="text-sm text-text-muted">{t("noPublishedCoursesAdvertisingDesc")}</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div>
        <button
          onClick={() => router.push("/dashboard/instructor/advertising")}
          className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> {t("advertisingBackToList")}
        </button>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-text">{t("advertisingNewTitle")}</h1>
        <p className="text-sm text-text-muted mt-1">{t("advertisingNewDesc")}</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      <div className="bg-surface border border-border rounded-2xl p-6 space-y-6">
        <div>
          <label className="block text-sm font-semibold text-text mb-1.5">Course</label>
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="w-full bg-surface border border-border rounded-xl px-4 py-2.5 text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({formatPrice(c.price)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-text mb-1.5">{t("adType")}</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(["TOP_PLACEMENT", "EMAIL_BLAST", "BOTH"] as AdType[]).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setAdType(type)}
                className={`p-4 rounded-xl border text-left transition-colors ${
                  adType === type
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/30"
                }`}
              >
                <div className="flex items-center gap-2">
                  {type === "TOP_PLACEMENT" ? (
                    <Megaphone className="w-4 h-4 text-primary" />
                  ) : type === "EMAIL_BLAST" ? (
                    <Users className="w-4 h-4 text-primary" />
                  ) : (
                    <Clock className="w-4 h-4 text-primary" />
                  )}
                  <span className="font-semibold text-text text-sm">{t(AD_TYPE_KEYS[type])}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-text mb-1.5">{t("duration")}</label>
          <select
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            className="w-full bg-surface border border-border rounded-xl px-4 py-2.5 text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            <option value="">{t("choosePlan")}</option>
            {plansForType.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {t("planPrice", { price: formatPrice(p.price), days: p.durationDays })}
              </option>
            ))}
          </select>
          {plansForType.length === 0 && (
            <p className="text-xs text-text-muted mt-1">{t("planInactive")}</p>
          )}
        </div>

        {needsSegment && (
          <div>
            <label className="block text-sm font-semibold text-text mb-1.5">{t("targetingCategory")}</label>
            <select
              value={targetCategoryId}
              onChange={(e) => setTargetCategoryId(e.target.value)}
              className="w-full bg-surface border border-border rounded-xl px-4 py-2.5 text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <p className="text-xs text-text-muted mt-1">{t("targetingCategoryHint")}</p>
          </div>
        )}
      </div>

      <div className="bg-surface border border-border rounded-2xl p-6">
        <h2 className="text-lg font-bold text-text mb-4 flex items-center gap-2">
          <DollarSign className="w-5 h-5 text-pink-600" /> {t("price")}
        </h2>
        {selectedPlan ? (
          <div className="space-y-3">
            <div className="bg-surface-muted rounded-lg p-4">
              <p className="font-semibold text-text">{selectedPlan.name}</p>
              <p className="text-xs text-text-muted mt-0.5">
                {t(AD_TYPE_KEYS[selectedPlan.adType])} · {selectedPlan.durationDays} day(s)
              </p>
              {selectedPlan.description && (
                <p className="text-sm text-text-muted mt-2">{selectedPlan.description}</p>
              )}
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-text-muted">{t("walletDebitedAfterApproval")}</span>
              <span className="font-bold text-pink-600 text-xl">{formatPrice(selectedPlan.price)}</span>
            </div>
          </div>
        ) : (
          <p className="text-sm text-text-muted py-4">{t("planInactive")}</p>
        )}
      </div>

      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => router.push("/dashboard/instructor/advertising")}
          className="px-6 py-2.5 rounded-xl text-sm font-semibold text-text-muted hover:text-text border border-border hover:bg-surface-muted transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          disabled={submitting || !planId}
          className="inline-flex items-center gap-2 bg-primary text-white px-8 py-2.5 rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          {t("submitAdvertisingRequest")}
        </button>
      </div>
    </div>
  );
}
