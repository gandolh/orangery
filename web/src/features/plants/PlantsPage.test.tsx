// @vitest-environment jsdom
import "../../testing/dom";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { plantsAnswer } from "../../testing/plants";
import { PlantsView } from "./PlantsPage";

afterEach(() => {
  cleanup();
});

function page(coins: number, owned?: string[]) {
  const onBuy = vi.fn(async () => true);
  const onPutOnSill = vi.fn(async () => true);
  const view = render(
    <PlantsView plants={plantsAnswer(coins, owned, { mint: 4 })} onBuy={onBuy} onPutOnSill={onPutOnSill} />,
  );
  return { onBuy, onPutOnSill, view };
}

const shelf = () => within(screen.getByRole("region", { name: "The shelf" }));
const shop = () => within(screen.getByRole("region", { name: "The seed shop" }));

describe("the Plants page", () => {
  it("shows the coins, the shelf with the plant on the sill, and the shop with prices", () => {
    page(80);
    expect(screen.getByText("80 coins")).toBeDefined();
    expect(shelf().getByRole("heading", { name: "Mint" })).toBeDefined();
    expect(shelf().getByText("On the sill")).toBeDefined();
    expect(shelf().getByText("A sprout, 6 full days to grow full")).toBeDefined();
    expect(shelf().getByRole("img", { name: "The mint, a sprout, content" })).toBeDefined();
    expect(
      shop()
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(["Fern", "Aloe", "Geranium", "Lemon tree", "Orange tree"]);
  });

  it("shows each plant in the shop as the seed it is sold as", () => {
    page(80);
    for (const [name, folder] of [
      ["fern", "fern"],
      ["aloe", "aloe"],
      ["geranium", "geranium"],
      ["lemon tree", "lemon-tree"],
      ["orange tree", "orange-tree"],
    ]) {
      const strip = shop()
        .getByRole("img", { name: `The ${name}, a seed, content` })
        .querySelector("img");
      expect(strip?.getAttribute("src")).toBe(`/art/${folder}/seed-content.png`);
    }
  });

  it("confirms a purchase inline, then offers the sill", async () => {
    const { onBuy, onPutOnSill } = page(75);
    await userEvent.click(shop().getByRole("button", { name: "Buy the fern for 25 coins" }));
    expect(shop().getByText("Spend 25 coins of your 75 coins on the fern?")).toBeDefined();
    const confirm = shop().getByRole("button", { name: "Buy the fern" });
    expect(document.activeElement).toBe(confirm);
    expect(confirm.dataset.agentConfirm).toBe("Spends 25 coins on the fern");

    await userEvent.click(confirm);
    expect(onBuy).toHaveBeenCalledWith("fern");
    expect(screen.getByRole("status").textContent).toBe("Bought the fern.");
    await userEvent.click(shop().getByRole("button", { name: "Put the fern on the sill" }));
    expect(onPutOnSill).toHaveBeenCalledWith("fern");
  });

  it("closes the confirm on Cancel without buying", async () => {
    const { onBuy } = page(75);
    await userEvent.click(shop().getByRole("button", { name: "Buy the aloe for 50 coins" }));
    await userEvent.click(shop().getByRole("button", { name: "Cancel" }));
    expect(shop().queryByRole("button", { name: "Buy the aloe" })).toBeNull();
    expect(onBuy).not.toHaveBeenCalled();
  });

  it("waits while the balance is short, below zero included", async () => {
    const { onBuy } = page(-4);
    const fern = shop().getByRole("button", { name: "Buy the fern for 25 coins" });
    expect(fern.getAttribute("aria-disabled")).toBe("true");
    await userEvent.click(fern);
    expect(onBuy).not.toHaveBeenCalled();
    expect(shop().getByText("29 coins to go")).toBeDefined();
    expect(screen.getByText("-4 coins")).toBeDefined();
  });

  it("offers each plant on the shelf but the one on the sill", async () => {
    const { onPutOnSill } = page(10, ["fern", "mint"]);
    expect(shelf().queryByRole("button", { name: "Put the fern on the sill" })).toBeNull();
    await userEvent.click(shelf().getByRole("button", { name: "Put the mint on the sill" }));
    expect(onPutOnSill).toHaveBeenCalledWith("mint");
  });
});

/** The page with a list that changes as the server's would: a plant bought is on the shelf, a plant put there on the sill. */
function Garden({ buys }: { buys: boolean }) {
  const [owned, setOwned] = useState(["mint"]);
  return (
    <PlantsView
      plants={plantsAnswer(75, owned)}
      onBuy={async (plant) => {
        if (buys) setOwned((now) => [...now, plant]);
        return buys;
      }}
      onPutOnSill={async (plant) => {
        setOwned((now) => [plant, ...now.filter((other) => other !== plant)]);
        return true;
      }}
    />
  );
}

describe("where the focus goes when its button is gone", () => {
  const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
  const focused = () => document.activeElement?.textContent;

  async function asked({ buys = true } = {}): Promise<void> {
    render(<Garden buys={buys} />);
    await press("Buy the fern for 25 coins");
  }

  it("goes back to the plant's Buy button after Cancel", async () => {
    await asked();
    await press("Cancel");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Buy the fern for 25 coins" }));
  });

  it("goes back to the plant's Buy button after a purchase that failed", async () => {
    await asked({ buys: false });
    await press("Buy the fern");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Buy the fern for 25 coins" }));
  });

  it("goes to the sentence about the shelf after a purchase, where a second Enter does nothing", async () => {
    await asked();
    await press("Buy the fern");
    expect(focused()).toBe("The fern is on the shelf, as a seed. It grows on the sill.");
    await userEvent.keyboard("{Enter}");
    expect(focused()).toBe("The fern is on the shelf, as a seed. It grows on the sill.");
    expect(shelf().queryByRole("button", { name: "Put the mint on the sill" })).toBeNull();
  });

  it.each(["Not now", "Put the fern on the sill"])("goes to the plant's name on the shelf after %s", async (answer) => {
    await asked();
    await press("Buy the fern");
    await userEvent.click(shop().getByRole("button", { name: answer }));
    expect(document.activeElement).toBe(shelf().getByRole("heading", { name: "Fern" }));
  });

  it("goes to the plant's name after it was put on the sill from the shelf", async () => {
    await asked();
    await press("Buy the fern");
    await press("Not now");
    await userEvent.click(shelf().getByRole("button", { name: "Put the fern on the sill" }));
    expect(document.activeElement).toBe(shelf().getByRole("heading", { name: "Fern" }));
  });
});
