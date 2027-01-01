import Link from "next/link";
import { GraduationCap, BookOpen, Users, DollarSign, BarChart3, CheckCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { staticPageMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return staticPageMetadata("forInstructors", locale, "/for-instructors");
}

export default async function ForInstructorsPage() {
  const t = await getTranslations("forInstructors");
  return (
    <div className="min-h-screen">
      <section className="bg-gradient-to-br from-primary to-primary-dark text-white py-20">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <GraduationCap className="w-16 h-16 mx-auto mb-6 opacity-90" />
          <h1 className="text-4xl font-bold mb-4">{t("title")}</h1>
          <p className="text-lg opacity-90 mb-8 max-w-2xl mx-auto">{t("subtitle")}</p>
          <Link
            href="/apply/instructor"
            className="inline-block px-8 py-3 bg-white text-primary rounded-lg font-semibold hover:bg-white/90 transition-colors"
          >
            {t("applyCta")}
          </Link>
        </div>
      </section>

      <section className="py-16 px-6">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl font-bold text-text text-center mb-12">{t("whyTitle")}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <FeatureCard
              icon={<BookOpen className="w-6 h-6" />}
              title={t("courseBuilderTitle")}
              description={t("courseBuilderDesc")}
            />
            <FeatureCard
              icon={<BarChart3 className="w-6 h-6" />}
              title={t("analyticsTitle")}
              description={t("analyticsDesc")}
            />
            <FeatureCard
              icon={<DollarSign className="w-6 h-6" />}
              title={t("earnRevenueTitle")}
              description={t("earnRevenueDesc")}
            />
            <FeatureCard
              icon={<Users className="w-6 h-6" />}
              title={t("assistantsTitle")}
              description={t("assistantsDesc")}
            />
            <FeatureCard
              icon={<CheckCircle className="w-6 h-6" />}
              title={t("peerReviewTitle")}
              description={t("peerReviewDesc")}
            />
            <FeatureCard
              icon={<GraduationCap className="w-6 h-6" />}
              title={t("forumsTitle")}
              description={t("forumsDesc")}
            />
          </div>
        </div>
      </section>

      <section className="bg-surface-alt py-16 px-6">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-2xl font-bold text-text mb-4">{t("ctaTitle")}</h2>
          <p className="text-text-muted mb-8">{t("ctaDesc")}</p>
          <Link
            href="/apply/instructor"
            className="inline-block px-8 py-3 bg-primary text-white rounded-lg font-semibold hover:bg-primary/90 transition-colors"
          >
            {t("ctaButton")}
          </Link>
        </div>
      </section>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="bg-surface border border-border rounded-lg p-6">
      <div className="text-primary mb-3">{icon}</div>
      <h3 className="font-semibold text-text mb-2">{title}</h3>
      <p className="text-sm text-text-muted">{description}</p>
    </div>
  );
}
