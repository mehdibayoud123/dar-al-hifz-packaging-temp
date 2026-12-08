/* Hifz service worker — cache-first app shell, network-first data.
   Versioned cache name: bump CACHE_VERSION on every release so a new
   deploy never serves a stale or half-mixed shell (Prompt 6 §B.8).
   The shell is a single self-contained index.html; API/action calls are
   never cached. In the connected app, progress data comes from the live
   backend; in a standalone copy (no backend answers), the app's
   on-device engine holds progress in device storage instead — either
   way, nothing user-owned is ever served from this cache. */
const CACHE_VERSION = "hifz-shell-v1";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET") return; // actions/POSTs: network only
  if (url.pathname.includes("/actions")) return; // live data: network only
  if (url.origin !== self.location.origin) return; // audio etc.: pass through
  event.respondWith(
    caches.match(event.request).then((hit) => {
      const network = fetch(event.request).then((res) => {
        if (res.ok && (url.pathname === "/" || url.pathname.endsWith(".html") || url.pathname.endsWith(".webmanifest"))) {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(event.request, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || network;
    })
  );
});
