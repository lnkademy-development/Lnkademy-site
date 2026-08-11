import Link from "next/link";
import { Star, Users, Layers, Award } from "lucide-react";
import { formatPrice } from "@/lib/format";

export interface DiplomaCardData {
  id: string;
  slug: string;
  title: string;
  description: string;
  coverImageUrl: string | null;
  price: number | null;
  pricingPolicy: string;
  componentCount: number;
  componentSum: number;
  totalEnrolled: number;
  rollupRating: number;
  certificateAvailable: boolean;
  instructor: {
    id: string;
    name: string;
    username: string;
    verified: boolean;
    badgePoints: number;
    badgeTitleKey: string | null;
  };
}

export function DiplomaCard({ diploma }: { diploma: DiplomaCardData }) {
  const policyBadge =
    diploma.pricingPolicy === "BUNDLE_ONLY"
      ? "Bundle only"
      : "Bundle or separate";

  return (
    <Link
      href={`/diplomas/${diploma.slug}`}
      className="group bg-surface border border-border rounded-xl overflow-hidden hover:shadow-lg hover:border-primary/40 transition-all flex flex-col"
    >
      <div className="h-32 bg-gradient-to-br from-amber-600/80 to-primary-dark flex items-center justify-center overflow-hidden">
        {diploma.coverImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={diploma.coverImageUrl}
            alt={diploma.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <Layers className="w-10 h-10 text-white/80" aria-hidden="true" />
        )}
      </div>

      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[11px] font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
            Diploma
          </span>
          <span className="text-[11px] text-text-muted bg-surface-muted px-2 py-0.5 rounded">
            {policyBadge}
          </span>
          {diploma.certificateAvailable && (
            <Award className="w-4 h-4 text-secondary" aria-label="Certificate" />
          )}
        </div>

        <h3 className="font-semibold text-text group-hover:text-primary transition-colors line-clamp-2 mb-1">
          {diploma.title}
        </h3>
        <p className="text-xs text-text-muted line-clamp-2 mb-3">{diploma.description}</p>

        <div className="flex items-center gap-3 text-xs text-text-muted mb-3">
          {diploma.rollupRating > 0 && (
            <span className="flex items-center gap-1">
              <Star className="w-3 h-3 fill-secondary text-secondary" />
              {diploma.rollupRating.toFixed(1)}
            </span>
          )}
          <span className="flex items-center gap-1">
            <Users className="w-3 h-3" />
            {diploma.totalEnrolled}
          </span>
          <span className="flex items-center gap-1">
            <Layers className="w-3 h-3" />
            {diploma.componentCount} courses
          </span>
        </div>

        <div className="mt-auto flex items-center justify-between">
          <div>
            {diploma.price === 0 || diploma.price === null ? (
              <span className="text-lg font-bold text-success">Free</span>
            ) : (
              <span className="text-lg font-bold text-text">{formatPrice(diploma.price)}</span>
            )}
          </div>
          <span className="text-xs text-text-muted">by {diploma.instructor.name}</span>
        </div>
      </div>
    </Link>
  );
}
