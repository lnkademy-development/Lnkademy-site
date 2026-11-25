import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { fetchBunnyTranscript } from "../src/lib/services/bunny-stream.ts";

/**
 * One-off: pull Bunny captions for lessons whose upload is still "processing".
 * Usage: node --env-file=.env scripts/fetch-transcripts.ts
 */
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

async function main(): Promise<void> {
  const lessons = await prisma.lesson.findMany({
    where: {
      bunnyVideoId: { not: null },
      bunnyUploadStatus: "processing",
    },
    select: { id: true, title: true, bunnyVideoId: true },
    orderBy: { id: "asc" },
  });

  console.log(`Found ${lessons.length} lesson(s) with pending Bunny transcripts.`);

  for (const lesson of lessons) {
    try {
      const transcript = await fetchBunnyTranscript(lesson.bunnyVideoId!);

      await prisma.lesson.update({
        where: { id: lesson.id },
        data: {
          ...(transcript ? { videoTranscript: transcript } : {}),
          bunnyUploadStatus: "finished",
        },
      });

      console.log(
        transcript
          ? `  ${lesson.id} (${lesson.title}): saved ${transcript.length} chars`
          : `  ${lesson.id} (${lesson.title}): no captions - marked finished`
      );
    } catch (error) {
      process.exitCode = 1;
      console.error(
        `  ${lesson.id} (${lesson.title}): FAILED - ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
