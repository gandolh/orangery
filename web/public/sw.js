// Orangery's service worker, scoped to the page's base. At its install it keeps the built shell (the page, its scripts
// and styles, the manifest and the icons) so the page opens without a signal or a host that answers, and then every
// drawing, so the plant has one for each stage and mood; one that couldn't be had then is kept once it has been shown.
// It never answers for the API: the API lives outside this scope, and a request for it that reaches here goes to the
// network as it is. It also shows the evening reminder when a push arrives, and opens Orangery when the reminder is
// pressed.
const CACHE = "orangery-shell-v1";
const API_PREFIX = "/orangery-api";
/** How long the host has to answer for the page before the kept one opens. */
const PAGE_WAIT_MS = 4_000;
/** How long a file that a new page names has to come. A host that never answers would stop every later update. */
const FILE_WAIT_MS = 15_000;
/** The Web Lock an update of the kept page holds. It is the site's, so an old worker and a new one share it. */
const SHELL_LOCK = "orangery-shell";
/** A kept file answers whatever the request's headers are: a host's "Vary" would hide it from the page's scripts. */
const ANY_VARY = { ignoreVary: true };
const SHELL_FILES = [
  "",
  "manifest.webmanifest",
  "icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
];
const PLANTS = ["mint", "fern", "aloe", "geranium", "lemon-tree", "orange-tree"];
const STAGES = ["seed", "sprout", "full"];
const LOOPS = ["content", "thirsty", "happy", "cheer"];
/** Every file in art/. No build writes this list; a test compares it with the folder. */
const DRAWINGS = [
  "art/sill-day.png",
  "art/sill-night.png",
  ...PLANTS.flatMap((plant) => STAGES.flatMap((stage) => LOOPS.map((loop) => `art/${plant}/${stage}-${loop}.png`))),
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
    let url;
    try {
      url = new URL(match[1], scope());
    } catch {
      continue; // A broken link, in a page from somewhere else.
    }
    if (inScope(url) && url.pathname.includes("/assets/")) found.add(url.href);
  }
  return found;
}

function isHtml(response) {
  return (response.headers.get("content-type") || "").includes("text/html");
}

/** A file, and not the page that the host answers with for a file it doesn't have. */
function isFile(response) {
  return response.ok && !isHtml(response);
}

async function keepFile(cache, href) {
  const kept = await cache.match(href, ANY_VARY);
  if (kept && isFile(kept)) return;
  const response = await fetch(href);
  if (!isFile(response)) throw new Error(`Not a file: ${href}`);
  await cache.put(href, response);
}

/** The file, or a failure once it has taken too long. */
function inFileTime(file) {
  const late = new Promise((_, reject) => {
    self.setTimeout(() => reject(new Error("The file took too long")), FILE_WAIT_MS);
  });
  return Promise.race([file, late]);
}

/** Runs one update of the kept page after the other. A browser without Web Locks runs them as they come. */
function inTurn(update) {
  const { locks } = self.navigator;
  return locks ? locks.request(SHELL_LOCK, update) : update();
}

/**
 * Keeps a fresh copy of the page and what it names, and drops built files the page no longer names. The page is stored
 * last: when a file it names can't be had, this throws and the page kept before stays, with its files. A page that names
 * no built file isn't Orangery's (a hotel's sign-in page, say) and changes nothing.
 */
async function keepShell(page) {
  // Read before the lock is asked for, so that a page that is still coming holds nobody up.
  const assets = assetsOf(await page.clone().text());
  if (assets.size === 0) return;
  await inTurn(async () => {
    const cache = await caches.open(CACHE);
    await Promise.all([...assets].map((href) => inFileTime(keepFile(cache, href))));
    await cache.put(scope(), page);
    for (const request of await cache.keys()) {
      const url = new URL(request.url);
      if (url.pathname.includes("/assets/") && !assets.has(url.href)) await cache.delete(request);
    }
  });
}

/** Keeps the drawings that aren't kept yet. One that can't be had stops neither the others nor the install. */
async function keepDrawings(cache) {
  await Promise.allSettled(DRAWINGS.map((path) => inFileTime(keepFile(cache, new URL(path, scope()).href))));
}

