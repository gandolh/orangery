import { appBase } from "../../lib/base";
import type { PushApp } from "../../../vendor/push/push.js";
import { deletePushSubscription, getPushKey, savePushSubscription } from "./api";

const base = appBase();

/** Orangery, as the push library sees it. The dev server's page registers the worker here, when turned on. */
export const push: PushApp = {
  scope: base,
  registerUrl: `${base}sw.js`,
  key: getPushKey,
  save: savePushSubscription,
  delete: deletePushSubscription,
};
