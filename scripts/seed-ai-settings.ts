/**
 * Seed script: Creates the AI platform settings so they appear in admin panel.
 * Run with: npx tsx scripts/seed-ai-settings.ts
 */
import "dotenv/config";
import { db } from "../src/lib/db";

const AI_SETTINGS = [
  {
    key: "ai_enabled",
    value: "true",
    valueType: "BOOLEAN" as const,
    description:
      "Master switch for Course AI Assistant. When false, all AI features are disabled platform-wide.",
  },
  {
    key: "ai_instructor_toggle",
    value: "true",
    valueType: "BOOLEAN" as const,
    description:
      "Allow instructors to enable/disable AI assistant per course.",
  },
  {
    key: "ai_student_visible",
    value: "true",
    valueType: "BOOLEAN" as const,
    description:
      "Show AI assistant panel in the course player for eligible students.",
  },
  {
    key: "ai_provider",
    value: "",
    valueType: "STRING" as const,
    description:
      "Connected AI provider name (e.g. 'openai', 'anthropic'). Empty string = not connected.",
  },
  {
    key: "ai_daily_msg_limit",
    value: "20",
    valueType: "NUMBER" as const,
    description:
      "Maximum AI messages per user per day across all enrolled courses. Set to 0 to disable chat.",
  },
];

async function main() {
  const superAdminAssignment = await db.roleAssignment.findFirst({
    where: { role: "SUPER_ADMIN", revokedAt: null },
    select: { userId: true },
  });
  if (!superAdminAssignment) {
    throw new Error(
      "No SUPER_ADMIN user found. Create a super admin first before seeding AI settings.",
    );
  }
  const adminId = superAdminAssignment.userId;

  for (const setting of AI_SETTINGS) {
    await db.platformSetting.upsert({
      where: { key: setting.key },
      update: { updatedAt: new Date() },
      create: {
        key: setting.key,
        value: setting.value,
        valueType: setting.valueType,
        description: setting.description,
        updatedByUserId: adminId,
      },
    });
    console.log(`Upserted: ${setting.key}`);
  }

  console.log("Done. All AI settings seeded.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
