// 電波がなくてもアプリを開けるようにするための仕組み。
// 一度開いたときにアプリの部品をスマホの中にしまっておき、次からはそれを使って開きます。
// アプリを作り直したときは、下の VERSION の数字を1つ上げてください。

const VERSION = "v4";
const CACHE = "suion-log-" + VERSION;
const FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-180.png",
  "./icon-512.png",
];

// 初めて開いたとき:部品をしまう
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting())
  );
});

// 新しい版になったとき:古い版の部品を片づける
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith("suion-log-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// ページを開くとき:しまってある部品ですぐに開き、電波があれば裏で新しい部品に入れ替えておく
self.addEventListener("fetch", event => {
  const req = event.request;
  // 記録の送信(スプレッドシートへの送り出し)など、このアプリの部品以外には手を出さない
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE).then(cache =>
      cache.match(req, { ignoreSearch: true }).then(saved => {
        const fresh = fetch(req)
          .then(res => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => null);

        if (saved) {
          event.waitUntil(fresh);
          return saved;
        }
        return fresh.then(res =>
          res || (req.mode === "navigate" ? cache.match("./index.html") : Response.error())
        );
      })
    )
  );
});
