/* ========================================
   樱时信笺 · 标题页启动壳（v3.5.69）
   目标：首屏只解析标题页真正需要的东西；完整 engine / 玩法态在
   标题可交互之后（window load + 900ms）或首次点击时加载。

   这里只做六件事：
   1. 应用界面设置、显示标题、收件箱/真结局入口；
   2. 绑定标题按钮，动作排队到完整引擎加载完成后执行；
   3. 标题就绪后 idle preload story.bundle（只下载，不执行）；
   4. 标题可见后 post/engine 预取由 main 包首帧负责，本包只兜底；
   5. 点击时异步加载 post.bundle（元数据/存档/浮层）与 engine.bundle；
   6. 打 first-screen-js / interactive / prefetch 标记，供首屏度量与外部工具使用。

   对外接口 window.Engine 是稳定门面；完整引擎加载后挂到
   window.Engine.game，原有 window.__game 调试接口不变。

   v3.5.153：injectScript 补退避重试（300/900ms，retry=N 绕开失败缓存），
   engine / post / fflate 三个脚本共用；fflate 也改走同一条加载路径。
   v3.5.155：injectScript 再补看护（8 秒提示 / 单次 20 秒 / 整体 45 秒收手）。
   重试只接得住 reject，脚本请求挂住时点击后标题页会永远停在「正在展开信笺…」；
   现在超时按失败处理并摘掉迟到脚本，__SCRIPT_LOAD__.timeouts 计数，
   失败文案改为「请检查网络后点一次重试」（再点确实会重新发起）。
   v3.5.278：标题菜单在放不下时给出「能滚」的信号（watchTitleScroll），
   配合 style.css 的 #title-screen::after「↓ 还有更多」与 scroll-snap。
   1280×800 桌面同时收标题字号与按钮内边距，让 9 项一屏放下。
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

  /* ---------- 标题页能否一屏放下 ---------- */
  /* v3.5.278：320×480 @130% 首屏只露 5 个半按钮，1280×800 桌面连「关于」都在屏外——
     两处都只能靠玩家自己发现标题页可以纵向滚动。这里量一次「内容高 - 视口高」，
     溢出就挂 .is-scrollable（CSS 显示「↓ 还有更多」），滚到底挂 .at-bottom 收起提示。
     真结局 / 后日谈按钮在解锁后才显示，会让内容变高，故用 MutationObserver 复量。 */
  function watchTitleScroll() {
    var ts = el.titleScreen;
    if (!ts) return;
    /* v3.5.279：可滚判定从「scrollHeight 超了」改为「最后一个可见按钮在当前视口里看得见吗」。
       前者会把「只是版本号 / 提示自身占位溢出」也判成要滚——390×844 解锁真结局后 11 个按钮
       全部在视口内（scrollH 873 / clientH 844，差的是底部版本号），却照样弹出了「↓」提示，
       玩家往下滑什么也看不到。后者是玩家真正关心的那条线。 */
    var lastActionButton = function () {
      var btns = ts.querySelectorAll(".title-menu button");
      var last = null;
      for (var i = 0; i < btns.length; i += 1) {
        var b = btns[i];
        if (b.classList.contains("hidden") || getComputedStyle(b).display === "none") continue;
        last = b;
      }
      return last;
    };
    var measure = function () {
      var last = lastActionButton();
      var needScroll = false;
      if (last) {
        var box = last.getBoundingClientRect();
        needScroll = box.bottom > ts.clientHeight + 2 || box.top < -2;
      }
      ts.classList.toggle("is-scrollable", needScroll);
      var overflow = ts.scrollHeight - ts.clientHeight;
      ts.classList.toggle("at-bottom", !needScroll || overflow <= 4 || ts.scrollTop >= overflow - 4);
    };
    ts.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure, { passive: true });
    if (window.MutationObserver) {
      var menu = ts.querySelector(".title-menu") || ts;
      new MutationObserver(measure).observe(menu, {
        childList: true, subtree: true,
        attributes: true, attributeFilter: ["class", "style"],
      });
    }
    measure();
    requestAnimationFrame(measure);   // 首帧字号 / ui-scale 落定后再量一次
    setTimeout(measure, 360);         // boot 屏移除、标题真正参与布局之后再量一次
  }

  /* ---------- 按需加载 ---------- */
  /* v3.5.153：开局三个脚本（engine/post/fflate）与剧本包统一补退避重试。
     —— 原来 injectScript 一次失败就 reject，标题页只弹“游戏模块加载失败，请检查网络后重试”，
        玩家唯一能做的是再点一次按钮；而托管偶发 503 时这一下能不能成全看运气。
        重试带 retry=N 绕开失败的缓存条目，首次请求 URL 不变（SW 预缓存键不受影响）。 */
  var SCRIPT_RETRY_DELAYS = [300, 900];
  var scriptLoadStats = window.__SCRIPT_LOAD__ = window.__SCRIPT_LOAD__ || { attempts: 0, failures: 0, timeouts: 0 };

  /* v3.5.155：标题壳脚本也要有看护。重试只接得住 reject——engine.bundle 请求挂着时
     <script> 既不 onload 也不 onerror，点击后标题页永远停在「正在展开信笺…」，
     既不重试也没有终点。与剧本包同一口径：8 秒先给反馈、单次 20 秒、整体 45 秒收手；
     超时按失败处理并摘掉迟到的脚本，仍走退避重试。三个值可用 __SCRIPT_TIMEOUTS__ 覆盖。 */
  var SCRIPT_WATCHDOG = Object.assign({ slow: 8000, attempt: 20000, giveUp: 45000 },
    window.__SCRIPT_TIMEOUTS__ || {});
  var scriptSlowHinted = false;

  function injectScriptOnce(url, datasetKey, attempt, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      var settled = false;
      var timedOut = false;
      var clearTimers = function () { clearTimeout(slowTimer); clearTimeout(giveUpTimer); };
      var finish = function (fn, value) {
        if (settled) return;
        settled = true;
        clearTimers();
        fn(value);
      };
      var slowTimer = setTimeout(function () {
        if (settled || scriptSlowHinted) return;
        scriptSlowHinted = true;
        flashHint("游戏资源正在加载，网络慢时会多等一会儿", 2400);
      }, SCRIPT_WATCHDOG.slow);
      var giveUpTimer = setTimeout(function () {
        if (settled) return;
        timedOut = true;
        scriptLoadStats.timeouts += 1;
        script.remove();
        finish(reject, new Error("资源加载超时：" + url));
      }, Math.max(1, timeoutMs || SCRIPT_WATCHDOG.attempt));

      var src = url;
      if (attempt) {
        try {
          var u = new URL(url, document.baseURI);
          u.searchParams.set("retry", String(attempt));
          src = u.href;
        } catch (e) { /* 保留原地址 */ }
      }
      script.src = src;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.dataset[datasetKey] = "1";
      script.onload = function () {
        if (timedOut) return;   // 已经按超时收手，迟到的这份不算数
        finish(resolve);
      };
      script.onerror = function () {
        if (timedOut) return;
        script.remove();
        finish(reject, new Error("资源加载失败：" + url));
      };
      document.head.appendChild(script);
    });
  }

  function injectScript(url, datasetKey) {
    return (async function () {
      var lastError = null;
      scriptSlowHinted = false;   // 每轮重新给一次“正在加载”反馈
      var deadline = Date.now() + SCRIPT_WATCHDOG.giveUp;
      for (var attempt = 0; attempt <= SCRIPT_RETRY_DELAYS.length; attempt += 1) {
        if (attempt > 0) {
          await new Promise(function (r) { setTimeout(r, SCRIPT_RETRY_DELAYS[attempt - 1]); });
        }
        var remaining = deadline - Date.now();
        if (remaining <= 0) {
          lastError = lastError || new Error("资源加载超时：" + url);
          break;
        }
        scriptLoadStats.attempts += 1;
        try {
          await injectScriptOnce(url, datasetKey, attempt, Math.min(SCRIPT_WATCHDOG.attempt, remaining));
          return;
        } catch (err) {
          lastError = err;
          scriptLoadStats.failures += 1;
          console.warn("[title] 脚本加载失败（第 " + (attempt + 1) + " 次）", url, err);
        }
      }
      throw lastError || new Error("资源加载失败：" + url);
    })();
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
      window.__SAKURA_GAME_LOADING__ = false;
      cancelPrefetchGame();
      return Promise.resolve(window.Engine.game);
    }
    if (gamePromise) return gamePromise;
    // 首帧预取在 main 包；这里标记“正式加载已开始”，让尚未执行的预取直接让路，
    // 避免点击后还插低优先级 preload 和正式 script 抢带宽。
    window.__SAKURA_GAME_LOADING__ = true;
    var base = window.__SAKURA_ASSET_BASE || "";
    var post = window.__SAKURA_POST_READY__
      ? Promise.resolve()
      : injectScript(base + "js/post.bundle.js?v=" + BUILD_VERSION, "sakuraPost");
    gamePromise = post.then(loadEngine).then(function (game) {
      window.__SAKURA_GAME_LOADING__ = false;
      cancelPrefetchGame();
      return game;
    }).catch(function (err) {
      window.__SAKURA_GAME_LOADING__ = false;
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
      flashHint("游戏模块加载失败，请检查网络后点一次重试", 2600);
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

  /* ---------- 剧情包预取（v3.5.69：titleReady 后只 preload 字节） ----------
     story.bundle.js 是点击“开始新游戏”后才注入的 302KB 剧本数据（gzip 约 87KB）。
     这里只提前下载，不插 <script>、不执行 SCRIPT、不切完整 CSS；点击时 loadStory()
     会复用同一 URL 的 preload 缓存。默认 titleReady 后 idle 触发，避免和首帧
     post/engine 预取、标题包抢带宽。?storyprefetch=off 可关闭。 */
  var STORY_PREFETCH_ATTR = "data-sakura-story-prefetch";

  function storyPrefetchMode() {
    try {
      return new URLSearchParams(location.search).get("storyprefetch") === "off" ? "off" : "title";
    } catch (_) {
      return "title";
    }
  }

  function storyPrefetchAllowed() {
    if (document.visibilityState === "hidden") return false;
    if (navigator.connection && navigator.connection.saveData) return false;
    var type = navigator.connection && navigator.connection.effectiveType;
    if (type === "slow-2g" || type === "2g") return false;
    try {
      if (window.matchMedia && window.matchMedia("(prefers-reduced-data: reduce)").matches) return false;
    } catch (_) { /* 不支持该媒体查询时按允许处理 */ }
    return true;
  }

  function scheduleStoryPrefetch() {
    if (window.__SAKURA_STORY_PREFETCH_SCHEDULED__) return;
    window.__SAKURA_STORY_PREFETCH_SCHEDULED__ = true;
    if (storyPrefetchMode() === "off" || !storyPrefetchAllowed()) return;
    if (window.__SAKURA_GAME_LOADING__) return;
    var run = function () {
      // 用户已经点开始/正式加载已开始时，把带宽让给 engine/post/story 正式脚本。
      if (window.__SAKURA_GAME_LOADING__) return;
      // engine 已就绪时它自己的 prefetchStory()/loadStory() 会接管，避免重复插 preload。
      if (window.Engine && window.Engine.ready) return;
      if (document.querySelector("script[data-sakura-story]")) return;
      if (document.querySelector("link[" + STORY_PREFETCH_ATTR + "]")) return;
      var base = window.__SAKURA_ASSET_BASE || "";
      // v3.5.69：用构建指纹（如 3.5.69-22573867），与 sw.js 的 PRECACHE 键完全一致；
      // SW 已接管时直接命中预缓存，首次安装也不会再按另一个查询串抓一遍 story。
      var href = base + "js/story.bundle.js?v=" + BUILD_VERSION;
      // loadStory() 优先读 __SAKURA_STORY_URL；固定成同一个 URL，避免查询串不同导致二次下载。
      if (!window.__SAKURA_STORY_URL) window.__SAKURA_STORY_URL = href;
      var link = document.createElement("link");
      link.rel = "preload";
      link.as = "script";
      link.href = href;
      link.crossOrigin = "anonymous";
      link.setAttribute("fetchpriority", "low");
      link.setAttribute(STORY_PREFETCH_ATTR, "1");
      link.setAttribute("data-sakura-prefetch-trigger", "title");
      link.onload = function () { window.__gaymeMark?.("story-prefetch"); };
      link.onerror = function () { link.remove(); };
      document.head.appendChild(link);
    };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(run, { timeout: 800 });
    } else {
      setTimeout(run, 0);
    }
  }

  /* ---------- 预取入口（v3.5.68：实际调度在 boot-title 首帧） ---------- */
  function cancelPrefetchGame() {
    // 正式加载成功后清理 preload 链接；首帧预取由 main 包统一管理。
    if (window.__sakuraCancelPrefetchGame) window.__sakuraCancelPrefetchGame();
  }

  function schedulePrefetchGame() {
    // main 包已在首帧排过预取；这里只是 title.bundle 晚到时的兜底，重复调用会由
    // prefetchScheduled 去重，不会二次下载。若 main 包异常缺失，则静默跳过。
    if (window.__sakuraSchedulePrefetchGame) window.__sakuraSchedulePrefetchGame();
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

  /* ---------- fflate 懒加载块（v3.5.75） ----------
     压缩库只服务存档压缩（>1MiB 写入或 ZL1: 恢复），不参与首屏解析。
     boot 完成后 idle 预取并执行，挂 window.fflate；save-codec 保持同步 API，
     未就绪时先按未压缩值回退，等 sakura:fflate-ready 后 Saves 自动重读。 */
  var fflatePromise = null;
  function loadFflate() {
    if (window.fflate) return Promise.resolve(window.fflate);
    if (fflatePromise) return fflatePromise;
    var base = window.__SAKURA_ASSET_BASE || "";
    fflatePromise = injectScript(base + "js/fflate.bundle.js?v=" + BUILD_VERSION, "sakuraFflate")
      .then(function () {
        window.__sakuraFflateReady = true;
        try { window.dispatchEvent(new Event("sakura:fflate-ready")); } catch (e) { /* 旧浏览器忽略 */ }
        return window.fflate;
      })
      .catch(function (err) {
        fflatePromise = null;
        throw err;
      });
    return fflatePromise;
  }
  // save-codec 在同步 decode 失败时调用，立即补拉，不等 idle。
  window.__sakuraEnsureFflate = function () { return loadFflate().catch(function () {}); };

  function scheduleFflatePrefetch() {
    var run = function () { loadFflate().catch(function () {}); };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(run, { timeout: 1200 });
    } else {
      setTimeout(run, 200);
    }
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
    watchTitleScroll();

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
    scheduleFflatePrefetch();
    scheduleStoryPrefetch();
    scheduleWarmLoad();
  }

  init();
})();
