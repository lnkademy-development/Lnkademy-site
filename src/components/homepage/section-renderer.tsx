"use client";

import { HeroSection } from "./hero-section";
import { CourseRail } from "./course-rail";
import { SponsoredRail } from "./sponsored-rail";
import { CategoryBrowser } from "./category-browser";
import { InstructorsRail } from "./instructors-rail";
import { WhyLnkademySection } from "./why-lnkademy-section";
import type { SectionConfig, HomepageData } from "@/actions/homepage";

interface SectionRendererProps {
  sections: SectionConfig[];
  data: HomepageData;
}

export function SectionRenderer({ sections, data }: SectionRendererProps) {
  const visibleSections = sections.filter((s) => s.visible);

  return (
    <div>
      {visibleSections.map((section) => {
        switch (section.type) {
          case "hero":
            return <HeroSection key={section.id} />;

          case "popular_courses":
            return (
              <CourseRail
                key={section.id}
                title={section.title || "Popular Courses"}
                courses={data.popularCourses}
                viewAllHref="/courses"
              />
            );

          case "recommended_courses":
            return (
              <CourseRail
                key={section.id}
                title={section.title || "Recommended For You"}
                courses={data.recommendedCourses}
                viewAllHref="/courses"
              />
            );

          case "sponsored":
            return (
              <SponsoredRail
                key={section.id}
                courses={data.sponsoredCourses}
                sectionTitle={section.title || "Sponsored"}
              />
            );

          case "category_browser":
            return (
              <CategoryBrowser
                key={section.id}
                categories={data.categories}
              />
            );

          case "best_instructors":
            return (
              <InstructorsRail
                key={section.id}
                title={section.title || "Top Instructors"}
                instructors={data.topInstructors}
              />
            );

          case "why_lnkademy":
            return (
              <WhyLnkademySection
                key={section.id}
                title={section.title || "Why LNKADEMY?"}
              />
            );

          default:
            return null;
        }
      })}
    </div>
  );
}
