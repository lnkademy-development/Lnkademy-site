"use client";

import { useEffect, useRef, useState } from "react";
import type { HeatmapDay } from "@/actions/student-dashboard";

interface ActivityHeatmapProps {
  data: HeatmapDay[];
}

const CELL_SIZE = 12;
const CELL_GAP = 2;
const DAYS_PER_WEEK = 7;

function getIntensity(count: number, max: number): string {
  if (count === 0) return "bg-surface-muted";
  const ratio = max > 0 ? count / max : 0;
  if (ratio > 0.66) return "bg-primary";
  if (ratio > 0.33) return "bg-primary/60";
  return "bg-primary/30";
}

export function ActivityHeatmap({ data }: ActivityHeatmapProps) {
  const [tooltip, setTooltip] = useState<{ date: string; count: number; x: number; y: number } | null>(null);
  const maxCount = Math.max(1, ...data.map((d) => d.count));

  const weeks: HeatmapDay[][] = [];
  for (let i = 0; i < data.length; i += DAYS_PER_WEEK) {
    weeks.push(data.slice(i, i + DAYS_PER_WEEK));
  }

  return (
    <div className="bg-surface border border-border rounded-2xl p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-text">Activity</h3>
        <span className="text-xs text-text-muted">Last 90 days</span>
      </div>
      <div className="overflow-x-auto pb-1">
        <div className="flex gap-0.5" style={{ minWidth: weeks.length * (CELL_SIZE + CELL_GAP) }}>
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-0.5">
              {week.map((day) => (
                <div
                  key={day.date}
                  className={`rounded-sm cursor-pointer transition-colors ${getIntensity(day.count, maxCount)}`}
                  style={{ width: CELL_SIZE, height: CELL_SIZE }}
                  onMouseEnter={(e) => {
                    const rect = (e.target as HTMLElement).getBoundingClientRect();
                    setTooltip({ date: day.date, count: day.count, x: rect.left, y: rect.top - 8 });
                  }}
                  onMouseLeave={() => setTooltip(null)}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-end gap-1 mt-2">
        <span className="text-xs text-text-muted">Less</span>
        <div className="w-3 h-3 rounded-sm bg-surface-muted" />
        <div className="w-3 h-3 rounded-sm bg-primary/30" />
        <div className="w-3 h-3 rounded-sm bg-primary/60" />
        <div className="w-3 h-3 rounded-sm bg-primary" />
        <span className="text-xs text-text-muted">More</span>
      </div>

      {tooltip && (
        <div
          className="fixed z-50 px-2 py-1 bg-text text-background text-xs rounded shadow-lg pointer-events-none whitespace-nowrap"
          style={{ left: tooltip.x + CELL_SIZE / 2, top: tooltip.y, transform: "translate(-50%, -100%)" }}
        >
          {tooltip.count} ping{tooltip.count !== 1 ? "s" : ""} on {tooltip.date}
        </div>
      )}
    </div>
  );
}
