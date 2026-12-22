import { forgetPush } from "../../../vendor/push/push.js";
import { useWardResult, type AuthError } from "../../../vendor/ward/ward-auth-react.js";
import { accountMessage, authClient, forgetRemembered } from "../auth";
import { pathFor } from "../../router";
import { push } from "../reminder";

export class AccountActionError extends Error {
  readonly code: AuthError["code"];
  constructor(error: AuthError) {
    super(accountMessage(error));
    this.name = "AccountActionError";
    this.code = error.code;
  }
}

export async function linkWard(currentPassword: string): Promise<void> {
  const result = await authClient().startWardLink(currentPassword);
  if (!result.ok) throw new AccountActionError(result.error);
}

export async function signOut(): Promise<void> {
  // First, so that nothing is left if the page is closed now or the answer below is lost.
  forgetRemembered();
  // Before logout(), because forgetting the device on the server needs the session.
  await forgetPush(push);
  const result = await authClient().logout();
  // Again, whatever the answer: a tab opened in the meantime has remembered the owner.
  forgetRemembered();
  if (!result.ok) throw new Error(accountMessage(result.error));
  window.location.replace(pathFor("login"));
}

export function useWardNotice(): { message: string; failed: boolean } {
  const { result, error } = useWardResult();
  if (error !== undefined) return { message: accountMessage(error), failed: true };
  return { message: result === "linked" ? "Ward is linked. You can sign in with Ward now." : "", failed: false };
}
