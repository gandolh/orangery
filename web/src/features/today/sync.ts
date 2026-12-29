import { addDays, dayOf, dayStart, type DayWriteResult, type Today } from "@orangery/shared";
import { asApiError, mayBeDone, type ApiError } from "../../lib/api";
import type { KeptToday } from "../auth";
import { cheerSentHere, cheersSentElsewhere, type Taps } from "./lostCheers";
import { daysBetween, moveToDay, type Count, type Pending } from "./model";
import type { PendingStore } from "./pending";

export { storedPending, type PendingStore } from "./pending";

/** Where the last answer is kept for a page that opens without the server. */
export interface AnswerStore {
  load(): KeptToday | null;
  save(kept: KeptToday): void;
}

const NOTHING_KEPT: AnswerStore = { load: () => null, save: () => undefined };

export interface SyncTransport {
  fetchToday(): Promise<Today>;
  sendDay(day: string, count: Count): Promise<DayWriteResult>;
}

export interface SyncState {
  /**
   * The server's last answer, or the kept one while the server can't be asked, moved to a later day if midnight has
   * passed on this device since it was asked for.
   */
  answer: Today | null;
  /** Counts set on this device and not yet confirmed, as this page last read them. */
  pending: Pending;
  /** True while counts wait for the network or for the server to answer. */
  waiting: boolean;
  /** True while one of the counts that wait isn't stored: closing this page loses it. */
  unsaved: boolean;
  /** Why the first answer couldn't be loaded. */
  loadError: ApiError | null;
  /** The last failure, when it was an answer that came whole and this page can't read. Trying again doesn't help then. */
  unreadable: ApiError | null;
}

export interface SyncEvents {
  /** A write the server refused; its count has been dropped and the page asks again. */
  onRefused?(day: string, error: ApiError): void;
  /**
   * A write the server took, with its answer. When the answer to an earlier try of it was lost, the cheer that went with
   * that one is in this one. Another tab may have made the later try: then this comes with the next answer for Today.
   */
  onWritten?(result: DayWriteResult): void;
}

export interface SyncOptions {
  /** The clock, for the midnight move. */
  now?: () => number;
  /** How long to wait before trying again without a network, a server or room for a count. */
  retryMs?: number;
  /** Keeps each answer for the next page. */
  answers?: AnswerStore;
  /**
   * Whether the page knows whose session it has. While it doesn't, it sends and asks nothing and shows the kept answer;
   * whoever finds out calls `refresh()`.
   */
  mayAsk?: () => boolean;
}

