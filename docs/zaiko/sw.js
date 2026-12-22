// 日用品在庫：アプリ本体だけを控えておき、通信が悪くても開けるようにする。
// 親フォルダ（冷蔵庫）の sw.js とは範囲も控えの名前も別。ほかの控えは消さない。
const CACHE = 'zaiko-v1';
const ROOT = self.registration.scope;
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(ROOT)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((res) => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(ROOT, copy))); }
    return res;
  }).catch(async () => (await (await caches.open(CACHE)).match(ROOT)) || Response.error()));
});
