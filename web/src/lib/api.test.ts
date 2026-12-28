import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest, asApiError, currentPageOwner, mayBeDone, onOtherAccount, ranOutOfTime, setPageOwner } from "./api";

const word = { safeParse: (data: unknown) => ({ success: true as const, data }) };
const count = {
  safeParse: (data: unknown) => (data === 2 ? { success: true as const, data } : { success: false as const }),
};

/** A request that fails as `fetch` does, with the signal's reason, once the signal ends it. */
const ended = (signal: AbortSignal, reject: (reason: unknown) => void) =>
  signal.addEventListener("abort", () => reject(signal.reason));

const noAnswer = (_url: string, { signal }: RequestInit) =>
  new Promise<Response>((_, reject) => ended(signal as AbortSignal, reject));

/** An answer that stops after its headers. Browsers end its body with an error of their own, not the signal's reason. */
const noBody = async (_url: string, { signal }: RequestInit) => {
  const stopped = new DOMException("The user aborted a request.", "AbortError");
  return new Response(new ReadableStream({ start: (body) => ended(signal as AbortSignal, () => body.error(stopped)) }));
};

/** Starts a request and notes how it ended, when it has. */
function request(signal?: AbortSignal) {
  const outcome: { answer?: unknown; error?: unknown } = {};
  apiRequest("/api/today", { schema: word, signal }).then(
    (answer) => (outcome.answer = answer),
    (error: unknown) => (outcome.error = error),
  );
  return outcome;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the limit on a request", () => {
  it.each([
    ["no answer at all", noAnswer],
    ["headers without a body", noBody],
  ])("ends %s after 15 seconds, as without a connection", async (_, server) => {
    vi.stubGlobal("fetch", server);
    const outcome = request();
    await vi.advanceTimersByTimeAsync(14_999);
    expect(outcome).toEqual({});
    await vi.advanceTimersByTimeAsync(1);
    expect(outcome.error).toMatchObject({
      code: "network",
      message: "Orangery can't be reached. Check your connection and try again.",
    });
  });

  it("takes an answer that comes after 11 seconds", async () => {
    vi.stubGlobal(
      "fetch",
      () => new Promise((resolve) => setTimeout(() => resolve(Response.json({ bottles: 2 })), 11_000)),
    );
    const outcome = request();
    await vi.advanceTimersByTimeAsync(11_000);
    expect(outcome.answer).toEqual({ bottles: 2 });
  });

  it.each([
    ["while the request is out", 1_000],
    ["before it starts", 0],
  ])("leaves the caller's own signal to end it %s", async (_, after) => {
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
      const signal = init.signal as AbortSignal;
      return signal.aborted ? Promise.reject(signal.reason as Error) : noAnswer(url, init);
    });
    const caller = new AbortController();
    const reason = new Error("the page was left");
    if (after === 0) caller.abort(reason);
    const outcome = request(caller.signal);
    await vi.advanceTimersByTimeAsync(after);
    if (after > 0) caller.abort(reason);
    await vi.advanceTimersByTimeAsync(0);
    expect(outcome.error).toBe(reason);
  });
});

const refusal = (status: number, code: string) => async () =>
  Response.json({ error: { code, message: "not now" } }, { status });
const html = (status: number) => async () => new Response("<html>", { status });

const failureOf = (server: () => Promise<Response>): Promise<unknown> => {
  vi.stubGlobal("fetch", server);
  return apiRequest("/api/days/2027-03-10", { method: "PUT", schema: count }).catch((error: unknown) => error);
};

describe("whether a request ran out of time", () => {
  it.each([
    ["after 15 seconds without an answer", noAnswer, true],
    ["after 15 seconds in the middle of one", noBody, true],
    ["when the network goes", async () => Promise.reject(new TypeError("offline")), false],
    ["on a 504 from something that waited itself", html(504), false],
  ])("%s", async (_, server, late) => {
    vi.stubGlobal("fetch", server);
    const outcome = request();
    await vi.advanceTimersByTimeAsync(15_000);
    expect(ranOutOfTime(asApiError(outcome.error))).toBe(late);
  });
});

