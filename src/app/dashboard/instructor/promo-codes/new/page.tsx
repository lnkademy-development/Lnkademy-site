"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ArrowLeft, Info, DollarSign, Hash, Users, Clock } from "lucide-react";
import { calculatePromoPrice, createPromoPurchaseRequest, getMyCoursesForPromo, getActiveTiers } from "@/actions/promo-purchase";
import { formatPrice } from "@/lib/format";

interface CourseOption {
  id: string;
  title: string;
  hours: number;
  price: number;
}

interface ValidityTier {
  id: string;
  label: string;
  months: number;
  multiplier: number;
  isActive: boolean;
}

interface PricingResult {
  baseFee: number;
  perHourFee: number;
  courseHours: number;
  studentCount: number;
  validityMultiplier: number;
  validityLabel: string;
  validityMonths: number;
  packagePrice: number;
  breakdown: {
    baseComponent: number;
    hourlyComponent: number;
    subtotalBeforeMultiplier: number;
    finalPrice: number;
  };
}

export default function NewPromoCodePage() {
  const router = useRouter();
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [tiers, setTiers] = useState<ValidityTier[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [courseId, setCourseId] = useState("");
  const [studentCount, setStudentCount] = useState(10);
  const [validityTierId, setValidityTierId] = useState("");
  const [proposedCode, setProposedCode] = useState("");
  const [pricing, setPricing] = useState<PricingResult | null>(null);
  const [calculating, setCalculating] = useState(false);

  const selectedCourse = courses.find((c) => c.id === courseId);

  useEffect(() => {
    Promise.all([
      getMyCoursesForPromo(),
      getActiveTiers(),
    ])
      .then(([cs, ts]) => {
        setCourses(cs);
        setTiers(ts as unknown as ValidityTier[]);
        if (cs.length > 0) setCourseId(cs[0].id);
        if (ts.length > 0) setValidityTierId(ts[0].id);
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!courseId || !validityTierId || studentCount < 1) {
      setPricing(null);
      return;
    }
    setCalculating(true);
    calculatePromoPrice({ courseId, validityTierId, studentCount })
      .then(setPricing)
      .catch(() => setPricing(null))
      .finally(() => setCalculating(false));
  }, [courseId, validityTierId, studentCount]);

  const handleSubmit = async () => {
    if (!proposedCode.trim()) {
      setError("Please enter a promo code");
      return;
    }
    if (!pricing) {
      setError("Unable to calculate pricing. Check your inputs.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await createPromoPurchaseRequest({
        courseId,
        courseHours: selectedCourse?.hours ?? 0,
        validityTierId,
        studentCount,
        proposedCode,
      });
      router.push("/dashboard/instructor/promo-codes");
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
        <h2 className="text-xl font-bold text-text mb-2">No Published Courses</h2>
        <p className="text-sm text-text-muted">You need at least one published course to create a promo code package.</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      {/* Back link */}
      <div>
        <button
          onClick={() => router.push("/dashboard/instructor/promo-codes")}
          className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Promo Codes
        </button>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-text">Create Promo Code Package</h1>
        <p className="text-sm text-text-muted mt-1">
          Purchase a promo code package &mdash; wallet will be debited only after admin approval.
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      <div className="bg-surface border border-border rounded-2xl p-6 space-y-6">
        {/* Course */}
        <div>
          <label className="block text-sm font-semibold text-text mb-1.5">Course</label>
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="w-full bg-surface border border-border rounded-xl px-4 py-2.5 text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.hours}h &middot; {formatPrice(c.price)})
              </option>
            ))}
          </select>
        </div>

        {/* Student Count */}
        <div>
          <label className="block text-sm font-semibold text-text mb-1.5">Number of Students</label>
          <div className="relative">
            <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <input
              type="number"
              min={1}
              max={1000}
              value={studentCount}
              onChange={(e) => setStudentCount(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-full bg-surface border border-border rounded-xl pl-10 pr-4 py-2.5 text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        </div>

        {/* Validity Tier */}
        <div>
          <label className="block text-sm font-semibold text-text mb-1.5">Validity Period</label>
          <select
            value={validityTierId}
            onChange={(e) => setValidityTierId(e.target.value)}
            className="w-full bg-surface border border-border rounded-xl px-4 py-2.5 text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            {tiers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label} ({t.months} month{t.months !== 1 ? "s" : ""})
              </option>
            ))}
          </select>
        </div>

        {/* Proposed Code */}
        <div>
          <label className="block text-sm font-semibold text-text mb-1.5">Proposed Promo Code</label>
          <div className="relative">
            <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <input
              type="text"
              value={proposedCode}
              onChange={(e) => setProposedCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
              placeholder="e.g. SUMMER2026"
              maxLength={30}
              className="w-full bg-surface border border-border rounded-xl pl-10 pr-4 py-2.5 text-text font-mono focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
          <p className="text-xs text-text-muted mt-1">Letters, numbers, hyphens, and underscores only. Auto-converted to uppercase.</p>
        </div>
      </div>

      {/* Pricing Summary */}
      <div className="bg-surface border border-border rounded-2xl p-6">
        <h2 className="text-lg font-bold text-text mb-4 flex items-center gap-2">
          <DollarSign className="w-5 h-5 text-pink-600" /> Pricing Summary
        </h2>

        {calculating ? (
          <div className="flex items-center gap-2 text-sm text-text-muted py-4">
            <Loader2 className="w-4 h-4 animate-spin" /> Calculating...
          </div>
        ) : pricing ? (
          <div className="space-y-3">
            <div className="bg-surface-muted rounded-lg p-4 font-mono text-sm space-y-1">
              <p className="text-text-muted">Formula: [baseFee + (perHourFee &times; hours)] &times; students &times; multiplier</p>
              <p className="text-text">
                = [{pricing.baseFee} + ({pricing.perHourFee} &times; {pricing.courseHours}h)] &times; {pricing.studentCount} &times; {pricing.validityMultiplier}
              </p>
              <p className="text-pink-600 font-bold mt-2">= {formatPrice(pricing.packagePrice)}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="bg-surface-muted rounded-lg p-3">
                <span className="text-text-muted text-xs">Course Hours</span>
                <p className="font-semibold text-text">{pricing.courseHours}h</p>
              </div>
              <div className="bg-surface-muted rounded-lg p-3">
                <span className="text-text-muted text-xs">Validity</span>
                <p className="font-semibold text-text">{pricing.validityLabel} ({pricing.validityMonths}mo)</p>
              </div>
              <div className="bg-surface-muted rounded-lg p-3">
                <span className="text-text-muted text-xs">Students</span>
                <p className="font-semibold text-text">{pricing.studentCount}</p>
              </div>
              <div className="bg-surface-muted rounded-lg p-3">
                <span className="text-text-muted text-xs">Total Price</span>
                <p className="font-semibold text-pink-600">{formatPrice(pricing.packagePrice)}</p>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-text-muted py-4">Select a course, student count, and validity period to see pricing.</p>
        )}
      </div>

      {/* Submit */}
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => router.push("/dashboard/instructor/promo-codes")}
          className="px-6 py-2.5 rounded-xl text-sm font-semibold text-text-muted hover:text-text border border-border hover:bg-surface-muted transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          disabled={submitting || !pricing || !proposedCode.trim()}
          className="inline-flex items-center gap-2 bg-primary text-white px-8 py-2.5 rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          Submit Purchase Request
        </button>
      </div>
    </div>
  );
}
