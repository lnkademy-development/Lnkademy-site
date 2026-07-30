"use client";

import { useState } from "react";
import { runAllPhase6aTests, type TestResult } from "@/actions/verify-phase6a";

export default function Phase6aVerifyPage() {
  const [results, setResults] = useState<TestResult[]>([]);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);

  async function runTests() {
    setRunning(true);
    setResults([]);
    setDone(false);
    try {
      const r = await runAllPhase6aTests();
      setResults(r);
    } catch (e) {
      setResults([
        {
          name: "FATAL",
          passed: false,
          detail: e instanceof Error ? e.message : String(e),
          duration: 0,
        },
      ]);
    }
    setRunning(false);
    setDone(true);
  }

  const passed = results.filter((r) => r.passed).length;
  const total = results.length;

  return (
    <div className="min-h-screen bg-surface-alt p-8">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold text-text mb-2">Phase 6a — Learning Player & Anti-Cheat</h1>
        <p className="text-text-muted mb-6">Tests: scrub forward rejected, real watch accumulates, auto-complete at threshold, manual mark complete, seek backward ignored</p>

        <button
          onClick={runTests}
          disabled={running}
          className="px-6 py-3 bg-primary text-white rounded-lg font-semibold hover:bg-primary-light transition-colors disabled:opacity-50 mb-8"
        >
          {running ? "Running..." : "Run All Tests"}
        </button>

        {done && (
          <div className={`text-lg font-semibold mb-4 ${passed === total ? "text-success" : "text-error"}`}>
            {passed}/{total} passed
          </div>
        )}

        <div className="space-y-3">
          {results.map((r, i) => (
            <div
              key={i}
              className={`p-4 rounded-lg border ${
                r.passed
                  ? "bg-success/5 border-success/20"
                  : "bg-error/5 border-error/20"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={r.passed ? "text-success" : "text-error"}>
                    {r.passed ? "✓" : "✗"}
                  </span>
                  <span className="font-medium text-text">{r.name}</span>
                </div>
                <span className="text-xs text-text-muted">{r.duration}ms</span>
              </div>
              <div className="text-xs text-text-muted mt-1 ml-6 font-mono">{r.detail}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
