import Link from "next/link";
import { Globe } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { getSiteFooter } from "@/actions/site-pages";
import { NewsletterForm } from "@/components/site/newsletter-form";

interface FooterColumn {
  title: string;
  links: { label: string; href: string; external: boolean }[];
}

export async function Footer() {
  const t = await getTranslations("footer");
  const locale = await getLocale();
  const footer = await getSiteFooter(locale);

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
        links: [{ label: t("forInstructors"), href: "/for-instructors", external: false }],
      },
      {
        title: t("support"),
        links: [
          { label: t("faq"), href: "/faq", external: false },
          { label: t("contactUs"), href: "/contact", external: false },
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
            {/* Social links */}
            <a
              href="https://twitter.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary transition-colors"
              aria-label={t("socialTwitter")}
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>
            <a
              href="https://linkedin.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary transition-colors"
              aria-label={t("socialLinkedIn")}
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
              </svg>
            </a>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary transition-colors"
              aria-label={t("socialFacebook")}
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
            </a>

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
