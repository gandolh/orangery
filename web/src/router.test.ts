import { describe, expect, it } from "vitest";
import { matchRoute, pathFor } from "./router";

describe("the router", () => {
  it("matches each page under the base, with or without a trailing slash", () => {
    expect(matchRoute("/orangery/", "/orangery/")).toBe("today");
    expect(matchRoute("/orangery", "/orangery/")).toBe("today");
    expect(matchRoute("/orangery/login", "/orangery/")).toBe("login");
    expect(matchRoute("/orangery/account/", "/orangery/")).toBe("account");
    expect(matchRoute("/orangery/plants", "/orangery/")).toBe("plants");
  });

  it("matches nothing outside the base or on an unknown page", () => {
    expect(matchRoute("/elsewhere/", "/orangery/")).toBeNull();
    expect(matchRoute("/orangery/nowhere", "/orangery/")).toBeNull();
  });

  it("writes each page's path under the base", () => {
    expect(pathFor("today", "/orangery/")).toBe("/orangery/");
    expect(pathFor("account", "/orangery/")).toBe("/orangery/account");
  });
});
