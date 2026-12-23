// @vitest-environment jsdom
import "../../testing/dom";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Overlays } from "../../components/ui/Overlays";
import { todayAnswer } from "../../testing/today";
import { useToday } from "./useToday";

const TODAY = "2027-03-10";
const NINE = Date.parse("2027-03-10T09:00:00Z");

// The gate remembers the owner before it draws a page; a page with no name stored sends nothing.
beforeEach(() => {
  localStorage.setItem("orangery.owner", JSON.stringify("owner"));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

function Bottles() {
  const { today } = useToday({ username: "owner", checked: true });
  return <p>{today === null ? "Loading" : `${today.bottles} bottles`}</p>;
}

it("sends a waiting count with its set time, and says when another device has a newer one", async () => {
  localStorage.setItem("orangery.pending.owner", JSON.stringify({ [TODAY]: { bottles: 1, setAt: NINE } }));
  const written: unknown[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    if (init.method === "PUT") {
      written.push(JSON.parse(init.body as string));
      return Response.json({ error: { code: "older_count", message: "older" } }, { status: 409 });
    }
    return Response.json({ ...todayAnswer(TODAY, "2027-03-01", () => 2), setAt: { [TODAY]: NINE + 1 } });
  });

  render(
    <>
      <Bottles />
      <Overlays />
    </>,
  );
  expect(await screen.findByText("Another device has a newer count for Wednesday 10 March.")).toBeDefined();
  expect(await screen.findByText("2 bottles")).toBeDefined();
  expect(written).toEqual([{ bottles: 1, setAt: NINE }]);
  expect(localStorage.getItem("orangery.pending.owner")).toBeNull();
});

function Tab({ name }: { name: string }) {
  const { today, setBottles } = useToday({ username: "owner", checked: true });
  return (
    <section aria-label={name}>
      <button onClick={() => setBottles(TODAY, 1)}>Drink one</button>
      {today === null ? "Loading" : `${today.bottles} bottles`}
    </section>
  );
}

it("draws a tap made in another tab while the count waits", async () => {
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    if (init.method === "PUT") throw new TypeError("offline");
    return Response.json(todayAnswer(TODAY, "2027-03-01", () => 0));
  });
  render(
    <>
      <Tab name="first" />
      <Tab name="second" />
    </>,
  );
  const first = within(screen.getByRole("region", { name: "first" }));
  const second = within(screen.getByRole("region", { name: "second" }));
  await first.findByText("0 bottles");
  await second.findByText("0 bottles");

  await userEvent.click(first.getByRole("button", { name: "Drink one" }));
  expect(second.getByText("0 bottles")).toBeDefined();
  // A browser sends this to the other tabs; here both pages share one window.
  window.dispatchEvent(new StorageEvent("storage", { key: "orangery.pending.owner" }));
  expect(await second.findByText("1 bottles")).toBeDefined();
});

it("asks for Today again when the page is shown again", async () => {
  let bottles = 0;
  vi.stubGlobal("fetch", async () => Response.json(todayAnswer(TODAY, "2027-03-01", () => bottles)));
  render(<Bottles />);
  await screen.findByText("0 bottles");

  bottles = 3;
  document.dispatchEvent(new Event("visibilitychange"));
  expect(await screen.findByText("3 bottles")).toBeDefined();
});

it("doesn't ask again because another tab was given an answer", async () => {
  let asked = 0;
  vi.stubGlobal("fetch", async () => {
    asked += 1;
    return Response.json(todayAnswer(TODAY, "2027-03-01", () => 0));
  });
  render(<Bottles />);
  await screen.findByText("0 bottles");
  window.dispatchEvent(new StorageEvent("storage", { key: "orangery.today" }));
  await new Promise((resolve) => setTimeout(resolve));
  expect(asked).toBe(1);
});

describe("a page left on the screen", () => {
  const MINUTE = 60_000;
  /** What another device has drunk, and how often this page has asked. */
  let server: { bottles: number; asked: number };

  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  async function open() {
    const page = render(<Bottles />);
    await pass(0);
    expect(screen.getByText("0 bottles")).toBeDefined();
    return page;
  }

  function turn(visibility: DocumentVisibilityState): void {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue(visibility);
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
  }

  beforeEach(() => {
    vi.useFakeTimers({ now: NINE });
    server = { bottles: 0, asked: 0 };
    vi.stubGlobal("fetch", async () => {
      server.asked += 1;
      return Response.json(todayAnswer(TODAY, "2027-03-01", () => server.bottles));
    });
  });

  it("shows a count set elsewhere within a minute", async () => {
    await open();
    server.bottles = 3;
    await pass(MINUTE);
    expect(screen.getByText("3 bottles")).toBeDefined();
    server.bottles = 4;
    await pass(MINUTE);
    expect(screen.getByText("4 bottles")).toBeDefined();
  });

  it("shows it at once when the window gets the focus", async () => {
    await open();
    server.bottles = 3;
    act(() => void window.dispatchEvent(new Event("focus")));
    await pass(0);
    expect(screen.getByText("3 bottles")).toBeDefined();
  });

  it("asks once when a wake brings the focus with it", async () => {
    await open();
    server.asked = 0;
    turn("visible");
    act(() => void window.dispatchEvent(new Event("focus")));
    await pass(0);
    expect(server.asked).toBe(1);
  });

  it("asks for nothing while it is hidden, and every minute again once it is shown", async () => {
    await open();
    turn("hidden");
    server.asked = 0;
    await pass(10 * MINUTE);
    expect(server.asked).toBe(0);
    turn("visible");
    await pass(0);
    expect(server.asked).toBe(1);
    await pass(MINUTE);
    expect(server.asked).toBe(2);
  });

  it("asks for nothing once it was left for another page", async () => {
    const page = await open();
    page.unmount();
    server.asked = 0;
    act(() => void window.dispatchEvent(new Event("focus")));
    await pass(10 * MINUTE);
    expect(server.asked).toBe(0);
  });
});
