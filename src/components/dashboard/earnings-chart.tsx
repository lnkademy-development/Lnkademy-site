"use client";

import { useEffect, useState } from "react";

interface EarningsChartProps {
  entries: { amount: number; createdAt: Date | string; type: string }[];
  maxBars?: number;
}

interface BarData {
  label: string;
  value: number;
  isNegative: boolean;
}

export function EarningsChart({ entries, maxBars = 8 }: EarningsChartProps) {
  const [bars, setBars] = useState<BarData[]>([]);
  const [animReady, setAnimReady] = useState(false);

  useEffect(() => {
    const earningsByMonth = new Map<string, number>();
    const now = new Date();

    for (const entry of entries) {
      const d = new Date(entry.createdAt);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const current = earningsByMonth.get(monthKey) ?? 0;
      earningsByMonth.set(monthKey, current + Number(entry.amount));
    }

    const sorted = Array.from(earningsByMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-maxBars)
      .map(([key, value]) => ({
        label: formatMonthLabel(key),
        value: Math.abs(value),
        isNegative: value < 0,
      }));

    setBars(sorted);
    const t = setTimeout(() => setAnimReady(true), 50);
    return () => clearTimeout(t);
  }, [entries, maxBars]);

  if (bars.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-sm text-text-muted">
        No earnings data yet
      </div>
    );
  }

  const maxVal = Math.max(...bars.map((b) => b.value), 1);

  return (
    <div className="flex items-end gap-2 h-40">
      {bars.map((bar, i) => {
        const heightPercent = (bar.value / maxVal) * 100;
        return (
          <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
            <span className="text-[10px] text-text-muted whitespace-nowrap">
              {bar.value > 0 ? bar.value.toLocaleString() : ""}
            </span>
            <div className="w-full relative" style={{ height: "70%" }}>
              <div
                className={`absolute bottom-0 w-full rounded-t-sm transition-all duration-700 ease-out ${
                  bar.isNegative ? "bg-error/70" : "bg-accent"
                }`}
                style={{
                  height: animReady ? `${heightPercent}%` : "0%",
                  transitionDelay: `${i * 60}ms`,
                }}
              />
            </div>
            <span className="text-[10px] text-text-muted whitespace-nowrap">{bar.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function formatMonthLabel(key: string): string {
  const [year, month] = key.split("-");
  const date = new Date(parseInt(year), parseInt(month) - 1);
  return date.toLocaleDateString("en-US", { month: "short" });
}
