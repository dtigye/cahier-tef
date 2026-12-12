/* Cahier TEF service worker: keeps the whole app on the device so it opens with no internet.
   Bump VERSION on every release; the app then offers an "Update" button. */
const VERSION = "2.2.4";
const CACHE = "cahier-tef-" + VERSION;
const PACK_FILES = ["js/packs/p1.js", "js/packs/p2.js", "js/packs/p3.js", "js/packs/p4.js", "js/packs/p5.js", "js/packs/p6.js", "js/packs/p7.js", "js/packs/p8.js", "js/packs/p9.js", "js/packs/c1.js"];
const FILES = ["./", "index.html", "manifest.webmanifest", "css/app.css", "js/index.js", "js/checker.js", "js/core.js", "js/app.js",
  "fonts/lora.woff", "fonts/inter-regular.woff", "fonts/inter-medium.woff", "fonts/inter-semibold.woff", "fonts/inter-bold.woff", "fonts/inter-italic.woff",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png", "icons/favicon-32.png"].concat(PACK_FILES);
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("cahier-tef-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", (e) => { if (e.data === "skipWaiting") self.skipWaiting(); });
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;          // GitHub sync and links go straight to the network
  if (req.mode === "navigate") {                             // the app page: cached copy first, so it opens instantly offline
    e.respondWith(caches.match("index.html").then((hit) => hit || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});
