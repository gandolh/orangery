import { useEffect } from "react";
import {
  useLogin,
  useSignInForm,
  useWardSignIn,
  type AuthError,
  type SessionState,
} from "../../../vendor/ward/ward-auth-react.js";
import { Button } from "../../components/ui/Button";
import { AlertIcon } from "../../components/ui/icons";
import { PasswordField } from "../../components/ui/PasswordField";
import { TextField } from "../../components/ui/TextField";
import { ERROR_NOTE, ERROR_NOTE_TEXT, GATE_CLASS } from "./looks";
import { loginMessage, sessionReasonMessage, wardSignInMessage } from "./messages";
import { wardReturnTo } from "./session";

export interface LoginViewProps {
  wardEnabled: boolean;
  reason?: string;
  pending?: boolean;
  error?: AuthError | null;
  wardPending?: boolean;
  wardError?: AuthError | null;
  onLogin?: (username: string, password: string) => Promise<boolean>;
  onWard?: () => void;
  onDismissWard?: () => void;
}

export function LoginView({
  wardEnabled,
  reason,
  pending = false,
  error = null,
  wardPending = false,
  wardError = null,
  onLogin,
  onWard,
  onDismissWard,
}: LoginViewProps) {
  const { username, setUsername, password, setPassword, missing, usernameRef, passwordRef, submit } = useSignInForm({
    pending,
    ...(onLogin ? { login: onLogin } : {}),
  });
  const notice = sessionReasonMessage(reason);

  return (
    <main className={GATE_CLASS} aria-busy={pending || wardPending || undefined}>
      <div className="flex w-full max-w-gate flex-col gap-6">
        <header className="flex flex-col gap-1.5 px-1">
          <h1 className="text-title leading-tight font-bold tracking-title text-ink">Orangery</h1>
          <p className="text-body leading-tight text-muted">Sign in to keep count of today's bottles.</p>
        </header>

        {notice !== null && (
          <p
            className="rounded-control bg-accent-tint px-3.5 py-3 text-meta leading-tight text-accent-ink"
            role="status"
          >
            {notice}
          </p>
        )}

        <div className="flex flex-col gap-[18px] rounded-container border border-hairline bg-surface p-6 max-md:px-4 max-md:py-5">
          <form className="flex flex-col gap-4" onSubmit={submit} noValidate aria-label="Sign in">
            <TextField
              ref={usernameRef}
              label="Username"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              value={username}
              error={missing === "username" ? "Enter your username." : undefined}
              onValueChange={setUsername}
            />
            <PasswordField
              ref={passwordRef}
              label="Password"
              name="password"
              autoComplete="current-password"
              enterKeyHint="go"
              value={password}
              error={missing === "password" ? "Enter your password." : undefined}
              onValueChange={setPassword}
            />
            {error !== null && (
              <p className={ERROR_NOTE} role="alert">
                <AlertIcon />
                <span className={ERROR_NOTE_TEXT}>{loginMessage(error)}</span>
              </p>
            )}
            <Button type="submit" variant="primary" size="large" block className="mt-1" disabled={pending}>
              {pending ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          {wardEnabled && (
            <div className="flex flex-col gap-3">
              <p
                className="flex items-center gap-3 text-small leading-none text-muted before:h-px before:flex-1 before:bg-divider before:content-[''] after:h-px after:flex-1 after:bg-divider after:content-['']"
                aria-hidden="true"
              >
                or
              </p>
              <Button variant="secondary" size="large" block disabled={wardPending} onClick={onWard}>
                {wardPending ? "Opening Ward…" : "Sign in with Ward"}
              </Button>
              {wardError !== null && (
                <p className={ERROR_NOTE} role="alert">
                  <AlertIcon />
                  <span className={ERROR_NOTE_TEXT}>{wardSignInMessage(wardError)}</span>
                  <Button variant="quiet" size="compact" onClick={onDismissWard}>
                    Dismiss
                  </Button>
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

/** The sign-in page, for the session's `answer` that nobody is signed in. */
export function LoginPage({ answer }: { answer: SessionState }) {
  const { login, pending, error } = useLogin();
  const ward = useWardSignIn();

  useEffect(() => {
    document.title = "Sign in · Orangery";
  }, []);

  const signedOut = answer.status === "signed_out" ? answer : null;
  return (
    <LoginView
      wardEnabled={signedOut?.ward.enabled ?? false}
      {...(signedOut?.reason !== undefined ? { reason: signedOut.reason } : {})}
      pending={pending}
      error={error}
      wardPending={ward.pending}
      wardError={ward.error}
      onLogin={async (username, password) => {
        const signedIn = await login(username, password);
        if (signedIn) ward.reset();
        return signedIn;
      }}
      onWard={() => void ward.signIn({ returnTo: wardReturnTo() })}
      onDismissWard={ward.reset}
    />
  );
}
