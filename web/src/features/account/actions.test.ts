// @vitest-environment jsdom
import "../../testing/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { signOut } from "./actions";

const ENDPOINT = "https://push.example/this-phone";

afterEach(() => {
  localStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "serviceWorker");
});

/** A signed-in browser, with or without a subscription, and a server that answers each request as `answer` says. */
function browser(subscribed: boolean, answer: (method: string) => Promise<Response>) {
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
    return answer(init.method ?? "GET");
  });
  const replace = vi.fn();
  vi.stubGlobal("window", { location: { replace } });
  return { calls, replace };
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
