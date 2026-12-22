// @vitest-environment jsdom
import "../../testing/dom";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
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
