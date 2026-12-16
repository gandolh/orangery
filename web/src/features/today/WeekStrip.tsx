import { BOTTLES_PER_DAY, isFull, type WeekDay } from "@orangery/shared";
import { cn } from "../../lib/cn";
import { shortWeekday, streakText, weekDayLabel } from "./model";

export interface WeekStripProps {
  week: readonly WeekDay[];
  streak: number;
}

/** The last seven days, today last, each filled by its bottles; then the streak in words. */
export function WeekStrip({ week, streak }: WeekStripProps) {
  return (
    <section aria-labelledby="week-heading" className="flex flex-col gap-3">
      <h2 id="week-heading" className="sr-only">
        The last seven days
      </h2>
      <ol className="grid grid-cols-7 gap-1.5">
        {week.map((entry, index) => {
          const isToday = index === week.length - 1;
          return (
            <li
              key={entry.day}
              className={cn(
                "flex flex-col items-center gap-2 rounded-control py-2",
                isToday && "bg-surface shadow-card ring-1 ring-hairline",
                !entry.counted && "opacity-45",
              )}
            >
              <span className="sr-only">{weekDayLabel(entry.day, entry.bottles, entry.counted, isToday)}</span>
              <span aria-hidden="true" className={cn("text-label font-semibold text-muted", isToday && "text-ink")}>
                {isToday ? "Today" : shortWeekday(entry.day)}
              </span>
              <span aria-hidden="true" className="flex flex-col-reverse gap-1">
                {Array.from({ length: BOTTLES_PER_DAY }, (_, bottle) => (
                  <span
                    key={bottle}
                    className={cn("h-1.5 w-5 rounded-full bg-divider", bottle < entry.bottles && "bg-water")}
                  />
                ))}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "text-label text-muted tabular-nums",
                  isFull(entry.bottles) && "font-semibold text-water",
                )}
              >
                {entry.counted ? `${entry.bottles}/${BOTTLES_PER_DAY}` : "–"}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="text-body font-semibold">{streakText(streak)}</p>
    </section>
  );
}
