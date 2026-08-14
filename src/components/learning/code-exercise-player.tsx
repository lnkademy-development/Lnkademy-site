"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Code2, Play, Loader2, RotateCcw, AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { runCodeExercise } from "@/actions/code-exercise";
import { codeExerciseSchema, type CodeExercise } from "@/lib/validations/instructor";
import { sanitize } from "@/lib/sanitize";

interface CodeExercisePlayerProps {
  lessonId: string;
  lessonTitle: string;
  instructionsHtml: string;
  rawDefinition: unknown;
}

interface RunResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
}

function parseDefinition(raw: unknown): CodeExercise {
  const parsed = codeExerciseSchema.safeParse(raw);
  if (!parsed.success) {
    return { language: "javascript", instructions: "", starterCode: "", expectedOutput: undefined };
  }
  return parsed.data;
}

/**
 * Student-facing code exercise runner. Runs against the sandboxed
 * CodeExecutionService (ephemeral container, zero network, hard limits).
 * Output is compared to the instructor-authored expected output for a basic
 * automatic check only — full test-case grading is a future step.
 */
export function CodeExercisePlayer({
  lessonId,
  lessonTitle,
  instructionsHtml,
  rawDefinition,
}: CodeExercisePlayerProps) {
  const t = useTranslations("learning");
  const config = parseDefinition(rawDefinition);

  const [code, setCode] = useState(config.starterCode);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<RunResult | null>(null);

  const expectedOutput = config.expectedOutput?.trim();
  const outputMatches =
    result && !result.timedOut && expectedOutput !== undefined && result.stdout.trim() === expectedOutput;

  const handleRun = async () => {
    setRunning(true);
    setError("");
    try {
      const res = await runCodeExercise({ lessonId, code });
      setResult(res);
    } catch (e) {
      setError(String(e));
      setResult(null);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-8 space-y-6">
      <div className="flex items-center gap-3">
        <Code2 className="w-5 h-5 text-primary" />
        <h2 className="text-xl font-bold text-text">{lessonTitle}</h2>
      </div>

      {instructionsHtml && (
        <div
          className="prose prose-slate max-w-none text-text text-sm"
          dangerouslySetInnerHTML={{ __html: sanitize(instructionsHtml) }}
        />
      )}

      <div>
        <label className="block text-sm font-medium text-text mb-2">{t("codeEditorLabel")}</label>
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          spellCheck={false}
          className="w-full h-72 p-4 text-sm font-mono text-text bg-surface-alt border border-border rounded-lg resize-y outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-colors"
        />
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={handleRun}
          disabled={running || !code.trim()}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          {running ? t("codeRunning") : t("codeRun")}
        </button>
        <button
          onClick={() => setCode(config.starterCode)}
          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border text-sm text-text hover:bg-surface-muted transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
          {t("codeReset")}
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          <AlertTriangle className="w-4 h-4" /> {error}
        </div>
      )}

      {result && (
        <div className="border border-border rounded-lg overflow-hidden bg-surface">
          <div className="flex items-center gap-3 px-4 py-2.5 bg-surface-muted border-b border-border">
            <span className="text-sm font-medium text-text">{t("codeOutput")}</span>
            {expectedOutput !== undefined &&
              (outputMatches ? (
                <span className="flex items-center gap-1 text-xs text-green-700 bg-green-50 px-2 py-0.5 rounded">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {t("codeCheckPass")}
                </span>
              ) : (
                <span className="flex items-center gap-1 text-xs text-red-700 bg-red-50 px-2 py-0.5 rounded">
                  <XCircle className="w-3.5 h-3.5" /> {t("codeCheckFail")}
                </span>
              ))}
            {result.timedOut && (
              <span className="flex items-center gap-1 text-xs text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                <AlertTriangle className="w-3.5 h-3.5" /> {t("codeTimedOut")}
              </span>
            )}
          </div>
          <div className="p-4 space-y-3">
            {(result.stdout || result.stderr || !result.timedOut) && (
              <div className="space-y-1">
                {result.stdout ? (
                  <pre className="p-3 rounded-lg bg-neutral-900 text-neutral-100 text-xs font-mono overflow-x-auto whitespace-pre-wrap break-words">
                    {result.stdout}
                  </pre>
                ) : !result.stderr ? (
                  <p className="text-xs text-text-muted">{t("codeEmptyOutput")}</p>
                ) : null}
                {result.stderr && (
                  <div>
                    <div className="text-xs text-text-muted mb-1">{t("codeErrorOutput")}</div>
                    <pre className="p-3 rounded-lg bg-red-950 text-red-100 text-xs font-mono overflow-x-auto whitespace-pre-wrap break-words">
                      {result.stderr}
                    </pre>
                  </div>
                )}
              </div>
            )}
            {result.exitCode !== null && (
              <div className="text-xs text-text-muted">
                {t("codeExitCode", { code: result.exitCode })}
              </div>
            )}
            {expectedOutput !== undefined && (
              <div className="border-t border-border pt-3">
                <div className="text-xs text-text-muted mb-1">{t("codeExpectedOutput")}</div>
                <pre className="p-3 rounded-lg bg-surface-alt text-text text-xs font-mono overflow-x-auto whitespace-pre-wrap break-words">
                  {expectedOutput}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
