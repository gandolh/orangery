import { buildCounts, moodOf, payFor, type Garden, type Today } from "@orangery/shared";

/**
 * A Today answer as the server would give it, the mint a seed on the sill unless `garden` says otherwise. It names no set
 * times: a test that needs them adds its own.
 */
export function todayAnswer(
  today: string,
  firstDay: string,
  bottlesOn: (day: string) => number,
  streakBefore = 0,
  garden: Partial<Pick<Garden, "coins">> & { sill?: Partial<Garden["sill"]> } = {},
): Today {
  const counts = buildCounts(today, firstDay, bottlesOn, streakBefore);
  return {
    ...counts,
    garden: {
      sill: { plant: "mint", stage: "seed", fullDays: 0, mood: moodOf(counts), ...garden.sill },
      coins: garden.coins ?? 0,
      nextPay: payFor(counts.streak + 1),
    },
    setAt: {},
  };
}
