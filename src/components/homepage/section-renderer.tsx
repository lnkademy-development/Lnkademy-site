"use client";

import { useTranslations } from "next-intl";
import { SearchHero } from "./search-hero";
import { HeroSection } from "./hero-section";
import { CourseRail } from "./course-rail";
import { SponsoredRail } from "./sponsored-rail";
import { CategoryBrowser } from "./category-browser";
import { CategoryPills } from "./category-pills";
import { InstructorsRail } from "./instructors-rail";
import { WhyLnkademySection } from "./why-lnkademy-section";
import type { SectionConfig, HomepageData } from "@/actions/homepage";

interface SectionRendererProps {
  sections: SectionConfig[];
  data: HomepageData;
}

const ACCENT_LEFT_TYPES = new Set(["new_releases", "recommended_courses"]);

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
                  courses={data.popularCourses}
                  viewAllHref="/courses"
                />
              );

            case "trending_courses":
              return (
                <CourseRail
                  key={section.id}
                  title={section.title || th('trendingNow')}
                  courses={data.trendingCourses}
                  viewAllHref="/courses"
                />
              );

            case "new_releases":
              return (
                <CourseRail
                  key={section.id}
                  title={section.title || th('newReleases')}
                  courses={data.newReleases}
                  viewAllHref="/courses"
                  accentLeft
                />
              );

            case "recommended_courses":
              return (
                <CourseRail
                  key={section.id}
                  title={section.title || th('recommendedTitle')}
                  courses={data.recommendedCourses}
                  viewAllHref="/courses"
                  accentLeft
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
                  instructors={data.topInstructors}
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

        return (
          <div key={section.id + "-wrap"} className={needsAlt ? "bg-surface-alt" : "bg-surface"}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
