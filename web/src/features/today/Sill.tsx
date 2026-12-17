import type { Garden } from "@orangery/shared";
import { useEffect } from "react";
import { CoinIcon } from "../../components/ui/icons";
import { cn } from "../../lib/cn";
import { followLink, pathFor } from "../../router";
import { cheerText, coinsText, moodLine, PlantPicture, plantTitle, sillUrl, stageLine } from "../plants";
import type { CheerShown } from "./useToday";

/** How long a cheer plays and its words stay up. */
const CHEER_MS = 5_000;

export interface SillProps {
  garden: Garden;
  todayFull: boolean;
  cheer?: CheerShown | null;
  onCheerPlayed?: () => void;
}

/**
 * The window: the plant on the sill at its stage and mood, by day or by night as the system's theme is; then its name,
 * how it is doing and the coins, which lead to the Plants page.
 */
export function Sill({ garden, todayFull, cheer = null, onCheerPlayed }: SillProps) {
  const { sill } = garden;

  useEffect(() => {
    if (cheer === null || onCheerPlayed === undefined) return;
    const timer = setTimeout(onCheerPlayed, CHEER_MS);
    return () => clearTimeout(timer);
  }, [cheer, onCheerPlayed]);

  return (
    <section
      className="overflow-hidden rounded-card border border-hairline bg-surface shadow-card"
      aria-labelledby="sill-heading"
    >
      <div className="relative h-scene overflow-hidden bg-window">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcSet={sillUrl("night")} />
          <img
            src={sillUrl("day")}
            alt=""
            width={200}
            height={72}
            draggable={false}
            className="absolute top-0 left-1/2 h-scene w-auto max-w-none -translate-x-1/2 select-none pixelated"
          />
        </picture>
        {/* The drawing stands three drawn pixels above the window's top, so its pot's foot meets the sill. */}
        <PlantPicture
          plant={sill.plant}
          stage={sill.stage}
          mood={sill.mood}
          cheer={cheer?.id ?? null}
          eager
          className="absolute -top-[9px] left-1/2 size-sprite -translate-x-1/2"
        />
      </div>
      <div className="flex flex-col gap-3 p-4">
        <div className="flex flex-col gap-1">
          <h2 id="sill-heading" className="text-heading leading-tight font-semibold">
            {plantTitle(sill.plant)}
          </h2>
          <p className="text-small text-muted">{stageLine(sill.stage, sill.fullDays)}</p>
          <p
            role="status"
            className={cn(
              "text-small leading-body",
              cheer === null ? "text-ink-2" : "font-semibold text-accent-ink motion-safe:animate-cheer-note-in",
            )}
          >
            {cheer === null ? moodLine(sill.plant, sill.mood) : cheerText(cheer.cheer, sill.plant)}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 border-t border-hairline pt-1">
          <a
            href={pathFor("plants")}
            onClick={followLink("plants")}
            className="inline-flex min-h-(--size-touch) items-center gap-1.5 text-meta font-semibold text-coin"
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
    </section>
  );
}
