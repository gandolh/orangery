import { Field, FieldDescription, FieldError, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import type { InputHTMLAttributes, Ref } from "react";
import { AlertIcon } from "./icons";

export const FIELD_CLASS = "flex min-w-0 flex-col gap-1.5";
export const LABEL_CLASS = "text-small leading-tight font-semibold text-muted";
export const INPUT_CLASS = [
  "h-field w-full min-w-0 appearance-none rounded-field border border-input-edge bg-input px-3 text-input-phone text-ink",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
  "aria-invalid:border-danger",
].join(" ");
export const ERROR_CLASS = "flex items-start gap-1.5 text-small leading-tight font-semibold text-danger";
export const HINT_CLASS = "text-small leading-tight text-muted";

type NativeInput = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "className" | "value" | "defaultValue" | "onChange" | "children" | "type"
>;

export interface TextFieldProps extends NativeInput {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  type?: "text" | "email" | "search" | "url";
  error?: string | undefined;
  hint?: string;
  ref?: Ref<HTMLInputElement>;
}

/** A labelled text field: ui-sdk's Field, FieldLabel and Input, so the agent bridge sees it by its label. */
export function TextField({ label, value, onValueChange, error, hint, ref, type = "text", ...input }: TextFieldProps) {
  return (
    <Field className={FIELD_CLASS} invalid={error !== undefined}>
      <FieldLabel className={LABEL_CLASS}>{label}</FieldLabel>
      <Input
        {...input}
        ref={ref}
        type={type}
        className={INPUT_CLASS}
        value={value}
        onValueChange={(next) => onValueChange(next)}
      />
      {error !== undefined && (
        <FieldError match className={ERROR_CLASS}>
          <AlertIcon size={16} />
          {error}
        </FieldError>
      )}
      {error === undefined && hint !== undefined && <FieldDescription className={HINT_CLASS}>{hint}</FieldDescription>}
    </Field>
  );
}
