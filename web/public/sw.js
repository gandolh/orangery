// Orangery's service worker, scoped to the page's base. It keeps the built shell (the page, its scripts and styles,
// the manifest and the icons) so the page opens without a signal, and never answers for the API: the API lives
// outside this scope, and a request for it that reaches here goes to the network as it is.
const CACHE = "orangery-shell-v1";
const API_PREFIX = "/orangery-api";
const SHELL_FILES = [
  "",
  "manifest.webmanifest",
  "icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
];

function scope() {
  return self.registration.scope;
}

function inScope(url) {
  return url.href.startsWith(scope());
}

/** The built scripts and styles a page names, so they are kept with it. */
function assetsOf(html) {
  const found = new Set();
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const url = new URL(match[1], scope());
    if (inScope(url) && url.pathname.includes("/assets/")) found.add(url.href);
  }
  return found;
}

/** Keeps a fresh copy of the page and what it names, and drops built files the page no longer names. */
async function keepShell(page) {
  const cache = await caches.open(CACHE);
  await cache.put(scope(), page.clone());
  const assets = assetsOf(await page.text());
  await Promise.all(
    [...assets].map(async (href) => {
      if (await cache.match(href)) return;
      const response = await fetch(href);
      if (response.ok) await cache.put(href, response);
    }),
  );
  for (const request of await cache.keys()) {
    const url = new URL(request.url);
    if (url.pathname.includes("/assets/") && !assets.has(url.href)) await cache.delete(request);
  }
}

async function install() {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL_FILES.slice(1).map((path) => new URL(path, scope()).href));
  const page = await fetch(scope(), { cache: "no-cache" });
  if (page.ok) await keepShell(page);
}

async function forPage(request) {
  try {
    const response = await fetch(request);
    if (response.ok) await keepShell(response.clone()).catch(() => undefined);
    return response;
  } catch (error) {
    const kept = await caches.match(scope());
    if (kept) return kept;
    throw error;
  }
}

async function forFile(request) {
  const kept = await caches.match(request);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.ok && new URL(request.url).pathname.includes("/assets/")) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("install", (event) => {
  event.waitUntil(install().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith(API_PREFIX)) return;
  if (!inScope(url)) return;
  if (request.mode === "navigate") event.respondWith(forPage(request));
  else event.respondWith(forFile(request));
});
