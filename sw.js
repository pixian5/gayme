/* 樱时信笺 · Service Worker（v3.4.93）
   —— 预缓存全部静态资源：离线可玩 / 添加到主屏幕。
   缓存版本由 tools/bump_version.py 随版本号自动同步（SW_CACHE_VERSION）；
   应用代码（js/、css/）条目必须带与 index.html 相同的 `?v=<VERSION>-<内容指纹>`，
   否则 SW 安装会按裸路径再抓一遍，首访把同批 JS/CSS 下载两次。
   指纹由 tools/asset_fingerprint.py 计算（v3.4.83 起）。 */
const CACHE_VERSION = "sakura-v3.4.94";   // 核心层缓存（bump 工具自动同步）
const MEDIA_CACHE = "sakura-media";        // 媒体层缓存：跨版本沿用，不随发版清空
// 首装只预缓存启动必需的 HTML/CSS/JS；字体与图标体积大且不阻塞离线启动，
// 放到 activate 之后后台预热，避免首访 SW 接管被 700KB+ 资源拖慢。
const DEFERRED_PRECACHE = [
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-192.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon-180.png",
  "fonts/NotoSerifSC-Regular.woff2?v=3.4.51",
  "fonts/NotoSerifSC-Bold.woff2?v=3.4.51",
];

const PRECACHE = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "favicon.svg",
  "css/games.css?v=3.4.94-ac17d8f1",
  "https://cdn.jsdelivr.net/gh/pixian5/gayme@fe4daaf/js/vendor.bundle.js?v=3.4.94-ac17d8f1",
  "https://cdn.jsdelivr.net/gh/pixian5/gayme@fe4daaf/js/app.chunk0.js?v=3.4.94-ac17d8f1",
  "https://cdn.jsdelivr.net/gh/pixian5/gayme@fe4daaf/js/app.chunk1.js?v=3.4.94-ac17d8f1",
  "https://cdn.jsdelivr.net/gh/pixian5/gayme@fe4daaf/js/app.chunk2.js?v=3.4.94-ac17d8f1",
  "js/games/afterword.js?v=3.4.94-ac17d8f1",
  "js/games/senses.js?v=3.4.94-ac17d8f1",
  "js/games/craft.js?v=3.4.94-ac17d8f1",
  "js/games/nature.js?v=3.4.94-ac17d8f1",
  "js/games/perception.js?v=3.4.94-ac17d8f1",
  "js/games/mechanism.js?v=3.4.94-ac17d8f1",
  "js/games/imagery.js?v=3.4.94-ac17d8f1",
  "js/games/direct.js?v=3.4.94-ac17d8f1",
];

// v3.4.93：CDN 构建下 4 个 app bundle 的 PRECACHE 是绝对 jsDelivr URL。
// 这类请求是跨源的，默认不会进入下面的同源 fetch 分支；但 PRECACHE 已经把它们
// 存进 Cache Storage，必须显式拦截并回放，否则离线启动只能碰运气命中浏览器 HTTP 缓存。
// 只放行 PRECACHE 里真实出现过的 origin+pathname，不扩大拦截范围。
const PRECACHE_ABSOLUTE = PRECACHE.map((u) => new URL(u, self.location.href));
const EXTERNAL_ASSET_PATHS = new Set(
  PRECACHE_ABSOLUTE
    .filter((u) => u.origin !== self.location.origin)
    .map((u) => u.origin + u.pathname)
);

self.addEventListener("install", (event) => {
  // v3.4.93：安装完成后不再自动 skipWaiting。
  // 新 SW 先停在 waiting，由页面提示玩家确认；玩家点「刷新」后再发 SKIP_WAITING。
  // 这样不会出现「页面还在旧代码上，控制器已经被新 SW 换掉」的中间态。
  event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.addAll(PRECACHE)));
});

