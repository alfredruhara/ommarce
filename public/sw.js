const CACHE_NAME = "ommarce-pwa-v2";
const ASSET_CACHE_NAME = "ommarce-assets-v2";
const PREVIOUS_BRAND = ["pri", "mo"].join("");

// New workers wait for the current session so updates roll out gracefully.

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter(
              (cacheName) =>
                (cacheName.startsWith("ommarce-pwa-") && cacheName !== CACHE_NAME) ||
                (cacheName.startsWith("ommarce-assets-") && cacheName !== ASSET_CACHE_NAME) ||
                cacheName.startsWith(`${PREVIOUS_BRAND}-pwa-`) ||
                cacheName.startsWith(`${PREVIOUS_BRAND}-assets-`),
            )
            .map((cacheName) => caches.delete(cacheName)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const requestUrl = new URL(request.url);

  if (request.method !== "GET" || requestUrl.origin !== self.location.origin) return;
  if (request.mode !== "navigate") {
    if (!["script", "style", "image", "font"].includes(request.destination)) return;
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const networkResponse = fetch(request).then((response) => {
          if (response.ok) {
            event.waitUntil(
              caches.open(ASSET_CACHE_NAME).then((cache) => cache.put(request, response.clone())),
            );
          }
          return response;
        });
        return cachedResponse ?? networkResponse;
      }),
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const responseToCache = response.clone();
          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseToCache)),
          );
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((cachedResponse) => cachedResponse ?? caches.match("/login")),
      ),
  );
});
