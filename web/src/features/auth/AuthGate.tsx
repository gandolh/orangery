import { useEffect, type ReactNode } from "react";
import { useSession } from "../../../vendor/ward/ward-auth-react.js";
import { Button } from "../../components/ui/Button";
import { navigate, useMatchedRoute } from "../../router";
import { GATE_CLASS } from "./looks";
import { LoginPage } from "./LoginPage";
import { afterSignIn, forgetReturnPath, rememberReturnPath } from "./session";

export function AuthGate({ children }: { children: ReactNode }) {
  const session = useSession();
  switch (session.status) {
    case "loading":
      return <GateScreen state="loading" />;
    case "error":
      return <GateScreen state="unreachable" onRetry={() => void session.refresh()} />;
    case "signed_out":
      return <SignedOut />;
    case "signed_in":
      return <SignedIn>{children}</SignedIn>;
  }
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

function SignedIn({ children }: { children: ReactNode }) {
  const atLogin = useMatchedRoute() === "login";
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
              Orangery can't be reached. Check your connection and try again.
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
