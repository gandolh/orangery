import { apiRequest, currentPageOwner, isApiError } from "../../lib/api";
import { appBase } from "../../lib/base";
import { disablePush, forgetPush, readPushState, type PushApp, type PushState } from "../../../vendor/push/push.js";
import { deletePushSubscription, getPushKey, savePushSubscription } from "./api";
import { holdReminder, releaseReminder, reminderHolder } from "./holder";

const base = appBase();

/**
 * Orangery, as the push library sees it, for one person: each of its requests names `owner`. An action makes its own when
 * it starts. The dev server's page registers the worker here, when turned on.
 */
export function pushFor(owner: string | null): PushApp {
  return {
    scope: base,
    registerUrl: `${base}sw.js`,
    key: () => getPushKey(owner),
    save: (subscription) => savePushSubscription(subscription, owner),
    delete: (endpoint) => deletePushSubscription(endpoint, owner),
  };
}

/** How long an action waits to hear whose the session is. The removal of the device takes as long at most. */
const ASK_MS = 2_000;

/** Whether the server says that the session is somebody else's than `owner`'s. No clear answer in time is a no. */
export async function isSomebodyElses(owner: string): Promise<boolean> {
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), ASK_MS);
  try {
    // Every request names a person, and this is the lightest one. What it answers isn't used.
    await apiRequest("/api/push/key", { signal: limit.signal, owner });
    return false;
  } catch (error) {
    return isApiError(error, "other_account");
  } finally {
    clearTimeout(timer);
  }
}

/** Ends the reminder in this browser, whoever turned it on. Rejects when the browser can't, and then nothing has changed. */
export async function endReminder(push: PushApp): Promise<void> {
  const holder = reminderHolder();
  await disablePush(push);
  releaseReminder(holder);
}

/** Whether this browser still has a subscription, as far as it says. */
async function isSubscribed(): Promise<boolean> {
  try {
    const registration = await navigator.serviceWorker.getRegistration(base);
    return registration !== undefined && (await registration.pushManager.getSubscription()) !== null;
  } catch {
    return true;
  }
}

/**
 * Ends the reminder in this browser for a sign-out: it takes two seconds at most and says nothing when it can't. The
 * name then stays, so that the next person's page ends it.
 */
export async function forgetReminder(owner: string | null): Promise<void> {
  const holder = reminderHolder();
  await forgetPush(pushFor(owner));
  if (holder !== null && !(await isSubscribed())) releaseReminder(holder);
}

/**
 * What the reminder is in this browser, for the person whose page this is; one that is on is saved on the server again.
 * A reminder that somebody else turned on is ended instead, once the server has said that the session is this person's:
 * a page left behind is refused there, and changes nothing.
 */
export async function readReminder(): Promise<PushState> {
  const owner = currentPageOwner();
  const push = pushFor(owner);
  const isAnothers = () => {
    const holder = reminderHolder();
    return owner !== null && holder !== null && holder !== owner;
  };
  if (isAnothers()) {
    await push.key();
    // The switch may have been turned on here while the server was asked.
    if (isAnothers()) await endReminder(push);
  }
  const state = await readPushState(push);
  // A device from before the name was kept, or one that had no room for it.
  if (state === "on" && owner !== null && reminderHolder() === null) holdReminder(owner);
  return state;
}
