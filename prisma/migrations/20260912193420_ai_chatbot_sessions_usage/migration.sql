-- CreateEnum
CREATE TYPE "TranscriptProcessingStatus" AS ENUM ('NOT_STARTED', 'QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "TranscriptSource" AS ENUM ('MANUAL', 'AUTO_EXTRACTED');

-- CreateEnum
CREATE TYPE "BotType" AS ENUM ('STUDENT', 'INSTRUCTOR');

-- CreateEnum
CREATE TYPE "ChatMessageRole" AS ENUM ('USER', 'ASSISTANT');

-- CreateEnum
CREATE TYPE "ServiceRequestMessageSender" AS ENUM ('INSTRUCTOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "AnalyticsRequestStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ServiceFormFieldType" AS ENUM ('TEXT', 'TEXTAREA', 'SELECT', 'NUMBER', 'EMAIL', 'PHONE');

-- CreateEnum
CREATE TYPE "ProviderApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "SupportRequestStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED');

-- AlterEnum
ALTER TYPE "LessonType" ADD VALUE 'PEER_REVIEW';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "WalletLedgerType" ADD VALUE 'AI_ENTITLEMENT';
ALTER TYPE "WalletLedgerType" ADD VALUE 'HUB_SERVICE';
ALTER TYPE "WalletLedgerType" ADD VALUE 'ANALYTICS_REPORT';
ALTER TYPE "WalletLedgerType" ADD VALUE 'ANALYTICS_DEEP_ANALYSIS';

-- AlterTable
ALTER TABLE "Certificate" ADD COLUMN     "organizationLogoUrl" TEXT,
ADD COLUMN     "organizationName" TEXT;

-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ALTER COLUMN "aiAssistantEnabled" SET DEFAULT false;

-- AlterTable
ALTER TABLE "DiplomaCertificate" ADD COLUMN     "organizationLogoUrl" TEXT,
ADD COLUMN     "organizationName" TEXT;

-- AlterTable
ALTER TABLE "DiscussionChannel" ADD COLUMN     "lessonId" TEXT;

-- AlterTable
ALTER TABLE "DiscussionMessage" ADD COLUMN     "lessonId" TEXT;

-- AlterTable
ALTER TABLE "InstructorProfile" ADD COLUMN     "organizationId" TEXT;

-- AlterTable
ALTER TABLE "LearningProgram" ADD COLUMN     "isCore" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Lesson" ADD COLUMN     "peerReview" JSONB;

-- AlterTable
ALTER TABLE "PartnerProfile" ADD COLUMN     "bio" TEXT,
ADD COLUMN     "keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "portfolio" JSONB;

-- AlterTable
ALTER TABLE "PartnerServiceOffer" ADD COLUMN     "cost" DECIMAL(10,2),
ADD COLUMN     "deliveryNote" TEXT,
ADD COLUMN     "description" TEXT;

-- AlterTable
ALTER TABLE "ProjectSubmission" ADD COLUMN     "lessonId" TEXT;

-- AlterTable
ALTER TABLE "RecommendationScore" ADD COLUMN     "categoryPopularity" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "ratingScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "sponsoredBoost" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "ResourceLibraryItem" ADD COLUMN     "viewCount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "RubricCriterion" ADD COLUMN     "lessonId" TEXT;

-- AlterTable
ALTER TABLE "ServiceRequest" ADD COLUMN     "costCharged" DECIMAL(10,2),
ADD COLUMN     "walletLedgerEntryId" TEXT;

-- AlterTable
ALTER TABLE "ServiceType" ADD COLUMN     "cost" DECIMAL(10,2);

-- AlterTable
ALTER TABLE "TopUpRequest" ADD COLUMN     "phoneNumber" TEXT,
ALTER COLUMN "receiptUrl" DROP NOT NULL;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "banReason" TEXT,
ADD COLUMN     "bannedAt" TIMESTAMP(3),
ADD COLUMN     "deletedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "CourseInstructor" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'co',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CourseInstructor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiplomaInstructor" (
    "id" TEXT NOT NULL,
    "diplomaId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'co',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiplomaInstructor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsRequest" (
    "id" TEXT NOT NULL,
    "instructorId" TEXT NOT NULL,
    "courseIds" JSONB NOT NULL,
    "message" TEXT NOT NULL,
    "totalPrice" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EGP',
    "walletDebitEntryId" TEXT,
    "status" "AnalyticsRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reportFileUrl" TEXT,
    "reportFileName" TEXT,
    "reviewedByUserId" TEXT,
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnalyticsRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsAccess" (
    "id" TEXT NOT NULL,
    "instructorId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'REQUEST',
    "grantedByUserId" TEXT,
    "analyticsRequestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalyticsAccess_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Organization" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "logoUrl" TEXT,
    "logoKey" TEXT,
    "websiteUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceRating" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "serviceTypeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "serviceRequestId" TEXT,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceRating_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceTypeFormField" (
    "id" TEXT NOT NULL,
    "serviceTypeId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "fieldKey" TEXT NOT NULL,
    "fieldType" "ServiceFormFieldType" NOT NULL DEFAULT 'TEXT',
    "placeholder" TEXT,
    "options" TEXT[],
    "required" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceTypeFormField_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceRequestFieldValue" (
    "id" TEXT NOT NULL,
    "serviceRequestId" TEXT NOT NULL,
    "formFieldId" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceRequestFieldValue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceRequestAdminNote" (
    "id" TEXT NOT NULL,
    "serviceRequestId" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "authorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceRequestAdminNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceRequestMessage" (
    "id" TEXT NOT NULL,
    "serviceRequestId" TEXT NOT NULL,
    "senderRole" "ServiceRequestMessageSender" NOT NULL,
    "body" TEXT NOT NULL,
    "authorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceRequestMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProviderApplication" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "ProviderApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "companyName" TEXT NOT NULL,
    "contactName" TEXT,
    "contactEmail" TEXT,
    "phone" TEXT,
    "websiteUrl" TEXT,
    "bio" TEXT,
    "categories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "serviceTypes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "portfolioUrl" TEXT,
    "notes" TEXT,
    "reviewedByUserId" TEXT,
    "reviewNote" TEXT,
    "partnerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProviderApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecordingPlace" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "phone" TEXT,
    "whatsapp" TEXT,
    "email" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "facilities" TEXT,
    "partnershipOffer" TEXT,
    "discountPercent" DECIMAL(5,2),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecordingPlace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecordingPlaceContact" (
    "id" TEXT NOT NULL,
    "recordingPlaceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecordingPlaceContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecordingPlaceFeedback" (
    "id" TEXT NOT NULL,
    "recordingPlaceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecordingPlaceFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SiteAnnouncement" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "buttonLabel" TEXT,
    "buttonLink" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "audienceType" TEXT NOT NULL DEFAULT 'all_users',
    "audienceRoles" JSONB,
    "audienceUserIds" JSONB,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteAnnouncement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "attachmentUrl" TEXT,
    "attachmentName" TEXT,
    "pageContext" TEXT,
    "status" "SupportRequestStatus" NOT NULL DEFAULT 'OPEN',
    "adminNotes" TEXT,
    "resolvedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupportRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserWarning" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "issuedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserWarning_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CourseTranscript" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "language" "CourseLanguage" NOT NULL DEFAULT 'EN',
    "transcript" TEXT NOT NULL DEFAULT '',
    "segments" JSONB,
    "processingStatus" "TranscriptProcessingStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "source" "TranscriptSource" NOT NULL DEFAULT 'MANUAL',
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseTranscript_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CourseAiEntitlement" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "purchasedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pricePaid" DECIMAL(10,2),
    "ledgerEntryId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CourseAiEntitlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiPricingRule" (
    "id" TEXT NOT NULL,
    "minHours" INTEGER NOT NULL,
    "maxHours" INTEGER,
    "price" DECIMAL(10,2) NOT NULL,
    "label" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiPricingRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiDailyUsage" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "messageCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiDailyUsage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "botType" "BotType" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "role" "ChatMessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UsageCounter" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "botType" "BotType" NOT NULL,
    "date" DATE NOT NULL,
    "dailyMessages" INTEGER NOT NULL DEFAULT 0,
    "lifetimeMessages" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UsageCounter_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CourseInstructor_courseId_idx" ON "CourseInstructor"("courseId");

-- CreateIndex
CREATE INDEX "CourseInstructor_userId_idx" ON "CourseInstructor"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CourseInstructor_courseId_userId_key" ON "CourseInstructor"("courseId", "userId");

-- CreateIndex
CREATE INDEX "DiplomaInstructor_diplomaId_idx" ON "DiplomaInstructor"("diplomaId");

-- CreateIndex
CREATE INDEX "DiplomaInstructor_userId_idx" ON "DiplomaInstructor"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "DiplomaInstructor_diplomaId_userId_key" ON "DiplomaInstructor"("diplomaId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "AnalyticsRequest_walletDebitEntryId_key" ON "AnalyticsRequest"("walletDebitEntryId");

-- CreateIndex
CREATE INDEX "AnalyticsRequest_instructorId_idx" ON "AnalyticsRequest"("instructorId");

-- CreateIndex
CREATE INDEX "AnalyticsRequest_status_idx" ON "AnalyticsRequest"("status");

-- CreateIndex
CREATE INDEX "AnalyticsAccess_instructorId_idx" ON "AnalyticsAccess"("instructorId");

-- CreateIndex
CREATE INDEX "AnalyticsAccess_courseId_idx" ON "AnalyticsAccess"("courseId");

-- CreateIndex
CREATE UNIQUE INDEX "AnalyticsAccess_instructorId_courseId_key" ON "AnalyticsAccess"("instructorId", "courseId");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_slug_key" ON "Organization"("slug");

-- CreateIndex
CREATE INDEX "Organization_isActive_idx" ON "Organization"("isActive");

-- CreateIndex
CREATE INDEX "Organization_sortOrder_idx" ON "Organization"("sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceRating_serviceRequestId_key" ON "ServiceRating"("serviceRequestId");

-- CreateIndex
CREATE INDEX "ServiceRating_partnerId_idx" ON "ServiceRating"("partnerId");

-- CreateIndex
CREATE INDEX "ServiceRating_serviceTypeId_idx" ON "ServiceRating"("serviceTypeId");

-- CreateIndex
CREATE INDEX "ServiceRating_userId_idx" ON "ServiceRating"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceRating_partnerId_serviceTypeId_userId_key" ON "ServiceRating"("partnerId", "serviceTypeId", "userId");

-- CreateIndex
CREATE INDEX "ServiceTypeFormField_serviceTypeId_idx" ON "ServiceTypeFormField"("serviceTypeId");

-- CreateIndex
CREATE INDEX "ServiceTypeFormField_isActive_idx" ON "ServiceTypeFormField"("isActive");

-- CreateIndex
CREATE INDEX "ServiceRequestFieldValue_serviceRequestId_idx" ON "ServiceRequestFieldValue"("serviceRequestId");

-- CreateIndex
CREATE INDEX "ServiceRequestFieldValue_formFieldId_idx" ON "ServiceRequestFieldValue"("formFieldId");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceRequestFieldValue_serviceRequestId_formFieldId_key" ON "ServiceRequestFieldValue"("serviceRequestId", "formFieldId");

-- CreateIndex
CREATE INDEX "ServiceRequestAdminNote_serviceRequestId_idx" ON "ServiceRequestAdminNote"("serviceRequestId");

-- CreateIndex
CREATE INDEX "ServiceRequestMessage_serviceRequestId_idx" ON "ServiceRequestMessage"("serviceRequestId");

-- CreateIndex
CREATE INDEX "ProviderApplication_userId_idx" ON "ProviderApplication"("userId");

-- CreateIndex
CREATE INDEX "ProviderApplication_status_idx" ON "ProviderApplication"("status");

-- CreateIndex
CREATE INDEX "ProviderApplication_createdAt_idx" ON "ProviderApplication"("createdAt");

-- CreateIndex
CREATE INDEX "RecordingPlace_isActive_idx" ON "RecordingPlace"("isActive");

-- CreateIndex
CREATE INDEX "RecordingPlace_sortOrder_idx" ON "RecordingPlace"("sortOrder");

-- CreateIndex
CREATE INDEX "RecordingPlaceContact_recordingPlaceId_idx" ON "RecordingPlaceContact"("recordingPlaceId");

-- CreateIndex
CREATE INDEX "RecordingPlaceContact_userId_idx" ON "RecordingPlaceContact"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "RecordingPlaceContact_recordingPlaceId_userId_key" ON "RecordingPlaceContact"("recordingPlaceId", "userId");

-- CreateIndex
CREATE INDEX "RecordingPlaceFeedback_recordingPlaceId_idx" ON "RecordingPlaceFeedback"("recordingPlaceId");

-- CreateIndex
CREATE INDEX "RecordingPlaceFeedback_userId_idx" ON "RecordingPlaceFeedback"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "RecordingPlaceFeedback_recordingPlaceId_userId_key" ON "RecordingPlaceFeedback"("recordingPlaceId", "userId");

-- CreateIndex
CREATE INDEX "SiteAnnouncement_enabled_idx" ON "SiteAnnouncement"("enabled");

-- CreateIndex
CREATE INDEX "SiteAnnouncement_startsAt_endsAt_idx" ON "SiteAnnouncement"("startsAt", "endsAt");

-- CreateIndex
CREATE INDEX "SupportRequest_status_idx" ON "SupportRequest"("status");

-- CreateIndex
CREATE INDEX "SupportRequest_category_idx" ON "SupportRequest"("category");

-- CreateIndex
CREATE INDEX "SupportRequest_userId_idx" ON "SupportRequest"("userId");

-- CreateIndex
CREATE INDEX "SupportRequest_createdAt_idx" ON "SupportRequest"("createdAt");

-- CreateIndex
CREATE INDEX "UserWarning_userId_idx" ON "UserWarning"("userId");

-- CreateIndex
CREATE INDEX "CourseTranscript_courseId_idx" ON "CourseTranscript"("courseId");

-- CreateIndex
CREATE UNIQUE INDEX "CourseTranscript_courseId_language_key" ON "CourseTranscript"("courseId", "language");

-- CreateIndex
CREATE INDEX "CourseAiEntitlement_userId_idx" ON "CourseAiEntitlement"("userId");

-- CreateIndex
CREATE INDEX "CourseAiEntitlement_courseId_idx" ON "CourseAiEntitlement"("courseId");

-- CreateIndex
CREATE UNIQUE INDEX "CourseAiEntitlement_userId_courseId_key" ON "CourseAiEntitlement"("userId", "courseId");

-- CreateIndex
CREATE INDEX "AiPricingRule_isActive_idx" ON "AiPricingRule"("isActive");

-- CreateIndex
CREATE INDEX "AiPricingRule_minHours_idx" ON "AiPricingRule"("minHours");

-- CreateIndex
CREATE INDEX "AiDailyUsage_userId_idx" ON "AiDailyUsage"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "AiDailyUsage_userId_date_key" ON "AiDailyUsage"("userId", "date");

-- CreateIndex
CREATE INDEX "ChatSession_userId_courseId_idx" ON "ChatSession"("userId", "courseId");

-- CreateIndex
CREATE INDEX "ChatSession_courseId_idx" ON "ChatSession"("courseId");

-- CreateIndex
CREATE INDEX "ChatSession_botType_idx" ON "ChatSession"("botType");

-- CreateIndex
CREATE UNIQUE INDEX "ChatSession_userId_courseId_botType_key" ON "ChatSession"("userId", "courseId", "botType");

-- CreateIndex
CREATE INDEX "ChatMessage_sessionId_createdAt_idx" ON "ChatMessage"("sessionId", "createdAt");

-- CreateIndex
CREATE INDEX "UsageCounter_userId_courseId_botType_idx" ON "UsageCounter"("userId", "courseId", "botType");

-- CreateIndex
CREATE INDEX "UsageCounter_userId_idx" ON "UsageCounter"("userId");

-- CreateIndex
CREATE INDEX "UsageCounter_courseId_idx" ON "UsageCounter"("courseId");

-- CreateIndex
CREATE UNIQUE INDEX "UsageCounter_userId_courseId_botType_date_key" ON "UsageCounter"("userId", "courseId", "botType", "date");

-- CreateIndex
CREATE INDEX "DiscussionChannel_lessonId_idx" ON "DiscussionChannel"("lessonId");

-- CreateIndex
CREATE INDEX "DiscussionMessage_lessonId_idx" ON "DiscussionMessage"("lessonId");

-- CreateIndex
CREATE INDEX "ProjectSubmission_lessonId_idx" ON "ProjectSubmission"("lessonId");

-- CreateIndex
CREATE INDEX "RubricCriterion_lessonId_idx" ON "RubricCriterion"("lessonId");

-- AddForeignKey
ALTER TABLE "CourseInstructor" ADD CONSTRAINT "CourseInstructor_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseInstructor" ADD CONSTRAINT "CourseInstructor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiplomaInstructor" ADD CONSTRAINT "DiplomaInstructor_diplomaId_fkey" FOREIGN KEY ("diplomaId") REFERENCES "Diploma"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiplomaInstructor" ADD CONSTRAINT "DiplomaInstructor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectSubmission" ADD CONSTRAINT "ProjectSubmission_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RubricCriterion" ADD CONSTRAINT "RubricCriterion_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscussionChannel" ADD CONSTRAINT "DiscussionChannel_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscussionMessage" ADD CONSTRAINT "DiscussionMessage_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstructorProfile" ADD CONSTRAINT "InstructorProfile_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsRequest" ADD CONSTRAINT "AnalyticsRequest_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsRequest" ADD CONSTRAINT "AnalyticsRequest_walletDebitEntryId_fkey" FOREIGN KEY ("walletDebitEntryId") REFERENCES "WalletLedgerEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsAccess" ADD CONSTRAINT "AnalyticsAccess_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsAccess" ADD CONSTRAINT "AnalyticsAccess_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsAccess" ADD CONSTRAINT "AnalyticsAccess_grantedByUserId_fkey" FOREIGN KEY ("grantedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsAccess" ADD CONSTRAINT "AnalyticsAccess_analyticsRequestId_fkey" FOREIGN KEY ("analyticsRequestId") REFERENCES "AnalyticsRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRating" ADD CONSTRAINT "ServiceRating_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "PartnerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRating" ADD CONSTRAINT "ServiceRating_serviceTypeId_fkey" FOREIGN KEY ("serviceTypeId") REFERENCES "ServiceType"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRating" ADD CONSTRAINT "ServiceRating_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRating" ADD CONSTRAINT "ServiceRating_serviceRequestId_fkey" FOREIGN KEY ("serviceRequestId") REFERENCES "ServiceRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceTypeFormField" ADD CONSTRAINT "ServiceTypeFormField_serviceTypeId_fkey" FOREIGN KEY ("serviceTypeId") REFERENCES "ServiceType"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequestFieldValue" ADD CONSTRAINT "ServiceRequestFieldValue_serviceRequestId_fkey" FOREIGN KEY ("serviceRequestId") REFERENCES "ServiceRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequestFieldValue" ADD CONSTRAINT "ServiceRequestFieldValue_formFieldId_fkey" FOREIGN KEY ("formFieldId") REFERENCES "ServiceTypeFormField"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequestAdminNote" ADD CONSTRAINT "ServiceRequestAdminNote_serviceRequestId_fkey" FOREIGN KEY ("serviceRequestId") REFERENCES "ServiceRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequestAdminNote" ADD CONSTRAINT "ServiceRequestAdminNote_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequestMessage" ADD CONSTRAINT "ServiceRequestMessage_serviceRequestId_fkey" FOREIGN KEY ("serviceRequestId") REFERENCES "ServiceRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequestMessage" ADD CONSTRAINT "ServiceRequestMessage_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProviderApplication" ADD CONSTRAINT "ProviderApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProviderApplication" ADD CONSTRAINT "ProviderApplication_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecordingPlaceContact" ADD CONSTRAINT "RecordingPlaceContact_recordingPlaceId_fkey" FOREIGN KEY ("recordingPlaceId") REFERENCES "RecordingPlace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecordingPlaceContact" ADD CONSTRAINT "RecordingPlaceContact_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecordingPlaceFeedback" ADD CONSTRAINT "RecordingPlaceFeedback_recordingPlaceId_fkey" FOREIGN KEY ("recordingPlaceId") REFERENCES "RecordingPlace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecordingPlaceFeedback" ADD CONSTRAINT "RecordingPlaceFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SiteAnnouncement" ADD CONSTRAINT "SiteAnnouncement_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportRequest" ADD CONSTRAINT "SupportRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserWarning" ADD CONSTRAINT "UserWarning_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserWarning" ADD CONSTRAINT "UserWarning_issuedById_fkey" FOREIGN KEY ("issuedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseTranscript" ADD CONSTRAINT "CourseTranscript_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseTranscript" ADD CONSTRAINT "CourseTranscript_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseAiEntitlement" ADD CONSTRAINT "CourseAiEntitlement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseAiEntitlement" ADD CONSTRAINT "CourseAiEntitlement_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatSession" ADD CONSTRAINT "ChatSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatSession" ADD CONSTRAINT "ChatSession_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ChatSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UsageCounter" ADD CONSTRAINT "UsageCounter_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UsageCounter" ADD CONSTRAINT "UsageCounter_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
