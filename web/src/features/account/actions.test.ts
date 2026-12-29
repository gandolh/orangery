// @vitest-environment jsdom
import "../../testing/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setPageOwner } from "../../lib/api";
import { signOut } from "./actions";

const ENDPOINT = "https://push.example/this-phone";

afterEach(() => {
  localStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "serviceWorker");
});

/** A signed-in browser, with or without a subscription, and a server that answers each request as `answer` says. */
function browser(
  subscribed: boolean,
  answer: (method: string, request: { url: string; init: RequestInit }) => Promise<Response>,
) {
  const calls: string[] = [];
  const unsubscribe = vi.fn(async () => {
    calls.push("unsubscribe");
    return true;
  });
  const subscription = subscribed ? { endpoint: ENDPOINT, unsubscribe } : null;
  const registration = {
    scope: new URL("/", location.href).href,
    pushManager: { getSubscription: async () => subscription },
  };
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistration: async () => registration },
  });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push(`${init.method} ${url}`);
    return answer(init.method ?? "GET", { url, init });
  });
  const replace = vi.fn();
  const replaceState = vi.fn();
  vi.stubGlobal("window", { location: { replace }, history: { replaceState }, dispatchEvent: vi.fn() });
  return { calls, replace, replaceState };
}

const ok = async () => new Response(null, { status: 204 });
const never = () => new Promise<Response>(() => undefined);

const FORGET = "DELETE /orangery-api/api/push/subscriptions";
const LOGOUT = "POST /orangery-api/auth/logout";

/** The two entries a page needs to open without the server, and a count that waits. */
function remembered(): void {
  localStorage.setItem("orangery.owner", '"ana"');
  localStorage.setItem("orangery.today", "{}");
  localStorage.setItem("orangery.pending.ana", "{}");
}

const left = () => Object.keys(localStorage);

describe("signing out", () => {
  it("ends this browser's reminder while the session is still there, then leaves", async () => {
    const { calls, replace } = browser(true, ok);
    await signOut();
    expect(calls).toContain("unsubscribe");
    expect(calls.indexOf(FORGET)).toBeGreaterThanOrEqual(0);
    expect(calls.indexOf(FORGET)).toBeLessThan(calls.indexOf(LOGOUT));
    expect(replace).toHaveBeenCalledWith("/login");
  });

  it("only logs out where the reminder is off", async () => {
    const { calls, replace } = browser(false, ok);
    await signOut();
    expect(calls).toEqual([LOGOUT]);
    expect(replace).toHaveBeenCalledWith("/login");
  });

  it("waits two seconds, no longer, for a server that doesn't answer about the device", async () => {
    vi.useFakeTimers();
    const { calls, replace } = browser(true, (method) => (method === "DELETE" ? never() : ok()));
    const done = signOut();
    await vi.advanceTimersByTimeAsync(1999);
    expect(calls).toContain("unsubscribe");
    expect(calls).not.toContain(LOGOUT);
    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(calls).toContain(LOGOUT);
    expect(replace).toHaveBeenCalledWith("/login");
  });

  it("unsubscribes without a connection, and says it couldn't sign out", async () => {
    const { calls, replace } = browser(true, async () => {
      throw new TypeError("offline");
    });
    await expect(signOut()).rejects.toThrow();
    expect(calls).toContain("unsubscribe");
    expect(replace).not.toHaveBeenCalled();
  });

  it("forgets whose page to open before it asks the server anything, and keeps the counts that wait", async () => {
    remembered();
    const during: string[][] = [];
    browser(true, () => {
      during.push(left());
      return ok();
    });
    await signOut();
    expect(during).toEqual([["orangery.pending.ana"], ["orangery.pending.ana"]]);
    expect(left()).toEqual(["orangery.pending.ana"]);
  });

  it("forgets what another tab remembered meanwhile, though the server's answer is lost", async () => {
    remembered();
    browser(false, async () => {
      remembered();
      throw new TypeError("the connection was lost");
    });
    await expect(signOut()).rejects.toThrow();
    expect(left()).toEqual(["orangery.pending.ana"]);
  });
});

