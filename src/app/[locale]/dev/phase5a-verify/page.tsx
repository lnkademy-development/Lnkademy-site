"use client";

import { useState, useEffect } from "react";
import { runAllPhase5aTests, type TestResult } from "@/actions/verify-phase5a";

function StatusBadge({ passed }: { passed: boolean }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded ${
        passed
          ? "bg-success/15 text-success"
          : "bg-error/15 text-error"
      }`}
    >
      {passed ? "PASS" : "FAIL"}
    </span>
  );
}

export default function Phase5aVerifyPage() {
  const [results, setResults] = useState<TestResult[]>([]);
  const [running, setRunning] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    runAllPhase5aTests()
      .then(setResults)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setRunning(false));
  }, []);

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  const total = results.length;

  return (
    <div className="min-h-screen bg-surface-alt p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold text-text mb-2">
          Phase 5a Verification: Wallet Top-Up &amp; Admin Credit
        </h1>
        <p className="text-text-muted mb-8">
          Tests wallet invariant: <code className="bg-surface-muted px-1 rounded">sum(WalletLedgerEntry.amount) === Wallet.balance</code>
        </p>

        {running && (
          <div className="bg-surface rounded-xl border border-border p-8 text-center">
            <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
            <p className="text-text-muted">Running tests against live database...</p>
          </div>
        )}

        {error && (
          <div className="bg-error/10 border border-error/30 rounded-xl p-6 mb-6">
            <p className="text-error font-semibold">Test runner failed</p>
            <p className="text-error/80 text-sm mt-1">{error}</p>
          </div>
        )}

        {!running && results.length > 0 && (
          <>
            {/* Summary */}
            <div className="bg-surface rounded-xl border border-border p-6 mb-6">
              <div className="flex items-center gap-6">
                <div className="text-3xl font-bold text-text">
                  {passed}/{total}
                </div>
                <div>
                  <div className="text-sm text-text-muted">tests passed</div>
                  {failed > 0 && (
                    <div className="text-sm text-error font-medium">
                      {failed} failed
                    </div>
                  )}
                </div>
                <div className="ml-auto">
                  <StatusBadge passed={failed === 0} />
                </div>
              </div>
            </div>

            {/* Results */}
            <div className="space-y-3">
              {results.map((r, i) => (
                <div
                  key={i}
                  className={`bg-surface rounded-xl border p-4 ${
                    r.passed ? "border-border" : "border-error/30"
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <StatusBadge passed={r.passed} />
                        <span className="font-medium text-text text-sm">{r.name}</span>
                      </div>
                      <code className="text-xs text-text-muted block mt-1 break-all">
                        {r.detail}
                      </code>
                    </div>
                    <span className="text-xs text-text-muted shrink-0">{r.duration}ms</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
