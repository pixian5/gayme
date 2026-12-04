/* ========================================
   樱时信笺 · 首屏引导（v3.5.13）
   只做三件事：绑定标题按钮、给出 window.Engine 占位、把 title.bundle
   推到首帧之后加载。标题页的完整逻辑（设置/存档入口/按钮动作）在
   title.bundle 里，避免首屏主包解析标题壳与游戏态代码。
   ======================================== */
(function () {
  "use strict";

  var VERSION = (document.querySelector('meta[name="gayme-version"]') || {}).content || "3.5.13";
  // 构建指纹只在入口脚本的 ?v= 上；用它拉 title.bundle，才能命中 SW 预缓存。
  var BUILD_VERSION = VERSION;
  try {
    var selfScript = document.currentScript;
    var selfUrl = selfScript && selfScript.src ? new URL(selfScript.src, location.href) : null;
    BUILD_VERSION = (selfUrl && selfUrl.searchParams.get("v")) || VERSION;
    window.__SAKURA_BUILD_VERSION = BUILD_VERSION;
  } catch (e) { /* 忽略 URL 解析失败，退回版本号 */ }
  var titlePromise = null;
  var pendingAction = null;

  function flash(text) {
    var hint = document.getElementById("flash-hint");
    if (!hint) {
      hint = document.createElement("div");
      hint.id = "flash-hint";
      hint.setAttribute("role", "status");
      hint.setAttribute("aria-live", "polite");
      document.body.appendChild(hint);
    }
    hint.textContent = text;
    hint.style.opacity = "1";
  }

  function ensureTitle() {
    if (titlePromise) return titlePromise;
    titlePromise = new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = (window.__SAKURA_ASSET_BASE || "") + "js/title.bundle.js?v=" + BUILD_VERSION;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.dataset.sakuraTitle = "1";
      script.onload = function () {
        if (!window.Engine || !window.Engine._titleReady) {
          reject(new Error("title.bundle 未注册 window.Engine"));
          return;
        }
        resolve(window.Engine);
      };
      script.onerror = function () {
        titlePromise = null;
        script.remove();
        reject(new Error("title.bundle 加载失败"));
      };
      document.head.appendChild(script);
    }).catch(function (err) {
      console.error("[boot] 标题模块加载失败", err);
      // 标题模块失败时至少让静态标题页露出来，避免 boot 屏永久遮挡。
      document.body.classList.remove("booting");
      flash("标题模块加载失败，请刷新后重试");
      throw err;
    });
    return titlePromise;
  }

  function bindTitleButtons() {
    var title = document.getElementById("title-screen");
    if (!title) return;
    title.querySelectorAll("button[data-action]").forEach(function (btn) {
      btn.onclick = function () {
        var action = btn.dataset.action;
        if (window.Engine && window.Engine._titleReady) {
          window.Engine.handleTitleAction(action);
          return;
        }
        pendingAction = action;
        window.__gaymePendingTitleAction = action;
        flash("正在展开信笺…");
        ensureTitle().catch(function () {});
      };
    });
    // 指针按下就预取标题模块，点击时通常已经就绪。
    title.addEventListener("pointerdown", function () {
      ensureTitle().catch(function () {});
    }, { once: true, passive: true });
  }

  function markInteractive() {
    requestAnimationFrame(function () {
      var title = document.getElementById("title-screen");
      var start = document.querySelector('[data-action="new"]');
      if (title && getComputedStyle(title).display !== "none" && start && start.getBoundingClientRect().width > 0) {
        window.__gaymeMark?.("interactive");
      }
      window.__gaymeMark?.("first-screen-js");
      // 标题模块也放到首屏窗口之后；首屏只保留按钮绑定与占位门面，
      // 避免 title.bundle 的解析/初始化与 run1 的首次布局争 CPU。
      var warm = function () { setTimeout(function () { ensureTitle().catch(function () {}); }, 900); };
      if (document.readyState === "complete") warm();
      else window.addEventListener("load", warm, { once: true });
    });
  }

  window.Engine = {
    version: VERSION,
    ready: false,
    _titleReady: false,
    ensureLoaded: ensureTitle,
    handleTitleAction: function (action) {
      pendingAction = action;
      window.__gaymePendingTitleAction = action;
      ensureTitle().catch(function () {});
    },
  };

  bindTitleButtons();
  markInteractive();
})();
