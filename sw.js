/* 樱时信笺 · Service Worker（v3.4.93）
   —— 预缓存全部静态资源：离线可玩 / 添加到主屏幕。
   缓存版本由 tools/bump_version.py 随版本号自动同步（SW_CACHE_VERSION）；
   应用代码（js/、css/）条目必须带与 index.html 相同的 `?v=<VERSION>-<内容指纹>`，
   否则 SW 安装会按裸路径再抓一遍，首访把同批 JS/CSS 下载两次。
   指纹由 tools/asset_fingerprint.py 计算（v3.4.83 起）。 */
const CACHE_VERSION = "sakura-v3.5.123";   // 核心层缓存（bump 工具自动同步）
const MEDIA_CACHE = "sakura-media";        // 媒体层缓存：跨版本沿用，不随发版清空
// 免费 InstaBox 盒 max-run 冷却时返回 409；这是独立于主站的纯静态兜底页。
// 只在 SW 已接管后生效；首访没有 SW 时仍会看到平台自己的 409 响应。
const COOLDOWN_PAGE = "https://pixian5.github.io/gayme/fallback/";
// 首装只预缓存启动必需的 HTML/CSS/JS；字体与图标体积大且不阻塞离线启动，
// 放到 activate 之后后台预热，避免首访 SW 接管被 700KB+ 资源拖慢。
const DEFERRED_PRECACHE = [
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-192.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon-180.png",
  "fonts/NotoSerifSC-Regular.woff2?v=3.4.95",
];

const PRECACHE = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "favicon.svg",
  "css/style.min.css?v=3.5.123-14f2a2ad",
  "css/fonts-core.css?v=3.5.123",
  "css/games.css?v=3.5.123-14f2a2ad",
  "css/fonts-extra.css?v=3.5.123",
  "js/main.bundle.js?v=3.5.123-14f2a2ad",
  "js/post.bundle.js?v=3.5.123-14f2a2ad",
  "js/title.bundle.js?v=3.5.123-14f2a2ad",
  "js/fflate.bundle.js?v=3.5.123-14f2a2ad",
  "js/engine.bundle.js?v=3.5.123-14f2a2ad",
  "js/story.bundle.js?v=3.5.123-14f2a2ad",
  "js/ui/about-route.js?v=3.5.123-14f2a2ad",
  "js/games/afterword.js?v=3.5.123-14f2a2ad",
  "js/games/senses.js?v=3.5.123-14f2a2ad",
  "js/games/craft.js?v=3.5.123-14f2a2ad",
  "js/games/nature.js?v=3.5.123-14f2a2ad",
  "js/games/perception.js?v=3.5.123-14f2a2ad",
  "js/games/mechanism.js?v=3.5.123-14f2a2ad",
  "js/games/imagery.js?v=3.5.123-14f2a2ad",
  "js/games/direct.js?v=3.5.123-14f2a2ad",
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

// v3.5.55：把免费盒的 409 machine_cooldown 变成用户能读懂的一页，
// 不再把平台错误页原样交给玩家；同时带上独立静态兜底页入口。
function cooldownUntil(res) {
  const raw = res.headers.get("retry-after");
  if (!raw) return "";
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds > 0) {
    return new Date(Date.now() + seconds * 1000).toISOString();
  }
  const timestamp = Date.parse(raw);
  return Number.isNaN(timestamp) ? "" : new Date(timestamp).toISOString();
}

