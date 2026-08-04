import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedSitePage } from "@/actions/site-pages";
import { BlocksRenderer } from "@/components/site/blocks-renderer";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const page = await getPublishedSitePage(slug, locale);
  if (!page) return { title: "Not Found" };
  const title = page.seoTitle ?? page.title;
  const description = page.seoDescription ?? page.description;
  return {
    title: `${title} | LNKADEMY`,
    description: description || undefined,
    alternates: { canonical: `/page/${page.slug}` },
    openGraph: { title, description: description || undefined },
    twitter: { card: "summary", title, description: description || undefined },
  };
}

export default async function SitePageRoute({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const page = await getPublishedSitePage(slug, locale);
  if (!page) notFound();

  return (
    <div className="min-h-screen bg-surface-alt">
      <section className="bg-gradient-to-br from-primary-dark to-primary text-white py-16">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h1 className="text-4xl font-bold mb-4">{page.title}</h1>
          {page.description && <p className="text-white/80 text-lg">{page.description}</p>}
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-6 py-12">
        <BlocksRenderer blocks={page.blocks} />
      </section>
    </div>
  );
}
