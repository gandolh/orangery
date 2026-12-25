import { useEffect, useLayoutEffect, useMemo, type ReactNode } from "react";
import { useSession, type AuthError } from "../../../vendor/ward/ward-auth-react.js";
import { Button } from "../../components/ui/Button";
import { setPageOwner } from "../../lib/api";
import { navigate, useMatchedRoute } from "../../router";
import { GATE_CLASS } from "./looks";
import { LoginPage } from "./LoginPage";
import { UNREACHABLE } from "./messages";
import { OwnerContext } from "./owner";
import { useRememberedOwner, useStillOwner } from "./remembered";
import { afterSignIn, forgetReturnPath, isSignedOut, rememberReturnPath } from "./session";

const CHECK_AGAIN_MS = 30_000;

/** Whether the server couldn't be asked: no network, no answer, or a server in trouble. */
function couldNotAsk({ status }: AuthError): boolean {
  return status === undefined || status >= 500;
}

/**
 * Asks who is signed in while nobody knows: when the network is back, when the page is shown again, and every 30 seconds
 * while it is on the screen. A hidden page has no timer.
 */
function useCheckAgain(wanted: boolean, refresh: () => Promise<void>): void {
  useEffect(() => {
    if (!wanted) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const check = () => void refresh().catch(() => undefined);
    const keepTime = () => {
      clearInterval(timer);
      if (document.visibilityState === "visible") timer = setInterval(check, CHECK_AGAIN_MS);
    };
    const shownOrHidden = () => {
      keepTime();
      if (document.visibilityState === "visible") check();
    };
    keepTime();
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", shownOrHidden);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", check);
      document.removeEventListener("visibilitychange", shownOrHidden);
    };
  }, [wanted, refresh]);
}

/** Asks who is signed in as soon as another tab has changed it. */
function useAskOnChange(changed: boolean, refresh: () => Promise<void>): void {
  useEffect(() => {
    if (changed) void refresh().catch(() => undefined);
  }, [changed, refresh]);
}

/**
 * Lets the signed-in owner through. While the server can't be asked who that is, the owner this browser remembers gets
 * the pages with `checked` false: Today then shows only what this browser was given before, and sends nothing. The same
 * goes for an owner whom another tab has signed out or replaced, or whose request the server has refused because the
 * session is somebody else's, until the session says who it is.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const session = useSession();
  const remembered = useRememberedOwner();
  const signedOut = isSignedOut(session);
  const stillOwner = useStillOwner(session.status === "signed_in" ? session.user.username : null);
  const checked = session.status === "signed_in" && stillOwner;
  useAskOnChange(!stillOwner, session.refresh);
  useCheckAgain(!checked && !signedOut, session.refresh);

  let username: string | null = null;
  if (session.status === "signed_in") username = session.user.username;
  else if (session.status === "error" && couldNotAsk(session.error)) username = remembered;
  const owner = useMemo(() => (username === null ? null : { username, checked }), [username, checked]);

  if (signedOut) return <SignedOut />;
  if (session.status === "loading") return <GateScreen state="loading" />;
  if (owner === null) return <GateScreen state="unreachable" onRetry={() => void session.refresh()} />;
  // The key gives another person pages of their own, when the check finds someone else signed in.
  return (
    <OwnerContext key={owner.username} value={owner}>
      <SignedIn username={owner.username}>{children}</SignedIn>
    </OwnerContext>
  );
}

function SignedOut() {
  const atLogin = useMatchedRoute() === "login";
  useEffect(() => {
    if (atLogin) return;
    rememberReturnPath(window.location.pathname);
    navigate("login", { replace: true });
  }, [atLogin]);
  return <LoginPage />;
}

function SignedIn({ username, children }: { username: string; children: ReactNode }) {
  const atLogin = useMatchedRoute() === "login";
  // Before any effect of the pages inside, which is where they ask for what they show.
  useLayoutEffect(() => setPageOwner(username), [username]);
  useEffect(() => {
    if (atLogin) navigate(afterSignIn(), { replace: true });
    else forgetReturnPath();
  }, [atLogin]);
  return atLogin ? null : children;
}

export interface GateScreenProps {
  state: "loading" | "unreachable";
  onRetry?: () => void;
}

export function GateScreen({ state, onRetry }: GateScreenProps) {
  return (
    <main className={GATE_CLASS} aria-busy={state === "loading" || undefined}>
      <div className="flex w-full max-w-gate flex-col gap-6">
        <header className="flex flex-col gap-1.5 px-1">
          <h1 className="text-title leading-tight font-bold tracking-title text-ink">Orangery</h1>
          {state === "loading" ? (
            <p className="text-meta text-muted motion-safe:animate-gate-wait-in">Loading…</p>
          ) : (
            <p className="text-body leading-tight text-muted" role="alert">
              {UNREACHABLE}
            </p>
          )}
        </header>
        {state === "unreachable" && (
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={onRetry}>
              Try again
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
