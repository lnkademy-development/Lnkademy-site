import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  applyTestDatabaseEnvironment,
  getSafeTestDatabaseUrl,
  resetTestDatabase,
  uniqueTestId,
} from "./helpers/test-database";

type Db = (typeof import("@/lib/db"))["db"];
type AuthModule = typeof import("@/lib/auth");
type ResetRoute = typeof import("@/app/api/auth/reset-password/route");
type NotificationModule = typeof import("@/lib/services/notification");

const databaseUrl = getSafeTestDatabaseUrl();
const describeDb = databaseUrl ? describe : describe.skip;

const OLD_PASSWORD = "OldPassword123!";
const NEW_PASSWORD = "NewPassword456!";

interface CapturedEmail {
  to: string;
  subject: string;
  html: string;
}

describeDb("UX-01 real PostgreSQL password reset lifecycle", () => {
  let db!: Db;
  let auth!: AuthModule["auth"];
  let resetRoute!: ResetRoute;
  let setNotificationTransport!: NotificationModule["setNotificationTransport"];
  const sent: CapturedEmail[] = [];

  beforeAll(async () => {
    if (!databaseUrl) return;
    applyTestDatabaseEnvironment(databaseUrl);
    ({ db } = await import("@/lib/db"));
    ({ auth } = await import("@/lib/auth"));
    resetRoute = await import("@/app/api/auth/reset-password/route");
    ({ setNotificationTransport } = await import("@/lib/services/notification"));
    setNotificationTransport({
      async send(payload) {
        sent.push(payload as CapturedEmail);
      },
    });
  });

  afterAll(async () => {
    if (databaseUrl) await db.$disconnect();
  });

  beforeEach(async () => {
    await resetTestDatabase(db);
    sent.length = 0;
  });

  function uniqueIp(): string {
    return `198.51.100.${Math.floor(Math.random() * 200) + 1}-${uniqueTestId("ip")}`;
  }

  async function createUser(email: string): Promise<{ id: string }> {
    const user = await db.user.create({
      data: {
        email,
        name: "Reset Test User",
        username: uniqueTestId("reset-user"),
        emailVerified: true,
      },
    });
    const context = await auth.$context;
    const password = await context.password.hash(OLD_PASSWORD);
    await db.account.create({
      data: {
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password,
      },
    });
    return user;
  }

  async function requestReset(email: string, ip = uniqueIp()) {
    return auth.api.requestPasswordReset({
      body: { email },
      headers: new Headers({
        origin: "http://localhost:3000",
        host: "localhost:3000",
        "x-forwarded-for": ip,
      }),
    });
  }

  function resetEmailFor(email: string): CapturedEmail {
    const emailPayload = sent.find(
      (item) =>
        item.to === email && /reset your lnkademy password/i.test(item.subject)
    );
    if (!emailPayload) throw new Error("Reset email was not delivered");
    return emailPayload;
  }

  function tokenFrom(emailPayload: CapturedEmail): string {
    const href = /href="([^"]+)"/.exec(emailPayload.html)?.[1];
    if (!href) throw new Error("Reset email did not contain a link");
    const decoded = href.replace(/&amp;/g, "&");
    const token = new URL(decoded).searchParams.get("token");
    if (!token) throw new Error("Reset link did not contain a token");
    return token;
  }

  async function postReset(token: string, newPassword: string, ip: string) {
    return resetRoute.POST(
      new Request("http://localhost:3000/api/auth/reset-password", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": ip,
        },
        body: JSON.stringify({ token, newPassword }),
      })
    );
  }

  it("returns an identical response for known and unknown accounts", async () => {
    const email = `${uniqueTestId("known")}@example.test`;
    await createUser(email);

    const known = await requestReset(email);
    const unknown = await requestReset(
      `${uniqueTestId("missing")}@example.test`
    );

    expect(known).toEqual(unknown);
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe(email);
    expect(sent[0].html).toMatch(/reset-password\?token=/);
    // Tokens are never placed in the subject.
    expect(sent[0].subject).not.toMatch(/token=/i);
  });

  it("accepts a valid token once, changes the password, and revokes reuse", async () => {
    const email = `${uniqueTestId("valid")}@example.test`;
    const user = await createUser(email);
    const ip = uniqueIp();

    await requestReset(email, ip);
    const token = tokenFrom(resetEmailFor(email));

    // Create a live session before the reset so session revocation is proven,
    // not just assumed from configuration.
    const beforeReset = await auth.api.signInEmail({
      body: { email, password: OLD_PASSWORD },
    });
    expect(beforeReset.user.email).toBe(email);
    expect(
      await db.session.count({ where: { userId: user.id } })
    ).toBeGreaterThan(0);

    const response = await postReset(token, NEW_PASSWORD, ip);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: true });

    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);

    const signIn = await auth.api.signInEmail({
      body: { email, password: NEW_PASSWORD },
    });
    expect(signIn.user.email).toBe(email);

    await expect(
      auth.api.signInEmail({ body: { email, password: OLD_PASSWORD } })
    ).rejects.toThrow();

    const reused = await postReset(token, "AnotherPassword789!", uniqueIp());
    expect(reused.status).toBe(400);
    await expect(reused.json()).resolves.toMatchObject({
      code: "INVALID_TOKEN",
    });

    expect(
      await db.verification.count({
        where: { identifier: `reset-password:${token}` },
      })
    ).toBe(0);
  });

  it("rejects an expired token and leaves the existing password intact", async () => {
    const email = `${uniqueTestId("expired")}@example.test`;
    const user = await createUser(email);
    const token = uniqueTestId("expired-token");
    await db.verification.create({
      data: {
        identifier: `reset-password:${token}`,
        value: user.id,
        expiresAt: new Date(Date.now() - 60_000),
      },
    });

    const response = await postReset(token, NEW_PASSWORD, uniqueIp());
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      code: "INVALID_TOKEN",
    });

    expect(
      await db.verification.count({
        where: { identifier: `reset-password:${token}` },
      })
    ).toBe(0);

    // The expired token did not change the password.
    const signIn = await auth.api.signInEmail({
      body: { email, password: OLD_PASSWORD },
    });
    expect(signIn.user.email).toBe(email);
  });

  it("rejects an unknown token without touching any account", async () => {
    const email = `${uniqueTestId("unknown-token")}@example.test`;
    await createUser(email);

    const response = await postReset(
      uniqueTestId("not-a-real-token"),
      NEW_PASSWORD,
      uniqueIp()
    );
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      code: "INVALID_TOKEN",
    });
  });

  it("rate limits repeated reset submissions from the same client", async () => {
    const ip = uniqueIp();
    for (let i = 0; i < 10; i += 1) {
      const response = await postReset(
        uniqueTestId("bad-token"),
        NEW_PASSWORD,
        ip
      );
      expect(response.status).toBe(400);
    }

    const limited = await postReset(uniqueTestId("bad-token"), NEW_PASSWORD, ip);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBeTruthy();
    await expect(limited.json()).resolves.toMatchObject({
      code: "TOO_MANY_REQUESTS",
    });
  });
});
