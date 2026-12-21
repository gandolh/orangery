import { appBase } from "../../lib/base";
import { pushRegistration as registrationFor } from "../../../vendor/push/push.js";

export {
  base64UrlToBytes,
  isIos,
  pushSupport,
  readEnvironment,
  sameKey,
  subscribeWith,
  subscriptionBody,
} from "../../../vendor/push/push.js";
export type { PushEnvironment } from "../../../vendor/push/push.js";

/** The worker already registered for Orangery, if any, without registering one. */
export async function currentRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  return (await navigator.serviceWorker.getRegistration(appBase())) ?? null;
}

/**
 * The active worker push needs. A built page registered it on load; the dev server's page registers it here, when
 * the reminder is turned on. Null when it doesn't become active in time.
 */
export function pushRegistration(): Promise<ServiceWorkerRegistration | null> {
  const base = appBase();
  return registrationFor(base, { registerUrl: `${base}sw.js` });
}
