-- CreateEnum
CREATE TYPE "CertificateTemplateType" AS ENUM ('COURSE', 'VOLUNTEER', 'HUB');

-- AlterTable
ALTER TABLE "Certificate" ADD COLUMN     "certificateTemplateId" TEXT;

-- AlterTable
ALTER TABLE "VolunteerCertificate" ADD COLUMN     "certificateTemplateId" TEXT;

-- CreateTable
CREATE TABLE "CertificateTemplate" (
    "id" TEXT NOT NULL,
    "type" "CertificateTemplateType" NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "organizationName" TEXT NOT NULL DEFAULT 'LNKADEMY',
    "title" TEXT NOT NULL DEFAULT 'Certificate of Completion',
    "recipientLabel" TEXT NOT NULL DEFAULT 'This is to certify that',
    "achievementLabel" TEXT NOT NULL DEFAULT 'has successfully completed',
    "message" TEXT,
    "accentColor" TEXT NOT NULL DEFAULT '#1a3a8f',
    "fontFamily" TEXT NOT NULL DEFAULT 'Inter',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "updatedByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CertificateTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HubCertificate" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "verificationCode" TEXT NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pdfUrl" TEXT,
    "certificateTemplateId" TEXT,

    CONSTRAINT "HubCertificate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CertificateTemplate_name_key" ON "CertificateTemplate"("name");

-- CreateIndex
CREATE INDEX "CertificateTemplate_type_idx" ON "CertificateTemplate"("type");

-- CreateIndex
CREATE INDEX "CertificateTemplate_isActive_idx" ON "CertificateTemplate"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "HubCertificate_verificationCode_key" ON "HubCertificate"("verificationCode");

-- CreateIndex
CREATE INDEX "HubCertificate_userId_idx" ON "HubCertificate"("userId");

-- CreateIndex
CREATE INDEX "HubCertificate_programId_idx" ON "HubCertificate"("programId");

-- CreateIndex
CREATE INDEX "HubCertificate_verificationCode_idx" ON "HubCertificate"("verificationCode");

-- CreateIndex
CREATE UNIQUE INDEX "HubCertificate_userId_programId_key" ON "HubCertificate"("userId", "programId");

-- AddForeignKey
ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_certificateTemplateId_fkey" FOREIGN KEY ("certificateTemplateId") REFERENCES "CertificateTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateTemplate" ADD CONSTRAINT "CertificateTemplate_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HubCertificate" ADD CONSTRAINT "HubCertificate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HubCertificate" ADD CONSTRAINT "HubCertificate_programId_fkey" FOREIGN KEY ("programId") REFERENCES "LearningProgram"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HubCertificate" ADD CONSTRAINT "HubCertificate_certificateTemplateId_fkey" FOREIGN KEY ("certificateTemplateId") REFERENCES "CertificateTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VolunteerCertificate" ADD CONSTRAINT "VolunteerCertificate_certificateTemplateId_fkey" FOREIGN KEY ("certificateTemplateId") REFERENCES "CertificateTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;
