import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getPublishedBlogArticleBySlug: vi.fn(),
  getTranslations: vi.fn(),
  notFound: vi.fn(),
}));

vi.mock("@/actions/blog", () => ({
  getPublishedBlogArticleBySlug: mocks.getPublishedBlogArticleBySlug,
}));

vi.mock("next-intl/server", () => ({
  getTranslations: mocks.getTranslations,
}));

vi.mock("next/navigation", () => ({
  notFound: mocks.notFound,
}));

vi.mock("next/link", async () => {
  const ReactModule = await import("react");

  return {
    default: ({
      href,
      children,
      ...props
    }: {
      href?: string;
      children?: React.ReactNode;
      [key: string]: unknown;
    }) => ReactModule.createElement("a", { href, ...props }, children),
  };
});

vi.mock("lucide-react", () => ({
  CalendarDays: () => null,
  User: () => null,
}));

import ArticlePage, { generateMetadata } from "@/app/[locale]/(public)/blog/[slug]/page";
import { BlocksRenderer } from "@/components/site/blocks-renderer";
import type { PublishedArticleDetail } from "@/actions/blog";
import { serializeJsonLd } from "@/lib/sanitize/json-ld";
import type { SitePageBlock } from "@/lib/validations/site-pages";

const BREAKOUT_PAYLOAD = "</script><img src=x onerror=alert(document.domain)>";

function makeArticle(overrides: Partial<PublishedArticleDetail> = {}): PublishedArticleDetail {
  return {
    id: "article-1",
    slug: "normal-article",
    title: "Normal article title",
    summary: "Normal article summary",
    coverImageUrl: "https://example.com/cover.png",
    featured: false,
    publishedAt: new Date("2026-01-02T03:04:05.000Z"),
    authorName: "Dr. Ada",
    category: { id: "category-1", name: "Security", slug: "security" },
    tags: [{ id: "tag-1", name: "xss", slug: "xss" }],
    content: [],
    seoTitle: null,
    seoDescription: null,
    ...overrides,
  };
}

function paramsFor(slug: string) {
  return { params: Promise.resolve({ locale: "en", slug }) };
}

async function renderArticle(article: PublishedArticleDetail): Promise<string> {
  mocks.getPublishedBlogArticleBySlug.mockResolvedValue(article);
  const element = await ArticlePage(paramsFor(article.slug));
  return renderToStaticMarkup(element);
}

function renderBlocks(blocks: SitePageBlock[]): string {
  return renderToStaticMarkup(React.createElement(BlocksRenderer, { blocks }));
}

function extractArticleJsonLd(markup: string): Record<string, unknown> {
  const match = markup.match(/<script type="application\/ld\+json">([^<]*)<\/script>/);
  if (!match) throw new Error("Article JSON-LD script was not rendered");

  return JSON.parse(match[1]) as Record<string, unknown>;
}

beforeEach(() => {
  mocks.getPublishedBlogArticleBySlug.mockReset();
  mocks.getTranslations.mockReset();
  mocks.notFound.mockReset();
  mocks.getTranslations.mockResolvedValue((key: string) => key);
  mocks.notFound.mockImplementation(() => {
    throw new Error("NOT_FOUND");
  });
});

describe("SA-06-01 blog JSON-LD serialization", () => {
  it("escapes HTML breakout and special characters while preserving parseable JSON-LD", () => {
    const value = {
      headline: BREAKOUT_PAYLOAD,
      description: "A & B < C > D",
      keywords: ["line\u2028separator", "paragraph\u2029separator"],
    };

    const serialized = serializeJsonLd(value);

    expect(serialized).not.toContain("</script>");
    expect(serialized).not.toContain("<");
    expect(serialized).not.toContain(">");
    expect(serialized).not.toContain("&");
    expect(serialized).toContain("\\u003c/script\\u003e");
    expect(serialized).toContain("\\u0026");
    expect(serialized).toContain("\\u2028");
    expect(serialized).toContain("\\u2029");
    expect(JSON.parse(serialized)).toEqual(value);
  });

  it("preserves normal structured data and maps an undefined root to null", () => {
    const value = {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: "A normal headline",
      image: null,
    };

    const serialized = serializeJsonLd(value);

    expect(serialized).toBe(JSON.stringify(value));
    expect(JSON.parse(serialized)).toEqual(value);
    expect(serializeJsonLd(undefined)).toBe("null");
  });

  it("prevents an article field from breaking out of the JSON-LD script element", async () => {
    const markup = await renderArticle(
      makeArticle({
        title: BREAKOUT_PAYLOAD,
        summary: "A & B < C > D",
        coverImageUrl: `https://example.com/cover.png?a=1&b=2${BREAKOUT_PAYLOAD}`,
        authorName: BREAKOUT_PAYLOAD,
        category: { id: "category-1", name: BREAKOUT_PAYLOAD, slug: "security" },
        tags: [{ id: "tag-1", name: BREAKOUT_PAYLOAD, slug: "xss" }],
      })
    );

    expect(markup).toContain('<script type="application/ld+json">');
    expect(markup.toLowerCase()).not.toContain("</script><img");
    expect(markup).not.toContain('<img src=x onerror=');
    expect(markup).toContain("\\u003c/script\\u003e");

    const jsonLd = extractArticleJsonLd(markup);
    expect(jsonLd.headline).toBe(BREAKOUT_PAYLOAD);
    expect(jsonLd.description).toBe("A & B < C > D");
    expect(jsonLd.image).toBe(`https://example.com/cover.png?a=1&b=2${BREAKOUT_PAYLOAD}`);
    expect((jsonLd.author as { name: string }).name).toBe(BREAKOUT_PAYLOAD);
    expect(jsonLd.articleSection).toBe(BREAKOUT_PAYLOAD);
    expect(jsonLd.keywords).toContain(BREAKOUT_PAYLOAD);
  });

  it("renders a normal article with valid metadata and intact structured data", async () => {
    const article = makeArticle();
    const markup = await renderArticle(article);
    const metadata = await generateMetadata(paramsFor(article.slug));
    const jsonLd = extractArticleJsonLd(markup);

    expect(markup).toContain("Normal article title");
    expect(metadata.title).toBe("Normal article title | LNKADEMY");
    expect(metadata.description).toBe("Normal article summary");
    expect(jsonLd.headline).toBe("Normal article title");
    expect(jsonLd.description).toBe("Normal article summary");
    expect(jsonLd.image).toBe("https://example.com/cover.png");
  });
});

