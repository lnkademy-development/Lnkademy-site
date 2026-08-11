"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, AlertCircle, Hourglass } from "lucide-react";
import { getQuizReviewQueue, reviewQuizAttempt } from "@/actions/quiz";
import type { QuizDefinition } from "@/lib/validations/quiz";

interface PendingAttempt {
  id: string;
  attemptNumber: number;
  autoScore: number;
  totalScore: number;
  totalPoints: number;
  answers: unknown;
  createdAt: string;
  user: { id: string; name: string; email: string };
}

interface QuizLessonQueue {
  lessonId: string;
  lessonTitle: string;
  moduleTitle: string;
  definition: QuizDefinition;
  attempts: PendingAttempt[];
}

export default function QuizReviewsPage() {
  const params = useParams();
  const router = useRouter();
  const courseId = params.id as string;

  const [lessons, setLessons] = useState<QuizLessonQueue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [scores, setScores] = useState<Record<string, Record<string, string>>>({});
  const [feedback, setFeedback] = useState<Record<string, string>>({});

  const load = async () => {
    try {
      const data = (await getQuizReviewQueue(courseId)) as unknown as QuizLessonQueue[];
      setLessons(data);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [courseId]);

  const answerMap = (attempt: PendingAttempt): Record<string, { selectedIndices?: number[]; text?: string }> => {
    const arr = Array.isArray(attempt.answers) ? attempt.answers : [];
    const map: Record<string, { selectedIndices?: number[]; text?: string }> = {};
    for (const a of arr as { questionId: string; selectedIndices?: number[]; text?: string }[]) {
      map[a.questionId] = { selectedIndices: a.selectedIndices, text: a.text };
    }
    return map;
  };

  const openEnded = (def: QuizDefinition) => def.questions.filter((q) => q.type === "SHORT_ANSWER");

  const handleGrade = async (attemptId: string, def: QuizDefinition) => {
    const open = openEnded(def);
    const scoresArr = open.map((q) => ({
      questionId: q.id,
      score: Math.max(0, Math.min(q.points, Number(scores[attemptId]?.[q.id] ?? 0) || 0)),
    }));
    if (scoresArr.some((s) => s.score <= 0)) {
      setFeedback((prev) => ({ ...prev, [attemptId]: "Enter a score greater than 0 for each short-answer question." }));
      return;
    }
    try {
      setReviewing(attemptId);
      const res = await reviewQuizAttempt({ attemptId, scores: scoresArr });
      setFeedback((prev) => ({
        ...prev,
        [attemptId]: res.status === "PASSED" ? "Graded — student passed the quiz." : "Graded — student did not pass.",
      }));
      load();
    } catch (err) {
      setFeedback((prev) => ({ ...prev, [attemptId]: String(err) }));
    } finally {
      setReviewing(null);
    }
  };

  const totalPending = lessons.reduce((sum, l) => sum + l.attempts.length, 0);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <button
        onClick={() => router.push(`/dashboard/instructor/courses/${courseId}`)}
        className="flex items-center gap-2 text-sm text-text-muted hover:text-text mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to course
      </button>

      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <Hourglass className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">Quiz Grading</h1>
            <p className="text-sm text-text-muted">
              Manually review short-answer quiz submissions
            </p>
          </div>
        </div>
        {!loading && (
          <span className="px-3 py-1 bg-amber-50 text-amber-700 rounded-lg text-sm font-medium">
            {totalPending} pending
          </span>
        )}
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-text-muted text-sm">Loading…</div>
      ) : totalPending === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-10 text-center">
          <CheckCircle2 className="w-10 h-10 text-success mx-auto mb-3" />
          <p className="font-medium text-text">Nothing to grade</p>
          <p className="text-sm text-text-muted mt-1">
            Short-answer quiz submissions that need your review will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {lessons.map((lesson) =>
            lesson.attempts.length === 0 ? null : (
              <div key={lesson.lessonId} className="bg-surface border border-border rounded-xl overflow-hidden">
                <div className="px-4 py-3 bg-surface-muted border-b border-border">
                  <p className="font-medium text-text">{lesson.lessonTitle}</p>
                  <p className="text-xs text-text-muted">
                    {lesson.moduleTitle} · {lesson.attempts.length} pending
                  </p>
                </div>

                <div className="divide-y divide-border">
                  {lesson.attempts.map((attempt) => {
                    const answers = answerMap(attempt);
                    return (
                      <div key={attempt.id} className="p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-text">{attempt.user.name}</p>
                            <p className="text-xs text-text-muted">{attempt.user.email} · Attempt #{attempt.attemptNumber}</p>
                          </div>
                          <span className="text-xs text-text-muted">
                            Auto: {attempt.autoScore}/{attempt.totalPoints}
                          </span>
                        </div>

                        {lesson.definition.questions.map((q) => {
                          const answer = answers[q.id];
                          const isOpen = q.type === "SHORT_ANSWER";
                          const shown = isOpen
                            ? answer?.text
                            : (answer?.selectedIndices ?? [])
                                .map((i) => q.options?.[i]?.text)
                                .filter(Boolean)
                                .join(", ");
                          return (
                            <div key={q.id} className="border border-border rounded-lg p-3">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm text-text">
                                  <span className="font-medium">{q.type === "SHORT_ANSWER" ? "✎" : q.type === "TRUE_FALSE" ? "☑" : "☐"} </span>
                                  {q.text}
                                </p>
                                <span className="text-xs text-text-muted shrink-0">{q.points} pt{q.points !== 1 ? "s" : ""}</span>
                              </div>
                              <p className="text-sm text-text-muted mt-1">
                                {isOpen ? (
                                  shown ? (
                                    <span className="whitespace-pre-wrap text-text">{shown}</span>
                                  ) : (
                                    <span className="italic">No answer</span>
                                  )
                                ) : (
                                  shown || <span className="italic">No answer</span>
                                )}
                              </p>
                              {!isOpen && (
                                <p className="text-xs text-success mt-1">
                                  Correct: {(q.correctIndices ?? []).map((i) => q.options?.[i]?.text ?? "").join(", ")}
                                </p>
                              )}
                              {isOpen && (
                                <div className="mt-2 flex items-center gap-2">
                                  <label className="flex items-center gap-1 text-xs text-text-muted">
                                    Score
                                    <input
                                      type="number"
                                      min={0}
                                      max={q.points}
                                      value={scores[attempt.id]?.[q.id] ?? ""}
                                      onChange={(e) =>
                                        setScores((prev) => ({
                                          ...prev,
                                          [attempt.id]: { ...prev[attempt.id], [q.id]: e.target.value },
                                        }))
                                      }
                                      className="w-20 px-2 py-1 border border-border rounded text-sm bg-surface text-text"
                                    />
                                    / {q.points}
                                  </label>
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {feedback[attempt.id] && (
                          <div
                            className={`flex items-center gap-2 text-sm p-2 rounded-lg ${
                              feedback[attempt.id].startsWith("Graded")
                                ? "bg-green-50 text-green-700"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            <AlertCircle className="w-4 h-4" /> {feedback[attempt.id]}
                          </div>
                        )}

                        <div className="flex justify-end">
                          <button
                            onClick={() => handleGrade(attempt.id, lesson.definition)}
                            disabled={reviewing === attempt.id}
                            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            {reviewing === attempt.id ? "Grading…" : "Submit grades"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ),
          )}
        </div>
      )}
    </div>
  );
}
