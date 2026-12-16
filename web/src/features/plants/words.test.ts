import { describe, expect, it } from "vitest";
import { cheerText, coinsText, pictureLabel, plantTitle, stageLine } from "./words";

describe("plant words", () => {
  it("names plants in a sentence and on their own", () => {
    expect(plantTitle("lemon-tree")).toBe("Lemon tree");
    expect(pictureLabel("orange-tree", "full", "happy")).toBe("The orange tree, fully grown, happy");
  });

  it("counts coins, one and below zero included", () => {
    expect([1, 0, 75, -1, -4].map(coinsText)).toEqual(["1 coin", "0 coins", "75 coins", "-1 coin", "-4 coins"]);
  });

  it("says what each stage needs next", () => {
    expect(stageLine("seed", 0)).toBe("A seed · 3 full days to sprout");
    expect(stageLine("seed", 2)).toBe("A seed · 1 full day to sprout");
    expect(stageLine("sprout", 3)).toBe("A sprout · 7 full days to grow full");
    expect(stageLine("full", 12)).toBe("Fully grown · 12 full days");
  });

  it("words each cheer", () => {
    expect(cheerText({ kind: "fourth-bottle" }, "mint")).toBe("All four bottles. The mint is happy.");
    expect(cheerText({ kind: "new-stage", plant: "mint", stage: "sprout" }, "mint")).toBe("The mint is a sprout now.");
    expect(cheerText({ kind: "new-stage", plant: "fern", stage: "full" }, "fern")).toBe("The fern is fully grown.");
    expect(cheerText({ kind: "streak", streak: 30 }, "mint")).toBe("30 full days in a row.");
  });
});
