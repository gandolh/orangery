// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { todayAnswer } from "../../testing/today";
import {
  disown,
  forgetRemembered,
  isStillOwner,
  rememberedToday,
  rememberOwner,
  rememberToday,
  useRememberedOwner,
} from "./remembered";

const kept = { askedOn: "2027-03-10", answer: todayAnswer("2027-03-10", "2027-03-01", () => 2) };

const noRoom = () => {
  throw new DOMException("full", "QuotaExceededError");
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("what this browser remembers", () => {
  it("gives the last answer back to the owner who was shown it, and to nobody else", () => {
    rememberOwner("ana");
    rememberToday("ana", kept);
    expect(rememberedToday("ana")).toEqual(kept);
    expect(rememberedToday("bogdan")).toBeNull();
  });

  it("drops the answer when someone else signs in, and keeps the counts that wait", () => {
    localStorage.setItem("orangery.pending.ana", "{}");
    rememberOwner("ana");
    rememberToday("ana", kept);
    rememberOwner("bogdan");
    expect(Object.keys(localStorage).sort()).toEqual(["orangery.owner", "orangery.pending.ana"]);
  });

  it("keeps nothing for a page whose owner was signed out, or replaced, in another tab", () => {
    rememberOwner("ana");
    forgetRemembered();
    rememberToday("ana", kept);
    expect(localStorage).toHaveLength(0);

    rememberOwner("bogdan");
    rememberToday("ana", kept);
    expect(rememberedToday("ana")).toBeNull();
    expect(Object.keys(localStorage)).toEqual(["orangery.owner"]);
  });

  it("keeps no older answer when a newer one can't be written", () => {
    rememberOwner("ana");
    rememberToday("ana", kept);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(noRoom);
    rememberToday("ana", { ...kept, askedOn: "2027-03-11" });
    expect(localStorage.getItem("orangery.today")).toBeNull();
    expect(rememberedToday("ana")).toEqual({ ...kept, askedOn: "2027-03-11" });
  });

  it("gives an answer the browser no longer has only while the browser has the name of its owner", () => {
    rememberOwner("ana");
    rememberToday("ana", kept);
    localStorage.removeItem("orangery.today");
    expect(rememberedToday("ana")).toEqual(kept);
    expect(rememberedToday("bogdan")).toBeNull();

    localStorage.setItem("orangery.owner", JSON.stringify("bogdan"));
    expect(rememberedToday("ana")).toBeNull();
    expect(rememberedToday("bogdan")).toBeNull();
    localStorage.removeItem("orangery.owner");
    expect(rememberedToday("ana")).toBeNull();
  });

  it("gives the answer another tab has written, and still has that one when the browser drops it", () => {
    rememberOwner("ana");
    rememberToday("ana", kept);
    const newer = { ...kept, askedOn: "2027-03-11" };
    localStorage.setItem("orangery.today", JSON.stringify({ username: "ana", ...newer }));
    expect(rememberedToday("ana")).toEqual(newer);
    localStorage.removeItem("orangery.today");
    expect(rememberedToday("ana")).toEqual(newer);
  });

  it.each([
    ["it is told to forget", () => forgetRemembered()],
    ["the server refuses the page as somebody else's", () => disown("ana")],
    ["someone else signs in on the page", () => rememberOwner("bogdan")],
  ])("has no answer left when %s, also when the browser gets the name again", (_, end) => {
    rememberOwner("ana");
    rememberToday("ana", kept);
    localStorage.removeItem("orangery.today");
    end();
    localStorage.setItem("orangery.owner", JSON.stringify("ana"));
    expect(rememberedToday("ana")).toBeNull();
  });

  it("gives no answer to an owner whose name couldn't be written", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(noRoom);
    rememberOwner("ana");
    rememberToday("ana", kept);
    expect(rememberedToday("ana")).toBeNull();
  });

  it("still takes its owner for signed in when the name couldn't be written", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(noRoom);
    rememberOwner("ana");
    expect(isStillOwner("ana")).toBe(true);
    expect(isStillOwner("bogdan")).toBe(false);
  });

  it("is read again when the page is shown again, for a tab that missed the change", () => {
    rememberOwner("ana");
    rememberToday("ana", kept);
    const { result } = renderHook(() => useRememberedOwner());
    expect(result.current).toBe("ana");
    localStorage.clear();
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(result.current).toBeNull();
  });
});
