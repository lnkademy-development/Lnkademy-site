"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Loader2,
  Save,
  Plus,
  GripVertical,
  Trash2,
  Edit,
  ChevronDown,
  ChevronRight,
  BookOpen,
  FileText,
  Video,
  Paperclip,
  CheckCircle,
  HelpCircle,
  ListChecks,
  Code2,
  Users,
} from "lucide-react";
import { getModulesForCourse, createModule, updateModule, deleteModule, deleteLesson } from "@/actions/module";
import { submitForReview, getCourseForInstructor } from "@/actions/course";
import { QuizEditor } from "@/components/instructor/quiz-editor";
import { LessonWizard } from "@/components/instructor/lesson-wizard";

interface Attachment {
  id: string;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  description: string | null;
}

interface Lesson {
  id: string;
  title: string;
  type: string;
  content: string | null;
  videoUrl: string | null;
  bunnyVideoId: string | null;
  videoDurationSec: number | null;
  videoTranscript: string | null;
  codeExercise: unknown | null;
  assignment: unknown | null;
  sortOrder: number;
  isPreview: boolean;
  quiz: unknown | null;
  attachments: Attachment[];
}

interface Module {
  id: string;
  title: string;
  sortOrder: number;
  lessons: Lesson[];
}

interface CourseInfo {
  id: string;
  title: string;
  status: string;
  slug: string;
}

