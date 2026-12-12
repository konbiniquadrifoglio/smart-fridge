// みんなの冷蔵庫 Service Worker: アプリ本体をキャッシュして、通信が悪くても起動できるようにする。
// データ(Supabase)・/api・Gemini など別オリジンは対象外（常にネットワーク）。
const CACHE = "fridge-v18";
const ROOT = self.registration.scope; // サブパス(/smart-fridge/)でも動くようスコープ基準

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(ROOT).catch(() => {})).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/")) return;

  // ページ: ネットワーク優先（最新を出す）、失敗したらキャッシュ
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req, { cache: "no-cache" })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(ROOT, copy));
          return res;
        })
        .catch(() => caches.match(ROOT))
    );
    return;
  }

  // 静的ファイル: キャッシュ優先（ビルドごとにファイル名が変わる/アイコン類）
  if (url.pathname.includes("/_next/static/") || /\.(png|svg|ico|webmanifest)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
            return res;
          })
      )
    );
  }
});
