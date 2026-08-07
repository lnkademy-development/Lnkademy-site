-- CreateEnum
CREATE TYPE "AmbassadorMetricType" AS ENUM ('SIGNUPS_REFERRED', 'EVENTS_HOSTED', 'COURSES_PROMOTED', 'SOCIAL_CAMPAIGNS', 'CUSTOM');

-- CreateEnum
CREATE TYPE "AdvertisingAdType" AS ENUM ('TOP_PLACEMENT', 'EMAIL_BLAST', 'BOTH');

-- CreateEnum
CREATE TYPE "AdvertisingPurchaseStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "GoalType" AS ENUM ('COMPLETE_COURSE', 'STUDY_MINUTES_WEEKLY', 'COMPLETE_LESSONS');

-- CreateEnum
CREATE TYPE "BadgeMetric" AS ENUM ('PUBLISHED_COURSES', 'TOTAL_STUDENTS', 'AVERAGE_RATING', 'TOTAL_REVIEWS', 'CERTIFIED_STUDENTS');

-- CreateEnum
CREATE TYPE "SitePageStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "EmailCampaignStatus" AS ENUM ('QUEUED', 'PROCESSING', 'SENT', 'PARTIAL', 'FAILED');

-- CreateEnum
CREATE TYPE "StudyReminderRecurrence" AS ENUM ('ONCE', 'DAILY', 'WEEKDAYS', 'WEEKLY', 'MONTHLY', 'CUSTOM');

