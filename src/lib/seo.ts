import type { Metadata } from "next";

export const SITE_NAME = "LNKADEMY";

export const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");

export const DEFAULT_DESCRIPTION =
  "LNKADEMY is a bilingual EdTech marketplace connecting students in Egypt and beyond with expert instructors. Browse courses and diplomas in Arabic and English.";

export const DEFAULT_OG_IMAGE = "/lnkademy-og.png";

/**
 * The site serves English unprefixed and Arabic under /ar (localePrefix
 * "as-needed"), so a canonical URL has to be built per locale rather than
 * prefixed blindly.
 */
export function localePath(locale: string, path = "/"): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  const suffix = clean === "/" ? "" : clean;
  return locale === "en" ? suffix || "/" : `/${locale}${suffix}`;
}

export function absoluteUrl(locale: string, path = "/"): string {
  return `${BASE_URL}${localePath(locale, path)}`;
}

interface PageMetadataOptions {
  locale: string;
  /** Path without the locale prefix, e.g. "/courses/learn-react". */
  path: string;
  title: string;
  description?: string;
  image?: string | null;
  type?: "website" | "article" | "profile";
  publishedTime?: string;
  authors?: string[];
  /** Keep a page out of the index without hiding it from users. */
  noindex?: boolean;
  keywords?: string[];
}

/**
 * One place that produces the whole head for a public page: title, description,
 * canonical, hreflang for both locales, Open Graph and a Twitter card.
 */
