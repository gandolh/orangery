type Entries = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export interface TestStorage extends Entries {
  all(): Record<string, string>;
  /** From here on it has room for what it holds and no more. */
  fill(): void;
  /** From here on it can be read, and refuses to store or remove anything. */
  refuseChanges(): void;
  allowChanges(): void;
}

/** A browser's storage that can run full. As in a browser, a change that makes it no bigger is taken all the same. */
export function testStorage(entries: Record<string, string> = {}): TestStorage {
  const items = new Map(Object.entries(entries));
  let limit = Infinity;
  let refusing = false;
  const sizeOf = (key: string, value: string | undefined) => (value === undefined ? 0 : key.length + value.length);
  const size = () => [...items].reduce((sum, [key, value]) => sum + sizeOf(key, value), 0);
  const check = () => {
    if (refusing) throw new DOMException("The storage can't be changed.", "InvalidStateError");
  };
  return {
    all: () => Object.fromEntries(items),
    fill() {
      limit = size();
    },
    refuseChanges() {
      refusing = true;
    },
    allowChanges() {
      refusing = false;
    },
    getItem: (key) => items.get(key) ?? null,
    removeItem(key) {
      check();
      items.delete(key);
    },
    setItem(key, value) {
      check();
      const growth = sizeOf(key, value) - sizeOf(key, items.get(key));
      if (growth > 0 && size() + growth > limit) throw new DOMException("The quota is used up.", "QuotaExceededError");
      items.set(key, value);
    },
  };
}
