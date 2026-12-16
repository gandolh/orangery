import { useMemo, useSyncExternalStore, type MouseEvent } from "react";
import { appBase } from "./lib/base";

export const ROUTES = {
  today: "/",
  plants: "/plants",
  login: "/login",
  account: "/account",
} as const;

export type RouteName = keyof typeof ROUTES;

const NAVIGATE_EVENT = "orangery:navigate";

function trimmed(path: string): string {
  return path.replace(/\/+$/, "");
}

export function matchRoute(pathname: string, base: string = appBase()): RouteName | null {
  const root = trimmed(base);
  if (pathname !== root && !pathname.startsWith(`${root}/`)) return null;
  const rest = trimmed(pathname.slice(root.length)) || "/";
  for (const [name, pattern] of Object.entries(ROUTES)) {
    if (pattern === rest) return name as RouteName;
  }
  return null;
}

export function pathFor(name: RouteName, base: string = appBase()): string {
  return `${base}${ROUTES[name].slice(1)}`;
}

export function navigate(name: RouteName, options: { replace?: boolean } = {}): void {
  const href = pathFor(name);
  if (options.replace) window.history.replaceState(null, "", href);
  else if (window.location.pathname !== href) {
    window.history.pushState(null, "", href);
    window.scrollTo(0, 0);
  }
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}

/** A link's click handler that moves within the app, leaving modified clicks (a new tab) to the browser. */
export function followLink(name: RouteName) {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    navigate(name);
  };
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  window.addEventListener(NAVIGATE_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(NAVIGATE_EVENT, onChange);
  };
}

function currentPathname(): string {
  return window.location.pathname;
}

export function useMatchedRoute(): RouteName | null {
  const pathname = useSyncExternalStore(subscribe, currentPathname, () => "/");
  return useMemo(() => matchRoute(pathname), [pathname]);
}

export function useRoute(): RouteName {
  return useMatchedRoute() ?? "today";
}
