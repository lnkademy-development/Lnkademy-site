"use client";

import { useState, useTransition } from "react";
import { actionFailureMessage } from "@/lib/action-message";
import { useTranslations } from "next-intl";
import {
  Mail,
  Send,
  Loader2,
  CheckCircle,
  AlertCircle,
  MapPin,
  Clock,
} from "lucide-react";
import { sendContactEmail } from "@/actions/contact";

export default function ContactPage() {
  const t = useTranslations("contact");
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setResult(null);

    if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) {
      setResult({ ok: false, message: t("errorRequired") });
      return;
    }

    startTransition(async () => {
      try {
        await sendContactEmail({
          name: name.trim(),
          email: email.trim(),
          subject: subject.trim(),
          message: message.trim(),
        });
        setResult({ ok: true, message: t("successMessage") });
        setName("");
        setEmail("");
        setSubject("");
        setMessage("");
      } catch (err: any) {
        // Validation copy is ours and safe to show; anything else gets our
        // wording rather than the thrown message, which production redacts.
        const msg = err?.message?.startsWith("VALIDATION_FAILED:")
          ? err.message.split(": ").slice(1).join(": ")
          : actionFailureMessage(err, {
              rateLimited: t("errors.actions.rateLimited"),
              fallback: t("errorGeneric"),
            });
        setResult({ ok: false, message: msg });
      }
    });
  };

  return (
    <div className="min-h-screen bg-surface-alt">
      {/* Hero */}
      <section className="bg-gradient-to-br from-primary-dark to-primary text-white py-16">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h1 className="text-4xl font-bold mb-4">{t("title")}</h1>
          <p className="text-white/80 text-lg">{t("subtitle")}</p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Info cards */}
          <div className="space-y-4">
            <div className="bg-surface border border-border rounded-xl p-5">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <Mail className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-text text-sm">{t("email")}</h3>
                  <p className="text-xs text-text-muted">lnkademy.edu@gmail.com</p>
                </div>
              </div>
            </div>

            <div className="bg-surface border border-border rounded-xl p-5">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-text text-sm">{t("location")}</h3>
                  <p className="text-xs text-text-muted">{t("locationValue")}</p>
                </div>
              </div>
            </div>

            <div className="bg-surface border border-border rounded-xl p-5">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-text text-sm">{t("responseTime")}</h3>
                  <p className="text-xs text-text-muted">{t("responseTimeValue")}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Contact form */}
          <div className="lg:col-span-2">
            <div className="bg-surface border border-border rounded-xl p-8">
              <h2 className="text-xl font-bold text-text mb-6">{t("formTitle")}</h2>

              {result && (
                <div
                  className={`mb-6 p-4 rounded-lg flex items-start gap-3 ${
                    result.ok
                      ? "bg-green-50 border border-green-200 text-green-800"
                      : "bg-red-50 border border-red-200 text-red-800"
                  }`}
                >
                  {result.ok ? (
                    <CheckCircle className="w-5 h-5 mt-0.5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" />
                  )}
                  <p className="text-sm">{result.message}</p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-medium text-text mb-1.5">
                      {t("nameLabel")}
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t("namePlaceholder")}
                      className="w-full border border-border rounded-lg px-4 py-2.5 bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-text mb-1.5">
                      {t("emailLabel")}
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t("emailPlaceholder")}
                      className="w-full border border-border rounded-lg px-4 py-2.5 bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-text mb-1.5">
                    {t("subjectLabel")}
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={t("subjectPlaceholder")}
                    className="w-full border border-border rounded-lg px-4 py-2.5 bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-text mb-1.5">
                    {t("messageLabel")}
                  </label>
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={5}
                    maxLength={5000}
                    placeholder={t("messagePlaceholder")}
                    className="w-full border border-border rounded-lg px-4 py-2.5 bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary/40 resize-y"
                  />
                  <p className="text-xs text-text-muted mt-1">{message.length}/5000</p>
                </div>

                <button
                  type="submit"
                  disabled={isPending || !name.trim() || !email.trim() || !subject.trim() || !message.trim()}
                  className="w-full flex items-center justify-center gap-2 bg-primary text-white font-semibold py-3 rounded-lg hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {t("sending")}
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      {t("send")}
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
