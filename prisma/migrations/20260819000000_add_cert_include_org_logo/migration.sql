-- Add certificateIncludeOrganizationLogo toggle to Course and Diploma
ALTER TABLE "Course" ADD COLUMN "certificateIncludeOrganizationLogo" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Diploma" ADD COLUMN "certificateIncludeOrganizationLogo" BOOLEAN NOT NULL DEFAULT false;
