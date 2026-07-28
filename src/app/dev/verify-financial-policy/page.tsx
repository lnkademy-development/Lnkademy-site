"use client";

import { useState } from "react";
import { Loader2, ClipboardList, CheckCircle, XCircle } from "lucide-react";
import { runFinancialPolicyTests } from "@/actions/verify-financial-policy";

interface TestResult {
  name: string;
  status: "PASS" | "FAIL";
  detail: string;
}

export default function FinancialPolicyVerifyPage() {
  const [results, setResults] = useState<TestResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [ran, setRan] = useState(false);

  const runTests = async () => {
    setLoading(true);
    try {
      const data = await runFinancialPolicyTests();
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
          <ClipboardList className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">Financial Policy Engine Verification</h1>
            <p className="text-sm text-text-muted">Promo pricing formula &amp; commission rate resolution — unit tests</p>
          </div>
        </div>

        <button
          onClick={runTests}
          disabled={loading}
          className="w-full px-4 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 mb-6"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Running tests...
            </>
          ) : ran ? (
            "Re-run Tests"
          ) : (
            "Run Financial Policy Tests"
          )}
        </button>

        {ran && (
          <>
            <div className="flex items-center gap-4 mb-4 text-sm font-medium">
              <span className="flex items-center gap-1 text-green-600">
                <CheckCircle className="w-4 h-4" /> {passed} passed
              </span>
              {failed > 0 && (
                <span className="flex items-center gap-1 text-red-600">
                  <XCircle className="w-4 h-4" /> {failed} failed
                </span>
              )}
            </div>

            <div className="space-y-2">
              {results.map((r, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-lg border text-sm ${
                    r.status === "PASS"
                      ? "bg-green-50 border-green-200 text-green-800"
                      : "bg-red-50 border-red-200 text-red-800"
                  }`}
                >
                  <div className="flex items-center gap-2 font-medium">
                    {r.status === "PASS" ? (
                      <CheckCircle className="w-4 h-4 text-green-600" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-600" />
                    )}
                    {r.name}
                  </div>
                  <div className="mt-1 text-xs opacity-80 ml-6 font-mono">{r.detail}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
