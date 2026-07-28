"use client";

import { useState } from "react";

interface SlugTest {
  input: string;
  expected: string;
  actual: string;
  passed: boolean;
}

interface AuthDenialTest {
  action: string;
  userRole: string | null;
  userId: string;
  courseInstructorId: string;
  allowed: boolean;
  passed: boolean;
}

interface DraftVisibilityTest {
  courseSlug: string;
  status: string;
  instructorId: string;
  requestorRole: string;
  visible: boolean;
  passed: boolean;
}

export default function Phase4aVerifyPage() {
  const [slugResults, setSlugResults] = useState<SlugTest[] | null>(null);
  const [authResults, setAuthResults] = useState<AuthDenialTest[] | null>(null);
  const [draftResults, setDraftResults] = useState<DraftVisibilityTest[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runTests() {
    setLoading(true);
    setError(null);
    try {
      const { runSlugTests } = await import("@/actions/verify-phase4a");
      const slugs = await runSlugTests();
      setSlugResults(slugs);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unknown error");
    }
    setLoading(false);
  }

  async function runAuthTests() {
    setLoading(true);
    setError(null);
    try {
      const { runAuthorizationDenialTests } = await import("@/actions/verify-phase4a");
      const auth = await runAuthorizationDenialTests();
      setAuthResults(auth);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unknown error");
    }
    setLoading(false);
  }

  async function runDraftTests() {
    setLoading(true);
    setError(null);
    try {
      const { runDraftVisibilityTests } = await import("@/actions/verify-phase4a");
      const drafts = await runDraftVisibilityTests();
      setDraftResults(drafts);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unknown error");
    }
    setLoading(false);
  }

  const slugPassed = slugResults?.filter((t) => t.passed).length ?? 0;
  const slugTotal = slugResults?.length ?? 0;
  const authPassed = authResults?.filter((t) => t.passed).length ?? 0;
  const authTotal = authResults?.length ?? 0;
  const draftPassed = draftResults?.filter((t) => t.passed).length ?? 0;
  const draftTotal = draftResults?.length ?? 0;

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 p-8 font-mono">
      <h1 className="text-2xl font-bold text-emerald-400 mb-2">Phase 4a — Category &amp; Course CRUD Verification</h1>
      <p className="text-neutral-400 mb-8">Slug generation, authorization denial, draft visibility tests</p>

      {error && <div className="bg-red-900/30 border border-red-700 rounded p-4 mb-6 text-red-300">{error}</div>}

      <div className="flex gap-4 mb-8">
        <button
          onClick={runTests}
          disabled={loading}
          className="bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 px-4 py-2 rounded font-bold"
        >
          {slugResults ? "Re-run Slug Tests" : "Run Slug Tests"}
        </button>
        <button
          onClick={runAuthTests}
          disabled={loading}
          className="bg-amber-700 hover:bg-amber-600 disabled:opacity-50 px-4 py-2 rounded font-bold"
        >
          {authResults ? "Re-run Auth Tests" : "Run Auth Denial Tests"}
        </button>
        <button
          onClick={runDraftTests}
          disabled={loading}
          className="bg-sky-700 hover:bg-sky-600 disabled:opacity-50 px-4 py-2 rounded font-bold"
        >
          {draftResults ? "Re-run Draft Tests" : "Run Draft Visibility Tests"}
        </button>
      </div>

      {/* ── Slug Tests ─────────────────────────── */}
      {slugResults && (
        <section className="mb-8">
          <h2 className="text-lg font-bold text-emerald-400 mb-2">
            Slug Generation — {slugPassed}/{slugTotal} passed
          </h2>
          <div className="border border-neutral-700 rounded overflow-hidden">
            {slugResults.map((t, i) => (
              <div
                key={i}
                className={`flex items-center gap-4 px-4 py-2 border-b border-neutral-800 ${
                  t.passed ? "bg-emerald-950" : "bg-red-950"
                }`}
              >
                <span className={`w-4 h-4 rounded-full ${t.passed ? "bg-emerald-500" : "bg-red-500"}`} />
                <span className="text-neutral-400 w-60 truncate" title={t.input}>
                  {t.input}
                </span>
                <span className="text-neutral-500">→</span>
                <span className={t.passed ? "text-emerald-300" : "text-red-300"}>{t.actual}</span>
                {!t.passed && (
                  <span className="text-red-400 text-sm ml-auto">
                    expected: {t.expected}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Auth Denial Tests ─────────────────── */}
      {authResults && (
        <section className="mb-8">
          <h2 className="text-lg font-bold text-amber-400 mb-2">
            Authorization Denial — {authPassed}/{authTotal} passed
          </h2>
          <div className="border border-neutral-700 rounded overflow-hidden">
            {authResults.map((t, i) => (
              <div
                key={i}
                className={`flex items-center gap-4 px-4 py-2 border-b border-neutral-800 ${
                  t.passed ? "bg-emerald-950" : "bg-red-950"
                }`}
              >
                <span className={`w-4 h-4 rounded-full ${t.passed ? "bg-emerald-500" : "bg-red-500"}`} />
                <span className="text-neutral-300 w-50">{t.action}</span>
                <span className="text-neutral-500">by</span>
                <span className="text-amber-300 w-20">{t.userRole}</span>
                <span className={t.allowed ? "text-red-400 font-bold" : "text-emerald-300"}>
                  {t.allowed ? "ALLOWED (BAD)" : "DENIED ✓"}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Draft Visibility Tests ────────────── */}
      {draftResults && (
        <section className="mb-8">
          <h2 className="text-lg font-bold text-sky-400 mb-2">
            Draft Course Visibility — {draftPassed}/{draftTotal} passed
          </h2>
          <div className="border border-neutral-700 rounded overflow-hidden">
            {draftResults.map((t, i) => (
              <div
                key={i}
                className={`flex items-center gap-4 px-4 py-2 border-b border-neutral-800 ${
                  t.passed ? "bg-emerald-950" : "bg-red-950"
                }`}
              >
                <span className={`w-4 h-4 rounded-full ${t.passed ? "bg-emerald-500" : "bg-red-500"}`} />
                <span className="text-neutral-300 w-30">{t.requestorRole}</span>
                <span className="text-neutral-500">→</span>
                <span className={t.visible ? "text-amber-300" : "text-emerald-300"}>
                  {t.visible ? "VISIBLE" : "HIDDEN"}
                </span>
                <span className="text-neutral-500 text-sm">({t.status})</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Summary ───────────────────────────── */}
      <div className="mt-8 p-4 border border-neutral-700 rounded bg-neutral-900">
        <h3 className="font-bold text-neutral-300 mb-2">Summary</h3>
        <p className="text-sm text-neutral-400">
          Slug: {slugPassed}/{slugTotal} | Auth: {authPassed}/{authTotal} | Draft: {draftPassed}/{draftTotal}
        </p>
        {slugPassed === slugTotal && authPassed === authTotal && draftPassed === draftTotal && (
          <p className="text-emerald-400 font-bold mt-2">ALL TESTS PASSING ✓</p>
        )}
      </div>
    </div>
  );
}
