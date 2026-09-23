import "dotenv/config";
import { getAiProvider } from "../src/lib/services/ai-provider";

/**
 * Manual, app-independent smoke test for the Gemini provider.
 * Run with: npm run test:gemini
 * Requires GEMINI_API_KEY in the environment (.env).
 */
async function main(): Promise<void> {
  const provider = getAiProvider();

  console.log(`[test-gemini] Provider resolved: ${provider.name}`);

  if (provider.name === "unconfigured") {
    console.error(
      "[test-gemini] GEMINI_API_KEY is not set. Add it to .env, then re-run."
    );
    process.exitCode = 1;
    return;
  }

  const response = await provider.chat({
    prompt: "Reply with exactly the two words: Gemini OK",
    maxOutputTokens: 64,
  });

  console.log(`[test-gemini] REPLY: ${response.text}`);
  console.log(`[test-gemini] USAGE: ${JSON.stringify(response.usage ?? null)}`);
}

main().catch((err) => {
  console.error(
    "[test-gemini] FAILED:",
    err instanceof Error ? err.message : err
  );
  process.exitCode = 1;
});