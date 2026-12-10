const CACHE_NAME = 'o2-dissociation-pwa-v1';

// ローカルのアプリアセット（GitHub Pagesのサブディレクトリでも動くよう相対パス）
const LOCAL_ASSETS = [
    './',
    './index.html',
    './manifest.json',
    './icon.svg'
];

// 外部CDN（オフライン時にもPlotlyとBootstrapが動くようにする）
const CDN_ASSETS = [
    'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css',
    'https://cdn.plot.ly/plotly-2.24.1.min.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(async (cache) => {
            await cache.addAll(LOCAL_ASSETS);
            // CDNは失敗してもインストールが止まらないよう個別にキャッシュ試行
            for (const url of CDN_ASSETS) {
                try {
                    const res = await fetch(url, { mode: 'cors' });
                    if (res.ok) await cache.put(url, res);
                } catch (e) {
                    console.warn('CDN precache skipped:', url);
                }
            }
        }).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;

    event.respondWith(
        fetch(event.request)
            .then((networkResponse) => {
                // 正常取得できたらキャッシュを更新して返す
                if (networkResponse && (networkResponse.ok || networkResponse.type === 'opaque')) {
                    const clone = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
                }
                return networkResponse;
            })
            .catch(() => {
                // オフライン時はキャッシュから返す
                return caches.match(event.request).then((cached) => {
                    if (cached) return cached;
                    if (event.request.mode === 'navigate') {
                        return caches.match('./index.html');
                    }
                });
            })
    );
});
