"use client";

import { useState, useTransition } from "react";
import { actionFailureMessage } from "@/lib/action-message";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, MailCheck, AlertCircle } from "lucide-react";
import { subscribeNewsletter } from "@/actions/site-pages";

export function NewsletterForm() {
  const t = useTranslations("newsletter");
  const locale = useLocale();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "done" | "error">("idle");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("idle");
    setMessage("");
    startTransition(async () => {
      try {
        const res = await subscribeNewsletter({ email, locale });
        setEmail("");
        setState("done");
        setMessage(
          res.status === "already_subscribed"
            ? t("alreadySubscribed")
            : res.status === "reactivated"
              ? t("reactivated")
              : t("success")
        );
      } catch (err: unknown) {
        // Our own wording, not the thrown message: production redacts it.
        setState("error");
        setMessage(
          actionFailureMessage(err, {
            rateLimited: t("errors.actions.rateLimited"),
            // The only thing this call can fail with is the limit, so that is
            // also the right copy when the message itself is unavailable.
            fallback: t("errors.actions.rateLimited"),
          })
        );
      }
    });
  }

  if (state === "done") {
    return (
      <p className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
        <MailCheck className="w-4 h-4 shrink-0" />
        {message}
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-2">
      <label htmlFor="newsletter-email" className="block text-sm font-medium text-text">
        {t("title")}
      </label>
      <div className="flex items-center gap-2">
        <input
          id="newsletter-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("placeholder")}
          disabled={pending}
          className="flex-1 min-w-0 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={pending}
          className="shrink-0 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors disabled:opacity-50 inline-flex items-center gap-2"
        >
          {pending && <Loader2 className="w-4 h-4 animate-spin" />}
          {t("subscribe")}
        </button>
      </div>
      {state === "error" && (
        <p className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {message}
        </p>
      )}
    </form>
  );
}
