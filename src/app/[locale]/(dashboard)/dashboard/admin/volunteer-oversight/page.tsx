"use client";

import { useEffect, useState } from "react";
import {
  Eye,
  Loader2,
  ChevronDown,
  ChevronUp,
  Users,
  User,
  Info,
} from "lucide-react";
import { getCommittees, getCommitteeById } from "@/actions/volunteer";
import { useTranslations } from "next-intl";

interface CommitteeData {
  id: string;
  name: string;
  description: string | null;
  head: { id: string; name: string; email: string } | null;
  viceHead: { id: string; name: string; email: string } | null;
  _count: { members: number; tasks: number };
  createdAt: Date;
}

interface CommitteeDetail extends CommitteeData {
  members: {
    id: string;
    user: { id: string; name: string; email: string; avatarUrl: string | null };
  }[];
  tasks: {
    id: string;
    title: string;
    status: string;
    assignedTo: { id: string; name: string } | null;
    createdBy: { id: string; name: string };
  }[];
}

export default function VolunteerOversightPage() {
  const t = useTranslations("dashboard.admin");
  const [committees, setCommittees] = useState<CommitteeData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CommitteeDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const data = await getCommittees();
        setCommittees(data as CommitteeData[]);
      } catch (e) {
        setError(String(e));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleExpand = async (id: string) => {
    if (expandedId === id) {
      setExpandedId(null);
      setDetail(null);
      return;
    }
    setExpandedId(id);
    setDetailLoading(true);
    try {
      const data = await getCommitteeById(id);
      setDetail(data as unknown as CommitteeDetail);
    } catch (e) {
      setError(String(e));
    } finally {
      setDetailLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Eye className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("volunteerOversightTitle")}</h1>
          <p className="text-sm text-text-muted">{t("volunteerOversightSubtitle")}</p>
        </div>
      </div>

      <div className="flex items-start gap-2 p-3 mb-6 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <p>{t("oversightInfo")}</p>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button
            onClick={() => setError(null)}
            className="ml-2 underline"
          >
            {t("dismiss")}
          </button>
        </div>
      )}

      {committees.length === 0 ? (
        <div className="text-center py-20">
          <Users className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noCommitteesFound")}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {committees.map((committee) => (
            <div
              key={committee.id}
              className="bg-surface border border-border rounded-lg overflow-hidden"
            >
              <button
                onClick={() => handleExpand(committee.id)}
                className="w-full text-left p-6 hover:bg-surface-muted transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-semibold text-text">{committee.name}</h3>
                    {committee.description && (
                      <p className="text-sm text-text-muted mt-1">
                        {committee.description}
                      </p>
                    )}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-sm">
                      <div>
                        <p className="text-text-muted text-xs">{t("head")}</p>
                        <p className="text-text">
                          {committee.head?.name ?? t("none")}
                        </p>
                      </div>
                      <div>
                        <p className="text-text-muted text-xs">{t("viceHead")}</p>
                        <p className="text-text">
                          {committee.viceHead?.name ?? t("none")}
                        </p>
                      </div>
                      <div>
                        <p className="text-text-muted text-xs">{t("members")}</p>
                        <p className="text-text">
                          {committee._count.members}
                        </p>
                      </div>
                      <div>
                        <p className="text-text-muted text-xs">{t("tasks")}</p>
                        <p className="text-text">
                          {committee._count.tasks}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="ml-4 mt-1 text-text-muted">
                    {expandedId === committee.id ? (
                      <ChevronUp className="w-5 h-5" />
                    ) : (
                      <ChevronDown className="w-5 h-5" />
                    )}
                  </div>
                </div>
              </button>

              {expandedId === committee.id && (
                <div className="border-t border-border px-6 py-4 bg-surface-muted">
                  {detailLoading ? (
                    <div className="flex items-center justify-center py-6">
                      <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    </div>
                  ) : detail ? (
                    <div>
                      <h4 className="text-sm font-medium text-text mb-3 flex items-center gap-2">
                        <User className="w-4 h-4" />
                        {t("membersCount", { count: detail.members.length })}
                      </h4>
                      {detail.members.length === 0 ? (
                        <p className="text-sm text-text-muted">
                          {t("noMembersYet")}
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {detail.members.map((m) => (
                            <div
                              key={m.id}
                              className="flex items-center gap-3 p-2 rounded-lg bg-surface"
                            >
                              {m.user.avatarUrl ? (
                                <img
                                  src={m.user.avatarUrl}
                                  alt=""
                                  className="w-7 h-7 rounded-full"
                                />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium text-primary">
                                  {m.user.name.charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div>
                                <p className="text-sm text-text font-medium">
                                  {m.user.name}
                                </p>
                                <p className="text-xs text-text-muted">
                                  {m.user.email}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
