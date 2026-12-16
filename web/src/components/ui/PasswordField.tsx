import { Field, FieldError, FieldLabel } from "@ui-sdk/react/field";
import { PasswordInput, PasswordInputControl, PasswordInputToggle } from "@ui-sdk/react/password-input";
import type { Ref } from "react";
import { cn } from "../../lib/cn";
import { AlertIcon, EyeIcon, EyeOffIcon } from "./icons";
import { ERROR_CLASS, FIELD_CLASS, INPUT_CLASS, LABEL_CLASS } from "./TextField";

export interface PasswordFieldProps {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  name?: string;
  error?: string | undefined;
  enterKeyHint?: "go" | "done" | "next";
  ref?: Ref<HTMLInputElement>;
}

/**
 * A labelled password field with a show and hide toggle. ui-sdk's PasswordInput, which the agent bridge treats as
 * secret: its value reads "[redacted]" there.
 */
export function PasswordField({
  label,
  value,
  onValueChange,
  autoComplete,
  name,
  error,
  enterKeyHint,
  ref,
}: PasswordFieldProps) {
  return (
    <Field className={FIELD_CLASS} invalid={error !== undefined}>
      <FieldLabel className={LABEL_CLASS}>{label}</FieldLabel>
      <PasswordInput
        className="relative flex"
        value={value}
        onValueChange={(next) => onValueChange(next)}
        autoComplete={autoComplete}
        {...(name !== undefined && { name })}
      >
        <PasswordInputControl ref={ref} className={cn(INPUT_CLASS, "pr-12")} enterKeyHint={enterKeyHint} />
        <PasswordInputToggle
          aria-label="Show password"
          className="absolute inset-y-0 right-0 inline-flex w-12 items-center justify-center rounded-field text-ink-2 hover:text-ink"
        >
          {(state) => (state.visible ? <EyeOffIcon /> : <EyeIcon />)}
        </PasswordInputToggle>
      </PasswordInput>
      {error !== undefined && (
        <FieldError match className={ERROR_CLASS}>
          <AlertIcon size={16} />
          {error}
        </FieldError>
      )}
    </Field>
  );
}
