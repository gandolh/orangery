import { dayStart } from "@orangery/shared";
import { describe, expect, it } from "vitest";
import { testStorage } from "../../testing/storage";
import type { Count } from "./model";
import { storedPending } from "./pending";

const MONDAY = "2027-03-08";
const TUESDAY = "2027-03-09";
const TODAY = "2027-03-10";

const at = (bottles: number, hour: number): Count => ({ bottles, setAt: dayStart(TODAY) + hour * 3_600_000 });
const YESTERDAYS = { bottles: 4, setAt: dayStart(TUESDAY) + 8 * 3_600_000 };

/** A page's store over a storage that already holds yesterday's count, the last answer and something else. */
function fullStorage() {
  const storage = testStorage({
    waits: JSON.stringify({ [TUESDAY]: YESTERDAYS }),
    answer: "a".repeat(400),
    other: "o".repeat(900),
  });
  return { storage, page: storedPending("waits", storage, "answer") };
}

/** Without the last answer there is nothing to give up, so today's count finds no room. */
function withoutRoom() {
  const { storage, page } = fullStorage();
  storage.removeItem("answer");
  storage.fill();
  const before = storage.all();
  page.save({ ...page.load(), [TODAY]: at(1, 9) });
  return { storage, page, before };
}

describe("a storage with no room left", () => {
  it("gives up the last answer for a count, and nothing else", () => {
    const { storage, page } = fullStorage();
    storage.fill();
    page.save({ ...page.load(), [TODAY]: at(1, 9) });
    expect(storage.all()).toEqual({
      waits: JSON.stringify({ [TUESDAY]: YESTERDAYS, [TODAY]: at(1, 9) }),
      other: "o".repeat(900),
    });
  });

  it("keeps the last answer while there is room for both", () => {
    const { storage, page } = fullStorage();
    page.save({ [TODAY]: at(1, 9) });
    expect(storage.getItem("answer")).toBe("a".repeat(400));
  });

  it("leaves a count with the page, which gives it with what is stored", () => {
    const { storage, page, before } = withoutRoom();
    expect(page.load()).toEqual({ [TUESDAY]: YESTERDAYS, [TODAY]: at(1, 9) });
    expect(storage.all()).toEqual(before);
  });

  it("has everything again with the first save that works, and the page then keeps nothing beside it", () => {
    const { storage, page } = withoutRoom();
    storage.removeItem("other");
    page.save({ ...page.load(), [MONDAY]: at(2, 10) });
    const otherTab = storedPending("waits", storage);
    expect(otherTab.load()).toEqual({ [TUESDAY]: YESTERDAYS, [TODAY]: at(1, 9), [MONDAY]: at(2, 10) });
    otherTab.save({});
    expect(page.load()).toEqual({});
  });

  it("isn't given back a count that another tab has taken off", () => {
    const { storage, page } = withoutRoom();
    storedPending("waits", storage).save({});
    expect(page.load()).toEqual({ [TODAY]: at(1, 9) });
  });

  it("lets another tab's later count for the day win for good", () => {
    const { storage, page } = withoutRoom();
    const otherTab = storedPending("waits", storage);
    otherTab.save({ [TODAY]: at(2, 10) });
    expect(page.load()).toEqual({ [TODAY]: at(2, 10) });
    otherTab.save({});
    expect(page.load()).toEqual({});
  });

  it("lets the page's later count win over a stored one for the day", () => {
    const { storage, page } = withoutRoom();
    storedPending("waits", storage).save({ [TODAY]: at(3, 8) });
    expect(page.load()).toEqual({ [TODAY]: at(1, 9) });
  });
});

describe("whether the page alone holds a count that waits", () => {
  it("is so for a refused count, and no longer once a later save works", () => {
    const storage = testStorage({ other: "o".repeat(900) });
    const page = storedPending("waits", storage);
    storage.fill();
    page.save({ [TODAY]: at(1, 9) });
    expect(page.holdsAlone()).toBe(true);
    storage.removeItem("other");
    page.save({ [TODAY]: at(2, 10) });
    expect(page.holdsAlone()).toBe(false);
  });

  it("isn't so for a stored count, or for nothing", () => {
    const page = storedPending("waits", testStorage());
    expect(page.holdsAlone()).toBe(false);
    page.save({ [TODAY]: at(1, 9) });
    expect(page.holdsAlone()).toBe(false);
  });

  it("is so for one refused count beside a stored one of an older day", () => {
    const { storage, page } = withoutRoom();
    expect(storage.all()).toHaveProperty("waits", JSON.stringify({ [TUESDAY]: YESTERDAYS }));
    expect(page.holdsAlone()).toBe(true);
  });

  it("isn't so once another tab has a later count for the day", () => {
    const { storage, page } = withoutRoom();
    storedPending("waits", storage).save({ [TODAY]: at(2, 10) });
    page.load();
    expect(page.holdsAlone()).toBe(false);
  });

  it("isn't so for a sent count that the browser didn't let go", () => {
    const { storage, page } = fullStorage();
    storage.refuseChanges();
    page.save({});
    expect(page.holdsAlone()).toBe(false);
  });
});

describe("a storage that refuses", () => {
  it("everything: a count waits in the page until it is taken off", () => {
    const refuse = () => {
      throw new DOMException("Access is denied", "SecurityError");
    };
    const page = storedPending("waits", { getItem: refuse, setItem: refuse, removeItem: refuse }, "answer");
    expect(page.load()).toEqual({});
    page.save({ ...page.load(), [TODAY]: at(1, 9) });
    page.save({ ...page.load(), [TODAY]: at(2, 10) });
    expect(page.load()).toEqual({ [TODAY]: at(2, 10) });
    page.save({});
    expect(page.load()).toEqual({});
  });

  it("every change: a count that was taken off isn't given again, and a later one for its day is", () => {
    const { storage, page } = fullStorage();
    storage.refuseChanges();
    page.save({ [TODAY]: at(1, 9) });
    expect(page.load()).toEqual({ [TODAY]: at(1, 9) });
    page.save({});
    expect(page.load()).toEqual({});

    storage.allowChanges();
    storedPending("waits", storage).save({ [TUESDAY]: at(3, 1) });
    expect(page.load()).toEqual({ [TUESDAY]: at(3, 1) });
  });
});
