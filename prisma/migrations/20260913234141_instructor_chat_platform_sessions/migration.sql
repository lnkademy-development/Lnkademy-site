-- AlterTable
ALTER TABLE "ChatSession" ALTER COLUMN "courseId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "UsageCounter" ALTER COLUMN "courseId" DROP NOT NULL;

-- Partial unique indexes: plain Postgres unique constraints treat NULLs as
-- distinct, so the generated @@unique([userId, courseId, botType]) would allow
-- multiple null-courseId rows. These partial indexes cap null-courseId rows at
-- one per (user, botType) for sessions and per (user, botType, date) for usage.

CREATE UNIQUE INDEX "ChatSession_user_botType_null_course_key"
  ON "ChatSession"("userId", "botType")
  WHERE "courseId" IS NULL;

CREATE UNIQUE INDEX "UsageCounter_user_botType_date_null_course_key"
  ON "UsageCounter"("userId", "botType", "date")
  WHERE "courseId" IS NULL;
