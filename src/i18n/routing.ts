import { defineRouting } from "next-intl/routing";
import { NEXT_LOCALE_MAX_AGE } from "@/lib/locale";

export const routing = defineRouting({
  locales: ["en", "ar"],
  defaultLocale: "en",
  localePrefix: "as-needed",
  localeCookie: {
    maxAge: NEXT_LOCALE_MAX_AGE,
  },
});
