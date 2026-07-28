export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Start the recommendation worker on server boot
    await import("@/lib/jobs/recommendations");
  }
}
