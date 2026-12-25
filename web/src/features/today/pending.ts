import { dayStart, dayWriteSchema, isDay } from "@orangery/shared";
import type { Count, Pending } from "./model";

/**
 * Where the counts waiting to be sent are kept, so they outlive a closed page. It is the one copy, shared by every tab
 * of the browser: a page reads it again before it sends or changes anything.
 */
export interface PendingStore {
  load(): Pending;
  save(pending: Pending): void;
}

/**
 * One stored entry as a count, or null when it isn't one. Pages from before the set times stored a plain number, which
 * counts as set when its day began.
 */
function storedCount(day: string, value: unknown): Count | null {
  const entry = dayWriteSchema.safeParse(typeof value === "number" ? { bottles: value } : value);
  if (!isDay(day) || !entry.success) return null;
  return { bottles: entry.data.bottles, setAt: entry.data.setAt ?? dayStart(day) };
}

/** A pending store in localStorage under one key; a broken or missing entry reads as nothing waiting. */
export function storedPending(key: string, storage: Storage): PendingStore {
  return {
    load() {
      try {
        const value: unknown = JSON.parse(storage.getItem(key) ?? "{}");
        if (typeof value !== "object" || value === null) return {};
        const pending: Record<string, Count> = {};
        for (const [day, entry] of Object.entries(value)) {
          const count = storedCount(day, entry);
          if (count !== null) pending[day] = count;
        }
        return pending;
      } catch {
        return {};
      }
    },
    save(pending) {
      if (Object.keys(pending).length === 0) storage.removeItem(key);
      else storage.setItem(key, JSON.stringify(pending));
    },
  };
}
