import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { getTranslations } from "next-intl/server";

export const metadata = {
  title: "Frequently Asked Questions | LNKADEMY",
  description: "Find answers to common questions about LNKADEMY courses, enrollment, certificates, and more.",
};

export default async function FAQPage() {
  const t = await getTranslations("faq");

  const faqs = Array.from({ length: 8 }, (_, i) => ({
    q: t(`q${i + 1}`),
    a: t(`a${i + 1}`),
  }));
  return (
    <div className="min-h-screen bg-surface-alt">
      <section className="bg-gradient-to-br from-primary-dark to-primary text-white py-16">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h1 className="text-4xl font-bold mb-4">{t("title")}</h1>
          <p className="text-white/80 text-lg">{t("subtitle")}</p>
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-6 py-12">
        <div className="space-y-3">
          {faqs.map((faq, i) => (
            <details key={i} className="group bg-surface border border-border rounded-xl overflow-hidden">
              <summary className="flex items-center justify-between px-6 py-4 cursor-pointer hover:bg-surface-muted transition-colors">
                <span className="font-medium text-text">{faq.q}</span>
                <ChevronDown className="w-5 h-5 text-text-muted group-open:rotate-180 transition-transform shrink-0" />
              </summary>
              <div className="px-6 pb-4 border-t border-border pt-3">
                <p className="text-text-muted leading-relaxed">{faq.a}</p>
              </div>
            </details>
          ))}
        </div>

        <div className="mt-12 text-center">
          <p className="text-text-muted">
            {t.rich("stillHaveQuestions", {
              link: () => (
                <Link href="/contact" className="text-primary hover:text-primary/80 font-medium">
                  {t("contactLinkText")}
                </Link>
              ),
            })}
          </p>
        </div>
      </section>
    </div>
  );
}
