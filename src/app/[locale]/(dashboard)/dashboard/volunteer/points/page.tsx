"use client";

import { useEffect, useState } from "react";
import { Star, Loader2, ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { getMyPoints } from "@/actions/volunteer";

interface PointsData {
  profile: {
    id: string;
    pointsBalance: number;
    committee: { id: string; name: string };
  };
  entries: {
    id: string;
    amount: number;
    balanceAfter: number;
    type: string;
    reason: string;
    createdAt: Date;
    task: { id: string; title: string } | null;
    awardedBy: { id: string; name: string };
  }[];
  balance: number;
}

export default function VolunteerPointsPage() {
  const tc = useTranslations("dashboard.volunteer");
  const [data, setData] = useState<PointsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMyPoints()
      .then(setData)
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <p className="text-text-muted">{error || tc("noVolunteerProfile")}</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Star className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{tc("pointsPageTitle")}</h1>
          <p className="text-sm text-text-muted">{data.profile.committee.name}</p>
        </div>
      </div>

      <div className="bg-surface border border-border rounded-lg p-6 mb-6">
        <p className="text-xs font-medium text-text-muted uppercase mb-1">{tc("totalPointsCard")}</p>
        <p className="text-4xl font-bold text-primary">{data.balance.toFixed(0)}</p>
      </div>

      <div className="bg-surface border border-border rounded-lg overflow-hidden">
        <div className="p-4 border-b border-border">
          <h2 className="text-lg font-semibold text-text">{tc("ledgerEntriesTitle")}</h2>
        </div>
        {data.entries.length === 0 ? (
          <div className="p-8 text-center text-text-muted">{tc("noPointsEarnedYet")}</div>
        ) : (
          <div className="divide-y divide-border">
            {data.entries.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 p-4">
                {entry.amount >= 0 ? (
                  <ArrowDownRight className="w-4 h-4 text-green-500 flex-shrink-0" />
                ) : (
                  <ArrowUpRight className="w-4 h-4 text-red-500 flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text">{entry.reason}</p>
                  <div className="flex items-center gap-3 text-xs text-text-muted mt-0.5">
                    <span>{entry.awardedBy.name}</span>
                    {entry.task && <span>{tc("taskLabel")}: {entry.task.title}</span>}
                    <span>{new Date(entry.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <div className="text-right">
                  <span
                    className={`text-sm font-medium ${
                      entry.amount >= 0 ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    {entry.amount >= 0 ? "+" : ""}
                    {entry.amount.toFixed(0)}
                  </span>
                  <p className="text-xs text-text-muted">
                    {tc("bal")}: {entry.balanceAfter.toFixed(0)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
