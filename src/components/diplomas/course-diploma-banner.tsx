import Link from "next/link";
import { Award, Layers } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatPrice } from "@/lib/format";

export interface CourseDiplomaData {
  id: string;
  slug: string;
  title: string;
  description: string;
  price: number | null;
  pricingPolicy: string;
  certificateAvailable: boolean;
  componentCount: number;
  componentSum: number;
  totalEnrolled: number;
  rollupRating: number;
  instructor: { id: string; name: string };
}

export function CourseDiplomaBanner({ diplomas }: { diplomas: CourseDiplomaData[] }) {
  const t = useTranslations();

  if (diplomas.length === 0) return null;

  const bundleOnly = diplomas.filter((d) => d.pricingPolicy === "BUNDLE_ONLY");
  const bundleOrSeparate = diplomas.filter((d) => d.pricingPolicy !== "BUNDLE_ONLY");

  // BUNDLE_ONLY override panel — replaces the individual enroll button.
  if (bundleOnly.length > 0) {
    return (
      <div className="space-y-4">
        {bundleOnly.map((diploma) => (
          <div
            key={diploma.id}
            className="bg-amber-50 border border-amber-300 rounded-xl p-5"
          >
            <div className="flex items-center gap-2 mb-2">
              <Award className="w-5 h-5 text-amber-700" />
              <span className="text-sm font-bold text-amber-800">
                {t("diploma.onlyAvailableInDiploma")}
              </span>
            </div>
            <p className="text-xs text-amber-800/80 mb-4">
              {t("diploma.onlyAvailableHint")}
            </p>
            <Link
              href={`/diplomas/${diploma.slug}`}
              className="block w-full py-3 px-4 bg-amber-700 text-white rounded-lg font-semibold text-center hover:bg-amber-800 transition-colors"
            >
              {t("diploma.viewDiplomaCta", { title: diploma.title })}
            </Link>
            <div className="mt-3 flex items-center justify-between text-xs text-amber-800/70">
              <span className="flex items-center gap-1">
                <Layers className="w-3 h-3" />
                {t("diploma.coursesCount", { count: diploma.componentCount })}
              </span>
              <span className="font-semibold">
                {diploma.price === 0 || diploma.price === null
                  ? t("diploma.free")
                  : formatPrice(diploma.price)}
              </span>
            </div>
          </div>
        ))}

        {bundleOrSeparate.length > 0 && (
          <div className="border border-border rounded-xl p-4 bg-surface">
            <p className="text-xs font-semibold text-text mb-2">
              {t("diploma.alsoPartOf")}
            </p>
            <div className="space-y-1.5">
              {bundleOrSeparate.map((diploma) => (
                <Link
                  key={diploma.id}
                  href={`/diplomas/${diploma.slug}`}
                  className="block text-sm text-primary hover:underline"
                >
                  {diploma.title} —{" "}
                  {diploma.price === 0 || diploma.price === null
                    ? t("diploma.free")
                    : formatPrice(diploma.price)}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // BUNDLE_OR_SEPARATE callout — keeps the individual enroll path.
  return (
    <div className="border border-amber-300 bg-amber-50 rounded-xl p-4">
      <p className="text-xs font-semibold text-amber-800 mb-2">
        {t("diploma.alsoPartOf")}
      </p>
      <div className="space-y-2">
        {bundleOrSeparate.map((diploma) => (
          <Link
            key={diploma.id}
            href={`/diplomas/${diploma.slug}`}
            className="flex items-center justify-between gap-2 rounded-lg p-3 bg-white border border-amber-200 hover:border-amber-400 transition-colors"
          >
            <span className="text-sm font-medium text-amber-900">
              {diploma.title}
            </span>
            <span className="text-sm font-bold text-amber-800 shrink-0">
              {diploma.price === 0 || diploma.price === null
                ? t("diploma.free")
                : formatPrice(diploma.price)}
            </span>
          </Link>
        ))}
      </div>
      {bundleOrSeparate.some((d) => d.certificateAvailable) && (
        <p className="text-[11px] text-amber-700/80 mt-2">
          {t("diploma.bundleSavesHint")}
        </p>
      )}
    </div>
  );
}
