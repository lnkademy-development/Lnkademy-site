import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface CategoryData {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  _count: { courses: number };
}

export function CategoryBrowser({
  categories,
}: {
  categories: CategoryData[];
}) {
  if (categories.length === 0) return null;

  return (
    <section className="py-10">
      <div className="max-w-6xl mx-auto px-6">
        <h2 className="text-2xl font-bold text-text mb-6">Browse Categories</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/courses?category=${cat.slug}`}
              className="group bg-surface border border-border rounded-lg p-4 text-center hover:border-primary hover:bg-primary/5 transition-colors"
            >
              <p className="font-medium text-text text-sm group-hover:text-primary transition-colors">
                {cat.name}
              </p>
              <p className="text-xs text-text-muted mt-1">
                {cat._count.courses} course{cat._count.courses !== 1 ? "s" : ""}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
