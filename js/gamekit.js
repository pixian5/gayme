/* ========================================
   樱时信笺 · 玩法框架基座 (gamekit.js) v2.8.0
   —— 统一玩法浮层的创建、进度显示、结果收尾与生命周期注册。
   玩法通过 GameKit.register(type, handler) 注册；
   engine.js 的 gotoNode 通过 GameKit.run(type, config, nodeId) 触发。
   宿主能力（跳转 / 数值 / 提示 / 转义）由 engine.js 启动时经 attachHost 注入。
   v2.8.0：结果面板支持独立前缀（br / tc / fd …）、收尾支持记忆解锁、
           取消钩子（onCancel）替代各玩法自建的 MutationObserver 清理。
   v2.8.5：新增 types() 暴露注册表清单，引擎 gotoNode 用通用循环分发已注册玩法，
           不再为每个已迁移玩法手写分发分支。
   v2.9.1：createShell 支持 keepDialog（直跳型玩法保持对话框可见的原行为）；
           暴露 host 宿主桥对象，直跳型玩法的条件跳转 / 加成可直接调用宿主能力。
   v3.5.168：createShell 的所有退出出口（Esc / 跳过按钮 / 已读快通 / 自动兜底 / 结果面板「继续」）
           统一走 exitNode()：finish() 结算过就按 matched.next 分支跳，没结算才按节点默认 next。
   v3.5.172：结算后收走说明栏（含「跳过这个玩法」），停掉 60 秒停留提醒与 180 秒自动跳过计时器，
           结果面板出现即把焦点移到「继续」——读结果时不再被误导或 3 分钟后以「已自动跳过」踢出。
   v3.5.177：exitNode 跳完新节点后调用宿主 focusNodeContent，把随浮层移除而落回 body 的焦点
           交还给新节点（详情见 engine.js focusNodeContent）；仅焦点悬空时接管，不抢其它控件。
   v3.5.179：同一 kind 的玩法浮层还挂着时（上游重复调用 / 旧层没走清理），createShell 先调用旧层
           自己的 cleanup（停计时器、移说明栏、注销生命周期）再建新层，避免同 id 的浮层叠加。
   ======================================== */
