"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, Loader2, CheckCircle2, ArrowLeft } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { useTranslations, useLocale } from "next-intl";
import { useSearchParams } from "next/navigation";

export default function CheckEmailPage() {
  const t = useTranslations("auth.checkEmail");
  const searchParams = useSearchParams();
  const email = searchParams.get("email") ?? "";
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleResend = async () => {
    setLoading(true);
    setError("");
    try {
      if (!email) throw new Error("Missing email");
      // A fresh signup has no Better Auth session, so use the public,
      // anti-enumeration/rate-limited endpoint instead of the session-gated
      // Server Action. This preserves the verification resend flow.
      const result = await authClient.sendVerificationEmail({
        email,
        callbackURL: "/dashboard",
      });
      if (result.error) throw new Error(result.error.message ?? "Resend failed");
      setSent(true);
    } catch {
      setError(t("resendError"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-alt">
      <div className="w-full max-w-md p-8 bg-surface rounded-xl shadow-lg border border-border text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
          <Mail className="h-7 w-7 text-primary" />
        </div>

        <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
        <p className="mt-2 text-sm text-text-muted">{t("subtitle", { email: email || "your email address" })}</p>

        {sent && (
          <div className="mt-4 flex items-center justify-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            {t("resendSuccess")}
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-error/10 border border-error/20 text-error text-sm">
            {error}
          </div>
        )}

        <button
          onClick={handleResend}
          disabled={loading || sent}
          className="mt-6 w-full py-2.5 px-4 bg-primary text-white rounded-lg font-medium hover:bg-primary-light transition-colors disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Mail className="h-4 w-4" />
          )}
          {t("resendButton")}
        </button>

        <div className="mt-6">
          <Link
            href="/sign-in"
            className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-text transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t("backToSignIn")}
          </Link>
        </div>
      </div>
    </div>
  );
}
