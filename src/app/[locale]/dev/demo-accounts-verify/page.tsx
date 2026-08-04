"use client";

import { useState } from "react";
import { CheckCircle, XCircle, Loader2, KeyRound, ShieldCheck } from "lucide-react";
import { verifyDemoAccounts, repairDemoAccount, type DemoAccountStatus } from "@/actions/demo-accounts";

export default function DemoAccountsVerifyPage() {
  const [statuses, setStatuses] = useState<DemoAccountStatus[]>([]);
  const [running, setRunning] = useState(false);
  const [repairing, setRepairing] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleRun = async () => {
    setRunning(true);
    setStatuses([]);
    setMessage(null);
    try {
      setStatuses(await verifyDemoAccounts());
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false);
    }
  };

  const handleRepair = async (email: string) => {
    setRepairing(email);
    setMessage(null);
    try {
      const updated = await repairDemoAccount(email);
      setStatuses((prev) => prev.map((s) => (s.email === email ? updated : s)));
      setMessage(`${email} reset to documented password (${updated.passwordMatches ? "verified" : "verify failed"})`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setRepairing(null);
    }
  };

  const total = statuses.length;
  const passed = statuses.filter((s) => s.exists && s.passwordMatches).length;

  return (
    <div className="min-h-screen bg-surface-alt p-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <ShieldCheck className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">Demo Accounts Verification</h1>
            <p className="text-sm text-text-muted">
              Confirms every documented demo account authenticates with its documented password
            </p>
          </div>
        </div>

        <button
          onClick={handleRun}
          disabled={running}
          className="w-full px-4 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 mb-4"
        >
          {running ? <Loader2 className="w-5 h-5 animate-spin" /> : <KeyRound className="w-5 h-5" />}
          {running ? "Verifying..." : "Run Demo Account Verification"}
        </button>

        {message && (
          <div className="mb-4 p-3 rounded-lg bg-yellow-50 border border-yellow-200 text-sm text-yellow-800">
            {message}
          </div>
        )}

        {total > 0 && (
          <div className="mb-4 flex items-center gap-2">
            <span className={`text-sm font-medium ${passed === total ? "text-green-600" : "text-yellow-600"}`}>
              {passed}/{total} demo accounts authenticate with documented passwords
            </span>
            {passed === total && <CheckCircle className="w-4 h-4 text-green-600" />}
          </div>
        )}

        <div className="space-y-3">
          {statuses.map((s) => {
            const ok = s.exists && s.passwordMatches;
            return (
              <div
                key={s.email}
                className={`p-4 rounded-lg border ${
                  ok ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2">
                    {ok ? (
                      <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
                    )}
                    <div>
                      <p className={`font-medium text-sm ${ok ? "text-green-800" : "text-red-800"}`}>
                        {s.email}
                      </p>
                      <p className={`text-xs mt-1 ${ok ? "text-green-600" : "text-red-600"}`}>
                        {s.exists ? s.name : "USER MISSING"} · {s.exists ? (s.username ?? "no username") : "—"}
                        {s.roles.length > 0 ? ` · ${s.roles.join(", ")}` : ""}
                      </p>
                      <p className="text-xs mt-1 text-text-muted">
                        Documented password: <code className="font-mono">{s.documentedPassword}</code> ·{" "}
                        {s.exists ? (s.passwordMatches ? "hash MATCH" : "hash MISMATCH") : "account missing"}
                        {s.error ? ` · ${s.error}` : ""}
                      </p>
                    </div>
                  </div>
                  {!ok && s.exists && (
                    <button
                      onClick={() => handleRepair(s.email)}
                      disabled={repairing !== null}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-red-600 text-white text-xs font-medium hover:bg-red-700 transition-colors disabled:opacity-50"
                    >
                      {repairing === s.email ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
                      Reset to documented
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
