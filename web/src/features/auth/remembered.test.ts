// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { todayAnswer } from "../../testing/today";
import { forgetRemembered, rememberedToday, rememberOwner, rememberToday } from "./remembered";

const kept = { askedOn: "2027-03-10", answer: todayAnswer("2027-03-10", "2027-03-01", () => 2) };

afterEach(() => {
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
});
