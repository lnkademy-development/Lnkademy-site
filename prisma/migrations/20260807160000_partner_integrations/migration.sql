-- CreateEnum
CREATE TYPE "PartnerIntegrationMode" AS ENUM ('API', 'MANUAL', 'DEEP_LINK');

-- CreateEnum
CREATE TYPE "PartnerHandoffStatus" AS ENUM ('PENDING', 'HANDED_OFF', 'FAILED');

-- DropForeignKey
ALTER TABLE "ServiceType" DROP CONSTRAINT "ServiceType_partnerId_fkey";

-- DropIndex
DROP INDEX "ServiceType_partnerId_idx";

-- AlterTable
ALTER TABLE "PartnerProfile" ADD COLUMN     "apiEndpointUrl" TEXT,
ADD COLUMN     "apiSharedSecret" TEXT,
ADD COLUMN     "averageTurnaroundDays" INTEGER,
ADD COLUMN     "categoriesServed" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "contactMethods" JSONB,
ADD COLUMN     "integrationMode" "PartnerIntegrationMode" NOT NULL DEFAULT 'MANUAL',
ADD COLUMN     "logoKey" TEXT,
ADD COLUMN     "slaText" TEXT;

-- AlterTable
ALTER TABLE "ServiceRequest" ADD COLUMN     "deepLinkExpiresAt" TIMESTAMP(3),
ADD COLUMN     "deepLinkTokenHash" TEXT,
ADD COLUMN     "externalReferenceId" TEXT,
ADD COLUMN     "externalStatus" TEXT,
ADD COLUMN     "handledAt" TIMESTAMP(3),
ADD COLUMN     "handledById" TEXT,
ADD COLUMN     "handoffStatus" "PartnerHandoffStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "integrationDetail" JSONB,
ADD COLUMN     "integrationMode" "PartnerIntegrationMode" NOT NULL DEFAULT 'MANUAL';

-- CreateTable
CREATE TABLE "PartnerServiceOffer" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "serviceTypeId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PartnerServiceOffer_pkey" PRIMARY KEY ("id")
);

-- Backfill: carry the pre-existing 1:1 partner mapping into the new join table
-- BEFORE the column is dropped. Deterministic ids (md5) keep reruns stable.
INSERT INTO "PartnerServiceOffer" ("id", "partnerId", "serviceTypeId", "isActive", "sortOrder", "createdAt", "updatedAt")
SELECT md5("partnerId" || "id"), "partnerId", "id", true, 0, "createdAt", now()
FROM "ServiceType"
WHERE "partnerId" IS NOT NULL;

-- AlterTable
ALTER TABLE "ServiceType" DROP COLUMN "partnerId";

-- CreateIndex
CREATE INDEX "PartnerServiceOffer_serviceTypeId_idx" ON "PartnerServiceOffer"("serviceTypeId");

-- CreateIndex
CREATE INDEX "PartnerServiceOffer_isActive_idx" ON "PartnerServiceOffer"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "PartnerServiceOffer_partnerId_serviceTypeId_key" ON "PartnerServiceOffer"("partnerId", "serviceTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceRequest_deepLinkTokenHash_key" ON "ServiceRequest"("deepLinkTokenHash");

-- AddForeignKey
ALTER TABLE "PartnerServiceOffer" ADD CONSTRAINT "PartnerServiceOffer_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "PartnerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartnerServiceOffer" ADD CONSTRAINT "PartnerServiceOffer_serviceTypeId_fkey" FOREIGN KEY ("serviceTypeId") REFERENCES "ServiceType"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_handledById_fkey" FOREIGN KEY ("handledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
