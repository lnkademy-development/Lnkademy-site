"use client";

import { useState } from "react";
import { Loader2, ClipboardList, CheckCircle, XCircle, Compass } from "lucide-react";
import { runPhase12Tests } from "@/actions/verify-phase12";

interface TestResult {
  name: string;
  status: "PASS" | "FAIL";
  detail: string;
}

export default function Phase12VerifyPage() {
  const [results, setResults] = useState<TestResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [ran, setRan] = useState(false);

  const runTests = async () => {
    setLoading(true);
    try {
      const data = await runPhase12Tests();
      setResults(data);
      setRan(true);
    } catch (e) {
      setResults([{ name: "Test runner", status: "FAIL", detail: String(e) }]);
      setRan(true);
    } finally {
      setLoading(false);
    }
  };

  const passed = results.filter((r) => r.status === "PASS").length;
  const failed = results.filter((r) => r.status === "FAIL").length;

  return (
    <div className="min-h-screen bg-surface-alt p-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <Compass className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">Phase 12 Verification</h1>
            <p className="text-sm text-text-muted">Hub Administration (H8): journey, stats, intent rules, segments, CMS</p>
          </div>
        </div>

        <button
          onClick={runTests}
          disabled={loading}
          className="w-full px-4 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 mb-6"
        >
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <ClipboardList className="w-5 h-5" />
          )}
          {loading ? "Running Tests..." : "Run Phase 12 Tests"}
        </button>

        {ran && (
          <div className="mb-4 text-sm text-text-muted">
            {passed} passed, {failed} failed out of {results.length} tests
          </div>
        )}

        <div className="space-y-3">
          {results.map((r, i) => (
            <div
              key={i}
              className={`p-4 rounded-lg border ${
                r.status === "PASS"
                  ? "bg-green-50 border-green-200"
                  : "bg-red-50 border-red-200"
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                {r.status === "PASS" ? (
                  <CheckCircle className="w-4 h-4 text-green-600" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-600" />
                )}
                <span className={`text-sm font-medium ${
                  r.status === "PASS" ? "text-green-800" : "text-red-800"
                }`}>
                  {r.name}
                </span>
              </div>
              <p className={`text-xs ml-6 ${
                r.status === "PASS" ? "text-green-700" : "text-red-700"
              }`}>
                {r.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
