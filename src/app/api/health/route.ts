import { NextResponse } from "next/server";
import { runHealthChecks } from "@/lib/health";

/**
 * GET /api/health
 *
 * For a host health check or a load balancer. Unauthenticated by design, and it
 * exposes nothing but the verdict: no configuration, no hosts, no secrets.
 *
 *   200 ok        every dependency answered
 *   200 degraded  the app serves pages, but storage is failing (uploads will fail)
 *   503 error     database or Redis is down; this instance cannot serve traffic
 */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const report = await runHealthChecks();
  return NextResponse.json(report.body, {
    status: report.httpStatus,
    headers: {
      "cache-control": "no-store, max-age=0",
    },
  });
}
