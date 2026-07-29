-- AlterTable
ALTER TABLE "PromoCodePurchase" ADD COLUMN     "activatedCode" TEXT,
ADD COLUMN     "courseHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "proposedCode" TEXT;
