import { getTranslations } from "next-intl/server";

export const metadata = {
  title: "Terms of Service | LNKADEMY",
  description: "LNKADEMY Terms of Service — please read these terms carefully before using our platform.",
};

export default async function TermsPage() {
  const t = await getTranslations("terms");

  return (
    <div className="min-h-screen bg-surface-alt">
      <section className="bg-gradient-to-br from-primary-dark to-primary text-white py-16">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h1 className="text-4xl font-bold mb-4">{t("title")}</h1>
          <p className="text-white/80 text-lg">{t("lastUpdated")}</p>
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-6 py-12">
        <div className="prose prose-gray max-w-none space-y-6 text-text">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
            <div key={i}>
              <h2 className="text-xl font-bold">{t(`h${i}`)}</h2>
              <p className="text-text-muted leading-relaxed">{t(`p${i}`)}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