export interface DaySync {
  state(): SyncState;
  subscribe(listener: () => void): () => void;
  /**
   * Sets the count of the day on screen and sends it. When that day is over it sets nothing: the page moves to the new
   * day and asks for it.
   */
  set(day: string, bottles: number): void;
  /**
   * Moves the page to the new day if midnight has passed, reads what waits, which another tab may have changed, sends it
   * and asks the server for Today.
   */
  refresh(): void;
  /** As `refresh()`, for a window that got the focus, but it starts nothing while a request is already out. */
  focus(): void;
  /**
   * Asks for Today again, unless a request is already out. For the page that stays on the screen: like the midnight
   * timer it doesn't move the page first.
   */
  poll(): void;
  stop(): void;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const SERVER_BEHIND_MS = 5_000;

/**
 * The day to count from on this device for an answer it asked for at `askedAt`: the day it was here then. Within a minute
 * of midnight it is the server's day, since two good clocks can differ by seconds. Otherwise a page that asked just before
 * midnight and got the new day would move one day too far in the morning.
 */
function dayAskedOn(askedAt: number, serverDay: string): string {
  const nearServerDay = dayOf(askedAt - MINUTE) === serverDay || dayOf(askedAt + MINUTE) === serverDay;
  return nearServerDay ? serverDay : dayOf(askedAt);
}

/**
 * Whether a failed write says nothing about the count: the server wasn't reached, is down or busy, did the work and sent
 * an answer this page can't read, or has somebody else's session. Sending the same count again is harmless.
 */
function isRetryable(failure: ApiError): boolean {
  return mayBeDone(failure) || failure.status === 429 || failure.code === "other_account";
}

/** Whether the server itself failed on a write. It may do so for one day only; the other failures would meet every day. */
function failedInside({ status, code }: ApiError): boolean {
  return status === 500 && code === "internal";
}

/**
 * Keeps Today in step with the server. One loop sends the waiting counts, oldest day first, and then asks for Today,
 * one request at a time, so a late answer never overwrites a newer one. A count is set rather than added, so sending
 * one twice is harmless, and it carries when it was set, so the server can refuse one that is older than what it has.
 */
export function createDaySync(
  transport: SyncTransport,
  store: PendingStore,
  events: SyncEvents = {},
  { now = () => Date.now(), retryMs = 30_000, answers = NOTHING_KEPT, mayAsk = () => true }: SyncOptions = {},
): DaySync {
  let state: SyncState = {
    answer: null,
    pending: store.load(),
    waiting: false,
    unsaved: false,
    loadError: null,
    unreadable: null,
  };
  let offline = false;
  let refreshWanted = true;
  let running = false;
  let stopped = false;
  /** Undefined while no retry is planned. */
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let midnightTimer: ReturnType<typeof setTimeout> | undefined;
  /** This device's day for the answer on screen. Its clock may be days off the server's, so it is compared with itself. */
  let askedOn = "";
  /** How long to wait before the next question while midnight has passed here and not on the server. */
  let serverBehindMs = SERVER_BEHIND_MS;
  const listeners = new Set<() => void>();
  const tapped: Taps = new Map();
  /**
   * The counts the server failed on in this run of the loop, one for a day, by set time. They stay stored; the run goes
   * on without them, and the next one starts with them again.
   */
  const aside = new Map<string, { setAt: number; failure: ApiError }>();

  function update(patch: Partial<SyncState>): void {
    const next = { ...state, ...patch };
    next.waiting = offline && Object.keys(next.pending).length > 0;
    next.unsaved = next.waiting && store.holdsAlone();
    if (next.answer?.today !== state.answer?.today) serverBehindMs = SERVER_BEHIND_MS;
    state = next;
    for (const listener of listeners) listener();
  }

  /**
   * Takes a count the server has answered off what waits, and out of `tapped`. A newer count for the day stays, and
   * another tab may have taken this one off already: `dropped` is then false.
   */
  function takeOff(day: string, count: Count): { pending: Pending; dropped: boolean } {
    if (tapped.get(day)?.setAt === count.setAt) tapped.delete(day);
    const pending = { ...store.load() };
    const dropped = pending[day]?.setAt === count.setAt;
    if (dropped) {
      delete pending[day];
      store.save(pending);
    }
    return { pending, dropped };
  }

  function isAside(day: string, pending: Pending): boolean {
    const count = pending[day];
    return count !== undefined && aside.get(day)?.setAt === count.setAt;
  }

  /** Why a count that was set aside still waits, or undefined when none does. */
  function asideFor(pending: Pending): ApiError | undefined {
    const day = Object.keys(pending).find((each) => isAside(each, pending));
    return day === undefined ? undefined : aside.get(day)?.failure;
  }

  function scheduleMidnight(): void {
    clearTimeout(midnightTimer);
    if (stopped || state.answer === null) return;
    const untilTomorrow = dayStart(addDays(state.answer.today, 1)) - now();
    if (untilTomorrow > HOUR) {
      // A long timer drifts while a phone sleeps, and one past 24.8 days overflows: look again in an hour.
      midnightTimer = setTimeout(scheduleMidnight, HOUR);
    } else if (untilTomorrow > 0) {
      midnightTimer = setTimeout(ask, untilTomorrow);
    } else {
      // Past midnight already (the server's clock runs behind this one): ask again shortly, then less and less often.
      midnightTimer = setTimeout(() => {
        serverBehindMs = Math.min(serverBehindMs * 2, HOUR);
        ask();
      }, serverBehindMs);
    }
  }

  /** Puts an answer on the page, moved by the days that have begun on this device since `asked`, its day when it asked. */
  function place(answer: Today, asked: string): void {
    const today = dayOf(now());
    askedOn = today > asked ? today : asked;
    const day = addDays(answer.today, daysBetween(asked, askedOn));
    update({ answer: moveToDay(answer, store.load(), day), loadError: null });
  }

  function moveOn(): void {
    if (state.answer !== null && dayOf(now()) > askedOn) place(state.answer, askedOn);
  }

  /**
   * Goes on without the server. A page that has no answer yet starts from the kept one, and a page that may not ask
   * reads it again each time, since another tab may have been given a newer one.
   */
  function goOnAlone(unreadable: ApiError | null = null): void {
    offline = true;
    refreshWanted = true;
    const kept = state.answer === null || !mayAsk() ? answers.load() : null;
    if (kept === null) moveOn();
    else place(kept.answer, kept.askedOn);
    update({ unreadable }); // `waiting` follows `offline`
  }

  function forgetRetry(): void {
    clearTimeout(retryTimer);
    retryTimer = undefined;
  }

  function retryLater(): void {
    forgetRetry();
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      refresh();
    }, retryMs);
  }

  function wentOffline(failure: ApiError): void {
    goOnAlone(failure.code === "unknown_answer" ? failure : null);
    if (state.answer === null && failure.code !== "other_account") update({ loadError: failure });
    retryLater();
  }

  /** The server answered. While a count that was set aside is in `pending`, the page still waits and its timer runs on. */
  function cameOnline(pending: Pending): void {
    if (!offline || asideFor(pending) !== undefined) return;
    offline = false;
    forgetRetry();
  }

  function show(answer: Today, askedAt: number, pending: Pending): void {
    cameOnline(pending);
    askedOn = dayAskedOn(askedAt, answer.today);
    update({ answer, pending, loadError: null, unreadable: null });
    answers.save({ askedOn, answer });
  }

  /**
   * Sends a waiting count; false when the loop should stop. A page that was left while the count was on its way
   * does nothing with the answer: the next page has loaded what waits, may have changed it, and sends the count again.
   */
  async function sendOne(day: string, count: Count): Promise<boolean> {
    const askedAt = now();
    const last = tapped.get(day);
    const tap = last?.setAt === count.setAt ? last : undefined;
    const before = state.answer;
    try {
      const result = await transport.sendDay(day, count);
      if (stopped) return false;
      show(result.today, askedAt, takeOff(day, count).pending);
      events.onWritten?.({ ...result, cheer: cheerSentHere(tapped, tap, result, day) });
      return true;
    } catch (error) {
      if (stopped) return false;
      const failure = asApiError(error);
      if (isRetryable(failure)) {
        // Otherwise nothing was done, so the next answer is the first one.
        if (tap !== undefined && mayBeDone(failure)) tap.before ??= before;
        if (failedInside(failure)) {
          aside.set(day, { setAt: count.setAt, failure });
          offline = true;
          update({ pending: store.load() });
          return true;
        }
        wentOffline(failure);
        return false;
      }
      if (failure.code === "signed_out") return false;
      refreshWanted = true;
      const { pending, dropped } = takeOff(day, count);
      update({ pending });
      // Otherwise a newer count goes next and gets its own answer, or another tab has said this one was refused.
      if (dropped) events.onRefused?.(day, failure);
      return true;
    }
  }

  /** Asks for Today; false when the loop should stop. It asks again later whatever went wrong, but not when signed out. */
  async function fetchOne(): Promise<boolean> {
    refreshWanted = false;
    const askedAt = now();
    const asked = state.pending;
    try {
      const answer = await transport.fetchToday();
      if (stopped) return false;
      const pending = store.load();
      show(answer, askedAt, pending);
      const cheers = cheersSentElsewhere(tapped, answer, asked, pending);
      for (const cheer of cheers) events.onWritten?.({ today: answer, cheer });
      return true;
    } catch (error) {
      if (stopped) return false;
      const failure = asApiError(error);
      if (failure.code === "signed_out") return false;
      wentOffline(failure);
      return false;
    }
  }

  /** The loop. Whatever starts it, and each step that lets it go on, has just read what waits into `state.pending`. */
  async function run(): Promise<void> {
    if (running || stopped) return;
    running = true;
    aside.clear();
    try {
      for (;;) {
        if (stopped) return;
        // Before each request: who is signed in can change while one is on its way.
        if (!mayAsk()) {
          goOnAlone();
          // The retry asks nothing then either, but it saves the count once the browser has room.
          if (state.unsaved && retryTimer === undefined) retryLater();
          return;
        }
        const day = Object.keys(state.pending)
          .filter((each) => !isAside(each, state.pending))
          .sort()[0];
        const count = day === undefined ? undefined : state.pending[day];
        if (day !== undefined && count !== undefined) {
          if (!(await sendOne(day, count))) return;
        } else if (refreshWanted) {
          if (!(await fetchOne())) return;
        } else {
          const failure = asideFor(state.pending);
          if (failure !== undefined) wentOffline(failure);
          return;
        }
      }
    } finally {
      running = false;
      scheduleMidnight();
    }
  }

  /** When a tap on a day is set: now, but always after the counts this browser knows, whatever its clock says. */
  function setTimeFor(day: string, pending: Pending): number {
    const known = Math.max(state.answer?.setAt[day] ?? 0, pending[day]?.setAt ?? 0);
    return Math.max(now(), known + 1);
  }

  /**
   * Sends what waits and asks for Today, after another try to save what the browser refused. At midnight this comes
   * without the move: this clock may be seconds ahead.
   */
  function ask(): void {
    refreshWanted = true;
    const pending = store.load();
    if (store.holdsAlone()) store.save(pending);
    update({ pending });
    void run();
  }

  function refresh(): void {
    moveOn();
    ask();
  }

  // A page that may not ask would only read the kept answer again, and it hears when that changes.
  function poll(): void {
    if (!running && mayAsk()) ask();
  }

  return {
    state: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set(day, bottles) {
      moveOn();
      if (state.answer !== null && state.answer.today !== day) {
        ask();
        return;
      }
      const known = store.load();
      const setAt = setTimeFor(day, known);
      const pending = { ...known, [day]: { bottles, setAt } };
      tapped.set(day, { setAt, before: null, played: [] });
      store.save(pending);
      update({ pending });
      void run();
    },
    refresh,
    focus() {
      moveOn();
      poll();
    },
    poll,
    stop() {
      stopped = true;
      forgetRetry();
      clearTimeout(midnightTimer);
      listeners.clear();
    },
  };
}
