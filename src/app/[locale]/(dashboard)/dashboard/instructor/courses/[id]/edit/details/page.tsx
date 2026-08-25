"use client";

import { useEffect, useState, useCallback, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, Save, BookOpen, Bot } from "lucide-react";
import { getCourseForInstructor, updateCourse, getCatalogCategories } from "@/actions/course";
import InstructorLogoField from "@/components/certificates/instructor-logo-field";

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface CourseData {
  id: string;
  title: string;
  description: string;
  price: number | null;
  level: string;
  language: string;
  thumbnailUrl: string | null;
  previewVideoUrl: string | null;
  learningOutcomes: string[];
  prerequisites: string | null;
  targetAudience: string | null;
  estimatedHours: number | null;
  certificateAvailable: boolean;
  certificateIncludeInstructorLogo: boolean;
  certificateIncludeOrganizationLogo: boolean;
  certificateLogoKey: string | null;
  aiAssistantEnabled: boolean;
  tags: string[];
  faqs: { question: string; answer: string }[] | null;
  category: { id: string; name: string };
}

export default function EditCourseDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [course, setCourse] = useState<CourseData | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [price, setPrice] = useState("");
  const [level, setLevel] = useState<"BEGINNER" | "INTERMEDIATE" | "ADVANCED">("BEGINNER");
  const [language, setLanguage] = useState<"EN" | "AR">("EN");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [previewVideoUrl, setPreviewVideoUrl] = useState("");
  const [learningOutcomes, setLearningOutcomes] = useState("");
  const [prerequisites, setPrerequisites] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [estimatedHours, setEstimatedHours] = useState("");
  const [certificateAvailable, setCertificateAvailable] = useState(true);
  const [certificateIncludeInstructorLogo, setCertificateIncludeInstructorLogo] = useState(false);
  const [certificateIncludeOrganizationLogo, setCertificateIncludeOrganizationLogo] = useState(false);
  const [certificateLogoKey, setCertificateLogoKey] = useState<string | null>(null);
  const [aiAssistantEnabled, setAiAssistantEnabled] = useState(false);
  const [tags, setTags] = useState("");
  const [faqs, setFaqs] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [courseData, cats] = await Promise.all([
        getCourseForInstructor(id),
        getCatalogCategories(),
      ]);
      const c = courseData as unknown as CourseData;
      setCourse(c);
      setTitle(c.title);
      setDescription(c.description);
      setCategoryId(c.category.id);
      setPrice(c.price ? String(c.price) : "");
      setLevel(c.level as "BEGINNER" | "INTERMEDIATE" | "ADVANCED");
      setLanguage(c.language as "EN" | "AR");
      setThumbnailUrl(c.thumbnailUrl || "");
      setPreviewVideoUrl(c.previewVideoUrl || "");
      setLearningOutcomes(c.learningOutcomes.join("\n"));
      setPrerequisites(c.prerequisites || "");
      setTargetAudience(c.targetAudience || "");
      setEstimatedHours(c.estimatedHours ? String(c.estimatedHours) : "");
      setCertificateAvailable(c.certificateAvailable);
      setCertificateIncludeInstructorLogo(c.certificateIncludeInstructorLogo);
      setCertificateIncludeOrganizationLogo(c.certificateIncludeOrganizationLogo);
      setCertificateLogoKey(c.certificateLogoKey);
      setAiAssistantEnabled(c.aiAssistantEnabled ?? false);
      setTags(c.tags.join(", "));
      setFaqs((c.faqs ?? []).map((f) => `${f.question} :: ${f.answer}`).join("\n"));
      setCategories(cats as Category[]);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      await updateCourse({
        id,
        title,
        description,
        categoryId,
        price: price ? parseFloat(price) : null,
        level,
        language,
        thumbnailUrl: thumbnailUrl || undefined,
        previewVideoUrl: previewVideoUrl || undefined,
        learningOutcomes: learningOutcomes.split("\n").map((l) => l.trim()).filter(Boolean),
        prerequisites: prerequisites || undefined,
        targetAudience: targetAudience || undefined,
        estimatedHours: estimatedHours ? parseInt(estimatedHours, 10) : undefined,
        certificateAvailable,
        certificateIncludeInstructorLogo,
        certificateIncludeOrganizationLogo,
        certificateLogoKey: certificateLogoKey ?? null,
        aiAssistantEnabled,
        tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean),
        faqs: faqs
          .split("\n")
          .map((line) => {
            const idx = line.indexOf(" :: ");
            if (idx === -1) return null;
            return {
              question: line.slice(0, idx).trim(),
              answer: line.slice(idx + 4).trim(),
            };
          })
          .filter((f): f is { question: string; answer: string } => f !== null && f.question.length > 0),
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(String(err));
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

  if (error && !course) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <Link href="/dashboard/instructor/courses" className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text mb-4">
          <ArrowLeft className="w-4 h-4" /> Back to Courses
        </Link>
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">{error}</div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <Link
        href={`/dashboard/instructor/courses/${id}`}
        className="flex items-center gap-2 text-sm text-text-muted hover:text-text mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Control Center
      </Link>

      <div className="flex items-center gap-3 mb-8">
        <BookOpen className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">Edit Course Details</h1>
          <p className="text-sm text-text-muted">{course?.title}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>
        )}
        {success && (
          <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">Changes saved successfully.</div>
        )}

        <div>
          <label className="block text-sm font-medium text-text mb-1">Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            rows={5}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 resize-y"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-text mb-1">Category</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              required
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
            >
              <option value="">Select category</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">Price (EGP, leave empty for free)</label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              min="0"
              step="0.01"
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-text mb-1">Level</label>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as "BEGINNER" | "INTERMEDIATE" | "ADVANCED")}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
            >
              <option value="BEGINNER">Beginner</option>
              <option value="INTERMEDIATE">Intermediate</option>
              <option value="ADVANCED">Advanced</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as "EN" | "AR")}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
            >
              <option value="EN">English</option>
              <option value="AR">Arabic</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1">Thumbnail URL (optional)</label>
          <input
            type="url"
            value={thumbnailUrl}
            onChange={(e) => setThumbnailUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1">Preview Video URL (optional)</label>
          <input
            type="url"
            value={previewVideoUrl}
            onChange={(e) => setPreviewVideoUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1">What You Will Learn (one outcome per line)</label>
          <textarea
            value={learningOutcomes}
            onChange={(e) => setLearningOutcomes(e.target.value)}
            rows={5}
            placeholder={"Build responsive layouts\nDeploy a production app"}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 resize-y"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1">Prerequisites (optional)</label>
          <textarea
            value={prerequisites}
            onChange={(e) => setPrerequisites(e.target.value)}
            rows={3}
            placeholder="Basic JavaScript knowledge and a modern browser"
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 resize-y"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1">Target Audience (optional)</label>
          <textarea
            value={targetAudience}
            onChange={(e) => setTargetAudience(e.target.value)}
            rows={3}
            placeholder="Beginners who want to build their first web app"
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 resize-y"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-text mb-1">Estimated Hours (optional)</label>
            <input
              type="number"
              value={estimatedHours}
              onChange={(e) => setEstimatedHours(e.target.value)}
              min="1"
              step="1"
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">Tags (comma separated)</label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="web dev, javascript, beginners"
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-text cursor-pointer">
          <input
            type="checkbox"
            checked={certificateAvailable}
            onChange={(e) => setCertificateAvailable(e.target.checked)}
            className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
          />
          Issue a certificate of completion
        </label>

        {certificateAvailable && (
          <>
          <InstructorLogoField
            scope="course"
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

        <div className="p-4 bg-primary/5 border border-primary/20 rounded-lg space-y-3">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-primary" />
            <span className="text-sm font-medium text-text">AI Learning Assistant</span>
          </div>
          <p className="text-xs text-text-muted">
            Enable an AI tutor for this course. Students can purchase AI assistant access as a one-time add-on.
            Requires course price of at least 200 LE.
          </p>
          {price && parseFloat(price) < 200 && (
            <p className="text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded">
              Course price must be at least 200 LE to enable AI assistant.
              Current price: {parseFloat(price).toLocaleString()} LE
            </p>
          )}
          <label className={`flex items-center gap-2 text-sm cursor-pointer ${price && parseFloat(price) < 200 ? 'text-text-muted' : 'text-text'}`}>
            <input
              type="checkbox"
              checked={aiAssistantEnabled}
              onChange={(e) => setAiAssistantEnabled(e.target.checked)}
              disabled={!price || parseFloat(price) < 200}
              className="w-4 h-4 rounded border-border text-primary focus:ring-primary disabled:opacity-50"
            />
            Enable AI assistant for this course
          </label>
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1">FAQs (optional, one per line as "Question :: Answer")</label>
          <textarea
            value={faqs}
            onChange={(e) => setFaqs(e.target.value)}
            rows={4}
            placeholder={"Is this course for beginners? :: Yes, absolutely\nHow long do I keep access? :: Lifetime access"}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 resize-y"
          />
        </div>

        <div className="flex items-center gap-3 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Changes
          </button>
          <Link
            href={`/dashboard/instructor/courses/${id}`}
            className="px-4 py-2 border border-border rounded-lg text-sm text-text-muted hover:text-text transition-colors"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