describe("signing out on a page that knows its owner", () => {
  const QUESTION = "GET /orangery-api/api/push/key";
  const SESSION = "GET /orangery-api/auth/session";

  // Nothing takes the name back, so this describe is the last one.
  beforeEach(() => setPageOwner("ana"));

  const refusal = (status: number, code: string) => Response.json({ error: { code, message: "No." } }, { status });
  const signedIn = (username: string) =>
    Response.json({
      user: { id: username, username, role: "admin", hasPassword: true },
      session: { origin: "local", expiresAt: Date.parse("2027-04-01T00:00:00Z") },
      ward: { enabled: false, linked: false },
    });

  /** A server whose session is `username`'s, and which refuses every request that names somebody else. */
  const sessionOf =
    (username: string) =>
    async (_: string, { url, init }: { url: string; init: RequestInit }) => {
      if (url.endsWith("/auth/session")) return signedIn(username);
      const named = new Headers(init.headers).get("x-orangery-owner");
      return named !== null && named !== username ? refusal(409, "other_account") : ok();
    };

  it("ends nothing when the session is somebody else's, and opens that person's Today", async () => {
    localStorage.setItem("orangery.owner", '"bogdan"');
    localStorage.setItem("orangery.today", "{}");
    localStorage.setItem("orangery.pending.ana", "{}");
    const { calls, replace, replaceState } = browser(true, sessionOf("bogdan"));
    await signOut();
    expect(calls).toEqual([QUESTION, SESSION]);
    expect(replaceState).toHaveBeenCalledWith(null, "", "/");
    expect(replace).not.toHaveBeenCalled();
    expect(localStorage.getItem("orangery.owner")).toBe('"bogdan"');
    expect(left().sort()).toEqual(["orangery.owner", "orangery.pending.ana", "orangery.today"]);
  });

  it("ends nothing and stays where it is when the owner is signed in again by the time it asks who it is", async () => {
    const { calls, replace, replaceState } = browser(true, async (_, { url }) =>
      url.endsWith("/auth/session") ? signedIn("ana") : refusal(409, "other_account"),
    );
    await signOut();
    expect(calls).toEqual([QUESTION, SESSION]);
    expect(replaceState).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("forgets its own owner before it asks, then ends the reminder and the session", async () => {
    remembered();
    const during: string[][] = [];
    const server = sessionOf("ana");
    const { calls, replace } = browser(true, (method, request) => {
      during.push(left());
      return server(method, request);
    });
    await signOut();
    expect(calls).toEqual([QUESTION, "unsubscribe", FORGET, LOGOUT]);
    expect(during[0]).toEqual(["orangery.pending.ana"]);
    expect(replace).toHaveBeenCalledWith("/login");
  });

  it.each([
    ["the reminder isn't set up", async () => refusal(404, "not_found")],
    ["the server is in trouble", async () => new Response("<html>", { status: 502 })],
    ["something in front of the server says 409", async () => new Response("<html>", { status: 409 })],
    [
      "the network goes",
      async () => {
        throw new TypeError("offline");
      },
    ],
  ])("goes on when %s", async (_, answer) => {
    const { calls, replace } = browser(true, (method) => (method === "GET" ? answer() : ok()));
    await signOut();
    expect(calls).toEqual([QUESTION, "unsubscribe", FORGET, LOGOUT]);
    expect(replace).toHaveBeenCalledWith("/login");
  });

  it("forgets the device of the person who pressed, though the page is somebody else's by then", async () => {
    const names: (string | null)[] = [];
    browser(true, async (method, { init }) => {
      names.push(new Headers(init.headers).get("x-orangery-owner"));
      if (method === "GET") setPageOwner("bogdan");
      return ok();
    });
    await signOut();
    // The last one is the sign-out, which goes by the session alone.
    expect(names).toEqual(["ana", "ana", null]);
  });

  it("waits two seconds, no longer, for an answer to its question", async () => {
    vi.useFakeTimers();
    const { calls, replace } = browser(true, (method, { init }) =>
      method === "GET"
        ? new Promise((_, reject) => {
            init.signal?.addEventListener("abort", () => reject(init.signal?.reason as Error));
          })
        : ok(),
    );
    const done = signOut();
    await vi.advanceTimersByTimeAsync(1999);
    expect(calls).toEqual([QUESTION]);
    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(calls).toEqual([QUESTION, "unsubscribe", FORGET, LOGOUT]);
    expect(replace).toHaveBeenCalledWith("/login");
  });

  it.each([
    ["forgets whose the reminder was once the browser has ended it", true, null],
    ["remembers whose the reminder is while the browser can't end it", false, "ana"],
  ])("%s", async (_, ends, holder) => {
    localStorage.setItem("orangery.reminder", JSON.stringify("ana"));
    const { replace } = browser(true, sessionOf("ana"));
    let subscribed = true;
    const subscription = {
      endpoint: ENDPOINT,
      unsubscribe: async () => {
        if (!ends) throw new DOMException("no", "AbortError");
        subscribed = false;
        return true;
      },
    };
    const registration = {
      scope: new URL("/", location.href).href,
      pushManager: { getSubscription: async () => (subscribed ? subscription : null) },
    };
    Object.assign(navigator.serviceWorker, { getRegistration: async () => registration });
    await signOut();
    expect(JSON.parse(localStorage.getItem("orangery.reminder") ?? "null")).toBe(holder);
    expect(replace).toHaveBeenCalledWith("/login");
  });
});