async function install() {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL_FILES.slice(1).map((path) => new URL(path, scope()).href));
  const page = await fetch(scope(), { cache: "no-cache" });
  if (page.ok) await keepShell(page);
  // Here and not in the activation, which would hold up the page's own requests.
  await keepDrawings(cache);
}

/** Keeps the page the host answered with, however late it was. */
async function renewShell(response) {
  if (!response.ok || !isHtml(response)) return;
  await keepShell(response.clone()).catch(() => undefined);
}

/** The host's answer, unless it fails, is in trouble or is silent too long while there is a kept page. */
async function forPage(answer) {
  const kept = await caches.match(scope(), ANY_VARY);
  if (!kept) return answer;
  const inTime = await Promise.race([
    answer.then(
      (response) => (response.status >= 500 ? null : response),
      () => null,
    ),
    new Promise((resolve) => self.setTimeout(() => resolve(null), PAGE_WAIT_MS)),
  ]);
  return inTime || kept;
}

/** A drawing's name carries no hash, so the kept one answers and is renewed behind it. */
function forDrawing(event) {
  const request = event.request;
  const fresh = fetch(request).then(async (response) => {
    if (isFile(response)) {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone()).catch(() => undefined);
    }
    return response;
  });
  event.waitUntil(fresh.catch(() => undefined));
  return caches.match(request, ANY_VARY).then((kept) => kept || fresh);
}

async function forFile(request) {
  const kept = await caches.match(request, ANY_VARY);
  if (kept && isFile(kept)) return kept;
  const response = await fetch(request);
  if (isFile(response) && new URL(request.url).pathname.includes("/assets/")) {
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
  if (request.mode === "navigate") {
    const answer = fetch(request);
    // First, so that the copy is taken before the page reads the answer.
    event.waitUntil(answer.then(renewShell, () => undefined));
    event.respondWith(forPage(answer));
  } else if (url.href.startsWith(new URL("art/", scope()).href)) {
    event.respondWith(forDrawing(event));
  } else {
    event.respondWith(forFile(request));
  }
});

/** The server's payload, or null for a push that isn't one of ours. */
function readPayload(data) {
  let value;
  try {
    value = data ? data.json() : null;
  } catch {
    value = null;
  }
  if (typeof value !== "object" || value === null) return null;
  const { title, body, url, tag } = value;
  if (typeof title !== "string" || title === "" || typeof body !== "string") return null;
  if (typeof url !== "string" || typeof tag !== "string" || tag === "") return null;
  return { title, body, url, tag };
}

/** A URL inside Orangery, or Orangery's root for anything else. */
function appUrl(url) {
  if (typeof url === "string") {
    try {
      const target = new URL(url, scope());
      if (inScope(target)) return target.href;
    } catch {
      // Not a URL: the root below.
    }
  }
  return scope();
}

function show(payload) {
  const icon = new URL("icons/icon-192.png", scope()).href;
  // The page works out from this whether the reminder is from an earlier day.
  const at = Date.now();
  if (payload === null) {
    // Not one of ours (a test push from the browser's tools, say). Show something anyway: a push that shows
    // nothing counts against the site in Chrome and Safari.
    return self.registration.showNotification("Orangery", { icon, tag: "orangery", data: { url: scope(), at } });
  }
  return self.registration.showNotification(payload.title, {
    body: payload.body,
    icon,
    tag: payload.tag,
    data: { url: appUrl(payload.url), at },
  });
}

/** Focuses an Orangery window at the URL, moves one there, or opens one. */
async function open(url) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const ours = windows.filter((client) => client.url.startsWith(scope()));
  const target = ours.find((client) => client.url === url) || ours.find((client) => client.focused) || ours[0];
  if (target) {
    let focused = target;
    try {
      focused = (await target.focus()) || target;
    } catch {
      // Focus can be refused; the window is still there to move.
    }
    if (focused.url === url) return;
    try {
      await focused.navigate(url);
    } catch {
      // A window this worker doesn't control can't be moved from here: it moves itself.
      focused.postMessage({ type: "orangery:open", url });
    }
    return;
  }
  await self.clients.openWindow(url);
}

self.addEventListener("push", (event) => {
  event.waitUntil(show(readPayload(event.data)));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data;
  event.waitUntil(open(appUrl(data && data.url)));
});
