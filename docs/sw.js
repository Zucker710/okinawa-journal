// Network first with a timeout, so weak signal falls back to the saved copy.
// The "oj2-" prefix keeps the older site on the same origin from deleting this cache.
const CACHE = "oj2-v19";
const TIMEOUT_MS = 3000;
const SHELL = ["./", "./index.html", "./app.css", "./app.js", "./views.js", "./lib.js", "./art.js", "./icons.js", "./sea.js", "./theme.js", "./data/trip.json", "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png", "./fonts/huninn-subset.woff"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith("oj2-") && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  const network = fetch(request.url, { cache: "no-cache" }).then(async (response) => {
    if (response.ok) await (await caches.open(CACHE)).put(request, response.clone());
    return response;
  });
  event.waitUntil(network.catch(() => {}));

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = (await cache.match(request, { ignoreSearch: true })) || (request.mode === "navigate" ? await cache.match("./index.html") : undefined);
    if (!cached) return network;
    const headers = new Headers(cached.headers);
    headers.set("x-from-cache", "1");
    const fallback = () => new Response(cached.clone().body, { status: 200, headers });
    const timeout = new Promise((resolve) => setTimeout(() => resolve(fallback()), TIMEOUT_MS));
    return Promise.race([network.then((r) => (r.ok ? r : fallback()), fallback), timeout]);
  })());
});
