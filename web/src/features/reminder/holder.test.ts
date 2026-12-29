// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { holdReminder, releaseReminder, reminderHolder } from "./holder";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("whose the reminder in this browser is", () => {
  it("is nobody's when the entry is missing, cut off or no name", () => {
    expect(reminderHolder()).toBeNull();
    for (const entry of ['"an', "7", '{"username":"ana"}']) {
      localStorage.setItem("orangery.reminder", entry);
      expect(reminderHolder()).toBeNull();
    }
  });

  it("is nobody's, rather than the one's before, when the new name can't be written", () => {
    holdReminder("ana");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    holdReminder("bogdan");
    expect(reminderHolder()).toBeNull();
  });

  it("stays theirs who turned it on while the one before was being forgotten", () => {
    holdReminder("bogdan");
    releaseReminder("ana");
    expect(reminderHolder()).toBe("bogdan");
    releaseReminder("bogdan");
    expect(reminderHolder()).toBeNull();
  });
});
