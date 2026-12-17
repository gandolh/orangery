import { useEffect, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Switch } from "../../components/ui/Switch";
import { isApiError } from "../../lib/api";
import { deletePushSubscription, getPushKey, savePushSubscription, sendTestPush } from "./api";
import {
  base64UrlToBytes,
  currentRegistration,
  isIos,
  pushRegistration,
  pushSupport,
  readEnvironment,
  sameKey,
  subscribeWith,
  subscriptionBody,
} from "./push";

export type ReminderView =
  | { kind: "loading" }
  | { kind: "ios-home-screen" }
  | { kind: "ios-update" }
  | { kind: "unsupported" }
  | { kind: "server-off" }
  | { kind: "check-failed" }
  | { kind: "ready"; on: boolean; permission: NotificationPermission; publicKey: string; ios: boolean };

export const MESSAGES = {
  loading: "Checking this browser…",
  "ios-home-screen":
    "On an iPhone the reminder works only in Orangery on the Home Screen. In Safari, tap Share, then Add to Home Screen, open Orangery from its new icon and turn it on there.",
  "ios-update": "Not available: the reminder needs iOS 16.4 or later.",
  unsupported: "Not available: this browser can't show reminders from Orangery.",
  "server-off": "Not available: the evening reminder isn't set up on this server.",
  "check-failed": "Couldn't check the reminder. Try again.",
  asking: "Asking this browser for permission…",
  on: "On for this device. At 20:00, on a day short of four bottles, it says how many are left.",
  off: "Off for this device.",
  blocked: "Blocked by this browser.",
} as const;

export function blockedHelp(ios: boolean): string {
  return ios
    ? "Allow notifications for Orangery in the iPhone's Settings, Notifications, Orangery, then come back here."
    : "Allow notifications for Orangery in the site's settings (on a computer, the icon at the left of the address bar; on Android, Chrome's menu, Settings, Site settings, Notifications), then come back here.";
}

const CARD = "flex flex-col gap-3 rounded-card border border-hairline bg-surface p-5 shadow-card";
const NOTE = "rounded-control bg-accent-tint p-3 text-meta leading-body text-accent-ink";

export interface ReminderPanelProps {
  view: ReminderView;
  busy?: "asking" | "working" | null;
  error?: string | null;
  note?: string | null;
  onToggle?: (on: boolean) => void;
  onTest?: () => Promise<void>;
  onRetry?: () => void;
}

function stateLine(view: Extract<ReminderView, { kind: "ready" }>, busy: ReminderPanelProps["busy"]): string {
  if (busy === "asking") return MESSAGES.asking;
  if (view.permission === "denied") return MESSAGES.blocked;
  return view.on ? MESSAGES.on : MESSAGES.off;
}

