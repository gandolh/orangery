import { appBase } from "./base";

/**
 * Registers the service worker in a built page. The dev server's modules aren't the built shell, so dev skips it.
 * A refused registration (a private window, say) leaves the page working online, so it is not reported.
 */
export function registerWorker(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  const base = appBase();
  navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => undefined);
}
