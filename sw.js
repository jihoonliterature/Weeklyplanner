const CACHE_NAME = 'planner-cache-v1.2';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.png',
  './bg.jpeg'
];

// 1. 설치 시 기본 파일 미리 저장
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
});

// 2. 새 버전 활성화 시 이전 캐시(v1 등) 정리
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

// 3. 캐시 즉시 반환 + 백그라운드 최신화 (로딩 속도 최적화)
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const isSameOrigin = url.origin === self.location.origin;
  const isCdnLib = url.hostname === 'cdn.jsdelivr.net';
  if (!isSameOrigin && !isCdnLib) return;

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.match(req, { ignoreSearch: true }).then((matched) => {
        const cachedPromise = matched
          ? Promise.resolve(matched)
          : (req.mode === 'navigate' ? cache.match('./index.html') : Promise.resolve(undefined));

        return cachedPromise.then((cachedRes) => {
          const fetchPromise = fetch(req)
            .then((networkRes) => {
              if (networkRes && (networkRes.status === 200 || networkRes.type === 'opaque')) {
                cache.put(req, networkRes.clone());
                if (req.mode === 'navigate') {
                  cache.put('./index.html', networkRes.clone());
                }
              }
              return networkRes;
            })
            .catch(() => cachedRes);

          if (cachedRes) {
            event.waitUntil(fetchPromise);
            return cachedRes;
          }
          return fetchPromise;
        });
      });
    })
  );
});
