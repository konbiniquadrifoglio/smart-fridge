// 最小のService Worker（PWAインストール条件用）。キャッシュはせずネットワーク優先。
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
