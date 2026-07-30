"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { ArrowRight, GraduationCap } from "lucide-react";

export function HeroSection() {
  const t = useTranslations('homepage');
  return (
    <section className="bg-gradient-to-br from-primary to-primary-dark text-white py-20 px-6">
      <div className="max-w-4xl mx-auto text-center">
        <h1 className="text-4xl md:text-5xl font-bold mb-4">
          {t('hero.title')}
        </h1>
        <p className="text-lg opacity-90 mb-8 max-w-2xl mx-auto">
          {t('hero.subtitle')}
        </p>
        <div className="flex items-center justify-center gap-4">
          <Link
            href="/courses"
            className="px-8 py-3 bg-white text-primary rounded-lg font-semibold hover:bg-white/90 transition-colors"
          >
            {t('hero.cta')}
          </Link>
          <Link
            href="/for-instructors"
            className="px-8 py-3 bg-white/10 text-white border border-white/30 rounded-lg font-semibold hover:bg-white/20 transition-colors"
          >
            {t('hero.ctaInstructor')}
          </Link>
        </div>
      </div>
    </section>
  );
}
