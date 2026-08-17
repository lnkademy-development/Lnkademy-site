"use client";

import { useState } from "react";
import { Star } from "lucide-react";

interface StarRatingProps {
  value: number;
  onChange?: (value: number) => void;
  maxStars?: number;
  size?: "sm" | "md" | "lg";
  readonly?: boolean;
  showValue?: boolean;
}

export function StarRating({ value, onChange, maxStars = 5, size = "md", readonly = false, showValue = false }: StarRatingProps) {
  const [hovered, setHovered] = useState(0);

  const sizeClass = {
    sm: "w-4 h-4",
    md: "w-5 h-5",
    lg: "w-7 h-7",
  }[size];

  const gapClass = {
    sm: "gap-0.5",
    md: "gap-1",
    lg: "gap-1.5",
  }[size];

  const textClass = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base",
  }[size];

  return (
    <div className={`flex items-center ${gapClass}`}>
      <div className="flex items-center" role={readonly ? "img" : "radiogroup"} aria-label={`Rating: ${value} out of ${maxStars}`}>
        {Array.from({ length: maxStars }, (_, i) => i + 1).map((star) => {
          const filled = (hovered || value) >= star;
          return (
            <button
              key={star}
              type="button"
              disabled={readonly}
              role={readonly ? undefined : "radio"}
              aria-checked={value === star}
              aria-label={`${star} star${star !== 1 ? "s" : ""}`}
              className={`${sizeClass} transition-colors ${readonly ? "cursor-default" : "cursor-pointer"} ${
                filled ? "text-warning" : "text-text-muted"
              } ${!readonly && !filled ? "hover:text-warning/60" : ""}`}
              onMouseEnter={() => !readonly && setHovered(star)}
              onMouseLeave={() => !readonly && setHovered(0)}
              onClick={() => !readonly && onChange?.(star)}
            >
              <Star className={`${sizeClass} ${filled ? "fill-warning" : ""}`} />
            </button>
          );
        })}
      </div>
      {showValue && (
        <span className={`${textClass} text-text-muted font-medium`}>
          {value > 0 ? `${value.toFixed(1)}/${maxStars}` : "—"}
        </span>
      )}
    </div>
  );
}
