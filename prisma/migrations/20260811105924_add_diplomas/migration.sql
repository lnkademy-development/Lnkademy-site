-- CreateEnum
CREATE TYPE "DiplomaStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "DiplomaPricingPolicy" AS ENUM ('BUNDLE_ONLY', 'BUNDLE_OR_SEPARATE');

-- AlterEnum
ALTER TYPE "CertificateTemplateType" ADD VALUE 'DIPLOMA';

-- AlterTable
ALTER TABLE "Enrollment" ADD COLUMN     "diplomaId" TEXT;

-- CreateTable
CREATE TABLE "Diploma" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "coverImageUrl" TEXT,
    "instructorId" TEXT NOT NULL,
    "price" DECIMAL(10,2),
    "pricingPolicy" "DiplomaPricingPolicy" NOT NULL DEFAULT 'BUNDLE_OR_SEPARATE',
    "status" "DiplomaStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "certificateAvailable" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Diploma_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiplomaCourse" (
    "id" TEXT NOT NULL,
    "diplomaId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiplomaCourse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiplomaCertificate" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "diplomaId" TEXT NOT NULL,
    "verificationCode" TEXT NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pdfUrl" TEXT,
    "certificateTemplateId" TEXT,

    CONSTRAINT "DiplomaCertificate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Diploma_slug_key" ON "Diploma"("slug");

-- CreateIndex
CREATE INDEX "Diploma_slug_idx" ON "Diploma"("slug");

-- CreateIndex
CREATE INDEX "Diploma_instructorId_idx" ON "Diploma"("instructorId");

-- CreateIndex
CREATE INDEX "Diploma_status_idx" ON "Diploma"("status");

-- CreateIndex
CREATE INDEX "Diploma_status_publishedAt_idx" ON "Diploma"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "DiplomaCourse_courseId_idx" ON "DiplomaCourse"("courseId");

-- CreateIndex
CREATE UNIQUE INDEX "DiplomaCourse_diplomaId_courseId_key" ON "DiplomaCourse"("diplomaId", "courseId");

-- CreateIndex
CREATE UNIQUE INDEX "DiplomaCertificate_verificationCode_key" ON "DiplomaCertificate"("verificationCode");

-- CreateIndex
CREATE INDEX "DiplomaCertificate_userId_idx" ON "DiplomaCertificate"("userId");

-- CreateIndex
CREATE INDEX "DiplomaCertificate_diplomaId_idx" ON "DiplomaCertificate"("diplomaId");

-- CreateIndex
CREATE INDEX "DiplomaCertificate_verificationCode_idx" ON "DiplomaCertificate"("verificationCode");

-- CreateIndex
CREATE UNIQUE INDEX "DiplomaCertificate_userId_diplomaId_key" ON "DiplomaCertificate"("userId", "diplomaId");

-- CreateIndex
CREATE INDEX "Enrollment_diplomaId_idx" ON "Enrollment"("diplomaId");

-- AddForeignKey
ALTER TABLE "Diploma" ADD CONSTRAINT "Diploma_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiplomaCourse" ADD CONSTRAINT "DiplomaCourse_diplomaId_fkey" FOREIGN KEY ("diplomaId") REFERENCES "Diploma"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiplomaCourse" ADD CONSTRAINT "DiplomaCourse_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiplomaCertificate" ADD CONSTRAINT "DiplomaCertificate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiplomaCertificate" ADD CONSTRAINT "DiplomaCertificate_diplomaId_fkey" FOREIGN KEY ("diplomaId") REFERENCES "Diploma"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiplomaCertificate" ADD CONSTRAINT "DiplomaCertificate_certificateTemplateId_fkey" FOREIGN KEY ("certificateTemplateId") REFERENCES "CertificateTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_diplomaId_fkey" FOREIGN KEY ("diplomaId") REFERENCES "Diploma"("id") ON DELETE SET NULL ON UPDATE CASCADE;
