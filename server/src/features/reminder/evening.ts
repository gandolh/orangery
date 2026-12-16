import {
  addDays,
  BOTTLES_PER_DAY,
  dayOf,
  dayStart,
  minutesIntoDay,
  REMINDER_AT_MINUTES,
  reminderText,
  type PushPayload,
} from "@orangery/shared";
import type { FastifyBaseLogger } from "fastify";
import type { PushService, PushSubscriptionStore } from "../push/index.js";
import type { SentLog } from "./sent-log.js";

/** How often the server looks at the clock. */
export const TICK_MS = 60_000;

/** How long a day's claim is kept. */
const CLAIMS_KEPT_DAYS = 30;

export interface EveningReminderDeps {
  push: PushService;
  subscriptions: Pick<PushSubscriptionStore, "userIds">;
  /** Today's bottles for an owner. */
  bottlesOn(userId: string, day: string): number;
  sentLog: SentLog;
  webBase: string;
  now: () => Date;
}

export interface EveningReminder {
  /** Sends the reminders due now; answers how many owners it reminded. */
  tick(): Promise<{ sent: number }>;
}

export function reminderPayload(left: number, webBase: string): PushPayload {
  return { ...reminderText(left), url: webBase, tag: "orangery-reminder" };
}

/**
 * From 20:00 Bucharest time to midnight, each owner with a subscribed device and a day short of four bottles gets one
 * push. The day is claimed before the push goes out, so a restart, a slow tick or a second process never sends it
 * twice; a push that fails is not tried again. The push lives until midnight, so a phone that comes online the next
 * day gets nothing stale.
 */
export function createEveningReminder(deps: EveningReminderDeps): EveningReminder {
  return {
    async tick() {
      const now = deps.now();
      if (minutesIntoDay(now) < REMINDER_AT_MINUTES) return { sent: 0 };
      const today = dayOf(now);
      const ttlSeconds = Math.max(1, Math.floor((dayStart(addDays(today, 1)) - now.getTime()) / 1000));
      const sends: Promise<unknown>[] = [];
      for (const userId of deps.subscriptions.userIds()) {
        const left = BOTTLES_PER_DAY - deps.bottlesOn(userId, today);
        if (left <= 0 || !deps.sentLog.claim(userId, today, now.toISOString())) continue;
        sends.push(deps.push.sendToUser(userId, reminderPayload(left, deps.webBase), ttlSeconds));
      }
      await Promise.all(sends);
      deps.sentLog.prune(addDays(today, -CLAIMS_KEPT_DAYS));
      return { sent: sends.length };
    },
  };
}

export interface ReminderTimer {
  stop(): Promise<void>;
}

/** Ticks every `intervalMs`, never two at once; `stop` waits for a running tick. */
export function startReminderTimer(
  reminder: EveningReminder,
  log: Pick<FastifyBaseLogger, "error">,
  intervalMs = TICK_MS,
): ReminderTimer {
  let running: Promise<void> | null = null;
  const interval = setInterval(() => {
    if (running !== null) return;
    running = reminder
      .tick()
      .then(
        () => undefined,
        (error: unknown) => log.error({ err: error }, "evening reminder tick failed"),
      )
      .finally(() => {
        running = null;
      });
  }, intervalMs);
  interval.unref();
  return {
    async stop() {
      clearInterval(interval);
      await running;
    },
  };
}
