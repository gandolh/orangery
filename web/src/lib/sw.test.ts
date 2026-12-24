import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SOURCE = readFileSync(fileURLToPath(new URL("../../public/sw.js", import.meta.url)), "utf8");
const SCOPE = "https://orangery.example/orangery/";
/** The worker's clock, stopped. */
const NOW = Date.parse("2027-03-10T18:00:00Z");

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

/** What the host answers for a URL: a response, a failure or nothing ever. */
type Reply = () => Response | Promise<Response>;

let host: Map<string, Reply>;
let kept: Map<string, Map<string, Response>>;

const file = (body: string, type = "text/javascript", headers: Record<string, string> = {}): Reply => {
  return () => new Response(body, { headers: { "content-type": type, ...headers } });
};
const html = (body: string) => file(body, "text/html; charset=utf-8");
const down: Reply = () => Promise.reject(new TypeError("Failed to fetch"));
const badGateway: Reply = () => new Response("502 Bad Gateway", { status: 502 });
const silent: Reply = () => new Promise<Response>(() => undefined);

const urlOf = (request: string | { url: string }) => (typeof request === "string" ? request : request.url);
const answerFor = async (request: string | { url: string }) => (host.get(urlOf(request)) ?? down)();

/** The part of the Cache API the worker uses. As in a browser, a "Vary" answer is missed without ignoreVary. */
function openCache(name: string) {
  const entries = kept.get(name) ?? new Map<string, Response>();
  kept.set(name, entries);
  const put = async (request: string | { url: string }, response: Response) => {
    const body = await response.arrayBuffer();
    entries.set(urlOf(request), new Response(body, response));
  };
  return {
    put,
    match: async (request: string | { url: string }, options?: { ignoreVary?: boolean }) => {
      const found = entries.get(urlOf(request));
      if (found === undefined || (found.headers.has("vary") && options?.ignoreVary !== true)) return undefined;
      return found.clone();
    },
    addAll: async (urls: string[]) => {
      for (const url of urls) await put(url, await answerFor(url));
    },
    keys: async () => [...entries.keys()].map((url) => ({ url })),
    delete: async (request: { url: string }) => entries.delete(request.url),
  };
}

const caches = {
  open: async (name: string) => openCache(name),
  match: async (request: string | { url: string }, options?: { ignoreVary?: boolean }) => {
    for (const name of kept.keys()) {
      const found = await openCache(name).match(request, options);
      if (found !== undefined) return found;
    }
    return undefined;
  },
};

