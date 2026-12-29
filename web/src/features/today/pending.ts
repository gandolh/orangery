import { dayStart, dayWriteSchema, isDay } from "@orangery/shared";
import type { Count, Pending } from "./model";

/**
 * Where the counts waiting to be sent are kept, so they outlive a closed page. It is the one copy, shared by every tab
 * of the browser: a page reads it again before it sends or changes anything. Only a count that the browser doesn't store
 * is the page's own.
 */
export interface PendingStore {
  load(): Pending;
  save(pending: Pending): void;
  /** Whether a count that waits, as last read or saved, is held by this page alone: closing the page loses it. */
  holdsAlone(): boolean;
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

/**
 * A pending store in localStorage under one key; a broken or missing entry reads as nothing waiting. When the browser
 * refuses a change, the entry under `spareKey` goes to make room for it. What is refused even then stays in this store,
 * so it lives as long as the page, until a later save is taken whole.
 */
export function storedPending(
  key: string,
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem">,
  spareKey?: string,
): PendingStore {
  /** The counts that wait and aren't stored. The stored ones are left out: another tab may take those off. */
  let unstored: Pending = {};
  /** The set times, by day, of the counts that no longer wait and that the browser didn't let go. */
  let over: Readonly<Record<string, number>> = {};

  function stored(): Pending {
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
  }

  function store(pending: Pending): boolean {
    try {
      if (Object.keys(pending).length === 0) storage.removeItem(key);
      else storage.setItem(key, JSON.stringify(pending));
      return true;
    } catch {
      return false;
    }
  }

  function makeRoom(): boolean {
    if (spareKey === undefined) return false;
    try {
      storage.removeItem(spareKey);
      return true;
    } catch {
      return false;
    }
  }

  return {
    load() {
      const kept = Object.entries(stored()).filter(([day, { setAt }]) => over[day] !== setAt);
      const pending = Object.fromEntries(kept);
      // A later count for the same day is another tab's. Once that one was sent and taken off, the older one here must
      // not come back.
      unstored = Object.fromEntries(
        Object.entries(unstored).filter(([day, { setAt }]) => setAt > (pending[day]?.setAt ?? -Infinity)),
      );
      return { ...pending, ...unstored };
    },
    save(pending) {
      if (store(pending) || (makeRoom() && store(pending))) {
        unstored = {};
        over = {};
        return;
      }
      const kept = stored();
      unstored = Object.fromEntries(Object.entries(pending).filter(([day, { setAt }]) => kept[day]?.setAt !== setAt));
      over = Object.fromEntries(
        Object.entries(kept)
          .filter(([day]) => pending[day] === undefined)
          .map(([day, { setAt }]) => [day, setAt]),
      );
    },
    holdsAlone: () => Object.keys(unstored).length > 0,
  };
}
