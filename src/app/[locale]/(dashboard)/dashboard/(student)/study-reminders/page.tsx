import { getTranslations } from "next-intl/server";
import { StudyRemindersClient } from "@/components/dashboard/study-reminders-client";

export default async function StudyRemindersPage() {
  const t = await getTranslations("nav");
  return (
    <div className="p-6 max-w-5xl mx-auto">
      <StudyRemindersClient heading={t("studyReminders")} />
    </div>
  );
}
