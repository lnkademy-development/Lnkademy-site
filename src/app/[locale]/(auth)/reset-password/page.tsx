"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

type State = "checking" | "ready" | "invalid" | "done";

export default function ResetPasswordPage() {
  const t = useTranslations("auth");
  const [state, setState] = useState<State>("checking");
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Read the token in the browser rather than through useSearchParams, so the
  // page needs no Suspense boundary and behaves the same in a phone's in-app
  // browser as anywhere else.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get("token");
    const failed = params.get("error");
    if (fromQuery && !failed) {
      setToken(fromQuery);
      setState("ready");
    } else {
      setState("invalid");
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError(t("errorPasswordMinLength"));
      return;
    }
    if (password !== confirm) {
      setError(t("errorPasswordsDontMatch"));
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: password, token }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        setError(body?.message || t("errorGeneric"));
        return;
      }
      setState("done");
      window.location.assign("/sign-in?reset=1");
    } catch {
      setError(t("errorGeneric"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-alt px-4 py-8">
      <div className="w-full max-w-md p-6 sm:p-8 bg-surface rounded-xl shadow-lg border border-border">
        <h1 className="text-2xl font-bold text-primary text-center">{t("resetPasswordTitle")}</h1>

        {state === "invalid" && (
          <div className="mt-6 space-y-4">
            <div className="p-3 rounded-lg bg-error/10 border border-error/20 text-error text-sm">
              {t("invalidResetLinkBody")}
            </div>
            <Link
              href="/forgot-password"
              className="block w-full text-center py-2.5 px-4 bg-primary text-white rounded-lg font-medium hover:bg-primary-light transition-colors"
            >
              {t("sendResetLink")}
            </Link>
          </div>
        )}

        {state === "done" && (
          <p className="mt-6 p-3 rounded-lg bg-success/10 border border-success/20 text-success text-sm">
            {t("passwordUpdated")}
          </p>
        )}

        {(state === "checking" || state === "ready") && (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <p className="text-text-muted text-sm text-center">{t("resetPasswordSubtitle")}</p>
            {error && (
              <div className="p-3 rounded-lg bg-error/10 border border-error/20 text-error text-sm">{error}</div>
            )}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-text mb-1">
                {t("newPassword")}
              </label>
              <input
                id="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-3 py-2.5 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-text"
                placeholder={t("passwordMinPlaceholder")}
              />
            </div>
            <div>
              <label htmlFor="confirm" className="block text-sm font-medium text-text mb-1">
                {t("confirmPassword")}
              </label>
              <input
                id="confirm"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                className="w-full px-3 py-2.5 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-text"
                placeholder={t("passwordPlaceholder")}
              />
            </div>
            <button
              type="submit"
              disabled={loading || state !== "ready"}
              className="w-full py-2.5 px-4 bg-primary text-white rounded-lg font-medium hover:bg-primary-light transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? t("signingIn") : t("setPassword")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
