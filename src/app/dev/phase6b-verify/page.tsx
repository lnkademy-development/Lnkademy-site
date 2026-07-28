"use client";

import { useState } from "react";
import { CheckCircle, XCircle, Loader2, Award } from "lucide-react";
import { runPhase6bTests } from "@/actions/verify-phase6b";

interface TestResult {
  name: string;
  passed: boolean;
  detail: string;
}

export default function Phase6bVerifyPage() {
  const [results, setResults] = useState<TestResult[]>([]);
  const [running, setRunning] = useState(false);

  const handleRunTests = async () => {
    setRunning(true);
    setResults([]);
    try {
      const res = await runPhase6bTests();
      setResults(res);
    } catch (e) {
      setResults([{ name: "Test runner", passed: false, detail: String(e) }]);
    } finally {
      setRunning(false);
    }
  };

  const passed = results.filter((r) => r.passed).length;
  const total = results.length;

  return (
    <div className="min-h-screen bg-surface-alt p-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <Award className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">Phase 6b Verification</h1>
            <p className="text-sm text-text-muted">Certificate Auto-Issuance + Public Verification + PDF Export</p>
          </div>
        </div>

        <button
          onClick={handleRunTests}
          disabled={running}
          className="w-full px-4 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 mb-6"
        >
          {running ? <Loader2 className="w-5 h-5 animate-spin" /> : <Award className="w-5 h-5" />}
          {running ? "Running tests..." : "Run Phase 6b Tests"}
        </button>

        {results.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-4 py-2 bg-surface border border-border rounded-lg">
              <span className="text-sm font-medium text-text">
                {passed}/{total} tests passed
              </span>
              {passed === total ? (
                <CheckCircle className="w-5 h-5 text-success" />
              ) : (
                <XCircle className="w-5 h-5 text-error" />
              )}
            </div>

            {results.map((r, i) => (
              <div
                key={i}
                className={`px-4 py-3 border rounded-lg ${
                  r.passed ? "bg-success/5 border-success/20" : "bg-error/5 border-error/20"
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  {r.passed ? (
                    <CheckCircle className="w-4 h-4 text-success flex-shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-error flex-shrink-0" />
                  )}
                  <span className="text-sm font-medium text-text">{r.name}</span>
                </div>
                <p className="text-xs text-text-muted ml-6 font-mono">{r.detail}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
