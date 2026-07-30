"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { Search, ArrowRight, Sparkles } from "lucide-react";

interface CategoryData {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  _count: { courses: number };
}

export function SearchHero({ categories }: { categories?: CategoryData[] }) {
  const t = useTranslations();
  const tn = useTranslations('nav');
  const router = useRouter();
  const [query, setQuery] = useState("");

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (q) {
      router.push(`/courses?search=${encodeURIComponent(q)}`);
    } else {
      router.push("/courses");
    }
  };

  const TRENDING_PILLS = [
    { label: tn('trendingWebDev'), slug: "web-development" },
    { label: tn('trendingAiMl'), slug: "ai-machine-learning" },
    { label: tn('trendingDataScience'), slug: "data-science" },
    { label: tn('trendingDesign'), slug: "design" },
    { label: tn('trendingMobile'), slug: "mobile-development" },
    { label: tn('trendingBusiness'), slug: "business" },
  ];

  const pills = categories && categories.length > 0
    ? categories.slice(0, 8)
    : TRENDING_PILLS.map((p) => ({ id: p.slug, name: p.label, slug: p.slug, icon: null, _count: { courses: 0 } }));

  return (
    <section className="bg-gradient-to-br from-primary to-primary-dark text-white px-6">
      <div className="max-w-4xl mx-auto text-center pt-20 pb-12">
        <h1 className="text-4xl md:text-5xl font-bold mb-4 leading-tight">
          {t('homepage.hero.title')}
        </h1>
        <p className="text-lg text-white/80 mb-8 max-w-2xl mx-auto">
          {t('homepage.hero.subtitle')}
        </p>

        <form onSubmit={handleSearch} className="max-w-xl mx-auto mb-8">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('homepage.hero.searchPlaceholder')}
              className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-white text-gray-900 text-base placeholder-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent shadow-lg"
            />
          </div>
        </form>

        {pills.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 pb-4">
            <span className="flex items-center gap-1 text-xs font-medium text-white/60 mr-1">
              <Sparkles className="w-3 h-3" />
              {t('nav.trendingCategories')}:
            </span>
            {pills.map((cat) => (
              <Link
                key={cat.id}
                href={`/courses?category=${cat.slug}`}
                className="px-3 py-1.5 text-xs font-medium bg-white/10 text-white/90 rounded-full hover:bg-white/20 hover:text-white transition-colors"
              >
                {cat.name}
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-center gap-4 pb-12">
        <Link
          href="/courses"
          className="inline-flex items-center gap-2 px-8 py-3 bg-white text-primary rounded-lg font-semibold hover:bg-white/90 transition-colors"
        >
          {t('homepage.hero.cta')}
          <ArrowRight className="w-4 h-4" />
        </Link>
        <Link
          href="/for-instructors"
          className="px-8 py-3 bg-white/10 text-white border border-white/30 rounded-lg font-semibold hover:bg-white/20 transition-colors"
        >
          {t('homepage.hero.ctaInstructor')}
        </Link>
      </div>
    </section>
  );
}
