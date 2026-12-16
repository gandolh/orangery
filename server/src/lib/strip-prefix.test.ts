import { describe, expect, it } from "vitest";
import { stripPrefix } from "./strip-prefix.js";

describe("stripPrefix", () => {
  it("takes the prefix off a path that has it", () => {
    expect(stripPrefix("/orangery-api/api/health", "/orangery-api")).toBe("/api/health");
    expect(stripPrefix("/orangery-api/auth/session?x=1", "/orangery-api")).toBe("/auth/session?x=1");
    expect(stripPrefix("/orangery-api", "/orangery-api")).toBe("/");
    expect(stripPrefix("/orangery-api?x=1", "/orangery-api")).toBe("/?x=1");
  });

  it("leaves every other path alone, a longer name that starts the same included", () => {
    expect(stripPrefix("/api/health", "/orangery-api")).toBe("/api/health");
    expect(stripPrefix("/orangery-apix/api/health", "/orangery-api")).toBe("/orangery-apix/api/health");
  });
});