beforeEach(() => {
  handlers = new Map();
  showNotification = vi.fn(async () => undefined);
  openWindow = vi.fn(async () => null);
  windows = [];
  host = new Map();
  kept = new Map();
  const self = {
    registration: { scope: SCOPE, showNotification },
    location: new URL(SCOPE),
    clients: { matchAll: vi.fn(async () => windows), openWindow, claim: vi.fn(async () => undefined) },
    skipWaiting: vi.fn(async () => undefined),
    addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
    setTimeout: (run: () => void, ms: number) => setTimeout(run, ms),
  };
  runInNewContext(SOURCE, { self, URL, caches, fetch: answerFor, Response, Date: { now: () => NOW } });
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

  it("shows the reminder, with Today as where a tap goes and when it came", async () => {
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
      data: { url: SCOPE, at: NOW },
    });
  });

  it("still shows something for a push that isn't one of ours", async () => {
    for (const data of [pushOf({ hello: "there" }), { json: () => JSON.parse("not json") }, null]) {
      showNotification.mockClear();
      await dispatch("push", { data });
      expect(showNotification).toHaveBeenCalledWith(
        "Orangery",
        expect.objectContaining({ data: { url: SCOPE, at: NOW } }),
      );
    }
  });

  it("sends a tap meant for outside Orangery to Today", async () => {
    await dispatch("push", pushOf({ title: "x", body: "", url: "https://elsewhere.example/phish", tag: "t" }));
    expect(showNotification).toHaveBeenCalledWith("x", expect.objectContaining({ data: { url: SCOPE, at: NOW } }));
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

/** Puts a build on the host: the page and the script and style it names. */
function deploy(version: string): void {
  host.set(
    SCOPE,
    html(
      `<link href="/orangery/assets/${version}.css"><script src="/orangery/assets/${version}.js"></script>${version}`,
    ),
  );
  host.set(`${SCOPE}assets/${version}.js`, file(`script ${version}`));
  host.set(`${SCOPE}assets/${version}.css`, file(`style ${version}`, "text/css"));
  for (const name of ["manifest.webmanifest", "icon.svg", "icons/icon-192.png"]) host.set(SCOPE + name, file(name));
  for (const name of ["icons/icon-512.png", "icons/maskable-512.png"]) host.set(SCOPE + name, file(name));
}

/** A request the page makes of the worker: its answer, and what the worker does behind it. */
function ask(url: string, mode = "no-cors") {
  const behind: Promise<unknown>[] = [];
  let answer: Promise<Response> | undefined;
  handlers.get("fetch")?.({
    request: { url, mode, method: "GET" },
    respondWith: (promise: Promise<Response>) => (answer = promise),
    waitUntil: (promise: Promise<unknown>) => behind.push(promise),
  });
  if (answer === undefined) throw new Error(`the worker left ${url} to the browser`);
  return { answer, behind: Promise.all(behind) };
}

/** Opens Orangery and reads what came, once the worker is done with it. */
async function visit(): Promise<string> {
  const { answer, behind } = ask(SCOPE, "navigate");
  const text = await (await answer).text();
  await behind;
  return text;
}

const read = async (path: string) => (await ask(SCOPE + path).answer).text();

/** The kept page and every file it names, as they open without a signal. */
async function openedOffline(): Promise<string[]> {
  const hosted = host;
  host = new Map();
  const page = await visit();
  const names = [...page.matchAll(/assets\/[\w.]+/g)].map((match) => match[0]);
  const files = await Promise.all(names.map(read));
  host = hosted;
  return [page.replace(/<.*>/, ""), ...files];
}

const WHOLE_OLD = ["one", "style one", "script one"];
const WHOLE_NEW = ["two", "style two", "script two"];

describe("the kept shell", () => {
  beforeEach(async () => {
    deploy("one");
    await dispatch("install", {});
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens whole without a signal after the install", async () => {
    expect(await openedOffline()).toEqual(WHOLE_OLD);
  });

  it("takes a new build and drops the old one's files", async () => {
    deploy("two");
    expect(await visit()).toContain("two");
    expect(await openedOffline()).toEqual(WHOLE_NEW);
    expect([...(kept.get("orangery-shell-v1")?.keys() ?? [])]).not.toContain(`${SCOPE}assets/one.js`);
  });

  it.each([
    ["the script's download is cut off", "assets/two.js", down],
    ["the style's download is cut off", "assets/two.css", down],
    ["the host answers with the page for the script", "assets/two.js", html("<p>page")],
    ["the host doesn't have the style", "assets/two.css", badGateway],
  ])("stays whole and old when %s", async (_, path, reply) => {
    deploy("two");
    host.set(SCOPE + path, reply);
    await visit();
    expect(await openedOffline()).toEqual(WHOLE_OLD);
  });

  it("opens when the host answers 502", async () => {
    host.set(SCOPE, badGateway);
    expect(await visit()).toContain("one");
  });

  it("opens after 4 seconds of silence", async () => {
    vi.useFakeTimers();
    host.set(SCOPE, silent);
    let text: string | undefined;
    void ask(SCOPE, "navigate")
      .answer.then((response) => response.text())
      .then((body) => (text = body));
    await vi.advanceTimersByTimeAsync(3_999);
    expect(text).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    await vi.waitFor(() => expect(text).toContain("one"));
  });

  it("is renewed by an answer that came too late to be shown", async () => {
    vi.useFakeTimers();
    deploy("two");
    const page = host.get(SCOPE) as Reply;
    host.set(SCOPE, () => new Promise((resolve) => setTimeout(() => resolve(page()), 9_000)));
    const { answer, behind } = ask(SCOPE, "navigate");
    await vi.advanceTimersByTimeAsync(4_000);
    expect(await (await answer).text()).toContain("one");
    await vi.advanceTimersByTimeAsync(5_000);
    await behind;
    vi.useRealTimers();
    expect(await openedOffline()).toEqual(WHOLE_NEW);
  });

  it("doesn't keep the page that stands in for a missing script", async () => {
    host.set(`${SCOPE}assets/three.js`, html("<p>page"));
    expect(await read("assets/three.js")).toBe("<p>page");
    host.set(`${SCOPE}assets/three.js`, file("script three"));
    expect(await read("assets/three.js")).toBe("script three");
  });

  it("finds a file the host sent with a Vary header", async () => {
    deploy("two");
    host.set(`${SCOPE}assets/two.js`, file("script two", "text/javascript", { vary: "Origin" }));
    await visit();
    expect(await openedOffline()).toEqual(WHOLE_NEW);
  });

  it("keeps a drawing once it was shown, and renews it behind the one it answers with", async () => {
    host.set(`${SCOPE}art/mint/seed-happy.png`, file("first drawing", "image/png"));
    const first = ask(`${SCOPE}art/mint/seed-happy.png`);
    expect(await (await first.answer).text()).toBe("first drawing");
    await first.behind;

    host.set(`${SCOPE}art/mint/seed-happy.png`, file("second drawing", "image/png"));
    const second = ask(`${SCOPE}art/mint/seed-happy.png`);
    expect(await (await second.answer).text()).toBe("first drawing");
    await second.behind;

    host = new Map();
    expect(await read("art/mint/seed-happy.png")).toBe("second drawing");
  });
});

describe("with no page kept yet", () => {
  it("passes a 502 on as it is", async () => {
    host.set(SCOPE, badGateway);
    expect((await ask(SCOPE, "navigate").answer).status).toBe(502);
  });

  it("waits for a silent host as the browser would", async () => {
    vi.useFakeTimers();
    host.set(SCOPE, silent);
    let settled = false;
    void ask(SCOPE, "navigate").answer.finally(() => (settled = true));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(settled).toBe(false);
    vi.useRealTimers();
  });
});
