import { dayOf } from "@orangery/shared";
import { readPushState } from "../../../vendor/push/push.js";
import { currentPageOwner } from "../../lib/api";
import { pushFor } from "./push";

/** The evening reminder's tag. The test push has another, and stays until it is pressed. */
const REMINDER_TAG = "orangery-reminder";

/** The day the worker showed a notification on, or null for one from a worker that didn't write it down. */
function shownOn(data: unknown): string | null {
  const { at } = (data ?? {}) as { at?: unknown };
  return typeof at === "number" ? dayOf(at) : null;
}

/**
 * Takes the evening reminder out of the notifications when it is no longer true: `today` is full, or the reminder came
 * on an earlier day. Where there is no service worker, no permission or no way to list them, nothing happens.
 */
export async function closeReminder(today: string, full: boolean): Promise<void> {
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration === undefined) return;
    for (const notification of await registration.getNotifications({ tag: REMINDER_TAG })) {
      const day = shownOn(notification.data);
      if (full || (day !== null && day < today)) notification.close();
    }
  } catch {
    // The reminder stays, as it did before the page looked.
  }
}

/**
 * Saves this browser's subscription on the server again, which may have forgotten it. A browser that has none is left as
 * it is: the reminder was turned off in it. Nobody hears how it went, and the next opening tries again.
 */
export async function renewReminder(): Promise<void> {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  await readPushState(pushFor(currentPageOwner())).catch(() => undefined);
}
