import { Field, FieldDescription, FieldLabel } from "@ui-sdk/react/field";
import { Switch as UiSwitch, SwitchThumb } from "@ui-sdk/react/switch";

export interface SwitchProps {
  label: string;
  /** The line under the label: what the setting does, or its state. */
  description?: string;
  checked: boolean;
  /** Asked to change; the switch shows `checked` until the caller changes it, so a change can be saved first. */
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  busy?: boolean;
}

const TRACK = [
  "relative inline-flex h-7 w-12 flex-none items-center rounded-pill border border-outline bg-control p-0.5",
  "data-checked:border-accent data-checked:bg-accent",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
  "data-disabled:opacity-45 aria-busy:cursor-progress",
].join(" ");

const THUMB = [
  "block size-5.5 rounded-pill bg-outline data-checked:translate-x-5 data-checked:bg-on-accent",
  "motion-safe:transition-[translate,background-color] motion-safe:duration-(--duration-fast) motion-safe:ease-out",
].join(" ");

/** ui-sdk's Switch with its label and a line under it, controlled: the caller decides when it turns. */
export function Switch({ label, description, checked, onCheckedChange, disabled, busy }: SwitchProps) {
  return (
    <Field className="flex min-h-(--size-touch) items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <FieldLabel className="text-body leading-tight font-semibold text-ink">{label}</FieldLabel>
        {description !== undefined && (
          <FieldDescription className="text-small leading-body text-ink-2">{description}</FieldDescription>
        )}
      </div>
      <UiSwitch
        className={TRACK}
        checked={checked}
        disabled={disabled}
        aria-busy={busy}
        onCheckedChange={(next, details) => {
          details.cancel();
          onCheckedChange(next);
        }}
      >
        <SwitchThumb className={THUMB} />
      </UiSwitch>
    </Field>
  );
}
