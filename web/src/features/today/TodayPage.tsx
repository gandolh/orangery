import { BOTTLES_PER_DAY, isFull, type Today } from "@orangery/shared";
import { useEffect, useRef } from "react";
import { Button } from "../../components/ui/Button";
import { CloudOffIcon } from "../../components/ui/icons";
import type { ApiError } from "../../lib/api";
import { useOwner } from "../auth";
import { closeReminder } from "../reminder";
import { Boxes } from "./Boxes";
import { longDay } from "./model";
import { Sill } from "./Sill";
import { useToday, type CheerShown } from "./useToday";
import { WeekStrip } from "./WeekStrip";

const CARD = "flex flex-col gap-4 rounded-card border border-hairline bg-surface p-5 shadow-card";

function litres(bottles: number): string {
  return `${String(bottles / 2)} l`;
}

const SAVED = "Saved on this device, waiting to sync.";
const NOT_SAVED = "Not saved yet. Keep this page open until it syncs.";

export interface TodayViewProps {
  today: Today;
  waiting: boolean;
  /** A count that waits is held by this page alone. */
  unsaved?: boolean;
  /** An answer this page can't read; its message takes the place of the waiting line. */
  unreadable?: ApiError | null;
  onSet: (bottles: number) => void;
  cheer?: CheerShown | null;
  onCheerPlayed?: () => void;
}

export function TodayView({
  today,
  waiting,
  unsaved = false,
  unreadable,
  onSet,
  cheer,
  onCheerPlayed,
}: TodayViewProps) {
  return (
    <section className="flex flex-col gap-6" aria-labelledby="today-heading">
      <hgroup className="flex flex-col gap-1">
        <h1 id="today-heading" className="text-title leading-tight font-bold tracking-title">
          Today
        </h1>
        <p className="text-body text-muted">{longDay(today.today)}</p>
      </hgroup>

      <Sill garden={today.garden} todayFull={isFull(today.bottles)} cheer={cheer} onCheerPlayed={onCheerPlayed} />

      <div className={CARD}>
        <Boxes bottles={today.bottles} onSet={onSet} />
        <div className="flex flex-col gap-1">
          <p className="text-heading font-semibold" aria-live="polite">
            {today.bottles} of {BOTTLES_PER_DAY} bottles, {litres(today.bottles)}
          </p>
          <p className="text-small text-muted">Tap a box for each bottle. Tap the last one again to take it back.</p>
        </div>
        <p role="status" className="flex items-center gap-2 text-small text-muted empty:hidden">
          {waiting && (
            <>
              <CloudOffIcon />
              {unreadable?.message ?? (unsaved ? NOT_SAVED : SAVED)}
            </>
          )}
        </p>
      </div>

      <WeekStrip week={today.week} streak={today.streak} />
    </section>
  );
}

export function TodayPage() {
  const { today, cheer, cheerPlayed, waiting, unsaved, loadError, unreadable, setBottles, retry } =
    useToday(useOwner());

  useEffect(() => {
    document.title = "Today · Orangery";
  }, []);

  // A full day looks with each answer, since a reminder can still come to it. A short one looks once: Chromium can drop a
  // reminder that is being shown when the page asks for the list, and only one of an earlier day has to go from there.
  const lookedOn = useRef<string | null>(null);
  useEffect(() => {
    if (today === null) return;
    const full = isFull(today.bottles);
    if (!full && lookedOn.current === today.today) return;
    lookedOn.current = today.today;
    void closeReminder(today.today, full);
  }, [today]);

  if (today === null) {
    if (loadError === null) {
      return (
        <p className="text-body text-muted" aria-busy="true">
          Loading today…
        </p>
      );
    }
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-body text-ink-2">{loadError.message}</p>
        <Button onClick={retry}>Try again</Button>
      </div>
    );
  }
  return (
    <TodayView
      today={today}
      waiting={waiting}
      unsaved={unsaved}
      unreadable={unreadable}
      onSet={(bottles) => setBottles(today.today, bottles)}
      cheer={cheer}
      onCheerPlayed={cheerPlayed}
    />
  );
}
