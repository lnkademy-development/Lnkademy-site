import { headers } from "next/headers";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { clientKeyFromHeaders } from "@/lib/api/client-key";

/**
 * Guard for unauthenticated pages that touch the database more than once per
 * request. Keyed on the client, because there is no account to key on, and it
 * answers a plain yes/no so the page can render a message instead of an error.
 */
export async function allowPublicRead(bucket: string): Promise<boolean> {
  const client = clientKeyFromHeaders(await headers());
  const { allowed } = await checkRateLimit(`public-read:${bucket}:${client}`, RATE_LIMITS.PUBLIC_READ);
  return allowed;
}
