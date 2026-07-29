-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "aiAssistantEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "communityEnabled" BOOLEAN NOT NULL DEFAULT true;
