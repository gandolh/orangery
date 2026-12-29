import { daySchema, todaySchema, type Today } from "@orangery/shared";
import { useSyncExternalStore } from "react";

/**
 * What this browser remembers for a page that can't ask the server: who was signed in, and the last Today answer that
 * person was shown. session.ts keeps the first entry and forgets both, so they are never older than the last clear
 * answer about the session.
 */
const OWNER_KEY = "orangery.owner";
export const TODAY_KEY = "orangery.today";

/** A Today answer, and the day it was on this device when the page asked for it. */
export interface KeptToday {
  askedOn: string;
  answer: Today;
}

/** A stored entry, or null for one that is missing, broken or out of reach. */
function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

/** Writes an entry. When that fails, the older one goes: a new page would take it for what is true now. */
function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    // Storage is full or blocked. The page works on; it only can't be loaded again without the server.
  }
  try {
    localStorage.removeItem(key);
  } catch {
    // Blocked, so there is no older entry either.
  }
  return false;
}

/**
 * The last Today answer this page was given or has read, for a browser that has dropped its entry: a count that waits
 * takes that place when there is no other. It goes with the page.
 */
let lastToday: { username: string; kept: KeptToday } | null = null;

export function forgetRemembered(): void {
  lastToday = null;
  try {
    localStorage.removeItem(OWNER_KEY);
    localStorage.removeItem(TODAY_KEY);
  } catch {
    // Storage is blocked, so nothing was kept.
  }
}

/** The owner whose name couldn't be written. For that one, an empty place doesn't mean a sign-out. */
let unkept: string | null = null;

/** Remembers who is signed in. The answer of anyone else goes. */
export function rememberOwner(username: string): void {
  if (read(OWNER_KEY) === username) return;
  forgetRemembered();
  unkept = write(OWNER_KEY, username) ? null : username;
}

/**
 * Whether no tab of this browser has signed `username` out, or someone else in, since that name was remembered, and the
 * server hasn't said so either.
 */
export function isStillOwner(username: string): boolean {
  const stored = read(OWNER_KEY);
  return stored === username || (stored === null && unkept === username);
}

/** Those of this page to tell when it learns itself that its owner is gone: the `storage` event goes to other tabs only. */
const hereListeners = new Set<() => void>();

/**
 * The server has said that the session here isn't `username`'s. The pages then ask who it is, as they do when another tab
 * has changed the name. What is remembered of whoever has signed in meanwhile stays.
 */
export function disown(username: string): void {
  if (isStillOwner(username)) {
    unkept = null;
    forgetRemembered();
  }
  for (const listener of hereListeners) listener();
}

/** Remembers what `username` was shown, unless another tab has signed that person out since this page asked. */
export function rememberToday(username: string, kept: KeptToday): void {
  if (read(OWNER_KEY) !== username) return;
  lastToday = { username, kept };
  write(TODAY_KEY, { username, askedOn: kept.askedOn, answer: kept.answer });
}

/** The stored answer of `username`; an entry of anyone else, or from an older version, counts as none. */
function storedToday(username: string): KeptToday | null {
  const entry = read(TODAY_KEY);
  if (typeof entry !== "object" || entry === null) return null;
  const stored = entry as Partial<Record<"username" | "askedOn" | "answer", unknown>>;
  const askedOn = daySchema.safeParse(stored.askedOn);
  const answer = todaySchema.safeParse(stored.answer);
  if (stored.username !== username || !askedOn.success || !answer.success) return null;
  return { askedOn: askedOn.data, answer: answer.data };
}

/**
 * The last answer `username` was shown here: the stored one, or else this page's own while the browser has that name. A
 * name that couldn't be written doesn't count, since its page never hears of a sign-out in another tab.
 */
export function rememberedToday(username: string): KeptToday | null {
  const stored = storedToday(username);
  if (stored !== null) lastToday = { username, kept: stored };
  return lastToday?.username === username && read(OWNER_KEY) === username ? lastToday.kept : stored;
}

/** Whose page can open without the server: nobody's unless the name is here with an answer that belongs to it. */
function rememberedOwner(): string | null {
  const username = read(OWNER_KEY);
  return typeof username === "string" && rememberedToday(username) !== null ? username : null;
}

function subscribe(onChange: () => void): () => void {
  // Another tab may sign out, or sign someone else in. A page the browser had frozen looks again when it is shown.
  hereListeners.add(onChange);
  window.addEventListener("storage", onChange);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    hereListeners.delete(onChange);
    window.removeEventListener("storage", onChange);
    document.removeEventListener("visibilitychange", onChange);
  };
}

/** Calls when another tab has written the name of an owner: somebody is signed in there. */
export function onNameWritten(listener: () => void): () => void {
  const heard = ({ key, newValue }: StorageEvent) => {
    if (key === OWNER_KEY && newValue !== null) listener();
  };
  window.addEventListener("storage", heard);
  return () => window.removeEventListener("storage", heard);
}

export function useRememberedOwner(): string | null {
  return useSyncExternalStore(subscribe, rememberedOwner);
}

/** {@link isStillOwner} for the name a page was given; true while it has none. */
export function useStillOwner(username: string | null): boolean {
  return useSyncExternalStore(subscribe, () => username === null || isStillOwner(username));
}
