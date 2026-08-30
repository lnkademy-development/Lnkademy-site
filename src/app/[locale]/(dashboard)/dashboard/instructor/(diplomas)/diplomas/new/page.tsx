"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Layers, ArrowLeft, Loader2, CheckCircle } from "lucide-react";
import { createDiploma } from "@/actions/diploma";
import { getMyPublishedCoursesForDiploma } from "@/actions/diploma";
import { formatPrice } from "@/lib/format";

interface PublishedCourse {
  id: string;
  title: string;
  slug: string;
  price: number | null;
  enrolledCount: number;
  averageRating: number;
}

export default function NewDiplomaPage() {
  const router = useRouter();
  const [courses, setCourses] = useState<PublishedCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [pricingPolicy, setPricingPolicy] = useState<"BUNDLE_OR_SEPARATE" | "BUNDLE_ONLY">("BUNDLE_OR_SEPARATE");
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    getMyPublishedCoursesForDiploma()
      .then((data) => setCourses(data as PublishedCourse[]))
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const componentSum = useMemo(
    () =>
      courses
        .filter((c) => selected.includes(c.id))
        .reduce((sum, c) => sum + Number(c.price ?? 0), 0),
    [courses, selected]
  );

  const parsedPrice = price ? parseFloat(price) : null;
  const priceExceedsSum = parsedPrice !== null && parsedPrice > componentSum;

  const toggleCourse = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    if (priceExceedsSum) {
      setError(`Diploma price cannot exceed the sum of its courses (${componentSum} EGP)`);
      setSubmitting(false);
      return;
    }

    try {
      const diploma = await createDiploma({
        title,
        description,
        price: parsedPrice,
        pricingPolicy,
        courseIds: selected,
      });
      router.push(`/dashboard/instructor/diplomas/${diploma.id}`);
    } catch (err) {
      setError(String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <button
        onClick={() => router.back()}
        className="flex items-center gap-2 text-sm text-text-muted hover:text-text mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <div className="flex items-center gap-3 mb-8">
        <Layers className="w-8 h-8 text-amber-700" />
        <div>
          <h1 className="text-2xl font-bold text-text">Create New Diploma</h1>
          <p className="text-sm text-text-muted">Bundle your published courses into a diploma program</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            {error}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-text mb-1">Diploma title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            minLength={3}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            placeholder="e.g. Full-Stack Web Development Diploma"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            minLength={10}
            rows={4}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            placeholder="Describe the diploma program..."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-text mb-1">Diploma price (EGP)</label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              min="0"
              step="0.01"
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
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
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="BUNDLE_OR_SEPARATE">Bundle or separate</option>
              <option value="BUNDLE_ONLY">Bundle only</option>
            </select>
            <p className="text-xs text-text-muted mt-1">
              Bundle-only courses are not sold individually; students must buy the diploma.
            </p>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-2">
            Component courses ({selected.length} selected)
          </label>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : courses.length === 0 ? (
            <div className="p-4 bg-surface-muted rounded-lg text-sm text-text-muted">
              You have no published courses yet. Publish at least one course first.
            </div>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto border border-border rounded-lg p-3">
              {courses.map((course) => (
                <label
                  key={course.id}
                  className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    selected.includes(course.id)
                      ? "border-primary bg-primary/5"
                      : "border-border hover:bg-surface-muted"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(course.id)}
                    onChange={() => toggleCourse(course.id)}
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
          )}
        </div>

        <button
          type="submit"
          disabled={submitting || loading || selected.length === 0}
          className="w-full px-4 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
          {submitting ? "Creating..." : "Create Diploma"}
        </button>
      </form>
    </div>
  );
}
