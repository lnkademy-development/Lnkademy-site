export const SECTION_STYLES = ["default", "surface-muted", "primary", "accent"] as const;
export type SectionStyleKey = (typeof SECTION_STYLES)[number];
