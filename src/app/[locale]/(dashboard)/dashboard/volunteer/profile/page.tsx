"use client";

import { useEffect, useState } from "react";
import { Loader2, User, Award, Star, Target, Calendar, Mail, Shield } from "lucide-react";
import { useTranslations } from "next-intl";
import { getMyVolunteerProfile, getMyPoints } from "@/actions/volunteer";

export default function VolunteerProfilePage() {
  const tc = useTranslations("dashboard.volunteer");
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof getMyVolunteerProfile>> | null>(null);
  const [pointsData, setPointsData] = useState<Awaited<ReturnType<typeof getMyPoints>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      getMyVolunteerProfile().catch(() => null),
      getMyPoints().catch(() => null),
    ]).then(([p, pts]) => {
      setProfile(p as any);
      setPointsData(pts as any);
    }).catch((e) => setError(String(e)))
    .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">{error}</div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <User className="w-16 h-16 text-text-muted mx-auto mb-4" />
          <h2 className="text-xl font-bold text-text mb-2">{tc("noVolunteerProfile")}</h2>
          <p className="text-sm text-text-muted">{tc("noProfileDesc")}</p>
        </div>
      </div>
    );
  }

  const entries = pointsData?.entries ?? [];

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      {/* Profile Header */}
      <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-accent/10 rounded-2xl p-6 border border-primary/20">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center">
            <User className="w-8 h-8 text-primary-dark" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-text">{profile.user?.name || tc("volunteerName")}</h1>
            <p className="text-sm text-text-muted mt-0.5">{profile.committee?.name || tc("noCommittee")}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Committee Info */}
        <div className="bg-surface border border-border rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-text flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" />
            {tc("committeeInfo")}
          </h3>
          {profile.committee && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-text-muted">{tc("committeeLabel")}</span>
                <span className="font-medium text-text">{profile.committee.name}</span>
              </div>
              {profile.committee.description && (
                <div className="flex justify-between text-sm">
                  <span className="text-text-muted">{tc("descriptionLabel")}</span>
                  <span className="font-medium text-text text-right max-w-[60%]">{profile.committee.description}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-text-muted">{tc("memberSince")}</span>
                <span className="font-medium text-text">
                  {new Date(profile.joinedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Points Summary */}
        <div className="bg-surface border border-border rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-text flex items-center gap-2">
            <Star className="w-4 h-4 text-primary" />
            {tc("pointsHistory")}
          </h3>
          <div className="text-center py-2">
            <p className="text-4xl font-bold text-primary">{profile.pointsBalance.toFixed(0)}</p>
            <p className="text-xs text-text-muted mt-1">{tc("totalPointsLabel")}</p>
          </div>
          <div className="text-xs text-text-muted text-center">
            {tc("ledgerCount", { count: entries.length })}
          </div>
        </div>
      </div>

      {/* Points Ledger */}
      <div className="bg-surface border border-border rounded-2xl p-5">
        <h3 className="text-sm font-bold text-text mb-3 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-primary" />
          {tc("pointsHistory")}
        </h3>
        {entries.length === 0 ? (
          <p className="text-sm text-text-muted text-center py-4">{tc("noPointsYet")}</p>
        ) : (
          <div className="space-y-2">
            {entries.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text">{entry.reason}</p>
                  <p className="text-xs text-text-muted">
                    {entry.awardedBy?.name && `${tc("by")} ${entry.awardedBy.name} · `}
                    {new Date(entry.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </p>
                </div>
                <span className={`text-sm font-bold ml-3 flex-shrink-0 ${entry.amount >= 0 ? "text-green-600" : "text-red-600"}`}>
                  {entry.amount >= 0 ? "+" : ""}{entry.amount.toFixed(0)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
