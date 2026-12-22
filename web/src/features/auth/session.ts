import {
  configureAuth,
  getAuthClient,
  type AuthClient,
  type SessionState,
} from "../../../vendor/ward/ward-auth-react.js";
import { onSignedOut } from "../../lib/api";
import { API_BASE, appBase } from "../../lib/base";
import { matchRoute, pathFor, type RouteName } from "../../router";
import { forgetRemembered, rememberOwner } from "./remembered";

export const AUTH_BASE_PATH = `${API_BASE}/auth`;

configureAuth({ basePath: AUTH_BASE_PATH });

export function authClient(): AuthClient {
  return getAuthClient();
}

/** Whether the server has said that nobody is signed in, by an answer or by a 401. */
export function isSignedOut(state: SessionState): boolean {
  return state.status === "signed_out" || (state.status === "error" && state.error.status === 401);
}

// The only place that remembers an owner: the session's own answer. It runs before the page is drawn with that answer.
let lastState = authClient().getState();
authClient().subscribe(() => {
  const state = authClient().getState();
  if (state === lastState) return; // The client also calls when a Ward message is dismissed.
  lastState = state;
  if (state.status === "signed_in") rememberOwner(state.user.username);
  else if (isSignedOut(state)) forgetRemembered();
});

onSignedOut(() => {
  forgetRemembered();
  void authClient()
    .refresh()
    .catch(() => undefined);
});

let returnRoute: RouteName | null = null;

export function rememberReturnPath(pathname: string): void {
  const route = matchRoute(pathname);
  if (route !== null && route !== "login") returnRoute = route;
}

export function afterSignIn(): RouteName {
  return returnRoute ?? "today";
}

export function forgetReturnPath(): void {
  returnRoute = null;
}

export function wardReturnTo(): string {
  return returnRoute === null ? appBase() : pathFor(returnRoute);
}
