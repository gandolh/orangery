// @vitest-environment jsdom
import "../../testing/dom";
import { act, cleanup, render, screen } from "@testing-library/react";
import type { Garden } from "@orangery/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Sill } from "./Sill";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const GARDEN: Garden = {
  sill: { plant: "fern", stage: "sprout", mood: "thirsty", fullDays: 4 },
  coins: 85,
  nextPay: 3,
};

describe("the sill", () => {
  it("shows the plant at its stage and mood, the coins as a link to Plants, and the next pay", () => {
    render(<Sill garden={GARDEN} todayFull={false} />);
    expect(screen.getByRole("img", { name: "The fern, a sprout, thirsty" })).toBeDefined();
    expect(screen.getByRole("heading", { name: "Fern" })).toBeDefined();
    expect(screen.getByRole("link", { name: "85 coins" }).getAttribute("href")).toMatch(/\/plants$/);
    expect(screen.getByText("Four bottles today pay 3.")).toBeDefined();
    expect(screen.getByRole("status").textContent).toBe("The fern is thirsty: yesterday ended short.");
  });

  it("stands the mint's drawing in the window, by day and by night", () => {
    render(<Sill garden={{ ...GARDEN, sill: { ...GARDEN.sill, plant: "mint" } }} todayFull={false} />);
    const mint = screen.getByRole("img", { name: "The mint, a sprout, thirsty" });
    expect(mint.querySelector("img")?.getAttribute("src")).toBe("/art/mint/sprout-thirsty.png");
    expect(mint.querySelector("img")?.getAttribute("loading")).toBe("eager");
    expect(document.querySelector("picture source")?.getAttribute("srcset")).toBe("/art/sill-night.png");
    expect(document.querySelector("picture img")?.getAttribute("src")).toBe("/art/sill-day.png");
  });

  it("announces a cheer, then lets it go", () => {
    vi.useFakeTimers();
    const played = vi.fn();
    render(
      <Sill
        garden={{ ...GARDEN, sill: { ...GARDEN.sill, mood: "happy" } }}
        todayFull
        cheer={{ cheer: { kind: "fourth-bottle" }, id: 1 }}
        onCheerPlayed={played}
      />,
    );
    expect(screen.getByRole("status").textContent).toBe("All four bottles. The fern is happy.");
    expect(screen.queryByText("The fern is happy: all four bottles today.")).toBeNull();
    expect(screen.getByText("A full day tomorrow pays 3.")).toBeDefined();
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(played).toHaveBeenCalledTimes(1);
  });
});
