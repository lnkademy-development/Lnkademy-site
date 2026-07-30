"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

interface CategoryData {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  _count: { courses: number };
}

export function CategoryPills({ categories }: { categories: CategoryData[] }) {
  const t = useTranslations();
  if (categories.length === 0) return null;

  return (
    <section className="py-6">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-text-muted mr-1">{t('homepage.browseLabel')}</span>
          <Link
            href="/courses"
            className="px-4 py-2 text-sm font-medium bg-primary text-white rounded-full hover:bg-primary-light transition-colors"
          >
            {t('nav.allCourses')}
          </Link>
          {categories.slice(0, 8).map((cat) => (
            <Link
              key={cat.id}
              href={`/courses?category=${cat.slug}`}
              className="px-4 py-2 text-sm font-medium bg-surface-muted text-text rounded-full hover:bg-border hover:text-primary transition-colors"
            >
              {cat.name}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
