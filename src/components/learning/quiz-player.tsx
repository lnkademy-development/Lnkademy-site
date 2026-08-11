"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, HelpCircle, Hourglass, RotateCcw, Send, AlertCircle } from "lucide-react";
import { submitQuizAttempt } from "@/actions/quiz";
import { quizDefinitionSchema, type QuizDefinition, type QuizAnswerInput } from "@/lib/validations/quiz";

export interface QuizAttemptInfo {
  id?: string;
  attemptNumber?: number;
  status?: string;
  autoScore?: number;
  manualScore?: number;
  totalScore?: number;
  totalPoints?: number;
  gradePercent?: number;
  passed?: boolean;
  reviewedAt?: string | Date | null;
}

interface QuizPlayerProps {
  lessonId: string;
  lessonTitle: string;
  rawDefinition: unknown;
  attempt: QuizAttemptInfo | null | undefined;
  completed: boolean;
  onPassed: () => void;
}

export function QuizPlayer({ lessonId, lessonTitle, rawDefinition, attempt, completed, onPassed }: QuizPlayerProps) {
  const t = useTranslations("learning");
  const [definition, setDefinition] = useState<QuizDefinition | null>(null);
  const [answers, setAnswers] = useState<Record<string, QuizAnswerInput>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    status: string;
    gradePercent: number;
    totalScore: number;
    totalPoints: number;
    autoScore: number;
    manualScore: number;
    manualPending: boolean;
    attemptNumber: number;
  } | null>(null);

  useEffect(() => {
    const parsed = quizDefinitionSchema.safeParse(rawDefinition);
    if (parsed.success) setDefinition(parsed.data);
    else setDefinition(null);
    setAnswers({});
    setResult(null);
    setError("");
  }, [rawDefinition]);

  if (!definition) {
    return (
      <div className="max-w-3xl mx-auto p-8">
        <div className="bg-surface rounded-xl border border-border p-6 text-center text-text-muted">
          This quiz has not been configured yet.
        </div>
      </div>
    );
  }

  const isPassed = completed || (attempt?.status === "PASSED") || (attempt?.passed === true) || (result?.status === "PASSED");
  const isPending = !isPassed && ((attempt?.status === "PENDING_REVIEW") || (result?.status === "PENDING_REVIEW"));

  const handleSelect = (questionId: string, index: number) => {
    setAnswers((prev) => {
      const q = definition.questions.find((x) => x.id === questionId);
      if (!q || q.type === "SHORT_ANSWER") return prev;
      const current = prev[questionId];
      if (q.type === "TRUE_FALSE") {
        return { ...prev, [questionId]: { questionId, selectedIndices: [index] } };
      }
      const selected = current?.selectedIndices ?? [];
      const updated = selected.includes(index)
        ? selected.filter((i) => i !== index)
        : [...selected, index].sort((a, b) => a - b);
      return { ...prev, [questionId]: { questionId, selectedIndices: updated } };
    });
  };

  const handleText = (questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: { questionId, text: value } }));
  };

  const handleSubmit = async () => {
    setError("");
    for (const q of definition.questions) {
      const a = answers[q.id];
      if (!a || (q.type !== "SHORT_ANSWER" && (a.selectedIndices ?? []).length === 0) || (q.type === "SHORT_ANSWER" && !(a.text ?? "").trim())) {
        setError(t("quizAnswerRequired"));
        return;
      }
    }
    try {
      setSubmitting(true);
      const res = await submitQuizAttempt({
        lessonId,
        answers: definition.questions.map((q) => answers[q.id]),
      });
      setResult(res);
      if (res.status === "PASSED") onPassed();
    } catch (err) {
      setError(String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const showForm =
    !isPassed && !isPending && !(result && (result.status === "PASSED" || result.status === "PENDING_REVIEW")) &&
    !(attempt && attempt.status === "FAILED" && definition.maxAttempts !== null && (attempt.attemptNumber ?? 1) >= definition.maxAttempts);

  return (
    <div className="max-w-3xl mx-auto p-8">
      <div className="bg-surface rounded-xl border border-border p-6">
        <div className="flex items-center gap-2 mb-4">
          <HelpCircle className="w-5 h-5 text-primary" />
          <h2 className="text-xl font-bold text-text">{lessonTitle}</h2>
        </div>

        {isPassed && (
          <div className="flex flex-col items-center py-8 text-center">
            <CheckCircle2 className="w-12 h-12 text-success mb-3" />
            <p className="font-semibold text-text text-lg">Quiz passed</p>
            <p className="text-sm text-text-muted mt-1">
              {t("quizResult", {
                score: attempt?.gradePercent ?? result?.gradePercent ?? 0,
              })}
            </p>
          </div>
        )}

        {isPending && !isPassed && (
          <div className="flex flex-col items-center py-8 text-center">
            <Hourglass className="w-12 h-12 text-amber-500 mb-3" />
            <p className="font-semibold text-text text-lg">Awaiting instructor review</p>
            <p className="text-sm text-text-muted mt-1">
              Your short-answer responses are being reviewed. Your result and completion status will appear here.
            </p>
          </div>
        )}

        {!isPassed && !isPending && result && result.status === "FAILED" && (
          <div className="flex flex-col items-center py-8 text-center">
            <AlertCircle className="w-12 h-12 text-red-500 mb-3" />
            <p className="font-semibold text-text text-lg">Quiz not passed</p>
            <p className="text-sm text-text-muted mt-1">
              {t("quizResult", { score: result.gradePercent })} — the pass mark is {definition.passPercent}%.
            </p>
            {definition.maxAttempts !== null ? (
              <p className="text-xs text-text-muted mt-1">Attempts left: {Math.max(0, definition.maxAttempts - (result.attemptNumber ?? 1))}</p>
            ) : null}
            {definition.maxAttempts === null || (result.attemptNumber ?? 1) < definition.maxAttempts ? (
              <button
                onClick={() => {
                  setAnswers({});
                  setResult(null);
                }}
                className="mt-4 flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90"
              >
                <RotateCcw className="w-4 h-4" /> Retake quiz
              </button>
            ) : null}
          </div>
        )}

        {!isPassed && !isPending && attempt?.status === "FAILED" && !result && definition.maxAttempts !== null && (attempt.attemptNumber ?? 1) >= definition.maxAttempts && (
          <div className="flex flex-col items-center py-8 text-center">
            <AlertCircle className="w-12 h-12 text-red-500 mb-3" />
            <p className="font-semibold text-text text-lg">Quiz attempt limit reached</p>
            <p className="text-sm text-text-muted mt-1">You have used all {definition.maxAttempts} allowed attempts.</p>
          </div>
        )}

        {!isPassed && !isPending && !result && attempt?.status === "FAILED" && !(definition.maxAttempts !== null && (attempt.attemptNumber ?? 1) >= definition.maxAttempts) && (
          <div className="flex flex-col items-center py-6 text-center border-b border-border mb-6">
            <AlertCircle className="w-12 h-12 text-red-500 mb-3" />
            <p className="font-semibold text-text">Previous attempt: {attempt.gradePercent}% — not passed</p>
            <p className="text-sm text-text-muted mt-1">You can retake the quiz.</p>
          </div>
        )}

        {showForm && (
          <>
            <div className="space-y-6">
              {definition.questions.map((q, qi) => (
                <div key={q.id} className="border border-border rounded-lg p-4">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <p className="font-medium text-text text-sm">
                      {qi + 1}. {q.text}
                    </p>
                    <span className="text-xs text-text-muted shrink-0">{q.points} pt{q.points !== 1 ? "s" : ""}</span>
                  </div>

                  {q.type !== "SHORT_ANSWER" ? (
                    <div className="space-y-2">
                      {(q.options ?? []).map((opt, oi) => {
                        const checked = q.type === "TRUE_FALSE"
                          ? (answers[q.id]?.selectedIndices ?? [])[0] === oi
                          : (answers[q.id]?.selectedIndices ?? []).includes(oi);
                        return (
                          <label
                            key={opt.id}
                            className={`flex items-center gap-3 px-3 py-2 rounded-lg border cursor-pointer text-sm ${
                              checked ? "border-primary bg-primary/5" : "border-border hover:bg-surface-muted"
                            }`}
                          >
                            <input
                              type={q.type === "TRUE_FALSE" ? "radio" : "checkbox"}
                              name={`q-${q.id}`}
                              checked={checked}
                              onChange={() => handleSelect(q.id, oi)}
                              className="accent-primary"
                            />
                            <span className="text-text">{opt.text}</span>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <textarea
                      value={answers[q.id]?.text ?? ""}
                      onChange={(e) => handleText(q.id, e.target.value)}
                      maxLength={q.maxLength ?? 1000}
                      placeholder="Type your answer…"
                      className="w-full h-28 p-3 text-sm bg-surface-alt border border-border rounded-lg resize-y outline-none focus:border-primary placeholder:text-text-muted"
                    />
                  )}
                </div>
              ))}
            </div>

            {error && (
              <div className="mt-4 flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                <AlertCircle className="w-4 h-4" /> {error}
              </div>
            )}

            <div className="mt-6">
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
              >
                <Send className="w-4 h-4" /> {submitting ? "Submitting…" : "Submit answers"}
              </button>
              <p className="text-xs text-text-muted mt-2">
                Pass mark: {definition.passPercent}%
                {definition.maxAttempts !== null ? ` · Max attempts: ${definition.maxAttempts}` : " · Unlimited attempts"}
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
