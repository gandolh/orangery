// @vitest-environment jsdom
import "../../testing/dom";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setPageOwner } from "../../lib/api";
import { EveningReminder, ReminderPanel, type ReminderView } from "./EveningReminder";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const ready = (on: boolean, permission: NotificationPermission = "granted"): ReminderView => ({
  kind: "ready",
  on,
  blocked: permission === "denied",
  ios: false,
});

const toggle = () => screen.getByRole("switch", { name: "Remind me at 20:00" });

describe("the Evening reminder card", () => {
  it("says why it isn't there where push can't work", () => {
    const cases: [ReminderView, string][] = [
      [{ kind: "unsupported" }, "Not available: this browser can't show reminders from Orangery."],
      [{ kind: "server-off" }, "Not available: the evening reminder isn't set up on this server."],
      [{ kind: "ios-update" }, "Not available: the reminder needs iOS 16.4 or later."],
      [{ kind: "ios-home-screen" }, "On an iPhone the reminder works only in Orangery on the Home Screen."],
    ];
    for (const [view, text] of cases) {
      const { unmount } = render(<ReminderPanel view={view} />);
      expect(screen.getByRole("heading", { name: "Evening reminder" })).toBeDefined();
      expect(screen.getByText(text, { exact: false })).toBeDefined();
      expect(screen.queryByRole("switch")).toBeNull();
      unmount();
    }
  });

  it("offers Try again when the check failed", async () => {
    const onRetry = vi.fn();
    render(<ReminderPanel view={{ kind: "check-failed" }} onRetry={onRetry} />);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("is off with a switch that asks to turn it on", async () => {
    const onToggle = vi.fn();
    render(<ReminderPanel view={ready(false, "default")} onToggle={onToggle} />);
    expect(toggle().getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("Off for this device.")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Send a test" })).toBeNull();
    await userEvent.click(toggle());
    expect(onToggle).toHaveBeenCalledWith(true);
    // The card turns the switch, once the browser and the server have both said yes.
    expect(toggle().getAttribute("aria-checked")).toBe("false");
  });

  it("says it is asking while the browser asks, and ignores a second press", async () => {
    const onToggle = vi.fn();
    render(<ReminderPanel view={ready(false, "default")} busy="asking" onToggle={onToggle} />);
    expect(screen.getByText("Asking this browser for permission…")).toBeDefined();
    expect(toggle().getAttribute("aria-busy")).toBe("true");
    await userEvent.click(toggle());
    expect(onToggle).not.toHaveBeenCalled();
  });

  it("is on with a test button, and turns off", async () => {
    const onToggle = vi.fn();
    const onTest = vi.fn(async () => undefined);
    render(
      <ReminderPanel view={ready(true)} onToggle={onToggle} onTest={onTest} note="Sent. It should show in a moment." />,
    );
    expect(toggle().getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText(/On for this device\. At 20:00/)).toBeDefined();
    await userEvent.click(screen.getByRole("button", { name: "Send a test" }));
    expect(onTest).toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toBe("Sent. It should show in a moment.");
    await userEvent.click(toggle());
    expect(onToggle).toHaveBeenCalledWith(false);
  });

  it("says where to allow notifications once the browser blocks them", () => {
    render(<ReminderPanel view={ready(false, "denied")} />);
    expect(screen.getByText("Blocked by this browser.")).toBeDefined();
    expect(screen.getByText(/Allow notifications for Orangery in the site's settings/)).toBeDefined();
    expect(toggle().hasAttribute("data-disabled")).toBe(true);
  });

  it("shows a failure as an alert", () => {
    render(<ReminderPanel view={ready(false)} error="Couldn't turn the reminder on. Try again." />);
    expect(screen.getByRole("alert").textContent).toBe("Couldn't turn the reminder on. Try again.");
  });
});

/** A browser that can do push, with no worker registered yet and the server's key behind `keyStatus`. */
function pushCapableBrowser(keyStatus: number, permission: NotificationPermission, answer: NotificationPermission) {
  const requestPermission = vi.fn(async () => answer);
  vi.stubGlobal("Notification", { permission, requestPermission });
  vi.stubGlobal("PushManager", function PushManager() {});
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistration: vi.fn(async () => undefined), addEventListener: vi.fn() },
  });
  const fetch = vi.fn(async () =>
    keyStatus === 200
      ? Response.json({ publicKey: "AQID" })
      : Response.json({ error: { code: "not_found", message: "No keys." } }, { status: keyStatus }),
  );
  vi.stubGlobal("fetch", fetch);
  return { requestPermission, fetch };
}

describe("the card in a browser", () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, "serviceWorker");
  });

  it("is not available in a browser without push", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    render(<EveningReminder />);
    expect(await screen.findByText("Not available: this browser can't show reminders from Orangery.")).toBeDefined();
  });

  it("is not available when the server has no keys", async () => {
    pushCapableBrowser(404, "default", "default");
    render(<EveningReminder />);
    expect(await screen.findByText("Not available: the evening reminder isn't set up on this server.")).toBeDefined();
  });

  it("asks for permission on the press, and shows the browser's no", async () => {
    const { requestPermission } = pushCapableBrowser(200, "default", "denied");
    render(<EveningReminder />);
    await userEvent.click(await screen.findByRole("switch", { name: "Remind me at 20:00" }));
    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Blocked by this browser.")).toBeDefined();
    expect(toggle().getAttribute("aria-checked")).toBe("false");
  });
});