// v3.4.93：页面显式确认更新后，才允许新 SW 接管。
self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "SKIP_WAITING") {
    event.waitUntil(self.skipWaiting());
    return;
  }
  // 测试/诊断用：返回当前 SW 的缓存仓版本，不依赖页面读取 sw.js 文本。
  if (data.type === "GET_VERSION" && event.ports && event.ports[0]) {
    event.ports[0].postMessage({
      cache: CACHE_VERSION,
      version: CACHE_VERSION.replace(/^sakura-v/, ""),
    });
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      // 只清核心层旧版本仓；媒体层（sakura-media）跨版本沿用，避免重下 10MB
      Promise.all(keys.filter((k) => k.startsWith("sakura-v") && k !== CACHE_VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim()).then(() => {
      // 后台预热非首屏资源；失败不影响离线启动（字体回退系统宋体）
      setTimeout(() => {
        caches.open(CACHE_VERSION)
          .then((cache) => Promise.all(DEFERRED_PRECACHE.map((u) => cache.add(u).catch(() => {}))))
          .catch(() => {});
      }, 2000);
    })
  );
});

/* v3.4.33：统一的网络失败兜底。
   respondWith() 的参数必须 resolve 出一个 Response——解析成 undefined 会让
   Firefox 抛 "ServiceWorker encountered an unexpected error"（e2e 偶发失败的元凶）。
   所有失败分支都走这里，保证永远有东西可返回。 */
function offlineResponse() {
  return new Response("", { status: 504, statusText: "Offline" });
}

// v3.4.93：导航断网且没有缓存时给一个可见的离线页，避免用户只看到白屏。
// 正常离线启动仍优先返回预缓存的 index.html，这个兜底只在缓存损坏/首装未完成时出现。
function offlineDocument() {
  return new Response(
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>樱时信笺 · 离线</title>' +
    '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#141220;color:#ffd8e4;font:16px/1.8 system-ui,sans-serif}main{max-width:32rem;padding:2rem;text-align:center}a{color:#ffd88a}</style>' +
    '<main><h1>暂时离线</h1><p>这台设备还没有完成离线缓存。恢复网络后刷新一次，之后就能断网启动。</p><p><a href="./">重新加载</a></p></main></html>',
    { status: 503, statusText: "Offline", headers: { "content-type": "text/html; charset=utf-8" } }
  );
}

async function cachedIndex() {
  try {
    // v3.4.94：PWA shortcuts 会带 ?action= 打开 index.html；缓存命中必须忽略查询串，
    // 否则安装后从桌面快捷方式离线启动会落到 503 离线页。
    return (await caches.match(new URL("index.html", self.registration.scope).href, { ignoreSearch: true }))
      || (await caches.match("index.html", { ignoreSearch: true }));
  } catch {
    return null;
  }
}

// 按路径回退：新版 HTML 可能请求带新查询串的 chunk，而旧 SW 缓存里只有旧查询串。
// 404/网络失败时忽略 search 再找同路径缓存，避免因为一次版本错位就白屏。
async function cachedByPath(url) {
  try {
    const absolute = new URL(url.pathname, url.origin).href;
    return (await caches.match(absolute, { ignoreSearch: true })) || null;
  } catch {
    return null;
  }
}

