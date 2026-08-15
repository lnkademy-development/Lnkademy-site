import Link from "next/link";
import { CalendarDays, Newspaper, User } from "lucide-react";
import type { PublishedArticleSummary } from "@/actions/blog";

interface BlogCardProps {
  article: PublishedArticleSummary;
  locale: string;
}

export function BlogCard({ article, locale }: BlogCardProps) {
  return (
    <Link
      href={`/${locale}/blog/${article.slug}`}
      className="group flex flex-col bg-surface rounded-xl border border-border overflow-hidden hover:shadow-lg hover:border-primary/30 transition-all duration-200"
    >
      <div className="aspect-video bg-surface-muted relative overflow-hidden">
        {article.coverImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={article.coverImageUrl}
            alt={article.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-text-muted">
            <Newspaper className="w-12 h-12" />
          </div>
        )}
        {article.featured && (
          <span className="absolute top-3 left-3 px-2 py-0.5 rounded-full bg-primary text-white text-xs font-semibold">
            Featured
          </span>
        )}
      </div>

      <div className="p-5 flex flex-col flex-1">
        {article.category && (
          <span className="text-xs font-semibold text-primary uppercase tracking-wide mb-2">
            {article.category.name}
          </span>
        )}
        <h3 className="font-bold text-text text-lg group-hover:text-primary transition-colors mb-2">
          {article.title}
        </h3>
        {article.summary && (
          <p className="text-text-muted text-sm mb-4 line-clamp-3 flex-1">{article.summary}</p>
        )}
        <div className="flex items-center gap-4 text-xs text-text-muted pt-3 border-t border-border">
          {article.authorName && (
            <span className="inline-flex items-center gap-1">
              <User className="w-3.5 h-3.5" />
              {article.authorName}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="w-3.5 h-3.5" />
            {article.publishedAt.toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", {
              year: "numeric",
              month: "short",
              day: "numeric",
            })}
          </span>
        </div>
      </div>
    </Link>
  );
}
