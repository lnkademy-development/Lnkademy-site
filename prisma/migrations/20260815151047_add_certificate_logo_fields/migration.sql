-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "certificateIncludeInstructorLogo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "certificateLogoKey" TEXT;

-- AlterTable
ALTER TABLE "Diploma" ADD COLUMN     "certificateIncludeInstructorLogo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "certificateLogoKey" TEXT;
