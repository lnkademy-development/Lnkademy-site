-- AlterTable
ALTER TABLE "InstructorProfile" ADD COLUMN "referralToken" TEXT;

-- AlterTable
ALTER TABLE "Enrollment" ADD COLUMN "referredByUserId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "InstructorProfile_referralToken_key" ON "InstructorProfile"("referralToken");

-- AddForeignKey
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_referredByUserId_fkey" FOREIGN KEY ("referredByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
