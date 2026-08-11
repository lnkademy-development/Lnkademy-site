"use client";

import { useState } from "react";

export interface CourseDetailTab {
  id: string;
  label: string;
}

export function CourseDetailTabs({
  tabs,
  ariaLabel,
  children,
}: {
  tabs: CourseDetailTab[];
  ariaLabel: string;
  children: React.ReactNode[];
}) {
  const [active, setActive] = useState(0);

  if (tabs.length === 0) return null;

  return (
    <div>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex gap-1 overflow-x-auto border-b border-border"
      >
        {tabs.map((tab, i) => {
          const isActive = i === active;
          return (
            <button
              key={tab.id}
              role="tab"
              id={`course-tab-${tab.id}`}
              aria-selected={isActive}
              aria-controls={`course-panel-${tab.id}`}
              onClick={() => setActive(i)}
              className={`shrink-0 px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
                isActive
                  ? "border-secondary text-text"
                  : "border-transparent text-text-muted hover:text-text"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="pt-8">
        {tabs.map((tab, i) => (
          <div
            key={tab.id}
            role="tabpanel"
            id={`course-panel-${tab.id}`}
            aria-labelledby={`course-tab-${tab.id}`}
            hidden={i !== active}
          >
            {children[i]}
          </div>
        ))}
      </div>
    </div>
  );
}
