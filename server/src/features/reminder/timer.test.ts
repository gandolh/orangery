import { afterEach, describe, expect, it, vi } from "vitest";
import { startSignedInApp, type SignedInTestApp } from "../../testing/testApp.js";
import { vapidEnv } from "../../testing/vapid.js";

const { sendNotification } = vi.hoisted(() => ({ sendNotification: vi.fn() }));
vi.mock("web-push", () => ({ default: { sendNotification } }));

const subscription = {
  endpoint: "https://fcm.googleapis.com/fcm/send/phone",
  keys: { p256dh: `B${"A".repeat(86)}`, auth: "A".repeat(22) },
};

let t: SignedInTestApp | undefined;

afterEach(async () => {
  await t?.close();
  sendNotification.mockReset();
});

describe("the app's evening tick", () => {
  it("sends one push at 20:00 to a subscribed owner with two bottles left, and no more", async () => {
    let clock = new Date("2027-03-10T19:59:00+02:00");
    sendNotification.mockResolvedValue({ statusCode: 201, body: "", headers: {} });
    t = await startSignedInApp(vapidEnv(), { now: () => clock, push: { tickMs: 10 } });
    await t.inject({ method: "PUT", url: "/api/days/2027-03-10", payload: { bottles: 2 } });
    await t.inject({ method: "PUT", url: "/api/push/subscriptions", payload: subscription });

    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(sendNotification).not.toHaveBeenCalled();

    clock = new Date("2027-03-10T20:00:00+02:00");
    await vi.waitFor(() => expect(sendNotification).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(sendNotification).toHaveBeenCalledTimes(1);
    const [, body, options] = sendNotification.mock.calls[0] ?? [];
    expect(JSON.parse(body as string)).toMatchObject({ title: "2 bottles left today" });
    expect(options).toMatchObject({ TTL: 4 * 3600, urgency: "high" });
  });

  it("doesn't run without the VAPID keys", async () => {
    t = await startSignedInApp({}, { now: () => new Date("2027-03-10T20:00:00+02:00"), push: { tickMs: 10 } });
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(sendNotification).not.toHaveBeenCalled();
  });
});
