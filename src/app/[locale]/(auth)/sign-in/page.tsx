"use client";

import { useEffect, useState } from "react";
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
  const [passwordReset, setPasswordReset] = useState(false);

  // The reset page sends people here with ?reset=1 once the password is changed.
  useEffect(() => {
    setPasswordReset(new URLSearchParams(window.location.search).get("reset") === "1");
  }, []);

  const handleGoogleSignIn = () => {
    authClient.signIn.social({ provider: "google" });
  };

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

        <button
          type="button"
          onClick={handleGoogleSignIn}
          className="w-full py-2.5 px-4 border border-border rounded-lg font-medium text-text bg-surface hover:bg-surface-alt transition-colors flex items-center justify-center gap-2"
        >
          <svg className="w-5 h-5" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
          Continue with Google
        </button>

        <div className="flex items-center gap-4 my-6">
          <div className="flex-1 h-px bg-border" />
          <span className="text-sm text-text-muted">or</span>
          <div className="flex-1 h-px bg-border" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {passwordReset && !error && (
            <div className="p-3 rounded-lg bg-success/10 border border-success/20 text-success text-sm">
              {t('passwordUpdated')}
            </div>
          )}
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
            <div className="text-right mt-1">
              <Link href="/forgot-password" className="text-sm text-primary hover:text-primary-light font-medium">
                {t('forgotPassword')}
              </Link>
            </div>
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
