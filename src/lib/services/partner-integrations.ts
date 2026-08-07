import { createHmac } from "crypto";
import {
  createPartnerDeepLinkToken,
  hashPartnerDeepLinkToken,
} from "./deep-link";
import type { PartnerIntegrationMode } from "@prisma/client";

// ─── Public Contracts ──────────────────────────────────

export type IntegrationHttpResponse = {
  ok: boolean;
  status: number;
  json(): Promise<Record<string, unknown>>;
};

export type IntegrationHttpClient = (
  url: string,
  init: RequestInit,
) => Promise<IntegrationHttpResponse>;

const defaultHttpClient: IntegrationHttpClient = async (url, init) => {
  const res = await fetch(url, init);
  return {
    ok: res.ok,
    status: res.status,
    json: () => res.json() as Promise<Record<string, unknown>>,
  };
};

export interface ServiceRequestPayload {
  requestId: string;
  instructorName: string;
  instructorEmail: string;
  serviceName: string;
  partnerName: string;
  message: string | null;
}

export interface IntegrationContext {
  partner: {
    name: string;
    websiteUrl: string | null;
    apiEndpointUrl: string | null;
    apiSharedSecret: string | null;
  };
  request: {
    id: string;
    createdAt: Date;
  };
}

export interface IntegrationHandoffResult {
  ok: boolean;
  externalReferenceId?: string;
  externalStatus?: string;
  deepLink?: string;
  deepLinkExpiresAt?: Date;
  deepLinkTokenHash?: string;
  error?: string;
}

export interface PartnerIntegration {
  readonly mode: PartnerIntegrationMode;
  /** Hand the request off to the partner (push, queue, or mint a link). */
  send(payload: ServiceRequestPayload, ctx: IntegrationContext): Promise<IntegrationHandoffResult>;
  /** Optional out-of-band status lookup (API mode). */
  poll?(
    ctx: IntegrationContext,
    referenceId: string,
  ): Promise<{ externalStatus: string } | null>;
}

export const PARTNER_MODE_LABELS: Record<PartnerIntegrationMode, string> = {
  API: "API",
  MANUAL: "Manual relay",
  DEEP_LINK: "Deep link",
};

// ─── 1. API-based ───────────────────────────────────────

/**
 * Pushes the request to the partner's endpoint and captures the returned
 * reference id + status. The endpoint + (optional) shared secret come from the
 * partner profile, so pointing at a real partner API later requires zero
 * calling-code changes — only a profile update. An httpClient can be injected
 * for tests (e.g. a MockPartnerApi target).
 */
export class ApiPartnerIntegration implements PartnerIntegration {
  readonly mode = "API" as const;

  constructor(private readonly httpClient: IntegrationHttpClient = defaultHttpClient) {}

  async send(payload: ServiceRequestPayload, ctx: IntegrationContext): Promise<IntegrationHandoffResult> {
    const endpoint = ctx.partner.apiEndpointUrl?.trim();
    if (!endpoint) {
      return { ok: false, error: "NO_ENDPOINT" };
    }

    const body = JSON.stringify({
      requestId: payload.requestId,
      instructor: { name: payload.instructorName, email: payload.instructorEmail },
      service: payload.serviceName,
      partner: payload.partnerName,
      message: payload.message ?? null,
      requestedAt: ctx.request.createdAt.toISOString(),
    });

    const headers: Record<string, string> = { "content-type": "application/json" };
    if (ctx.partner.apiSharedSecret) {
      headers["x-lnkademy-signature"] = createHmac("sha256", ctx.partner.apiSharedSecret)
        .update(body)
        .digest("hex");
    }

    let res: IntegrationHttpResponse;
    try {
      res = await this.httpClient(endpoint, { method: "POST", headers, body });
    } catch {
      return { ok: false, error: "NETWORK_ERROR" };
    }

    if (!res.ok) {
      return { ok: false, error: `API_ERROR_${res.status}` };
    }

    let data: Record<string, unknown> = {};
    try {
      data = await res.json();
    } catch {
      data = {};
    }

    const referenceId = typeof data.referenceId === "string" ? data.referenceId : undefined;
    const status = typeof data.status === "string" ? data.status : "RECEIVED";
    return {
      ok: true,
      externalReferenceId: referenceId,
      externalStatus: status,
    };
  }

  /** Poll the partner's status endpoint for a previously submitted request. */
  async poll(
    ctx: IntegrationContext,
    referenceId: string,
  ): Promise<{ externalStatus: string } | null> {
    const endpoint = ctx.partner.apiEndpointUrl?.trim();
    if (!endpoint || !referenceId) return null;
    let res: IntegrationHttpResponse;
    try {
      res = await this.httpClient(`${endpoint}/status/${encodeURIComponent(referenceId)}`, {
        method: "GET",
        headers: ctx.partner.apiSharedSecret
          ? { "x-lnkademy-signature": createHmac("sha256", ctx.partner.apiSharedSecret).update(referenceId).digest("hex") }
          : {},
      });
    } catch {
      return null;
    }
    if (!res.ok) return null;
    try {
      const data = await res.json();
      const status = typeof data.status === "string" ? data.status : null;
      return status ? { externalStatus: status } : null;
    } catch {
      return null;
    }
  }
}

