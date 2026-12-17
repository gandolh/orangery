import { pushPayloadSchema } from "@orangery/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startSignedInApp, type SignedInTestApp } from "../../testing/testApp.js";
import { vapidEnv } from "../../testing/vapid.js";
import { PUSH_TIMEOUT_MS, PUSH_TTL_SECONDS } from "./sender.js";

const { sendNotification } = vi.hoisted(() => ({ sendNotification: vi.fn() }));
vi.mock("web-push", () => ({ default: { sendNotification } }));

const keys = { p256dh: `B${"A".repeat(86)}`, auth: "A".repeat(22) };
const subscription = (n: number) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/device-${String(n)}`,
  expirationTime: null,
  keys,
});

let t: SignedInTestApp;

afterEach(async () => {
  await t.close();
  sendNotification.mockReset();
});

describe("/api/push with no VAPID keys", () => {
  beforeEach(async () => {
    t = await startSignedInApp();
  });

  it("answers 401 without a session", async () => {
    for (const [method, url] of [
      ["GET", "/api/push/key"],
      ["PUT", "/api/push/subscriptions"],
      ["DELETE", "/api/push/subscriptions"],
      ["POST", "/api/push/test"],
    ] as const) {
      expect((await t.app.inject({ method, url })).statusCode, `${method} ${url}`).toBe(401);
    }
  });

  it("has no key, takes no subscription and sends no test, and says why", async () => {
    const key = await t.inject({ method: "GET", url: "/api/push/key" });
    expect(key.statusCode).toBe(404);
    expect(key.json()).toEqual({
      error: { code: "not_found", message: "The evening reminder isn't set up on this server." },
    });
    expect(
      (await t.inject({ method: "PUT", url: "/api/push/subscriptions", payload: subscription(1) })).statusCode,
    ).toBe(404);
    expect((await t.inject({ method: "POST", url: "/api/push/test" })).statusCode).toBe(404);
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("still lets a browser delete its subscription", async () => {
    const res = await t.inject({
      method: "DELETE",
      url: "/api/push/subscriptions",
      payload: { endpoint: subscription(1).endpoint },
    });
    expect(res.statusCode).toBe(204);
  });
});

describe("/api/push with the VAPID keys set", () => {
  let env: Record<string, string>;

  beforeEach(async () => {
    env = vapidEnv();
    t = await startSignedInApp(env);
    sendNotification.mockResolvedValue({ statusCode: 201, body: "", headers: {} });
  });

  const save = (n: number, inject = t.inject) =>
    inject({ method: "PUT", url: "/api/push/subscriptions", payload: subscription(n) });
  const test = (inject = t.inject) => inject({ method: "POST", url: "/api/push/test" });
  const sentTo = () => sendNotification.mock.calls.map(([target]) => (target as { endpoint: string }).endpoint);

  it("hands out the public key", async () => {
    const res = await t.inject({ method: "GET", url: "/api/push/key" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ publicKey: env.VAPID_PUBLIC_KEY });
  });

  it("saves a subscription and sends the test to it, at high urgency, with a tap that opens Today", async () => {
    expect((await save(1)).statusCode).toBe(204);
    const res = await test();
    expect(res.json()).toEqual({ sent: 1 });
    const [target, body, options] = sendNotification.mock.calls[0] ?? [];
    expect(target).toEqual({ endpoint: subscription(1).endpoint, keys });
    expect(pushPayloadSchema.parse(JSON.parse(body as string))).toEqual({
      title: "The evening reminder is on",
      body: "At 20:00, on a day short of four bottles, Orangery says how many are left.",
      url: "/orangery/",
      tag: "orangery-test",
    });
    expect(options).toEqual({
      vapidDetails: { subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY },
      TTL: PUSH_TTL_SECONDS,
      urgency: "high",
      timeout: PUSH_TIMEOUT_MS,
    });
  });

  it("sends to each of the owner's devices and nobody else's", async () => {
    const other = await t.signInAs("other");
    await save(1);
    await save(2);
    await save(3, other.inject);
    expect((await test()).json()).toEqual({ sent: 2 });
    expect(sentTo().sort()).toEqual([subscription(1).endpoint, subscription(2).endpoint]);
  });

  it("sends nothing once the browser turned it off", async () => {
    await save(1);
    const res = await t.inject({
      method: "DELETE",
      url: "/api/push/subscriptions",
      payload: { endpoint: subscription(1).endpoint },
    });
    expect(res.statusCode).toBe(204);
    expect((await test()).json()).toEqual({ sent: 0 });
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("deletes a subscription the push service says is gone, and keeps one that only failed", async () => {
    await save(1);
    await save(2);
    sendNotification.mockImplementation(async (target: { endpoint: string }) => {
      if (target.endpoint === subscription(1).endpoint)
        throw Object.assign(new Error("Received unexpected response code"), { statusCode: 410 });
      throw Object.assign(new Error("Received unexpected response code"), { statusCode: 500 });
    });
    expect((await test()).json()).toEqual({ sent: 0 });
    sendNotification.mockReset();
    sendNotification.mockResolvedValue({ statusCode: 201, body: "", headers: {} });
    expect((await test()).json()).toEqual({ sent: 1 });
    expect(sentTo()).toEqual([subscription(2).endpoint]);
  });

  it("refuses a subscription that isn't a push service's, and a write from another origin", async () => {
    for (const payload of [
      { ...subscription(1), endpoint: "https://10.0.0.5/push" },
      { endpoint: subscription(1).endpoint },
      { ...subscription(1), keys: { ...keys, p256dh: "short" } },
    ]) {
      const res = await t.inject({ method: "PUT", url: "/api/push/subscriptions", payload });
      expect(res.statusCode, JSON.stringify(payload)).toBe(400);
    }
    const cross = await t.inject({
      method: "PUT",
      url: "/api/push/subscriptions",
      payload: subscription(1),
      headers: { origin: "https://elsewhere.example" },
    });
    expect(cross.statusCode).toBe(403);
    expect((await test()).json()).toEqual({ sent: 0 });
  });
});
