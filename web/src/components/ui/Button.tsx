import { Button as UiButton, type ButtonProps as UiButtonProps } from "@ui-sdk/react/button";
import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export type ButtonVariant = "primary" | "secondary" | "quiet" | "danger";
export type ButtonSize = "compact" | "regular" | "large";

interface ButtonLook {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  block?: boolean;
}

const BASE = [
  "relative inline-flex min-h-control flex-none items-center justify-center gap-1.5 rounded-control bg-transparent px-4",
  "text-center text-meta leading-tight font-semibold whitespace-nowrap text-ink no-underline select-none",
  "motion-safe:transition-[background-color,color] motion-safe:duration-(--duration-fast) motion-safe:ease-out",
  "data-disabled:pointer-events-none data-disabled:opacity-45 data-pending:cursor-progress",
].join(" ");

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-accent text-on-accent hover:bg-accent-press hover:text-on-accent active:bg-accent-press",
  secondary: "bg-control text-ink hover:bg-control-hover hover:text-ink active:bg-control-press",
  quiet: "border border-outline bg-surface text-ink hover:bg-field active:bg-control-press",
  danger: "px-3 text-danger hover:bg-hover active:bg-press",
};

const SIZES: Record<ButtonSize, string> = {
  compact: "min-h-0 px-2 py-1 max-md:min-h-(--size-touch)",
  regular: "max-md:min-h-(--size-touch) max-md:px-[18px] max-md:text-body",
  large: "min-h-control-large px-6 text-action-large",
};

export function buttonClass({ variant = "secondary", size = "regular", block }: ButtonLook, extra?: string): string {
  return cn(BASE, VARIANTS[variant], SIZES[size], block && "flex w-full flex-auto", "[&_svg]:flex-none", extra);
}

export interface ButtonProps extends ButtonLook, Omit<UiButtonProps, "className" | "children"> {
  className?: string;
  children?: ReactNode;
  /** The sentence the agent bridge shows the owner before it may press this button. */
  "data-agent-confirm"?: string;
}

/** ui-sdk's Button in the app's look. An async `onClick` keeps it pending until it settles. */
export function Button({ variant, size, icon, block, className, children, ...rest }: ButtonProps) {
  return (
    <UiButton {...rest} className={buttonClass({ variant, size, block }, className)}>
      {icon}
      {children}
    </UiButton>
  );
}