export function buildPageMetadata({
  locale,
  path,
  title,
  description,
  image,
  type = "website",
  publishedTime,
  authors,
  noindex = false,
  keywords,
}: PageMetadataOptions): Metadata {
  const canonical = absoluteUrl(locale, path);
  const desc = description?.trim() || DEFAULT_DESCRIPTION;
  const ogImage = image || DEFAULT_OG_IMAGE;

  return {
    title,
    description: desc,
    keywords,
    alternates: {
      canonical,
      languages: {
        en: absoluteUrl("en", path),
        ar: absoluteUrl("ar", path),
        "x-default": absoluteUrl("en", path),
      },
    },
    openGraph: {
      title,
      description: desc,
      url: canonical,
      siteName: SITE_NAME,
      locale: locale === "ar" ? "ar_AR" : "en_US",
      alternateLocale: locale === "ar" ? "en_US" : "ar_AR",
      type,
      ...(ogImage ? { images: [{ url: ogImage, width: 1200, height: 630, alt: title }] } : {}),
      ...(publishedTime ? { publishedTime } : {}),
      ...(authors?.length ? { authors } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
    ...(noindex ? { robots: { index: false, follow: false } } : {}),
  };
}

/**
 * Copy for the pages whose content is not data-driven. Both locales live here so
 * the Arabic page never inherits an English title.
 */
export const STATIC_PAGE_COPY: Record<
  string,
  { en: { title: string; description: string }; ar: { title: string; description: string } }
> = {
  home: {
    en: {
      title: "Learn from the best instructors in Egypt",
      description:
        "LNKADEMY is a bilingual EdTech marketplace: expert-led courses and diploma programs in web development, data, AI and design, taught in Arabic and English.",
    },
    ar: {
      title: "تعلّم من أفضل المدربين في مصر",
      description:
        "لينكاديمي منصة تعليمية ثنائية اللغة: دورات وبرامج دبلوم بقيادة خبراء في تطوير الويب والبيانات والذكاء الاصطناعي والتصميم، بالعربية والإنجليزية.",
    },
  },
  catalog: {
    en: {
      title: "Courses & Diplomas",
      description:
        "Browse courses and diploma programs in web development, mobile, data science, AI and design. Filter by category, level, language and price.",
    },
    ar: {
      title: "الدورات والدبلومات",
      description:
        "تصفّح الدورات وبرامج الدبلوم في تطوير الويب والموبايل وعلوم البيانات والذكاء الاصطناعي والتصميم. صفِّ النتائج حسب الفئة والمستوى واللغة والسعر.",
    },
  },
  instructors: {
    en: {
      title: "Top Instructors",
      description:
        "Learn from Egypt's verified instructors across web development, data science, AI and design, each with published courses and student reviews.",
    },
    ar: {
      title: "أفضل المدربين",
      description:
        "تعلّم من مدربين موثّقين في مصر في تطوير الويب وعلوم البيانات والذكاء الاصطناعي والتصميم، ولكل منهم دورات منشورة وتقييمات طلاب.",
    },
  },
  diplomas: {
    en: {
      title: "Diplomas",
      description:
        "Diploma programs bundle several courses into one complete learning path, ending in a verifiable diploma certificate.",
    },
    ar: {
      title: "الدبلومات",
      description:
        "برامج الدبلوم تجمع عدة دورات في مسار تعليمي واحد متكامل، وينتهي بشهادة دبلوم قابلة للتحقق.",
    },
  },
  blog: {
    en: {
      title: "Blog",
      description: "Articles and updates from the LNKADEMY team on learning, teaching and building in Egypt's tech scene.",
    },
    ar: {
      title: "المدونة",
      description: "مقالات وأخبار من فريق لينكاديمي عن التعلّم والتدريس وبناء المنتجات في السوق التقني المصري.",
    },
  },
  faq: {
    en: {
      title: "Frequently Asked Questions",
      description: "Answers about enrolling, paying, certificates, diplomas and teaching on LNKADEMY.",
    },
    ar: {
      title: "الأسئلة الشائعة",
      description: "إجابات عن التسجيل والدفع والشهادات والدبلومات والتدريس على لينكاديمي.",
    },
  },
  organizations: {
    en: {
      title: "Organizations",
      description: "Training partners and organizations publishing their courses and diplomas on LNKADEMY.",
    },
    ar: {
      title: "المؤسسات",
      description: "شركاء التدريب والمؤسسات التي تنشر دوراتها ودبلوماتها على لينكاديمي.",
    },
  },
  contact: {
    en: { title: "Contact us", description: "How to reach the LNKADEMY team about courses, payments, partnerships or a problem with your account." },
    ar: { title: "اتصل بنا", description: "كيفية الوصول إلى فريق لينكاديمي بخصوص الدورات أو المدفوعات أو الشراكات أو أي مشكلة في حسابك." },
  },
  forInstructors: {
    en: { title: "Teach on LNKADEMY", description: "Publish your course or diploma, keep control of your pricing, and get paid for every enrollment." },
    ar: { title: "درّس على لينكاديمي", description: "انشر دورتك أو دبلومك، واحتفظ بالتحكم في سعرك، واحصل على أرباحك عن كل تسجيل." },
  },
  reportProblem: {
    en: { title: "Report a problem", description: "Tell the LNKADEMY team about a bug, a payment issue or content that should not be on the platform." },
    ar: { title: "الإبلاغ عن مشكلة", description: "أبلغ فريق لينكاديمي عن خطأ تقني أو مشكلة دفع أو محتوى لا يجب أن يكون على المنصة." },
  },
  privacy: {
    en: { title: "Privacy Policy", description: "What LNKADEMY collects, why, how long it keeps it, and the choices you have." },
    ar: { title: "سياسة الخصوصية", description: "ما تجمعه لينكاديمي، ولماذا، ومدة الاحتفاظ به، والخيارات المتاحة لك." },
  },
  terms: {
    en: { title: "Terms of Service", description: "The rules for using LNKADEMY as a student, an instructor or an organization." },
    ar: { title: "شروط الخدمة", description: "قواعد استخدام لينكاديمي كطالب أو مدرب أو مؤسسة." },
  },
  verify: {
    en: { title: "Verify a certificate", description: "Check that a LNKADEMY certificate is genuine and see who it was issued to." },
    ar: { title: "التحقق من شهادة", description: "تأكد من صحة شهادة لينكاديمي واعرف لمن صدرت." },
  },
};

export function staticPageMetadata(
  key: keyof typeof STATIC_PAGE_COPY,
  locale: string,
  path: string,
  options: { noindex?: boolean; image?: string | null; titleSuffix?: string } = {},
): Metadata {
  const copy = STATIC_PAGE_COPY[key][locale === "ar" ? "ar" : "en"];
  return buildPageMetadata({
    locale,
    path,
    title: options.titleSuffix ? `${copy.title} — ${options.titleSuffix}` : copy.title,
    description: copy.description,
    image: options.image,
    noindex: options.noindex,
  });
}
