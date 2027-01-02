const CACHE_NAME = "loan-dashboard-v62-cache-2";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(ASSETS);
      // वैकल्पिक आइकन भए उपलब्ध भएमा मात्र क्यास गर्ने (नभए install नरोकिने)
      for (const icon of ["./icon-192.png", "./icon-512.png"]) {
        try {
          const res = await fetch(icon, { cache: "no-store" });
          if (res && res.ok) await cache.put(icon, res);
        } catch (_) {}
      }
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);

  // Google Auth / Drive API लाई क्यास नगर्ने
  if (url.origin.includes("googleapis.com") || url.origin.includes("accounts.google.com")) {
    return;
  }

  // HTML पेज नेभिगेसनको लागि Stale-While-Revalidate + index.html fallback
  if (event.request.mode === "navigate") {
    event.respondWith(
      caches.match("./index.html").then((cachedIndex) => {
        const networkFetch = fetch(event.request)
          .then((res) => {
            if (res && res.status === 200 && url.origin === self.location.origin) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
            }
            return res;
          })
          .catch(() => cachedIndex || Response.error());

        return cachedIndex || networkFetch;
      })
    );
    return;
  }

  // अन्य GET स्रोतहरूको लागि Cache First + Background Update
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((res) => {
          if (res && res.status === 200 && url.origin === self.location.origin) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => cached || Response.error());

      return cached || networkFetch;
    })
  );
});
