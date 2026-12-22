import type { PushPayload } from "@orangery/shared";
import type { FastifyBaseLogger } from "fastify";
import type { VapidKeys } from "../../config.js";
import { deliverPush, pushServiceOf } from "../../../vendor/push/push-server.js";
import { PUSH_TTL_SECONDS, webPushSender, type SendPush } from "./sender.js";
import type { PushSubscriptionStore, StoredPushSubscription } from "./store.js";

export interface PushResult {
  sent: number;
  /** The endpoints whose push failed for a passing reason: no answer, 429, or a status of 500 and up. */
  retry: string[];
}

export interface PushService {
  readonly publicKey: string;
  /** Sends to each of the owner's devices; never throws. A device the push service says is gone is forgotten. */
  sendToUser(userId: string, payload: PushPayload, ttlSeconds?: number): Promise<PushResult>;
  /** The same for one of the owner's devices; sends nothing when the owner no longer has it. */
  sendToDevice(userId: string, endpoint: string, payload: PushPayload, ttlSeconds?: number): Promise<PushResult>;
}

export interface PushServiceDeps {
  vapid: VapidKeys;
  subscriptions: PushSubscriptionStore;
  log: Pick<FastifyBaseLogger, "info" | "warn">;
  send?: SendPush;
}

export function createPushService({
  vapid,
  subscriptions,
  log,
  send = webPushSender(vapid),
}: PushServiceDeps): PushService {
  type Outcome = "sent" | "retry" | "given-up";

  async function deliver(userId: string, sub: StoredPushSubscription, payload: string, ttl: number): Promise<Outcome> {
    const details = { userId, pushService: pushServiceOf(sub.endpoint) };
    const target = { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } };
    const outcome = await deliverPush(send, target, payload, ttl);
    if (outcome.kind === "gone") {
      subscriptions.forget(sub.endpoint);
      log.info({ ...details, statusCode: outcome.statusCode }, "push subscription expired; deleted");
      return "given-up";
    }
    if (outcome.kind === "failed") {
      log.warn({ ...details, statusCode: outcome.statusCode, reason: outcome.reason }, "push not delivered");
      return isPassing(outcome.statusCode) ? "retry" : "given-up";
    }
    subscriptions.markDelivered(sub.endpoint);
    return "sent";
  }

  async function deliverAll(
    userId: string,
    devices: StoredPushSubscription[],
    payload: PushPayload,
    ttlSeconds: number,
  ): Promise<PushResult> {
    const body = JSON.stringify(payload);
    const results = await Promise.all(
      devices.map(async (sub) => ({ sub, outcome: await deliver(userId, sub, body, ttlSeconds) })),
    );
    return {
      sent: results.filter(({ outcome }) => outcome === "sent").length,
      retry: results.filter(({ outcome }) => outcome === "retry").map(({ sub }) => sub.endpoint),
    };
  }

  return {
    publicKey: vapid.publicKey,
    sendToUser: (userId, payload, ttlSeconds = PUSH_TTL_SECONDS) =>
      deliverAll(userId, subscriptions.list(userId), payload, ttlSeconds),
    sendToDevice: (userId, endpoint, payload, ttlSeconds = PUSH_TTL_SECONDS) =>
      deliverAll(
        userId,
        subscriptions.list(userId).filter((sub) => sub.endpoint === endpoint),
        payload,
        ttlSeconds,
      ),
  };
}

function isPassing(statusCode: number | undefined): boolean {
  return statusCode === undefined || statusCode === 429 || statusCode >= 500;
}