export default function CourseBuilderPage() {
  const params = useParams();
  const router = useRouter();
  const courseId = params.id as string;

  const [course, setCourse] = useState<CourseInfo | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());
  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [editingModuleId, setEditingModuleId] = useState<string | null>(null);
  const [editingModuleTitle, setEditingModuleTitle] = useState("");
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardModuleId, setWizardModuleId] = useState<string | null>(null);
  const [wizardLesson, setWizardLesson] = useState<Lesson | null>(null);
  const [quizEditingLesson, setQuizEditingLesson] = useState<Lesson | null>(null);

  const loadData = async (): Promise<Module[]> => {
    try {
      const data = await getModulesForCourse(courseId);
      setModules(data as Module[]);
      return data as Module[];
    } catch (err) {
      setError(String(err));
      return [];
    } finally {
      setLoading(false);
    }
  };

  const loadCourse = async () => {
    try {
      const courseData = await getCourseForInstructor(courseId);
      setCourse({
        id: courseData.id,
        title: courseData.title,
        status: courseData.status,
        slug: courseData.slug,
      });
    } catch {
      // course metadata is best-effort on the builder page
    }
  };

  useEffect(() => {
    loadData();
    loadCourse();
  }, [courseId]);

  const toggleModule = (id: string) => {
    setExpandedModules((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCreateModule = async () => {
    if (!newModuleTitle.trim()) return;
    try {
      const mod = await createModule({ courseId, title: newModuleTitle.trim(), sortOrder: 0 }) as unknown as Module;
      setModules((prev) => [...prev, { ...mod, lessons: [] }]);
      setNewModuleTitle("");
      setExpandedModules((prev) => new Set(prev).add(mod.id));
    } catch (err) {
      setError(String(err));
    }
  };

  const handleUpdateModule = async (id: string) => {
    if (!editingModuleTitle.trim()) return;
    try {
      await updateModule({ id, title: editingModuleTitle.trim() });
      setModules((prev) =>
        prev.map((m) => (m.id === id ? { ...m, title: editingModuleTitle.trim() } : m))
      );
      setEditingModuleId(null);
    } catch (err) {
      setError(String(err));
    }
  };

  const handleDeleteModule = async (id: string) => {
    if (!confirm("Delete this module and all its lessons?")) return;
    try {
      await deleteModule({ id });
      setModules((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setError(String(err));
    }
  };

  const openCreateWizard = (moduleId: string) => {
    setWizardLesson(null);
    setWizardModuleId(moduleId);
    setWizardOpen(true);
  };

  const openEditWizard = (lesson: Lesson, moduleId: string) => {
    setWizardLesson(lesson);
    setWizardModuleId(moduleId);
    setWizardOpen(true);
  };

  const handleQuizLessonCreated = async (lessonId: string) => {
    const data = await loadData();
    const found = data
      .flatMap((m) => m.lessons)
      .find((l) => l.id === lessonId);
    if (found) setQuizEditingLesson(found);
  };

  const handleDeleteLesson = async (lessonId: string, moduleId: string) => {
    if (!confirm("Delete this lesson?")) return;
    try {
      await deleteLesson({ id: lessonId });
      setModules((prev) =>
        prev.map((m) =>
          m.id === moduleId ? { ...m, lessons: m.lessons.filter((l) => l.id !== lessonId) } : m
        )
      );
    } catch (err) {
      setError(String(err));
    }
  };

  const handleSubmitForReview = async () => {
    try {
      await submitForReview({ courseId });
      setCourse((prev) => (prev ? { ...prev, status: "PENDING_REVIEW" } : prev));
    } catch (err) {
      setError(String(err));
    }
  };

  const lessonTypeIcon = (type: string) => {
    switch (type) {
      case "VIDEO":
        return <Video className="w-4 h-4" />;
      case "TEXT":
        return <FileText className="w-4 h-4" />;
      case "ATTACHMENT":
        return <Paperclip className="w-4 h-4" />;
      case "QUIZ":
        return <HelpCircle className="w-4 h-4" />;
      case "CODE_EXERCISE":
        return <Code2 className="w-4 h-4" />;
      case "PEER_REVIEW":
        return <Users className="w-4 h-4" />;
      default:
        return <FileText className="w-4 h-4" />;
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
    <div className="p-6 max-w-5xl mx-auto">
      <button
        onClick={() => router.push("/dashboard/instructor/courses")}
        className="flex items-center gap-2 text-sm text-text-muted hover:text-text mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to My Courses
      </button>

      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <BookOpen className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">Course Builder</h1>
            <p className="text-sm text-text-muted">Organize modules and lessons</p>
          </div>
        </div>
        {course?.status === "DRAFT" && (
          <button
            onClick={handleSubmitForReview}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors"
          >
            <CheckCircle className="w-4 h-4" />
            Submit for Review
          </button>
        )}
        {course?.status === "PENDING_REVIEW" && (
          <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-lg text-sm font-medium">
            Pending Review
          </span>
        )}
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="space-y-4">
        {modules.map((mod) => (
          <div key={mod.id} className="bg-surface border border-border rounded-lg overflow-hidden">
            <div className="flex items-center gap-3 p-4 bg-surface-muted">
              <button onClick={() => toggleModule(mod.id)} className="text-text-muted hover:text-text">
                {expandedModules.has(mod.id) ? (
                  <ChevronDown className="w-5 h-5" />
                ) : (
                  <ChevronRight className="w-5 h-5" />
                )}
              </button>
              <GripVertical className="w-4 h-4 text-text-muted" />

              {editingModuleId === mod.id ? (
                <div className="flex items-center gap-2 flex-1">
                  <input
                    type="text"
                    value={editingModuleTitle}
                    onChange={(e) => setEditingModuleTitle(e.target.value)}
                    className="flex-1 px-2 py-1 border border-border rounded text-sm bg-surface text-text"
                    autoFocus
                    onKeyDown={(e) => e.key === "Enter" && handleUpdateModule(mod.id)}
                  />
                  <button
                    onClick={() => handleUpdateModule(mod.id)}
                    className="text-xs text-primary hover:underline"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => setEditingModuleId(null)}
                    className="text-xs text-text-muted hover:underline"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  <span className="font-medium text-text flex-1">{mod.title}</span>
                  <span className="text-xs text-text-muted">
                    {mod.lessons.length} lesson{mod.lessons.length !== 1 ? "s" : ""}
                  </span>
                  <button
                    onClick={() => {
                      setEditingModuleId(mod.id);
                      setEditingModuleTitle(mod.title);
                    }}
                    className="text-text-muted hover:text-text"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteModule(mod.id)}
                    className="text-text-muted hover:text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

            {expandedModules.has(mod.id) && (
              <div className="p-4 space-y-2">
                {mod.lessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    className="flex items-center gap-3 p-3 rounded-lg bg-surface-alt"
                  >
                    <GripVertical className="w-4 h-4 text-text-muted" />
                    <span className="text-text-muted">{lessonTypeIcon(lesson.type)}</span>
                    <span className="flex-1 text-sm text-text">{lesson.title}</span>
                    <span className="text-xs text-text-muted bg-surface px-2 py-0.5 rounded">
                      {lesson.type}
                    </span>
                    {lesson.type === "QUIZ" && (
                      <button
                        onClick={() => setQuizEditingLesson(lesson)}
                        className="flex items-center gap-1 text-xs text-primary hover:underline"
                        title="Edit quiz"
                      >
                        <ListChecks className="w-3.5 h-3.5" />
                        {lesson.quiz ? "Edit quiz" : "Add quiz"}
                      </button>
                    )}
                    {lesson.isPreview && (
                      <span className="text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded">
                        Preview
                      </span>
                    )}
                    <button
                      onClick={() => openEditWizard(lesson, mod.id)}
                      className="text-text-muted hover:text-text"
                      title="Edit lesson"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteLesson(lesson.id, mod.id)}
                      className="text-text-muted hover:text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                <button
                  onClick={() => openCreateWizard(mod.id)}
                  className="flex items-center gap-2 text-sm text-primary hover:underline p-2"
                >
                  <Plus className="w-4 h-4" />
                  Add Lesson
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-6 flex items-center gap-3">
        <input
          type="text"
          value={newModuleTitle}
          onChange={(e) => setNewModuleTitle(e.target.value)}
          placeholder="New module title..."
          className="flex-1 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          onKeyDown={(e) => e.key === "Enter" && handleCreateModule()}
        />
        <button
          onClick={handleCreateModule}
          disabled={!newModuleTitle.trim()}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          Add Module
        </button>
      </div>

      {quizEditingLesson && (
        <QuizEditor
          lesson={quizEditingLesson}
          open
          onClose={() => setQuizEditingLesson(null)}
          onSaved={loadData}
        />
      )}

      {wizardOpen && wizardModuleId && (
        <LessonWizard
          moduleId={wizardModuleId}
          courseId={courseId}
          open
          lesson={wizardLesson}
          onClose={() => setWizardOpen(false)}
          onSaved={() => {
            loadData();
            loadCourse();
          }}
          onQuizLessonCreated={handleQuizLessonCreated}
        />
      )}
    </div>
  );
}
