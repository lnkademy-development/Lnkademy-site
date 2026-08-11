-- CreateEnum
CREATE TYPE "RubricCriterionType" AS ENUM ('NUMERIC', 'PASS_FAIL', 'TEXT');

-- CreateEnum
CREATE TYPE "PeerReviewEligibility" AS ENUM ('ANY_ENROLLED', 'CAPSTONE_SUBMITTED');

-- AlterTable
ALTER TABLE "PeerReview" ADD COLUMN     "reportReason" TEXT,
ADD COLUMN     "reportResolved" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "reported" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "reportedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "RubricCriterion" ADD COLUMN     "required" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "type" "RubricCriterionType" NOT NULL DEFAULT 'NUMERIC';

-- CreateTable
CREATE TABLE "PeerReviewConfig" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "minReviews" INTEGER NOT NULL DEFAULT 3,
    "anonymous" BOOLEAN NOT NULL DEFAULT false,
    "deadlineDays" INTEGER,
    "minFeedbackLength" INTEGER NOT NULL DEFAULT 1,
    "eligibility" "PeerReviewEligibility" NOT NULL DEFAULT 'ANY_ENROLLED',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PeerReviewConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PeerReviewAssignment" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueAt" TIMESTAMP(3),

    CONSTRAINT "PeerReviewAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PeerReviewConfig_courseId_key" ON "PeerReviewConfig"("courseId");

-- CreateIndex
CREATE INDEX "PeerReviewConfig_courseId_idx" ON "PeerReviewConfig"("courseId");

-- CreateIndex
CREATE INDEX "PeerReviewAssignment_submissionId_idx" ON "PeerReviewAssignment"("submissionId");

-- CreateIndex
CREATE INDEX "PeerReviewAssignment_reviewerId_idx" ON "PeerReviewAssignment"("reviewerId");

-- CreateIndex
CREATE UNIQUE INDEX "PeerReviewAssignment_submissionId_reviewerId_key" ON "PeerReviewAssignment"("submissionId", "reviewerId");

-- AddForeignKey
ALTER TABLE "PeerReviewConfig" ADD CONSTRAINT "PeerReviewConfig_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeerReviewAssignment" ADD CONSTRAINT "PeerReviewAssignment_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "ProjectSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeerReviewAssignment" ADD CONSTRAINT "PeerReviewAssignment_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
