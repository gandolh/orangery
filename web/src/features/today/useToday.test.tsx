// @vitest-environment jsdom
import "../../testing/dom";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Overlays } from "../../components/ui/Overlays";
import { todayAnswer } from "../../testing/today";
import { useToday } from "./useToday";

const TODAY = "2027-03-10";
const NINE = Date.parse("2027-03-10T09:00:00Z");

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

function Bottles() {
  const { today } = useToday("owner");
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
