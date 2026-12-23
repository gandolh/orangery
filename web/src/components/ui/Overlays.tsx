import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  confirm,
  type ConfirmOptions,
} from "@ui-sdk/react/alert-dialog";
import { OverlayHost } from "@ui-sdk/react/overlays";
import { Toast, ToastAction, ToastDescription, ToastTitle, toast } from "@ui-sdk/react/toast";
import { buttonClass } from "./Button";

export interface NotifyOptions {
  description?: string;
  /** Read out at once (an error, a refused write) rather than at the next pause. */
  urgent?: boolean;
}

/** A short note at the bottom of the screen that goes away on its own. */
export function notify(title: string, options: NotifyOptions = {}): void {
  toast(title, {
    ...(options.description !== undefined && { description: options.description }),
    ...(options.urgent && { priority: "assertive" as const }),
  });
}

export interface AskOptions {
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  signal?: AbortSignal;
}

/** Asks the owner a yes-or-no question in the app's alert dialog; resolves true on yes. Never the browser's own. */
export function ask({ signal, ...question }: AskOptions): Promise<boolean> {
  return confirm(question, signal === undefined ? {} : { signal });
}

// Below 768px the region starts above the tab bar, so a message never takes a tap meant for a tab.
const TOAST_REGION = [
  "fixed inset-x-0 bottom-0 flex flex-col items-center gap-2 p-gutter pb-[max(16px,env(safe-area-inset-bottom))]",
  "max-md:bottom-[calc(var(--height-tabbar)+env(safe-area-inset-bottom))] max-md:pb-4",
].join(" ");
const TOAST = [
  "flex w-full max-w-page items-center gap-3 rounded-card bg-toast-surface px-4 py-3 text-meta text-toast-ink shadow-dialog",
  "motion-safe:animate-toast-in",
].join(" ");

/** The one place toasts and confirm questions render. Mount it once, at the app's root. */
export function Overlays() {
  return (
    <>
      <OverlayHost
        toast={{
          className: TOAST_REGION,
          children: () => (
            <Toast className={TOAST}>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <ToastTitle className="leading-tight font-semibold" />
                <ToastDescription className="leading-tight" />
              </div>
              <ToastAction className="font-semibold text-toast-action" />
            </Toast>
          ),
        }}
      />
      <AlertDialog controller={confirm.controller}>
        <AlertDialogBackdrop className="fixed inset-0 bg-scrim motion-safe:animate-scrim-in" />
        <AlertDialogContent<ConfirmOptions> className="fixed inset-0 m-auto flex h-fit w-[min(var(--container-dialog),calc(100vw-32px))] flex-col gap-4 rounded-container border border-hairline bg-surface p-6 text-ink shadow-dialog motion-safe:animate-dialog-in">
          {(state) => (
            <>
              <div className="flex flex-col gap-1.5">
                <AlertDialogTitle className="text-heading leading-tight font-semibold">
                  {state.payload?.title}
                </AlertDialogTitle>
                {state.payload?.description !== undefined && (
                  <AlertDialogDescription className="text-body leading-body text-ink-2">
                    {state.payload.description}
                  </AlertDialogDescription>
                )}
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <AlertDialogClose className={buttonClass({ variant: "secondary" })}>
                  {state.payload?.cancelLabel ?? "Cancel"}
                </AlertDialogClose>
                <AlertDialogClose value="confirm" className={buttonClass({ variant: "primary" })}>
                  {state.payload?.confirmLabel ?? "Continue"}
                </AlertDialogClose>
              </div>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
