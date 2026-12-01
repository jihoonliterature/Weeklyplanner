const CACHE_NAME = 'planner-cache-v1.7';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.png',
  './bg.jpeg',
  './NanumMyeongjo.ttf'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        CORE_ASSETS.map((asset) => cache.add(asset).catch(() => {}))
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 이미지, 폰트, manifest는 캐시만 즉시 반환 (매번 재요청 안 함)
  const isStaticAsset = /\.(png|jpe?g|webp|json|woff2?|ttf|otf)$/i.test(url.pathname);
  if (isStaticAsset) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return res;
      }))
    );
    return;
  }

  // HTML은 캐시 즉시 반환 + 백그라운드 갱신
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((matched) => {
        const cachedPromise = matched
          ? Promise.resolve(matched)
          : (req.mode === 'navigate' ? cache.match('./index.html') : Promise.resolve(undefined));

        return cachedPromise.then((cachedRes) => {
          const fetchPromise = fetch(req).then((networkRes) => {
            if (networkRes && networkRes.status === 200) {
              cache.put(req, networkRes.clone());
              if (req.mode === 'navigate') cache.put('./index.html', networkRes.clone());
            }
            return networkRes;
          }).catch(() => cachedRes);

          if (cachedRes) {
            event.waitUntil(fetchPromise);
            return cachedRes;
          }
          return fetchPromise;
        });
      })
    )
  );
});