"use client";

import { useState } from "react";
import { CheckCircle, XCircle, Loader2, Megaphone } from "lucide-react";
import { runAdvertisingInstructorSetup, runAdvertisingInstructorVerify, type TestResult } from "@/actions/verify-advertising";

export default function Phase8cVerifyPage() {
  const [results, setResults] = useState<TestResult[]>([]);
  const [running, setRunning] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function run(fn: () => Promise<TestResult[]>, key: string) {
    setRunning(key);
    setResults([]);
    setDone(false);
    try {
      setResults(await fn());
    } catch (e) {
      setResults([{ name: "FATAL", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 }]);
    }
    setRunning(null);
    setDone(true);
  }

  const passed = results.filter((r) => r.passed).length;

  return (
    <div className="min-h-screen bg-surface-alt p-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <Megaphone className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">Advertising — Instructor Phase</h1>
            <p className="text-sm text-text-muted">Sign in as the demo instructor. Run phase 1, then admin review (other tab), then phase 3.</p>
          </div>
        </div>

        <div className="flex gap-3 mb-6">
          <button onClick={() => run(runAdvertisingInstructorSetup, "setup")} disabled={!!running} className="px-4 py-2 bg-primary text-white rounded-lg font-medium disabled:opacity-50 flex items-center gap-2">
            {running === "setup" && <Loader2 className="w-4 h-4 animate-spin" />} 1. Instructor Setup
          </button>
          <button onClick={() => run(runAdvertisingInstructorVerify, "verify")} disabled={!!running} className="px-4 py-2 bg-primary text-white rounded-lg font-medium disabled:opacity-50 flex items-center gap-2">
            {running === "verify" && <Loader2 className="w-4 h-4 animate-spin" />} 3. Instructor Verify
          </button>
        </div>

        {done && (
          <div className={`text-lg font-semibold mb-4 ${passed === results.length ? "text-success" : "text-error"}`}>
            {passed}/{results.length} passed
          </div>
        )}

        <div className="space-y-3">
          {results.map((r, i) => (
            <div key={i} className={`p-4 rounded-lg border ${r.passed ? "bg-success/5 border-success/20" : "bg-error/5 border-error/20"}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {r.passed ? <CheckCircle className="w-5 h-5 text-success flex-shrink-0" /> : <XCircle className="w-5 h-5 text-error flex-shrink-0" />}
                  <span className={`font-medium text-sm ${r.passed ? "text-text" : "text-error"}`}>{r.name}</span>
                </div>
                <span className="text-xs text-text-muted">{r.duration}ms</span>
              </div>
              <div className="text-xs text-text-muted mt-1 ml-7 font-mono">{r.detail}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
