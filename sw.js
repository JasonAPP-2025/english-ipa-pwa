const CACHE_NAME = "english-ipa-v21";
const CORE_ASSETS = [
  "./",
  "index.html",
  "style.css?v=21",
  "app.bundle.js?v=21",
  "manifest.webmanifest",
  "data/word-splits.json",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-512-maskable.png",
  "audio/manifest.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.all(
        CORE_ASSETS.map((url) =>
          fetch(new Request(url, { cache: "no-store" })).then((response) => {
            if (response && response.ok) return cache.put(url, response);
          }).catch(() => {})
        )
      );
      try {
        const response = await fetch("audio/manifest.json", { cache: "no-store" });
        const files = await response.json();
        await Promise.all(
          files.map((name) =>
            fetch(`audio/phonemes/${name}`, { cache: "no-store" }).then((res) => {
              if (res && res.ok) return cache.put(`audio/phonemes/${name}`, res);
            }).catch(() => {})
          )
        );
      } catch (error) {
        // 音频清单失败不阻塞安装，音频仍可在线播放
      }
    })()
  );
});

// 新版本先处于等待状态，由页面横幅提示后点击「立即更新」再激活
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request, { cache: "no-store" })
        .then((response) => {
          if (response && response.ok) return response;
          return caches.match("index.html").then((cached) => cached || response);
        })
        .catch(() => caches.match("index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      });
    })
  );
});
