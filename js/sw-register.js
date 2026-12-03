/* ========================================
   樱时信笺 · Service Worker 注册（sw-register.js）
   —— v3.4.48 从 index.html 末尾的 inline <script> 外置而来：
   为启用 CSP script-src 'self'（禁止一切内联脚本）铺路，逻辑与原 inline 版一字未改。
   —— v3.4.80：更新提示改成可点击的常驻条，不再只闪 1.2 秒。
   —— v3.4.81：提示条显示目标版本号，并加「稍后」；稍后只隐藏当前提示，
      更新仍保留在 reg.waiting，下次刷新/重开页面会再次提示。
   —— v3.4.93：新 SW 不再自动 skipWaiting；提示条出现前只等待。
      点「刷新」后先向 waiting worker 发 SKIP_WAITING，收到 controllerchange 再刷新，
      避免“旧页面被新控制器接管”的中间态。
   ======================================== */
(function () {
  "use strict";

  // v3.4.88：首屏分段计时（只写入 performance timeline，不发第三方请求）。
  // 放在 SW 注册之前，确保即使不注册 SW（http 非 localhost）也能采集。
  const __marks = new Set();
  window.__gaymeMark = (name) => {
    if (!name || __marks.has(name)) return;
    __marks.add(name);
    try { performance.mark("gayme:" + name); } catch (e) { /* 忽略性能 API 限制 */ }
  };
  window.__gaymePerfMarks = () => {
    const out = {};
    for (const name of ["main-start", "boot", "dcl", "first-screen-js", "first-image", "interactive", "story-start", "story-first-image"]) {
      const entry = performance.getEntriesByName("gayme:" + name)[0];
      out[name] = entry ? Math.round(entry.startTime * 10) / 10 : null;
    }
    return out;
  };
  // v3.4.96：核心字体与正文分片都不进首屏；首次交互或 8 秒 idle 后再插入。
  // 这样首屏只有 HTML + main bundle + 异步 style.css 三个请求；标题页先用系统宋体。
  let __fontCoreLoading = false;
  function loadCoreFont() {
    if (__fontCoreLoading) return;
    __fontCoreLoading = true;
    const version = document.querySelector('meta[name="gayme-version"]')?.content || "";
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.id = "font-core-css";
    link.href = "css/fonts-core.css" + (version ? `?v=${version}` : "");
    document.head.appendChild(link);
  }
  let __fontSlicesLoading = false;
  function loadFontSlices() {
    if (__fontSlicesLoading) return;
    __fontSlicesLoading = true;
    loadCoreFont();
    const version = document.querySelector('meta[name="gayme-version"]')?.content || "";
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.id = "font-slices-css";
    link.href = "css/fonts-extra.css" + (version ? `?v=${version}` : "");
    document.head.appendChild(link);
  }
  window.__gaymeLoadCoreFont = loadCoreFont;
  window.__gaymeLoadFontSlices = loadFontSlices;
  document.addEventListener("pointerdown", loadFontSlices, { once: true, passive: true });
  document.addEventListener("keydown", loadFontSlices, { once: true });
  // 不交互的读者：8 秒后再补核心字体，保证不会永远停在系统宋体；正文分片仍等交互。
  setTimeout(loadCoreFont, 8000);

  // v3.4.96：完整 style.css 以 media="print" 非阻塞加载；defer 脚本执行时切回 all。
  // 不用 onload= 内联事件，避免触发 CSP script-src。critical CSS 已在 HTML 内联。
  function activateAppCss() {
    const link = document.querySelector('link[data-async-css]');
    if (link && link.media !== "all") link.media = "all";
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", activateAppCss, { once: true });
  } else {
    activateAppCss();
  }
  window.__gaymeMark("boot");
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => window.__gaymeMark("dcl"), { once: true });
  } else {
    window.__gaymeMark("dcl");
  }
  // 首图：标题页当前无 <img>，没有首图时 mark 保持 null，不用假图凑数。
  // v3.4.89：进入剧情后的立绘只记 story-first-image，绝不回填标题页的 first-image。
  document.addEventListener("load", (event) => {
    if (event.target && event.target.tagName === "IMG") {
      if (window.__gaymeStoryStarted) {
        if (event.target.closest && event.target.closest("#char-layer")) {
          window.__gaymeMark("story-first-image");
        }
        return;
      }
      window.__gaymeMark("first-image");
    }
  }, true);
  // PWA：注册 Service Worker（仅安全上下文：https 或 localhost）
  // v3.3.6：补 localhost / 127.0.0.1 / ::1——此前只判 https，导致 e2e（http://localhost）
  // 从未覆盖 SW，注释与实际也不一致
  const __swSecure = location.protocol === "https:"
    || ["localhost", "127.0.0.1", "[::1]", "::1"].includes(location.hostname);
  if (!("serviceWorker" in navigator) || !__swSecure) return;

  // 首次安装也会触发 controllerchange；用初始是否有 controller 区分「首次接管」和「真更新」，
  // 避免第一次访问就误报“有新版本”。
  let hadController = !!navigator.serviceWorker.controller;
  let hinted = false;
  let waitingWorker = null;
  let reloadRequested = false;

  // v3.4.81：提示条要显示“新到哪个版本”。SW 脚本地址不带版本号，
  // 所以从同源 /VERSION 取；禁用缓存并加时间戳，避免读到旧值。
  async function readLatestVersion() {
    try {
      const res = await fetch("VERSION?ts=" + Date.now(), { cache: "no-store" });
      if (!res.ok) return "";
      const version = (await res.text()).trim();
      return /^\d+\.\d+\.\d+$/.test(version) ? version : "";
    } catch (e) {
      return "";
    }
  }

  function showUpdateBanner(version) {
    let bar = document.getElementById("sw-update-banner");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "sw-update-banner";
      bar.setAttribute("role", "status");
      bar.setAttribute("aria-live", "polite");
      bar.style.cssText = [
        "position:fixed",
        "left:50%",
        "bottom:calc(18px + env(safe-area-inset-bottom, 0px))",
        "transform:translateX(-50%)",
        "display:flex",
        "flex-wrap:wrap",
        "align-items:center",
        "justify-content:center",
        "gap:10px 14px",
        "max-width:min(560px, calc(100vw - 32px))",
        "padding:12px 16px",
        "background:rgba(20,18,32,0.96)",
        "border:1px solid rgba(255,200,220,0.5)",
        "border-radius:12px",
        "box-shadow:0 8px 28px rgba(0,0,0,0.45)",
        "color:#ffd8e4",
        "font-size:14px",
        "line-height:1.5",
        "letter-spacing:1px",
        "z-index:10000",
      ].join(";");

      const text = document.createElement("span");
      text.className = "sw-update-text";

      const later = document.createElement("button");
      later.type = "button";
      later.dataset.action = "later";
      later.textContent = "稍后";
      later.setAttribute("aria-label", "稍后处理更新");
      later.style.cssText = [
        "flex:0 0 auto",
        "padding:8px 12px",
        "border:1px solid rgba(255,255,255,0.28)",
        "border-radius:8px",
        "background:transparent",
        "color:#e8dce6",
        "font:inherit",
        "cursor:pointer",
      ].join(";");
      // 只隐藏当前提示，不清缓存、不取消等待中的 SW；下次刷新/重开仍会提示。
      later.addEventListener("click", () => { bar.hidden = true; bar.style.display = "none"; });

      const button = document.createElement("button");
      button.type = "button";
      button.dataset.action = "refresh";
      button.textContent = "刷新";
      button.style.cssText = [
        "flex:0 0 auto",
        "padding:8px 14px",
        "border:1px solid rgba(255,216,138,0.75)",
        "border-radius:8px",
        "background:rgba(255,216,138,0.12)",
        "color:#ffd88a",
        "font:inherit",
        "cursor:pointer",
      ].join(";");
      button.addEventListener("click", () => applyUpdate());
      bar.append(text, later, button);
      document.body.appendChild(bar);
    }
    const text = bar.querySelector(".sw-update-text");
    if (text) {
      text.textContent = version
        ? `有新版本 v${version}，点击刷新完成更新`
        : "有新版本，点击刷新完成更新";
    }
    const refresh = bar.querySelector('button[data-action="refresh"]');
    if (refresh) {
      refresh.disabled = false;
      refresh.textContent = "刷新";
    }
    bar.hidden = false;
    bar.style.display = "flex";
  }

  // v3.4.93：显式更新握手。
  // 1) 先把 reloadRequested 置位，避免 controllerchange 在消息发出后抢先触发时漏掉刷新；
  // 2) 只向 waiting worker 发 SKIP_WAITING，不直接 reload；
  // 3) controllerchange 到达后刷新；若浏览器没有派发（极少数策略），5 秒兜底。
  async function applyUpdate() {
    if (reloadRequested) return;
    const button = document.querySelector('#sw-update-banner button[data-action="refresh"]');
    let worker = waitingWorker;
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      worker = (reg && reg.waiting) || worker;
    } catch (e) { /* 取不到 registration 时仍尝试已有 waitingWorker */ }
    if (!worker) {
      // 没有等待中的 worker：可能已经被其它标签页激活，直接刷新即可。
      location.reload();
      return;
    }
    reloadRequested = true;
    if (button) {
      button.disabled = true;
      button.textContent = "更新中…";
    }
    try {
      worker.postMessage({ type: "SKIP_WAITING" });
    } catch (e) {
      // waiting worker 可能在点击前已被浏览器终止/被其它标签页接管；
      // 这时不能把用户卡在“更新中”，直接刷新到当前控制器（通常是新版本）。
      reloadRequested = false;
      location.reload();
      return;
    }
    // 兜底：controllerchange 通常几十毫秒内到达；5 秒仍未到就主动刷新一次。
    setTimeout(() => {
      if (reloadRequested) {
        reloadRequested = false;
        location.reload();
      }
    }, 5000);
  }

  async function notifyUpdate() {
    if (hinted) return;
    hinted = true;
    const version = await readLatestVersion();
    showUpdateBanner(version);
  }

  // v3.4.83：注册动作只在 load 之后、浏览器空闲时执行。
  // 脚本标签仍在 engine.js 之前（保持 engine 最后加载的既有契约），但 register 不再抢首屏连接，
  // SW 的 fetch/install 也不会和关键 JS/CSS 竞争，不影响 PWA 离线接管。
  async function startServiceWorker() {
    try {
      const reg = await navigator.serviceWorker.register("sw.js");
      // v3.4.10：每 5 分钟探新版本；有更新时提示玩家刷新（PWA 获取更新的唯一通道）
      // v3.4.24：register 在某些浏览器/策略下可能返回 undefined，
      // 此前直接 reg.update() 会抛 TypeError，连带跳过下方 controllerchange 监听注册
      if (reg && typeof reg.update === "function") {
        setInterval(() => reg.update().catch(() => {}), 5 * 60 * 1000);
      }
      // 从后台回到前台也探一次，避免页面挂了一整天永远停在旧缓存。
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && reg && typeof reg.update === "function") reg.update().catch(() => {});
      });
      // 已有一个等待中的版本（上次没刷新）时，直接给提示。
      if (hadController && reg && reg.waiting) {
        waitingWorker = reg.waiting;
        notifyUpdate();
      }

      // 新版本安装完成即停在 waiting；此时才提示，不自动接管。
      reg.addEventListener("updatefound", () => {
        const worker = reg.installing;
        if (!worker) return;
        worker.addEventListener("statechange", () => {
          if (worker.state === "installed") {
            waitingWorker = worker;
            if (hadController) notifyUpdate();
          }
        });
      });

      navigator.serviceWorker.addEventListener("controllerchange", () => {
        // 首次安装接管不算“新版本”；接管完成后后续更新才需要提示。
        if (!hadController) { hadController = true; return; }
        // 本页点过「刷新」：新 SW 已接管，立刻刷新到新缓存。
        if (reloadRequested) {
          reloadRequested = false;
          location.reload();
          return;
        }
        // 其它标签页触发更新时，本页只提示，不擅自刷新。
        notifyUpdate();
      });
    } catch (e) {}
  }

  // 页面 load 后再排一次 idle 回调；没有 requestIdleCallback 的浏览器退回 setTimeout。
  function scheduleServiceWorker() {
    const run = () => { startServiceWorker(); };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(run, { timeout: 2000 });
    } else {
      window.setTimeout(run, 0);
    }
  }

  // v3.4.97：路由模块按需加载（关于页等）。标题页 load 后空闲预取，不占首屏请求。
  const ROUTE_FILES = { about: "js/ui/about-route.js" };
  const routePromises = Object.create(null);
  function routeUrl(name) {
    const file = ROUTE_FILES[name];
    if (!file) return "";
    const base = window.__SAKURA_ASSET_BASE || "";
    const version = document.querySelector('meta[name="gayme-version"]')?.content || "";
    return `${base}${file}${version ? `?v=${version}` : ""}`;
  }
  window.__loadRoute = function (name) {
    if (window.SakuraAbout && name === "about") return Promise.resolve();
    if (routePromises[name]) return routePromises[name];
    const src = routeUrl(name);
    if (!src) return Promise.reject(new Error(`未知路由：${name}`));
    routePromises[name] = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.dataset.sakuraRoute = name;
      script.onload = () => resolve();
      script.onerror = () => {
        routePromises[name] = null;
        script.remove();
        reject(new Error(`路由模块加载失败：${name}`));
      };
      document.head.appendChild(script);
    });
    return routePromises[name];
  };
  // v3.4.98：账号模块从 main 移出，只在打开设置页时按需加载（39KB）。
  // 账号是可选增强；不打开设置就不下载，首屏只保留标题/图鉴所需代码。
  let accountPromise = null;
  function loadAccount() {
    if (window.AccountUI) return Promise.resolve(window.AccountUI);
    if (accountPromise) return accountPromise;
    accountPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const base = window.__SAKURA_ASSET_BASE || "";
      const version = document.querySelector('meta[name="gayme-version"]')?.content || "";
      script.src = `${base}js/account.js${version ? `?v=${version}` : ""}`;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.dataset.accountUi = "1";
      script.onload = () => {
        if (window.AccountUI) resolve(window.AccountUI);
        else reject(new Error("AccountUI 未挂载"));
      };
      script.onerror = () => {
        accountPromise = null;
        script.remove();
        reject(new Error("账号模块加载失败"));
      };
      document.head.appendChild(script);
    });
    return accountPromise;
  }
  window.__loadAccount = loadAccount;

  function prefetchAboutRoute() {
    if (navigator.connection && navigator.connection.saveData) return;
    // v3.4.98：load 后立即预取，不再等 idle。关于页模块只有约 5KB，
    // 但 requestIdleCallback 在 4× CPU 下可能延迟到用户点击之后，
    // 模块解析/执行就会落进首次点击的 INP 窗口。
    window.__loadRoute("about").catch(() => {});
  }
  if (document.readyState === "complete") window.setTimeout(prefetchAboutRoute, 0);
  else addEventListener("load", () => window.setTimeout(prefetchAboutRoute, 0), { once: true });

  // 测试/诊断入口：不改变正常路径，只读状态并复用同一个 applyUpdate。
  window.__GAME_SW__ = {
    applyUpdate,
    get waiting() { return waitingWorker; },
    get reloadRequested() { return reloadRequested; },
    get hinted() { return hinted; },
  };

  if (document.readyState === "complete") scheduleServiceWorker();
  else addEventListener("load", scheduleServiceWorker, { once: true });
})();