// ─── 2. Manual relay ────────────────────────────────────

/**
 * Queues the request for the Admin/Operations team. Nothing leaves the system
 * here — the request surfaces in the admin "manual handling needed" queue,
 * where a human relays it and then marks it handled / updates its status.
 */
export class ManualPartnerIntegration implements PartnerIntegration {
  readonly mode = "MANUAL" as const;

  async send(): Promise<IntegrationHandoffResult> {
    return { ok: true, externalStatus: "QUEUED_FOR_MANUAL_HANDLING" };
  }
}

// ─── 3. Deep link ───────────────────────────────────────

/**
 * Mints a signed, short-lived link for the partner's service page. The link
 * carries ONLY an opaque HMAC token — no instructor data in the URL. Resolving
 * it verifies the token server-side (`/api/partner-deep-link/[token]`) and only
 * then reveals the hand-off details to whoever holds the link.
 */
export class DeepLinkPartnerIntegration implements PartnerIntegration {
  readonly mode = "DEEP_LINK" as const;

  async send(payload: ServiceRequestPayload, ctx: IntegrationContext): Promise<IntegrationHandoffResult> {
    const { token, expiresAt } = createPartnerDeepLinkToken(payload.requestId);
    const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    return {
      ok: true,
      externalStatus: "LINK_MINTED",
      deepLink: `${base}/api/partner-deep-link/${token}`,
      deepLinkExpiresAt: expiresAt,
      deepLinkTokenHash: hashPartnerDeepLinkToken(token),
    };
  }
}

// ─── Factory ────────────────────────────────────────────

export interface PartnerIntegrationDeps {
  httpClient?: IntegrationHttpClient;
}

/**
 * Shared factory — the request flow and the admin "test integration" button both
 * go through here. Swapping a partner to a different connection mode is a single
 * profile update; no calling code changes.
 */
export function getPartnerIntegration(
  mode: PartnerIntegrationMode,
  deps: PartnerIntegrationDeps = {},
): PartnerIntegration {
  switch (mode) {
    case "API":
      return new ApiPartnerIntegration(deps.httpClient);
    case "DEEP_LINK":
      return new DeepLinkPartnerIntegration();
    case "MANUAL":
      return new ManualPartnerIntegration();
  }
}

// ─── Mock API target (dev / tests) ──────────────────────

/**
 * In-memory stand-in for a real partner API. Implements the same HTTP contract
 * the real endpoint will use (`POST /` -> `{ referenceId, status }`), so tests
 * and the admin test button can exercise the API path with no network.
 */
export class MockPartnerApi {
  private submissions = new Map<string, { status: string; payload: Record<string, unknown> }>();
  private seq = 0;

  readonly handler: IntegrationHttpClient = async (url, init) => {
    const method = (init.method ?? "GET").toUpperCase();

    if (method === "GET") {
      const statusMatch = url.match(/\/status\/([^/?]+)/);
      if (statusMatch) {
        const ref = decodeURIComponent(statusMatch[1]);
        const submission = this.submissions.get(ref);
        if (!submission) {
          return { ok: false, status: 404, json: async () => ({ error: "NOT_FOUND" }) };
        }
        return { ok: true, status: 200, json: async () => ({ status: submission.status }) };
      }
      return { ok: false, status: 404, json: async () => ({ error: "NOT_FOUND" }) };
    }

    let body: Record<string, unknown> = {};
    try {
      body = typeof init.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    } catch {
      body = {};
    }
    const referenceId = `MOCK-${String(++this.seq).padStart(4, "0")}`;
    this.submissions.set(referenceId, { status: "RECEIVED", payload: body });
    return {
      ok: true,
      status: 200,
      json: async () => ({ referenceId, status: "RECEIVED" }),
    };
  };

  statusOf(referenceId: string): string | null {
    return this.submissions.get(referenceId)?.status ?? null;
  }

  payloadOf(referenceId: string): Record<string, unknown> | null {
    return this.submissions.get(referenceId)?.payload ?? null;
  }

  reset(): void {
    this.submissions.clear();
    this.seq = 0;
  }
}

// ─── Payload builder ────────────────────────────────────

export function buildServiceRequestPayload(input: {
  requestId: string;
  instructorName: string;
  instructorEmail: string;
  serviceName: string;
  partnerName: string;
  message: string | null;
}): ServiceRequestPayload {
  return {
    requestId: input.requestId,
    instructorName: input.instructorName,
    instructorEmail: input.instructorEmail,
    serviceName: input.serviceName,
    partnerName: input.partnerName,
    message: input.message,
  };
}
