import webpush from "web-push";
import type { VapidKeys } from "../../config.js";
import {
  webPushSender as librarySender,
  type SendNotification,
  type SendPushWithTtl,
} from "../../../vendor/push/push-server.js";

export { PUSH_TIMEOUT_MS, type SendPushWithTtl as SendPush } from "../../../vendor/push/push-server.js";

/** How long a push service keeps a push for a device that is off, unless the send says otherwise. */
export const PUSH_TTL_SECONDS = 60 * 60;

/**
 * Web Push at high urgency, so a phone saving battery doesn't hold it back: a reminder that arrives hours late is
 * noise.
 */
export function webPushSender(
  vapid: VapidKeys,
  sendNotification: SendNotification = webpush.sendNotification,
): SendPushWithTtl {
  return librarySender(vapid, { sendNotification, ttlSeconds: PUSH_TTL_SECONDS, urgency: "high" });
}
