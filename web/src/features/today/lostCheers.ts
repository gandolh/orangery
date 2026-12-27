import type { Cheer, DayWriteResult, Today } from "@orangery/shared";
import { missedCheer, type Pending } from "./model";

/** A count tapped on a page, by its set time. */
interface Tap {
  setAt: number;
  /**
   * The answer that was here when the count was first sent and the page didn't hear whether the server took it. Null until
   * then.
   */
  before: Today | null;
  /** The cheers this page has played since `before`. */
  played: Cheer[];
}

/** The count last tapped on a page for each day, until the server's word for it is here. */
export type Taps = Map<string, Tap>;

/** Writes a cheer that plays now down at each count whose answer is still lost. */
function play(taps: Taps, cheer: Cheer): void {
  for (const tap of taps.values()) if (tap.before !== null) tap.played.push(cheer);
}

function isSame(one: Cheer, other: Cheer): boolean {
  if (one.kind === "streak") return other.kind === "streak" && one.streak === other.streak;
  if (one.kind === "new-stage") {
    return other.kind === "new-stage" && one.plant === other.plant && one.stage === other.stage;
  }
  return other.kind === one.kind;
}

/**
 * The cheer for a count whose answer was lost, now that `answer` has it. When the same streak or stage has played since,
 * for another count, this one gets the fourth bottle's, as the server would have given it.
 */
function lostCheer({ before, played }: Tap, answer: Today, day: string): Cheer | null {
  const cheer = before === null ? null : missedCheer(before, answer, day);
  return cheer !== null && played.some((other) => isSame(other, cheer)) ? { kind: "fourth-bottle" } : cheer;
}

/** The cheer to play for a count the server has answered: the server's own, or the one an earlier try has lost. */
export function cheerSentHere(taps: Taps, tap: Tap | undefined, result: DayWriteResult, day: string): Cheer | null {
  const cheer = result.cheer ?? (tap === undefined ? null : lostCheer(tap, result.today, day));
  if (cheer !== null) play(taps, cheer);
  return cheer;
}

/**
 * The cheers for counts whose answer was lost and that another tab has sent again, from the answer to a question for
 * Today. `asked` is what waited when the page asked, and `pending` what waits now: a count in either may not be in the
 * answer yet, and is left for the next one. Every other tap is taken out of `taps`, so each cheers once at most.
 */
export function cheersSentElsewhere(taps: Taps, answer: Today, asked: Pending, pending: Pending): Cheer[] {
  const cheers: Cheer[] = [];
  for (const [day, tap] of taps) {
    const { setAt } = tap;
    if (asked[day]?.setAt === setAt || pending[day]?.setAt === setAt) continue;
    taps.delete(day);
    // Another count has come after this one: it waits, or the server has it. The server may have stored this one with an
    // earlier time than its own, but never with a later one.
    if (pending[day] !== undefined || (answer.setAt[day] ?? 0) > setAt) continue;
    const cheer = lostCheer(tap, answer, day);
    if (cheer === null) continue;
    play(taps, cheer);
    cheers.push(cheer);
  }
  return cheers;
}
