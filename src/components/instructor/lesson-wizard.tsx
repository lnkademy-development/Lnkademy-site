"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Video,
  FileText,
  Paperclip,
  ClipboardList,
  HelpCircle,
  Code2,
  Users,
  X,
  ChevronLeft,
  ChevronRight,
  UploadCloud,
  Trash2,
  Plus,
  Loader2,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { createLesson, updateLesson, fetchAndSaveBunnyTranscript, addAttachment, removeAttachment, savePeerReviewConfig, getModulesForCourse } from "@/actions/module";
import { RichTextEditor } from "@/components/instructor/rich-text-editor";
import { sanitize } from "@/lib/sanitize";
import { cn } from "@/lib/utils";
import type { CreateLessonInput, UpdateLessonInput } from "@/lib/validations/instructor";

// ─── Types ─────────────────────────────────────────────

type WizardType =
  | "VIDEO"
  | "TEXT"
  | "ATTACHMENT"
  | "ASSIGNMENT"
  | "QUIZ"
  | "CODE_EXERCISE"
  | "PEER_REVIEW";

interface WizardAttachment {
  key: string;
  id?: string;
  name: string;
  size: number;
  url?: string;
  description: string;
  status: "uploading" | "done" | "error";
  progress?: number;
  error?: string;
}

interface VideoState {
  url: string | null;
  /** Bunny Stream GUID when the lesson video lives on Bunny, else null. */
  bunnyVideoId: string | null;
  /** Short-lived server-signed token authorizing Bunny status polling for this upload. */
  uploadToken: string | null;
  name: string | null;
  size: number;
  durationSec: number | null;
  uploading: boolean;
  progress: number;
  error: string;
}

interface WizardLesson {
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
  isPreview: boolean;
  attachments: { id: string; fileName: string; fileUrl: string; fileSize: number; description: string | null }[];
}

interface LessonWizardProps {
  moduleId: string;
  courseId: string;
  open: boolean;
  lesson?: WizardLesson | null;
  onClose: () => void;
  onSaved: () => void;
  onQuizLessonCreated: (lessonId: string) => void;
}

const EMPTY_VIDEO: VideoState = {
  url: null,
  bunnyVideoId: null,
  uploadToken: null,
  name: null,
  size: 0,
  durationSec: null,
  uploading: false,
  progress: 0,
  error: "",
};

const LESSON_TYPES: { type: WizardType; icon: typeof Video }[] = [
  { type: "VIDEO", icon: Video },
  { type: "TEXT", icon: FileText },
  { type: "ATTACHMENT", icon: Paperclip },
  { type: "ASSIGNMENT", icon: ClipboardList },
  { type: "QUIZ", icon: HelpCircle },
  { type: "CODE_EXERCISE", icon: Code2 },
  { type: "PEER_REVIEW", icon: Users },
];

const TYPE_KEYS: Record<WizardType, { label: string; desc: string }> = {
  VIDEO: { label: "typeVideo", desc: "typeVideoDesc" },
  TEXT: { label: "typeText", desc: "typeTextDesc" },
  ATTACHMENT: { label: "typeAttachment", desc: "typeAttachmentDesc" },
  ASSIGNMENT: { label: "typeAssignment", desc: "typeAssignmentDesc" },
  QUIZ: { label: "typeQuiz", desc: "typeQuizDesc" },
  CODE_EXERCISE: { label: "typeCode", desc: "typeCodeDesc" },
  PEER_REVIEW: { label: "typePeerReview", desc: "typePeerReviewDesc" },
};

const uid = () => Math.random().toString(36).slice(2, 10);

// ─── Helpers ───────────────────────────────────────────

interface CourseFileUploadResult {
  url?: string;
  name?: string;
  size?: number;
  /** Present when the server stored the video on Bunny instead of locally. */
  bunnyVideoId?: string;
  /** Short-lived server-signed token for authorized status polling. */
  uploadToken?: string;
  type?: "bunny";
}

function uploadCourseFile(
  courseId: string,
  purpose: "video" | "attachment",
  file: File,
  onProgress: (pct: number) => void
): Promise<CourseFileUploadResult> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append("courseId", courseId);
    formData.append("purpose", purpose);
    formData.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/course-files/upload");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new Error(data.error ?? "Upload failed"));
      } catch {
        reject(new Error("Upload failed"));
      }
    };
    xhr.onerror = () => reject(new Error("Upload failed"));
    xhr.send(formData);
  });
}

function getVideoDurationSec(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      resolve(Math.round(v.duration) || 0);
      URL.revokeObjectURL(url);
    };
    v.onerror = () => {
      resolve(0);
      URL.revokeObjectURL(url);
    };
    v.src = url;
  });
}

