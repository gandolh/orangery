import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, it, vi } from "vitest";

const SOURCE = readFileSync(fileURLToPath(new URL("../../public/sw.js", import.meta.url)), "utf8");
const SCOPE = "https://orangery.example/orangery/";

interface FakeWindow {
  url: string;
  focused: boolean;
  focus: ReturnType<typeof vi.fn>;
  navigate: ReturnType<typeof vi.fn>;
  postMessage: ReturnType<typeof vi.fn>;
}

type Handler = (event: Record<string, unknown>) => void;

function fakeWindow(url: string, { focused = false, controlled = true } = {}): FakeWindow {
  const window: FakeWindow = {
    url,
    focused,
    focus: vi.fn(async () => window),
    navigate: vi.fn(async (to: string) => {
      if (!controlled) throw new TypeError("not controlled");
      window.url = to;
      return window;
    }),
    postMessage: vi.fn(),
  };
  return window;
}

let handlers: Map<string, Handler>;
let showNotification: ReturnType<typeof vi.fn>;
let openWindow: ReturnType<typeof vi.fn>;
let windows: FakeWindow[];

beforeEach(() => {
  handlers = new Map();
  showNotification = vi.fn(async () => undefined);
  openWindow = vi.fn(async () => null);
  windows = [];
  const self = {
    registration: { scope: SCOPE, showNotification },
    location: new URL(SCOPE),
    clients: { matchAll: vi.fn(async () => windows), openWindow, claim: vi.fn(async () => undefined) },
    skipWaiting: vi.fn(async () => undefined),
    addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
  };
  runInNewContext(SOURCE, { self, URL });
});

async function dispatch(type: string, event: Record<string, unknown>): Promise<void> {
  let pending: Promise<unknown> = Promise.resolve();
  handlers.get(type)?.({ ...event, waitUntil: (promise: Promise<unknown>) => (pending = promise) });
  await pending;
}

const pushOf = (value: unknown) => ({ data: { json: () => value } });

describe("the worker's push handler", () => {
  it("is there beside the shell's handlers", () => {
    expect([...handlers.keys()].sort()).toEqual(["activate", "fetch", "install", "notificationclick", "push"]);
  });

  it("shows the reminder, with Today as where a tap goes", async () => {
    await dispatch(
      "push",
      pushOf({
        title: "2 bottles left today",
        body: "A litre to go before midnight.",
        url: "/orangery/",
        tag: "orangery-reminder",
      }),
    );
    expect(showNotification).toHaveBeenCalledWith("2 bottles left today", {
      body: "A litre to go before midnight.",
      icon: `${SCOPE}icons/icon-192.png`,
      tag: "orangery-reminder",
      data: { url: SCOPE },
    });
  });

  it("still shows something for a push that isn't one of ours", async () => {
    for (const data of [pushOf({ hello: "there" }), { json: () => JSON.parse("not json") }, null]) {
      showNotification.mockClear();
      await dispatch("push", { data });
      expect(showNotification).toHaveBeenCalledWith("Orangery", expect.objectContaining({ data: { url: SCOPE } }));
    }
  });

  it("sends a tap meant for outside Orangery to Today", async () => {
    await dispatch("push", pushOf({ title: "x", body: "", url: "https://elsewhere.example/phish", tag: "t" }));
    expect(showNotification).toHaveBeenCalledWith("x", expect.objectContaining({ data: { url: SCOPE } }));
  });
});

describe("tapping the reminder", () => {
  const tap = (url: unknown) => {
    const close = vi.fn();
    return { close, done: dispatch("notificationclick", { notification: { close, data: { url } } }) };
  };

  it("opens Orangery when no Orangery window is open", async () => {
    windows = [fakeWindow("https://elsewhere.example/", { focused: true })];
    const { close, done } = tap(SCOPE);
    await done;
    expect(close).toHaveBeenCalled();
    expect(openWindow).toHaveBeenCalledWith(SCOPE);
  });

  it("focuses the window already on Today", async () => {
    const there = fakeWindow(SCOPE);
    const other = fakeWindow(`${SCOPE}plants`, { focused: true });
    windows = [other, there];
    await tap(SCOPE).done;
    expect(there.focus).toHaveBeenCalled();
    expect(there.navigate).not.toHaveBeenCalled();
    expect(openWindow).not.toHaveBeenCalled();
  });

  it("else brings an Orangery window forward and takes it to Today", async () => {
    const front = fakeWindow(`${SCOPE}account`, { focused: true });
    windows = [fakeWindow(`${SCOPE}plants`), front];
    await tap(SCOPE).done;
    expect(front.focus).toHaveBeenCalled();
    expect(front.navigate).toHaveBeenCalledWith(SCOPE);
    expect(openWindow).not.toHaveBeenCalled();
  });

  it("asks a window it can't move to move itself", async () => {
    const window = fakeWindow(`${SCOPE}plants`, { controlled: false });
    windows = [window];
    await tap(SCOPE).done;
    expect(window.postMessage).toHaveBeenCalledWith({ type: "orangery:open", url: SCOPE });
    expect(openWindow).not.toHaveBeenCalled();
  });

  it("opens Today for a reminder with no usable URL", async () => {
    await tap(undefined).done;
    expect(openWindow).toHaveBeenCalledWith(SCOPE);
  });
});
