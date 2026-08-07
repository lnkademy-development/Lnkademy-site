-- AlterEnum
ALTER TYPE "HubProgressState" ADD VALUE 'SKIPPED';

-- AlterTable
ALTER TABLE "InstructorHubProgress" ADD COLUMN     "lastPingAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "skippedAt" TIMESTAMP(3),
ADD COLUMN     "watchedDurationSec" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "LearningModule" ADD COLUMN     "isExemptSkippable" BOOLEAN NOT NULL DEFAULT false;
