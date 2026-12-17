import { describe, expect, it } from "vitest";
import { openRequestPath } from "./worker";

describe("the worker's request to open a page", () => {
  it("is followed to a path inside Orangery, and nowhere else", () => {
    const origin = "https://orangery.example";
    const open = (url: unknown) => openRequestPath({ type: "orangery:open", url }, origin, "/orangery/");
    expect(open("https://orangery.example/orangery/")).toBe("/orangery/");
    expect(open("https://orangery.example/orangery/plants")).toBe("/orangery/plants");
    expect(open("https://elsewhere.example/orangery/")).toBeNull();
    expect(open("https://orangery.example/other-app/")).toBeNull();
    expect(open("not a url")).toBeNull();
    expect(
      openRequestPath({ type: "something-else", url: "https://orangery.example/orangery/" }, origin, "/orangery/"),
    ).toBeNull();
    expect(openRequestPath(null, origin, "/orangery/")).toBeNull();
  });
});
