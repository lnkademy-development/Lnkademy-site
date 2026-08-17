"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import Link from "next/link";

export default function VerifyEmailPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const token = searchParams.get("token");
    const callbackURL = searchParams.get("callbackURL") || "/dashboard";

    if (!token) {
      setStatus("error");
      setErrorMsg("Missing verification token.");
      return;
    }

    fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}&callbackURL=${encodeURIComponent(callbackURL)}`)
      .then(async (res) => {
        if (res.ok || res.redirected) {
          setStatus("success");
          setTimeout(() => {
            window.location.href = callbackURL;
          }, 1500);
        } else {
          const body = await res.json().catch(() => null);
          setStatus("error");
          setErrorMsg(body?.message || "Verification failed. The link may have expired.");
        }
      })
      .catch(() => {
        setStatus("error");
        setErrorMsg("Network error. Please try again.");
      });
  }, [searchParams]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-alt">
      <div className="w-full max-w-md p-8 bg-surface rounded-xl shadow-lg border border-border text-center">
        {status === "loading" && (
          <>
            <Loader2 className="h-10 w-10 text-primary animate-spin mx-auto mb-4" />
            <h1 className="text-xl font-bold text-text">Verifying your email...</h1>
            <p className="mt-2 text-sm text-text-muted">Please wait a moment.</p>
          </>
        )}

        {status === "success" && (
          <>
            <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto mb-4" />
            <h1 className="text-xl font-bold text-text">Email verified!</h1>
            <p className="mt-2 text-sm text-text-muted">
              Your email has been verified. Redirecting to your dashboard...
            </p>
          </>
        )}

        {status === "error" && (
          <>
            <XCircle className="h-10 w-10 text-red-500 mx-auto mb-4" />
            <h1 className="text-xl font-bold text-text">Verification failed</h1>
            <p className="mt-2 text-sm text-text-muted">{errorMsg}</p>
            <Link
              href="/check-email"
              className="mt-6 inline-block py-2.5 px-6 bg-primary text-white rounded-lg font-medium hover:bg-primary-light transition-colors"
            >
              Resend verification email
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
