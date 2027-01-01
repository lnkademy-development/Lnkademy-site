"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

export default function ForgotPasswordPage() {
  const t = useTranslations("auth");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/request-password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          redirectTo: `${window.location.origin}/reset-password`,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        setError(body?.message || t("errorGeneric"));
        return;
      }
      setSent(true);
    } catch {
      setError(t("errorGeneric"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-alt px-4 py-8">
      <div className="w-full max-w-md p-6 sm:p-8 bg-surface rounded-xl shadow-lg border border-border">
        <h1 className="text-2xl font-bold text-primary text-center">{t("forgotPasswordTitle")}</h1>
        <p className="text-text-muted mt-2 text-center text-sm">{t("forgotPasswordSubtitle")}</p>

        {sent ? (
          <div className="mt-6 space-y-4">
            <div className="p-3 rounded-lg bg-success/10 border border-success/20 text-success text-sm">
              {t("resetLinkSentBody")}
            </div>
            <Link
              href="/sign-in"
              className="block w-full text-center py-2.5 px-4 border border-border rounded-lg font-medium text-text hover:bg-surface-alt transition-colors"
            >
              {t("backToSignIn")}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-error/10 border border-error/20 text-error text-sm">{error}</div>
            )}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-text mb-1">
                {t("email")}
              </label>
              <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3 py-2.5 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-text"
                placeholder={t("emailPlaceholder")}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-primary text-white rounded-lg font-medium hover:bg-primary-light transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? t("signingIn") : t("sendResetLink")}
            </button>
            <p className="text-center text-sm text-text-muted">
              <Link href="/sign-in" className="text-primary hover:text-primary-light font-medium">
                {t("backToSignIn")}
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
