import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "./api";

const word = { safeParse: (data: unknown) => ({ success: true as const, data }) };

/** A request that fails as `fetch` does, with the signal's reason, once the signal ends it. */
const ended = (signal: AbortSignal, reject: (reason: unknown) => void) =>
  signal.addEventListener("abort", () => reject(signal.reason));

const noAnswer = (_url: string, { signal }: RequestInit) =>
  new Promise<Response>((_, reject) => ended(signal as AbortSignal, reject));

const noBody = async (_url: string, { signal }: RequestInit) =>
  new Response(new ReadableStream({ start: (body) => ended(signal as AbortSignal, (why) => body.error(why)) }));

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
