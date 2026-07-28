-- CreateEnum
CREATE TYPE "CommissionScope" AS ENUM ('GLOBAL', 'INSTRUCTOR', 'REFERRAL');

-- CreateEnum
CREATE TYPE "PromoPurchaseStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "CommissionRule" (
    "id" TEXT NOT NULL,
    "scope" "CommissionScope" NOT NULL,
    "instructorId" TEXT,
    "rate" DECIMAL(5,4) NOT NULL,
    "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effectiveTo" TIMESTAMP(3),
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommissionRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PromoCodePricingSetting" (
    "id" TEXT NOT NULL,
    "baseFee" DECIMAL(10,2) NOT NULL DEFAULT 2,
    "perHourFee" DECIMAL(10,2) NOT NULL DEFAULT 0.5,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedByUserId" TEXT NOT NULL,

    CONSTRAINT "PromoCodePricingSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PromoCodeValidityTier" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "months" INTEGER NOT NULL,
    "multiplier" DECIMAL(5,2) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PromoCodeValidityTier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PromoCodePurchase" (
    "id" TEXT NOT NULL,
    "instructorId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "validityTierId" TEXT NOT NULL,
    "studentCount" INTEGER NOT NULL,
    "packagePrice" DECIMAL(10,2) NOT NULL,
    "status" "PromoPurchaseStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "reviewedByUserId" TEXT,
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "PromoCodePurchase_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CommissionRule_scope_idx" ON "CommissionRule"("scope");

-- CreateIndex
CREATE INDEX "CommissionRule_scope_instructorId_idx" ON "CommissionRule"("scope", "instructorId");

-- CreateIndex
CREATE INDEX "CommissionRule_effectiveFrom_idx" ON "CommissionRule"("effectiveFrom");

-- CreateIndex
CREATE INDEX "CommissionRule_effectiveTo_idx" ON "CommissionRule"("effectiveTo");

-- CreateIndex
CREATE INDEX "PromoCodeValidityTier_isActive_idx" ON "PromoCodeValidityTier"("isActive");

-- CreateIndex
CREATE INDEX "PromoCodeValidityTier_sortOrder_idx" ON "PromoCodeValidityTier"("sortOrder");

-- CreateIndex
CREATE INDEX "PromoCodePurchase_instructorId_idx" ON "PromoCodePurchase"("instructorId");

-- CreateIndex
CREATE INDEX "PromoCodePurchase_courseId_idx" ON "PromoCodePurchase"("courseId");

-- CreateIndex
CREATE INDEX "PromoCodePurchase_status_idx" ON "PromoCodePurchase"("status");

-- CreateIndex
CREATE INDEX "PromoCodePurchase_validityTierId_idx" ON "PromoCodePurchase"("validityTierId");

-- AddForeignKey
ALTER TABLE "PromoCodePurchase" ADD CONSTRAINT "PromoCodePurchase_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromoCodePurchase" ADD CONSTRAINT "PromoCodePurchase_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromoCodePurchase" ADD CONSTRAINT "PromoCodePurchase_validityTierId_fkey" FOREIGN KEY ("validityTierId") REFERENCES "PromoCodeValidityTier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromoCodePurchase" ADD CONSTRAINT "PromoCodePurchase_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