describe("SA-06-01 blog article rendering", () => {
  it("renders existing database block text as inert text instead of HTML", () => {
    const markup = renderBlocks([
      {
        id: "heading-1",
        type: "heading",
        text: BREAKOUT_PAYLOAD,
      },
      {
        id: "paragraph-1",
        type: "paragraph",
        text: "<svg onload=alert(1)>Safe text & more</svg>",
      },
      {
        id: "list-1",
        type: "list",
        items: ["<iframe src=javascript:alert(1)></iframe>"],
      },
    ]);

    expect(markup).toContain("&lt;/script&gt;");
    expect(markup).toContain("&lt;svg");
    expect(markup).toContain("Safe text &amp; more");
    expect(markup).not.toContain("<script");
    expect(markup).not.toContain("<svg");
    expect(markup).not.toContain("<iframe");
    expect(markup).not.toMatch(/<img[^>]+onerror=/);
  });

  it("does not emit executable javascript: URLs or injected event handlers", () => {
    const markup = renderBlocks([
      {
        id: "cta-1",
        type: "cta",
        label: "Click me",
        href: "javascript:alert(1)",
      },
      {
        id: "image-1",
        type: "image",
        url: 'x" onerror="alert(1)',
        alt: '" onload="alert(1)',
      },
      {
        id: "image-2",
        type: "image",
        url: "data:image/svg+xml,%3Csvg%20onload=%27alert(1)%27%3E%3C/svg%3E",
        alt: "malicious svg",
      },
    ]);

    expect(markup).toContain("Click me");
    expect(markup).not.toContain('href="javascript:alert(1)"');
    expect(markup).not.toContain('onerror="alert(1)"');
    expect(markup).not.toContain('onload="alert(1)"');
    expect(markup).not.toContain("<svg");
  });

  it("preserves safe links, images, lists, and formatting", () => {
    const markup = renderBlocks([
      { id: "heading-2", type: "heading", text: "Safe heading" },
      { id: "paragraph-2", type: "paragraph", text: "Safe paragraph text" },
      { id: "list-2", type: "list", items: ["First item", "Second item"] },
      {
        id: "image-3",
        type: "image",
        url: "https://example.com/cover.png",
        alt: "Cover image",
        caption: "Cover caption",
      },
      {
        id: "cta-2",
        type: "cta",
        label: "Read more",
        href: "/courses",
      },
    ]);

    expect(markup).toContain("<h2");
    expect(markup).toContain("Safe heading");
    expect(markup).toContain("Safe paragraph text");
    expect(markup).toContain("<li");
    expect(markup).toContain("First item");
    expect(markup).toContain('src="https://example.com/cover.png"');
    expect(markup).toContain("alt=\"Cover image\"");
    expect(markup).toContain("Cover caption");
    expect(markup).toContain('href="/courses"');
    expect(markup).toContain("Read more");
  });

  it("renders malicious content returned by the database without creating HTML sinks", async () => {
    const markup = await renderArticle(
      makeArticle({
        content: [{ id: "paragraph-3", type: "paragraph", text: BREAKOUT_PAYLOAD }],
      })
    );

    expect(markup).toContain("&lt;img src=x onerror=alert(document.domain)&gt;");
    expect(markup).not.toContain('<img src=x onerror=');
    expect(markup.toLowerCase()).not.toContain("</script><img");
    expect(markup.match(/<script/g)).toHaveLength(1);
    expect(extractArticleJsonLd(markup).headline).toBe("Normal article title");
  });
});
