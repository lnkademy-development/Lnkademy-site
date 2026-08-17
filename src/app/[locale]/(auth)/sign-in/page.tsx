"use client";

import { useState } from "react";
import Link from "next/link";
import { authClient, signIn } from "@/lib/auth-client";
import { getUserRoles } from "@/actions/auth";
import { getDashboardRoute } from "@/lib/routes";
import { useTranslations } from "next-intl";

const SESSION_POLL_ATTEMPTS = 10;
const SESSION_POLL_DELAY_MS = 250;

async function waitForSession(): Promise<void> {
  for (let i = 0; i < SESSION_POLL_ATTEMPTS; i++) {
    const { data } = await authClient.getSession();
    if (data) return;
    await new Promise((resolve) => setTimeout(resolve, SESSION_POLL_DELAY_MS));
  }
}

export default function SignInPage() {
  const t = useTranslations('auth');
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await signIn.email({
        email,
        password,
      });

      if (result.error) {
        const msg = result.error.message ?? "";
        if (msg.toLowerCase().includes("email_not_verified") || msg.toLowerCase().includes("email not verified")) {
          window.location.assign(`/check-email?email=${encodeURIComponent(email)}`);
          return;
        }
        setError(msg || t('errorInvalidCredentials'));
      } else {
        // Route to the highest-priority dashboard landing. /dashboard itself
        // is the universal student workspace and no longer redirects, so the
        // role-aware landing is decided here (admin → /dashboard/admin, etc.).
        //
        // Wait until the session cookie set by signIn.email is visible before
        // computing the landing: getUserRoles() relies on it, and if it runs
        // too early it returns [] and the user lands on the student /dashboard
        // instead of their role dashboard.
        await waitForSession();
        const roles = await getUserRoles();
        const landing = getDashboardRoute(roles.map((r) => r.role)) ?? "/dashboard";
        // Hard navigation: the session cookie is already set (HttpOnly) and the
        // server renders the landing directly. A soft router.push() here races
        // with the header/sidebar server actions fired by the session change
        // (getUserRoles etc.), which re-render /sign-in and cancel the in-flight
        // push -- the "dashboard bounce". Full navigation is deterministic.
        window.location.assign(landing);
      }
    } catch {
      setError(t('errorGeneric'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-alt">
      <div className="w-full max-w-md p-8 bg-surface rounded-xl shadow-lg border border-border">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-primary">{t('signInTitle')}</h1>
          <p className="text-text-muted mt-2">{t('signInSubtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-error/10 border border-error/20 text-error text-sm">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-text mb-1">
              {t('email')}
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-text"
              placeholder={t('emailPlaceholder')}
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-text mb-1">
              {t('password')}
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-text"
              placeholder={t('passwordPlaceholder')}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-primary text-white rounded-lg font-medium hover:bg-primary-light transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? t('signingIn') : t('signInButton')}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-sm text-text-muted">
            {t('noAccount')}{" "}
            <Link href="/sign-up" className="text-primary hover:text-primary-light font-medium">
              {t('signUpButton')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
