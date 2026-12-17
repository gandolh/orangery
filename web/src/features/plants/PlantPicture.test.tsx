// @vitest-environment jsdom
import "../../testing/dom";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlantPicture } from "./PlantPicture";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function strip(name: string): HTMLImageElement {
  const image = screen.getByRole("img", { name }).querySelector("img");
  if (image === null) throw new Error(`no strip in ${name}`);
  return image;
}

/** A stand-in for the browser's Image that loads whatever it is given when told to. */
class LoadingImage {
  static waiting: (() => void)[] = [];
  private listeners: (() => void)[] = [];
  addEventListener(_type: string, listener: () => void) {
    this.listeners.push(listener);
  }
  set src(_value: string) {
    LoadingImage.waiting.push(() => {
      for (const listener of this.listeners) listener();
    });
  }
}

describe("a plant's picture", () => {
  it("draws the mint from its strip for the stage and mood, loading it once near the screen", () => {
    render(<PlantPicture plant="mint" stage="full" mood="happy" />);
    const image = strip("The mint, fully grown, happy");
    expect(image.getAttribute("src")).toBe("/art/mint/full-happy.png");
    expect(image.getAttribute("loading")).toBe("lazy");
    expect(image.getAttribute("alt")).toBe("");
    expect(image.className).toContain("motion-safe:animate-sprite");
  });

  it("draws the aloe from its own strip", () => {
    render(<PlantPicture plant="aloe" stage="sprout" mood="thirsty" />);
    expect(strip("The aloe, a sprout, thirsty").getAttribute("src")).toBe("/art/aloe/sprout-thirsty.png");
  });

  it("draws the fern from its own strip", () => {
    render(<PlantPicture plant="fern" stage="full" mood="content" />);
    expect(strip("The fern, fully grown, content").getAttribute("src")).toBe("/art/fern/full-content.png");
  });

  it("draws the geranium from its own strip", () => {
    render(<PlantPicture plant="geranium" stage="seed" mood="happy" />);
    expect(strip("The geranium, a seed, happy").getAttribute("src")).toBe("/art/geranium/seed-happy.png");
  });

  it("draws the lemon tree from its own strip", () => {
    render(<PlantPicture plant="lemon-tree" stage="full" mood="thirsty" />);
    expect(strip("The lemon tree, fully grown, thirsty").getAttribute("src")).toBe("/art/lemon-tree/full-thirsty.png");
  });

  it("plays the cheer's strip during a cheer", () => {
    render(<PlantPicture plant="mint" stage="seed" mood="happy" cheer={3} eager />);
    expect(strip("The mint, a seed, happy").getAttribute("src")).toBe("/art/mint/seed-cheer.png");
  });

  it("holds the first frame when asked to keep still", () => {
    render(<PlantPicture plant="mint" stage="sprout" mood="content" still />);
    expect(strip("The mint, a sprout, content").className).not.toContain("animate-sprite");
  });

  it("keeps the strip on screen until the next one has loaded", () => {
    LoadingImage.waiting = [];
    vi.stubGlobal("Image", LoadingImage);
    const { rerender } = render(<PlantPicture plant="mint" stage="full" mood="content" eager />);
    rerender(<PlantPicture plant="mint" stage="full" mood="content" cheer={1} eager />);
    expect(strip("The mint, fully grown, content").getAttribute("src")).toBe("/art/mint/full-content.png");
    act(() => {
      for (const load of LoadingImage.waiting) load();
    });
    expect(strip("The mint, fully grown, content").getAttribute("src")).toBe("/art/mint/full-cheer.png");
  });

  it("shows the placeholder for a plant not drawn yet", () => {
    render(<PlantPicture plant="orange-tree" stage="sprout" mood="thirsty" />);
    expect(screen.getByRole("img", { name: "The orange tree, a sprout, thirsty" }).tagName.toLowerCase()).toBe("svg");
  });
});
