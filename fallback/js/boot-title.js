/* ========================================
   樱时信笺 · 首屏引导（v3.5.14）
   只做四件事：绑定标题按钮、给出 window.Engine 占位、DOM 就绪立即
   显示静态标题页、用 requestIdleCallback 预热 title.bundle。标题页的
   完整逻辑（设置/存档入口/按钮动作）在 title.bundle 里，避免首屏主包
   解析标题壳与游戏态代码。
   ======================================== */
(function () {
  "use strict";

  var VERSION = (document.querySelector('meta[name="gayme-version"]') || {}).content || "3.5.14";
  // 构建指纹只在入口脚本的 ?v= 上；用它拉 title.bundle，才能命中 SW 预缓存。
  var BUILD_VERSION = VERSION;
  try {
    var selfScript = document.currentScript;
    var selfUrl = selfScript && selfScript.src ? new URL(selfScript.src, location.href) : null;
    BUILD_VERSION = (selfUrl && selfUrl.searchParams.get("v")) || VERSION;
    window.__SAKURA_BUILD_VERSION = BUILD_VERSION;
  } catch (e) { /* 忽略 URL 解析失败，退回版本号 */ }
  var titlePromise = null;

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

  function revealTitle() {
    // v3.5.14：DOM/主包一执行就显示静态标题页，不再等 load+900ms。
    // boot 屏只负责最初的空白遮挡，标题页在它淡出前已经可点。
    document.body.classList.remove("booting");
    var boot = document.getElementById("boot-screen");
    if (boot) {
      boot.classList.add("is-done");
      setTimeout(function () { boot.remove(); }, 260);
    }
  }

  function warmTitle() {
    var run = function () { ensureTitle().catch(function () {}); };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(run, { timeout: 1500 });
    } else {
      setTimeout(run, 200);
    }
  }

  function markInteractive() {
    requestAnimationFrame(function () {
      revealTitle();
      var title = document.getElementById("title-screen");
      var start = document.querySelector('[data-action="new"]');
      // 这里会触发布局；标记放在布局之后，interactive 反映真实可点时间。
      if (title && getComputedStyle(title).display !== "none" && start && start.getBoundingClientRect().width > 0) {
        window.__gaymeMark?.("interactive");
      }
      window.__gaymeMark?.("first-screen-js");
      // 标题模块异步预热；不阻塞首屏，也不固定等 load。
      warmTitle();
    });
  }

  window.Engine = {
    version: VERSION,
    ready: false,
    _titleReady: false,
    ensureLoaded: ensureTitle,
    handleTitleAction: function (action) {
      window.__gaymePendingTitleAction = action;
      ensureTitle().catch(function () {});
    },
  };

  bindTitleButtons();
  markInteractive();
})();
