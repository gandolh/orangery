import type { Garden } from "@orangery/shared";
import { useEffect } from "react";
import { CoinIcon } from "../../components/ui/icons";
import { cn } from "../../lib/cn";
import { followLink, pathFor } from "../../router";
import { cheerText, coinsText, moodLine, PlantPicture, plantTitle, stageLine } from "../plants";
import type { CheerShown } from "./useToday";

/** How long a cheer's words stay up. */
const CHEER_MS = 5_000;

export interface SillProps {
  garden: Garden;
  todayFull: boolean;
  cheer?: CheerShown | null;
  onCheerPlayed?: () => void;
}

/** The plant on the sill at its stage and mood, with the coins, which lead to the Plants page. */
export function Sill({ garden, todayFull, cheer = null, onCheerPlayed }: SillProps) {
  const { sill } = garden;

  useEffect(() => {
    if (cheer === null || onCheerPlayed === undefined) return;
    const timer = setTimeout(onCheerPlayed, CHEER_MS);
    return () => clearTimeout(timer);
  }, [cheer, onCheerPlayed]);

  return (
    <section
      className="flex flex-col gap-3 rounded-card border border-hairline bg-surface p-4 shadow-card"
      aria-labelledby="sill-heading"
    >
      <div className="flex items-center gap-4">
        <PlantPicture
          key={cheer?.id ?? 0}
          plant={sill.plant}
          stage={sill.stage}
          mood={sill.mood}
          className={cn(
            "aspect-square h-sill w-auto flex-none rounded-control bg-window",
            cheer !== null && "motion-safe:animate-cheer",
          )}
        />
        <div className="flex min-w-0 flex-col items-start gap-2">
          <div className="flex flex-col gap-0.5">
            <h2 id="sill-heading" className="text-heading font-semibold">
              {plantTitle(sill.plant)}
            </h2>
            <p className="text-small text-muted">{stageLine(sill.stage, sill.fullDays)}</p>
          </div>
          <p className="text-small leading-body text-ink-2">{moodLine(sill.plant, sill.mood)}</p>
          <div className="flex flex-col gap-0.5">
            <a
              href={pathFor("plants")}
              onClick={followLink("plants")}
              className="inline-flex min-h-(--size-touch) items-center gap-1.5 text-meta font-semibold text-coin md:min-h-0"
            >
              <CoinIcon />
              {coinsText(garden.coins)}
            </a>
            <p className="text-small text-muted">
              {todayFull
                ? `A full day tomorrow pays ${String(garden.nextPay)}.`
                : `Four bottles today pay ${String(garden.nextPay)}.`}
            </p>
          </div>
        </div>
      </div>
      <p
        role="status"
        className="self-start rounded-pill bg-coin-tint px-3 py-1 text-small font-semibold text-coin empty:hidden motion-safe:animate-cheer-note-in"
      >
        {cheer === null ? "" : cheerText(cheer.cheer, sill.plant)}
      </p>
    </section>
  );
}
