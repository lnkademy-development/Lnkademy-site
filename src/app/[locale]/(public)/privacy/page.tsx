import { getTranslations } from "next-intl/server";
import { staticPageMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return staticPageMetadata("privacy", locale, "/privacy");
}

export default async function PrivacyPage() {
  const t = await getTranslations("privacy");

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
          {[1, 2, 3, 4, 5, 6, 7].map((i) => (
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
