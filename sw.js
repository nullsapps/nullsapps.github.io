/* Lightweight offline shell for the Null's Apps web app.
   Only caches same-origin shell assets; never intercepts GitHub IPA
   downloads, the live AppSource feed, or the Web Signer origin. */
const CACHE = "nullsapps-shell-v5";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./release-notes.js?v=2",
  "./fonts/inter.woff2",
  "./fonts/dots.woff2",
  "./fonts/dots-bold.woff2",
  "./assets/apple-mark.svg?v=cream",
  "./assets/apple-tv-remote.png?v=3",
  "./assets/iphone-hardware.png",
  "./assets/lineup-icon.png",
  "./assets/nullsign-icon.png",
  "./assets/null-snowman.png?v=3",
  "./assets/santa-sleigh.png",
  "./assets/favicon.png",
  "./assets/apple-touch-icon.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/nullsign/latest")) return;

  // Network-first for HTML navigations so new builds and updates show immediately.
  if (request.mode === "navigate" || request.destination === "document") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then(cache => cache.put("./index.html", copy));
          }
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // Cache-first for static same-origin shell assets (fonts, icons, scripts).
  event.respondWith(
    caches.match(request).then(hit => hit || fetch(request).then(response => {
      if (response.ok && response.type === "basic") {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(request, copy));
      }
      return response;
    }))
  );
});
