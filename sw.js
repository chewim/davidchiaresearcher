/* davidchia.es — service worker
   Pages: network first (3.5 s), then the cached copy, then the offline page.
   CSS, JS, fonts and images: served from cache at once and refreshed in the background.
   Videos are left to the browser (range requests). */
const VERSION = "dc-2026-12-11c";
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;
const PRECACHE = [
  "./", "index.html", "index-es.html", "offline.html",
  "assets/fonts/inter-latin.woff2", "assets/fonts/jetbrains-mono-latin.woff2",
  "assets/favicon.svg?v=4", "assets/avatar.jpg",
];
const MAX_ASSETS = 160;
const TIMEOUT = 3500;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function trim(name, max) {
  const c = await caches.open(name); const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

async function page(req) {
  const cache = await caches.open(PAGES);
  const net = fetch(req).then((res) => {
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  });
  const timeout = new Promise((resolve) => setTimeout(resolve, TIMEOUT));
  try {
    const first = await Promise.race([net, timeout]);
    if (first) return first;
    const cached = await cache.match(req, { ignoreSearch: true });
    return cached || await net;            // slow network and nothing cached: keep waiting
  } catch (err) {
    return (await cache.match(req, { ignoreSearch: true })) || (await cache.match("offline.html"));
  }
}

async function asset(req, event) {
  const cache = await caches.open(ASSETS);
  const cached = await cache.match(req);
  const update = fetch(req).then((res) => {
    if (res && res.ok && res.type === "basic") {
      cache.put(req, res.clone()).then(() => trim(ASSETS, MAX_ASSETS));
    }
    return res;
  }).catch(() => cached);
  if (cached) { event.waitUntil(update); return cached; }
  return update;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.headers.has("range") || /\.(mp4|webm|pdf)$/i.test(url.pathname)) return;
  if (req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html")) {
    event.respondWith(page(req));
    return;
  }
  if (/\.(css|js|woff2|jpe?g|png|webp|svg|gif)$/i.test(url.pathname)) {
    event.respondWith(asset(req, event));
  }
});
