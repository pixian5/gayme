/* ========================================
   樱时信笺 · 页面侧媒体缓存 (media-cache.js) v3.5.66
   —— 在 Service Worker 之外实现 BGM / CG / 位图立绘的离线可用。

   背景（为什么不用 SW 缓存媒体）：v3.4.33 四组对照实验证明 SW 拦截媒体请求会
   触发 Firefox 的 "ServiceWorker encountered an unexpected error"（媒体层 0/6 通过），
   因此 sw.js 对 /audio/ /assets/cg/ /assets/portraits/ 一律放行不拦截——代价是
   离线时 BGM 沉默、CG 空白、立绘回退 SVG。

   方案：用页面上下文即可用的 Cache API（window.caches）另开一个缓存仓，
   在线时后台预热；任何媒体加载失败（典型场景：离线）时先把 src 换成缓存里的
   blob URL 重试，缓存也没有才走原有兜底（程序化配乐 / SVG 立绘）。
   全程不经过 SW 拦截，Firefox 稳定性不受影响。

   仓名 "sakura-media-page-v2"：与 SW 的 sakura-v* / sakura-media 错开，
   且 activate 只清 sakura-v 前缀 → 本仓跨版本沿用；媒体文件本身换代时升下一个版本号。
   ======================================== */
(function () {
  "use strict";

  const CACHE_NAME = "sakura-media-page-v2";
  // Cache API 需安全上下文（https / localhost）；file:// 打开时静默降级为直连
  const SUPPORTED = typeof caches !== "undefined" && window.isSecureContext && typeof fetch === "function";

  /* ---------- 缓存键 ----------
     普通媒体去掉 ?v= 查询，兼容 v3.4.73 给 CG/立绘加的版本串；
     BGM 例外：v3.5.66 起 BGM 用 ?v=<版本> 做发布级失效，必须保留查询串，
     否则会命中升级前的旧音轨，压缩后的文件永远进不了离线缓存。 */
  function cacheKey(path) {
    const raw = String(path).split("#")[0];
    if (/(?:^|\/)audio\/bgm\//.test(raw)) return raw;
    return raw.split("?")[0];
  }

  /* ---------- BGM 旧音轨清理 ----------
     从预热列表里取当前版本；媒体仓跨版本沿用，旧的无版本/旧版本 BGM 条目
     要主动删掉，否则一次升级会同时占着新旧两份音频。 */
  function bgmVersion(paths) {
    for (const path of paths) {
      try {
        const url = new URL(path, location.href);
        const version = url.searchParams.get("v");
        if (/\/audio\/bgm\//.test(url.pathname) && version) return version;
      } catch (_) { /* 非法 URL 忽略 */ }
    }
    return "";
  }

  async function pruneBgm(cache, version) {
    if (!version) return;
    try {
      const keys = await cache.keys();
      await Promise.all(keys.map(async (req) => {
        const url = new URL(req.url);
        if (!/\/audio\/bgm\//.test(url.pathname)) return;
        if (url.searchParams.get("v") !== version) await cache.delete(req);
      }));
    } catch (_) { /* 清理失败不影响本轮预热 */ }
  }

  /* ---------- 读：命中返回 blob URL，未命中返回 null ---------- */
  async function cachedUrl(path) {
    if (!SUPPORTED) return null;
    try {
      const cache = await caches.open(CACHE_NAME);
      const res = await cache.match(cacheKey(path));
      if (!res || !res.ok) return null;
      const blob = await res.blob();
      if (!blob || !blob.size) return null;
      return URL.createObjectURL(blob);
    } catch (e) {
      return null;
    }
  }

  /* ---------- 写：拉取并入仓（已有则跳过）。返回是否可用 ---------- */
  async function put(path) {
    if (!SUPPORTED) return false;
    try {
      const cache = await caches.open(CACHE_NAME);
      if (await cache.match(cacheKey(path))) return true;
      const res = await fetch(path);
      if (!res || !res.ok) return false;
      await cache.put(cacheKey(path), res);
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---------- 预热：顺序拉一批（并发 2，避免挤占首屏带宽） ----------
     返回 Promise<{ok,n,total}>；重复调用共享同一轮任务。 */
  let warming = null;
  function warm(list) {
    if (!SUPPORTED || warming) return warming || Promise.resolve({ ok: 0, n: 0, total: 0 });
    const paths = [...new Set(list)].filter(Boolean);
    const version = bgmVersion(paths);
    warming = (async () => {
      let ok = 0, n = 0;
      if (version) {
        const cache = await caches.open(CACHE_NAME);
        await pruneBgm(cache, version);
      }
      const queue = paths.slice();
      const worker = async () => {
        while (queue.length) {
          const p = queue.shift();
          if (await put(p)) ok++;
          n++;
        }
      };
      await Promise.all([worker(), worker()]);
      warming = null;   // 本轮结束，允许之后再次触发（如 online 事件补热）
      return { ok, n, total: paths.length };
    })();
    return warming;
  }

  /* ---------- 统计：已缓存条目数（测试与诊断用） ---------- */
  async function size() {
    if (!SUPPORTED) return 0;
    try {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.keys()).length;
    } catch (e) {
      return 0;
    }
  }

  /* ---------- 统一的 <img> 失败兜底 ----------
     约定：带 data-mc="<原始路径>" 的图片加载失败时，自动换缓存 blob 重试一次。
     用 document 捕获阶段的 error 委托（img 的 error 不冒泡），一处监听覆盖
     CG 查看器 / 图鉴缩略图等所有 cgArt 输出，业务代码零改动。 */
  if (SUPPORTED) {
    document.addEventListener("error", (e) => {
      const t = e.target;
      if (!t || t.tagName !== "IMG") return;
      const path = t.getAttribute("data-mc");
      if (!path || t.dataset.mcTried) return;   // 只重试一次，防死循环
      t.dataset.mcTried = "1";
      // v3.4.96：响应式 <picture> 失败时先移除 source，防止浏览器继续选中
      // 未缓存的 AVIF/WebP 变体，再回退到 MediaCache 里的原图 blob。
      if (t.parentElement && t.parentElement.tagName === "PICTURE") {
        t.parentElement.querySelectorAll("source").forEach((s) => s.remove());
      }
      cachedUrl(path).then((url) => {
        if (url && t.isConnected) t.src = url;
      });
    }, true);
  }

  window.MediaCache = { SUPPORTED, cachedUrl, put, warm, size, CACHE_NAME };
})();