function cooldownDocument(res) {
  const until = cooldownUntil(res);
  const fallbackUrl = COOLDOWN_PAGE + (until ? "?until=" + encodeURIComponent(until) : "");
  let untilText = "预计恢复：稍后（最多几小时）";
  if (until) {
    try {
      const date = new Date(until);
      const pad = (n) => String(n).padStart(2, "0");
      untilText = "预计恢复：" + (date.getMonth() + 1) + "月" + date.getDate() + "日 " +
        pad(date.getHours()) + ":" + pad(date.getMinutes());
    } catch {
      untilText = "预计恢复：" + until.slice(0, 16).replace("T", " ") + " UTC";
    }
  }
  const retryAfter = until ? Math.max(60, Math.ceil((Date.parse(until) - Date.now()) / 1000)) : 7200;
  return new Response(
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="theme-color" content="#171221"><title>樱时信笺 · 稍后再会</title>' +
    '<style>:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;min-height:100svh;display:grid;place-items:center;padding:24px;background:radial-gradient(circle at 18% 12%,rgba(243,168,189,.16),transparent 32rem),linear-gradient(145deg,#120f1b,#1d1528 52%,#171221);color:#fff7f2;font-family:"Songti SC","Noto Serif SC",serif}main{width:min(38rem,100%);padding:clamp(28px,7vw,56px);border:1px solid rgba(255,232,239,.18);border-radius:28px;background:rgba(32,24,44,.82);box-shadow:0 30px 90px rgba(0,0,0,.42);text-align:center}.seal{display:inline-grid;place-items:center;width:52px;height:52px;margin-bottom:22px;border:1px solid rgba(243,168,189,.45);border-radius:50%;color:#f3a8bd;font-size:20px}.eyebrow{margin:0 0 12px;color:#f6d39a;font:600 11px/1.4 system-ui,sans-serif;letter-spacing:.24em;text-transform:uppercase}h1{margin:0;font-size:clamp(2rem,8vw,3.25rem);font-weight:600;line-height:1.28}.lead{max-width:26rem;margin:18px auto 0;color:#cbbfd4;font-size:clamp(15px,2.4vw,17px);line-height:1.9}.until{margin:22px 0 0;color:#f6d39a;font:13px/1.6 system-ui,sans-serif}.actions{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-top:28px}.actions a{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 24px;border:1px solid rgba(255,218,228,.55);border-radius:999px;background:linear-gradient(135deg,#f4b0c4,#efc6a0);color:#2a1620;font:600 15px/1 system-ui,sans-serif;text-decoration:none}.actions a.secondary{border-color:rgba(255,232,239,.22);background:transparent;color:#fff7f2;font-weight:400}.note{margin:24px 0 0;color:#9e91a8;font:12px/1.7 system-ui,sans-serif}@media(max-width:480px){body{padding:16px}main{border-radius:22px}.actions{flex-direction:column}.actions a{width:100%}}</style>' +
    '<main aria-labelledby="title"><div class="seal" aria-hidden="true">樱</div><p class="eyebrow">Sakura Letters</p><h1 id="title">信笺暂时合上了</h1><p class="lead">服务暂时休息，最多几小时回来。<br>你的本地存档不会丢失，稍后再来就好。</p><p class="until">' + untilText + '</p><div class="actions"><a href="' + self.registration.scope + '">重新打开</a><a class="secondary" href="' + fallbackUrl + '">打开备用页</a></div><p class="note">如果仍然打不开，说明还在短暂冷却，请过一会儿再试。</p></main></html>',
    {
      status: 503,
      statusText: "Service Cooldown",
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "retry-after": String(retryAfter),
      },
    }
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

// v3.5.38：主站硬断时改为 302 跳到独立兜底页，不再内联兜底页 HTML。
// 完整游戏 HTML 含相对 js/css/assets；以主站 origin 返回会白屏，302 后由兜底页 origin 解析。
// 先 HEAD 探活：兜底页可用才 302；整机离线/兜底页不可用时返回 null，调用方回退 cachedIndex()。
async function fallbackDocument() {
  try {
    const probe = await fetch(COOLDOWN_PAGE, { method: "HEAD", cache: "no-store" });
    if (!probe || !probe.ok) return null;
    return Response.redirect(COOLDOWN_PAGE, 302);
  } catch {
    return null;
  }
}

const COOLDOWN_PAGE_URL = new URL(COOLDOWN_PAGE);

// v3.5.38：防环。COOLDOWN_PAGE 自身（含查询串/尾部无斜杠变体）必须直通网络；
// 否则若它落回本 SW 的 scope，会被导航分支再次 302，形成重定向循环。
function isCooldownPage(url) {
  const path = COOLDOWN_PAGE_URL.pathname;
  return url.origin === COOLDOWN_PAGE_URL.origin
    && (url.pathname === path || url.pathname === path.replace(/\/$/, ""));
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
  // v3.5.38：COOLDOWN_PAGE 自身必须直通，避免重定向到它以后又被本 SW 拦成 302。
  if (isCooldownPage(url)) return;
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
          // v3.5.55：免费盒 max-run 冷却统一返回人话兜底页，不让玩家看到平台 409。
          // v3.5.40：409 优先尝试 302 跳独立兜底页；HEAD 探活失败（整机离线/
          // Pages 不可达）才回退 503 冷却页，保留“重新打开/打开备用页”。
          if (res && res.status === 409) {
            const fallback = await fallbackDocument();
            return fallback || cooldownDocument(res);
          }
          // v3.4.93：服务端 5xx 时若本地有旧 index，先让用户回到可用的离线页。
          if (res && res.status >= 500) {
            const cached = await cachedIndex();
            if (cached) return cached;
          }
          return res;
        } catch {
          // v3.5.36：主站硬断时优先把独立兜底页当导航响应，避免用户看到缓存的标题页；
          // 兜底页也取不到（例如整机离线）才回退缓存 index，保留离线可玩。
          const fallback = await fallbackDocument();
          if (fallback) return fallback;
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