-- CreateEnum
CREATE TYPE "StudyReminderState" AS ENUM ('ACTIVE', 'PAUSED', 'COMPLETED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "WalletLedgerType" ADD VALUE 'ADVERTISING';
ALTER TYPE "WalletLedgerType" ADD VALUE 'AFFILIATE_COMMISSION';
ALTER TYPE "WalletLedgerType" ADD VALUE 'PLATFORM_COMMISSION';

-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "certificateAvailable" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "estimatedHours" INTEGER,
ADD COLUMN     "faqs" JSONB,
ADD COLUMN     "learningOutcomes" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "prerequisites" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "targetAudience" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "RecommendationScore" ADD COLUMN     "instructorStanding" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "ReferralTracking" ADD COLUMN     "enrollmentId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "isSystem" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "LearningGoal" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "goalType" "GoalType" NOT NULL,
    "title" TEXT NOT NULL,
    "courseId" TEXT,
    "targetDate" TIMESTAMP(3),
    "targetValue" INTEGER NOT NULL DEFAULT 1,
    "currentValue" INTEGER NOT NULL DEFAULT 0,
    "isComplete" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LearningGoal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudyReminder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "courseId" TEXT,
    "title" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "scheduledFor" TIMESTAMP(3) NOT NULL,
    "timeZone" TEXT NOT NULL DEFAULT 'UTC',
    "recurrence" "StudyReminderRecurrence" NOT NULL DEFAULT 'ONCE',
    "customDays" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "endDate" TIMESTAMP(3),
    "state" "StudyReminderState" NOT NULL DEFAULT 'ACTIVE',
    "icsToken" TEXT NOT NULL,
    "lastFiredAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudyReminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AmbassadorProfile" (
    "id" TEXT NOT NULL,
    "volunteerProfileId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "institutionName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AmbassadorProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AmbassadorTarget" (
    "id" TEXT NOT NULL,
    "ambassadorId" TEXT NOT NULL,
    "metricType" "AmbassadorMetricType" NOT NULL,
    "metricTypeCustom" TEXT DEFAULT 'custom',
    "targetNumber" DOUBLE PRECISION NOT NULL,
    "currentValue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "deadline" TIMESTAMP(3),
    "label" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AmbassadorTarget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VolunteerCertificate" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "volunteerProfileId" TEXT NOT NULL,
    "committeeId" TEXT NOT NULL,
    "issuedByUserId" TEXT NOT NULL,
    "verificationCode" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pdfUrl" TEXT,

    CONSTRAINT "VolunteerCertificate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SitePage" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "blocks" JSONB NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "status" "SitePageStatus" NOT NULL DEFAULT 'DRAFT',
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "publishedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedByUserId" TEXT NOT NULL,

    CONSTRAINT "SitePage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SiteFooterConfig" (
    "id" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "groups" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedByUserId" TEXT NOT NULL,

    CONSTRAINT "SiteFooterConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NewsletterSubscriber" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "subscribedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unsubscribedAt" TIMESTAMP(3),
    "unsubscribeToken" TEXT NOT NULL,

    CONSTRAINT "NewsletterSubscriber_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailCampaign" (
    "id" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "bodyBlocks" JSONB NOT NULL,
    "segment" JSONB NOT NULL,
    "status" "EmailCampaignStatus" NOT NULL DEFAULT 'QUEUED',
    "recipientCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "queuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmailCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdvertisingPlan" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "adType" "AdvertisingAdType" NOT NULL,
    "durationDays" INTEGER NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdvertisingPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdvertisingPurchase" (
    "id" TEXT NOT NULL,
    "instructorId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "status" "AdvertisingPurchaseStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "targetingSegment" TEXT,
    "blastDispatchedAt" TIMESTAMP(3),
    "blastEmailSentCount" INTEGER NOT NULL DEFAULT 0,
    "blastEmailFailedCount" INTEGER NOT NULL DEFAULT 0,
    "reviewedByUserId" TEXT,
    "rejectionReason" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdvertisingPurchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InstructorBadge" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "metric" "BadgeMetric" NOT NULL,
    "threshold" DOUBLE PRECISION NOT NULL,
    "points" INTEGER NOT NULL,
    "icon" TEXT NOT NULL DEFAULT 'Award',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InstructorBadge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InstructorBadgeAward" (
    "id" TEXT NOT NULL,
    "instructorId" TEXT NOT NULL,
    "badgeId" TEXT NOT NULL,
    "metricValue" DOUBLE PRECISION NOT NULL,
    "awardedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InstructorBadgeAward_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommissionSettlement" (
    "id" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "instructorId" TEXT NOT NULL,
    "grossAmount" DECIMAL(10,2) NOT NULL,
    "commissionAmount" DECIMAL(10,2) NOT NULL,
    "netAmount" DECIMAL(10,2) NOT NULL,
    "ruleId" TEXT,
    "scope" TEXT,
    "instructorLedgerEntryId" TEXT,
    "platformLedgerEntryId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommissionSettlement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LearningGoal_userId_idx" ON "LearningGoal"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "StudyReminder_icsToken_key" ON "StudyReminder"("icsToken");

-- CreateIndex
CREATE INDEX "StudyReminder_userId_idx" ON "StudyReminder"("userId");

-- CreateIndex
CREATE INDEX "StudyReminder_userId_state_idx" ON "StudyReminder"("userId", "state");

-- CreateIndex
CREATE INDEX "StudyReminder_courseId_idx" ON "StudyReminder"("courseId");

-- CreateIndex
CREATE UNIQUE INDEX "AmbassadorProfile_volunteerProfileId_key" ON "AmbassadorProfile"("volunteerProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "AmbassadorProfile_userId_key" ON "AmbassadorProfile"("userId");

-- CreateIndex
CREATE INDEX "AmbassadorProfile_userId_idx" ON "AmbassadorProfile"("userId");

-- CreateIndex
CREATE INDEX "AmbassadorTarget_ambassadorId_idx" ON "AmbassadorTarget"("ambassadorId");

-- CreateIndex
CREATE UNIQUE INDEX "VolunteerCertificate_verificationCode_key" ON "VolunteerCertificate"("verificationCode");

-- CreateIndex
CREATE INDEX "VolunteerCertificate_userId_idx" ON "VolunteerCertificate"("userId");

-- CreateIndex
CREATE INDEX "VolunteerCertificate_volunteerProfileId_idx" ON "VolunteerCertificate"("volunteerProfileId");

-- CreateIndex
CREATE INDEX "VolunteerCertificate_verificationCode_idx" ON "VolunteerCertificate"("verificationCode");

-- CreateIndex
CREATE INDEX "SitePage_locale_status_idx" ON "SitePage"("locale", "status");

-- CreateIndex
CREATE UNIQUE INDEX "SitePage_locale_slug_key" ON "SitePage"("locale", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "SiteFooterConfig_locale_key" ON "SiteFooterConfig"("locale");

-- CreateIndex
CREATE UNIQUE INDEX "NewsletterSubscriber_email_key" ON "NewsletterSubscriber"("email");

-- CreateIndex
CREATE UNIQUE INDEX "NewsletterSubscriber_unsubscribeToken_key" ON "NewsletterSubscriber"("unsubscribeToken");

-- CreateIndex
CREATE INDEX "NewsletterSubscriber_unsubscribedAt_idx" ON "NewsletterSubscriber"("unsubscribedAt");

-- CreateIndex
CREATE INDEX "EmailCampaign_status_idx" ON "EmailCampaign"("status");

-- CreateIndex
CREATE INDEX "EmailCampaign_createdAt_idx" ON "EmailCampaign"("createdAt");

-- CreateIndex
CREATE INDEX "AdvertisingPlan_adType_idx" ON "AdvertisingPlan"("adType");

-- CreateIndex
CREATE INDEX "AdvertisingPlan_isActive_adType_idx" ON "AdvertisingPlan"("isActive", "adType");

-- CreateIndex
CREATE INDEX "AdvertisingPurchase_instructorId_idx" ON "AdvertisingPurchase"("instructorId");

-- CreateIndex
CREATE INDEX "AdvertisingPurchase_planId_idx" ON "AdvertisingPurchase"("planId");

-- CreateIndex
CREATE INDEX "AdvertisingPurchase_courseId_idx" ON "AdvertisingPurchase"("courseId");

-- CreateIndex
CREATE INDEX "AdvertisingPurchase_status_idx" ON "AdvertisingPurchase"("status");

-- CreateIndex
CREATE INDEX "AdvertisingPurchase_endDate_idx" ON "AdvertisingPurchase"("endDate");

-- CreateIndex
CREATE UNIQUE INDEX "InstructorBadge_key_key" ON "InstructorBadge"("key");

-- CreateIndex
CREATE INDEX "InstructorBadge_enabled_sortOrder_idx" ON "InstructorBadge"("enabled", "sortOrder");

-- CreateIndex
CREATE INDEX "InstructorBadgeAward_instructorId_idx" ON "InstructorBadgeAward"("instructorId");

-- CreateIndex
CREATE INDEX "InstructorBadgeAward_badgeId_idx" ON "InstructorBadgeAward"("badgeId");

-- CreateIndex
CREATE UNIQUE INDEX "InstructorBadgeAward_instructorId_badgeId_key" ON "InstructorBadgeAward"("instructorId", "badgeId");

-- CreateIndex
CREATE UNIQUE INDEX "CommissionSettlement_enrollmentId_key" ON "CommissionSettlement"("enrollmentId");

-- CreateIndex
CREATE INDEX "CommissionSettlement_enrollmentId_idx" ON "CommissionSettlement"("enrollmentId");

-- CreateIndex
CREATE INDEX "CommissionSettlement_instructorId_idx" ON "CommissionSettlement"("instructorId");

-- CreateIndex
CREATE INDEX "CommissionSettlement_instructorLedgerEntryId_idx" ON "CommissionSettlement"("instructorLedgerEntryId");

-- CreateIndex
CREATE INDEX "CommissionSettlement_platformLedgerEntryId_idx" ON "CommissionSettlement"("platformLedgerEntryId");

-- CreateIndex
CREATE INDEX "ReferralTracking_enrollmentId_idx" ON "ReferralTracking"("enrollmentId");

-- AddForeignKey
ALTER TABLE "LearningGoal" ADD CONSTRAINT "LearningGoal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningGoal" ADD CONSTRAINT "LearningGoal_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyReminder" ADD CONSTRAINT "StudyReminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyReminder" ADD CONSTRAINT "StudyReminder_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AmbassadorProfile" ADD CONSTRAINT "AmbassadorProfile_volunteerProfileId_fkey" FOREIGN KEY ("volunteerProfileId") REFERENCES "VolunteerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AmbassadorProfile" ADD CONSTRAINT "AmbassadorProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AmbassadorTarget" ADD CONSTRAINT "AmbassadorTarget_ambassadorId_fkey" FOREIGN KEY ("ambassadorId") REFERENCES "AmbassadorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VolunteerCertificate" ADD CONSTRAINT "VolunteerCertificate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VolunteerCertificate" ADD CONSTRAINT "VolunteerCertificate_volunteerProfileId_fkey" FOREIGN KEY ("volunteerProfileId") REFERENCES "VolunteerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VolunteerCertificate" ADD CONSTRAINT "VolunteerCertificate_committeeId_fkey" FOREIGN KEY ("committeeId") REFERENCES "Committee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VolunteerCertificate" ADD CONSTRAINT "VolunteerCertificate_issuedByUserId_fkey" FOREIGN KEY ("issuedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SitePage" ADD CONSTRAINT "SitePage_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SiteFooterConfig" ADD CONSTRAINT "SiteFooterConfig_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailCampaign" ADD CONSTRAINT "EmailCampaign_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdvertisingPurchase" ADD CONSTRAINT "AdvertisingPurchase_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdvertisingPurchase" ADD CONSTRAINT "AdvertisingPurchase_planId_fkey" FOREIGN KEY ("planId") REFERENCES "AdvertisingPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdvertisingPurchase" ADD CONSTRAINT "AdvertisingPurchase_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdvertisingPurchase" ADD CONSTRAINT "AdvertisingPurchase_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstructorBadgeAward" ADD CONSTRAINT "InstructorBadgeAward_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstructorBadgeAward" ADD CONSTRAINT "InstructorBadgeAward_badgeId_fkey" FOREIGN KEY ("badgeId") REFERENCES "InstructorBadge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionSettlement" ADD CONSTRAINT "CommissionSettlement_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "Enrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionSettlement" ADD CONSTRAINT "CommissionSettlement_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionSettlement" ADD CONSTRAINT "CommissionSettlement_instructorLedgerEntryId_fkey" FOREIGN KEY ("instructorLedgerEntryId") REFERENCES "WalletLedgerEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionSettlement" ADD CONSTRAINT "CommissionSettlement_platformLedgerEntryId_fkey" FOREIGN KEY ("platformLedgerEntryId") REFERENCES "WalletLedgerEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

