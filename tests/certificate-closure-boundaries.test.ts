import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queueAdd: vi.fn(),
  queueRemove: vi.fn(),
  workerConstructor: vi.fn(),
  workerOn: vi.fn(),
  issueDiplomaCertificate: vi.fn(),
  getStringSetting: vi.fn(),
  setSetting: vi.fn(),
}));

vi.mock("bullmq", () => ({
  Queue: class {
    add(...args: unknown[]) {
      return mocks.queueAdd(...args);
    }
    remove(...args: unknown[]) {
      return mocks.queueRemove(...args);
    }
  },
  Worker: class {
    constructor(...args: unknown[]) {
      mocks.workerConstructor(...args);
    }
    on(...args: unknown[]) {
      mocks.workerOn(...args);
    }
  },
}));
vi.mock("@/lib/certificates/issue-diploma-certificate", () => ({
  issueDiplomaCertificate: mocks.issueDiplomaCertificate,
}));
vi.mock("@/lib/storage", () => ({
  storage: { getSignedUrl: vi.fn(), upload: vi.fn() },
  validateSignedUrl: vi.fn(),
}));
vi.mock("@/lib/services/settings", () => ({
  getStringSetting: mocks.getStringSetting,
  setSetting: mocks.setSetting,
}));

import { enqueueDiplomaCertificateIssuance } from "@/lib/queue";
import {
  getDiplomaCertificateIssuanceWorker,
  processDiplomaIssuanceJob,
} from "@/lib/jobs/diploma-certificate-issuance";
import {
  isBlockedLogoHost,
  resolveUrlLogoDataUrl,
} from "@/lib/certificates/logos";

function fakeResponse(options: {
  ok?: boolean;
  contentType?: string;
  body?: Buffer;
}): Response {
  const body = options.body ?? Buffer.from("png-bytes");
  return {
    ok: options.ok ?? true,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === "content-type"
          ? (options.contentType ?? "image/png")
          : null,
    },
    arrayBuffer: async () => body,
  } as unknown as Response;
}

describe("durable diploma issuance queue boundary", () => {
  beforeEach(() => {
    mocks.queueAdd.mockResolvedValue({ id: "job-1" });
    mocks.issueDiplomaCertificate.mockResolvedValue({
      issued: false,
      certificateId: "cert-1",
    });
  });

  it("uses a deterministic job id and deduplication key for duplicate events", async () => {
    await enqueueDiplomaCertificateIssuance("user-1", "diploma-1");
    await enqueueDiplomaCertificateIssuance("user-1", "diploma-1");

    expect(mocks.queueAdd).toHaveBeenCalledTimes(2);
    const [name, data, options] = mocks.queueAdd.mock.calls[0];
    expect(name).toBe("issue");
    expect(data).toEqual({ userId: "user-1", diplomaId: "diploma-1" });
    expect(options.jobId).toBe("diploma-certificate:user-1:diploma-1");
    expect(options.deduplication).toEqual({ id: options.jobId });
    expect(options.attempts).toBeGreaterThan(1);
    expect(options.backoff).toEqual({ type: "exponential", delay: 30_000 });
    expect(mocks.queueAdd.mock.calls[1][2].jobId).toBe(options.jobId);
  });

  it("processes a job idempotently and rejects malformed job data", async () => {
    const job = {
      name: "issue",
      data: { userId: "user-1", diplomaId: "diploma-1" },
    } as never;

    await processDiplomaIssuanceJob(job);
    await processDiplomaIssuanceJob(job);
    expect(mocks.issueDiplomaCertificate).toHaveBeenCalledTimes(2);

    await expect(
      processDiplomaIssuanceJob({
        name: "issue",
        data: { userId: "../user", diplomaId: "diploma-1" },
      } as never),
    ).rejects.toThrow(/INVALID_JOB_DATA/);
    expect(mocks.issueDiplomaCertificate).toHaveBeenCalledTimes(2);
  });

  it("starts a BullMQ worker for the issuance queue", () => {
    expect(getDiplomaCertificateIssuanceWorker()).not.toBeNull();
  });
});

describe("organization logo egress boundary", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks private, numeric-encoded and IPv6 hosts before fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(isBlockedLogoHost("127.0.0.1")).toBe(true);
    expect(isBlockedLogoHost("2130706433")).toBe(true);
    expect(isBlockedLogoHost("0x7f000001")).toBe(true);
    expect(isBlockedLogoHost("[::1]")).toBe(true);

    await expect(resolveUrlLogoDataUrl("https://127.0.0.1/logo.png")).resolves.toBeNull();
    await expect(resolveUrlLogoDataUrl("https://2130706433/logo.png")).resolves.toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("does not follow redirects", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValue(fakeResponse({ ok: false, contentType: "" }));

    await expect(resolveUrlLogoDataUrl("https://cdn.test/logo.png")).resolves.toBeNull();
    expect(fetchSpy).toHaveBeenCalledOnce();
    expect(fetchSpy.mock.calls[0][1]).toMatchObject({ redirect: "manual" });
  });

  it("accepts a bounded normal HTTPS PNG", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockResolvedValue(fakeResponse({ contentType: "image/png" }));

    await expect(resolveUrlLogoDataUrl("https://cdn.test/logo.png")).resolves.toMatch(
      /^data:image\/png;base64,/,
    );
  });
});
