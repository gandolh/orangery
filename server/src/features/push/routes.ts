import {
  pushKeySchema,
  pushSubscriptionDeleteSchema,
  pushSubscriptionInputSchema,
  pushTestResultSchema,
} from "@orangery/shared";
import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import { z } from "zod";
import { ApiError } from "../../lib/api-error.js";
import { currentUserId } from "../../plugins/auth/guard.js";
import type { PushService } from "./service.js";
import type { PushSubscriptionStore } from "./store.js";

export interface PushRoutesOptions {
  webBase: string;
  push: PushService | undefined;
  subscriptions: PushSubscriptionStore;
}

/**
 * A device's subscription to the evening reminder, and a test push. With no VAPID keys the key, the save and the test
 * answer 404, but a delete still answers 204, so a browser can always drop its subscription.
 */
export const pushRoutes: FastifyPluginAsyncZod<PushRoutesOptions> = async (app, { webBase, push, subscriptions }) => {
  const pushOn = (): PushService => {
    if (push === undefined) throw new ApiError("not_found", "The evening reminder isn't set up on this server.");
    return push;
  };

  app.get("/api/push/key", { schema: { response: { 200: pushKeySchema } } }, (request) => {
    currentUserId(request);
    return { publicKey: pushOn().publicKey };
  });

  app.put(
    "/api/push/subscriptions",
    { schema: { body: pushSubscriptionInputSchema, response: { 204: z.null() } } },
    (request, reply) => {
      const userId = currentUserId(request);
      pushOn();
      const { endpoint, keys } = request.body;
      subscriptions.save(userId, { endpoint, p256dh: keys.p256dh, auth: keys.auth });
      reply.code(204);
      return null;
    },
  );

  app.delete(
    "/api/push/subscriptions",
    { schema: { body: pushSubscriptionDeleteSchema, response: { 204: z.null() } } },
    (request, reply) => {
      subscriptions.remove(currentUserId(request), request.body.endpoint);
      reply.code(204);
      return null;
    },
  );

  app.post("/api/push/test", { schema: { response: { 200: pushTestResultSchema } } }, async (request) => {
    const userId = currentUserId(request);
    return pushOn().sendToUser(userId, {
      title: "The evening reminder is on",
      body: "At 20:00, on a day short of four bottles, Orangery says how many are left.",
      url: webBase,
      tag: "orangery-test",
    });
  });
};