describe("the card in a subscribed browser", () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, "serviceWorker");
  });

  it("is on though the save failed, and turns off though the server is gone", async () => {
    const unsubscribe = vi.fn(async () => true);
    const subscription = {
      endpoint: "https://push.example/this-phone",
      // The bytes of the server's key, "AQID".
      options: { applicationServerKey: new Uint8Array([1, 2, 3]).buffer },
      toJSON: () => ({ endpoint: "https://push.example/this-phone", keys: { p256dh: "p", auth: "a" } }),
      unsubscribe,
    };
    pushCapableBrowser(200, "granted", "granted");
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: {
        getRegistration: async () => ({
          scope: new URL("/", location.href).href,
          pushManager: { getSubscription: async () => subscription },
        }),
      },
    });
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      if (init.method === "GET") return Response.json({ publicKey: "AQID" });
      throw new TypeError("offline");
    });
    render(<EveningReminder />);
    await userEvent.click(await screen.findByRole("switch", { name: "Remind me at 20:00", checked: true }));
    expect(await screen.findByText("Off for this device.")).toBeDefined();
    expect(unsubscribe).toHaveBeenCalled();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("the card on a page that becomes somebody else's", () => {
  const ENDPOINT = "https://push.example/this-phone";
  /** Whose the session is. The server refuses a request that names anybody else, unless it takes them all. */
  let session: string;
  let takesAll: boolean;
  /** Each request that reached the server, with the name on it. */
  let asked: string[];
  let answerPermission: (answer: NotificationPermission) => void;
  /** What happens while the browser makes a subscription or takes it back. */
  let asTheBrowserWorks: () => void;
  let subscribed: boolean;

  /** Bogdan has signed in in another tab, and the page has heard. */
  const becomesBogdans = () => {
    session = "bogdan";
    setPageOwner("bogdan");
  };

  beforeEach(() => {
    setPageOwner("ana");
    session = "ana";
    takesAll = false;
    asked = [];
    asTheBrowserWorks = () => undefined;
    subscribed = false;
    const notification = {
      permission: "default",
      requestPermission: () =>
        new Promise((resolve) => {
          answerPermission = (answer) => {
            notification.permission = answer;
            resolve(answer);
          };
        }),
    };
    vi.stubGlobal("Notification", notification);
    vi.stubGlobal("PushManager", function PushManager() {});
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const subscription = {
      endpoint: ENDPOINT,
      options: { applicationServerKey: new Uint8Array([1, 2, 3]).buffer },
      toJSON: () => ({ endpoint: ENDPOINT, keys: { p256dh: "p", auth: "a" } }),
      unsubscribe: async () => {
        subscribed = false;
        asTheBrowserWorks();
        return true;
      },
    };
    const registration = {
      active: {},
      scope: new URL("/", location.href).href,
      pushManager: {
        getSubscription: async () => (subscribed ? subscription : null),
        subscribe: async () => {
          asTheBrowserWorks();
          subscribed = true;
          return subscription;
        },
      },
    };
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { getRegistration: async () => registration },
    });
    vi.stubGlobal("fetch", async (url: string, { method, headers }: RequestInit) => {
      const named = new Headers(headers).get("x-orangery-owner");
      asked.push(`${method} ${url.replace("/orangery-api/api/push/", "")} ${named}`);
      if (named !== session && !takesAll) {
        return Response.json({ error: { code: "other_account", message: "Not theirs." } }, { status: 409 });
      }
      if (url.endsWith("/test")) return Response.json({ sent: 1 });
      return method === "GET" ? Response.json({ publicKey: "AQID" }) : new Response(null, { status: 204 });
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, "serviceWorker");
    localStorage.clear();
  });

  const holder = () => JSON.parse(localStorage.getItem("orangery.reminder") ?? "null") as unknown;

  /** Opens the card and presses the switch, with only what is asked from then on in `asked`. */
  async function press(checked: boolean): Promise<void> {
    render(<EveningReminder />);
    const control = await screen.findByRole("switch", { name: "Remind me at 20:00", checked });
    asked = [];
    await userEvent.click(control);
  }

  /** Lets the browser's question for permission be answered, and everything that follows. */
  const answered = (answer: NotificationPermission) =>
    act(async () => {
      answerPermission(answer);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

  const saysNothing = () => {
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("");
  };

  it("saves the device for the person who pressed, though the browser's question took longer", async () => {
    takesAll = true;
    await press(false);
    becomesBogdans();
    await answered("granted");
    expect(await screen.findByText(/^On for this device\./)).toBeDefined();
    expect(asked).toEqual(["GET key ana", "PUT subscriptions ana"]);
  });

  it("subscribes nobody and says nothing when the server refuses the name", async () => {
    await press(false);
    becomesBogdans();
    await answered("granted");
    expect(await screen.findByText("Off for this device.")).toBeDefined();
    expect(asked).toEqual(["GET key ana"]);
    expect(subscribed).toBe(false);
    saysNothing();
  });

  it("takes the browser's subscription back when only the save is refused, and says nothing", async () => {
    asTheBrowserWorks = becomesBogdans;
    await press(false);
    await answered("granted");
    expect(await screen.findByText("Off for this device.")).toBeDefined();
    expect(asked).toEqual(["GET key ana", "PUT subscriptions ana"]);
    expect(subscribed).toBe(false);
    saysNothing();
  });

  it("turns off for the person who pressed", async () => {
    Object.assign(Notification, { permission: "granted" });
    subscribed = true;
    asTheBrowserWorks = becomesBogdans;
    await press(true);
    expect(await screen.findByText("Off for this device.")).toBeDefined();
    expect(asked).toEqual(["GET key ana", "DELETE subscriptions ana"]);
    saysNothing();
  });

  it("leaves the browser subscribed when the switch is turned off after somebody else has signed in", async () => {
    Object.assign(Notification, { permission: "granted" });
    subscribed = true;
    render(<EveningReminder />);
    const control = await screen.findByRole("switch", { name: "Remind me at 20:00", checked: true });
    session = "bogdan";
    localStorage.setItem("orangery.reminder", JSON.stringify("bogdan"));
    asked = [];
    await userEvent.click(control);
    await waitFor(() => expect(control.getAttribute("aria-busy")).not.toBe("true"));
    expect(asked).toEqual(["GET key ana"]);
    expect(subscribed).toBe(true);
    expect(holder()).toBe("bogdan");
    saysNothing();
  });

  it("has the browser remember who turned the reminder on, until it is turned off", async () => {
    await press(false);
    await answered("granted");
    expect(await screen.findByText(/^On for this device\./)).toBeDefined();
    expect(holder()).toBe("ana");
    await userEvent.click(toggle());
    expect(await screen.findByText("Off for this device.")).toBeDefined();
    expect(subscribed).toBe(false);
    expect(holder()).toBeNull();
  });

  it("remembers the person who pressed, though the page is somebody else's when the browser is done", async () => {
    takesAll = true;
    await press(false);
    becomesBogdans();
    await answered("granted");
    expect(await screen.findByText(/^On for this device\./)).toBeDefined();
    expect(holder()).toBe("ana");
  });

  it("turns off without a network, and then has nobody's name", async () => {
    await press(false);
    await answered("granted");
    expect(await screen.findByText(/^On for this device\./)).toBeDefined();
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("offline");
    });
    await userEvent.click(toggle());
    expect(await screen.findByText("Off for this device.")).toBeDefined();
    expect(subscribed).toBe(false);
    expect(holder()).toBeNull();
    saysNothing();
  });

  it("says nothing about a test that the server refused for its name", async () => {
    Object.assign(Notification, { permission: "granted" });
    subscribed = true;
    render(<EveningReminder />);
    const button = await screen.findByRole("button", { name: "Send a test" });
    session = "bogdan";
    asked = [];
    await userEvent.click(button);
    expect(asked).toEqual(["POST test ana"]);
    saysNothing();
  });
});
