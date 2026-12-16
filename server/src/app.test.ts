import { afterEach, describe, expect, it } from "vitest";
import { startSignedInApp, startTestApp, type TestApp } from "./testing/testApp.js";

let t: TestApp | undefined;
afterEach(async () => {
  await t?.close();
  t = undefined;
});

describe("the app", () => {
  it("answers the health check with and without the API prefix", async () => {
    t = await startTestApp();
    for (const url of ["/api/health", "/orangery-api/api/health"]) {
      const res = await t.app.inject({ method: "GET", url });
      expect({ url, status: res.statusCode, body: res.json<unknown>() }).toEqual({
        url,
        status: 200,
        body: { status: "ok" },
      });
    }
  });

  it("answers a guarded route without a session with a 401 in the contract's shape, prefixed or not", async () => {
    t = await startTestApp();
    for (const url of ["/api/anything", "/orangery-api/api/anything"]) {
      const res = await t.app.inject({ method: "GET", url });
      expect(res.statusCode).toBe(401);
      expect(res.json()).toEqual({ error: "unauthorized" });
    }
  });

  it("signs in through the prefix too, as the browser does", async () => {
    t = await startTestApp();
    await t.createUser();
    const res = await t.app.inject({ method: "POST", url: "/orangery-api/auth/login", payload: t.owner });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ user: { username: "owner" } });
  });

  it("answers an unknown route in the error shape, once signed in", async () => {
    const app = await startSignedInApp();
    t = app;
    const res = await app.inject({ method: "GET", url: "/api/nothing" });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: "not_found", message: "There is no such route." } });
  });

  it("refuses to start on a bad environment", async () => {
    await expect(startTestApp({ PORT: "70000" })).rejects.toThrow("PORT");
  });
});
