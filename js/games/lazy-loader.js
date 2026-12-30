/* ========================================
   樱时信笺 · 玩法按需加载器 (games/lazy-loader.js) v3.4.93
   —— 首屏只加载菜单与引擎；玩法模块在进入对应玩法节点时才 import。
   机制：先为每个玩法注册一个占位 handler，engine 的通用分发与 triage/wall/proofread
        分支无需改动；占位 handler 加载模块后，模块内的 register() 会覆盖占位，
        再调用 GameKit.run 执行真实玩法。
   依赖：window.GameKit（必须在 gamekit.js 之后、engine.js 之前加载）。
   ======================================== */
(function () {
  "use strict";

  const MODULES = {
    afterword: {
      file: "js/games/afterword.js",
      types: ["postcard", "timeline", "triage", "wall", "proofread"],
    },
    senses: {
      file: "js/games/senses.js",
      types: ["timecapsule", "fold", "mimic", "season", "breath", "reflection", "lightdraw", "pulse"],
    },
    craft: {
      file: "js/games/craft.js",
      types: ["origami", "jigsaw", "mosaic", "weave", "dye", "stele", "palette", "lantern", "mirror", "chess", "flag", "drum", "piano"],
    },
    nature: {
      file: "js/games/nature.js",
      types: ["astronomy", "wind", "rain", "constellation", "foggy", "kite", "orbit", "firefly", "windchime", "starchart", "eclipse", "celestial", "vane"],
    },
    perception: {
      file: "js/games/perception.js",
      types: ["tarot", "dreamweave", "stethoscope", "puzzle", "perfume", "tea", "dice", "decode", "rubbing", "collect", "focus", "scentmem", "tealeaf", "sugar"],
    },
    mechanism: {
      file: "js/games/mechanism.js",
      types: ["dial", "chime", "hourglass", "lock", "compass", "telegraph", "balance", "pendulum", "metronome", "tuning", "abacus", "gear", "sundial", "clepsydra"],
    },
    imagery: {
      file: "js/games/imagery.js",
      types: ["shadow", "candle", "stamp", "astrolabe", "sandpaint", "kaleido", "topo", "windmill", "ripple", "bottle", "echoloc", "lens"],
    },
    direct: {
      file: "js/games/direct.js",
      types: ["doodle", "collage", "photo", "rhythm", "scent", "silenceChoice", "touch", "temperature", "handwriting", "spectrum"],
    },
  };

  // v3.4.93：记录 CSP 拦截的具体指令。
  // 动态 import 被 CSP 拦截时，浏览器只在控制台报 “Failed to fetch dynamically imported module”；
  // 这里把 securitypolicyviolation 的 effectiveDirective 留给错误提示与自动化测试，
  // 避免只看到“加载失败”却不知道是哪条指令拦的。
  const cspViolations = [];
  window.__CSP_VIOLATIONS__ = cspViolations;
  document.addEventListener("securitypolicyviolation", (event) => {
    const item = {
      directive: event.effectiveDirective || event.violatedDirective || "unknown",
      blockedURI: event.blockedURI || "",
      sourceFile: event.sourceFile || "",
      lineNumber: Number(event.lineNumber || 0),
      disposition: event.disposition || "",
      at: Date.now(),
    };
    cspViolations.push(item);
    console.error(`[csp] 已拦截 ${item.blockedURI || "资源"}（${item.directive}）`);
  });

  // 版本号从自身 script 的 ?v= 读取，保证动态 import 与当前页面同批；不另写死版本。
  const selfScript = document.currentScript
    || document.querySelector('script[src*="games/lazy-loader.js"]');
  let VERSION = "";
  try {
    VERSION = new URL(selfScript?.src || "", document.baseURI).searchParams.get("v") || "";
  } catch (_) { VERSION = ""; }

  const typeToModule = new Map();
  for (const [name, mod] of Object.entries(MODULES)) {
    for (const type of mod.types) typeToModule.set(type, name);
  }

  const loadPromises = new Map();
  const loaded = new Set();
  let cssPromise = null;

  function ensureGamesCss() {
    if (cssPromise) return cssPromise;
    // 已经由别的路径加载过则不重复插入
    if (document.querySelector('link[data-games-css="1"]')) {
      cssPromise = Promise.resolve(true);
      return cssPromise;
    }
    cssPromise = new Promise((resolve, reject) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.dataset.gamesCss = "1";
      const base = new URL("css/games.css", document.baseURI);
      if (VERSION) base.searchParams.set("v", VERSION);
      link.href = base.href;
      link.onload = () => resolve(true);
      link.onerror = () => reject(new Error("games.css 加载失败"));
      document.head.appendChild(link);
    }).catch((err) => {
      cssPromise = null;
      throw err;
    });
    return cssPromise;
  }

  /* v3.5.150：加上退避重试。
     —— 来历：线上静态托管偶发返回 503（实测 /js/games/imagery.js 一次 503、重试即 200）。
        原来一次 import 失败就只剩一句提示：玩法浮层根本没打开，节点也推不动，
        玩家会永远停在那个玩法节点上（线上试玩实测卡在 d3_spectrum）。
     —— 重试带 retry=N 查询串：既绕开浏览器/Service Worker 里那条失败的缓存条目，
        也不影响首次成功时的 URL 与 SW 预缓存键。 */
  const RETRY_DELAYS = [300, 900];

  /* v3.5.152：卡住与失败不是一回事。
     —— 重试只能处理“请求失败”；如果请求一直挂着不返回（弱网、连接半死、代理吞包），
        Promise 既不 resolve 也不 reject，占位 handler 什么也不会做：浮层不开、没提示、
        节点不推进，玩家面对一个空屏，和 v3.5.150 修的那个死点表现一模一样。
     —— 这里加两个看护点：8 秒还没回来先给一句“正在加载”；45 秒仍没回来按失败处理，
        走同一条跳过路径。慢网用户最多多等一会儿，不会永远等。
     —— 测试用 window.__GAME_LAZY_TIMEOUTS__ 覆盖成毫秒级，不用真等 45 秒。 */
  const WATCHDOG = Object.assign({ slow: 8000, giveUp: 45000 }, window.__GAME_LAZY_TIMEOUTS__ || {});

  /* v3.5.167：加载间隙的可见提示条。
     —— v3.5.162 为了不让玩家把玩法节点点过去，占位期把对话框藏了；可玩法包慢的时候
        （弱网 / 连接半死）这段时间屏幕上是纯空白：没有对白、没有浮层，直到 8 秒慢提示才有一句话，
        玩家不知道自己是在等、还是卡住了。现在占位超过 WAIT_TIP.delay 毫秒就挂一个小提示条
        「玩法准备中…」：包回来 / 超时 / 失败收尾时由占位自己收起；返回标题、读档换节点、重开
        这类「占位还挂着但玩家已经走了」的情况由看门狗定时器按 nodeChangedSince 收走。
     —— 故意不给 class 属性、id 也不以 -layer 结尾：engine 的 hasActiveInteractionLayer() 与试玩的
        浮层统计都按「#game 下 class 以 -layer 结尾的子节点」认互动层，提示条不能被当成浮层。
     —— 测试用 window.__GAME_LAZY_TIMEOUTS__.waitTip 覆盖延迟（毫秒）。 */
  const WAIT_TIP = {
    id: "lazy-wait-tip",
    text: "玩法准备中…",
    delay: Number.isFinite(Number((window.__GAME_LAZY_TIMEOUTS__ || {}).waitTip))
      ? Number(window.__GAME_LAZY_TIMEOUTS__.waitTip)
      : 300,
  };
  // 同一时刻只留一个提示条：activeTip = { el, owner: { nodeId, entrySeq }, watch }
  let activeTip = null;
  function hideWaitTip(el) {
    if (!activeTip) return;
    if (el && activeTip.el !== el) return;   // 传了 el 就只收自己挂的那一条
    clearInterval(activeTip.watch);
    activeTip.el.remove();
    activeTip = null;
  }
  function showWaitTip(owner) {
    if (activeTip) {
      // 上一条的主人已经换走（提示等看门狗来收的那几十毫秒里新占位又进来了）：直接顶掉
      if (!nodeChangedSince(activeTip.owner.nodeId, activeTip.owner.entrySeq)) return null;
      hideWaitTip();
    }
    const tip = document.createElement("div");
    tip.id = WAIT_TIP.id;
    tip.setAttribute("role", "status");
    tip.setAttribute("aria-live", "polite");
    // v3.5.446：等待提示条原来写死 15px / 字距 2px，玩家把界面字号调到 130% 时仍按 100% 显示，
    // 与已经放大到 20.8px 的正文并排看就是断层。改 calc 跟随（100% 档数值不变）。
    tip.style.cssText = "position:absolute;left:50%;bottom:24%;transform:translateX(-50%);padding:10px 24px;background:rgba(20,18,32,0.9);border:1px solid rgba(255,200,220,0.4);border-radius:20px;color:#ffd8e4;font-size:calc(15px * var(--ui-scale, 1));line-height:1.7;letter-spacing:calc(2px * var(--ui-scale, 1));z-index:12;pointer-events:none;white-space:nowrap;";
    tip.textContent = WAIT_TIP.text;
    (document.getElementById("game") || document.body).appendChild(tip);
    activeTip = { el: tip, owner, watch: 0 };
    // 占位如果一直不 settle（模块挂住）而玩家已经返回标题 / 读档走了，靠这里把提示条收走
    const watch = setInterval(() => {
      if (!tip.isConnected || activeTip?.el !== tip) { clearInterval(watch); return; }
      if (nodeChangedSince(owner.nodeId, owner.entrySeq)) hideWaitTip(tip);
    }, 200);
    activeTip.watch = watch;
    return tip;
  }

  /* v3.5.151：把失败与重试记下来，别只留在控制台。
     上一轮线上排查只能靠“试玩卡住”这个现象倒推，事后无法知道到底哪个 chunk 失败了几次；
     现在 __GAME_LAZY__.failures / retried 可以直接读，自动化与线上排查都靠它。 */
  const failures = [];
  const retried = { total: 0, byModule: {} };

  /* v3.5.169：挂死的包不能让整个模块在这一局里跟着报废。
     —— 来历：v3.5.168 线上全量第一次跑时 sunan_web 的 nature.js 挂住 >45s，看护链按设计跳过
        constellation 让玩家继续；但那条 import 既不 resolve 也不 reject，loadPromises 里永远留着
        它——之后每次再进同模块的玩法节点（如星图 / 风筝 / 萤火……）拿到的还是这条永挂的 Promise，
        只能再等一个 45 秒再被跳过。
     —— 处置：超时跳过时把这次载入作废（invalidateHungModule）：令牌置 cancelled 让旧循环不再
        后台重试；摘掉 loadPromises 缓存项；hungRetries[name] +1，下次 import 换到 retry=N 号 URL
        —— 同 URL 再 import 只会并回模块表里那条还挂着的旧请求，必须换 URL 才重新发得出去。 */
  const hungRetries = {};      // 模块名 → 超时作废次数（也是下次载入的 retry 序号基数）
  const loadTokens = new Map(); // 模块名 → 当前这次载入的令牌

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function importModuleOnce(name, attemptNo) {
    const mod = MODULES[name];
    if (!mod) return Promise.reject(new Error(`未知玩法模块: ${name}`));
    const url = new URL(mod.file, document.baseURI);
    if (VERSION) url.searchParams.set("v", VERSION);
    // v3.5.169：序号=超时作废基数+本次重试数；首次正常载入序号为 0，URL 与从前完全一致
    if (attemptNo > 0) url.searchParams.set("retry", String(attemptNo));
    // 经典 IIFE 作为 ES module 执行时只依赖 window.GameKit，无 import/export；
    // 动态 import 能利用浏览器模块缓存，并让 SW 按 URL 精确缓存。
    return import(url.href).then(() => {
      if (!mod.types.some((type) => window.GameKit?.has(type))) {
        throw new Error(`${name} 加载后仍未注册玩法`);
      }
      loaded.add(name);
      return true;
    });
  }

  async function importModule(name, token) {
    let lastError = null;
    const base = hungRetries[name] || 0;
    for (let attempt = 0; attempt <= RETRY_DELAYS.length; attempt += 1) {
      if (attempt > 0) {
        retried.total += 1;
        retried.byModule[name] = (retried.byModule[name] || 0) + 1;
        await sleep(RETRY_DELAYS[attempt - 1]);
      }
      // v3.5.169：这次载入已被超时作废（别的节点已开了新一轮）——旧循环不再后台重试
      if (token?.cancelled) throw lastError || new Error(`${name} 载入已作废`);
      const violationsBefore = cspViolations.length;
      try {
        return await importModuleOnce(name, base + attempt);
      } catch (err) {
        lastError = err;
        // CSP 拦截是策略问题，重试只会再撞一次同一堵墙、还多刷几条控制台错误。
        if (cspViolations.length > violationsBefore) throw err;
      }
    }
    throw lastError || new Error(`${name} 加载失败`);
  }

  /* 连续失败后的兜底：按节点自己的 next 跳过这一小段。
     和「跳过这个玩法」按钮走同一条 jumpNext，不另造一套推进逻辑；
     节点没有 next 时返回 false，调用方据此提示“请重试”，不假装已经跳过。 */
  function skipBrokenNode(nodeId) {
    if (!nodeId) return false;
    const node = window.__SAKURA_STORY__?.[nodeId];
    const next = node?.next || node?.fallback?.next || "";
    if (!next || typeof window.GameKit?.jumpNext !== "function") return false;
    window.GameKit.jumpNext(nodeId);
    return true;
  }

  function loadModule(name) {
    if (loaded.has(name)) return Promise.resolve(true);
    if (!loadPromises.has(name)) {
      console.info(`[games] 按需加载 ${name}（${MODULES[name]?.types?.length || 0} 个玩法）`);
      const token = { cancelled: false };
      // v3.5.170：这一轮载入的「闸门」——对冲请求先回来时由 hedgeModule 兑现它，
      // 让正在等 loadModule 的所有调用方（占位 handler）立刻走成功路径，而不是死等原请求。
      const gate = new Promise((resolve) => { token.releaseGate = resolve; });
      loadTokens.set(name, token);
      const p = Promise.race([Promise.all([ensureGamesCss(), importModule(name, token)]).then(() => true), gate]).then((v) => v === true).catch((err) => {
        // v3.5.169：只清自己这一条——超时作废后旧请求可能很晚才 reject，不能误删新一轮的缓存项
        if (loadPromises.get(name) === p) loadPromises.delete(name);
        throw err;
      });
      loadPromises.set(name, p);
    }
    return loadPromises.get(name);
  }

  /* v3.5.169：超时跳过时作废这次挂住的载入（见 hungRetries 注释）。 */
  function invalidateHungModule(name) {
    if (loaded.has(name)) return;
    const token = loadTokens.get(name);
    if (token) { token.cancelled = true; loadTokens.delete(name); }
    loadPromises.delete(name);
    hungRetries[name] = (hungRetries[name] || 0) + 1;
  }

  /* v3.5.170：慢到「慢提示」那一刻（默认 8 秒）还没回来，别干等 45 秒再跳过整段玩法——
     并行再发一条换 URL（retry=N）的「对冲请求」，哪条先回来算哪条。
     —— 来历：v3.5.168 线上全量首次跑时 sunan_web 的 nature.js 挂住 >45s，看护链只能跳过
        constellation，那段玩法对玩家就是丢了；若只是连接半死，另开一条新 URL 往往很快回来。
     —— 序号取「作废基数 + 重试档数 + 对冲序号」，不会和正常重试的 retry=1/2 撞键
        （同 URL 会并回模块表里那条挂住的旧请求，对冲必须换一条没发过的 URL）。
     —— 对冲失败不报错也不记失败：原请求与 45 秒看护链照旧；两条都回来时模块可能执行两次，
        玩法模块都是 IIFE 只做 register()（同实现覆盖注册表，无顶层全局副作用），可接受。 */
  const hedged = { total: 0, succeeded: 0, byModule: {} };
  let hedgeSeq = 0;

  function hedgeModule(name) {
    if (loaded.has(name)) return Promise.resolve(true);
    hedgeSeq += 1;
    const seq = (hungRetries[name] || 0) + RETRY_DELAYS.length + 1 + hedgeSeq;
    hedged.total += 1;
    hedged.byModule[name] = (hedged.byModule[name] || 0) + 1;
    return importModuleOnce(name, seq).then(() => {
      hedged.succeeded += 1;
      if (loaded.has(name)) {
        // v3.5.170 修正：对冲成功要走「当前这轮 loadModule 的闸门」放行，而不是只喊自己那个占位。
        // 线上 3.5.170 首跑暴露：上一位占位超时作废后才发回的旧对冲成功时，当前 d3_tarot 的占位
        // 还在等自己那一轮 loadModule（及其令牌），结果模块明明已 loaded+注册，占位却一直不 settle，
        // 界面被收住（对话框 hidden）、玩家卡在该节点。现在令牌带 releaseGate，成功时兑现当前等待者。
        const token = loadTokens.get(name);
        if (token) {
          token.cancelled = true;
          loadTokens.delete(name);
          if (typeof token.releaseGate === "function") token.releaseGate(true);
        }
        loadPromises.set(name, Promise.resolve(true));
      }
      return true;
    }).catch(() => false);
  }

  function recordFailure(moduleName, type, nodeId, reason, skipped, extra) {
    failures.push(Object.assign({
      module: moduleName,
      type,
      nodeId: nodeId || "",
      reason,
      skipped,
      retries: retried.byModule[moduleName] || 0,
      at: Date.now(),
    }, extra || {}));
  }

  /* v3.5.162：占位期间的界面「收住 / 放开」。
     —— 通用玩法分发不隐藏对话框（隐藏本来是 createShell 干的），玩法包没回来的那几秒，
        对话框还停在上一节点的文字上；玩家习惯性再点一下就走 advance() → gotoNode(node.next)，
        整个玩法节点被静默跳过（实测 d2_dreamweave 一下点成 d3_tarot）。
     —— 收住：藏对话框 + 挂 pendingInteraction（advance() 与空格/回车都因此停住）。
        放开：只把对话框恢复成进入本节点前的样子（keepDialog 的玩法要看到它），并清 pendingInteraction，
        交还给真实 handler；没能跳过时也靠它把界面还给玩家。 */
  function holdUiForPendingLoad() {
    const dialog = document.getElementById("dialog-box");
    const wasHidden = !dialog || dialog.classList.contains("hidden");
    dialog?.classList.add("hidden");
    const state = window.__game?.state;
    if (state) state.pendingInteraction = true;
    return wasHidden;
  }
  function releaseUiAfterPendingLoad(wasHidden) {
    if (!wasHidden) document.getElementById("dialog-box")?.classList.remove("hidden");
    const state = window.__game?.state;
    if (state) state.pendingInteraction = false;
  }

  /* v3.5.162：玩家已经不在这个节点上了（返回标题 / 读档 / 重开 / 别处跳转），迟到的包不能再开浮层。
     以前会照着旧 nodeId 调 GameKit.run，旧节点的浮层直接盖在新节点上
     （实测 dreamweave-layer 与 tarot-layer 叠在一起）。
     v3.5.163：返回标题时 currentNode 是 null——旧写法 `!!current && …` 把 null 当成「没变」，
     于是包回来后在标题页上开了个 dreamweave-layer。现在只要状态在，就严格比对 currentNode。
     v3.5.165：读档回「同一节点」（restoring）时 currentNode 还是这个节点 ID，只比它拦不住——
     上一次占位以为「没换走」照常开层，新一次进入也开一次，实测叠出两个 dreamweave-layer。
     引擎现在每真进一次节点就把 state.nodeEnterSeq +1；占位进来时记下当时的序号，
     序号对不上同样算「已换走」。 */
  function nodeChangedSince(nodeId, entrySeq) {
    if (!nodeId) return false;
    const state = window.__game?.state;
    if (!state) return false;              // 拿不到引擎状态（非页面环境）就按原行为继续
    if (state.currentNode !== nodeId) return true;   // 换了节点 / 返回标题（null）
    return entrySeq !== undefined && entrySeq !== null && state.nodeEnterSeq !== entrySeq;
  }
  const staleOpens = [];

  function installStub(type, moduleName) {
    if (window.GameKit.has(type)) return;
    window.GameKit.register(type, (config, nodeId) => {
      // v3.5.165：记下进入这一刻的节点序号——读档 restoring 回同一节点会换成新序号
      const entrySeq = window.__game?.state?.nodeEnterSeq;
      let settled = false;         // 已运行 / 已超时跳过，二者只能发生一次
      let slowTimer = 0;
      let giveUpTimer = 0;
      let tipTimer = 0;            // v3.5.167：延迟挂出「玩法准备中…」的定时器
      let tipEl = null;            // 本占位自己挂出的提示条（收尾只收这一条）
      let hedgeDone = false;       // v3.5.170：本次占位是否已发过对冲请求
      const clearWatchdogs = () => {
        if (slowTimer) clearTimeout(slowTimer);
        if (giveUpTimer) clearTimeout(giveUpTimer);
        if (tipTimer) clearTimeout(tipTimer);
        if (tipEl) { hideWaitTip(tipEl); tipEl = null; }
      };

      // 占位接管的第一件事：把界面收住，别让这一秒的「空白期」被点过去
      const dialogWasHidden = holdUiForPendingLoad();
      // v3.5.167：空白期超过 WAIT_TIP.delay 还没回来就给个看得见的反馈，别让玩家对着空屏猜
      tipTimer = setTimeout(() => {
        if (settled) return;
        if (nodeChangedSince(nodeId, entrySeq)) return;
        tipEl = showWaitTip({ nodeId, entrySeq });
      }, WAIT_TIP.delay);

      slowTimer = setTimeout(() => {
        if (settled) return;
        // v3.5.166：玩家可能早就返回标题 / 读档换节点了——提示只给还在等这个节点的人看。
        // 否则 8 秒后会在标题页或别的节点上凭空弹一句「玩法资源正在加载，网络慢时会多等一会儿」。
        if (nodeChangedSince(nodeId, entrySeq)) return;
        window.GameKit.host?.flashHint?.("玩法资源正在加载，网络慢时会多等一会儿");
        // v3.5.170：慢到这一拍还没回来，就并行发一条换 URL 的对冲请求；对冲先回来时
        // 由 hedgeModule 兑现当前这轮 loadModule 的闸门，下面的 .then 立刻照常开层
        if (hedgeDone || loaded.has(moduleName)) return;
        hedgeDone = true;
        hedgeModule(moduleName);
      }, WATCHDOG.slow);

      giveUpTimer = setTimeout(() => {
        if (settled) return;
        settled = true;
        clearWatchdogs();
        // v3.5.169：不管玩家还在不在这个节点，挂住的这条 import 都要作废——而且必须在 skipBrokenNode
        // 之前：跳过会同步进入下一节点，下一节点若又是同模块玩法，占位会立刻 loadModule，得让它拿到新一轮。
        invalidateHungModule(moduleName);
        // 节点已换走（返回标题 / 读档 / 重开）：界面已由新节点或标题页自己接管，这里什么都不动，也别按旧节点再跳
        if (nodeChangedSince(nodeId, entrySeq)) return;
        const skipped = skipBrokenNode(nodeId);
        if (!skipped) releaseUiAfterPendingLoad(dialogWasHidden);
        const reason = skipped ? "玩法资源加载超时，已跳过这一小段" : "玩法资源加载超时，请检查网络后重试";
        console.error(`[games] ${moduleName} 加载超时（${type}）: ${reason}`);
        recordFailure(moduleName, type, nodeId, reason, skipped, { timeout: true, waitedMs: WATCHDOG.giveUp });
        window.GameKit.host?.flashHint?.(reason);
      }, WATCHDOG.giveUp);

      // v3.5.170：loadModule 内部已把原请求与对冲闸门赛跑，谁先回来走谁的成功路径
      loadModule(moduleName).then(() => {
        // 已经超时跳过时，模块又回来了也不能再开浮层——玩家已经在下一节点。
        if (settled) return;
        settled = true;
        clearWatchdogs();
        if (nodeChangedSince(nodeId, entrySeq)) {
          // 不动界面：新节点（或标题页）已经自己设好了对话框显隐，乱放开会把它弄脏
          staleOpens.push({ module: moduleName, type, nodeId: nodeId || "", at: Date.now() });
          console.warn(`[games] ${moduleName} 包回来了但节点已切换（${nodeId} → ${window.__game?.state?.currentNode}），不再开浮层`);
          return;
        }
        if (!window.GameKit.has(type)) throw new Error(`占位玩法未注册: ${type}`);
        // 先把界面恢复原样，再交给真实 handler（createShell 自己决定要不要藏对话框）
        releaseUiAfterPendingLoad(dialogWasHidden);
        // 此时真实 handler 已覆盖占位；再走一次 run 执行玩法。
        window.GameKit.run(type, config, nodeId);
      }).catch((err) => {
        if (settled) return;
        settled = true;
        clearWatchdogs();
        if (nodeChangedSince(nodeId, entrySeq)) {
          staleOpens.push({ module: moduleName, type, nodeId: nodeId || "", at: Date.now(), failed: true });
          return;
        }
        const lastCsp = cspViolations[cspViolations.length - 1];
        const skipped = lastCsp ? false : skipBrokenNode(nodeId);
        if (!skipped) releaseUiAfterPendingLoad(dialogWasHidden);
        const reason = lastCsp
          ? `玩法资源加载失败：CSP 拦截（${lastCsp.directive}）`
          : skipped
            ? "玩法资源加载失败，已跳过这一小段"
            : "玩法资源加载失败，请检查网络后重试";
        console.error(`[games] ${moduleName} 加载失败（${type}）: ${reason}`, err);
        recordFailure(moduleName, type, nodeId, reason, skipped);
        window.GameKit.host?.flashHint?.(reason);
      });
      return true;
    });
  }

  for (const [type, name] of typeToModule) installStub(type, name);

  window.__GAME_LAZY__ = {
    version: VERSION,
    modules: MODULES,
    cspViolations,
    loaded,
    // v3.5.161：暴露「正在加载中」的模块名——卡在玩法节点时，最先要分清的是
    // 「chunk 还没回来（等）」还是「chunk 回来了但浮层没开（真卡死）」，两者的处置完全不同。
    pending: () => [...loadPromises.keys()].filter((name) => !loaded.has(name)),
    loadModule,
    retryDelays: RETRY_DELAYS.slice(),
    failures,
    retried,
    // v3.5.162：包回来时节点已经换走、因此放弃开浮层的记录（不算失败，单独记账）
    staleOpens,
    watchdog: Object.assign({}, WATCHDOG),
    // v3.5.169：超时作废次数（每作废一次，下次载入的 retry 序号基数 +1，换 URL 重发）
    hungRetries,
    // v3.5.170：慢提示时刻发出的换 URL 对冲请求计数（发出 / 成功 / 按模块）
    hedged,
    // v3.5.167：空白期提示条的配置（延迟 / 文案 / DOM id），供自动化与排查读取
    waitTip: { id: WAIT_TIP.id, text: WAIT_TIP.text, delay: WAIT_TIP.delay },
    moduleOf: (type) => typeToModule.get(type) || null,
  };
})();