(function () {
  "use strict";

  const registry = new Map();

  /* ---------- 宿主桥（由 engine.js 注入） ---------- */
  const host = {
    gotoNode: null,          // 剧情跳转
    applyAdd: null,          // 应用数值加成
    updateHeartBar: null,    // 刷新好感度心条
    flashHint: null,         // 顶部提示（记忆解锁等）
    isFastReplay: null,      // v3.4.13：该节点当前是否应「已读快通」（快进中且已读）
    focusNodeContent: null,  // v3.5.177：浮层退出、跳完新节点后把悬空的焦点交还给新节点（engine.js 注入）
    escapeHtml: (value) => String(value == null ? "" : value),
  };

  function attachHost(partial) {
    if (!partial) return;
    for (const key in host) {
      if (typeof partial[key] === "function") host[key] = partial[key];
    }
  }

  function escapeHtml(value) {
    return host.escapeHtml(value);
  }

  /* 顶部提示（记忆解锁、心跳命中反馈等） */
  function flashHint(message) {
    host.flashHint?.(message);
  }

  /* v3.5.356：直接回应用户点按的提示（点了被禁用的「完成」问为什么点不了）要抢占，
     不能排在别的提示后面等 1.5 秒 —— 那会被当成「点了没反应」。 */
  function flashAction(message) {
    if (host.flashAction) host.flashAction(message);
    else host.flashHint?.(message);
  }

  /* ---------- 注册与执行 ---------- */
  function register(type, handler) {
    if (typeof type !== "string" || !type || typeof handler !== "function") return false;
    registry.set(type, handler);
    return true;
  }

  function has(type) {
    return registry.has(type);
  }

  /* 已注册玩法类型清单（按注册顺序），供引擎通用分发循环遍历 */
  function types() {
    return [...registry.keys()];
  }

  function run(type, config, nodeId) {
    const handler = registry.get(type);
    if (!handler) {
      console.error("[GameKit] 未注册的玩法类型:", type);
      return false;
    }
    handler(config || {}, nodeId);
    return true;
  }

  /* ---------- 浮层外壳 ---------- */
  /* 统一负责：创建浮层、隐藏对话框、注册生命周期、结果面板与跳转收尾。
     玩法只专注自己的交互主体（card 内部 UI 与判定）。
     options = {
       kind,      // 浮层类名：<kind>-layer
       prefix,    // 结果面板类名前缀，默认与 kind 相同（历史玩法用 br / tc / fd 等缩写）
       nodeId,
       onCancel,  // 读档 / 返回标题时的额外清理（取消 rAF、移除窗口监听等）
       help       // v3.4.16：本局玩法说明 { how, goal, tip? } —— 统一渲染可折叠说明栏
     } */
  function createShell(options) {
    const kind = options.kind;
    const prefix = options.prefix || kind;
    const nodeId = options.nodeId;
    // v3.5.179：同一 kind 的浮层还挂着时（上游重复调用 / 旧层没走清理），先按旧层自己的 cleanup
    // 收掉（停计时器、移说明栏、注销生命周期），再建新层；避免同 id 的两层叠在一起、焦点与
    // 生命周期计数错乱。正常路径上游不会重复调用，这里是兜底（会留一条 warn 便于排查）。
    const stale = document.getElementById(`${kind}-layer`);
    if (stale && stale.classList.contains("game-layer")) {
      console.warn("[GameKit] 同一 kind 的浮层还挂着，已先收掉旧层再重建:", kind);
      if (typeof stale.__gkCleanup === "function") stale.__gkCleanup();
      else stale.remove();
    }
    const layer = document.createElement("div");
    layer.className = `${kind}-layer game-layer`;
    layer.id = `${kind}-layer`;
    // v3.5.238：转屏还原用的延时器，提前声明——cleanup 里要 clearTimeout，避免 TDZ
    let rotTimer = 0;
    // v3.4.94：统一玩法层语义；说明栏是同层兄弟节点，因此不声明 aria-modal，
    // 避免屏幕阅读器把仍然可操作的「怎么玩 / 跳过」排除在可访问树之外。
    layer.setAttribute("role", "dialog");
    layer.setAttribute("aria-label", `玩法浮层：${kind}`);
    layer.tabIndex = -1;

    // 直跳型玩法（collage/photo/rhythm 等）原本不隐藏对话框，用 keepDialog 保持原行为
    if (!options.keepDialog) document.getElementById("dialog-box")?.classList.add("hidden");
    document.getElementById("game").appendChild(layer);
    // v3.5.224：给 body 挂「玩法浮层打开」标记，供不支持 :has() 的旧引擎降级隐藏顶栏
    //（Safari <15.4 / Firefox <121 / Chrome <105 实测 CSS.supports('selector(:has(*))') 为 false，
    // 顶栏会继续盖在玩法说明与「跳过这个玩法」上方）。
    document.body.classList.add("game-layer-open");
    // 焦点进入浮层；这里只把容器作为起点，Tab 会落到内部第一个可操作控件。
    // v3.5.172：若这一帧内已经结算（结果面板已出现、焦点已给「继续」），迟到的 rAF 不许再把焦点抢回壳上。
    /* v3.5.362：说明栏是显式模态（.gh-modal）时，初始焦点已经交给「知道了」，
       这一帧迟到的容器聚焦不许把它抢回来（实测会被抢，读屏先读到空容器）。 */
    requestAnimationFrame(() => { if (!cleaned && !resultSettled && !layer.__gkFocusGiven) { try { layer.focus({ preventScroll: true }); } catch (_) {} } });

    let cleaned = false;
    let lifecycle = null;
    // v3.5.240：cleanup 里要撤的节流器与观察器，提前声明——cleanup 可能在下面的定义之前被同步调用
    let fitTimer = 0;
    let fitObserver = null;
    // 读档 / 返回标题时，由统一生命周期销毁浮层并执行取消钩子
    if (window.GameLifecycle?.register) {
      lifecycle = window.GameLifecycle.register(layer, () => { cleanup(); });
    }

    /* v3.5.168：结算后的统一出口。
       finish() 传进来的 matched.next 有时与节点默认 next 不同（剧本里有 18 处，玩法侧如
       d4_puzzle / d5_perfume / d7_echoloc / d15_flag / afterword_proofread 的成功失败分支）。
       结果面板还开着时，玩家按 Esc、点到还挂着的「跳过这个玩法」、或停留太久触发自动收尾，
       原来走的都是 jumpNext(nodeId, undefined) → 默认 next，刚匹配到的分支就被丢掉了。
       现在所有出口都走 exitNode()：结算过就按 resultNext 跳，没结算才按默认 next。 */
    let resultSettled = false;
    let resultNext;
    function exitNode() {
      cleanup();
      jumpNext(nodeId, resultSettled ? resultNext : undefined);
      // v3.5.177：浮层 / 结果面板的按钮随 cleanup 被移除后焦点会落回 body；跳完立刻请宿主
      // 把焦点交还给新节点（对白正文或首个可操作元素）。没跳走（无 next）时它什么也不抢。
      host.focusNodeContent?.();
    }

    /* v3.4.16 统一说明栏 + 跳过：所有玩法自动获得
       —— 「怎么看懂」：折叠式操作/目标说明（js/game-help.js 按 kind 取，可被 options.help 覆盖）
       —— 「怎么脱身」：跳过按钮 → 中性收尾（不写记录、不加成，直达 next） */
    /* 注意：玩法普遍在 createShell 后执行 layer.innerHTML = ...，会覆盖 layer 内部节点，
       因此说明栏挂到 #game 下作为兄弟节点（随 cleanup 一并移除），不放进 layer 内。 */
    const helpData = options.help || window.GAME_HELP?.[kind] || window.GAME_HELP?.[nodeId];
    let helpBar = attachHelpBar(kind, helpData, () => {
      if (cleaned) return;
      exitNode();
    });

    /* v3.5.362：玩法层（涂鸦/拼贴/拍照/节奏等所有 gamekit 玩法，z-index 36）此前完全没有困焦。
       实测（390×844，d2_library_doodle）打开后连按 8 次 Tab，焦点序列是
       body → body → 顶栏 BUTTON ×5 → btn-auto —— 全部在层外；而顶栏此刻被
       body.game-layer-open 设成 opacity:0 + pointer-events:none，看得见的结果就是「焦点消失了」，
       读屏用户则在 5 个不可见按钮之间来回跳。说明栏是 layer 的兄弟节点（内含「知道了 / 展开 / 跳过这个玩法」），
       所以困焦组要把它一起并进来（opts.extra），否则锁死在层内反而按不到「跳过」。
       窄屏首次进入是显式模态（.gh-modal 遮罩 + 居中卡片），初始焦点给「知道了」，先读完再动手。 */
    try {
      const ghOpen = helpBar && helpBar.classList.contains("gh-modal");
      layer.__gkFocusGiven = !!ghOpen;
      window.__sakuraTrapFocus?.(layer, {
        extra: helpBar ? [helpBar] : [],
        initialFocus: ghOpen ? helpBar.querySelector(".gh-toggle") : undefined,
      });
    } catch (_) { /* 困焦失败不影响玩法本身 */ }

    /* v3.4.42 手势玩法首次演示：涂抹/拖动类玩法文字说明不够直观，首次进入时
       在画布上放一个 2.6 秒的「手指划过」动画示意；玩家一动手立即消失。
       每种玩法只演示一次（localStorage 记 kind 集合）。 */
    attachGestureDemo(layer, kind);

    /* v3.4.13 已读快通：快进中且已读的玩法，300ms 后自动中性收尾（无加成/不写记录，
       直接走节点 next）。点击提示条可取消、保留这次玩法——想重温的玩家不被剥夺。 */
    let fastCancel = null;
    if (host.isFastReplay?.(nodeId)) {
      const bar = document.createElement("div");
      bar.className = "fast-replay-bar";
      bar.textContent = "⟲ 已读 · 快通中…（点击保留这次玩法）";
      /* 与说明栏同理：玩法 handler 会在 createShell 后执行 layer.innerHTML = ...，
         挂 layer 内会被覆盖——挂 #game 作兄弟节点，cleanup 时一并移除 */
      (document.getElementById("game") || document.body).appendChild(bar);
      let fastTimer = setTimeout(() => {
        if (cleaned || !layer.isConnected) return;
        exitNode();
      }, 300);
      fastCancel = () => { clearTimeout(fastTimer); bar.remove(); };
      bar.addEventListener("click", fastCancel, { once: true });
    }

    /* 无进展兜底：长时间未收尾时先高亮跳过按钮，再自动中性收尾。
       触摸/手势类玩法（风筝、星图、排序）在未达成条件时确认键不可用，
       此前只能反复尝试；这里给玩家与自动化一条确定的退出路径。 */
    // v3.5.172：超时参数可由 window.__GAME_KIT_TIMEOUTS__ 覆盖，仅供 e2e 用短时间验证计时器行为。
    const kitTimeouts = (typeof window !== "undefined" && window.__GAME_KIT_TIMEOUTS__) || {};
    const SKIP_NUDGE_MS = Number(kitTimeouts.nudge) > 0 ? Number(kitTimeouts.nudge) : 60000;
    const AUTO_SKIP_MS = Number(kitTimeouts.autoSkip) > 0 ? Number(kitTimeouts.autoSkip) : 180000;
    const nudgeTimer = setTimeout(() => {
      if (cleaned || !layer.isConnected) return;
      helpBar?.classList.add("gh-nudge");
      flashHint("这个玩法停留有点久——点「跳过这个玩法」可以继续");
    }, SKIP_NUDGE_MS);
    const autoSkipTimer = setTimeout(() => {
      if (cleaned || !layer.isConnected) return;
      flashHint("已自动跳过这个玩法，继续剧情");
      exitNode();
    }, AUTO_SKIP_MS);

    /* 幂等清理：移除浮层 → 执行取消钩子 → 注销生命周期 */
    function cleanup() {
      if (cleaned) return;
      cleaned = true;
      clearTimeout(nudgeTimer);
      clearTimeout(autoSkipTimer);
      clearTimeout(rotTimer);          // v3.5.238：撤转屏还原的延时器
      clearTimeout(fitTimer);          // v3.5.240：撤「按溢出启用滚动」的节流器
      fitObserver?.disconnect();       // v3.5.240：层要删了，别再观察子节点
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("orientationchange", onViewportChange);
      fastCancel?.();   // v3.4.13：任何清理路径都先撤快通定时器
      helpBar?.__ghScrim?.remove();   // v3.5.226：窄屏模态遮罩随说明栏一起撤，避免残留挡住玩法
      helpBar?.remove(); // v3.4.16：说明栏与浮层同生共死
      layer.remove();
      // v3.5.224：只有最后一个玩法层离场才撤标记（同层内还有兄弟层时不撤）
      // v3.5.264：迷你玩法层（.mg-overlay）也占着这个标记，两类层都不在时才撤
      if (!document.querySelector("#game > .game-layer, #game > .mg-overlay")) document.body.classList.remove("game-layer-open");
      try {
        options.onCancel?.();
      } catch (err) {
        console.error("[GameKit] onCancel 清理异常:", err);
      }
      lifecycle?.finish();
    }
    /* v3.5.238：转屏 / 改尺寸后保留玩法内容的阅读位置。
       —— 来历：320×480 下把 wall 卡滚到 50%（scrollTop 389 / 可滚 778），切到 844×390 后
          可滚高度只剩 354：浏览器先把 scrollTop 夹到 354，玩家在横屏看到的是卡片底部
          「确认张贴」，一停手就可能误提交；转回竖屏又停在 100%，阅读位置整体漂走。
       —— 做法：scroll 事件不冒泡，用捕获阶段监听层内所有滚动容器，记录 scrollTop 与当次可滚高度；
          尺寸变化后等两帧（布局重排完成）按比例还原。偏差 ≤2% 或 ≤4px 就不动。
       —— 坑：尺寸变化那一拍浏览器会把越界的 scrollTop 夹回去并补发一次 scroll，
          若不屏蔽，这条「夹紧后的 scroll」会把记录覆盖成 100%（实测 wall 卡就是这么坏的，
          proofread 因为横屏仍装得下、没被夹，所以看起来正常）。故变化期间 700ms 内不记。 */
    const scrollMemo = new WeakMap();
    let suppressMemoUntil = 0;
    const onScrollCapture = (e) => {
      const t = e.target;
      if (!t || t.nodeType !== 1) return;
      if (performance.now() < suppressMemoUntil) return;   // 忽略尺寸变化引起的夹紧式滚动
      const max = t.scrollHeight - t.clientHeight;
      if (max > 4) scrollMemo.set(t, { top: t.scrollTop, max });
    };
    layer.addEventListener("scroll", onScrollCapture, true);
    function restoreScrollRatio() {
      for (const el of [layer, ...layer.querySelectorAll("*")]) {
        const memo = scrollMemo.get(el);
        if (!memo || memo.max <= 4) continue;
        const ratio = memo.top / memo.max;
        const max = el.scrollHeight - el.clientHeight;
        if (max <= 4) continue;
        const want = Math.round(ratio * max);
        if (Math.abs(el.scrollTop - want) > Math.max(4, max * 0.02)) el.scrollTop = want;
        // 还原后把记录改成新布局下的值，下次转屏从当前位置继续算
        scrollMemo.set(el, { top: el.scrollTop, max });
      }
    }
    /* v3.5.240：层内容比视口高时就地给滚动能力，不再只认「矮屏」这一档。
       —— 来历：CSS 只把「浮层可滚」写在 @media (max-height: 600px) 里（v3.5.193/194/196 的窄高屏
          遗产）。桌面窗口高度落在 601~695 这一常见区间（1366×768 笔记本去掉浏览器 UI 约 620、
          Windows 125% 缩放同理）时媒体查询不命中：jigsaw 内容 651px、flag 638、weave/mirror 630，
          而 overflow 仍是 visible——底部「确认」整块落在屏外，鼠标滚轮也滚不动，玩家只能点
         「跳过这个玩法」脱身，等于这个玩法做不完。
       —— 做法：层挂上后、每次改尺寸后、层内节点有增删后各量一次 scrollHeight-clientHeight；
          >2px 且当前 overflow-y 还是 visible（窄高屏 CSS 已 auto，不重复处理）时补内联滚动与
          顶对齐（flex 居中在溢出时会把顶部一起切掉，顶对齐才能从第一行读起）；溢出消失即撤掉
          内联，恢复各玩法自己的布局。
       —— 门槛 2px 与探测脚本同口径；1440×900 / 1024×768 实测 0 个玩法层触发，正常场面不受影响。 */
    function fitLayerScroll() {
      if (cleaned || !layer.isConnected) return;
      const over = layer.scrollHeight - layer.clientHeight;
      const cs = getComputedStyle(layer);
      if (over > 2 && cs.overflowY === "visible" && /flex/.test(cs.display)) {
        if (layer.dataset.gkFit) return;   // 已经补过，不重复写（避免每次测量都触发样式重算）
        layer.dataset.gkFit = "1";
        layer.style.overflowY = "auto";
        layer.style.webkitOverflowScrolling = "touch";
        layer.style.overscrollBehavior = "contain";
        // 主轴方向决定「顶对齐」该写在哪个属性上：column 层用 justify-content，row 层用 align-items
        if (cs.flexDirection === "column") layer.style.justifyContent = "flex-start";
        else if (cs.flexDirection === "row") layer.style.alignItems = "flex-start";
        if ((parseFloat(cs.paddingTop) || 0) < 14) layer.style.paddingTop = "14px";
        if ((parseFloat(cs.paddingBottom) || 0) < 20) layer.style.paddingBottom = "20px";
      } else if (layer.dataset.gkFit && over <= 2) {
        // 转屏/改字号后重新装得下了：撤掉内联，交还玩法自己的居中布局
        delete layer.dataset.gkFit;
        layer.style.overflowY = "";
        layer.style.webkitOverflowScrolling = "";
        layer.style.overscrollBehavior = "";
        layer.style.justifyContent = "";
        layer.style.alignItems = "";
        layer.style.paddingTop = "";
        layer.style.paddingBottom = "";
      }
    }
    // 节流：玩法内容常在选中/展开后动态增删，逐次同步测量会把布局抖动放大
    const queueFit = () => {
      clearTimeout(fitTimer);
      fitTimer = setTimeout(() => requestAnimationFrame(fitLayerScroll), 60);
    };
    // 首测放在挂载后两帧（各玩法 handler 在 createShell 返回后立即填 innerHTML）
    requestAnimationFrame(() => requestAnimationFrame(queueFit));
    // 只监听子节点增删：监听 style/class 会被自己写入的内联样式反复触发
    fitObserver = typeof MutationObserver === "function"
      ? new MutationObserver(queueFit)
      : null;
    fitObserver?.observe(layer, { childList: true, subtree: true });

    function onViewportChange() {
      suppressMemoUntil = performance.now() + 700;
      clearTimeout(rotTimer);
      rotTimer = setTimeout(() => {
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (cleaned) return;
          restoreScrollRatio();
          fitLayerScroll();   // v3.5.240：改尺寸后同步重判是否需要滚动
        }));
      }, 120);
    }
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("orientationchange", onViewportChange);

    // v3.5.179：挂到元素上，供同 kind 重复 createShell 时先收掉旧层（幂等，重复调用无副作用）。
    layer.__gkCleanup = cleanup;

    // v3.4.94：Esc 与「跳过这个玩法」同路径退出；内部玩法若自行消费 Esc（defaultPrevented）则不重复处理。
    layer.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      e.stopPropagation();
      if (cleaned) return;
      exitNode();
    });

    /* 统一收尾：写入记录 → 应用数值/性格/记忆 → 展示结果面板 → 关闭并跳转
       result: { label, text, add?, personality?, memory?, next?, record? } */
    let finishing = false;
    function finish(result) {
      if (cleaned || finishing) return;   // 同一次交互只结算一次
      finishing = true;
      const matched = result || {};
      resultSettled = true;      // v3.5.168：之后无论点「继续」还是按 Esc，都按这次匹配的 next 分支走
      resultNext = matched.next;
      if (typeof matched.record === "function") matched.record();
      // 结果音效（v2.9.7）：完美 / 失败两档，其余静默
      window.GameSfx?.play(matched.tag === "perfect" ? "success"
        : matched.tag === "miss" ? "fail" : null);
      if (matched.add) {
        host.applyAdd?.(matched.add);
        host.updateHeartBar?.();
      }
      if (matched.personality && window.Saves?.addPersonality) {
        for (const dim in matched.personality) window.Saves.addPersonality(dim, matched.personality[dim]);
      }
      if (matched.memory && window.Saves && !window.Saves.isMemoryUnlocked(matched.memory.id)) {
        window.Saves.saveMemory(matched.memory.id, matched.memory.text);
        host.flashHint?.(`✦ 新记忆：${matched.memory.title}`);
      }
      // v3.5.172：结算后收走说明栏（含「跳过这个玩法」），停掉停留提醒 / 自动跳过 / 快通计时器。
      // 结果面板是让玩家读结果的：不能还挂着「跳过这个玩法」，更不能 60 秒后提示去跳过、
      // 180 秒后以「已自动跳过这个玩法」把人直接踢出结果页。Esc 仍可退出（走 exitNode 按 resultNext）。
      clearTimeout(nudgeTimer);
      clearTimeout(autoSkipTimer);
      fastCancel?.();
      helpBar?.remove();
      helpBar = null;
      showReading({
        layer,
        prefix,
        matched,
        onClose: () => { exitNode(); },
      });
      // 结果出现后焦点落到「继续」：说明栏/跳过被收走后键盘焦点不悬空，Enter / Esc 都落在结果面板上。
      layer.querySelector(`.${prefix}-reading-close`)?.focus?.({ preventScroll: true });
    }

    /* v3.4.21 确认按钮提示：按钮灰置（disabled）时补 title/aria-disabled 说明，
       让玩家知道「还要做什么才能点」。观察 layer 内的按钮状态变化，动态同步文案。
       v3.5.319：这条说明原来只活在 title 里——触屏没有 hover，「按钮指着不动」的玩家
       永远读不到原因。现在 ①`.confirm-locked` 有了可见外观（虚线边 + 半透明 + 「未完成」角标，
       CSS 在 style.css）②点一下灰按钮就弹一句顶部提示（disabled 元素不派发 click，
       所以用 pointerdown 捕获 + elementFromPoint 定位命中的按钮）。 */
    const CONFIRM_SEL = 'button[class*="-confirm"], button[class*="-submit"], button[class*="-finish"]';
    function syncConfirmHints() {
      layer.querySelectorAll(CONFIRM_SEL).forEach((btn) => {
        const label = (btn.textContent || "").trim().slice(0, 8) || "确认";
        if (btn.disabled) {
          if (!btn.dataset.hintApplied) {
            btn.dataset.hintApplied = "1";
            btn.title = `还没完成交互——${label} 目前不可用`;
            btn.dataset.lockHint = `「${label}」还不能点：先把这一步做完`;
            btn.setAttribute("aria-disabled", "true");
            btn.classList.add("confirm-locked");
          }
        } else if (btn.dataset.hintApplied) {
          delete btn.dataset.hintApplied;
          delete btn.dataset.lockHint;
          btn.title = "";
          btn.removeAttribute("aria-disabled");
          btn.classList.remove("confirm-locked");
        }
      });
    }
    // 触屏/鼠标点灰按钮 → 顶部提示原因（1.2 秒内不重复刷）
    let lockHintAt = 0;
    layer.addEventListener("pointerdown", (ev) => {
      // disabled 元素的 click 被抑制、事件会落到父层，所以用坐标反查真正命中的元素
      const hit = document.elementFromPoint && document.elementFromPoint(ev.clientX, ev.clientY);
      const btn = hit && hit.closest ? hit.closest(CONFIRM_SEL) : null;
      if (!btn || !btn.disabled) return;
      const now = Date.now();
      if (now - lockHintAt < 1200) return;
      lockHintAt = now;
      const label = (btn.textContent || "").trim().slice(0, 8) || "确认";
      flashAction(btn.dataset.lockHint || `「${label}」还不能点：先把这一步做完`);
    }, true);
    /* v3.5.391 去掉标题与提示结尾的破折号。
       来历：玩法标题大量沿用剧本台词的写法（「调出她裙摆的颜色——」「点击气味卡片辨认——」
       「按顺序点击琴键演奏——」），单独作标题时那个破折号后面什么都没有，看着像话没说完。
       源头在剧本（14 处 prompt）和各玩法代码的默认值与动态 info 里，逐处改必然漏，
       所以在挂载后统一收口：只认「以 —— 结尾」这一个形态，句中破折号不动。
       改完就不再以 —— 结尾，回调不会自触发循环（下面 observe 的是 childList，
       而 textContent 赋值替换子节点、正好走 childList）。 */
    const DASH_SEL = '[class$="-prompt"], [class$="-info"], [class$="-hint"], [class$="-title"]';
    function trimTrailingDash() {
      layer.querySelectorAll(DASH_SEL).forEach((el) => {
        const t = el.textContent || "";
        if (t.endsWith("——") || t.endsWith("--")) {
          el.textContent = t.replace(/[-—]+\s*$/, "").replace(/\s+$/, "");
        }
      });
    }

    if (typeof MutationObserver === "function") {
      const mo = new MutationObserver(() => { trimTrailingDash(); syncConfirmHints(); });
      mo.observe(layer, { subtree: true, childList: true, attributes: true, attributeFilter: ["disabled"] });
      trimTrailingDash();
      syncConfirmHints();
      // 随 cleanup 断开，避免泄漏
      const prevCancel = options.onCancel;
      options.onCancel = () => { try { mo.disconnect(); } catch {} ; prevCancel?.(); };
    }

    return { layer, kind, prefix, nodeId, cleanup, finish, signal: lifecycle?.signal };
  }

  /* v3.4.42 手势演示：需要「按住拖动」的玩法与文案说明的对应关系 */
  const GESTURE_DEMO = {
    rubbing: "像这样来回涂抹",
    tealeaf: "像这样让茶渍流转",
    shadow: "像这样拖动木块",
  };
  function attachGestureDemo(layer, kind) {
    const label = GESTURE_DEMO[kind];
    if (!layer || !label) return;
    try {
      const seen = new Set(JSON.parse(localStorage.getItem("sakura_gesture_demo_v1") || "[]"));
      if (seen.has(kind)) return;
      seen.add(kind);
      localStorage.setItem("sakura_gesture_demo_v1", JSON.stringify([...seen]));
    } catch (e) { /* 存不了就每次都演示，无害 */ }

    const start = () => {
      if (!layer.isConnected) return;
      const canvas = layer.querySelector("canvas");
      if (!canvas) return;
      const r = canvas.getBoundingClientRect();
      if (r.width < 60 || r.height < 40) return;
      const finger = document.createElement("div");
      finger.className = "gesture-demo-finger";
      finger.style.setProperty("--x0", (r.width * 0.18) + "px");
      finger.style.setProperty("--x1", (r.width * 0.82) + "px");
      finger.style.setProperty("--y0", (r.height * 0.5) + "px");
      finger.style.setProperty("--y1", (r.height * 0.62) + "px");
      const tip = document.createElement("div");
      tip.className = "gesture-demo-tip";
      tip.textContent = label;
      const wrap = document.createElement("div");
      wrap.className = "gesture-demo";
      wrap.appendChild(finger);
      wrap.appendChild(tip);
      canvas.parentNode.style.position = canvas.parentNode.style.position || "relative";
      canvas.parentNode.appendChild(wrap);
      const stop = () => wrap.remove();
      const t = setTimeout(stop, 2600);
      layer.addEventListener("pointerdown", () => { clearTimeout(t); stop(); }, { once: true, capture: true });
    };
    // 等玩法把 canvas 画出来（createShell 后 handler 会 innerHTML 重写浮层）
    setTimeout(start, 450);
  }

  /* v3.4.16 统一说明栏（操作 + 目标）+ 跳过按钮
     help = { how: "怎么操作", goal: "目标是什么", tip: "可选补充" }
     说明栏默认展开「首次遇到该玩法」，之后折叠（localStorage 记 kind 集合） */
  const HELP_SEEN_KEY = "sakura_help_seen_v1";
  let helpBarSerial = 0;
  function helpSeenSet() {
    try { return new Set(JSON.parse(localStorage.getItem(HELP_SEEN_KEY) || "[]")); }
    catch { return new Set(); }
  }
  function markHelpSeen(kindName) {
    try {
      const set = helpSeenSet(); set.add(kindName);
      localStorage.setItem(HELP_SEEN_KEY, JSON.stringify([...set]));
    } catch {}
  }
  function attachHelpBar(kindName, help, onSkip) {
    // 单例：任何时刻只允许一个说明栏（跳转/重进玩法时清掉残留）
    document.querySelectorAll(".game-help-bar").forEach((b) => b.remove());
    document.querySelectorAll(".gh-scrim").forEach((s) => s.remove());
    if (!help || (!help.how && !help.goal)) return null;
    const seen = helpSeenSet().has(kindName);
    /* v3.5.226：窄屏（≤480px）首次遇到玩法时，说明栏改成「显式模态」：
       原样式是一张 250×230 的浮卡贴在左上角，在 320×480 上占 37% 屏、盖住横轴/纵轴标签，
       手指点在这片区域等于点空（dragging 平面收不到），玩家以为玩法「点不动」。
       现在首次进入是半透明遮罩 + 居中卡片（明确是阅读步骤），点「知道了」后收成一行胶囊；
       胶囊容器 pointer-events:none，只有「怎么玩 / 展开 / 跳过」吃触摸，其余触摸穿透到玩法区。 */
    /* v3.5.261：横屏手机（844×390）宽度够但高度只有 390，说明栏走非模态浮卡时高 208~228px，
       把玩法左上整片盖住——实测 d3_scentmem 有 9 个卡片/可点元素被它拦住点击、letter_2_pre 两张
       笔迹卡点不到。所以「矮屏」也按窄屏处理：首次一律显式模态（遮罩 + 居中卡片），读完收成胶囊。 */
    const narrow = !!(window.matchMedia && (window.matchMedia("(max-width: 480px)").matches
      || window.matchMedia("(max-height: 600px)").matches));
    const modal = narrow && !seen;
    const toggleLabel = modal ? "知道了" : (seen ? "展开" : "收起");

    const bar = document.createElement("div");
    bar.className = "game-help-bar" + (seen ? " collapsed" : "") + (modal ? " gh-modal" : "");
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "玩法说明");
    const bodyId = `gh-body-${++helpBarSerial}`;
    /* v3.5.239：说明栏也走中文避头尾禁则。
       —— 来历：v3.5.219 只把 kinsokuText 用在对白（打字机/历史），玩法说明栏走 escapeHtml 原样输出。
          实测 320×480 @130% 下 180 条说明文案里有 1 条破折号落在行首
          （doodle 目标「随便画，画完点「完成」——它会读你的情绪。」）。
          kinsokuText 定义在 engine.js 的闭包里且 gamekit 先加载，故由 engine 侧导出到 window。
          说明栏是运行期（进入玩法时）才渲染，那时 engine 一定已加载，取不到就退回原文。 */
    const kin = (t) => (typeof window.__sakuraKinsokuText === "function" ? window.__sakuraKinsokuText(t) : t);
    bar.innerHTML = `
      <div class="gh-head">
        <span class="gh-icon" aria-hidden="true">?</span>
        <span class="gh-title">怎么玩</span>
        <button class="gh-toggle" type="button" aria-expanded="${seen ? "false" : "true"}" aria-controls="${bodyId}">${toggleLabel}</button>
      </div>
      <div class="gh-body" id="${bodyId}">
        ${help.how ? `<div class="gh-row"><b>操作</b>${escapeHtml(kin(help.how))}</div>` : ""}
        ${help.goal ? `<div class="gh-row"><b>目标</b>${escapeHtml(kin(help.goal))}</div>` : ""}
        ${help.tip ? `<div class="gh-row gh-tip"><b>提示</b>${escapeHtml(kin(help.tip))}</div>` : ""}
        ${help.last ? `<div class="gh-row gh-last"><b>收尾</b>${escapeHtml(kin(help.last))}</div>` : ""}
      </div>
      <button class="gh-skip" type="button">跳过这个玩法</button>
    `;
    const body = bar.querySelector(".gh-body");
    const toggle = bar.querySelector(".gh-toggle");
    const syncBody = () => { body.style.display = bar.classList.contains("collapsed") ? "none" : ""; };
    syncBody();
    /* v3.5.226：模态卡片的「知道了」与遮罩点击都走这里——收起成一行胶囊并撤掉遮罩 */
    const collapseHelp = () => {
      bar.classList.remove("gh-modal");
      bar.classList.add("collapsed");
      toggle.textContent = "展开";
      toggle.setAttribute("aria-expanded", "false");
      syncBody();
      if (bar.__ghScrim) { bar.__ghScrim.remove(); bar.__ghScrim = null; }
      markHelpSeen(kindName);
    };
    toggle.addEventListener("click", () => {
      if (bar.classList.contains("gh-modal")) { collapseHelp(); return; }
      const collapsed = bar.classList.toggle("collapsed");
      toggle.textContent = collapsed ? "展开" : "收起";
      toggle.setAttribute("aria-expanded", String(!collapsed));
      syncBody();
      if (collapsed) markHelpSeen(kindName);
    });
    if (!seen) markHelpSeen(kindName);
    // 遮罩：窄屏首次阅读态才挂，点一下等同「知道了」
    if (modal) {
      const scrim = document.createElement("div");
      scrim.className = "gh-scrim";
      scrim.setAttribute("aria-hidden", "true");
      (document.getElementById("game") || document.body).appendChild(scrim);
      scrim.addEventListener("pointerdown", (e) => { e.preventDefault(); collapseHelp(); });
      bar.__ghScrim = scrim;
    }

    bar.querySelector(".gh-skip").addEventListener("click", (e) => {
      e.stopPropagation();
      onSkip();
    });
    // v3.4.94：说明栏是 layer 的兄弟节点，焦点可能在「怎么玩」开关或跳过上；
    // 这里也接 Esc，保证从说明栏按 Esc 与层内按 Esc 一样能退出。
    bar.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      e.stopPropagation();
      onSkip();
    });
    (document.getElementById("game") || document.body).appendChild(bar);
    return bar;
  }

  /* 关闭浮层后的统一跳转：优先使用结果指定的 next，否则走节点默认 next */
  function jumpNext(nodeId, override) {
    const node = typeof SCRIPT !== "undefined" ? SCRIPT[nodeId] : null;
    const jumpTo = override || (node && node.next);
    if (jumpTo) host.gotoNode?.(jumpTo);
  }

  /* 统一结果面板（prefix 决定类名前缀，如 br / tc / fd / postcard） */
  /* v3.5.175：结果面板补无障碍语义。结算后焦点落在「继续」按钮上，原来读屏只会念「继续 按钮」，
     刚结算出的标题与说明完全听不到。外层玩法层已是 role="dialog"，这里用 role="group"（不嵌套 dialog），
     标题/正文各带唯一 id 由面板 aria-labelledby / aria-describedby 关联；「继续」按钮再用
     aria-describedby 指向标题与正文，焦点一落上去就把结果念出来，按 Enter 照旧继续。
     不挂实时状态语义：动态插入的实时区初始内容常不被播报，还会与焦点朗读重复。 */
  let readingSerial = 0;
  function showReading({ layer, prefix, matched, onClose }) {
    const reading = document.createElement("div");
    reading.className = `${prefix}-reading`;
    const uid = `${prefix}-reading-${++readingSerial}`;
    const titleId = `${uid}-title`;
    const textId = `${uid}-text`;
    reading.setAttribute("role", "group");
    reading.setAttribute("aria-labelledby", titleId);
    reading.setAttribute("aria-describedby", textId);
    reading.innerHTML = `<div class="${prefix}-reading-title" id="${titleId}">${escapeHtml(matched.label || "")}</div>
      <div class="${prefix}-reading-text" id="${textId}">${escapeHtml(matched.text || "")}</div>
      <button class="${prefix}-reading-close" type="button" aria-describedby="${titleId} ${textId}">继续</button>`;
    reading.querySelector(`.${prefix}-reading-close`).addEventListener("click", () => {
      reading.remove();
      layer.classList.remove("gk-has-reading");
      onClose();
    });
    /* v3.5.463：后日谈五层（postcard / timeline / triage / wall / proofread）的层是 flex 横排居中，
       结果面板作为第二个子项会被排到卡片右边、把卡片挤窄（320×480 卡片仅 110px 宽、390×844 卡片
       144×949 按钮掉出视口）。给层挂 gk-has-reading，CSS 里把这五层在结果态改成竖排整层可滚。 */
    layer.classList.add("gk-has-reading");
    layer.appendChild(reading);
  }

  /* ---------- 进度文案 ---------- */
  function formatProgress(count, total, verb) {
    return `${verb || "已处理"} ${count} / ${total}`;
  }

  // v3.5.150：jumpNext 外露给 lazy-loader——玩法 chunk 连续加载失败时要能按节点 next 跳过这一小段，
  // 否则玩家会停在「浮层没打开、节点也推不动」的死点上。
  window.GameKit = { attachHost, register, has, types, run, createShell, showReading, formatProgress, escapeHtml, flashHint, attachHelpBar, jumpNext, host };
})();