describe("an answer the page can't read", () => {
  it.each([
    [
      "JSON that doesn't fit is an answer the page doesn't know",
      async () => Response.json({ bottles: 2 }),
      "unknown_answer",
    ],
    ["so is a null", async () => Response.json(null), "unknown_answer"],
    ["a page of HTML passes", html(200), "bad_response"],
    ["so does an answer cut short", async () => new Response('{"bottles":'), "bad_response"],
    ["and an empty one", async () => new Response(""), "bad_response"],
  ])("%s", async (_, server, code) => {
    expect(await failureOf(server)).toMatchObject({
      status: 200,
      code,
      message: "Orangery sent an answer this page doesn't understand. Reload it.",
    });
  });
});

describe("a failed request", () => {
  it.each([
    ["no network", async () => Promise.reject(new TypeError("offline"))],
    ["a 500", refusal(500, "internal")],
    ["a 502 page", html(502)],
    ["a 200 that can't be read", html(200)],
    ["a 200 that doesn't fit", async () => Response.json({ bottles: 2 })],
  ])("may have been done all the same after %s", async (_, server) => {
    expect(mayBeDone(asApiError(await failureOf(server)))).toBe(true);
  });

  it.each([
    ["a 429", refusal(429, "rate_limited")],
    ["a 409", refusal(409, "day_closed")],
    ["a 403 page from something in front of the server", html(403)],
    ["a 401", refusal(401, "unauthorized")],
  ])("was not done after %s", async (_, server) => {
    expect(mayBeDone(asApiError(await failureOf(server)))).toBe(false);
  });

  it("was not done after a fault of the page's own, which says to reload it", () => {
    const fault = new TypeError("undefined is not a function");
    const error = asApiError(fault);
    expect(error).toMatchObject({ message: "Something went wrong on this page. Reload it.", cause: fault });
    expect(mayBeDone(error)).toBe(false);
  });
});

describe("whose page a request comes from", () => {
  /** The name on each request that reaches the server, which refuses all of them. */
  const names: (string | null)[] = [];
  const refuses = async (_url: string, { headers }: RequestInit) => {
    names.push(new Headers(headers).get("x-orangery-owner"));
    return refusal(409, "other_account")();
  };
  const refused = () => apiRequest("/api/today", { schema: word }).catch((error: unknown) => error);

  it("is said on every request once a page is drawn, percent-encoded", async () => {
    vi.stubGlobal("fetch", refuses);
    names.length = 0;
    await refused();
    setPageOwner("Ștefan 50%");
    await refused();
    setPageOwner("ana");
    await refused();
    expect(names).toEqual([null, "%C8%98tefan%2050%25", "ana"]);
  });

  it("is the name an action was given, whoever's page it is by then", async () => {
    vi.stubGlobal("fetch", refuses);
    names.length = 0;
    const told: string[] = [];
    const stop = onOtherAccount((username) => told.push(username));
    setPageOwner("ana");
    const atTheStart = currentPageOwner();
    setPageOwner("bogdan");
    for (const owner of [atTheStart, null, undefined]) {
      await apiRequest("/api/today", { schema: word, owner }).catch((error: unknown) => error);
    }
    expect(names).toEqual(["ana", null, "bogdan"]);
    expect(told).toEqual(["ana", "bogdan"]);
    stop();
  });

  it("is told with the refusal, by the name on the request and not the page's by then", async () => {
    const told: string[] = [];
    const stop = onOtherAccount((username) => told.push(username));
    let answer: (response: Response) => void = () => undefined;
    vi.stubGlobal("fetch", () => new Promise<Response>((resolve) => (answer = resolve)));
    setPageOwner("ana");
    const first = refused();
    setPageOwner("bogdan");
    answer(await refusal(409, "other_account")());
    expect(await first).toMatchObject({ status: 409, code: "other_account" });
    expect(told).toEqual(["ana"]);

    vi.stubGlobal("fetch", refusal(409, "day_closed"));
    await refused();
    expect(told).toEqual(["ana"]);
    stop();
  });
});
