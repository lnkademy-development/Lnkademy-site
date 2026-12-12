import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Dev mock partner API — a real HTTP server that implements the exact contract
 * the seeded QuickForge Automation partner points at
 * (`apiEndpointUrl: http://localhost:9999/api/lnkademy/handoff`). Lets the
 * running app exercise the API hand-off mode end-to-end (route + poll) with
 * zero external services.
 *
 *   POST /api/lnkademy/handoff                -> { referenceId, status }
 *   GET  /api/lnkademy/handoff/status/<ref>   -> { status }
 *
 * The shared secret is read only from `MOCK_PARTNER_SECRET`; there is no
 * default. The server refuses to start when it is unset, and the secret value
 * is never logged. The request is HMAC-signed by ApiPartnerIntegration using
 * the same shared secret (`x-lnkademy-signature`). We log mismatches but stay
 * lenient so the demo never bricks on clock/env drift.
 *
 * External status can be nudged per reference for demo purposes:
 *   curl -X POST http://localhost:9999/api/lnkademy/handoff/status/<ref> -d '{"status":"IN_PROGRESS"}'
 *
 * Run: npm run mock:partner   (then use the seeded API partner as-is)
 */

const PORT = Number(process.env.MOCK_PARTNER_PORT ?? 9999);
const configuredSecret = process.env.MOCK_PARTNER_SECRET?.trim();
if (!configuredSecret) {
  throw new Error(
    "MOCK_PARTNER_SECRET is required to start the mock partner API. " +
      "Set it explicitly; there is no default shared secret."
  );
}
const SECRET: string = configuredSecret;
const BASE_PATH = "/api/lnkademy/handoff";

const submissions = new Map<string, { status: string; payload: string }>();
let seq = 0;

function sha256Hex(input: string): string {
  return createHmac("sha256", SECRET).update(input).digest("hex");
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c as Buffer));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function send(res: ServerResponse, status: number, data: Record<string, unknown>): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(data));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const method = (req.method ?? "GET").toUpperCase();
  const base = BASE_PATH;

  try {
    // POST /api/lnkademy/handoff           — accept a new hand-off
    if (method === "POST" && url.pathname === base) {
      const body = await readBody(req);
      const sig = req.headers["x-lnkademy-signature"];
      if (sig) {
        const expected = sha256Hex(body);
        const presented = Buffer.from(String(sig));
        const matches =
          presented.length === expected.length && timingSafeEqual(presented, Buffer.from(expected));
        if (!matches) console.warn("[mock-partner] signature mismatch for incoming hand-off");
      } else {
        console.warn("[mock-partner] hand-off received without x-lnkademy-signature");
      }
      const referenceId = `MOCK-${String(++seq).padStart(4, "0")}`;
      submissions.set(referenceId, { status: "RECEIVED", payload: body });
      console.log(`[mock-partner] accepted hand-off → ${referenceId} (RECEIVED)`);
      return send(res, 200, { referenceId, status: "RECEIVED" });
    }

    // GET /api/lnkademy/handoff/status/<ref> — poll a submitted request
    const statusMatch = url.pathname.match(new RegExp(`^${base}/status/([^/]+)$`));
    if (method === "GET" && statusMatch) {
      const ref = decodeURIComponent(statusMatch[1]);
      const submission = submissions.get(ref);
      if (!submission) return send(res, 404, { error: "NOT_FOUND" });
      return send(res, 200, { status: submission.status });
    }

    // POST /api/lnkademy/handoff/status/<ref> — manually nudge external status
    const nudgeMatch = url.pathname.match(new RegExp(`^${base}/status/([^/]+)$`));
    if (method === "POST" && nudgeMatch) {
      const ref = decodeURIComponent(nudgeMatch[1]);
      const submission = submissions.get(ref);
      if (!submission) return send(res, 404, { error: "NOT_FOUND" });
      const body = await readBody(req);
      const next = (JSON.parse(body || "{}") as { status?: string }).status;
      if (!next) return send(res, 400, { error: "STATUS_REQUIRED" });
      submission.status = next;
      console.log(`[mock-partner] ${ref} → ${next}`);
      return send(res, 200, { status: next });
    }

    return send(res, 404, { error: "NOT_FOUND" });
  } catch (e) {
    console.error("[mock-partner] error:", e);
    return send(res, 500, { error: "INTERNAL_ERROR" });
  }
});

server.listen(PORT, () => {
  console.log(`[mock-partner] listening on http://localhost:${PORT}${BASE_PATH}`);
});
