-- AlterTable
ALTER TYPE "CommissionScope" ADD VALUE 'AFFILIATE';

-- CreateIndex
CREATE UNIQUE INDEX "ReferralTracking_affiliateId_referredUserId_key" ON "ReferralTracking"("affiliateId", "referredUserId");
