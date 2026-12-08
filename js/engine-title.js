/* ========================================
   樱时信笺 · 标题页启动壳（v3.5.67）
   目标：首屏只解析标题页真正需要的东西；完整 engine / 玩法态在
   标题可交互之后（window load + 900ms）或首次点击时加载。

   这里只做五件事：
   1. 应用界面设置、显示标题、收件箱/真结局入口；
   2. 绑定标题按钮，动作排队到完整引擎加载完成后执行；
   3. 标题可见后 idle 预取 post.bundle/engine.bundle（只下载，不执行）；
   4. 点击时异步加载 post.bundle（元数据/存档/浮层）与 engine.bundle；
   5. 打 first-screen-js / interactive / prefetch 标记，供首屏度量与外部工具使用。

   对外接口 window.Engine 是稳定门面；完整引擎加载后挂到
   window.Engine.game，原有 window.__game 调试接口不变。
   ======================================== */
(function () {
  "use strict";

  window.__gaymeMark?.("title-start");

  var VERSION = (document.querySelector('meta[name="gayme-version"]') || {}).content || "3.5.14";
  var BUILD_VERSION = window.__SAKURA_BUILD_VERSION || VERSION;
  var Saves = window.Saves || {};
  var el = {
    titleScreen: document.getElementById("title-screen"),
    endingScreen: document.getElementById("ending-screen"),
    dialogBox: document.getElementById("dialog-box"),
    topBar: document.getElementById("top-bar"),
    dayBar: document.getElementById("day-bar"),
    heartBar: document.getElementById("heart-bar"),
    inboxBadge: document.getElementById("inbox-badge"),
  };

  var gamePromise = null;
  var pendingAction = null;
  var hintTimer = 0;

  /* ---------- 标题页极简 UI ---------- */
  function flashHint(text, duration) {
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
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { hint.style.opacity = "0"; }, duration || 1400);
  }

  function isLowSpec() {
    try {
      var cores = Number(navigator.hardwareConcurrency) || 8;
      var memory = Number(navigator.deviceMemory) || 8;
      return cores <= 4 || memory <= 4;
    } catch (_) {
      return false;
    }
  }

  function applyUiSettings() {
    var s = Saves.settings || {};
    document.documentElement.style.setProperty("--ui-scale", String(s.fontScale == null ? 1 : s.fontScale));
    document.body.classList.toggle("reduce-motion", !!s.reduceMotion);
    var autoOff = s.blurAuto !== false && isLowSpec();
    document.body.classList.toggle("no-blur", autoOff || s.blurEffects === false);
  }

  function updateTrueEndAccess() {
    var btn = el.titleScreen && el.titleScreen.querySelector('button[data-action="trueend"]');
    if (!btn) return;
    var allGood = !!(Saves.isEndingUnlocked &&
      Saves.isEndingUnlocked("shiyu_good") &&
      Saves.isEndingUnlocked("xiazhi_good") &&
      Saves.isEndingUnlocked("sunian_good"));
    btn.classList.toggle("hidden", !allGood);
    btn.style.display = allGood ? "" : "none";
    if (allGood) btn.classList.add("special");
  }

  function updateAfterwordAccess() {
    var btn = el.titleScreen && el.titleScreen.querySelector('button[data-action="afterword"]');
    if (!btn) return;
    var unlocked = !!(Saves.isEndingUnlocked && Saves.isEndingUnlocked("true_end"));
    btn.classList.toggle("hidden", !unlocked);
    btn.style.display = unlocked ? "" : "none";
    if (unlocked) btn.classList.add("special");
  }

  function updateInboxBadge() {
    if (!el.inboxBadge) return;
    var n = Saves.inboxUnreadCount ? Saves.inboxUnreadCount() : 0;
    if (n > 0) {
      el.inboxBadge.textContent = n > 9 ? "9+" : n;
      el.inboxBadge.classList.remove("hidden");
      el.inboxBadge.classList.add("pulse");
    } else {
      el.inboxBadge.classList.add("hidden");
      el.inboxBadge.classList.remove("pulse");
    }
  }

  /* ---------- 按需加载 ---------- */
  function injectScript(url, datasetKey) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = url;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.dataset[datasetKey] = "1";
      script.onload = function () { resolve(); };
      script.onerror = function () {
        script.remove();
        reject(new Error("资源加载失败：" + url));
      };
      document.head.appendChild(script);
    });
  }

  function loadEngine() {
    var base = window.__SAKURA_ASSET_BASE || "";
    return injectScript(base + "js/engine.bundle.js?v=" + BUILD_VERSION, "sakuraEngine")
      .then(function () {
        if (!window.Engine || !window.Engine.game) {
          throw new Error("engine.bundle 未注册 window.Engine.game");
        }
        return window.Engine.game;
      });
  }

  function ensureGame() {
    // 不在加载前取消 preload：preload 与后续 <script> 是同一 URL 的同一份缓存，
    // 提前 remove 可能把在途请求一起丢掉，反而让 script 再发一次。加载成功后再清理 DOM。
    // 完整样式只在真正要进游戏/预热时接管；首屏窗口内保持 critical CSS，
    // 避免 style.min.css 的 100+KB 布局欠账压进 run1 首帧。
    activateAsyncCss();
    if (window.Engine && window.Engine.ready && window.Engine.game) {
      cancelPrefetchGame();
      return Promise.resolve(window.Engine.game);
    }
    if (gamePromise) return gamePromise;
    var base = window.__SAKURA_ASSET_BASE || "";
    var post = window.__SAKURA_POST_READY__
      ? Promise.resolve()
      : injectScript(base + "js/post.bundle.js?v=" + BUILD_VERSION, "sakuraPost");
    gamePromise = post.then(loadEngine).then(function (game) {
      cancelPrefetchGame();
      return game;
    }).catch(function (err) {
      gamePromise = null;
      console.error("[title] 完整引擎加载失败", err);
      throw err;
    });
    return gamePromise;
  }

  function runTitleAction(action) {
    var run = function () {
      if (!window.Engine || !window.Engine.game || !window.Engine.game.handleTitleAction) {
        return false;
      }
      window.Engine.game.handleTitleAction(action);
      return true;
    };
    if (run()) return;
    pendingAction = action;
    flashHint("正在展开信笺…", 1800);
    ensureGame().then(function () {
      if (pendingAction === action) {
        pendingAction = null;
        run();
      }
    }).catch(function () {
      flashHint("游戏模块加载失败，请检查网络后重试", 2400);
    });
  }

  /* ---------- 标题按钮：只绑一次，动作由完整引擎执行 ---------- */
  function bindTitleButtons() {
    if (!el.titleScreen) return;
    el.titleScreen.querySelectorAll("button[data-action]").forEach(function (btn) {
      btn.onclick = function () { runTitleAction(btn.dataset.action); };
    });
    // v3.5.14：不能在 pointerdown 预取完整引擎。ensureGame 会立刻 activateAsyncCss，
    // 把 media=print 的完整样式切到 all，标题页会在 pointerdown 与 pointerup 之间
    // 发生 80px 级重排，真实点击会从按钮上滑走。完整引擎只在 click 动作里加载。
  }

  // 桌面快捷方式 ?action=new/continue/load：复用标题按钮，不另开启动分支。
  function applyLaunchAction() {
    var action = "";
    try { action = new URLSearchParams(location.search).get("action") || ""; } catch (_) {}
    if (["new", "continue", "load"].indexOf(action) < 0) return;
    try { history.replaceState(null, "", location.pathname + location.hash); } catch (_) {}
    var btn = document.querySelector('#title-screen button[data-action="' + action + '"]');
    if (!btn) return;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (btn.classList.contains("hidden") || btn.disabled) {
          flashHint("这个快捷方式当前不可用");
          return;
        }
        btn.click();
      });
    });
  }

  function activateAsyncCss() {
    document.querySelectorAll("link[data-async-css]").forEach(function (link) {
      link.media = "all";
    });
  }

  /* ---------- 标题可见后预取（v3.5.67） ---------- */
  var prefetchLinks = [];
  var prefetchStarted = false;

  function cancelPrefetchGame() {
    for (var i = 0; i < prefetchLinks.length; i++) {
      try { prefetchLinks[i].remove(); } catch (_) {}
    }
    prefetchLinks = [];
  }

  function prefetchAllowed() {
    if (document.visibilityState === "hidden") return false;
    if (navigator.connection && navigator.connection.saveData) return false;
    var type = navigator.connection && navigator.connection.effectiveType;
    if (type === "slow-2g" || type === "2g") return false;
    try {
      if (window.matchMedia && window.matchMedia("(prefers-reduced-data: reduce)").matches) return false;
    } catch (_) {}
    return true;
  }

  function prefetchGame() {
    if (prefetchStarted) return;
    prefetchStarted = true;
    // 用户已经点了开始/游戏已在加载时，直接把带宽让给正式脚本。
    if (gamePromise || (window.Engine && window.Engine.ready && window.Engine.game)) return;
    if (!prefetchAllowed()) {
      window.__gaymeMark?.("prefetch-skip");
      return;
    }
    var base = window.__SAKURA_ASSET_BASE || "";
    var items = [
      ["post", base + "js/post.bundle.js?v=" + BUILD_VERSION],
      ["engine", base + "js/engine.bundle.js?v=" + BUILD_VERSION],
    ];
    items.forEach(function (item) {
      var link = document.createElement("link");
      // 同页脚本用 preload 才能和后面的 <script> 命中同一份缓存；
      // rel=prefetch 会进独立的预取缓存，点击时仍会再发一次请求。
      link.rel = "preload";
      link.as = "script";
      link.href = item[1];
      // 与 injectScript 的 crossorigin="anonymous" 保持一致，避免缓存键分裂。
      link.crossOrigin = "anonymous";
      link.setAttribute("fetchpriority", "low");
      link.dataset.sakuraPrefetch = item[0];
      link.onload = function () {
        window.__gaymeMark?.("prefetch-" + item[0]);
      };
      link.onerror = function () {
        link.remove();
      };
      document.head.appendChild(link);
      prefetchLinks.push(link);
    });
    window.__gaymeMark?.("prefetch-game");
  }

  function schedulePrefetchGame() {
    // 标题可见后、title bundle 已执行完才排 idle；此时 title/CSS 已在收尾，
    // 预取只拉 post/engine 的字节，不执行脚本、不切 media=all，避免重排。
    var run = function () { prefetchGame(); };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(run, { timeout: 1200 });
    } else {
      setTimeout(run, 300);
    }
  }

  function scheduleWarmLoad() {
    // 首屏度量窗口是 loadEventEnd + 600ms；900ms 后加载，确保完整引擎
    // 的解析/编译不落在首屏长任务里。用户首次点击会立即触发，不等这 900ms。
    var warm = function () {
      setTimeout(function () { ensureGame().catch(function () {}); }, 900);
    };
    if (document.readyState === "complete") warm();
    else window.addEventListener("load", warm, { once: true });
  }

  function markInteractive() {
    var probe = 0;
    var tick = function () {
      var title = document.getElementById("title-screen");
      var start = document.querySelector('[data-action="new"]');
      var ready = !!title && getComputedStyle(title).display !== "none"
        && !!start && start.getBoundingClientRect().width > 0;
      if (ready) {
        window.__gaymeMark?.("interactive");
        return;
      }
      if (probe++ < 120) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function init() {
    window.__gaymeMark?.("init-start");
    applyUiSettings();
    updateTrueEndAccess();
    updateAfterwordAccess();
    updateInboxBadge();
    bindTitleButtons();

    // 首屏窗口内 title-screen 保持 display:none（由 boot 屏遮挡）；到这里才参与布局，
    // 避免 42 个标题节点的首次布局压进 run1 冷启动。
    document.body.classList.remove("booting");
    var boot = document.getElementById("boot-screen");
    if (boot) {
      boot.classList.add("is-done");
      setTimeout(function () { boot.remove(); }, 320);
    }

    applyLaunchAction();
    window.__gaymeMark?.("first-screen-js");
    // v3.5.13：完整样式推迟到 ensureGame（首次点击或 load+900ms 预热）时激活；
    // 首屏窗口只使用内联 critical CSS，避免 style.min.css 的全量布局进入 run1。
    window.Engine = {
      version: VERSION,
      ready: false,
      _titleReady: true,
      ensureLoaded: ensureGame,
      handleTitleAction: runTitleAction,
      newGame: function () { runTitleAction("new"); },
      continueGame: function () { runTitleAction("continue"); },
      openOverlay: function (type) { runTitleAction(type); },
    };
    // 引导壳在 title.bundle 到达前可能已收到点击；这里补执行一次。
    var pending = window.__gaymePendingTitleAction;
    window.__gaymePendingTitleAction = null;
    if (pending) setTimeout(function () { runTitleAction(pending); }, 0);
    markInteractive();
    schedulePrefetchGame();
    scheduleWarmLoad();
  }

  init();
})();
