/*
  Warnings:

  - You are about to drop the column `learningModuleId` on the `InstructorHubProgress` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "InstructorHubProgress" DROP CONSTRAINT "InstructorHubProgress_learningModuleId_fkey";

-- AlterTable
ALTER TABLE "InstructorHubProgress" DROP COLUMN "learningModuleId";
