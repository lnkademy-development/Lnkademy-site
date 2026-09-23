-- Add Bunny.net Stream video fields to Lesson so a lesson can reference a
-- Bunny Stream video (created server-side via the Bunny Upload API) with a
-- known upload/encode status. Both nullable; existing lessons keep using
-- videoUrl (legacy local-file/signed-URL playback) untouched.
ALTER TABLE "Lesson" ADD COLUMN "bunnyVideoId" TEXT;
ALTER TABLE "Lesson" ADD COLUMN "bunnyUploadStatus" TEXT;
