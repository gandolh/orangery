import type { Cheer, Today } from "@orangery/shared";
import { missedCheer, type Pending } from "./model";

/**
 * The count last tapped on a page for each day, by its set time, until the server's word for it is here. `before` is the
 * answer that was here when the count was first sent and the page didn't hear whether the server took it; until then it is
 * null.
 */
export type Taps = Map<string, { setAt: number; before: Today | null }>;

/**
 * The cheers for counts whose answer was lost and that another tab has sent again, from the answer to a question for
 * Today. `asked` is what waited when the page asked, and `pending` what waits now: a count in either may not be in the
 * answer yet, and is left for the next one. Every other tap is taken out of `taps`, so each cheers once at most.
 */
export function cheersSentElsewhere(taps: Taps, answer: Today, asked: Pending, pending: Pending): Cheer[] {
  const cheers: Cheer[] = [];
  for (const [day, { setAt, before }] of taps) {
    if (asked[day]?.setAt === setAt || pending[day]?.setAt === setAt) continue;
    taps.delete(day);
    // Another count has come after this one: it waits, or the server has it. The server may have stored this one with an
    // earlier time than its own, but never with a later one.
    if (before === null || pending[day] !== undefined || (answer.setAt[day] ?? 0) > setAt) continue;
    const cheer = missedCheer(before, answer, day);
    if (cheer !== null) cheers.push(cheer);
  }
  return cheers;
}
