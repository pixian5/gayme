/* ========================================
   樱时信笺 · Service Worker 注册（sw-register.js）
   —— v3.4.48 从 index.html 末尾的 inline <script> 外置而来：
   为启用 CSP script-src 'self'（禁止一切内联脚本）铺路，逻辑与原 inline 版一字未改。
   —— v3.4.80：更新提示改成可点击的常驻条，不再只闪 1.2 秒。
   ======================================== */
(function () {
  "use strict";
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

  function showUpdateBanner() {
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
        "align-items:center",
        "gap:14px",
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
      text.textContent = "有新版本，刷新后生效";
      const button = document.createElement("button");
      button.type = "button";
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
      button.addEventListener("click", () => location.reload());
      bar.append(text, button);
      document.body.appendChild(bar);
    }
    bar.hidden = false;
  }

  function notifyUpdate() {
    if (hinted) return;
    hinted = true;
    showUpdateBanner();
  }

  addEventListener("load", async () => {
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
      if (hadController && reg && reg.waiting) notifyUpdate();

      // 新版本安装完成即可提示；skipWaiting 下 controllerchange 也会到，
      // notifyUpdate 的 hinted 保证只弹一次。
      reg.addEventListener("updatefound", () => {
        const worker = reg.installing;
        if (!worker) return;
        worker.addEventListener("statechange", () => {
          if (worker.state === "installed" && hadController) notifyUpdate();
        });
      });

      navigator.serviceWorker.addEventListener("controllerchange", () => {
        // 首次安装接管不算“新版本”；接管完成后后续更新才需要提示。
        if (!hadController) { hadController = true; return; }
        notifyUpdate();
      });
    } catch (e) {}
  });
})();
