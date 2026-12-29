/** The entry with the name of the person who turned the reminder on in this browser, as `orangery.owner` has one. */
const HOLDER_KEY = "orangery.reminder";

/** Who turned the reminder on here, or null when the browser doesn't say. */
export function reminderHolder(): string | null {
  try {
    const username: unknown = JSON.parse(localStorage.getItem(HOLDER_KEY) ?? "null");
    return typeof username === "string" ? username : null;
  } catch {
    return null;
  }
}

function forget(): void {
  try {
    localStorage.removeItem(HOLDER_KEY);
  } catch {
    // Storage is blocked, so there is no entry either.
  }
}

/** Writes down who turned the reminder on. When that fails the older name goes, which would be somebody else's. */
export function holdReminder(username: string): void {
  try {
    localStorage.setItem(HOLDER_KEY, JSON.stringify(username));
  } catch {
    forget();
  }
}

/** Forgets `holder`, whose reminder has ended. A name written meanwhile, by a switch that was turned on, stays. */
export function releaseReminder(holder: string | null): void {
  if (reminderHolder() === holder) forget();
}
