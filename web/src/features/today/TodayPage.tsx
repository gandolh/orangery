import { BOTTLES_PER_DAY, isFull, type Today } from "@orangery/shared";
import { useEffect } from "react";
import { useSession } from "../../../vendor/ward/ward-auth-react.js";
import { Button } from "../../components/ui/Button";
import { CloudOffIcon } from "../../components/ui/icons";
import { Boxes } from "./Boxes";
import { longDay } from "./model";
import { Sill } from "./Sill";
import { useToday, type CheerShown } from "./useToday";
import { WeekStrip } from "./WeekStrip";

const CARD = "flex flex-col gap-4 rounded-card border border-hairline bg-surface p-5 shadow-card";

function litres(bottles: number): string {
  return `${String(bottles / 2)} l`;
}

export interface TodayViewProps {
  today: Today;
  waiting: boolean;
  onSet: (bottles: number) => void;
  cheer?: CheerShown | null;
  onCheerPlayed?: () => void;
}

export function TodayView({ today, waiting, onSet, cheer, onCheerPlayed }: TodayViewProps) {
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
            {today.bottles} of {BOTTLES_PER_DAY} bottles · {litres(today.bottles)}
          </p>
          <p className="text-small text-muted">Tap a box for each bottle. Tap the last one again to take it back.</p>
        </div>
        <p role="status" className="flex items-center gap-2 text-small text-muted empty:hidden">
          {waiting && (
            <>
              <CloudOffIcon />
              Saved on this device, waiting to sync.
            </>
          )}
        </p>
      </div>

      <WeekStrip week={today.week} streak={today.streak} />
    </section>
  );
}

function SignedInToday({ username }: { username: string }) {
  const { today, cheer, cheerPlayed, waiting, loadError, setBottles, retry } = useToday(username);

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
      onSet={(bottles) => setBottles(today.today, bottles)}
      cheer={cheer}
      onCheerPlayed={cheerPlayed}
    />
  );
}

export function TodayPage() {
  const session = useSession();

  useEffect(() => {
    document.title = "Today · Orangery";
  }, []);

  if (session.status !== "signed_in") return null;
  return <SignedInToday username={session.user.username} />;
}
