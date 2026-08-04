import Link from "next/link";
import type { SitePageBlock } from "@/lib/validations/site-pages";
import { cn } from "@/lib/utils";

export function BlocksRenderer({ blocks }: { blocks: SitePageBlock[] }) {
  return (
    <div className="space-y-6">
      {blocks.map((block) => (
        <div key={block.id}>
          {block.type === "heading" && (
            <h2 className="text-2xl font-bold text-text tracking-tight">{block.text}</h2>
          )}

          {block.type === "paragraph" && (
            <p className="text-text-muted leading-relaxed whitespace-pre-wrap">{block.text}</p>
          )}

          {block.type === "image" && (
            <figure className="max-w-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={block.url}
                alt={block.alt ?? ""}
                className="rounded-xl border border-border w-full h-auto"
              />
              {block.caption && (
                <figcaption className="text-sm text-text-muted mt-2 text-center">
                  {block.caption}
                </figcaption>
              )}
            </figure>
          )}

          {block.type === "list" && (
            <ul className="space-y-2">
              {block.items.map((item, i) => (
                <li key={i} className="flex items-start gap-2 text-text-muted leading-relaxed">
                  <span className="text-primary mt-1.5 text-xs select-none">●</span>
                  <span className="whitespace-pre-wrap">{item}</span>
                </li>
              ))}
            </ul>
          )}

          {block.type === "cta" && (
            <div className="pt-1">
              <Link
                href={block.href}
                className={cn(
                  "inline-flex items-center justify-center px-6 py-3 rounded-lg",
                  "bg-primary text-white text-sm font-semibold hover:bg-primary-dark transition-colors"
                )}
              >
                {block.label}
              </Link>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
