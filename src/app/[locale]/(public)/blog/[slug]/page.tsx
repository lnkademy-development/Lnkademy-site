import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, User } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getPublishedBlogArticleBySlug } from "@/actions/blog";
import { BlocksRenderer } from "@/components/site/blocks-renderer";
import { getCspNonce } from "@/lib/csp";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

interface ArticlePageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const article = await getPublishedBlogArticleBySlug(slug);
  if (!article) return { title: "Not Found" };

  const title = article.seoTitle ?? article.title;
  const description = article.seoDescription ?? article.summary;

  return {
    title: `${title} | LNKADEMY`,
    description: description || undefined,
    alternates: { canonical: `/${locale}/blog/${article.slug}` },
    openGraph: {
      title,
      description: description || undefined,
      type: "article",
      siteName: "LNKADEMY",
      url: `${BASE_URL}/${locale}/blog/${article.slug}`,
      ...(article.coverImageUrl ? { images: [article.coverImageUrl] } : {}),
      publishedTime: article.publishedAt.toISOString(),
      authors: article.authorName ? [article.authorName] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: description || undefined,
      ...(article.coverImageUrl ? { images: [article.coverImageUrl] } : {}),
    },
  };
}

export default async function ArticlePage(props: ArticlePageProps) {
  const nonce = await getCspNonce();
  const { locale, slug } = await props.params;
  const article = await getPublishedBlogArticleBySlug(slug);
  const t = await getTranslations("blog");
  if (!article) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.summary || undefined,
    image: article.coverImageUrl || undefined,
    datePublished: article.publishedAt.toISOString(),
    dateModified: article.publishedAt.toISOString(),
    author: article.authorName ? { "@type": "Person", name: article.authorName } : undefined,
    publisher: {
      "@type": "Organization",
      name: "LNKADEMY",
      logo: {
        "@type": "ImageObject",
        url: `${BASE_URL}/logo.png`,
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${BASE_URL}/${locale}/blog/${article.slug}`,
    },
    ...(article.category ? { articleSection: article.category.name } : {}),
    ...(article.tags.length > 0
      ? { keywords: article.tags.map((tag) => tag.name).join(", ") }
      : {}),
  };

  return (
    <div className="min-h-screen bg-surface-alt">
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {article.coverImageUrl && (
        <div className="relative aspect-[2/1] max-h-[420px] w-full overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={article.coverImageUrl}
            alt={article.title}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      <article className="max-w-3xl mx-auto px-6 py-12">
        <nav className="text-sm text-text-muted mb-6">
          <Link href={`/${locale}/blog`} className="hover:text-primary">
            {t("backToBlog")}
          </Link>
          {article.category && (
            <>
              <span className="mx-2">/</span>
              <Link
                href={`/${locale}/blog?category=${article.category.slug}`}
                className="hover:text-primary"
              >
                {article.category.name}
              </Link>
            </>
          )}
        </nav>

        <h1 className="text-3xl sm:text-4xl font-bold text-text mb-4">{article.title}</h1>

        <div className="flex flex-wrap items-center gap-4 text-sm text-text-muted mb-6">
          {article.authorName && (
            <span className="inline-flex items-center gap-1.5">
              <User className="w-4 h-4" />
              {article.authorName}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="w-4 h-4" />
            {article.publishedAt.toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </span>
        </div>

        {article.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-8">
            {article.tags.map((tag) => (
              <span
                key={tag.id}
                className="px-3 py-1 rounded-full bg-surface-muted text-xs text-text-muted"
              >
                #{tag.name}
              </span>
            ))}
          </div>
        )}

        <div className="prose max-w-none">
          <BlocksRenderer blocks={article.content} />
        </div>
      </article>
    </div>
  );
}
