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
import type { PushResult, PushService, PushSubscriptionStore } from "../push/index.js";
import type { SentLog } from "./sent-log.js";

/** How often the server looks at the clock. */
export const TICK_MS = 60_000;

/** The wait before each new try of a push that failed for a passing reason, counted from the try before it. */
const RETRY_AFTER_MINUTES = [1, 5, 15, 30, 60];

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
  /** Sends the reminders and new tries due now; answers how many owners it reminded for the first time. */
  tick(): Promise<{ sent: number }>;
}

export function reminderPayload(left: number, webBase: string): PushPayload {
  return { ...reminderText(left), url: webBase, tag: "orangery-reminder" };
}

/** A device waiting for another try at a day's reminder. */
interface Waiting {
  userId: string;
  day: string;
  /** How many new tries it has had when the next one has run. */
  tries: number;
  dueMinute: number;
}

const minuteOf = (date: Date): number => Math.floor(date.getTime() / 60_000);

/**
 * From 20:00 Bucharest time to midnight, each owner with a subscribed device and a day short of four bottles gets one
 * push. The day is claimed before the first try, so a restart, a slow tick or a second process never sends it twice.
 * A device whose push failed for a passing reason is tried again on its own, while the day lasts and is still short.
 * Those waiting tries are kept in memory, so a restart drops them. The push lives until midnight, so a phone that
 * comes online the next day gets nothing stale.
 */
export function createEveningReminder(deps: EveningReminderDeps): EveningReminder {
  const waiting = new Map<string, Waiting>();

  function waitFor(userId: string, day: string, tries: number, now: Date, { retry }: PushResult): void {
    const delay = RETRY_AFTER_MINUTES[tries];
    if (delay === undefined) return;
    for (const endpoint of retry) {
      waiting.set(endpoint, { userId, day, tries: tries + 1, dueMinute: minuteOf(now) + delay });
    }
  }

  return {
    async tick() {
      const now = deps.now();
      const today = dayOf(now);
      for (const [endpoint, device] of waiting) {
        if (device.day !== today) waiting.delete(endpoint);
      }
      if (minutesIntoDay(now) < REMINDER_AT_MINUTES) return { sent: 0 };
      const ttlSeconds = Math.max(1, Math.floor((dayStart(addDays(today, 1)) - now.getTime()) / 1000));
      const leftFor = (userId: string) => BOTTLES_PER_DAY - deps.bottlesOn(userId, today);
      const sends: Promise<void>[] = [];

      for (const [endpoint, { userId, tries, dueMinute }] of waiting) {
        if (minuteOf(now) < dueMinute) continue;
        waiting.delete(endpoint);
        const left = leftFor(userId);
        if (left <= 0) continue;
        sends.push(
          deps.push
            .sendToDevice(userId, endpoint, reminderPayload(left, deps.webBase), ttlSeconds)
            .then((result) => waitFor(userId, today, tries, now, result)),
        );
      }

      let reminded = 0;
      for (const userId of deps.subscriptions.userIds()) {
        const left = leftFor(userId);
        if (left <= 0 || !deps.sentLog.claim(userId, today, now.toISOString())) continue;
        reminded += 1;
        sends.push(
          deps.push
            .sendToUser(userId, reminderPayload(left, deps.webBase), ttlSeconds)
            .then((result) => waitFor(userId, today, 0, now, result)),
        );
      }

      await Promise.all(sends);
      deps.sentLog.prune(addDays(today, -CLAIMS_KEPT_DAYS));
      return { sent: reminded };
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
