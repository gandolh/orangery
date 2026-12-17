import { appBase } from "./base";

/** The path inside Orangery a window is asked to open by the worker, when a reminder is pressed. */
export function openRequestPath(data: unknown, origin: string, base: string = appBase()): string | null {
  const { type, url } = (data ?? {}) as { type?: unknown; url?: unknown };
  if (type !== "orangery:open" || typeof url !== "string" || !URL.canParse(url)) return null;
  const target = new URL(url);
  if (target.origin !== origin || !target.pathname.startsWith(base)) return null;
  return target.pathname;
}

/**
 * Registers the service worker in a built page, and follows the worker's requests to open a page in Orangery.
 * The dev server's modules aren't the built shell, so dev registers the worker only when the reminder is turned
 * on. A refused registration (a private window, say) leaves the page working online, so it is not reported.
 */
export function registerWorker(onOpen: (path: string) => void): void {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.addEventListener("message", (event: MessageEvent) => {
    const path = openRequestPath(event.data, window.location.origin);
    if (path !== null) onOpen(path);
  });
  if (!import.meta.env.PROD) return;
  const base = appBase();
  navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => undefined);
}
