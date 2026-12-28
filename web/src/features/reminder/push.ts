import { appBase } from "../../lib/base";
import type { PushApp } from "../../../vendor/push/push.js";
import { deletePushSubscription, getPushKey, savePushSubscription } from "./api";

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
