import { addDays, dayOf, dayStart, type DayWriteResult, type Today } from "@orangery/shared";
import { ApiError, isApiError } from "../../lib/api";
import { moveToDay, type Pending } from "./model";

/** Where the counts waiting to be sent are kept, so they outlive a closed page. */
export interface PendingStore {
  load(): Pending;
  save(pending: Pending): void;
}

/** A pending store in localStorage under one key; a broken or missing entry reads as nothing waiting. */
export function storedPending(key: string, storage: Storage): PendingStore {
  return {
    load() {
      try {
        const value: unknown = JSON.parse(storage.getItem(key) ?? "{}");
        if (typeof value !== "object" || value === null) return {};
        return Object.fromEntries(
          Object.entries(value).filter((entry): entry is [string, number] => Number.isInteger(entry[1])),
        );
      } catch {
        return {};
      }
    },
    save(pending) {
      if (Object.keys(pending).length === 0) storage.removeItem(key);
      else storage.setItem(key, JSON.stringify(pending));
    },
  };
}

export interface SyncTransport {
  fetchToday(): Promise<Today>;
  sendDay(day: string, bottles: number): Promise<DayWriteResult>;
}

export interface SyncState {
  /** The server's last answer, moved to a later day if midnight passed offline. */
  answer: Today | null;
  /** Counts set on this device and not yet confirmed. */
  pending: Pending;
  /** True while counts wait for the network or for the server to answer. */
  waiting: boolean;
  /** Why the first answer couldn't be loaded. */
  loadError: ApiError | null;
}

export interface SyncEvents {
  /** A write the server refused; its count has been dropped and the page asks again. */
  onRefused?(day: string, error: ApiError): void;
  /** A write the server took, with its answer. */
  onWritten?(result: DayWriteResult): void;
}

export interface SyncOptions {
  /** The clock, for the midnight move. */
  now?: () => number;
  /** How long to wait before trying again without a network or a server. */
  retryMs?: number;
}

export interface DaySync {
  state(): SyncState;
  subscribe(listener: () => void): () => void;
  /** Sets a day's count on this device and sends it. */
  set(day: string, bottles: number): void;
  /** Sends what waits, then asks the server for Today. */
  refresh(): void;
  stop(): void;
}

const HOUR = 3_600_000;

function asApiError(error: unknown): ApiError {
  if (isApiError(error)) return error;
  return new ApiError(0, "bad_response", "Something went wrong on this page. Reload it.", { cause: error });
}

/**
 * Whether a failed request says nothing about the count: the server wasn't reached, is down or busy, or did the work
 * and sent an answer this page can't read. Sending the same count again is harmless.
 */
function isRetryable({ code, status }: ApiError): boolean {
  if (code === "network" || status === 429 || status >= 500) return true;
  return code === "bad_response" && status >= 200 && status < 300;
}

/**
 * Keeps Today in step with the server. One loop sends the waiting counts, oldest day first, and then asks for Today,
 * one request at a time, so a late answer never overwrites a newer one. A count is set rather than added, so sending
 * one twice is harmless.
 */
export function createDaySync(
  transport: SyncTransport,
  store: PendingStore,
  events: SyncEvents = {},
  { now = () => Date.now(), retryMs = 30_000 }: SyncOptions = {},
): DaySync {
  let state: SyncState = { answer: null, pending: store.load(), waiting: false, loadError: null };
  let offline = false;
  let refreshWanted = true;
  let running = false;
  let stopped = false;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let midnightTimer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();

  function update(patch: Partial<SyncState>): void {
    const next = { ...state, ...patch };
    next.waiting = offline && Object.keys(next.pending).length > 0;
    state = next;
    for (const listener of listeners) listener();
  }

  function setPending(pending: Pending): void {
    store.save(pending);
    update({ pending });
  }

  function scheduleMidnight(): void {
    clearTimeout(midnightTimer);
    if (stopped || state.answer === null) return;
    const untilTomorrow = dayStart(addDays(state.answer.today, 1)) - now();
    if (untilTomorrow > HOUR) {
      // A long timer drifts while a phone sleeps, and one past 24.8 days overflows: look again in an hour.
      midnightTimer = setTimeout(scheduleMidnight, HOUR);
    } else {
      // Past midnight already (the server's clock runs behind this one): ask again shortly.
      midnightTimer = setTimeout(refresh, untilTomorrow > 0 ? untilTomorrow : 5_000);
    }
  }

  function wentOffline(): void {
    offline = true;
    refreshWanted = true;
    const answer = state.answer;
    const today = dayOf(now());
    update({ answer: answer === null ? null : moveToDay(answer, state.pending, today) });
    clearTimeout(retryTimer);
    retryTimer = setTimeout(refresh, retryMs);
  }

  function cameOnline(): void {
    if (!offline) return;
    offline = false;
    clearTimeout(retryTimer);
  }

  /** Sends the oldest waiting count; false when the loop should stop. */
  async function sendOne(day: string, bottles: number): Promise<boolean> {
    try {
      const result = await transport.sendDay(day, bottles);
      cameOnline();
      const pending = { ...state.pending };
      if (pending[day] === bottles) delete pending[day];
      store.save(pending);
      update({ answer: result.today, pending, loadError: null });
      events.onWritten?.(result);
      return true;
    } catch (error) {
      const failure = asApiError(error);
      if (isRetryable(failure)) {
        wentOffline();
        return false;
      }
      if (failure.code === "signed_out") return false;
      refreshWanted = true;
      const pending = { ...state.pending };
      // A newer count was set while this one was on its way: it goes next and gets its own answer.
      if (pending[day] !== bottles) return true;
      delete pending[day];
      setPending(pending);
      events.onRefused?.(day, failure);
      return true;
    }
  }

  async function fetchOne(): Promise<boolean> {
    refreshWanted = false;
    try {
      const answer = await transport.fetchToday();
      cameOnline();
      update({ answer, loadError: null });
      return true;
    } catch (error) {
      const failure = asApiError(error);
      if (isRetryable(failure)) wentOffline();
      if (state.answer === null && failure.code !== "signed_out") update({ loadError: failure });
      return false;
    }
  }

  async function run(): Promise<void> {
    if (running || stopped) return;
    running = true;
    try {
      for (;;) {
        if (stopped) return;
        const day = Object.keys(state.pending).sort()[0];
        const bottles = day === undefined ? undefined : state.pending[day];
        if (day !== undefined && bottles !== undefined) {
          if (!(await sendOne(day, bottles))) return;
        } else if (refreshWanted) {
          if (!(await fetchOne())) return;
        } else {
          return;
        }
      }
    } finally {
      running = false;
      scheduleMidnight();
    }
  }

  function refresh(): void {
    refreshWanted = true;
    void run();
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
      setPending({ ...state.pending, [day]: bottles });
      void run();
    },
    refresh,
    stop() {
      stopped = true;
      clearTimeout(retryTimer);
      clearTimeout(midnightTimer);
      listeners.clear();
    },
  };
}
