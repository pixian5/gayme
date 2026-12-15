/* ========================================
   樱时信笺 · 首屏引导（v3.5.14）
   只做四件事：绑定标题按钮、给出 window.Engine 占位、DOM 就绪立即
   显示静态标题页、用 requestIdleCallback 预热 title.bundle。标题页的
   完整逻辑（设置/存档入口/按钮动作）在 title.bundle 里，避免首屏主包
   解析标题壳与游戏态代码。

   v3.5.157：ensureTitle 补退避重试（300/900ms，retry=N）与看护
   （8 秒提示 / 单次 20 秒 / 整体 45 秒）。原来一次 onerror 只 flash 一句
   「标题模块加载失败，请刷新后重试」，请求挂住时连 onerror 都不来，
   点击后永远停在「正在展开信笺…」。计数挂 window.__BOOT_LOAD__。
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

  /* ---------- 首帧预取 post/engine（v3.5.68） ----------
     标题页第一帧可见后，只预拉 post.bundle/engine.bundle 的字节；
     不执行脚本、不调用 activateAsyncCss、不插 <script>，避免重排和提前建引擎。
     预取逻辑放在 main 包，早于 title.bundle；title.bundle 只做兜底调用。
     ?prefetch=title 用于 A/B（回到 titleReady 再预取）；
     ?prefetch=off 用于完全关闭预取（排障/省流量）。 */
  var prefetchLinks = [];
  var prefetchStarted = false;
  var prefetchScheduled = false;

  function prefetchMode() {
    try {
      var mode = new URLSearchParams(location.search).get("prefetch");
      return mode === "off" || mode === "title" ? mode : "first-frame";
    } catch (e) {
      return "first-frame";
    }
  }

  function cancelPrefetchGame() {
    for (var i = 0; i < prefetchLinks.length; i++) {
      try { prefetchLinks[i].remove(); } catch (e) { /* 已移除则忽略 */ }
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
    } catch (e) { /* 不支持该媒体查询时按允许处理 */ }
    return true;
  }

  function prefetchGame(trigger) {
    if (prefetchStarted) return;
    prefetchStarted = true;
    if (prefetchMode() === "off") {
      window.__gaymeMark?.("prefetch-skip");
      return;
    }
    // 已经点开始/游戏已在加载时，把带宽让给正式脚本。
    if (window.__SAKURA_GAME_LOADING__) return;
    if (window.Engine && window.Engine.ready && window.Engine.game) return;
    if (!prefetchAllowed()) {
      window.__gaymeMark?.("prefetch-skip");
      return;
    }
    var base = window.__SAKURA_ASSET_BASE || "";
    var version = window.__SAKURA_BUILD_VERSION || VERSION;
    var items = [
      ["post", base + "js/post.bundle.js?v=" + version],
      ["engine", base + "js/engine.bundle.js?v=" + version],
    ];
    items.forEach(function (item) {
      var link = document.createElement("link");
      // 同页稍后要执行的脚本必须用 preload；rel=prefetch 会进独立缓存，
      // 点击时仍会再发一次请求（v3.5.67 实测 post=2）。
      link.rel = "preload";
      link.as = "script";
      link.href = item[1];
      // 与 injectScript 的 crossorigin="anonymous" 保持一致，避免缓存键分裂。
      link.crossOrigin = "anonymous";
      link.setAttribute("fetchpriority", "low");
      link.dataset.sakuraPrefetch = item[0];
      link.dataset.sakuraPrefetchTrigger = trigger || "first-frame";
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

  function schedulePrefetchGame(early) {
    if (prefetchScheduled) return;
    var mode = prefetchMode();
    if (mode === "off") return;
    // early=true 是首帧触发；A/B 的 title 模式跳过它，让 title.bundle 在 titleReady 兜底。
    if (early && mode === "title") return;
    prefetchScheduled = true;
    var run = function () {
      prefetchGame(early ? "first-frame" : "title");
    };
    // 双 rAF 保证标题页已经真正画出一帧；idle 300ms 给标题包/主包让路，
    // 但不等到 titleReady，避免把预取又推回 2.1s。
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (typeof window.requestIdleCallback === "function") {
          window.requestIdleCallback(run, { timeout: 300 });
        } else {
          setTimeout(run, 0);
        }
      });
    });
  }

  // title.bundle 只通过这些入口兜底/清理，实际调度仍在首帧 main 包。
  window.__sakuraSchedulePrefetchGame = function () { schedulePrefetchGame(false); };
  window.__sakuraCancelPrefetchGame = cancelPrefetchGame;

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

  /* v3.5.157：标题包也要有重试与看护——它是整条加载链的第一包，也是最裸的一包。
     原来一次 onerror 只 flash 一句「标题模块加载失败，请刷新后重试」，不重试；
     请求挂住时连 onerror 都没有，点击后永远停在「正在展开信笺…」。
     与 engine/post/fflate 同一口径：300/900ms 退避 + retry=N，8 秒提示、
     单次 20 秒、整体 45 秒收手；计数挂 window.__BOOT_LOAD__ 供试玩核对。 */
  var BOOT_RETRY_DELAYS = [300, 900];
  var BOOT_WATCHDOG = Object.assign({ slow: 8000, attempt: 20000, giveUp: 45000 },
    window.__BOOT_TIMEOUTS__ || {});
  var bootLoadStats = window.__BOOT_LOAD__ = window.__BOOT_LOAD__ || { attempts: 0, failures: 0, timeouts: 0 };
  var bootSlowHinted = false;

  function titleUrl(attempt) {
    var raw = (window.__SAKURA_ASSET_BASE || "") + "js/title.bundle.js?v=" + BUILD_VERSION;
    if (!attempt) return raw;
    try {
      var u = new URL(raw, document.baseURI);
      u.searchParams.set("retry", String(attempt));
      return u.href;
    } catch (e) { return raw; }
  }

  function loadTitleOnce(attempt, timeoutMs) {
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
        if (settled || bootSlowHinted) return;
        bootSlowHinted = true;
        flash("标题资源正在加载，网络慢时会多等一会儿");
      }, BOOT_WATCHDOG.slow);
      var giveUpTimer = setTimeout(function () {
        if (settled) return;
        timedOut = true;
        bootLoadStats.timeouts += 1;
        script.remove();   // 迟到的脚本摘掉，不再算成功
        finish(reject, new Error("title.bundle 加载超时"));
      }, Math.max(1, timeoutMs || BOOT_WATCHDOG.attempt));

      script.src = titleUrl(attempt);
      script.async = true;
      script.crossOrigin = "anonymous";
      script.dataset.sakuraTitle = "1";
      script.onload = function () {
        if (timedOut) return;
        if (!window.Engine || !window.Engine._titleReady) {
          finish(reject, new Error("title.bundle 未注册 window.Engine"));
          return;
        }
        finish(resolve, window.Engine);
      };
      script.onerror = function () {
        if (timedOut) return;
        script.remove();
        finish(reject, new Error("title.bundle 加载失败"));
      };
      document.head.appendChild(script);
    });
  }

  function ensureTitle() {
    if (titlePromise) return titlePromise;
    titlePromise = (async function () {
      var lastError = null;
      bootSlowHinted = false;
      var deadline = Date.now() + BOOT_WATCHDOG.giveUp;
      for (var attempt = 0; attempt <= BOOT_RETRY_DELAYS.length; attempt += 1) {
        if (attempt > 0) {
          await new Promise(function (r) { setTimeout(r, BOOT_RETRY_DELAYS[attempt - 1]); });
        }
        var remaining = deadline - Date.now();
        if (remaining <= 0) {
          lastError = lastError || new Error("title.bundle 加载超时");
          break;
        }
        bootLoadStats.attempts += 1;
        try {
          await loadTitleOnce(attempt, Math.min(BOOT_WATCHDOG.attempt, remaining));
          return window.Engine;
        } catch (err) {
          lastError = err;
          bootLoadStats.failures += 1;
          console.warn("[boot] 标题模块加载失败（第 " + (attempt + 1) + " 次）", err);
        }
      }
      throw lastError || new Error("title.bundle 加载失败");
    })().catch(function (err) {
      titlePromise = null;   // 清掉单例，点一次能重来
      console.error("[boot] 标题模块加载失败", err);
      // 标题模块失败时至少让静态标题页露出来，避免 boot 屏永久遮挡。
      document.body.classList.remove("booting");
      flash(/超时/.test(String(err && err.message)) ? "标题模块加载超时，请检查网络后点一次重试"
        : "标题模块加载失败，请检查网络后点一次重试");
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
      // 标题模块先排队，再把 post/engine 预取排到首帧之后；
      // 这样 title.bundle 仍优先，预取只吃标题页亮起后的空闲带宽。
      warmTitle();
      schedulePrefetchGame(true);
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
