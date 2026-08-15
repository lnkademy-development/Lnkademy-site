"use client";

import { useTranslations } from "next-intl";
import { SearchHero } from "./search-hero";
import { HeroSection } from "./hero-section";
import { CourseRail } from "./course-rail";
import { DiplomasRail } from "./diplomas-rail";
import { SponsoredRail } from "./sponsored-rail";
import { CategoryBrowser } from "./category-browser";
import { CategoryPills } from "./category-pills";
import { InstructorsRail } from "./instructors-rail";
import { WhyLnkademySection } from "./why-lnkademy-section";
import type { SectionConfig, HomepageData } from "@/actions/homepage";
import type { SectionStyleKey } from "@/lib/homepage-layout";

interface SectionRendererProps {
  sections: SectionConfig[];
  data: HomepageData;
}

const ACCENT_LEFT_TYPES = new Set(["new_releases", "recommended_courses"]);

interface StylePreset {
  wrapper?: string;
  tone: "light" | "dark";
}

/** Brand-token style presets — never arbitrary CSS. */
const STYLE_PRESETS: Record<SectionStyleKey, StylePreset> = {
  default: { tone: "dark" },
  "surface-muted": { wrapper: "bg-surface-muted", tone: "dark" },
  primary: { wrapper: "bg-primary", tone: "light" },
  accent: { wrapper: "bg-accent", tone: "dark" },
};

export function SectionRenderer({ sections, data }: SectionRendererProps) {
  const th = useTranslations('homepage');
  const visibleSections = sections.filter((s) => s.visible);

    let altIndex = 0;

  return (
    <div>
      {visibleSections.map((section) => {
        const ownBg = section.type === "search_hero" || section.type === "hero" || section.type === "sponsored" || section.type === "why_lnkademy";
        if (!ownBg) altIndex++;
        const needsAlt = !ownBg && altIndex % 2 === 0;

        const styleKey: SectionStyleKey = (section.config?.style ?? "default") as SectionStyleKey;
        const preset = STYLE_PRESETS[styleKey] ?? STYLE_PRESETS.default;
        const tone = preset.tone;

        const curatedCourses = section.config?.courses?.length
          ? (data.curatedCourses?.[section.id] ?? [])
          : undefined;

        const curatedInstructors = section.config?.instructors?.length
          ? (data.curatedInstructors?.[section.id] ?? [])
          : undefined;

        const content = (() => {
          switch (section.type) {
            case "search_hero":
              return <SearchHero key={section.id} categories={data.categories} />;

            case "hero":
              return <HeroSection key={section.id} />;

            case "popular_courses":
              return (
                <CourseRail
                  key={section.id}
                  title={section.title || th('popularCourses')}
                  subtitle={section.subtitle}
                  courses={curatedCourses ?? data.popularCourses}
                  viewAllHref="/courses"
                  limit={section.config?.limit}
                  tone={tone}
                />
              );

            case "trending_courses":
              return (
                <CourseRail
                  key={section.id}
                  title={section.title || th('trendingNow')}
                  subtitle={section.subtitle}
                  courses={curatedCourses ?? data.trendingCourses}
                  viewAllHref="/courses"
                  limit={section.config?.limit}
                  tone={tone}
                />
              );

            case "new_releases":
              return (
                <CourseRail
                  key={section.id}
                  title={section.title || th('newReleases')}
                  subtitle={section.subtitle}
                  courses={curatedCourses ?? data.newReleases}
                  viewAllHref="/courses"
                  accentLeft
                  limit={section.config?.limit}
                  tone={tone}
                />
              );

            case "recommended_courses":
              return (
                <CourseRail
                  key={section.id}
                  title={section.title || th('recommendedTitle')}
                  subtitle={section.subtitle}
                  courses={curatedCourses ?? data.recommendedCourses}
                  viewAllHref="/courses"
                  accentLeft
                  limit={section.config?.limit}
                  tone={tone}
                />
              );

            case "diplomas":
              return (
                <DiplomasRail
                  key={section.id}
                  title={section.title || th('diplomas')}
                  subtitle={section.subtitle}
                  diplomas={data.diplomas}
                  viewAllHref="/diplomas"
                  accentLeft
                  limit={section.config?.limit}
                  tone={tone}
                />
              );

            case "sponsored":
              return (
                <SponsoredRail
                  key={section.id}
                  courses={data.sponsoredCourses}
                  sectionTitle={section.title || th('sponsoredTitle')}
                />
              );

            case "category_browser":
              return (
                <CategoryBrowser
                  key={section.id}
                  categories={data.categories}
                />
              );

            case "category_pills":
              return (
                <CategoryPills
                  key={section.id}
                  categories={data.categories}
                />
              );

            case "best_instructors":
              return (
                <InstructorsRail
                  key={section.id}
                  title={section.title || th('trustedInstructors')}
                  subtitle={section.subtitle}
                  instructors={curatedInstructors ?? data.topInstructors}
                  tone={tone}
                />
              );

            case "why_lnkademy":
              return (
                <WhyLnkademySection
                  key={section.id}
                  title={section.title || th('features.title')}
                />
              );

            default:
              return null;
          }
        })();

        if (!content) return null;

        if (ownBg) return content;

        const wrapperClass =
          styleKey === "default"
            ? needsAlt ? "bg-surface-alt" : "bg-surface"
            : preset.wrapper ?? "bg-surface";

        return (
          <div key={section.id + "-wrap"} className={wrapperClass}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
