import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getPublishedBlogArticles } from "@/actions/blog";
import { BlogCard } from "@/components/blog/blog-card";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

interface BlogPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}

export async function generateMetadata({ params }: BlogPageProps): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Blog | LNKADEMY",
    description: "Articles and updates from the LNKADEMY team on education, research, and development.",
    alternates: { canonical: `/${locale}/blog` },
    openGraph: {
      title: "Blog | LNKADEMY",
      description: "Articles and updates from the LNKADEMY team.",
      type: "website",
      siteName: "LNKADEMY",
      url: `${BASE_URL}/${locale}/blog`,
    },
    twitter: { card: "summary", title: "Blog | LNKADEMY", description: "Articles and updates from the LNKADEMY team." },
  };
}

export default async function BlogListingPage(props: BlogPageProps) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  const t = await getTranslations("blog");

  const page = Math.max(1, Number(searchParams.page) || 1);
  const categorySlug = searchParams.category ?? null;

  const data = await getPublishedBlogArticles({ page, pageSize: 9, categorySlug: categorySlug ?? undefined });
  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));

  return (
    <div className="min-h-screen bg-surface-alt">
      <section className="bg-gradient-to-br from-primary-dark to-primary text-white py-16">
        <div className="max-w-5xl mx-auto px-6 text-center">
          <h1 className="text-4xl font-bold mb-4">{t("title")}</h1>
          <p className="text-white/80 text-lg">{t("subtitle")}</p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-wrap gap-2 mb-8">
          <Link
            href={`/${params.locale}/blog`}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
              !categorySlug
                ? "bg-primary text-white"
                : "bg-surface border border-border text-text-muted hover:text-text"
            }`}
          >
            {t("all")}
          </Link>
          {data.categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/${params.locale}/blog?category=${cat.slug}`}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                categorySlug === cat.slug
                  ? "bg-primary text-white"
                  : "bg-surface border border-border text-text-muted hover:text-text"
              }`}
            >
              {cat.name}
            </Link>
          ))}
        </div>

        {data.articles.length === 0 ? (
          <p className="text-center text-text-muted py-16">{t("empty")}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.articles.map((article) => (
              <BlogCard key={article.id} article={article} locale={params.locale} />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex justify-center gap-4 mt-12">
            {page > 1 && (
              <Link
                href={`/${params.locale}/blog?${categorySlug ? `category=${categorySlug}&` : ""}page=${page - 1}`}
                className="px-4 py-2 rounded-lg bg-surface border border-border text-text font-medium hover:border-primary"
              >
                {t("prev")}
              </Link>
            )}
            <span className="px-4 py-2 text-text-muted">
              {page} / {totalPages}
            </span>
            {page < totalPages && (
              <Link
                href={`/${params.locale}/blog?${categorySlug ? `category=${categorySlug}&` : ""}page=${page + 1}`}
                className="px-4 py-2 rounded-lg bg-surface border border-border text-text font-medium hover:border-primary"
              >
                {t("next")}
              </Link>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
