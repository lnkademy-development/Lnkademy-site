"use client";

import Link from "next/link";
import { ArrowLeft, Bot } from "lucide-react";
import { useTranslations } from "next-intl";
import { HubAssistant } from "@/components/hub/hub-assistant";

export default function HubAssistantPage() {
  const t = useTranslations("instructorHub");

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <Link
        href="/dashboard/instructor/hub"
        className="flex items-center gap-2 text-sm text-text-muted hover:text-text mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        {t("backToHub")}
      </Link>

      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
          <Bot className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-text">{t("assistant.pageTitle")}</h1>
          <p className="text-sm text-text-muted">{t("assistant.pageSubtitle")}</p>
        </div>
      </div>

      <div className="h-[calc(100vh-18rem)] min-h-[420px]">
        <HubAssistant variant="page" defaultOpen />
      </div>
    </div>
  );
}
