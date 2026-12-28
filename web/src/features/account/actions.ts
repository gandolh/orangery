import { forgetPush } from "../../../vendor/push/push.js";
import { useWardResult, type AuthError } from "../../../vendor/ward/ward-auth-react.js";
import { apiRequest, currentPageOwner, isApiError } from "../../lib/api";
import { accountMessage, authClient, forgetRemembered, isStillOwner } from "../auth";
import { navigate, pathFor } from "../../router";
import { pushFor } from "../reminder";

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

/** How long a sign-out waits to hear whose the session is. The removal of the device takes as long at most. */
const ASK_MS = 2_000;

/** Whether the server says that the session is somebody else's than `owner`'s. No clear answer in time is a no. */
async function isSomebodyElses(owner: string): Promise<boolean> {
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), ASK_MS);
  try {
    // Every request names a person, and this is the lightest one. What it answers isn't used.
    await apiRequest("/api/push/key", { signal: limit.signal, owner });
    return false;
  } catch (error) {
    return isApiError(error, "other_account");
  } finally {
    clearTimeout(timer);
  }
}

/** Ends the session of the person whose page this is. When somebody else is signed in by now, the page goes to them. */
export async function signOut(): Promise<void> {
  const owner = currentPageOwner();
  // First, so that nothing is left if the page is closed now or an answer below is lost. What is remembered of somebody
  // else stays.
  if (owner === null || isStillOwner(owner)) forgetRemembered();
  if (owner !== null && (await isSomebodyElses(owner))) {
    // The refusal has the gate ask who it is, and this waits for the same answer. That person starts at Today: here, a
    // second press would find their own "Sign out".
    const session = await authClient().refresh();
    if (session.status === "signed_in" && session.user.username !== owner) navigate("today", { replace: true });
    return;
  }
  // Before logout(), because forgetting the device on the server needs the session.
  await forgetPush(pushFor(owner));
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
