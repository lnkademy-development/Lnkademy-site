import Link from "next/link";
import { Globe } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { getSiteFooter } from "@/actions/site-pages";
import { getSocialLinks } from "@/actions/nav-config";
import { NewsletterForm } from "@/components/site/newsletter-form";
import { SocialIcon } from "@/components/site/social-icons";
import type { SocialPlatform } from "@/lib/validations/nav-config";

interface FooterColumn {
  title: string;
  links: { label: string; href: string; external: boolean }[];
}

const SOCIAL_LABEL_KEYS: Record<SocialPlatform, string> = {
  facebook: "socialFacebook",
  instagram: "socialInstagram",
  linkedin: "socialLinkedIn",
  x: "socialX",
  youtube: "socialYoutube",
  tiktok: "socialTiktok",
  whatsapp: "socialWhatsapp",
};

export async function Footer() {
  const t = await getTranslations("footer");
  const locale = await getLocale();
  let footer: Awaited<ReturnType<typeof getSiteFooter>> = null;
let socialLinks: Awaited<ReturnType<typeof getSocialLinks>> = [];

try {
  footer = await getSiteFooter(locale);
} catch (error) {
  console.warn("[DEV] Database unavailable: using default footer.", error);
}

try {
  socialLinks = await getSocialLinks();
} catch (error) {
  console.warn("[DEV] Database unavailable: skipping social links.", error);
}

  let columns: FooterColumn[];
  if (footer && footer.groups.length > 0) {
    columns = footer.groups
      .filter((g) => g.links.length > 0)
      .map((g) => ({
        title: g.title,
        links: g.links.map((l) => ({ label: l.label, href: l.href, external: l.external })),
      }));
  } else {
    columns = [
      {
        title: t("categories"),
        links: [
          { label: t("webDevelopment"), href: "/courses?category=web-development", external: false },
          { label: t("mobileDevelopment"), href: "/courses?category=mobile-development", external: false },
          { label: t("dataScience"), href: "/courses?category=data-science", external: false },
          { label: t("cybersecurity"), href: "/courses?category=ciberseguridad", external: false },
          { label: t("allCategories"), href: "/courses", external: false },
        ],
      },
      {
        title: t("company"),
        links: [
          { label: t("forInstructors"), href: "/for-instructors", external: false },
          { label: t("applyInstructor"), href: "/apply/instructor", external: false },
          { label: t("applyProvider"), href: "/apply/provider", external: false },
        ],
      },
      {
        title: t("support"),
        links: [
          { label: t("faq"), href: "/faq", external: false },
          { label: t("contactUs"), href: "/contact", external: false },
          { label: t("reportProblem"), href: "/report-problem", external: false },
        ],
      },
      {
        title: t("legal"),
        links: [
          { label: t("termsOfService"), href: "/terms", external: false },
          { label: t("privacyPolicy"), href: "/privacy", external: false },
        ],
      },
    ];
  }

  return (
    <footer className="bg-surface-muted border-t border-border">
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-8">
          {/* Brand column */}
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <Link href="/" className="inline-block">
              <span className="text-xl font-bold text-primary tracking-tight">
                LNKADEMY
              </span>
            </Link>
            <p className="text-sm text-text-muted mt-3 leading-relaxed max-w-xs">
              {t("description")}
            </p>
            <NewsletterForm />
          </div>

          {/* Link columns (DB-managed, i18n fallback) */}
          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="font-semibold text-text text-sm mb-3">{col.title}</h3>
              <ul className="space-y-2 text-sm text-text-muted">
                {col.links.map((link) =>
                  link.external ? (
                    <li key={`${col.title}-${link.href}-${link.label}`}>
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-primary transition-colors"
                      >
                        {link.label}
                      </a>
                    </li>
                  ) : (
                    <li key={`${col.title}-${link.href}-${link.label}`}>
                      <Link href={link.href} className="hover:text-primary transition-colors">
                        {link.label}
                      </Link>
                    </li>
                  )
                )}
              </ul>
            </div>
          ))}
        </div>

        {/* Connector Node divider */}
        <div className="mt-10 mb-2 flex items-center justify-center gap-2 text-accent/50">
          <span className="h-px w-12 bg-border" />
          <span className="text-xs">●</span>
          <span className="h-px w-12 bg-border" />
        </div>

        {/* Bottom bar */}
        <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-text-muted">
          <p>&copy; {new Date().getFullYear()} LNKADEMY. {t("allRightsReserved")}</p>

          <div className="flex items-center gap-4">
            {/* Social links (platform-wide, DB-managed) */}
            {socialLinks.map(({ platform, url }) => (
              <a
                key={platform}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-primary transition-colors"
                aria-label={t(SOCIAL_LABEL_KEYS[platform])}
              >
                <SocialIcon platform={platform} className="w-4 h-4" />
              </a>
            ))}

            {/* Locale indicator */}
            <div className="flex items-center gap-1 ml-2 text-text-muted">
              <Globe className="w-3.5 h-3.5" />
              <span>{locale === "ar" ? "AR" : "EN"}</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
