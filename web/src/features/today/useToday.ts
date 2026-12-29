import { dayWriteResultSchema, todaySchema, type Cheer, type Today } from "@orangery/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { notify } from "../../components/ui/Overlays";
import { apiRequest, type ApiError } from "../../lib/api";
import { authClient, isStillOwner, rememberedToday, rememberToday, TODAY_KEY, type Owner } from "../auth";
import { longDay, withPending } from "./model";
import {
  createDaySync,
  storedPending,
  type DaySync,
  type PendingStore,
  type SyncEvents,
  type SyncState,
  type SyncTransport,
} from "./sync";

const transport: SyncTransport = {
  fetchToday: () => apiRequest("/api/today", { schema: todaySchema }),
  sendDay: (day, count) => apiRequest(`/api/days/${day}`, { method: "PUT", body: count, schema: dayWriteResultSchema }),
};

/** How often a page on the screen asks again, for what another device has drunk meanwhile. */
const ASK_AGAIN_MS = 60_000;

const NOTHING_YET: SyncState = {
  answer: null,
  pending: {},
  waiting: false,
  unsaved: false,
  loadError: null,
  unreadable: null,
};

function whyRefused(day: string, error: ApiError): string {
  switch (error.code) {
    case "day_closed":
      return `The count for ${longDay(day)} came too late: only today and yesterday can change.`;
    case "older_count":
      return `Another device has a newer count for ${longDay(day)}.`;
    default:
      return error.message;
  }
}

function sayRefused(day: string, error: ApiError): void {
  notify("A bottle wasn't saved", { description: whyRefused(day, error), urgent: true });
}

/** The browser's storage, looked up at each use: where it is blocked, the look itself throws. */
const browserStorage: Pick<Storage, "getItem" | "setItem" | "removeItem"> = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
};

/**
 * What waits, by the key it is stored under, for as long as the browser has this page open. A count that couldn't be
 * stored is only in here, so it is still there when Today is left for Plants and opened again.
 */
const stores = new Map<string, PendingStore>();

function storeFor(key: string): PendingStore {
  const store = stores.get(key) ?? storedPending(key, browserStorage, TODAY_KEY);
  stores.set(key, store);
  return store;
}

/** A cheer to play, numbered so the same kind twice plays twice. */
export interface CheerShown {
  cheer: Cheer;
  id: number;
}

export interface TodayHandle {
  /** What the page shows: the server's answer with the counts still waiting laid over it. */
  today: Today | null;
  /** The cheer the last write made, until the page has played it. */
  cheer: CheerShown | null;
  cheerPlayed(): void;
  waiting: boolean;
  /** One of the counts that wait isn't stored: closing this page loses it. */
  unsaved: boolean;
  loadError: ApiError | null;
  /** The server's last answer, when it came whole and this page can't read it. */
  unreadable: ApiError | null;
  setBottles(day: string, bottles: number): void;
  retry(): void;
}

/**
 * Today for the owner, kept in step with the server: counts set offline wait on this device (one per day)
 * and go up when the page is back online, is shown again or next opens; past midnight the page moves to the new day.
 * While it is on the screen it asks again every minute, and when its window gets the focus. Tabs share what waits: a tap
 * in one shows in the others, and one whose first question failed takes the answer another is given. Until the session is
 * checked nothing is sent, and the boxes come from the last answer this browser was given.
 */
export function useToday({ username, checked }: Owner): TodayHandle {
  const [state, setState] = useState<SyncState>(NOTHING_YET);
  const [cheer, setCheer] = useState<CheerShown | null>(null);
  const sync = useRef<DaySync | null>(null);
  const mayAsk = useRef(checked);

  useEffect(() => {
    const key = `orangery.pending.${username}`;
    const events: SyncEvents = {
      onRefused: sayRefused,
      onWritten: (result) => {
        const made = result.cheer;
        if (made !== null) setCheer((last) => ({ cheer: made, id: (last?.id ?? 0) + 1 }));
      },
    };
    let asking = false;
    let onlyLooking = false;
    // Another tab may have signed out, or signed someone else in, since this page was told whose it is. A request would
    // then go under that session, so none does until the session has been asked again.
    const stillMayAsk = () => {
      if (onlyLooking || !mayAsk.current) return false;
      if (isStillOwner(username)) return true;
      if (!asking) {
        asking = true;
        void authClient()
          .refresh()
          .then(
            () => {
              asking = false;
              if (isStillOwner(username)) current.refresh();
            },
            () => {
              asking = false;
            },
          );
      }
      return false;
    };
    const current = createDaySync(transport, storeFor(key), events, {
      answers: { load: () => rememberedToday(username), save: (kept) => rememberToday(username, kept) },
      mayAsk: stillMayAsk,
    });
    sync.current = current;
    const unsubscribe = current.subscribe(() => setState(current.state()));
    let timer: ReturnType<typeof setInterval> | undefined;
    const keepTime = () => {
      clearInterval(timer);
      if (document.visibilityState === "visible") timer = setInterval(current.poll, ASK_AGAIN_MS);
    };
    const wake = () => {
      keepTime();
      if (document.visibilityState === "visible") current.refresh();
    };
    // A sync that may not ask shows the kept answer. For this one step that goes for a page that may, so no request
    // leaves; its timer asks again later as it would have.
    const lookAtKept = () => {
      onlyLooking = true;
      current.refresh();
      onlyLooking = false;
    };
    // The browser sends this to every other tab when one changes localStorage. The kept answer is for a page that may
    // not ask, or whose question failed before it had an answer. That ends with the look, which gives it one. Two tabs
    // that followed each other's answers by asking would make each other ask without end.
    const changedElsewhere = (event: StorageEvent) => {
      if (event.key === key) current.refresh();
      else if (event.key === TODAY_KEY && (!mayAsk.current || current.state().loadError !== null)) lookAtKept();
    };
    window.addEventListener("online", current.refresh);
    window.addEventListener("storage", changedElsewhere);
    window.addEventListener("focus", current.focus);
    document.addEventListener("visibilitychange", wake);
    keepTime();
    current.refresh();
    return () => {
      window.removeEventListener("online", current.refresh);
      window.removeEventListener("storage", changedElsewhere);
      window.removeEventListener("focus", current.focus);
      document.removeEventListener("visibilitychange", wake);
      clearInterval(timer);
      unsubscribe();
      current.stop();
      sync.current = null;
    };
  }, [username]);

  useEffect(() => {
    if (mayAsk.current === checked) return;
    mayAsk.current = checked;
    sync.current?.refresh();
  }, [checked]);

  const setBottles = useCallback((day: string, bottles: number) => sync.current?.set(day, bottles), []);
  const retry = useCallback(() => sync.current?.refresh(), []);
  const cheerPlayed = useCallback(() => setCheer(null), []);
  const today = useMemo(() => (state.answer === null ? null : withPending(state.answer, state.pending)), [state]);

  const { waiting, unsaved, loadError, unreadable } = state;
  return { today, cheer, cheerPlayed, waiting, unsaved, loadError, unreadable, setBottles, retry };
}
