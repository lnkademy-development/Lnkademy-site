/**
 * Minimal liveness endpoint.
 *
 * Intentionally returns a constant body: no build id, no dependency probes, no
 * database/Redis status, no topology or version information. Load balancers and
 * uptime monitors only need to know the process is serving requests, and the
 * response must not become a reconnaissance surface.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return new Response(JSON.stringify({ status: "ok" }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}
