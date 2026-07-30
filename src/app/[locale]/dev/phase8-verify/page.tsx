"use client";

import { useState } from "react";
import { CheckCircle, XCircle, Loader2, GraduationCap } from "lucide-react";
import { runPhase8Tests } from "@/actions/verify-phase8";

interface TestResult {
  name: string;
  passed: boolean;
  detail: string;
}

export default function Phase8VerifyPage() {
  const [results, setResults] = useState<TestResult[]>([]);
  const [running, setRunning] = useState(false);

  const handleRunTests = async () => {
    setRunning(true);
    setResults([]);
    try {
      const res = await runPhase8Tests();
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
          <GraduationCap className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">Phase 8 Verification</h1>
            <p className="text-sm text-text-muted">Instructor Dashboard & Course Builder</p>
          </div>
        </div>

        <button
          onClick={handleRunTests}
          disabled={running}
          className="w-full px-4 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 mb-6"
        >
          {running ? <Loader2 className="w-5 h-5 animate-spin" /> : <GraduationCap className="w-5 h-5" />}
          {running ? "Running tests..." : "Run Phase 8 Tests"}
        </button>

        {total > 0 && (
          <div className="mb-4 flex items-center gap-2">
            <span className={`text-sm font-medium ${passed === total ? "text-green-600" : "text-yellow-600"}`}>
              {passed}/{total} tests passed
            </span>
            {passed === total && <CheckCircle className="w-4 h-4 text-green-600" />}
          </div>
        )}

        <div className="space-y-3">
          {results.map((r, i) => (
            <div
              key={i}
              className={`p-4 rounded-lg border ${
                r.passed
                  ? "bg-green-50 border-green-200"
                  : "bg-red-50 border-red-200"
              }`}
            >
              <div className="flex items-start gap-2">
                {r.passed ? (
                  <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
                )}
                <div>
                  <p className={`font-medium text-sm ${r.passed ? "text-green-800" : "text-red-800"}`}>
                    {r.name}
                  </p>
                  <p className={`text-xs mt-1 ${r.passed ? "text-green-600" : "text-red-600"}`}>
                    {r.detail}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
