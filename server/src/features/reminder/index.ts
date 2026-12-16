import type { FastifyInstance } from "fastify";
import type { Db } from "../../db/open.js";
import type { PushService, PushSubscriptionStore } from "../push/index.js";
import { createEveningReminder, startReminderTimer, TICK_MS } from "./evening.js";
import { createSentLog } from "./sent-log.js";

export interface EveningReminderOptions {
  db: Db;
  push: PushService | undefined;
  subscriptions: PushSubscriptionStore;
  bottlesOn(userId: string, day: string): number;
  webBase: string;
  now: () => Date;
  tickMs?: number;
}

/** Starts the 20:00 tick for the app's life; with no VAPID keys there is nothing to send, so it doesn't start. */
export function startEveningReminder(app: FastifyInstance, options: EveningReminderOptions): void {
  const { push } = options;
  if (push === undefined) {
    app.log.info("VAPID_* are not set: the evening reminder is off.");
    return;
  }
  const reminder = createEveningReminder({ ...options, push, sentLog: createSentLog(options.db) });
  const timer = startReminderTimer(reminder, app.log, options.tickMs ?? TICK_MS);
  app.addHook("onClose", () => timer.stop());
}
