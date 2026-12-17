import { BOTTLES_PER_DAY } from "@orangery/shared";
import { Button } from "../../components/ui/Button";
import { DropIcon, PlusIcon } from "../../components/ui/icons";
import { boxLabel, tapResult } from "./model";

const BOX = [
  "h-box w-full rounded-card border-2 border-dashed border-water bg-water-tint px-0 text-water",
  "hover:bg-water-tint hover:text-water-press active:bg-water-tint",
  "data-filled:border-solid data-filled:bg-water data-filled:text-on-water",
  "data-filled:hover:bg-water-press data-filled:hover:text-on-water data-filled:active:bg-water-press",
  "data-disabled:opacity-100",
].join(" ");

export interface BoxesProps {
  bottles: number;
  /** Today's new count after a tap. */
  onSet: (bottles: number) => void;
}

/**
 * Today's four boxes. A tap on any empty box fills the next one, a tap on the last filled box takes it back, and the
 * other filled boxes do nothing (they stay focusable, so focus never drops out of the row).
 */
export function Boxes({ bottles, onSet }: BoxesProps) {
  return (
    <div role="group" aria-label="Today's bottles" className="grid grid-cols-4 gap-3">
      {Array.from({ length: BOTTLES_PER_DAY }, (_, index) => {
        const next = tapResult(bottles, index);
        const filled = index < bottles;
        return (
          <Button
            key={index}
            aria-label={boxLabel(index, bottles)}
            disabled={next === null}
            focusableWhenDisabled
            data-filled={filled || undefined}
            className={BOX}
            onClick={() => {
              if (next !== null) onSet(next);
            }}
          >
            {filled ? <DropIcon /> : index === bottles ? <PlusIcon /> : null}
          </Button>
        );
      })}
    </div>
  );
}
