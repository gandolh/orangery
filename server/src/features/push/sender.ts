import webpush, { type RequestOptions, type SendResult } from "web-push";
import type { VapidKeys } from "../../config.js";

/** How long a push service keeps a push for a device that is off, unless the send says otherwise. */
export const PUSH_TTL_SECONDS = 60 * 60;
export const PUSH_TIMEOUT_MS = 10_000;

export interface PushTarget {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** Sends one push; `ttlSeconds` is how long the push service may hold it for a device that is off. */
export type SendPush = (target: PushTarget, payload: string, ttlSeconds: number) => Promise<void>;

type SendNotification = (subscription: PushTarget, payload: string, options: RequestOptions) => Promise<SendResult>;

/**
 * Web Push at high urgency, so a phone saving battery doesn't hold it back: a reminder that arrives hours late is
 * noise.
 */
export function webPushSender(
  vapid: VapidKeys,
  sendNotification: SendNotification = webpush.sendNotification,
): SendPush {
  const vapidDetails = { subject: vapid.subject, publicKey: vapid.publicKey, privateKey: vapid.privateKey };
  return async (target, payload, ttlSeconds) => {
    await sendNotification(target, payload, {
      vapidDetails,
      TTL: ttlSeconds,
      urgency: "high",
      timeout: PUSH_TIMEOUT_MS,
    });
  };
}
