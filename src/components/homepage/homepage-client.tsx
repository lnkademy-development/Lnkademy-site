"use client";

import { SectionRenderer } from "@/components/homepage/section-renderer";
import type { SectionConfig, HomepageData } from "@/actions/homepage";

export function HomepageClient({
  sections,
  data,
}: {
  sections: SectionConfig[];
  data: HomepageData;
}) {
  return <SectionRenderer sections={sections} data={data} />;
}
