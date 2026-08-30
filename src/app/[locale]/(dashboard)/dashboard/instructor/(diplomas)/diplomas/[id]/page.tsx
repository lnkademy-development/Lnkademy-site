"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Layers,
  ArrowLeft,
  Loader2,
  CheckCircle,
  Save,
  Send,
} from "lucide-react";
import {
  getDiplomaForInstructorEdit,
  getMyPublishedCoursesForDiploma,
  updateDiploma,
  submitDiplomaForReview,
} from "@/actions/diploma";
import { formatPrice } from "@/lib/format";
import InstructorLogoField from "@/components/certificates/instructor-logo-field";

interface PublishedCourse {
  id: string;
  title: string;
  slug: string;
  price: number | null;
  enrolledCount: number;
  averageRating: number;
}

export default function EditDiplomaPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [pricingPolicy, setPricingPolicy] = useState<"BUNDLE_OR_SEPARATE" | "BUNDLE_ONLY">("BUNDLE_OR_SEPARATE");
  const [status, setStatus] = useState("DRAFT");
  const [certificateAvailable, setCertificateAvailable] = useState(true);
  const [certificateIncludeInstructorLogo, setCertificateIncludeInstructorLogo] = useState(false);
  const [certificateIncludeOrganizationLogo, setCertificateIncludeOrganizationLogo] = useState(false);
  const [certificateLogoKey, setCertificateLogoKey] = useState<string | null>(null);
  const [courses, setCourses] = useState<PublishedCourse[]>([]);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    Promise.all([
      getDiplomaForInstructorEdit(id),
      getMyPublishedCoursesForDiploma(),
    ])
      .then(([diploma, allCourses]) => {
        setTitle(diploma.title);
        setDescription(diploma.description);
        setPrice(diploma.price !== null && diploma.price !== 0 ? String(diploma.price) : "");
        setPricingPolicy(diploma.pricingPolicy);
        setStatus(diploma.status);
        setCertificateAvailable(diploma.certificateAvailable);
        setCertificateIncludeInstructorLogo(diploma.certificateIncludeInstructorLogo ?? false);
        setCertificateIncludeOrganizationLogo(diploma.certificateIncludeOrganizationLogo ?? false);
        setCertificateLogoKey(diploma.certificateLogoKey ?? null);
        setSelected(diploma.courseIds);
        setCourses(allCourses as PublishedCourse[]);
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, [id]);

  const componentSum = useMemo(
    () =>
      courses
        .filter((c) => selected.includes(c.id))
        .reduce((sum, c) => sum + Number(c.price ?? 0), 0),
    [courses, selected]
  );

  const parsedPrice = price ? parseFloat(price) : null;
  const priceExceedsSum = parsedPrice !== null && parsedPrice > componentSum;

  const toggleCourse = (courseId: string) => {
    setSelected((prev) =>
      prev.includes(courseId) ? prev.filter((x) => x !== courseId) : [...prev, courseId]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await updateDiploma({
        id,
        title,
        description,
        price: parsedPrice,
        pricingPolicy,
        courseIds: selected,
        certificateAvailable,
        certificateIncludeInstructorLogo,
        certificateIncludeOrganizationLogo,
        certificateLogoKey: certificateLogoKey ?? null,
      });
      setSaved(true);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitForReview = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await updateDiploma({
        id,
        title,
        description,
        price: parsedPrice,
        pricingPolicy,
        courseIds: selected,
        certificateAvailable,
        certificateIncludeInstructorLogo,
        certificateIncludeOrganizationLogo,
        certificateLogoKey: certificateLogoKey ?? null,
      });
      await submitDiplomaForReview({ diplomaId: id });
      router.push("/dashboard/instructor/diplomas");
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

  if (error && title === "") {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <p className="text-text-muted">{error}</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <button
        onClick={() => router.push("/dashboard/instructor/diplomas")}
        className="flex items-center gap-2 text-sm text-text-muted hover:text-text mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to diplomas
      </button>

      <div className="flex items-center gap-3 mb-8">
        <Layers className="w-8 h-8 text-amber-700" />
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-text">{title}</h1>
          <p className="text-sm text-text-muted">Status: {status}</p>
        </div>
      </div>

      {status === "PENDING_REVIEW" && (
        <div className="p-4 mb-6 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
          This diploma is awaiting admin review. It cannot be edited while pending.
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSave();
        }}
        className="space-y-6"
      >
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            {error}
          </div>
        )}
        {saved && (
          <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
            Diploma saved.
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-text mb-1">Diploma title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={status !== "DRAFT"}
            required
            minLength={3}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={status !== "DRAFT"}
            required
            minLength={10}
            rows={4}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-text mb-1">Diploma price (EGP)</label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              disabled={status !== "DRAFT"}
              min="0"
              step="0.01"
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
              placeholder="0 for free"
            />
            <p className="text-xs text-text-muted mt-1">
              Component sum: {formatPrice(componentSum)}
              {priceExceedsSum && (
                <span className="text-error block">Price exceeds component sum — not allowed.</span>
              )}
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">Pricing policy</label>
            <select
              value={pricingPolicy}
              onChange={(e) => setPricingPolicy(e.target.value as typeof pricingPolicy)}
              disabled={status !== "DRAFT"}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
            >
              <option value="BUNDLE_OR_SEPARATE">Bundle or separate</option>
              <option value="BUNDLE_ONLY">Bundle only</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-text cursor-pointer">
          <input
            type="checkbox"
            checked={certificateAvailable}
            onChange={(e) => setCertificateAvailable(e.target.checked)}
            disabled={status !== "DRAFT"}
            className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
          />
          Issue a diploma certificate of completion
        </label>

        {status === "DRAFT" && certificateAvailable && (
          <>
          <InstructorLogoField
            scope="diploma"
            scopeId={id}
            includeLogo={certificateIncludeInstructorLogo}
            logoKey={certificateLogoKey}
            onIncludeChange={setCertificateIncludeInstructorLogo}
            onLogoKeyChange={setCertificateLogoKey}
          />

          <label className="flex items-start gap-2 text-sm text-text cursor-pointer">
            <input
              type="checkbox"
              checked={certificateIncludeOrganizationLogo}
              onChange={(e) => setCertificateIncludeOrganizationLogo(e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded border-border text-primary focus:ring-primary"
            />
            <span>
              Show partner organization logo on issued certificates (rendered top-left when your instructor profile is linked to an organization).
            </span>
          </label>
          </>
        )}

        <div>
          <label className="block text-sm font-medium text-text mb-2">
            Component courses ({selected.length} selected)
          </label>
          <div className="space-y-2 max-h-80 overflow-y-auto border border-border rounded-lg p-3">
            {courses.map((course) => (
              <label
                key={course.id}
                className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  selected.includes(course.id)
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-surface-muted"
                } ${status !== "DRAFT" ? "opacity-60 pointer-events-none" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={selected.includes(course.id)}
                  onChange={() => toggleCourse(course.id)}
                  disabled={status !== "DRAFT"}
                  className="accent-primary"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-text truncate">{course.title}</div>
                  <div className="text-xs text-text-muted">
                    {course.enrolledCount} students
                    {course.averageRating > 0 && ` · ${course.averageRating.toFixed(1)}★`}
                  </div>
                </div>
                <span className="text-sm font-semibold text-text shrink-0">
                  {course.price === 0 || course.price === null ? "Free" : formatPrice(course.price)}
                </span>
              </label>
            ))}
          </div>
        </div>

        {status === "DRAFT" && (
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={saving || selected.length === 0 || priceExceedsSum}
              className="flex-1 px-4 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
              {saving ? "Saving..." : "Save Diploma"}
            </button>
            <button
              type="button"
              onClick={handleSubmitForReview}
              disabled={submitting || selected.length === 0 || priceExceedsSum}
              className="px-4 py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
              {submitting ? "Submitting..." : "Save & Submit for Review"}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
