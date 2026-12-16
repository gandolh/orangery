import { configureAuth, getAuthClient, type AuthClient } from "../../../vendor/ward/ward-auth-react.js";
import { onSignedOut } from "../../lib/api";
import { API_BASE, appBase } from "../../lib/base";
import { matchRoute, pathFor, type RouteName } from "../../router";

export const AUTH_BASE_PATH = `${API_BASE}/auth`;

configureAuth({ basePath: AUTH_BASE_PATH });

export function authClient(): AuthClient {
  return getAuthClient();
}

onSignedOut(() => {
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
