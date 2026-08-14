-- AlterEnum
ALTER TYPE "LessonType" ADD VALUE 'CODE_EXERCISE';

-- AlterTable
ALTER TABLE "Lesson" ADD COLUMN     "assignment" JSONB,
ADD COLUMN     "codeExercise" JSONB,
ADD COLUMN     "videoTranscript" TEXT;

-- AlterTable
ALTER TABLE "LessonAttachment" ADD COLUMN     "description" TEXT;
