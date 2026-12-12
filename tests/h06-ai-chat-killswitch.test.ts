import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  featureEnabled: true,
  aiEnabled: true,
  instructorToggle: true,
  studentVisible: true,
  provider: "gemini",
  dailyLimit: 20,
  usageCount: 0,
  courseEnabled: true,
  coursePrice: "500",
  courseInstructor: "owner-1",
  entitled: true,
}));

const mocks = vi.hoisted(() => ({
  courseFindUnique: vi.fn(),
  entitlementFindFirst: vi.fn(),
  usageFindUnique: vi.fn(),
  usageUpsert: vi.fn(),
}));

vi.mock("@/lib/services/feature-flags", () => ({
  isFeatureEnabled: vi.fn(async () => state.featureEnabled),
}));
vi.mock("@/lib/services/settings", () => ({
  getBooleanSetting: vi.fn(async (key: string, fallback: boolean) => {
    if (key === "ai_enabled") return state.aiEnabled;
    if (key === "ai_instructor_toggle") return state.instructorToggle;
    if (key === "ai_student_visible") return state.studentVisible;
    return fallback;
  }),
  getStringSetting: vi.fn(async () => state.provider),
  getNumberSetting: vi.fn(async () => state.dailyLimit),
}));
vi.mock("@/lib/db", () => ({
  db: {
    course: { findUnique: mocks.courseFindUnique },
    courseAiEntitlement: { findFirst: mocks.entitlementFindFirst },
    aiDailyUsage: {
      findUnique: mocks.usageFindUnique,
      upsert: mocks.usageUpsert,
    },
  },
}));

import { chatWithCourseAi } from "@/lib/services/ai";

const MESSAGES = [{ role: "user" as const, content: "Explain the lesson" }];

beforeEach(() => {
  state.featureEnabled = true;
  state.aiEnabled = true;
  state.instructorToggle = true;
  state.studentVisible = true;
  state.provider = "gemini";
  state.dailyLimit = 20;
  state.usageCount = 0;
  state.courseEnabled = true;
  state.coursePrice = "500";
  state.courseInstructor = "owner-1";
  state.entitled = true;

  mocks.courseFindUnique.mockReset();
  mocks.entitlementFindFirst.mockReset();
  mocks.usageFindUnique.mockReset();
  mocks.usageUpsert.mockReset();

  mocks.courseFindUnique.mockImplementation(async () => ({
    aiAssistantEnabled: state.courseEnabled,
    price: state.coursePrice,
    instructorId: state.courseInstructor,
  }));
  mocks.entitlementFindFirst.mockImplementation(async () =>
    state.entitled ? { id: "entitlement-1" } : null,
  );
  mocks.usageFindUnique.mockImplementation(async () =>
    state.usageCount > 0 ? { messageCount: state.usageCount } : null,
  );
  mocks.usageUpsert.mockResolvedValue({ messageCount: state.usageCount + 1 });
});

describe("H-06 chat kill switches are enforced server-side", () => {
  it("denies a course with aiAssistantEnabled=false", async () => {
    state.courseEnabled = false;
    await expect(
      chatWithCourseAi("student-1", "course-1", MESSAGES),
    ).rejects.toThrow(/FORBIDDEN: AI assistant is disabled/);
    expect(mocks.usageUpsert).not.toHaveBeenCalled();
  });

  it("denies when the platform instructor toggle is off", async () => {
    state.instructorToggle = false;
    await expect(
      chatWithCourseAi("student-1", "course-1", MESSAGES),
    ).rejects.toThrow(/FORBIDDEN: AI assistant is disabled/);
  });

  it("denies when the global feature flag is off", async () => {
    state.featureEnabled = false;
    await expect(
      chatWithCourseAi("student-1", "course-1", MESSAGES),
    ).rejects.toThrow(/FORBIDDEN: AI assistant is disabled/);
  });

  it("denies a non-owner when the student-facing switch is off", async () => {
    state.studentVisible = false;
    await expect(
      chatWithCourseAi("student-1", "course-1", MESSAGES),
    ).rejects.toThrow(/FORBIDDEN: AI assistant is not visible/);
    expect(mocks.usageUpsert).not.toHaveBeenCalled();
  });

  it("still lets the course owner use AI when the student switch is off", async () => {
    state.studentVisible = false;
    await expect(
      chatWithCourseAi("owner-1", "course-1", MESSAGES),
    ).resolves.toMatchObject({ dailyUsed: 1 });
  });

  it("denies a student without an entitlement", async () => {
    state.entitled = false;
    await expect(
      chatWithCourseAi("student-1", "course-1", MESSAGES),
    ).rejects.toThrow(/No active AI entitlement/);
    expect(mocks.usageUpsert).not.toHaveBeenCalled();
  });

  it("enforces the daily limit", async () => {
    state.usageCount = 20;
    await expect(
      chatWithCourseAi("student-1", "course-1", MESSAGES),
    ).rejects.toThrow(/DAILY_LIMIT/);
    expect(mocks.usageUpsert).not.toHaveBeenCalled();
  });

  it("serves an eligible student when every switch is on", async () => {
    await expect(
      chatWithCourseAi("student-1", "course-1", MESSAGES),
    ).resolves.toMatchObject({ dailyUsed: 1 });
    expect(mocks.usageUpsert).toHaveBeenCalledTimes(1);
  });
});
