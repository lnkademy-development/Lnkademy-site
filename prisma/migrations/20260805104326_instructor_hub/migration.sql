-- CreateEnum
CREATE TYPE "InstructorHubTrack" AS ENUM ('BEGINNER', 'ADVANCED', 'EXEMPT');

-- CreateEnum
CREATE TYPE "LearningProgramStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "HubLessonType" AS ENUM ('VIDEO', 'TEXT', 'ATTACHMENT', 'ASSIGNMENT', 'QUIZ', 'LIVE_SESSION', 'REFLECTION');

-- CreateEnum
CREATE TYPE "HubProgressState" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "ServiceRequestStatus" AS ENUM ('PENDING', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ResourceLibraryItemType" AS ENUM ('DOCUMENT', 'VIDEO', 'LINK', 'TEMPLATE', 'TOOL');

-- AlterTable
ALTER TABLE "InstructorProfile" ADD COLUMN     "hubTrack" "InstructorHubTrack",
ADD COLUMN     "hubTrackAssignedAt" TIMESTAMP(3),
ADD COLUMN     "hubTrackAssignedById" TEXT,
ADD COLUMN     "hubTrackReason" TEXT;

-- CreateTable
CREATE TABLE "InstructorHubPolicy" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "minYearsForAdvanced" INTEGER NOT NULL DEFAULT 2,
    "priorTeachingRequiredForAdvanced" BOOLEAN NOT NULL DEFAULT true,
    "courseCreationRequiredForAdvanced" BOOLEAN NOT NULL DEFAULT true,
    "publishedCoursesForExempt" INTEGER NOT NULL DEFAULT 1,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InstructorHubPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LearningProgram" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "track" "InstructorHubTrack" NOT NULL,
    "status" "LearningProgramStatus" NOT NULL DEFAULT 'DRAFT',
    "thumbnailUrl" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LearningProgram_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LearningModule" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LearningModule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LearningLesson" (
    "id" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" "HubLessonType" NOT NULL DEFAULT 'VIDEO',
    "content" TEXT,
    "videoUrl" TEXT,
    "videoDurationSec" INTEGER,
    "externalUrl" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "LearningLesson_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InstructorHubProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "state" "HubProgressState" NOT NULL DEFAULT 'NOT_STARTED',
    "completedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "learningModuleId" TEXT,

    CONSTRAINT "InstructorHubProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartnerProfile" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "logoUrl" TEXT,
    "websiteUrl" TEXT,
    "contactName" TEXT,
    "contactEmail" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PartnerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceType" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "pricingInfo" TEXT,
    "deliveryNote" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "serviceTypeId" TEXT NOT NULL,
    "message" TEXT,
    "status" "ServiceRequestStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceRequestChangeLog" (
    "id" TEXT NOT NULL,
    "serviceRequestId" TEXT NOT NULL,
    "statusFrom" "ServiceRequestStatus",
    "statusTo" "ServiceRequestStatus" NOT NULL,
    "note" TEXT,
    "changedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceRequestChangeLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResourceLibraryCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ResourceLibraryCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResourceLibraryItem" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "categoryId" TEXT,
    "itemType" "ResourceLibraryItemType" NOT NULL DEFAULT 'DOCUMENT',
    "fileUrl" TEXT,
    "externalUrl" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResourceLibraryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResourceProgramLink" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ResourceProgramLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LearningProgram_slug_key" ON "LearningProgram"("slug");

-- CreateIndex
CREATE INDEX "LearningProgram_track_idx" ON "LearningProgram"("track");

-- CreateIndex
CREATE INDEX "LearningProgram_status_idx" ON "LearningProgram"("status");

-- CreateIndex
CREATE INDEX "LearningProgram_track_status_idx" ON "LearningProgram"("track", "status");

-- CreateIndex
CREATE INDEX "LearningModule_programId_idx" ON "LearningModule"("programId");

-- CreateIndex
CREATE INDEX "LearningLesson_moduleId_idx" ON "LearningLesson"("moduleId");

-- CreateIndex
CREATE INDEX "InstructorHubProgress_userId_programId_idx" ON "InstructorHubProgress"("userId", "programId");

-- CreateIndex
CREATE INDEX "InstructorHubProgress_programId_idx" ON "InstructorHubProgress"("programId");

-- CreateIndex
CREATE UNIQUE INDEX "InstructorHubProgress_userId_lessonId_key" ON "InstructorHubProgress"("userId", "lessonId");

-- CreateIndex
CREATE INDEX "PartnerProfile_isActive_idx" ON "PartnerProfile"("isActive");

-- CreateIndex
CREATE INDEX "ServiceType_partnerId_idx" ON "ServiceType"("partnerId");

-- CreateIndex
CREATE INDEX "ServiceType_isActive_idx" ON "ServiceType"("isActive");

-- CreateIndex
CREATE INDEX "ServiceRequest_userId_idx" ON "ServiceRequest"("userId");

-- CreateIndex
CREATE INDEX "ServiceRequest_partnerId_idx" ON "ServiceRequest"("partnerId");

-- CreateIndex
CREATE INDEX "ServiceRequest_serviceTypeId_idx" ON "ServiceRequest"("serviceTypeId");

-- CreateIndex
CREATE INDEX "ServiceRequest_status_idx" ON "ServiceRequest"("status");

-- CreateIndex
CREATE INDEX "ServiceRequestChangeLog_serviceRequestId_idx" ON "ServiceRequestChangeLog"("serviceRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "ResourceLibraryCategory_slug_key" ON "ResourceLibraryCategory"("slug");

-- CreateIndex
CREATE INDEX "ResourceLibraryCategory_slug_idx" ON "ResourceLibraryCategory"("slug");

-- CreateIndex
CREATE INDEX "ResourceLibraryItem_categoryId_idx" ON "ResourceLibraryItem"("categoryId");

-- CreateIndex
CREATE INDEX "ResourceLibraryItem_isActive_idx" ON "ResourceLibraryItem"("isActive");

-- CreateIndex
CREATE INDEX "ResourceProgramLink_programId_idx" ON "ResourceProgramLink"("programId");

-- CreateIndex
CREATE INDEX "ResourceProgramLink_itemId_idx" ON "ResourceProgramLink"("itemId");

-- CreateIndex
CREATE UNIQUE INDEX "ResourceProgramLink_programId_itemId_key" ON "ResourceProgramLink"("programId", "itemId");

-- CreateIndex
CREATE INDEX "InstructorProfile_hubTrack_idx" ON "InstructorProfile"("hubTrack");

-- AddForeignKey
ALTER TABLE "InstructorHubPolicy" ADD CONSTRAINT "InstructorHubPolicy_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningModule" ADD CONSTRAINT "LearningModule_programId_fkey" FOREIGN KEY ("programId") REFERENCES "LearningProgram"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningLesson" ADD CONSTRAINT "LearningLesson_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "LearningModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstructorHubProgress" ADD CONSTRAINT "InstructorHubProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstructorHubProgress" ADD CONSTRAINT "InstructorHubProgress_programId_fkey" FOREIGN KEY ("programId") REFERENCES "LearningProgram"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstructorHubProgress" ADD CONSTRAINT "InstructorHubProgress_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "LearningLesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstructorHubProgress" ADD CONSTRAINT "InstructorHubProgress_learningModuleId_fkey" FOREIGN KEY ("learningModuleId") REFERENCES "LearningModule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceType" ADD CONSTRAINT "ServiceType_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "PartnerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "PartnerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_serviceTypeId_fkey" FOREIGN KEY ("serviceTypeId") REFERENCES "ServiceType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequestChangeLog" ADD CONSTRAINT "ServiceRequestChangeLog_serviceRequestId_fkey" FOREIGN KEY ("serviceRequestId") REFERENCES "ServiceRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequestChangeLog" ADD CONSTRAINT "ServiceRequestChangeLog_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResourceLibraryItem" ADD CONSTRAINT "ResourceLibraryItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ResourceLibraryCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResourceProgramLink" ADD CONSTRAINT "ResourceProgramLink_programId_fkey" FOREIGN KEY ("programId") REFERENCES "LearningProgram"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResourceProgramLink" ADD CONSTRAINT "ResourceProgramLink_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ResourceLibraryItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
