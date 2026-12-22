import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSession } from "../../../vendor/ward/ward-auth-react.js";
import { Button } from "../../components/ui/Button";
import { PasswordField } from "../../components/ui/PasswordField";
import { notify } from "../../components/ui/Overlays";
import { UNREACHABLE } from "../auth";
import { EveningReminder } from "../reminder";
import { AccountActionError, linkWard, signOut, useWardNotice } from "./actions";

const PASSWORD_CODES = new Set(["invalid_credentials", "invalid_request", "too_many_attempts"]);

export interface AccountViewProps {
  username: string;
  ward: { enabled: boolean; linked: boolean };
  wardNotice?: { message: string; failed: boolean };
  onLinkWard: (currentPassword: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  /** The evening reminder's card, which needs the browser's push support, so the page passes it in. */
  reminder?: ReactNode;
}

function LinkWardForm({ onLinkWard, onCancel }: { onLinkWard: AccountViewProps["onLinkWard"]; onCancel: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [pending, setPending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    if (password === "") {
      setError("Enter your current password.");
      inputRef.current?.focus();
      return;
    }
    setPending(true);
    setError(undefined);
    onLinkWard(password).catch((failure: unknown) => {
      setPending(false);
      const message = failure instanceof Error ? failure.message : "That didn't work. Try again.";
      if (failure instanceof AccountActionError && !PASSWORD_CODES.has(failure.code)) notify(message, { urgent: true });
      else {
        setError(message);
        setPassword("");
        inputRef.current?.focus();
      }
    });
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate aria-label="Link Ward">
      <p className="text-body leading-body text-ink-2">
        Type your Orangery password to link a Ward account. Ward opens next, so you can sign in with it.
      </p>
      <PasswordField
        ref={inputRef}
        label="Current password"
        autoComplete="current-password"
        value={password}
        error={error}
        onValueChange={(value) => {
          setPassword(value);
          if (error !== undefined) setError(undefined);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Opening Ward…" : "Continue to Ward"}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function AccountView({ username, ward, wardNotice, onLinkWard, onSignOut, reminder }: AccountViewProps) {
  const [linking, setLinking] = useState(false);
  return (
    <section className="flex flex-col gap-4" aria-labelledby="account-heading">
      <h1 id="account-heading" className="text-title leading-tight font-bold tracking-title">
        Account
      </h1>
      <div className="flex flex-col gap-1 rounded-card border border-hairline bg-surface p-5 shadow-card">
        <p className="text-small font-semibold text-muted">Signed in as</p>
        <p className="text-heading leading-tight font-semibold break-words">{username}</p>
      </div>

      <div className="flex flex-col gap-3 rounded-card border border-hairline bg-surface p-5 shadow-card">
        <h2 className="text-heading leading-tight font-semibold">Ward</h2>
        {wardNotice !== undefined && wardNotice.message !== "" && (
          <p
            className={wardNotice.failed ? "text-meta font-semibold text-danger" : "text-meta text-accent-ink"}
            role={wardNotice.failed ? "alert" : "status"}
          >
            {wardNotice.message}
          </p>
        )}
        {!ward.enabled ? (
          <p className="text-body text-muted">Sign in with Ward isn't set up on this server.</p>
        ) : ward.linked ? (
          <p className="text-body text-ink-2">Ward is linked: you can sign in with Ward or with your password.</p>
        ) : linking ? (
          <LinkWardForm onLinkWard={onLinkWard} onCancel={() => setLinking(false)} />
        ) : (
          <div className="flex flex-col items-start gap-3">
            <p className="text-body text-ink-2">Link a Ward account to sign in with Ward.</p>
            <Button variant="secondary" onClick={() => setLinking(true)}>
              Link Ward
            </Button>
          </div>
        )}
      </div>

      {reminder}

      <div>
        <Button variant="quiet" onClick={onSignOut}>
          Sign out
        </Button>
      </div>
    </section>
  );
}

export function AccountPage() {
  const session = useSession();
  const wardNotice = useWardNotice();

  useEffect(() => {
    document.title = "Account · Orangery";
  }, []);

  if (session.status !== "signed_in") {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-body text-ink-2">{UNREACHABLE}</p>
        <Button onClick={() => void session.refresh()}>Try again</Button>
      </div>
    );
  }
  return (
    <AccountView
      username={session.user.username}
      ward={session.ward}
      wardNotice={wardNotice}
      onLinkWard={linkWard}
      reminder={<EveningReminder />}
      onSignOut={() =>
        signOut().catch((error: unknown) => {
          notify(error instanceof Error ? error.message : "Couldn't sign out. Try again.", { urgent: true });
        })
      }
    />
  );
}
