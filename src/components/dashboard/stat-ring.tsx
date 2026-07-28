"use client";

import { useEffect, useRef, useState } from "react";

interface StatRingProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  bgColor?: string;
  label?: string;
  suffix?: string;
  animated?: boolean;
}

export function StatRing({
  value,
  max = 100,
  size = 80,
  strokeWidth = 6,
  color = "var(--color-accent)",
  bgColor = "var(--color-border)",
  label,
  suffix = "%",
  animated = true,
}: StatRingProps) {
  const [displayValue, setDisplayValue] = useState(animated ? 0 : value);
  const prevValue = useRef(0);
  const animRef = useRef<number | null>(null);

  useEffect(() => {
    if (!animated) {
      setDisplayValue(value);
      return;
    }
    const start = prevValue.current;
    const end = value;
    const duration = 800;
    const startTime = performance.now();

    function tick(now: number) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(start + (end - start) * eased));
      if (progress < 1) {
        animRef.current = requestAnimationFrame(tick);
      }
    }

    animRef.current = requestAnimationFrame(tick);
    prevValue.current = value;

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [value, animated]);

  const clampedValue = Math.min(displayValue, max);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const percent = max > 0 ? clampedValue / max : 0;
  const offset = circumference * (1 - percent);

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={bgColor}
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: "stroke-dashoffset 0.3s ease-out" }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-bold text-text">
            {displayValue}{suffix}
          </span>
        </div>
      </div>
      {label && (
        <span className="text-xs text-text-muted text-center leading-tight">{label}</span>
      )}
    </div>
  );
}