/** The "Evening reminder" card: what the reminder is on this device, and the switch and test where they apply. */
export function ReminderPanel({
  view,
  busy = null,
  error = null,
  note = null,
  onToggle,
  onTest,
  onRetry,
}: ReminderPanelProps) {
  return (
    <section className={CARD} aria-labelledby="reminder-heading" aria-busy={view.kind === "loading" || busy !== null}>
      <h2 id="reminder-heading" className="text-heading leading-tight font-semibold">
        Evening reminder
      </h2>
      {view.kind === "ready" ? (
        <>
          <Switch
            label="Remind me at 20:00"
            description={stateLine(view, busy)}
            checked={view.on}
            disabled={view.permission === "denied"}
            busy={busy !== null}
            onCheckedChange={(on) => {
              if (busy === null) onToggle?.(on);
            }}
          />
          {view.permission === "denied" && <p className={NOTE}>{blockedHelp(view.ios)}</p>}
          {view.on && (
            <div>
              <Button variant="quiet" onClick={onTest}>
                Send a test
              </Button>
            </div>
          )}
        </>
      ) : view.kind === "ios-home-screen" ? (
        <p className={NOTE}>{MESSAGES[view.kind]}</p>
      ) : (
        <p className="text-body leading-body text-muted">{MESSAGES[view.kind]}</p>
      )}
      {view.kind === "check-failed" && (
        <div>
          <Button onClick={onRetry}>Try again</Button>
        </div>
      )}
      <p className="text-meta leading-body text-ink-2 empty:hidden" role="status">
        {note}
      </p>
      {error !== null && (
        <p className="text-meta font-semibold text-danger" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

async function loadView(): Promise<ReminderView> {
  const env = readEnvironment();
  const support = pushSupport(env);
  if (support !== "ok") return { kind: support };

  let publicKey: string;
  try {
    publicKey = await getPushKey();
  } catch (error) {
    if (isApiError(error, "not_found")) return { kind: "server-off" };
    throw error;
  }

  const registration = await currentRegistration();
  const permission = Notification.permission;
  const subscription = registration ? await registration.pushManager.getSubscription() : null;
  const on =
    permission === "granted" &&
    subscription !== null &&
    sameKey(subscription.options.applicationServerKey, base64UrlToBytes(publicKey));
  if (on) {
    // The server may have forgotten this device (a gone subscription, a new database): saving again is harmless.
    const body = subscriptionBody(subscription.toJSON());
    if (body) savePushSubscription(body).catch(() => undefined);
  }
  return { kind: "ready", on, permission, publicKey, ios: isIos(env) };
}

function failureMessage(error: unknown, action: "on" | "off" | "test"): string {
  if (isApiError(error, "network")) return error.message;
  if (error instanceof DOMException) return "This browser couldn't set up the reminder. Try again later.";
  if (action === "test") return "Couldn't send the test. Try again.";
  return action === "on" ? "Couldn't turn the reminder on. Try again." : "Couldn't turn the reminder off. Try again.";
}

/** The card on the Account page. Permission is asked on the switch, never on load. */
export function EveningReminder() {
  const [view, setView] = useState<ReminderView>({ kind: "loading" });
  const [busy, setBusy] = useState<ReminderPanelProps["busy"]>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    const check = () => {
      loadView().then(
        (next) => {
          if (live) setView(next);
        },
        (failure: unknown) => {
          if (live && !isApiError(failure, "signed_out")) {
            setView((current) => (current.kind === "ready" ? current : { kind: "check-failed" }));
          }
        },
      );
    };
    check();
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [attempt]);

  if (view.kind !== "ready") {
    return (
      <ReminderPanel
        view={view}
        onRetry={() => {
          setView({ kind: "loading" });
          setAttempt((count) => count + 1);
        }}
      />
    );
  }

  const begin = (kind: "asking" | "working") => {
    setBusy(kind);
    setError(null);
    setNote(null);
  };

  const turnOn = async () => {
    begin(Notification.permission === "granted" ? "working" : "asking");
    try {
      const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (permission !== "granted") {
        setView({ ...view, on: false, permission });
        if (permission === "default")
          setNote("Orangery needs your permission to remind you. Turn it on again to be asked.");
        return;
      }
      setBusy("working");
      const registration = await pushRegistration();
      if (registration === null) {
        setView({ kind: "unsupported" });
        return;
      }
      const subscription = await subscribeWith(registration, view.publicKey);
      const body = subscriptionBody(subscription.toJSON());
      if (body === null) throw new Error("The browser's subscription has no keys.");
      try {
        await savePushSubscription(body);
      } catch (failure) {
        await subscription.unsubscribe().catch(() => undefined);
        throw failure;
      }
      setView({ ...view, on: true, permission });
    } catch (failure) {
      if (!isApiError(failure, "signed_out")) setError(failureMessage(failure, "on"));
    } finally {
      setBusy(null);
    }
  };

  const turnOff = async () => {
    begin("working");
    try {
      const registration = await currentRegistration();
      const subscription = registration ? await registration.pushManager.getSubscription() : null;
      if (subscription !== null) {
        await deletePushSubscription(subscription.endpoint);
        await subscription.unsubscribe().catch(() => undefined);
      }
      setView({ ...view, on: false });
    } catch (failure) {
      if (!isApiError(failure, "signed_out")) setError(failureMessage(failure, "off"));
    } finally {
      setBusy(null);
    }
  };

  const test = async () => {
    setError(null);
    setNote(null);
    try {
      const { sent } = await sendTestPush();
      if (sent > 0) setNote("Sent. It should show in a moment.");
      else setError("The test didn't reach this device. Turn the reminder off and on again, then try again.");
    } catch (failure) {
      if (!isApiError(failure, "signed_out")) setError(failureMessage(failure, "test"));
    }
  };

  return (
    <ReminderPanel
      view={view}
      busy={busy}
      error={error}
      note={note}
      onToggle={(on) => void (on ? turnOn() : turnOff())}
      onTest={test}
    />
  );
}