// v3.4.93：跨源 CDN bundle 的缓存回放。只处理 PRECACHE 里声明过的资源路径。
async function respondExternalAsset(req, url) {
  try {
    const hit = await caches.match(req);
    if (hit) return hit;
  } catch { /* 缓存环境异常按未命中处理 */ }

  try {
    const res = await fetch(req);
    if (res && (res.status === 404 || res.status === 410 || res.status >= 500)) {
      const fallback = await cachedByPath(url);
      if (fallback) return fallback;
    }
    return res;
  } catch {
    return (await cachedByPath(url)) || offlineResponse();
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // 跨源只放行 PRECACHE 里真实存在的 CDN 资源；其它跨源请求不拦截（API/统计/媒体等）。
  if (url.origin !== self.location.origin) {
    if (!EXTERNAL_ASSET_PATHS.has(url.origin + url.pathname)) return;
    event.respondWith(respondExternalAsset(req, url).catch(() => offlineResponse()));
    return;
  }
  // 账号 API 必须永远走网络：登录态、云存档冲突检测都不能吃缓存。
  if (url.pathname.startsWith("/api/")) return;

  // 页面导航：网络优先（保证更新及时到达），断网回退缓存
  // v3.4.33：兜底必须保证 resolve 出 Response——旧写法可能解析成 undefined，
  // Firefox 会直接抛 "ServiceWorker encountered an unexpected error"。
  if (req.mode === "navigate" || url.pathname.endsWith("index.html")) {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(req);
          // 不在导航路径写运行时缓存：HTML 只来自安装成功的预缓存，
          // 避免出现「新版 HTML + 旧版 JS」的离线组合；也不缓存 4xx/5xx 页面。
          // v3.4.93：服务端 5xx 时若本地有旧 index，先让用户回到可用的离线页。
          if (res && res.status >= 500) {
            const cached = await cachedIndex();
            if (cached) return cached;
          }
          return res;
        } catch {
          // 断网：回退缓存；缓存也拿不到就返回可见离线页，绝不 resolve 成 undefined
          const cached = await cachedIndex();
          if (cached) return cached;
          try {
            return (await caches.match(req)) || offlineDocument();
          } catch {
            return offlineDocument();
          }
        }
      })()
    );
    return;
  }

  // 媒体资源（BGM / CG / 立绘位图）：运行时缓存进 sakura-media（跨版本沿用，不随发版清空）
  // 媒体资源（BGM / CG / 立绘位图）：v3.4.33 起**不再由 SW 拦截**，交给浏览器原生加载。
  // 原因（实测数据）：Firefox 下「SW 拦截媒体请求 + 请求在页面刷新时被取消」会让浏览器
  // 报 "A ServiceWorker intercepted the request and encountered an unexpected error"，
  // 立绘因此加载失败。这是**拦截行为本身**触发的，与响应是否正确无关——
  //   实验 A 媒体不拦截        6/6 通过
  //   实验 B 拦截（无后台请求）0/6，报错 3~7 条
  //   实验 C 媒体层预缓存立绘  0/6
  //   实验 D 立绘画进核心预缓存 0/6
  // 代价：离线时 BGM/CG 不可用、立绘回退内联 SVG（引擎已内置该降级）；
  // 换来的是零控制台错误 + 双内核回归稳定。核心层（HTML/CSS/JS/字体/图标）仍预缓存，
  // 离线可玩不受影响。
  const isMedia = url.pathname.includes("/audio/") || url.pathname.includes("/assets/cg/") || url.pathname.includes("/assets/portraits/");
  if (isMedia) return;

  const store = CACHE_VERSION;

  // v3.4.33：respondWith() 的 Promise 既不能 resolve 成 undefined、也不能 reject，
  // 两者在 Firefox 下都会报 "ServiceWorker encountered an unexpected error"。
  // 所以整个处理链用 async 包起来，全路径 try/catch，任何异常都兜成 504 Response。
  const respond = async () => {
    // 1) 先查缓存。缓存环境被销毁（页面刷新 / context 关闭）时 caches API 可能直接
    //    reject——一律当成「未命中」，绝不让异常冒到 respondWith。
    let hit = null;
    try {
      hit = await caches.match(req);
    } catch { hit = null; }
    if (hit) {
      // 命中：立即返回缓存。v3.4.33：这里刻意不再挂后台刷新请求——
      // 页面刷新取消 in-flight 请求是 Firefox 报 unexpected error 的触发条件。
      return hit;
    }
    // 2) 未命中：走网络，成功后写缓存（写失败同样不影响响应）
    try {
      const res = await fetch(req);
      // 运行时只缓存核心静态白名单，避免任意同源 GET 无限增长缓存
      const CORE_RUNTIME = /^\/(js|css|fonts|icons)\//;
      if (res && res.ok && CORE_RUNTIME.test(url.pathname)) {
        try {
          const cache = await caches.open(store);
          const put = cache.put(req, res.clone());
          if (put && typeof put.catch === "function") put.catch(() => {});
        } catch { /* 写缓存失败不影响响应 */ }
      }
      // v3.4.93：404/410/5xx 先回退同路径缓存。典型场景是发版瞬间
      // 「新 HTML 的 ?v= 已到，旧 SW 还没来得及换仓」，此时不能把 404 直接交给页面。
      if (res && (res.status === 404 || res.status === 410 || res.status >= 500)) {
        const fallback = await cachedByPath(url);
        if (fallback) return fallback;
      }
      return res;
    } catch {
      // 网络失败也按路径找一次：离线时动态 import 的 URL 可能带与缓存不同的查询串。
      return (await cachedByPath(url)) || offlineResponse();
    }
  };

  event.respondWith(
    respond().catch(() => offlineResponse())   // 最后一道闸：永远 resolve 出 Response
  );
});
