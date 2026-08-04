import type { SocialLink, ExploreConfig } from "@/lib/validations/nav-config";

export const SOCIAL_LINKS_SETTING_KEY = "footerSocialLinks";
export const EXPLORE_CONFIG_SETTING_KEY = "exploreMenuConfig";

export const DEFAULT_SOCIAL_LINKS: SocialLink[] = [
  { platform: "x", url: "https://twitter.com" },
  { platform: "linkedin", url: "https://linkedin.com" },
  { platform: "facebook", url: "https://facebook.com" },
];

export const DEFAULT_EXPLORE_CONFIG: ExploreConfig = {
  enabled: true,
  pinned: [],
  hidden: [],
};