function plainText(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

// ─── Component ─────────────────────────────────────────

export function LessonWizard({
  moduleId,
  courseId,
  open,
  lesson,
  onClose,
  onSaved,
  onQuizLessonCreated,
}: LessonWizardProps) {
  const t = useTranslations("courseBuilder");
  const router = useRouter();

  const editing = !!lesson;
  const [phase, setPhase] = useState<"type" | "content" | "review">(editing ? "content" : "type");
  const [type, setType] = useState<WizardType | null>(lesson ? (lesson.type as WizardType) : null);
  const [title, setTitle] = useState(lesson?.title ?? "");
  const [contentHtml, setContentHtml] = useState(lesson?.content ?? "");
  const [video, setVideo] = useState<VideoState>(
    lesson?.videoUrl ? { ...EMPTY_VIDEO, url: lesson.videoUrl, name: "existing" } : EMPTY_VIDEO
  );
  const [videoTranscript, setVideoTranscript] = useState(lesson?.videoTranscript ?? "");
  const [isPreview, setIsPreview] = useState(lesson?.isPreview ?? false);
  const [existingAttachments, setExistingAttachments] = useState<WizardAttachment[]>(
    (lesson?.attachments ?? []).map((a) => ({
      key: `existing-${a.id}`,
      id: a.id,
      name: a.fileName,
      size: a.fileSize,
      url: a.fileUrl,
      description: a.description ?? "",
      status: "done",
    }))
  );
  const [newAttachments, setNewAttachments] = useState<WizardAttachment[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [assignment, setAssignment] = useState(() => {
    const a = (lesson?.assignment ?? null) as {
      submissionRequirements?: string;
      dueDate?: string;
      gradingNotes?: string;
    } | null;
    return {
      requirements: a?.submissionRequirements ?? "",
      dueDate: a?.dueDate ?? "",
      gradingNotes: a?.gradingNotes ?? "",
    };
  });
  const [code, setCode] = useState(() => {
    const c = (lesson?.codeExercise ?? null) as {
      language?: string;
      starterCode?: string;
      expectedOutput?: string;
    } | null;
    return {
      language: (c?.language as "javascript" | "python") ?? "javascript",
      starterCode: c?.starterCode ?? "",
      expectedOutput: c?.expectedOutput ?? "",
    };
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const createdLessonIdRef = useRef<string | null>(null);
  const bunnyPollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopBunnyPolling = useCallback(() => {
    if (bunnyPollRef.current) {
      clearInterval(bunnyPollRef.current);
      bunnyPollRef.current = null;
    }
  }, []);

  const startBunnyPolling = useCallback(
    (videoId: string, lessonId: string, uploadToken: string) => {
      stopBunnyPolling();
      bunnyPollRef.current = setInterval(async () => {
        try {
          const res = await fetch("/api/bunny/status", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ videoId, uploadToken }),
            cache: "no-store",
          });
          const data = (await res.json()) as { status?: string };
          if (data.status === "finished") {
            stopBunnyPolling();
            await fetchAndSaveBunnyTranscript(lessonId);
          } else if (data.status === "error" || res.status === 401 || res.status === 403) {
            stopBunnyPolling();
            setVideo((v) => ({
              ...v,
              error:
                res.status === 401 || res.status === 403
                  ? "Video status check is not authorized. Please save and refresh."
                  : "Video processing failed on Bunny. Please upload the file again.",
            }));
          }
        } catch {
          // Transient network error: keep polling on the next tick.
        }
      }, 5000);
    },
    [stopBunnyPolling]
  );

  // Always clear the interval when the wizard unmounts.
  useEffect(() => stopBunnyPolling, [stopBunnyPolling]);

  const [assignmentLessons, setAssignmentLessons] = useState<{ id: string; title: string }[]>([]);

  useEffect(() => {
    if (!open || type !== "PEER_REVIEW") return;
    getModulesForCourse(courseId)
      .then((modules) => {
        const lessons = modules.flatMap((m) =>
          m.lessons
            .filter((l) => l.type === "ASSIGNMENT" && l.id !== lesson?.id)
            .map((l) => ({ id: l.id, title: l.title }))
        );
        setAssignmentLessons(lessons);
      })
      .catch(() => setAssignmentLessons([]));
  }, [open, type, courseId, lesson?.id]);

  interface PeerReviewState {
    minReviews: number;
    anonymous: boolean;
    deadlineDays: number | null;
    minFeedbackLength: number;
    eligibility: "ANY_ENROLLED" | "CAPSTONE_SUBMITTED";
    isRequiredForCompletion: boolean;
    linkedAssignmentLessonId: string | null;
  }

  const [peerReview, setPeerReview] = useState<PeerReviewState>(() => {
    const pr = (lesson as unknown as { peerReview?: Record<string, unknown> } | null)?.peerReview ?? null;
    return {
      minReviews: (pr?.minReviews as number) ?? 3,
      anonymous: (pr?.anonymous as boolean) ?? true,
      deadlineDays: (pr?.deadlineDays as number) ?? null,
      minFeedbackLength: (pr?.minFeedbackLength as number) ?? 50,
      eligibility: ((pr?.eligibility as string) ?? "ANY_ENROLLED") as "ANY_ENROLLED" | "CAPSTONE_SUBMITTED",
      isRequiredForCompletion: (pr?.isRequiredForCompletion as boolean) ?? true,
      linkedAssignmentLessonId: (pr?.linkedAssignmentLessonId as string) ?? null,
    };
  });

  const resetTo = (lesson: WizardLesson | null | undefined) => {
    setPhase(lesson ? "content" : "type");
    setType(lesson ? (lesson.type as WizardType) : null);
    setTitle(lesson?.title ?? "");
    setContentHtml(lesson?.content ?? "");
    setVideo(
      lesson?.bunnyVideoId
        ? { ...EMPTY_VIDEO, bunnyVideoId: lesson.bunnyVideoId, url: null, name: "existing" }
        : lesson?.videoUrl
          ? { ...EMPTY_VIDEO, url: lesson.videoUrl, name: "existing" }
          : EMPTY_VIDEO
    );
    setVideoTranscript(lesson?.videoTranscript ?? "");
    setIsPreview(lesson?.isPreview ?? false);
    setExistingAttachments(
      (lesson?.attachments ?? []).map((a) => ({
        key: `existing-${a.id}`,
        id: a.id,
        name: a.fileName,
        size: a.fileSize,
        url: a.fileUrl,
        description: a.description ?? "",
        status: "done",
      }))
    );
    setNewAttachments([]);
    setRemovedIds([]);
    const a = (lesson?.assignment ?? null) as {
      submissionRequirements?: string;
      dueDate?: string;
      gradingNotes?: string;
    } | null;
    setAssignment({
      requirements: a?.submissionRequirements ?? "",
      dueDate: a?.dueDate ?? "",
      gradingNotes: a?.gradingNotes ?? "",
    });
    const c = (lesson?.codeExercise ?? null) as {
      language?: string;
      starterCode?: string;
      expectedOutput?: string;
    } | null;
    setCode({
      language: (c?.language as "javascript" | "python") ?? "javascript",
      starterCode: c?.starterCode ?? "",
      expectedOutput: c?.expectedOutput ?? "",
    });
    const pr = ((lesson as unknown as { peerReview?: Record<string, unknown> })?.peerReview ?? null) as Record<string, unknown> | null;
    setPeerReview({
      minReviews: (pr?.minReviews as number) ?? 3,
      anonymous: (pr?.anonymous as boolean) ?? true,
      deadlineDays: (pr?.deadlineDays as number) ?? null,
      minFeedbackLength: (pr?.minFeedbackLength as number) ?? 50,
      eligibility: ((pr?.eligibility as string) ?? "ANY_ENROLLED") as "ANY_ENROLLED" | "CAPSTONE_SUBMITTED",
      isRequiredForCompletion: (pr?.isRequiredForCompletion as boolean) ?? true,
      linkedAssignmentLessonId: (pr?.linkedAssignmentLessonId as string) ?? null,
    });
    setError("");
    setSaving(false);
    setSaved(false);
    createdLessonIdRef.current = null;
  };

  // Reset state when the modal opens with a given lesson (create vs edit).
  useOnOpen(resetTo, open, lesson);

  if (!open) return null;

  const goContent = () => {
    setPhase("content");
  };

  const canNext = () => {
    return type !== null;
  };

  const validate = (): string | null => {
    if (!title.trim()) return t("errorTitleRequired");
    if (type === "TEXT" && !plainText(contentHtml)) return t("errorTextEmpty");
    if (type === "VIDEO" && !video.url && !video.bunnyVideoId) return t("errorVideoRequired");
    if (type === "ATTACHMENT" && existingAttachments.length + newAttachments.filter((a) => a.status === "done").length === 0)
      return t("errorAttachmentRequired");
    if (type === "ASSIGNMENT" && !plainText(contentHtml)) return t("errorTextEmpty");
    if (type === "CODE_EXERCISE" && !plainText(contentHtml)) return t("errorCodeInstructions");
    if (type === "PEER_REVIEW" && !peerReview.linkedAssignmentLessonId) return t("peerLinkedAssignmentRequired");
    return null;
  };

  const handleVideoFile = async (file: File) => {
    setVideo((v) => ({ ...v, uploading: true, progress: 0, error: "" }));
    try {
      const durationSec = await getVideoDurationSec(file);
      const result = await uploadCourseFile(courseId, "video", file, (pct) =>
        setVideo((v) => ({ ...v, progress: pct }))
      );
      if (result.type === "bunny") {
        // Bunny-hosted video: keep the GUID for the lesson action; there is no
        // local URL to store in videoUrl.
        setVideo((v) => ({
          ...v,
          url: null,
          bunnyVideoId: result.bunnyVideoId ?? null,
          uploadToken: result.uploadToken ?? null,
          name: file.name,
          size: file.size,
          durationSec,
          uploading: false,
          progress: 100,
        }));
        // Edit mode: defer polling until save so the lesson row has the new
        // bunnyVideoId before transcript/status persistence runs. Create mode
        // also polls after create (below).

      } else {
        setVideo((v) => ({
          ...v,
          url: result.url ?? null,
          bunnyVideoId: null,
          uploadToken: null,
          name: result.name ?? file.name,
          size: result.size ?? file.size,
          durationSec,
          uploading: false,
          progress: 100,
        }));
      }
    } catch (e) {
      setVideo((v) => ({ ...v, uploading: false, error: String(e) }));
    }
  };

  const handleAttachmentFile = async (file: File) => {
    const key = uid();
    setNewAttachments((prev) => [
      ...prev,
      { key, name: file.name, size: file.size, description: "", status: "uploading", progress: 0 },
    ]);
    try {
      const result = await uploadCourseFile(courseId, "attachment", file, (pct) =>
        setNewAttachments((prev) => prev.map((a) => (a.key === key ? { ...a, progress: pct } : a)))
      );
      setNewAttachments((prev) =>
        prev.map((a) => (a.key === key ? { ...a, url: result.url, status: "done", progress: 100 } : a))
      );
    } catch (e) {
      setNewAttachments((prev) =>
        prev.map((a) => (a.key === key ? { ...a, status: "error", error: String(e) } : a))
      );
    }
  };

  const totalAttachmentCount = existingAttachments.length + newAttachments.filter((a) => a.status === "done").length;

  const handleSave = async () => {
    setError("");
    const v = validate();
    if (v) {
      setError(v);
      return;
    }
    setSaving(true);
    try {
      if (editing && lesson) {
        const payload: UpdateLessonInput = { id: lesson.id, title: title.trim() };
        if (type === "TEXT") payload.content = sanitize(contentHtml) || undefined;
        if (type === "VIDEO") {
          if (video.bunnyVideoId) {
            payload.bunnyVideoId = video.bunnyVideoId;
          } else {
            payload.videoUrl = video.url ?? undefined;
          }
          payload.videoDurationSec = video.durationSec ?? undefined;
          payload.videoTranscript = videoTranscript.trim() || undefined;
        }
        if (type === "ASSIGNMENT") {
          payload.content = sanitize(contentHtml) || undefined;
          payload.assignment = {
            submissionRequirements: assignment.requirements.trim() || undefined,
            dueDate: assignment.dueDate || undefined,
            gradingNotes: assignment.gradingNotes.trim() || undefined,
          };
        }
        if (type === "CODE_EXERCISE") {
          payload.content = sanitize(contentHtml) || undefined;
          payload.codeExercise = {
            language: code.language,
            instructions: "",
            starterCode: code.starterCode,
            expectedOutput: code.expectedOutput.trim() || undefined,
          };
        }
        if (type === "PEER_REVIEW") {
          payload.peerReview = peerReview;
        }
        // Persist the free-preview flag for every lesson type.
        payload.isPreview = isPreview;

        await updateLesson(payload);
        // If a new Bunny video was uploaded in this edit session, poll only after
        // the lesson row has been saved with the new bunnyVideoId.
        if (video.bunnyVideoId && video.uploadToken) {
          startBunnyPolling(video.bunnyVideoId, lesson.id, video.uploadToken);
        }
        if (type === "PEER_REVIEW") {
          await savePeerReviewConfig({ lessonId: lesson.id, peerReview });
        }
        for (const id of removedIds) await removeAttachment({ id });
        for (const att of newAttachments) {
          if (att.url && att.status === "done") {
            await addAttachment({
              lessonId: lesson.id,
              fileName: att.name,
              fileUrl: att.url,
              fileSize: att.size,
              description: att.description,
            });
          }
        }
      } else {
        const payload: CreateLessonInput = {
          moduleId,
          title: title.trim(),
          type: type as "VIDEO" | "TEXT" | "ATTACHMENT" | "ASSIGNMENT" | "QUIZ" | "CODE_EXERCISE" | "PEER_REVIEW",
          sortOrder: 0,
          isPreview,
        };
        if (type === "TEXT") payload.content = sanitize(contentHtml) || undefined;
        if (type === "VIDEO") {
          if (video.bunnyVideoId) {
            payload.bunnyVideoId = video.bunnyVideoId;
          } else {
            payload.videoUrl = video.url ?? undefined;
          }
          payload.videoDurationSec = video.durationSec ?? undefined;
          payload.videoTranscript = videoTranscript.trim() || undefined;
        }
        if (type === "ASSIGNMENT") {
          payload.content = sanitize(contentHtml) || undefined;
          payload.assignment = {
            submissionRequirements: assignment.requirements.trim() || undefined,
            dueDate: assignment.dueDate || undefined,
            gradingNotes: assignment.gradingNotes.trim() || undefined,
          };
        }
        if (type === "CODE_EXERCISE") {
          payload.content = sanitize(contentHtml) || undefined;
          payload.codeExercise = {
            language: code.language,
            instructions: "",
            starterCode: code.starterCode,
            expectedOutput: code.expectedOutput.trim() || undefined,
          };
        }
        if (type === "PEER_REVIEW") {
          payload.peerReview = peerReview;
        }

        const created = (await createLesson(payload)) as unknown as { id: string };
        createdLessonIdRef.current = created.id;
        // In create mode the lesson row only exists now, so polling can only
        // persist the finished status from this point on.
        if (video.bunnyVideoId && video.uploadToken) {
          startBunnyPolling(video.bunnyVideoId, created.id, video.uploadToken);
        }
        if (type === "PEER_REVIEW") {
          await savePeerReviewConfig({ lessonId: created.id, peerReview });
        }
        for (const att of newAttachments) {
          if (att.url && att.status === "done") {
            await addAttachment({
              lessonId: created.id,
              fileName: att.name,
              fileUrl: att.url,
              fileSize: att.size,
              description: att.description,
            });
          }
        }
      }
      setSaved(true);
      onSaved();
      const lessonId = createdLessonIdRef.current;
      setTimeout(() => {
        onClose();
        if (!editing && type === "QUIZ" && lessonId) {
          onQuizLessonCreated(lessonId);
        }
      }, 650);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const typeCard = (item: (typeof LESSON_TYPES)[number]) => {
    const Icon = item.icon;
    const active = type === item.type;
    return (
      <button
        key={item.type}
        onClick={() => setType(item.type)}
        className={cn(
          "flex flex-col items-start gap-2 p-4 rounded-xl border text-left transition-colors",
          active
            ? "border-primary bg-primary/5 ring-1 ring-primary"
            : "border-border bg-surface hover:border-primary/50"
        )}
      >
        <Icon className={cn("w-5 h-5", active ? "text-primary" : "text-text-muted")} />
        <span className="font-medium text-sm text-text">{t(TYPE_KEYS[item.type].label)}</span>
        <span className="text-xs text-text-muted leading-relaxed">
          {t(TYPE_KEYS[item.type].desc)}
        </span>
      </button>
    );
  };

  const renderContentStep = () => {
    if (type === "VIDEO") {
      return (
        <div className="space-y-4">
          <label className="block">
            <span className="text-sm text-text-muted block mb-1">{t("lessonTitle")}</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("lessonTitlePlaceholder")}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            />
          </label>

          <div>
            <span className="text-sm text-text-muted block mb-1">{t("videoFile")}</span>
            {video.url || video.bunnyVideoId ? (
              <div className="flex items-center gap-3 p-3 rounded-lg border border-border bg-surface-alt">
                <Video className="w-5 h-5 text-primary" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-text truncate">{video.name}</div>
                  {video.durationSec ? (
                    <div className="text-xs text-text-muted">
                      {t("videoDuration")}: {video.durationSec}s
                    </div>
                  ) : null}
                </div>
                <button
                  onClick={() => setVideo(EMPTY_VIDEO)}
                  className="text-text-muted hover:text-red-500"
                  title="Remove"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 p-6 rounded-lg border border-dashed border-border cursor-pointer hover:border-primary/60 transition-colors">
                {video.uploading ? (
                  <span className="flex items-center gap-2 text-sm text-text-muted">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t("uploading", { percent: video.progress })}
                  </span>
                ) : (
                  <span className="flex items-center gap-2 text-sm text-text">
                    <UploadCloud className="w-4 h-4 text-text-muted" />
                    {t("chooseFile")}
                  </span>
                )}
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,.mov,.m4v,.ogv"
                  className="hidden"
                  disabled={video.uploading}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleVideoFile(f);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
            <p className="text-xs text-text-muted mt-1">{t("videoFileHint")}</p>
            {video.error && (
              <p className="text-xs text-red-600 mt-1">{video.error}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="text-sm text-text-muted block mb-1">{t("videoDuration")}</span>
              <input
                type="number"
                min={0}
                value={video.durationSec ?? ""}
                onChange={(e) =>
                  setVideo((v) => ({ ...v, durationSec: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) }))
                }
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </label>
            <label className="flex items-end gap-2 pb-2">
              <input
                type="checkbox"
                checked={isPreview}
                onChange={(e) => setIsPreview(e.target.checked)}
                className="accent-primary"
              />
              <span className="text-sm text-text">{t("videoPreview")}</span>
            </label>
          </div>

          <div>
            <span className="text-sm text-text-muted block mb-1">{t("transcript")}</span>
            <textarea
              value={videoTranscript}
              onChange={(e) => setVideoTranscript(e.target.value)}
              placeholder={t("transcriptPlaceholder")}
              rows={5}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm resize-y"
            />
          </div>
        </div>
      );
    }

    if (type === "TEXT") {
      return (
        <div className="space-y-4">
          <label className="block">
            <span className="text-sm text-text-muted block mb-1">{t("lessonTitle")}</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("lessonTitlePlaceholder")}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            />
          </label>
          <div>
            <span className="text-sm text-text-muted block mb-1">{t("textContent")}</span>
            <RichTextEditor
              value={contentHtml}
              onChange={setContentHtml}
              placeholder={t("textContentPlaceholder")}
            />
          </div>
          <label className="flex items-end gap-2 pb-2">
            <input
              type="checkbox"
              checked={isPreview}
              onChange={(e) => setIsPreview(e.target.checked)}
              className="accent-primary"
            />
            <span className="text-sm text-text">{t("videoPreview")}</span>
          </label>
        </div>
      );
    }

    if (type === "ATTACHMENT") {
      return (
        <div className="space-y-4">
          <label className="block">
            <span className="text-sm text-text-muted block mb-1">{t("lessonTitle")}</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("lessonTitlePlaceholder")}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            />
          </label>
          <div>
            <span className="text-sm text-text-muted block mb-1">{t("attachmentsTitle")}</span>
            <div className="space-y-2">
              {[...existingAttachments, ...newAttachments].map((att) => (
                <div key={att.key} className="flex items-start gap-3 p-3 rounded-lg border border-border bg-surface-alt">
                  <Paperclip className="w-4 h-4 text-text-muted mt-1" />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="text-sm text-text truncate">{att.name}</div>
                    {att.id ? (
                      <input
                        value={att.description}
                        onChange={(e) =>
                          setExistingAttachments((prev) =>
                            prev.map((a) => (a.key === att.key ? { ...a, description: e.target.value } : a))
                          )
                        }
                        placeholder={t("attachmentDescription")}
                        className="w-full px-2 py-1 border border-border rounded text-xs bg-surface text-text"
                      />
                    ) : att.status === "uploading" ? (
                      <div className="text-xs text-text-muted">
                        {t("uploading", { percent: att.progress ?? 0 })}
                      </div>
                    ) : att.status === "error" ? (
                      <div className="text-xs text-red-600">{att.error}</div>
                    ) : (
                      <input
                        value={att.description}
                        onChange={(e) =>
                          setNewAttachments((prev) =>
                            prev.map((a) => (a.key === att.key ? { ...a, description: e.target.value } : a))
                          )
                        }
                        placeholder={t("attachmentDescription")}
                        className="w-full px-2 py-1 border border-border rounded text-xs bg-surface text-text"
                      />
                    )}
                  </div>
                  <button
                    onClick={() => {
                      if (att.id) {
                        setRemovedIds((prev) => [...prev, att.id!]);
                        setExistingAttachments((prev) => prev.filter((a) => a.key !== att.key));
                      } else {
                        setNewAttachments((prev) => prev.filter((a) => a.key !== att.key));
                      }
                    }}
                    className="text-text-muted hover:text-red-500"
                    title="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {totalAttachmentCount === 0 && (
                <p className="text-xs text-text-muted">{t("noAttachments")}</p>
              )}
            </div>
            <label className="mt-2 inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-border text-sm text-text cursor-pointer hover:bg-surface-muted">
              <Plus className="w-4 h-4" />
              {t("addAttachment")}
              <input
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md,.csv,.zip,.png,.jpg,.jpeg,.gif,.webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleAttachmentFile(f);
                  e.target.value = "";
                }}
              />
            </label>
            <p className="text-xs text-text-muted mt-1">{t("attachmentHint")}</p>
          </div>
          <label className="flex items-end gap-2 pb-2">
            <input
              type="checkbox"
              checked={isPreview}
              onChange={(e) => setIsPreview(e.target.checked)}
              className="accent-primary"
            />
            <span className="text-sm text-text">{t("videoPreview")}</span>
          </label>
        </div>
      );
    }

    if (type === "ASSIGNMENT") {
      return (
        <div className="space-y-4">
          <label className="block">
            <span className="text-sm text-text-muted block mb-1">{t("lessonTitle")}</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("lessonTitlePlaceholder")}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            />
          </label>
          <div>
            <span className="text-sm text-text-muted block mb-1">{t("assignmentInstructions")}</span>
            <RichTextEditor
              value={contentHtml}
              onChange={setContentHtml}
              placeholder={t("assignmentInstructionsPlaceholder")}
            />
          </div>
          <label className="block">
            <span className="text-sm text-text-muted block mb-1">{t("assignmentRequirements")}</span>
            <textarea
              value={assignment.requirements}
              onChange={(e) => setAssignment((a) => ({ ...a, requirements: e.target.value }))}
              placeholder={t("assignmentRequirementsPlaceholder")}
              rows={3}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm resize-y"
            />
          </label>
          <label className="block">
            <span className="text-sm text-text-muted block mb-1">{t("assignmentDueDate")}</span>
            <input
              type="date"
              value={assignment.dueDate}
              onChange={(e) => setAssignment((a) => ({ ...a, dueDate: e.target.value }))}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            />
          </label>
          <label className="block">
            <span className="text-sm text-text-muted block mb-1">{t("assignmentGradingNotes")}</span>
            <textarea
              value={assignment.gradingNotes}
              onChange={(e) => setAssignment((a) => ({ ...a, gradingNotes: e.target.value }))}
              placeholder={t("assignmentGradingNotesPlaceholder")}
              rows={3}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm resize-y"
            />
          </label>
          <label className="flex items-end gap-2 pb-2">
            <input
              type="checkbox"
              checked={isPreview}
              onChange={(e) => setIsPreview(e.target.checked)}
              className="accent-primary"
            />
            <span className="text-sm text-text">{t("videoPreview")}</span>
          </label>
        </div>
      );
    }

    if (type === "QUIZ") {
      return (
        <div className="space-y-4">
          <label className="block">
            <span className="text-sm text-text-muted block mb-1">{t("lessonTitle")}</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("lessonTitlePlaceholder")}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            />
          </label>
          <div className="p-4 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-800">
            <p className="font-medium mb-1">{t("quizHandoff")}</p>
            <p className="text-blue-700">{t("quizHandoffDesc")}</p>
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={isPreview}
              onChange={(e) => setIsPreview(e.target.checked)}
              className="accent-primary"
            />
            <span className="text-sm text-text">{t("videoPreview")}</span>
          </label>
        </div>
      );
    }

    if (type === "CODE_EXERCISE") {
      return (
        <div className="space-y-4">
          <label className="block">
            <span className="text-sm text-text-muted block mb-1">{t("lessonTitle")}</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("lessonTitlePlaceholder")}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            />
          </label>
          <label className="block">
            <span className="text-sm text-text-muted block mb-1">{t("codeLanguage")}</span>
            <select
              value={code.language}
              onChange={(e) => setCode((c) => ({ ...c, language: e.target.value as "javascript" | "python" }))}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            >
              <option value="javascript">JavaScript</option>
              <option value="python">Python</option>
            </select>
          </label>
          <div>
            <span className="text-sm text-text-muted block mb-1">{t("codeInstructions")}</span>
            <RichTextEditor
              value={contentHtml}
              onChange={setContentHtml}
              placeholder={t("codeInstructionsPlaceholder")}
            />
          </div>
          <label className="block">
            <span className="text-sm text-text-muted block mb-1">{t("codeStarterCode")}</span>
            <textarea
              value={code.starterCode}
              onChange={(e) => setCode((c) => ({ ...c, starterCode: e.target.value }))}
              placeholder={t("codeStarterCodePlaceholder")}
              rows={8}
              spellCheck={false}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm font-mono resize-y"
            />
          </label>
          <label className="block">
            <span className="text-sm text-text-muted block mb-1">{t("codeExpectedOutput")}</span>
            <textarea
              value={code.expectedOutput}
              onChange={(e) => setCode((c) => ({ ...c, expectedOutput: e.target.value }))}
              rows={3}
              spellCheck={false}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm font-mono resize-y"
            />
            <p className="text-xs text-text-muted mt-1">{t("codeExpectedOutputHint")}</p>
          </label>
          <label className="flex items-end gap-2 pb-2">
            <input
              type="checkbox"
              checked={isPreview}
              onChange={(e) => setIsPreview(e.target.checked)}
              className="accent-primary"
            />
            <span className="text-sm text-text">{t("videoPreview")}</span>
          </label>
        </div>
      );
    }

    if (type === "PEER_REVIEW") {
      return (
        <div className="space-y-4">
          <label className="block">
            <span className="text-sm text-text-muted block mb-1">{t("lessonTitle")}</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("lessonTitlePlaceholder")}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            />
          </label>

          <label className="block">
            <span className="text-sm text-text-muted block mb-1">{t("peerLinkedAssignment")}</span>
            <select
              value={peerReview.linkedAssignmentLessonId ?? ""}
              onChange={(e) => setPeerReview((p) => ({ ...p, linkedAssignmentLessonId: e.target.value || null }))}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            >
              <option value="">{t("peerLinkedAssignmentNone")}</option>
              {assignmentLessons.map((al) => (
                <option key={al.id} value={al.id}>{al.title}</option>
              ))}
            </select>
            <p className="text-xs text-text-muted mt-1">{t("peerLinkedAssignmentHint")}</p>
          </label>

          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="text-sm text-text-muted block mb-1">{t("peerMinReviews")}</span>
              <input
                type="number"
                min={1}
                max={10}
                value={peerReview.minReviews}
                onChange={(e) => setPeerReview((p) => ({ ...p, minReviews: Math.max(1, Number(e.target.value)) }))}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </label>
            <label className="block">
              <span className="text-sm text-text-muted block mb-1">{t("peerMinFeedbackLength")}</span>
              <input
                type="number"
                min={0}
                value={peerReview.minFeedbackLength}
                onChange={(e) => setPeerReview((p) => ({ ...p, minFeedbackLength: Math.max(0, Number(e.target.value)) }))}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-sm text-text-muted block mb-1">{t("peerDeadlineDays")}</span>
            <input
              type="number"
              min={0}
              value={peerReview.deadlineDays ?? ""}
              onChange={(e) => setPeerReview((p) => ({ ...p, deadlineDays: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) }))}
              placeholder={t("peerDeadlineDaysPlaceholder")}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            />
          </label>

          <label className="block">
            <span className="text-sm text-text-muted block mb-1">{t("peerEligibility")}</span>
            <select
              value={peerReview.eligibility}
              onChange={(e) => setPeerReview((p) => ({ ...p, eligibility: e.target.value as PeerReviewState["eligibility"] }))}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            >
              <option value="ANY_ENROLLED">{t("peerEligibilityEnrolled")}</option>
              <option value="CAPSTONE_SUBMITTED">{t("peerEligibilitySubmitted")}</option>
            </select>
          </label>

          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={peerReview.anonymous}
                onChange={(e) => setPeerReview((p) => ({ ...p, anonymous: e.target.checked }))}
                className="accent-primary"
              />
              <span className="text-sm text-text">{t("peerAnonymous")}</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={peerReview.isRequiredForCompletion}
                onChange={(e) => setPeerReview((p) => ({ ...p, isRequiredForCompletion: e.target.checked }))}
                className="accent-primary"
              />
              <span className="text-sm text-text">{t("peerRequiredForCompletion")}</span>
            </label>
          </div>
          <label className="flex items-end gap-2 pb-2">
            <input
              type="checkbox"
              checked={isPreview}
              onChange={(e) => setIsPreview(e.target.checked)}
              className="accent-primary"
            />
            <span className="text-sm text-text">{t("videoPreview")}</span>
          </label>
        </div>
      );
    }

    return null;
  };

  const renderReview = () => {
    const contentPreview = plainText(contentHtml);
    return (
      <div className="space-y-4">
        <h3 className="font-semibold text-text">{t("reviewSummary")}</h3>
        <div className="space-y-3 rounded-lg border border-border divide-y divide-border">
          <div className="flex gap-3 p-3">
            <span className="w-20 text-sm text-text-muted shrink-0">{t("reviewTitle")}</span>
            <span className="text-sm text-text break-words">{title}</span>
          </div>
          <div className="flex gap-3 p-3">
            <span className="w-20 text-sm text-text-muted shrink-0">{t("reviewType")}</span>
            <span className="text-sm text-text">{type ? t(TYPE_KEYS[type].label) : ""}</span>
          </div>

          {type === "TEXT" && (
            <div className="flex gap-3 p-3">
              <span className="w-20 text-sm text-text-muted shrink-0">{t("reviewContent")}</span>
              <span className="text-sm text-text whitespace-pre-wrap break-words">
                {contentPreview || t("reviewNoContent")}
              </span>
            </div>
          )}

          {type === "VIDEO" && (
            <>
              <div className="flex gap-3 p-3">
                <span className="w-20 text-sm text-text-muted shrink-0">{t("videoFile")}</span>
                <span className="text-sm text-text break-words">{video.name ?? t("reviewNoVideo")}</span>
              </div>
              {videoTranscript.trim() && (
                <div className="flex gap-3 p-3">
                  <span className="w-20 text-sm text-text-muted shrink-0">{t("transcript")}</span>
                  <span className="text-sm text-text line-clamp-3 whitespace-pre-wrap break-words">
                    {videoTranscript}
                  </span>
                </div>
              )}
            </>
          )}

          {type === "ATTACHMENT" && (
            <div className="flex gap-3 p-3">
              <span className="w-20 text-sm text-text-muted shrink-0">{t("attachmentsTitle")}</span>
              <span className="text-sm text-text">
                {t("reviewFileCount", { count: totalAttachmentCount })}
              </span>
            </div>
          )}

          {type === "ASSIGNMENT" && (
            <>
              <div className="flex gap-3 p-3">
                <span className="w-20 text-sm text-text-muted shrink-0">{t("assignmentInstructions")}</span>
                <span className="text-sm text-text whitespace-pre-wrap break-words">
                  {contentPreview || t("reviewNoContent")}
                </span>
              </div>
              {assignment.requirements.trim() && (
                <div className="flex gap-3 p-3">
                  <span className="w-20 text-sm text-text-muted shrink-0">{t("assignmentRequirements")}</span>
                  <span className="text-sm text-text whitespace-pre-wrap break-words">{assignment.requirements}</span>
                </div>
              )}
            </>
          )}

          {type === "QUIZ" && (
            <div className="flex gap-3 p-3">
              <span className="w-20 text-sm text-text-muted shrink-0">{t("typeQuiz")}</span>
              <span className="text-sm text-text">{t("reviewQuizInfo")}</span>
            </div>
          )}

          {type === "CODE_EXERCISE" && (
            <>
              <div className="flex gap-3 p-3">
                <span className="w-20 text-sm text-text-muted shrink-0">{t("codeLanguage")}</span>
                <span className="text-sm text-text capitalize">{code.language}</span>
              </div>
              <div className="flex gap-3 p-3">
                <span className="w-20 text-sm text-text-muted shrink-0">{t("reviewContent")}</span>
                <span className="text-sm text-text whitespace-pre-wrap break-words">
                  {contentPreview || t("reviewNoContent")}
                </span>
              </div>
              <div className="flex gap-3 p-3">
                <span className="w-20 text-sm text-text-muted shrink-0">{t("codeExpectedOutput")}</span>
                <span className="text-sm text-text whitespace-pre-wrap break-words">
                  {code.expectedOutput || t("reviewNoContent")}
                </span>
              </div>
            </>
          )}

          {type === "PEER_REVIEW" && (
            <>
              <div className="flex gap-3 p-3">
                <span className="w-28 text-sm text-text-muted shrink-0">{t("peerLinkedAssignment")}</span>
                <span className="text-sm text-text">
                  {peerReview.linkedAssignmentLessonId
                    ? assignmentLessons.find((a) => a.id === peerReview.linkedAssignmentLessonId)?.title ?? "—"
                    : t("peerLinkedAssignmentNone")}
                </span>
              </div>
              <div className="flex gap-3 p-3">
                <span className="w-28 text-sm text-text-muted shrink-0">{t("peerMinReviews")}</span>
                <span className="text-sm text-text">{peerReview.minReviews}</span>
              </div>
              <div className="flex gap-3 p-3">
                <span className="w-28 text-sm text-text-muted shrink-0">{t("peerAnonymous")}</span>
                <span className="text-sm text-text">{peerReview.anonymous ? "Yes" : "No"}</span>
              </div>
              <div className="flex gap-3 p-3">
                <span className="w-28 text-sm text-text-muted shrink-0">{t("peerDeadlineDays")}</span>
                <span className="text-sm text-text">{peerReview.deadlineDays ?? "—"}</span>
              </div>
              <div className="flex gap-3 p-3">
                <span className="w-28 text-sm text-text-muted shrink-0">{t("peerEligibility")}</span>
                <span className="text-sm text-text">{peerReview.eligibility === "ANY_ENROLLED" ? t("peerEligibilityEnrolled") : t("peerEligibilitySubmitted")}</span>
              </div>
              <div className="flex gap-3 p-3">
                <span className="w-28 text-sm text-text-muted shrink-0">{t("peerRequiredForCompletion")}</span>
                <span className="text-sm text-text">{peerReview.isRequiredForCompletion ? "Yes" : "No"}</span>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 overflow-y-auto py-10">
      <div className="bg-surface border border-border rounded-xl w-full max-w-3xl shadow-xl">
        {/* Header */}
        <div className="flex items-center gap-3 p-4 border-b border-border">
          <div className="flex-1 min-w-0">
            <h2 className="font-semibold text-text">
              {editing ? t("editLesson") : t("addLesson")}
            </h2>
            <p className="text-xs text-text-muted">{t("subtitle")}</p>
          </div>
          <button onClick={onClose} className="text-text-muted hover:text-text" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stepper */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-surface-muted">
          {[
            { key: "type", label: t("stepType") },
            { key: "content", label: t("stepContent") },
            { key: "review", label: t("stepReview") },
          ].map((s, i) => {
            const activeIdx = phase === "type" ? 0 : phase === "content" ? 1 : 2;
            const isDone = activeIdx > i;
            const isActive = activeIdx === i;
            return (
              <div key={s.key} className="flex items-center gap-2">
                <div
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium",
                    isActive && "bg-primary text-white",
                    isDone && "bg-primary/10 text-primary",
                    !isActive && !isDone && "bg-surface text-text-muted"
                  )}
                >
                  {isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : <span>{i + 1}</span>}
                  {s.label}
                </div>
                {i < 2 && <div className="w-6 h-px bg-border" />}
              </div>
            );
          })}
        </div>

        <div className="p-4 space-y-4 max-h-[60vh] overflow-y-auto">
          {phase === "type" && (
            <div>
              <h3 className="font-semibold text-text mb-3">{t("chooseType")}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {LESSON_TYPES.map(typeCard)}
              </div>
            </div>
          )}

          {phase === "content" && renderContentStep()}

          {phase === "review" && renderReview()}

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              <AlertCircle className="w-4 h-4" /> {error}
            </div>
          )}
          {saved && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
              {t("saved")}
            </div>
          )}
        </div>

        {/* Footer nav */}
        <div className="flex items-center justify-between gap-2 p-4 border-t border-border">
          <div>
            {phase !== "type" && !editing && (
              <button
                onClick={() => setPhase("content")}
                className="flex items-center gap-1 px-4 py-2 rounded-lg text-sm text-text-muted hover:text-text"
              >
                <ChevronLeft className="w-4 h-4" />
                {t("back")}
              </button>
            )}
            {editing && phase !== "type" && (
              <button
                onClick={() => setPhase("content")}
                className="flex items-center gap-1 px-4 py-2 rounded-lg text-sm text-text-muted hover:text-text"
              >
                <ChevronLeft className="w-4 h-4" />
                {t("back")}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {phase === "type" && (
              <button
                onClick={goContent}
                disabled={!canNext()}
                className="flex items-center gap-1 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
              >
                {t("next")}
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
            {phase === "content" && (
              <button
                onClick={() => setPhase("review")}
                className="flex items-center gap-1 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90"
              >
                {t("next")}
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
            {phase === "review" && (
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : editing ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : null}
                {saving ? "..." : editing ? t("saveChanges") : t("saveLesson")}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Keep the "open reset" effect small and dependency-safe.
function useOnOpen(
  reset: (lesson: WizardLesson | null | undefined) => void,
  open: boolean,
  lesson: WizardLesson | null | undefined
) {
  const ref = useRef(false);
  useEffect(() => {
    if (open) {
      if (!ref.current) {
        reset(lesson);
        ref.current = true;
      }
    } else {
      ref.current = false;
    }
  }, [open, lesson, reset]);
}
