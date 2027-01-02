/* ========================================
   樱时信笺 · 账号与云存档界面（js/account.js）
   设计原则：
   1) 账号是可选增强：账号服务不可用时游戏照常离线玩，只在设置页提示；
   2) 云同步整包上传 Saves.exportData()（9 个本地槽 + 图鉴/关键词/设置等），
      与现有「导出 JSON / 导入 JSON」共用同一套结构；
   3) 冲突必须由用户选择：云端覆盖本机 / 本机覆盖云端，不做静默覆盖；
   4) 所有请求同源 Cookie（HttpOnly），非 GET 带 X-Requested-With。

   v3.5.502 429 退避作用域按服务端真实桶拆分：
   15) 服务端账号操作限流按 profile/password/recovery/delete 各自计数，客户端原先把四个表单与
       云存档恢复/刷新/退出等操作都挂在同一个 "account" 作用域：改密码撞 429 后，保存昵称、
       重新生成找回码、注销、云端恢复、刷新状态与退出确认按钮全被禁用到 15 分钟后。现在四个
       表单分别用 account:profile/password/recovery/delete，云操作/设备操作/退出各自独立作用域。

   v3.5.493 确认块与提示的滚动可见性 / 倒计时滚动：
   14) render() 消费 state.revealKind，把点击后新插入的确认块（download/restore-version/
       guard-force/guard/confirm-guard/logout/conflict）滚入最近可视位置；全局 .acct-message
       仅在 reveal 为真时滚入；tickBackoff 每秒只刷新倒计时文案（reveal:false），不再把玩家拉起。

   v3.5.50 跨标签上传锁：
   12) 同账号上传前先申请账号级互斥锁（Web Locks 优先，老浏览器退化为 localStorage 租约锁）；
       等锁后重读本机同步锚点，另一个标签已传完则跳过，避免两个标签同时 PUT 撞 409。

   v3.5.63 前端退避：
   13) 429 优先读标准 Retry-After，JSON retryAfter 兜底；登录锁定按用户名、
       上传/账号操作按作用域分别倒计时，退避期内禁用对应按钮，自动上传顺延到结束。

   v3.5.47 待核对上传跨刷新保留：
   11) 超时且核对失败时，把 sha256、修订号和稳定的本机内容指纹按账号写入 localStorage；
       刷新/重开页面后重试仍先比对，内容一致直接收尾，不重复 PUT；本机已换档则旧状态作废。
   v3.5.46 长断网自动核对：
   10) 上传超时、且超时后的 GET 核对也失败时，记住本次 payload 的 sha256；
       恢复网络后重试前先再拉一次云端元信息，哈希一致则直接按成功收尾，不再撞 409 冲突。

   v3.4.55 数据安全（修复四条实测可复现的存档丢失 / 串号路径）：
   5) 用本机覆盖云端前先比「进度量」：本机没有存档、或收集进度比云端少时，
      自动同步与手动上传都必须停下来让玩家选择（与服务端两道保护同口径）；
   6) 本机存档记归属：换账号登录时，属于别的账号的存档不会被自动上传；
      退出登录可选「一并清除本机存档」；
   7) 只有本机存档真的有变化才上传；两次上传至少间隔 60 秒；
      页面转入后台或关闭时立即上传（带 keepalive），不再依赖会被浏览器冻结的定时器；
   8) 自动同步失败一律显示在面板上（原先只处理「冲突」，限流与登录过期都被吞掉）；
   9) 云端保留历史版本，可恢复到本机。
   ======================================== */
(function () {
  "use strict";

  // v3.4.55：账号功能由部署决定。content="off"（或没有这个 meta）= 本部署不含账号服务——
  // 不发任何请求、设置页不显示账号区块。此前无论有没有后端都会探测 /api/health，
  // 纯静态部署上每个玩家打开设置页都会多一次 404。
  const rootMeta = document.querySelector('meta[name="gayme-account-api"]');
  const metaValue = rootMeta && rootMeta.content != null ? String(rootMeta.content).trim() : "off";
  // 从本地文件直接打开（file:）时没有同源接口可用，同样视为关闭
  const ACCOUNT_ENABLED = metaValue !== "off" && location.protocol !== "file:";
  const API_PREFIX = ACCOUNT_ENABLED ? metaValue.replace(/\/+$/, "") : "";
  const META_KEY = (username) => `gayme_cloud_meta:${username}`;
  const AUTOSYNC_KEY = "gayme_account_autosync";
  const OWNER_KEY = "gayme_local_owner";       // v3.4.55：本机存档属于哪个账号（用户名小写）
  const DIRTY_KEY = "gayme_cloud_dirty";       // v3.4.55：本机存档自上次成功同步后有没有变化
  // v3.5.47：待核对上传跨刷新保留。只存哈希与修订号，按账号绑定，不存 6 MiB 整包。
  const UNCERTAIN_KEY = "gayme_upload_uncertain";
  // v3.5.50：跨标签上传锁。两个标签共享 localStorage，但不共享 JS 内存；
  // 自动同步或手动上传同时触发时，必须让同账号的 PUT 串行化。
  const UPLOAD_LOCK_KEY = "gayme_cloud_upload_lock";
  const UPLOAD_LOCK_TTL = 120000;              // localStorage 降级锁租约，覆盖 30s 上传超时
  // v3.5.53：拿到跨标签锁后再让出一个短窗口。localStorage 跨渲染进程同步不是瞬时的，
  // 上一个标签刚写完云存档元信息就释放锁时，后一个标签可能读到旧 revision，
  // 于是拿旧 baseRevision 再发一次 PUT，撞 409。50ms 足够让存储同步落地。
  const UPLOAD_LOCK_SETTLE_MS = 50;
  const UPLOAD_LOCK_TIMEOUT = Symbol("upload-lock-timeout");
  const REQUEST_TIMEOUT = 15000;
  const UPLOAD_TIMEOUT = 30000;
  const DEBOUNCE_MS = 5000;                    // 存档变化后等多久上传
  // v3.5.51：接收标签自动补传。源标签自己会在 5s 后上传；如果它在防抖期内被关闭，
  // 接收标签要接手。延迟 8s 是给源标签的 5s 防抖 + keepalive 上传留出收尾时间，
  // 避免源标签已经发出 PUT、接收标签又抢着发第二个。
  const AUTO_CATCHUP_DELAY_MS = 8000;
  const KEEPALIVE_MAX_BYTES = 60 * 1024;       // 带 keepalive 的请求体上限（浏览器约定约 64KB，留余量）
  // v3.4.55 可调参数（测试可经 AccountUI._tune 覆盖）
  const tune = { minUploadIntervalMs: 60000, uploadTimeoutMs: UPLOAD_TIMEOUT };

  const state = {
    root: null,
    ready: false,
    booting: false,
    health: "unknown",          // unknown | ok | down
    me: null,
    session: null,
    cloud: null,                // 云端元信息 {revision, bytes, updatedAt, progress, ...}
    localMeta: null,            // 本机同步锚点 {revision, updatedAt, syncedAt}
    sessions: [],
    view: "login",              // login | register | recover | registered | account
    message: null,              // {type, text}
    recoveryCode: null,
    conflict: null,             // {serverRevision, serverUpdatedAt, serverBytes}（修订号冲突）
    confirmDownload: false,
    busy: false,
    autoSync: false,
    autoPaused: false,
    autoTimer: null,
    suppressSync: false,
    booted: 0,
    authRev: 0,                 // 防止启动探测的迟到响应覆盖刚完成的登录/注册
    // ---- v3.4.55 ----
    guard: null,                // 数据保护拦下了覆盖：{ code, serverRevision, serverUpdatedAt, cloud, local }
    confirmGuard: null,         // 待玩家确认的强制覆盖（同 guard 结构，另带 force）
    ownerMismatch: null,        // 本机存档属于别的账号时的那个账号名
    confirmLogout: false,
    revealKind: null,           // v3.5.493：本次 render 后要滚入视口的确认块（data-acct-reveal）
    quietReveal: false,         // v3.5.493：确认块优先时，紧随其后的说明提示不抢滚动
    history: null,              // 历史版本列表（null = 未读取）
    historyKept: null,
    showHistory: false,
    pendingRevision: null,      // 待恢复到本机的历史修订号
    autoError: null,            // 最近一次自动同步失败 { code, text, at }
    dirty: false,               // 本机存档有未上传的变化
    dirtyGen: 0,                // 变化代数：每次存档写入加一，上传成功时据此判断期间有没有新变化
    catchUpPending: false,      // v3.5.51：本标签是否在替另一个标签补传
    uploadInFlight: false,
    // v3.5.46：超时且核对失败的上传。只记哈希，不保留整包，避免 6 MiB payload 长期占内存。
    // 恢复网络后重试前先拉云端元信息比对：哈希一致说明服务端其实已经写入，直接按成功收尾。
    // v3.5.47：同时写入 localStorage（按账号绑定），刷新/重开页面后仍能先核对再重传。
    uploadUncertain: null,
    lastUploadAt: 0,
    clearedLocally: false,      // 设置页点过「清空」：自动同步暂停，直到玩家上传或恢复
    restoredVersion: null,      // 刚恢复到本机的历史修订号：自动同步暂停
    // v3.5.63：前端退避表。按作用域分开，避免登录锁定连坐注册、上传限流误伤改资料。
    // 值是 { until: 毫秒时间戳, code: 业务错误码 }；只存截止时间，不存请求。
    backoffs: {},
    backoffTimer: null,
  };

  const ERR_TEXT = {
    invalid_username: "用户名需为 3-20 位字母、数字或下划线，且不能纯数字",
    invalid_nickname: "昵称需为 1-24 个字符",
    weak_password: "密码需 8-72 位，且同时包含字母和数字",
    username_taken: "这个用户名已被占用",
    invalid_credentials: "用户名或密码错误",
    locked_out: "失败次数过多，请 15 分钟后再试",
    rate_limited: "操作太频繁，请稍后再试",
    invalid_recovery: "用户名或找回码不正确",
    unauthenticated: "登录已过期，请重新登录",
    save_conflict: "云端存档已被其它设备更新",
    empty_overwrite: "本机没有存档，不能覆盖云端已有的存档",
    progress_shrink: "本机的收集进度比云端少，不能直接覆盖云端",
    saves_too_large: "存档超过云端大小上限，无法上传",
    request_too_large: "上传内容过大，无法上传",
    invalid_saves: "云端存档格式异常，无法恢复；本机存档未改变",
    restore_quota: "本机存储空间不足，无法恢复云端存档；本机存档未改变",
    save_corrupted: "云端存档损坏，请联系管理员",
    csrf_blocked: "请求被安全策略拦截，请刷新页面重试",
    json_required: "请求格式错误",
    invalid_revision: "同步版本无效，请刷新云端状态",
    no_save: "云端还没有存档",
    no_version: "没有这个历史版本",
    ack_required: "请先确认注销账号",
    internal_error: "服务器开小差了，请稍后再试",
    network: "账号服务连接失败，本地存档不受影响",
    timeout: "请求超时，请检查网络后重试",
  };

  /* ---------- 进度量：与服务端 server/progress.mjs 同口径 ----------
     键名必须与 js/saves.js 顶部的常量一致（tests/static.test.mjs 有契约校验）。 */
  const SAVES_KEY = "sakura_letters_saves_v2";
  const AUTOSAVE_KEY = "sakura_letters_autosave_v2";
  const COLLECT_KEYS = [
    "sakura_letters_endings_v2", "sakura_letters_keywords_v2", "sakura_letters_cg_v2",
    "sakura_letters_clues_v2", "sakura_letters_memories_v2", "sakura_letters_composed_v2",
  ];

  function countEntries(value) {
    if (Array.isArray(value)) return value.length;
    if (value && typeof value === "object") {
      if (Array.isArray(value.unlocked)) return value.unlocked.length;
      return Object.keys(value).length;
    }
    return 0;
  }

  // { slots 存档槽数, hasAutosave 有无自动进度, collect 收集进度数, hasProgress }
  function progressOf(records) {
    const rec = records && typeof records === "object" ? records : {};
    const saves = rec[SAVES_KEY];
    const slots = saves && Array.isArray(saves.slots)
      ? saves.slots.filter((slot) => slot && typeof slot === "object").length
      : 0;
    const auto = rec[AUTOSAVE_KEY];
    const hasAutosave = Boolean(auto && typeof auto === "object" && auto.snapshot && typeof auto.snapshot === "object");
    let collect = 0;
    for (const key of COLLECT_KEYS) collect += countEntries(rec[key]);
    return { slots, hasAutosave, collect, hasProgress: slots > 0 || hasAutosave };
  }

  const EMPTY_PROGRESS = Object.freeze({ slots: 0, hasAutosave: false, collect: 0, hasProgress: false });

  // 云端元信息里的进度量（旧版服务端没有这个字段时按「未知」处理，不据此拦截）
  function cloudProgress() {
    const p = state.cloud && state.cloud.progress;
    return p && typeof p === "object" ? p : null;
  }

  function apiBase() {
    if (!ACCOUNT_ENABLED) return null;
    return API_PREFIX; // 空字符串 = 同源
  }

  function errText(code) {
    return ERR_TEXT[code] || ERR_TEXT.network;
  }

  const RETRY_MAX_SECONDS = 900;
  // v3.5.502：与服务端 rateLimit 的桶一一对应——accountLimiter 以 profile/password/recovery/delete
  // 分别计数；原先四个表单共用 "account" 导致改密 429 连带禁掉改名/找回码/注销与云端操作/退出。
  const FORM_SCOPES = {
    login: "login", register: "register", recover: "recover",
    profile: "account:profile", password: "account:password",
    recovery: "account:recovery", delete: "account:delete",
  };
  const ACTION_SCOPES = {
    "owner-adopt": "upload", "owner-keep": "upload", "upload": "upload", "upload-force": "upload",
    "guard-force": "upload", "guard-force-confirm": "upload",
    "download": "cloud", "download-confirm": "cloud", "refresh-cloud": "cloud",
    "restore-version": "cloud",
    "revoke-session": "sessions", "export-data": "sessions",
    "logout-keep": "logout", "logout-clear": "logout",
  };

  // 标准 Retry-After 允许「秒数」或 HTTP 日期；本项目服务端发秒数，这里两种都接。
  function parseRetryAfter(raw) {
    if (raw == null || raw === "") return null;
    const n = Number(raw);
    if (Number.isFinite(n)) return Math.max(1, Math.min(RETRY_MAX_SECONDS, Math.ceil(n)));
    const at = Date.parse(String(raw));
    if (!Number.isNaN(at)) {
      const remain = Math.ceil((at - Date.now()) / 1000);
      return Math.max(1, Math.min(RETRY_MAX_SECONDS, remain));
    }
    return null;
  }

  // 优先标准头；老服务端没有头时继续读 JSON error.data.retryAfter。
  function responseRetryAfter(res, data) {
    return parseRetryAfter(res.headers.get("Retry-After"))
      ?? parseRetryAfter(data && data.error && data.error.data && data.error.data.retryAfter);
  }

  function loginScope(username) {
    return `login:${String(username || "").trim().toLowerCase()}`;
  }

  function backoffRemaining(scope) {
    const item = scope && state.backoffs[scope];
    if (!item) return 0;
    const remain = Math.ceil((item.until - Date.now()) / 1000);
    if (remain > 0) return remain;
    delete state.backoffs[scope];
    return 0;
  }

  function waitText(seconds) {
    const sec = Math.max(1, Math.ceil(Number(seconds) || 0));
    if (sec < 60) return `${sec} 秒`;
    const min = Math.floor(sec / 60);
    const rest = sec % 60;
    return rest ? `${min} 分 ${rest} 秒` : `${min} 分钟`;
  }

  function baseErrText(code) {
    // locked_out / rate_limited 的默认文案自带「请 X 后再试」，动态倒计时前先去掉旧尾巴。
    return errText(code).replace(/，请[^，]*后再试$/, "");
  }

  function backoffText(code, seconds) {
    return `${baseErrText(code)}，请 ${waitText(seconds)}后再试`;
  }

  function ensureBackoffTimer() {
    if (state.backoffTimer) return;
    state.backoffTimer = setInterval(tickBackoff, 1000);
  }

  function startBackoff(scope, e) {
    const explicit = e && Number(e.retryAfter);
    const seconds = Number.isFinite(explicit) && explicit > 0
      ? Math.ceil(explicit)
      : (e && e.status === 429 ? 60 : 0);   // 老服务端连 JSON retryAfter 都没有时，保守退 60 秒
    if (!(seconds > 0)) return 0;
    const capped = Math.max(1, Math.min(RETRY_MAX_SECONDS, seconds));
    state.backoffs[scope] = { until: Date.now() + capped * 1000, code: e.code || "rate_limited" };
    ensureBackoffTimer();
    return capped;
  }

  function showBackoff(scope, code, seconds, formKind = null) {
    const sec = Math.max(1, Math.ceil(Number(seconds) || 0));
    setMessage(backoffText(code, sec), "error", formKind);
    if (state.message) {
      state.message.backoffScope = scope;
      state.message.backoffBase = baseErrText(code);
    }
    ensureBackoffTimer();
    syncFormControls();
  }

  function tickBackoff() {
    let active = false;
    for (const scope of Object.keys(state.backoffs)) {
      if (backoffRemaining(scope) > 0) active = true;
    }
    const msg = state.message;
    if (msg && msg.backoffScope) {
      const remain = backoffRemaining(msg.backoffScope);
      if (remain > 0) {
        msg.text = `${msg.backoffBase}，请 ${waitText(remain)}后再试`;
        paintMessage({ reveal: false });
      } else {
        state.message = null;
        paintMessage({ reveal: false });
      }
    }
    syncFormControls();
    if (!active) {
      clearInterval(state.backoffTimer);
      state.backoffTimer = null;
    }
  }

  function setError(e, scope, formKind = null) {
    const sec = startBackoff(scope, e);
    if (sec > 0) showBackoff(scope, e.code || "rate_limited", sec, formKind);
    else {
      setMessage(errText(e.code), "error", formKind);
      syncFormControls();
    }
  }

  // 登录既有 IP 级限流（login），也有「用户名 + IP」的失败锁定（login:用户名）。
  // 两个都要看：换用户名可以绕开后者，但不能绕开前者。
  function loginBlock(form) {
    const input = form && form.querySelector('input[name="username"]');
    const username = input ? String(input.value || "").trim() : "";
    const specificScope = username ? loginScope(username) : null;
    const candidates = ["login", specificScope].filter(Boolean);
    for (const scope of candidates) {
      const remain = backoffRemaining(scope);
      if (remain > 0) return { scope, code: state.backoffs[scope].code, wait: remain };
    }
    return null;
  }

  function formBlock(kind, form) {
    if (kind === "login") return loginBlock(form);
    const scope = FORM_SCOPES[kind];
    const remain = scope ? backoffRemaining(scope) : 0;
    return remain > 0 ? { scope, code: state.backoffs[scope].code, wait: remain } : null;
  }

  // 直接改按钮 disabled，不重绘表单，避免把用户刚输入的用户名/密码冲掉。
  function syncFormControls() {
    if (!state.root) return;
    for (const kind of Object.keys(FORM_SCOPES)) {
      const form = state.root.querySelector(`form[data-acct-form="${kind}"]`);
      if (!form) continue;
      const btn = form.querySelector('button[type="submit"]');
      if (!btn) continue;
      btn.disabled = Boolean(state.busy || formBlock(kind, form));
    }
    for (const action of Object.keys(ACTION_SCOPES)) {
      const scope = ACTION_SCOPES[action];
      const blocked = backoffRemaining(scope) > 0;
      for (const btn of state.root.querySelectorAll(`[data-acct-action="${action}"]`)) {
        btn.disabled = Boolean(state.busy || blocked);
      }
    }
  }

  async function request(path, { method = "GET", body = null, timeout = REQUEST_TIMEOUT, keepalive = false } = {}) {
    const base = apiBase();
    if (base == null) throw Object.assign(new Error("offline"), { code: "network" });
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    let timedOut = false;
    const timer = ctrl ? setTimeout(() => { timedOut = true; ctrl.abort(); }, timeout) : null;
    const headers = { Accept: "application/json", "X-Requested-With": "gayme-account" };
    const json = body == null ? undefined : JSON.stringify(body);
    if (body != null) headers["Content-Type"] = "application/json";
    let res;
    try {
      res = await fetch(base + path, {
        method,
        headers,
        credentials: "include",
        body: json,
        // keepalive：页面关闭后请求仍能发出。浏览器限制这类请求体约 64KB，超出的退回普通请求
        keepalive: keepalive && json != null && new Blob([json]).size <= KEEPALIVE_MAX_BYTES,
        signal: ctrl ? ctrl.signal : undefined,
      });
    } catch (_) {
      // 超时和断网都会让 fetch 拒绝，但处理方式不同：超时可能云端已经写入，只是响应丢了。
      const code = timedOut ? "timeout" : "network";
      throw Object.assign(new Error(code), { code });
    } finally {
      if (timer) clearTimeout(timer);
    }
    let data = null;
    try { data = await res.json(); } catch (_) {}
    if (!res.ok) {
      const err = new Error((data && data.error && data.error.code) || `http_${res.status}`);
      err.code = (data && data.error && data.error.code) || `http_${res.status}`;
      err.status = res.status;
      err.data = data && data.error && data.error.data;
      // v3.5.63：把标准 Retry-After 带进错误对象，由各业务入口决定怎么退避。
      const retryAfter = responseRetryAfter(res, data);
      if (retryAfter != null) err.retryAfter = retryAfter;
      throw err;
    }
    return data;
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[ch]));
  }

  /* v3.5.475：按 Unicode 码点取头像首字符。
     昵称由服务端按码点允许 1–24 个字符（可用 emoji），旧实现 name.slice(0, 1)
     只取 UTF-16 第一个码元，会把 emoji 截成半个代理对显示成乱码/替换符。 */
  function avatarChar(user) {
    const name = String((user && (user.nickname || user.username)) || "");
    return Array.from(name)[0] || "?";
  }

  function fmtTime(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function bytesText(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1024 / 1024).toFixed(2)} MB`;
  }

  function localSaveInfo() {
    try {
      const slots = (Saves.data && Saves.data.slots) || [];
      const filled = slots.filter(Boolean);
      const latest = filled.slice().sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0))[0];
      return { count: filled.length, latestTime: latest ? latest.timestamp : null };
    } catch (_) {
      return { count: 0, latestTime: null };
    }
  }

  // 本机进度量：只读相关的那几个键，不走完整的导出流程（导出每次要解析上百个键）
  // 大存档会被 saves.js 以 ZL1: 前缀压缩，这里必须先解码再 JSON.parse，
  // 否则进度量会被读成 0，触发“本机进度比云端少”的误拦。
  function readStoredJson(key) {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const codec = window.SavesCodec;
    const decoded = codec && typeof codec.decode === "function" ? codec.decode(raw) : raw;
    return JSON.parse(decoded);
  }

  function localProgress() {
    const records = {};
    for (const key of [SAVES_KEY, AUTOSAVE_KEY, ...COLLECT_KEYS]) {
      try {
        records[key] = readStoredJson(key);
      } catch (_) {
        records[key] = null;
      }
    }
    return progressOf(records);
  }

  function localMetaKey() {
    return state.me && state.me.username ? META_KEY(state.me.username) : null;
  }

  function loadLocalMeta() {
    const key = localMetaKey();
    if (!key) return null;
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
  }

  function saveLocalMeta(meta) {
    const key = localMetaKey();
    if (!key) return;
    state.localMeta = meta;
    try { localStorage.setItem(key, JSON.stringify(meta)); } catch (_) {}
  }

  function autoSyncEnabled() {
    try { return localStorage.getItem(AUTOSYNC_KEY) === "1"; } catch (_) { return false; }
  }

  function setAutoSyncPreference(on) {
    state.autoSync = on;
    try { localStorage.setItem(AUTOSYNC_KEY, on ? "1" : "0"); } catch (_) {}
  }

  /* ---------- v3.4.55 待同步标记：本机存档自上次成功同步后有没有变化 ---------- */
  function loadDirty() {
    try { return localStorage.getItem(DIRTY_KEY) === "1"; } catch (_) { return false; }
  }
  function markDirty() {
    state.dirty = true;
    state.dirtyGen += 1;
    try { localStorage.setItem(DIRTY_KEY, "1"); } catch (_) {}
  }
  function clearDirty() {
    state.dirty = false;
    state.catchUpPending = false;
    try { localStorage.removeItem(DIRTY_KEY); } catch (_) {}
  }

  /* ---------- v3.5.47 待核对上传：刷新 / 重开页面后仍能先比对再重传 ----------
     只存 sha256、baseRevision、变化代数和稳定的本机内容指纹，不存整包。
     账号名一起写入，换账号后不会把别人的待核对状态套过来。 */
  function dropSavedUploadUncertain() {
    try { localStorage.removeItem(UNCERTAIN_KEY); } catch (_) {}
  }

  function clearUploadUncertain() {
    state.uploadUncertain = null;
    dropSavedUploadUncertain();
  }

  function saveUploadUncertain(pending) {
    state.uploadUncertain = pending;
    const username = currentUsername();
    if (!username || !pending || !pending.sha256 || !pending.localKey) return;
    try {
      localStorage.setItem(UNCERTAIN_KEY, JSON.stringify({ ...pending, username }));
    } catch (_) {
      // 私密模式/配额满时退化为仅内存状态，不阻断上传
    }
  }

  function loadUploadUncertain() {
    let data;
    try {
      const raw = localStorage.getItem(UNCERTAIN_KEY);
      if (!raw) return null;
      data = JSON.parse(raw);
    } catch (_) { return null; }
    const valid = data
      && data.username === currentUsername()
      && /^[a-f0-9]{64}$/.test(String(data.sha256 || ""))
      && /^[a-f0-9]{64}$/.test(String(data.localKey || ""))
      && Number.isInteger(data.baseRevision) && data.baseRevision >= 0
      && Number.isInteger(data.gen) && data.gen >= 0;
    if (!valid) {
      // 结构坏了、或是另一个账号留下的，直接清掉，避免下次上传误用
      dropSavedUploadUncertain();
      return null;
    }
    return {
      sha256: data.sha256,
      localKey: data.localKey,
      baseRevision: data.baseRevision,
      gen: data.gen,
      at: Number(data.at) || 0,
    };
  }

  /* ---------- v3.5.50 跨标签上传锁 ----------
     同一账号同一浏览器只允许一个标签发 PUT。Web Locks 是首选：
     它在同源所有标签/窗口之间生效，页面关闭或崩溃时由浏览器自动释放。
     老浏览器或非安全上下文没有 navigator.locks 时，退化为 localStorage 租约锁。 */
  function uploadLockName() {
    return `gayme_cloud_upload:${currentUsername() || "anonymous"}`;
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function readUploadLease(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return data && typeof data.owner === "string" && Number.isFinite(Number(data.expires))
        ? { owner: data.owner, expires: Number(data.expires) }
        : null;
    } catch (_) { return null; }
  }

  function writeUploadLease(key, lease) {
    try {
      localStorage.setItem(key, JSON.stringify(lease));
      return true;
    } catch (_) { return false; }
  }

  function releaseUploadLease(key, owner) {
    try {
      const current = readUploadLease(key);
      if (current && current.owner === owner) localStorage.removeItem(key);
    } catch (_) { /* 配额/隐私模式下忽略 */ }
  }

  async function withLocalStorageUploadLock(name, task) {
    const key = `${UPLOAD_LOCK_KEY}:${name}`;
    const owner = (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function")
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const deadline = Date.now() + Math.max(15000, tune.uploadTimeoutMs + 15000);
    while (Date.now() < deadline) {
      const current = readUploadLease(key);
      if (!current || current.expires <= Date.now()) {
        if (!writeUploadLease(key, { owner, expires: Date.now() + UPLOAD_LOCK_TTL })) {
          // localStorage 不可写时无法跨标签协调；至少不要阻断本次上传。
          return task();
        }
        await sleep(20);
        const check = readUploadLease(key);
        if (check && check.owner === owner) {
          const heartbeat = setInterval(() => {
            const now = readUploadLease(key);
            if (now && now.owner === owner) {
              writeUploadLease(key, { owner, expires: Date.now() + UPLOAD_LOCK_TTL });
            }
          }, Math.max(1000, Math.floor(UPLOAD_LOCK_TTL / 3)));
          try {
            await sleep(UPLOAD_LOCK_SETTLE_MS);
            return await task();
          } finally {
            clearInterval(heartbeat);
            releaseUploadLease(key, owner);
          }
        }
      }
      await sleep(120 + Math.floor(Math.random() * 80));
    }
    return UPLOAD_LOCK_TIMEOUT;
  }

  async function withUploadLock(task) {
    const name = uploadLockName();
    if (navigator.locks && typeof navigator.locks.request === "function") {
      let started = false;
      const controller = typeof AbortController === "function" ? new AbortController() : null;
      const timer = controller
        ? setTimeout(() => controller.abort(), Math.max(15000, tune.uploadTimeoutMs + 15000))
        : null;
      const options = { mode: "exclusive" };
      if (controller) options.signal = controller.signal;
      try {
        return await navigator.locks.request(name, options, async () => {
          started = true;
          await sleep(UPLOAD_LOCK_SETTLE_MS);
          return task();
        });
      } catch (e) {
        // 任务本身抛错时不能降级重跑，否则会重复上传；只有等待锁被 abort 才返回超时。
        if (started) throw e;
        if (e && (e.name === "AbortError" || e.name === "TimeoutError")) return UPLOAD_LOCK_TIMEOUT;
        console.warn("[gayme-account] Web Locks 不可用，改用 localStorage 锁：", e && e.message);
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return withLocalStorageUploadLock(name, task);
  }

  // 拿到锁后同步读一遍共享键：另一个标签可能刚上传完并清了 dirty，
  // storage 事件还没送到本标签；只靠内存状态会重复 PUT。
  // 不能只读 DIRTY_KEY：注册后第一次上传前，dirty 可能是由“没有同步锚点”推导出来的，
  // 此时键还不存在，但本机内容确实要传。
  function refreshUploadStateFromStorage() {
    state.localMeta = loadLocalMeta();
    state.uploadUncertain = loadUploadUncertain();
    state.autoSync = autoSyncEnabled();
    state.dirty = hasUnsyncedLocal();
  }

  // baseRevision 取云端元信息与本机同步锚点的较大值：另一个标签上传成功后，
  // 本标签的 state.cloud 可能还是旧修订号，但 localStorage 里的 meta 已经是新的。
  function currentBaseRevision() {
    const cloud = Number(state.cloud && state.cloud.revision);
    const meta = Number(state.localMeta && state.localMeta.revision);
    return Math.max(Number.isFinite(cloud) ? cloud : 0, Number.isFinite(meta) ? meta : 0);
  }

  function localAlreadySynced() {
    if (state.dirty) return false;
    // v3.5.497：历史版本恢复到本机后，localMeta 仍指向云端最新修订号且指纹按恢复后的本机内容写入，
    // 但本机内容与云端不同；若不排除，点「上传到云端」会被判成本机已是最新而拒绝上传。
    if (state.restoredVersion != null) return false;
    const meta = state.localMeta;
    if (meta && meta.restoredVersion != null) return false;
    return Boolean(meta && meta.fingerprint && meta.fingerprint === localFingerprint());
  }

  // v3.5.497：从本地 meta 恢复「刚恢复到本机的历史版本」标记，刷新/重开页面后仍保持暂停横幅与可上传。
  function syncRestoredVersionFromMeta() {
    const rv = state.localMeta ? state.localMeta.restoredVersion : null;
    state.restoredVersion = Number.isInteger(rv) && rv > 0 ? rv : null;
    if (state.restoredVersion != null) state.autoPaused = true;
  }

  /* v3.5.56：锁后云端校验改成保守模式。
     背景：localStorage 跨渲染进程传播可能慢于 50ms settle（注入可复现
     80/160/1000ms 窗口），所以不能只信本机共享锚点，必须拿锁后读云端事实。
     保守规则：
     - GET 云端失败 → 返回 unverified，本次不 PUT；宁可晚传，不能用旧锚点赌。
     - 云端没有存档 → 正常首次上传。
     - 云端有存档：本机锚点更旧、或本机根本没有锚点时，比对内容；
       内容一致按已同步收尾，不一致进入冲突，绝不静默覆盖。
     - 本机锚点与云端同修订号 → 正常上传，不再多做判断。 */
  async function reconcileCloudAhead(gen) {
    if (!state.me) return "none";
    let fetched = false;
    try {
      await refreshCloud();
      fetched = true;
    } catch (_) { /* 网络失败按 unverified 处理 */ }
    if (!fetched) return "unverified";
    if (!state.cloud) return "none";
    const cloudRev = Number(state.cloud.revision || 0);
    const localRev = state.localMeta ? Number(state.localMeta.revision || 0) : 0;
    // 有锚点且云端没有前进：正常本机改动，直接上传。
    if (state.localMeta && !(cloudRev > localRev)) return "none";
    // 没有锚点但云端已有存档：多半是换设备/换浏览器登录，必须先比对，不能直接覆盖。
    if (!state.localMeta && cloudRev <= 0) return "none";
    const payload = buildCloudPayload();
    // buildCloudPayload() 的 exportedAt 是本次打包时间；云端 sha256 是上传时那一刻的
    // 序列化结果。要判断“内容是否同一份”，必须把 exportedAt 对齐到云端那份，
    // 否则即使 records 完全相同，哈希也必然不同。
    if (state.cloud.exportedAt) {
      const cloudExportedAt = Date.parse(state.cloud.exportedAt);
      if (Number.isFinite(cloudExportedAt)) payload.exportedAt = cloudExportedAt;
    }
    let hash = "";
    try { hash = await payloadSha256(payload); } catch (_) { return "unverified"; }
    if (hash && state.cloud.sha256 === hash) {
      afterUpload(state.cloud, gen);
      return "synced";
    }
    state.conflict = {
      serverRevision: cloudRev,
      serverUpdatedAt: state.cloud.updatedAt,
      serverBytes: state.cloud.bytes,
    };
    state.autoPaused = true;
    // v3.5.494：云端领先且内容不同 → 冲突块插入后要显式滚入视口，
    // 否则紧随其后的全局提示会把视口滚到下方按钮区，把冲突块顶出矮屏。
    state.revealKind = "conflict";
    return "conflict";
  }

  /* ---------- v3.4.55 本机存档归属 ---------- */
  function currentUsername() {
    return state.me && state.me.username ? String(state.me.username).toLowerCase() : "";
  }
  function currentOwner() {
    try { return String(localStorage.getItem(OWNER_KEY) || "").toLowerCase(); } catch (_) { return ""; }
  }
  function setOwner() {
    const name = currentUsername();
    if (!name) return;
    try { localStorage.setItem(OWNER_KEY, name); } catch (_) {}
  }

  // 登录或注册后调用：判断「这台设备上的存档」与「当前账号」的关系
  function applyOwnerPolicy() {
    if (!state.me) { state.ownerMismatch = null; return; }
    const owner = currentOwner();
    const name = currentUsername();
    if (!owner || owner === name || !localProgress().hasProgress) {
      // 第一次在这台设备上登录，或本机没有存档：本机现有的存档归当前账号
      if (owner !== name) setOwner();
      state.ownerMismatch = null;
      return;
    }
    // 本机存档属于另一个账号：不自动上传，等玩家决定
    state.ownerMismatch = owner;
    // v3.5.495：归属冲突块在云端操作按钮上方，随后 render() 需显式滚入视口，
    // 否则被登录成功提示或冲突块顶出矮屏可视区。
    state.revealKind = "owner";
  }

  /* v3.5.491：账号页很长（390×844@130% 内容约 3000px），「保存昵称 / 修改密码 /
     重新生成找回码 / 注销账号 / 设备操作」位于面板底部。此前错误一律只写到面板顶部云存档区的
     .acct-message，实测提交后提示位于视口上方 277~648px 完全不可见，且 setBusy 的整块重绘
     会把刚输入的表单清空。现在带 formKind 的提示写进对应表单/区块的 .acct-form-msg 就近显示，
     输入框由 setBusy(true) 的 disable 切换保留；找不到对应槽位时回退到全局 .acct-message。 */
  // v3.5.493：只有「新提示/新确认块出现」时才滚入视口；429 倒计时每秒只刷新文案，不得反复滚动。
  function paintMessage({ reveal = false } = {}) {
    if (!state.root) return;
    let box = state.root.querySelector(".acct-message");
    if (!box) {
      const wrap = document.createElement("div");
      wrap.className = "acct-message";
      wrap.setAttribute("role", "status");
      wrap.setAttribute("aria-live", "polite");
      state.root.appendChild(wrap);
      box = wrap;
    }
    let formShown = false;
    for (const el of state.root.querySelectorAll(".acct-form-msg")) {
      const kind = el.getAttribute("data-acct-form-msg");
      const active = !!state.message && state.message.form === kind;
      el.className = "acct-form-msg" + (active && state.message.type ? ` ${state.message.type}` : "");
      el.textContent = active ? state.message.text : "";
      el.hidden = !active;
      if (active) {
        formShown = true;
        // v3.5.491：提示插在提交按钮下方，极矮屏（320×480@130% / 844×390@130%）按钮贴近视口底边时
        // 新提示会落在视口底边外 1~7px；仅新提示出现时滚入最近可视位置，已可见时不会跳动。
        if (reveal && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    }
    box.className = "acct-message" + (state.message && !formShown ? ` ${state.message.type}` : "");
    box.textContent = state.message && !formShown ? state.message.text : "";
    box.hidden = !state.message || formShown;
    // v3.5.493：云端恢复/上传失败写全局 .acct-message（在云存档按钮行下方），320×480@130% 与
    // 844×390@130% 实测落在可视区外（msg top 531 > 底 412 / 340 > 324），用户以为按钮没反应；
    // 新错误出现时同样滚到最近可视位置。
    if (reveal && !formShown && !box.hidden && typeof box.scrollIntoView === "function") {
      box.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  function setMessage(text, type = "error", formKind = null) {
    state.message = text ? { type, text, ...(formKind ? { form: formKind } : {}) } : null;
    const reveal = !state.quietReveal;
    if (state.root && state.root.querySelector(".acct-message")) paintMessage({ reveal });
    else {
      render();
      paintMessage({ reveal });
    }
    if (text && type === "ok" && typeof window.flashHint === "function") window.flashHint(text);
  }

  // v3.5.493：确认块（数据保护/冲突选择）已由 revealPendingBlock 滚入视口时，随后的说明提示只写文案不抢滚动。
  function setMessageQuiet(text, type = "error", formKind = null) {
    state.quietReveal = true;
    try { setMessage(text, type, formKind); }
    finally { state.quietReveal = false; }
  }

  /* v3.5.52：接收标签的「待上传」文案收尾。
     源标签先上传成功时，接收标签可能已经在等上传锁；等它拿到锁再重读共享键，
     数据已经同步，但 storage 事件可能晚于这次重读，面板会停在「待上传」。
     这里只在确实还挂着「待上传」时改文案，不覆盖上传失败、冲突或其它提示。 */
  function settleCatchUpMessage() {
    const text = String(state.message && state.message.text || "");
    if (!text.includes("待上传")) return;
    state.message = { type: "ok", text: "另一标签已上传到云端" };
    if (state.root && state.root.isConnected) {
      if (state.root.querySelector(".acct-message")) paintMessage();
      else render();
    }
  }

  function setBusy(busy) {
    state.busy = busy;
    if (!state.root) return;
    // v3.5.491：登录后的账号面板也不整块重绘，统一只切换按钮 disabled。
    // 原实现 setBusy(true) 会 render() 清空所有已输入的昵称/密码，错误回来时还要重新输入；
    // 现在表单与就近提示节点都保留，成功路径原本需要刷新面板的处理器自行调用 render()。
    syncFormControls();
  }

  function shortUa(ua) {
    const value = String(ua || "");
    if (!value) return "未知设备";
    if (/iPhone|iPad/i.test(value)) return "iPhone / iPad";
    if (/Android/i.test(value)) return "Android";
    if (/Macintosh|Mac OS X/i.test(value)) return "Mac";
    if (/Windows/i.test(value)) return "Windows";
    if (/Firefox/i.test(value)) return "Firefox";
    if (/Edg\//i.test(value)) return "Edge";
    if (/Chrome/i.test(value)) return "Chrome";
    return value.slice(0, 32);
  }

  async function refreshSessions() {
    if (!state.me) return;
    try {
      const data = await request("/api/account/sessions");
      state.sessions = data.sessions || [];
    } catch (_) { state.sessions = []; }
  }

  async function refreshCloud() {
    if (!state.me) return null;
    const data = await request("/api/saves");
    state.cloud = data.save || null;
    return state.cloud;
  }

  async function loadHistory() {
    if (!state.me) return;
    try {
      const data = await request("/api/saves/versions");
      state.history = data.versions || [];
      state.historyKept = data.kept;
    } catch (_) {
      state.history = [];
    }
    if (state.root && state.root.isConnected) render();
  }

  // 登录后发现云端比本机锚点新、且本机有存档 → 修订号冲突，让玩家二选一
  function detectConflict() {
    // v3.5.47：有待核对的超时上传时先不要弹冲突；重试会先比对哈希，
    // 一致就是“其实已成功”，不一致才由 resolveUncertainUpload 进入冲突。
    // 否则刷新后会被这里抢先判成冲突，待核对状态就永远用不上。
    if (state.uploadUncertain) return;
    const cloud = state.cloud;
    if (!(cloud && (!state.localMeta || cloud.revision > state.localMeta.revision))) return;
    if (localSaveInfo().count === 0) return;
    state.conflict = {
      serverRevision: cloud.revision,
      serverUpdatedAt: cloud.updatedAt,
      serverBytes: cloud.bytes,
    };
    state.autoPaused = true;
    // v3.5.495：同时存在归属冲突时优先把上面的归属块滚入视口（安全选择优先）。
    if (!state.ownerMismatch) state.revealKind = "conflict";
  }

  async function boot() {
    if (state.booting) return;
    state.booting = true;
    const bootId = ++state.booted;
    // 记录启动时的认证代号：若用户在 /me 返回前就完成注册/登录，旧的启动结果必须丢弃，
    // 否则会把刚显示的找回码界面覆盖回登录页。
    const authRevAtBoot = state.authRev;
    try {
      await request("/api/health", { timeout: 6000 });
      state.health = "ok";
    } catch (_) {
      state.health = "down";
      state.ready = true;
      state.booting = false;
      render();
      return;
    }
    try {
      const data = await request("/api/auth/me");
      if (bootId !== state.booted || authRevAtBoot !== state.authRev) return;
      if (!data.user) {
        state.me = null;
        state.view = "login";
      } else {
        state.me = data.user;
        state.session = data.session;
        state.cloud = data.save || null;
        state.localMeta = loadLocalMeta();
        state.autoSync = autoSyncEnabled();
        state.dirty = hasUnsyncedLocal();
        // v3.5.47：刷新/重开页面后恢复待核对上传；只恢复哈希，不重放整包。
        state.uploadUncertain = loadUploadUncertain();
        state.view = "account";
        applyOwnerPolicy();
        if (state.ownerMismatch) clearUploadUncertain();
        else await resolveBootUncertain();
        detectConflict();
        syncRestoredVersionFromMeta();
        await refreshSessions();
      }
    } catch (e) {
      if (e.code === "network") state.health = "down";
      else if (e.code === "unauthenticated" || e.code === "http_401") {
        state.me = null;
        state.view = "login";
      }
    }
    state.ready = true;
    state.booting = false;
    if (bootId === state.booted && authRevAtBoot === state.authRev) {
      render();
      // v3.4.55：上次没传完的变化（比如被限流、断网时关了页面）在打开设置页后补传
      scheduleAutoUpload();
    }
  }

  function mount(container) {
    if (!container) return;
    state.root = container;
    // v3.5.500：设置浮层可以被右上角 ✕ / Esc 直接关闭，设置页重开时只是重新 mount 到新的
    // #cfg-account，state 仍活着。此前 confirmDownload / pendingRevision / confirmGuard /
    // confirmLogout 与它们对应的 revealKind 没有在重开时清掉：真实账号服务 320×480@130% 实测
    // 点历史版本「恢复到此设备」打开确认后直接关设置，重开还显示旧确认块；点常规「从云端恢复」
    // 确认框仍写「把历史版本 rev 1 恢复到本机」，确认后真的把本机恢复成 rev1（k2/k3 丢失、云端 rev3 不动）。
    // 新鲜打开设置时只丢弃「临时确认框」状态；conflict / guard / ownerMismatch / autoPaused /
    // restoredVersion 这些持续状态不动，revealKind 属于持续块的也保留（重开仍应揭示）。
    state.confirmDownload = false;
    state.pendingRevision = null;
    state.confirmGuard = null;
    state.confirmLogout = false;
    if (state.revealKind === "confirm-download" || state.revealKind === "confirm-guard" || state.revealKind === "confirm-logout") {
      state.revealKind = null;
      state.quietReveal = false;
    }
    if (!ACCOUNT_ENABLED) {
      // 本部署不含账号服务：整个区块不显示，也不发任何请求
      container.hidden = true;
      container.innerHTML = "";
      return;
    }
    container.hidden = false;
    if (state.ready) render();
    else boot();
  }

  function authFrame(title, body) {
    return `<div class="acct-card">
      <div class="acct-head"><div class="acct-avatar">樱</div><div class="acct-id"><div class="acct-name">${esc(title)}</div><div class="acct-sub">账号只在需要跨设备同步时使用，本地存档不受影响</div></div></div>
      ${body}
      <div class="acct-message" hidden></div>
    </div>`;
  }

  function renderGuest() {
    if (state.view === "register") {
      return authFrame("创建账号", `
        <form class="acct-form" data-acct-form="register">
          <label>用户名<input name="username" maxlength="20" required autocomplete="username" placeholder="3-20 位字母、数字或下划线"></label>
          <label>密码<input name="password" type="password" minlength="8" maxlength="72" required autocomplete="new-password" placeholder="至少 8 位，含字母和数字"></label>
          <label>确认密码<input name="confirm" type="password" minlength="8" maxlength="72" required autocomplete="new-password"></label>
          <label>昵称（可选）<input name="nickname" maxlength="24" placeholder="默认使用用户名"></label>
          <div class="acct-actions"><button class="acct-btn primary" type="submit">注册并登录</button><button class="acct-btn" type="button" data-acct-action="tab-login">返回登录</button></div>
          <div class="acct-note">注册成功后会显示一次性找回码，请立即保存；忘记密码时只能靠它重置。</div>
        </form>`);
    }
    if (state.view === "recover") {
      return authFrame("用找回码重置密码", `
        <form class="acct-form" data-acct-form="recover">
          <label>用户名<input name="username" maxlength="20" required autocomplete="username"></label>
          <label>找回码<input name="recoveryCode" maxlength="20" required placeholder="ABCD-EFGH-IJKL"></label>
          <label>新密码<input name="newPassword" type="password" minlength="8" maxlength="72" required autocomplete="new-password"></label>
          <label>确认新密码<input name="confirm" type="password" minlength="8" maxlength="72" required autocomplete="new-password"></label>
          <div class="acct-actions"><button class="acct-btn primary" type="submit">重置密码</button><button class="acct-btn" type="button" data-acct-action="tab-login">返回登录</button></div>
          <div class="acct-note">重置后旧设备全部退出，并生成新的找回码。</div>
        </form>`);
    }
    if (state.view === "registered" && state.recoveryCode) {
      return authFrame("账号已创建", `
        <div class="acct-recovery">
          <div class="acct-note">这是你的一次性找回码，只显示这一次：</div>
          <div class="acct-code">${esc(state.recoveryCode)}</div>
          <div class="acct-actions"><button class="acct-btn" type="button" data-acct-action="copy-recovery">复制找回码</button><button class="acct-btn primary" type="button" data-acct-action="finish-register">${state.me ? "我已保存，进入账号" : "我已保存，去登录"}</button></div>
          <div class="acct-note">忘记密码时，在登录页选择「用找回码重置」，输入用户名和这串码即可。</div>
        </div>`);
    }
    return authFrame("登录账号", `
      <form class="acct-form" data-acct-form="login">
        <label>用户名<input name="username" maxlength="20" required autocomplete="username"></label>
        <label>密码<input name="password" type="password" maxlength="72" required autocomplete="current-password"></label>
        <div class="acct-actions"><button class="acct-btn primary" type="submit">登录</button><button class="acct-btn" type="button" data-acct-action="tab-register">注册新账号</button></div>
      </form>
      <button class="acct-link" type="button" data-acct-action="tab-recover">忘记密码？用找回码重置</button>`);
  }

  /* ---------- 提示文案 ---------- */

  // 本机存档相对云端「不能直接覆盖」的情形（与服务端两道保护同口径）；没有问题返回 null
  // v3.5.2：本机存档指纹。用于判断「账号模块尚未加载时写下的存档」是否已经同步过。
  // 之前只依赖 gayme_cloud_dirty 标记：模块按需加载，玩家先开局、后打开设置注册/登录时，
  // 早期 quickSave 不会触发模块内的 sakura:saved 监听，dirty=false，自动同步永远不上传。
  /* v3.5.57：本机云端包缓存。
     6 MiB 包一次 upload 会多次走 buildCloudPayload() / localFingerprint()：
     拿锁后 dirty 判定、云端领先比对、afterUpload 写指纹各一次，单次 6 MiB
     导出/序列化约数百毫秒，叠加起来比 SHA-256 本身大一个数量级。
     这里按“本机数据代”缓存基础 payload 和指纹；任何 sakura:saved、
     sakura:local-changed（非存档键写入）、其它标签写 dirty、清空本机
     都推进 localCacheEpoch，缓存立即失效，不会拿旧包上传。 */
  let localCacheEpoch = 0;
  let cachedCloudBase = null;      // { epoch, payload }，payload.records 只读共享
  let cachedFingerprint = null;    // { epoch, value }
  const cacheStats = { payloadHit: 0, payloadMiss: 0, fingerprintHit: 0, fingerprintMiss: 0, invalidations: 0 };
  function invalidateLocalCache() {
    localCacheEpoch += 1;
    cachedCloudBase = null;
    cachedFingerprint = null;
    cacheStats.invalidations += 1;
  }

  function localFingerprint() {
    if (cachedFingerprint && cachedFingerprint.epoch === localCacheEpoch) {
      cacheStats.fingerprintHit += 1;
      return cachedFingerprint.value;
    }
    cacheStats.fingerprintMiss += 1;
    const records = buildCloudPayload().records || {};
    let text = "";
    for (const key of Object.keys(records).sort()) text += key + "=" + JSON.stringify(records[key]) + "\n";
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const value = (h >>> 0).toString(16);
    cachedFingerprint = { epoch: localCacheEpoch, value };
    return value;
  }

  /* v3.5.44：超时后核对云端是否其实已经写入。
     有些网络会在服务端提交后丢掉响应；仅凭客户端 30s 超时会误报失败，
     下一次重试又撞 revision 冲突。这里用服务端返回的 sha256 对本机 payload 做核对：
     修订号前进了且哈希一致 → 按成功收尾；修订号前进但内容不同 → 进入冲突选择。 */
  async function payloadSha256(payload) {
    try {
      if (!globalThis.crypto || !globalThis.crypto.subtle || typeof TextEncoder === "undefined") return "";
      const bytes = new TextEncoder().encode(JSON.stringify(payload));
      const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
    } catch (_) {
      return "";
    }
  }

  /* 本机内容指纹：去掉每次打包都会变的 exportedAt。
     v3.5.47 刷新后 dirtyGen 会从 0 重新开始，不能再用它判断“本机是否还是待核对的那份内容”；
     这个指纹在两个页面生命周期之间稳定，用来防止把过期的待核对状态套到新存档上。
     自动进度和统计会在页面加载/卸载时自行变化，不属于玩家主动推进，比较时排除；
     真正的槽位/收集/设置变化仍会让指纹不同。 */
  const VOLATILE_CONTENT_KEYS = new Set(["sakura_letters_autosave_v2", "sakura_letters_stats_v2"]);
  async function payloadContentSha256(payload) {
    if (!payload || typeof payload !== "object") return "";
    const stable = { ...payload };
    delete stable.exportedAt;
    if (stable.records && typeof stable.records === "object") {
      stable.records = { ...stable.records };
      for (const key of VOLATILE_CONTENT_KEYS) delete stable.records[key];
    }
    return payloadSha256(stable);
  }

  async function reconcileTimedOutUpload(payload, baseRevision, gen) {
    const hash = await payloadSha256(payload);
    const localKey = await payloadContentSha256(payload);
    let save = null;
    try {
      const data = await request("/api/saves", { timeout: 8000 });
      save = data && data.save;
    } catch (_) {
      // v3.5.46：核对 GET 也失败，说明现在没法判断服务端有没有写入。
      // 记住这份 payload 的哈希，恢复网络后的下一次上传先比对，避免直接撞 409。
      // v3.5.47：同时记本地内容指纹并落盘，刷新/重开后仍能先核对。
      if (hash && localKey) saveUploadUncertain({ sha256: hash, localKey, baseRevision, gen, at: Date.now() });
      else if (hash) state.uploadUncertain = { sha256: hash, baseRevision, gen, at: Date.now() };
      return false;
    }
    if (!save || Number(save.revision) <= baseRevision) {
      clearUploadUncertain();
      return false;
    }
    if (hash && save.sha256 === hash) {
      clearUploadUncertain();
      afterUpload(save, gen);
      state.lastUploadAt = Date.now();
      state.history = null;
      if (state.showHistory) loadHistory();
      render();
      setMessage("已上传到云端（超时后确认）", "ok");
      return true;
    }
    // 云端确实前进了，但不是这份内容：把最新元信息交给冲突块，让玩家选择保留哪一份。
    clearUploadUncertain();
    state.cloud = save;
    state.conflict = { serverRevision: save.revision, serverUpdatedAt: save.updatedAt, serverBytes: save.bytes };
    state.autoPaused = true;
    state.revealKind = "conflict";
    render();
    setMessageQuiet("上传超时，云端已有更新，请选择保留哪一份");
    return true;
  }

  /* v3.5.47：长断网恢复后，重试前先确认云端是不是已经有了这份内容。
     只在上一次上传“超时且核对失败”时触发；正常上传不会额外发 GET。
     待核对状态可能来自刷新前的 localStorage，所以先用稳定的本机内容指纹确认：
     本机已经换成另一份存档时，旧状态直接作废，按正常上传走，不能拿旧哈希去套新内容。
     返回：
       none         没有待核对上传，继续正常上传
       stale        本机内容已变化，旧待核对状态作废，继续正常上传
       not_advanced 云端修订号没前进，上次确实没写进去，继续正常上传
       matched      云端哈希与本机 payload 一致，按成功收尾（不重复 PUT）
       conflict     云端前进了但内容不同，进入冲突选择
       unreachable  现在仍然连不上，保留待核对状态，本次不 PUT */
  async function resolveUncertainUpload({ announce = true } = {}) {
    const pending = state.uploadUncertain;
    if (!pending || !pending.sha256) return { status: "none" };
    if (pending.localKey) {
      const currentKey = await payloadContentSha256(buildCloudPayload());
      if (!currentKey || currentKey !== pending.localKey) {
        clearUploadUncertain();
        return { status: "stale" };
      }
    }
    let save = null;
    try {
      const data = await request("/api/saves", { timeout: 8000 });
      save = data && data.save;
    } catch (_) {
      return { status: "unreachable", pending };
    }
    if (!save || Number(save.revision) <= pending.baseRevision) {
      clearUploadUncertain();
      return { status: "not_advanced" };
    }
    if (save.sha256 === pending.sha256) {
      // 刷新后 dirtyGen 会重置。内容指纹一致时，以当前代数收尾；若等待 GET 期间
      // 本机又写入了新存档，则传 null，让 afterUpload 明确保留「待同步」。
      let syncedGen = pending.gen;
      if (pending.localKey) {
        const afterKey = await payloadContentSha256(buildCloudPayload());
        syncedGen = afterKey && afterKey === pending.localKey ? state.dirtyGen : null;
      }
      clearUploadUncertain();
      afterUpload(save, syncedGen);
      state.lastUploadAt = Date.now();
      state.history = null;
      if (state.showHistory) loadHistory();
      if (announce) setMessage("已上传到云端（断网恢复后确认）", "ok");
      else render();
      return { status: "matched", sha256: pending.sha256, save };
    }
    clearUploadUncertain();
    state.cloud = save;
    state.conflict = { serverRevision: save.revision, serverUpdatedAt: save.updatedAt, serverBytes: save.bytes };
    state.autoPaused = true;
    state.revealKind = "conflict";
    render();
    setMessageQuiet("上传超时，云端已有更新，请选择保留哪一份");
    return { status: "conflict", save };
  }

  /* v3.5.47：启动/登录后先用 `/me` 已返回的云端元信息解析待核对，不额外发 GET。
     只有本机内容仍是当时那份才允许自动收尾；本机已换档就清掉旧状态，让 detectConflict
     重新按“云端比本机锚点新”判断，避免借待核对状态绕过真正的多设备冲突。
     云端 hash 与本机待核对 hash 一致 → 直接成功；云端前进了但内容不同 → 清掉待核对，
     交给 detectConflict 弹冲突；云端没前进 → 保留待核对，等重试时再 GET。 */
  async function resolveBootUncertain() {
    const pending = state.uploadUncertain;
    if (!pending || !pending.localKey) return;
    const currentKey = await payloadContentSha256(buildCloudPayload());
    if (!currentKey || currentKey !== pending.localKey) {
      clearUploadUncertain();
      return;
    }
    const cloud = state.cloud;
    if (!cloud || Number(cloud.revision) <= pending.baseRevision) return;
    if (cloud.sha256 === pending.sha256) {
      clearUploadUncertain();
      afterUpload(cloud, state.dirtyGen);
      state.lastUploadAt = Date.now();
      setMessage("已上传到云端（断网恢复后确认）", "ok");
      return;
    }
    // 云端有了别的内容：不能自动覆盖，也不能拿旧待核对状态挡住冲突选择。
    clearUploadUncertain();
  }

  function hasUnsyncedLocal() {
    if (loadDirty()) return true;
    const progress = localProgress();
    if (!progress.hasProgress) return false;
    const meta = loadLocalMeta();
    // 没有同步锚点 = 这份本机存档从未上传过当前账号；有锚点则比对内容指纹。
    if (!meta || !meta.fingerprint) return true;
    return meta.fingerprint !== localFingerprint();
  }

  function localBlocked(progress) {
    const cloud = cloudProgress();
    if (!cloud || !state.cloud) return null;
    const base = {
      serverRevision: state.cloud.revision,
      serverUpdatedAt: state.cloud.updatedAt,
      cloud,
      local: progress,
    };
    if (cloud.hasProgress && !progress.hasProgress) return { ...base, code: "empty_overwrite" };
    if (progress.collect < cloud.collect) return { ...base, code: "progress_shrink" };
    return null;
  }

  // v3.5.501：服务端 409 响应的 data 带有最新云端修订号/时间/大小，数据保护还带 serverProgress。
  // 手动上传与后台自动同步的冲突/保护 catch 统一调用这里合并，避免状态里留着旧修订号/旧进度：
  // 否则冲突块写 rev 2 时「云端版本」却仍是 rev 1，收集进度提示也仍按旧云端进度显示。
  // 字段缺失时保留原值（或空值），不凭空编造。
  function applyServerSnapshot(data) {
    if (!data || data.serverRevision == null) return;
    const base = state.cloud && typeof state.cloud === "object" ? state.cloud : {};
    const next = {
      ...base,
      revision: data.serverRevision,
      updatedAt: data.serverUpdatedAt || base.updatedAt || null,
      bytes: data.serverBytes != null ? data.serverBytes : base.bytes,
    };
    if (data.serverProgress && typeof data.serverProgress === "object") next.progress = data.serverProgress;
    state.cloud = next;
  }

  // 服务端拒绝时带回的数据 → 与 localBlocked 相同的结构
  function normalizeGuard(code, data) {
    return {
      code,
      serverRevision: data.serverRevision,
      serverUpdatedAt: data.serverUpdatedAt,
      cloud: data.serverProgress || null,
      local: data.localProgress || null,
    };
  }

  function guardText(guard) {
    const rev = guard.serverRevision != null
      ? `（云端 rev ${guard.serverRevision}${guard.serverUpdatedAt ? " · " + fmtTime(guard.serverUpdatedAt) : ""}）`
      : "";
    if (guard.code === "empty_overwrite") {
      return `本机没有存档，而云端有一份${rev}。直接同步会把云端的存档清空，已暂停自动同步。请选择：`;
    }
    const localCollect = guard.local ? guard.local.collect : 0;
    const cloudCollect = guard.cloud ? guard.cloud.collect : 0;
    return `本机的收集进度比云端少（本机 ${localCollect} 项，云端 ${cloudCollect} 项）${rev}。`
      + "直接同步会让云端多出的内容消失，已暂停自动同步。请选择：";
  }

  function pauseReasonText() {
    if (state.clearedLocally) {
      return "本地存档已清空，自动同步已暂停。云端存档仍在：要找回原来的进度请点「从云端恢复」；"
        + "要用新的进度替换云端，请点「上传到云端」并确认。";
    }
    if (state.restoredVersion != null) {
      return `已把历史版本 rev ${state.restoredVersion} 恢复到本机，自动同步已暂停。`
        + "确认无误后点「上传到云端」同步回云端；要回到最新一版请点「从云端恢复」。";
    }
    if (state.guard) return "自动同步已暂停。" + guardText(state.guard);
    if (state.conflict) {
      return "自动同步已暂停：云端存档已被其它设备更新，请先选择保留哪一份，或关闭后重新开启自动同步。";
    }
    return "自动同步已暂停。请先上传或从云端恢复，或关闭后重新开启自动同步。";
  }

  function renderAccount() {
    const u = state.me;
    const local = localSaveInfo();
    const cloud = state.cloud;
    const cloudRev = cloud ? cloud.revision : 0;
    const conflict = state.conflict;
    const guard = state.guard;
    const cp = cloudProgress();
    const lp = cp ? localProgress() : null;
    const lastSync = state.localMeta && state.localMeta.syncedAt ? fmtTime(state.localMeta.syncedAt) : "尚未同步";
    const busyAttr = state.busy ? "disabled" : "";
    const conflictHint = conflict && cp && lp ? `（本机收集进度 ${lp.collect} 项，云端 ${cp.collect} 项）` : "";
    const historyList = state.showHistory ? `
        <div class="acct-sessions">
          ${state.history === null
            ? '<div class="acct-note">正在读取历史版本…</div>'
            : state.history.length === 0
              ? '<div class="acct-note">还没有历史版本。云端存档每被替换一次，旧的那一份会保存在这里。</div>'
              : state.history.map((v) => `<div class="acct-session">
                  <div class="acct-session-main">修订号 ${v.revision} · ${bytesText(v.bytes)}${v.progress && v.progress.hasProgress
                    ? ` · ${v.progress.slots} 个存档槽 · 收集进度 ${v.progress.collect} 项` : " · 无存档"}</div>
                  <div class="acct-session-sub">被替换于 ${esc(fmtTime(v.createdAt))}</div>
                  <button class="acct-btn small" type="button" data-acct-action="restore-version" data-rev="${v.revision}" ${busyAttr}>恢复到此设备</button>
                </div>`).join("")}
        </div>` : "";
    const downloadText = state.pendingRevision != null
      ? `将把历史版本 rev ${state.pendingRevision} 恢复到本机，覆盖本机全部存档和收集进度；云端存档不变。确定继续？`
      : "云端存档将覆盖本机全部 9 个存档槽和收集进度；当前未保存的进度会丢失。确定继续？";
    return `<div class="acct-card">
      <div class="acct-head">
        <div class="acct-avatar">${esc(avatarChar(u))}</div>
        <div class="acct-id"><div class="acct-name">${esc(u.nickname || u.username)}</div><div class="acct-sub">@${esc(u.username)} · 注册于 ${esc(fmtTime(u.createdAt))}</div></div>
        <span class="acct-pill">已登录</span>
      </div>
      ${state.restoredVersion != null ? `<div class="acct-restored-banner" role="status" aria-live="polite" data-acct-restored-banner>${esc(pauseReasonText())}</div>` : ""}

      <div class="acct-block">
        <div class="acct-block-title">云存档</div>
        <div class="acct-kv"><span>云端版本</span><b>${cloudRev ? `rev ${cloudRev}` : "—"}</b></div>
        <div class="acct-kv"><span>云端更新时间</span><b>${esc(cloud ? fmtTime(cloud.updatedAt) : "尚无云端存档")}</b></div>
        <div class="acct-kv"><span>云端大小</span><b>${cloud ? bytesText(cloud.bytes) : "—"}</b></div>
        <div class="acct-kv"><span>本机存档</span><b>${local.count ? `${local.count} / 9 · ${esc(fmtTime(local.latestTime))}` : "还没有存档"}</b></div>
        <div class="acct-kv"><span>上次同步</span><b>${esc(lastSync)}</b></div>
        ${state.dirty ? '<div class="acct-kv"><span>待同步</span><b>本机存档有变化，尚未上传</b></div>' : ""}
        ${state.ownerMismatch ? `<div class="acct-conflict" data-acct-reveal="owner">
          <div>此浏览器上的存档属于账号 <b>${esc(state.ownerMismatch)}</b>，不是当前账号。要把它上传到 <b>${esc(u.username)}</b> 的云端吗？</div>
          <div class="acct-actions">
            <button class="acct-btn" type="button" data-acct-action="owner-adopt" ${busyAttr}>上传到当前账号</button>
            <button class="acct-btn" type="button" data-acct-action="owner-keep">留在本机，并关闭自动同步</button>
          </div>
        </div>` : ""}
        ${conflict ? `<div class="acct-conflict" data-acct-reveal="conflict">
          <div>云端存档已被其它设备更新（rev ${esc(conflict.serverRevision)} · ${esc(fmtTime(conflict.serverUpdatedAt))}）。请选择保留哪一份${esc(conflictHint)}：</div>
          <div class="acct-actions">
            <button class="acct-btn danger" type="button" data-acct-action="download" ${busyAttr}>用云端覆盖本机</button>
            <button class="acct-btn" type="button" data-acct-action="upload-force" ${busyAttr}>用本机覆盖云端</button>
            <button class="acct-btn" type="button" data-acct-action="dismiss-conflict">暂不处理</button>
          </div>
        </div>` : ""}
        ${guard && !state.confirmGuard ? `<div class="acct-conflict" data-acct-reveal="guard">
          <div>${esc(guardText(guard))}</div>
          <div class="acct-actions">
            <button class="acct-btn danger" type="button" data-acct-action="download" ${busyAttr}>从云端恢复</button>
            <button class="acct-btn" type="button" data-acct-action="guard-force" ${busyAttr}>仍用本机覆盖云端</button>
            <button class="acct-btn" type="button" data-acct-action="dismiss-conflict">暂不处理</button>
          </div>
        </div>` : ""}
        ${state.confirmGuard ? `<div class="acct-conflict" data-acct-reveal="confirm-guard">
          <div>确定用本机覆盖云端？云端现在这一份会进入历史版本（可随时恢复），之后云端的内容以本机为准。</div>
          <div class="acct-actions">
            <button class="acct-btn danger" type="button" data-acct-action="guard-force-confirm" ${busyAttr}>确认覆盖</button>
            <button class="acct-btn" type="button" data-acct-action="guard-force-cancel">取消</button>
          </div>
        </div>` : ""}
        ${state.confirmDownload ? `<div class="acct-conflict" data-acct-reveal="confirm-download">
          <div>${esc(downloadText)}</div>
          <div class="acct-actions"><button class="acct-btn danger" type="button" data-acct-action="download-confirm" ${busyAttr}>确认覆盖</button><button class="acct-btn" type="button" data-acct-action="download-cancel">取消</button></div>
        </div>` : ""}
        <div class="acct-actions">
          <button class="acct-btn primary" type="button" data-acct-action="upload" ${busyAttr}>上传到云端</button>
          <button class="acct-btn" type="button" data-acct-action="download" ${busyAttr}>从云端恢复</button>
          <button class="acct-btn" type="button" data-acct-action="refresh-cloud" ${busyAttr}>刷新云端状态</button>
          <button class="acct-btn" type="button" data-acct-action="toggle-history">${state.showHistory ? "收起历史版本" : "历史版本"}</button>
        </div>
        <!-- v3.5.43：上传/恢复结果紧贴云存档操作区，390×844 首屏可见，不再沉到账号面板最底部 -->
        <div class="acct-message" role="status" aria-live="polite" hidden></div>
        ${historyList}
        <label class="acct-check"><input type="checkbox" data-acct-auto ${state.autoSync ? "checked" : ""}> 自动同步（存档变化后上传）</label>
        <div class="acct-note">云存档按整包同步：9 个存档槽、图鉴、关键词、收件箱、设置等一起上传；同一账号最多保留 10 台登录设备。云端存档每被替换一次，旧的那一份会保留在「历史版本」里，可随时恢复到本机。</div>
        ${state.autoPaused ? `<div class="acct-note warn">${esc(pauseReasonText())}</div>` : ""}
        ${state.autoError ? `<div class="acct-note warn">自动同步失败：${esc(state.autoError.text)}（${esc(fmtTime(state.autoError.at))}）。本地存档不受影响。</div>` : ""}
      </div>

      <div class="acct-block">
        <div class="acct-block-title">昵称</div>
        <form class="acct-form acct-inline" data-acct-form="profile">
          <input name="nickname" maxlength="24" value="${esc(u.nickname || "")}" aria-label="昵称">
          <button class="acct-btn" type="submit">保存昵称</button>
        </form>
        <div class="acct-form-msg" data-acct-form-msg="profile" role="alert" hidden></div>
      </div>

      <div class="acct-block">
        <div class="acct-block-title">密码与找回码</div>
        <form class="acct-form" data-acct-form="password">
          <label>当前密码<input name="currentPassword" type="password" required autocomplete="current-password"></label>
          <label>新密码<input name="newPassword" type="password" minlength="8" maxlength="72" required autocomplete="new-password"></label>
          <label>确认新密码<input name="confirm" type="password" minlength="8" maxlength="72" required autocomplete="new-password"></label>
          <div class="acct-actions"><button class="acct-btn" type="submit">修改密码（其它设备退出）</button></div>
        </form>
        <div class="acct-form-msg" data-acct-form-msg="password" role="alert" hidden></div>
        <form class="acct-form" data-acct-form="recovery">
          <label>输入密码以重新生成找回码<input name="password" type="password" required autocomplete="current-password"></label>
          <div class="acct-actions"><button class="acct-btn" type="submit">重新生成找回码</button></div>
        </form>
        <div class="acct-form-msg" data-acct-form-msg="recovery" role="alert" hidden></div>
        ${state.recoveryCode ? `<div class="acct-recovery"><div class="acct-code">${esc(state.recoveryCode)}</div><div class="acct-note">新找回码只显示这一次，请立即保存。</div></div>` : ""}
      </div>

      <div class="acct-block">
        <div class="acct-block-title">登录设备</div>
        <div class="acct-sessions">
          ${state.sessions.length ? state.sessions.map((s) => `<div class="acct-session">
            <div class="acct-session-main"><b>${esc(shortUa(s.userAgent))}</b>${s.current ? ' <span class="acct-pill small">当前设备</span>' : ""}</div>
            <div class="acct-session-sub">最近活动 ${esc(fmtTime(s.lastSeenAt))} · 登录于 ${esc(fmtTime(s.createdAt))}</div>
            ${s.current ? "" : `<button class="acct-btn danger small" type="button" data-acct-action="revoke-session" data-id="${esc(s.id)}">退出该设备</button>`}
          </div>`).join("") : '<div class="acct-note">暂无设备信息</div>'}
        </div>
        <div class="acct-form-msg" data-acct-form-msg="sessions" role="alert" hidden></div>
        <div class="acct-actions">
          <button class="acct-btn" type="button" data-acct-action="export-data">导出我的账号数据</button>
          <button class="acct-btn" type="button" data-acct-action="logout">退出登录</button>
        </div>
        ${state.confirmLogout ? `<div class="acct-conflict" data-acct-reveal="confirm-logout">
          <div>退出登录后，本机存档会保留在此浏览器里。如果是公用电脑，建议一并清除，避免下一个人看到你的进度。</div>
          <div class="acct-actions">
            <button class="acct-btn primary" type="button" data-acct-action="logout-keep" ${busyAttr}>仅退出登录</button>
            <button class="acct-btn danger" type="button" data-acct-action="logout-clear" ${busyAttr}>退出并清除本机存档</button>
            <button class="acct-btn" type="button" data-acct-action="logout-cancel">取消</button>
          </div>
        </div>` : ""}
      </div>

      <div class="acct-block danger-block">
        <div class="acct-block-title">注销账号</div>
        <div class="acct-note">注销会删除账号与云端存档；本机存档、图鉴和设置仍保留在浏览器。此操作不可撤销。</div>
        <form class="acct-form" data-acct-form="delete">
          <label class="acct-check"><input type="checkbox" name="ack" required> 我确认注销账号并删除云端数据</label>
          <label>密码<input name="password" type="password" required autocomplete="current-password"></label>
          <div class="acct-actions"><button class="acct-btn danger" type="submit">永久注销账号</button></div>
        </form>
        <div class="acct-form-msg" data-acct-form-msg="delete" role="alert" hidden></div>
      </div>
    </div>`;
  }

  // v3.5.498：设置页关闭时后台自动同步也会触发 render；隐藏容器里的 scrollIntoView 不会滚动，
  // 却会把 revealKind 清掉，玩家重新打开设置后就看不到本该提示的确认块。面板不可见时保留标记，
  // 等设置页重新挂载、真正可见后再滚入视口。
  function isAccountPanelVisible() {
    if (!state.root || !state.root.isConnected) return false;
    const overlay = state.root.closest && state.root.closest("#overlay");
    if (overlay && overlay.classList.contains("hidden")) return false;
    if (typeof state.root.getClientRects === "function" && state.root.getClientRects().length === 0) return false;
    return true;
  }

  // v3.5.493：确认块（下载确认/退出确认/冲突选择/数据保护）由点击就地插入，旧实现 render 后只保留
  // 原 scrollTop，320×480@130% 与 844×390@130% 实测新块或按钮落在可视区外；在 render 末尾统一滚入视口。
  function revealPendingBlock() {
    const kind = state.revealKind;
    if (!kind || !state.root) return;
    if (!isAccountPanelVisible()) return;
    state.revealKind = null;
    const el = state.root.querySelector(`[data-acct-reveal="${kind}"]`);
    if (!el || typeof el.scrollIntoView !== "function") return;
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
    // v3.5.495：scrollIntoView({block:"nearest"}) 只在「当前」滚动视口里滚，而账号面板整体换 innerHTML 后，
    // 引擎的 .overlay-footer「往下还有」提示条要等这次滚动触发的 scroll 事件才被 measureOverlayScroll
    // 显示出来，滚动区随即缩短 33px：真实服务实测 320×480@130% 归属块 173~445（可视底 412）、
    // 390×844@130% 562~784（可视底 750），底部按钮被裁 27~34px。这里抽一个按滚动容器 rect 的校正函数，
    // 同步先校一次，并在下一帧（提示条显示、布局落定后）再校正一次，能放下就保证整块完整可见。
    const fix = () => {
      if (!el.isConnected) return;
      const scroller = el.closest(".overlay-body");
      if (!scroller) return;
      const er = el.getBoundingClientRect();
      const sr = scroller.getBoundingClientRect();
      if (er.bottom > sr.bottom) scroller.scrollTop += er.bottom - sr.bottom + 1;
      else if (er.top < sr.top) scroller.scrollTop -= sr.top - er.top + 1;
      // 若块本身放得下但刚才贴底后顶部被推出，再回调到顶部完整可见；放不下时保持底部按钮优先。
      const er2 = el.getBoundingClientRect();
      const sr2 = scroller.getBoundingClientRect();
      if (er2.height <= sr2.bottom - sr2.top && er2.top < sr2.top) {
        scroller.scrollTop -= sr2.top - er2.top + 1;
      }
    };
    fix();
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(fix);
  }

  function render() {
    if (!state.root) return;
    if (state.health === "down") {
      state.root.innerHTML = `<div class="acct-card">
        <div class="acct-head"><div class="acct-avatar">!</div><div class="acct-id"><div class="acct-name">账号服务未连接</div><div class="acct-sub">本地存档、剧情和离线游玩不受影响</div></div></div>
        <div class="acct-note">账号服务暂时连不上，请稍后再试。本机存档、剧情和离线游玩都不受影响。</div>
        <div class="acct-actions"><button class="acct-btn" type="button" data-acct-action="retry-health">重新连接</button></div>
        <div class="acct-message" hidden></div>
      </div>`;
      paintMessage();
      revealPendingBlock();
      return;
    }
    // 注册成功或找回密码后，先强制展示一次性找回码页面，确认保存后再进入账号面板。
    state.root.innerHTML = (state.me && state.view !== "registered") ? renderAccount() : renderGuest();
    paintMessage();
    syncFormControls();
    revealPendingBlock();
  }

  async function refreshAfterAuth(data) {
    state.me = data.user;
    state.session = data.session;
    state.cloud = data.save || null;
    state.localMeta = loadLocalMeta();
    state.autoSync = autoSyncEnabled();
    state.conflict = null;
    state.guard = null;
    state.confirmGuard = null;
    state.confirmDownload = false;
    state.pendingRevision = null;
    state.autoPaused = false;
    state.autoError = null;
    state.clearedLocally = false;
    state.restoredVersion = null;
    state.history = null;
    state.showHistory = false;
    state.dirty = hasUnsyncedLocal();
    state.lastUploadAt = 0;
    state.view = "account";
    state.uploadUncertain = loadUploadUncertain();
    applyOwnerPolicy();
    if (state.ownerMismatch) clearUploadUncertain();
    else await resolveBootUncertain();
    await refreshSessions();
    detectConflict();
    syncRestoredVersionFromMeta();
    // 原实现在这里排定一次自动上传，但此时界面仍是「忙碌」，排定函数一进门就返回，
    // 等于从未执行。v3.4.55：改到登录流程收尾之后（见 doLogin）。
  }

  async function doLogin(form) {
    state.authRev += 1;
    const fd = new FormData(form);
    const username = String(fd.get("username") || "").trim();
    const password = String(fd.get("password") || "");
    if (!username || !password) return setMessage("请输入用户名和密码");
    setBusy(true); setMessage("");
    try {
      const data = await request("/api/auth/login", { method: "POST", body: { username, password } });
      await refreshAfterAuth(data);
      // v3.5.495：v3.5.491 把 setBusy 改为不重绘后，登录成功缺少 render() —— 登录表单自带
      // .acct-message，setMessage 只更新提示不会切到账号视图，实测玩家点登录后仍停在登录表单。
      render();
      if (state.conflict || state.ownerMismatch) setMessageQuiet("登录成功", "ok");
      else setMessage("登录成功", "ok");
    } catch (e) {
      // 登录锁定是「用户名 + IP」维度，按用户名单独记；IP 级限流才用全局 login。
      const scope = e.code === "locked_out" ? loginScope(username) : "login";
      setError(e, scope);
    } finally {
      setBusy(false);
      // 登录期间本机存档若有未上传的变化，在这里补传（会先过数据保护与存档归属两道检查）
      scheduleAutoUpload();
    }
  }

  async function doRegister(form) {
    state.authRev += 1;
    const fd = new FormData(form);
    const username = String(fd.get("username") || "").trim();
    const password = String(fd.get("password") || "");
    const confirm = String(fd.get("confirm") || "");
    const nickname = String(fd.get("nickname") || "").trim();
    if (password !== confirm) return setMessage("两次输入的密码不一致");
    setBusy(true); setMessage("");
    try {
      const data = await request("/api/auth/register", { method: "POST", body: { username, password, nickname } });
      resetAuthState();
      state.me = data.user;
      state.session = data.session;
      // v3.5.504：注册后不刷新设备列表，进入账号面板时「登录设备」永远写着「暂无设备信息」，
      // 直到玩家刷新页面才出现当前设备。登录走 refreshAfterAuth() 会 await refreshSessions()，
      // 注册这里漏了；必须先拉回当前设备再 render，且不能等到进入账号页才补。
      await refreshSessions();
      state.cloud = null;
      state.localMeta = null;
      state.autoSync = autoSyncEnabled();
      state.recoveryCode = data.recoveryCode;
      state.dirty = hasUnsyncedLocal();
      state.view = "registered";
      state.authRev += 1;
      applyOwnerPolicy();
      render();
    } catch (e) {
      setError(e, "register");
    } finally { setBusy(false); }
  }

  async function doRecover(form) {
    state.authRev += 1;
    const fd = new FormData(form);
    const username = String(fd.get("username") || "").trim();
    const recoveryCode = String(fd.get("recoveryCode") || "").trim();
    const newPassword = String(fd.get("newPassword") || "");
    const confirm = String(fd.get("confirm") || "");
    if (newPassword !== confirm) return setMessage("两次输入的密码不一致");
    setBusy(true); setMessage("");
    try {
      const data = await request("/api/auth/recover", { method: "POST", body: { username, recoveryCode, newPassword } });
      resetAuthState();
      state.recoveryCode = data.recoveryCode;
      state.view = "registered";
      render();
      setMessage("密码已重置，旧设备已退出；请保存新的找回码", "ok");
    } catch (e) {
      setError(e, "recover");
    } finally { setBusy(false); }
  }

  function buildCloudPayload() {
    const epoch = localCacheEpoch;
    let base;
    if (cachedCloudBase && cachedCloudBase.epoch === epoch) {
      base = cachedCloudBase.payload;
      cacheStats.payloadHit += 1;
    } else {
      base = Saves.exportData();
      // 云端只保存存档数据，不保存当前设备的瞬时会话快照。
      delete base.currentSession;
      delete base.incompleteKeys;
      cachedCloudBase = { epoch, payload: base };
      cacheStats.payloadMiss += 1;
    }
    // 每次返回新的顶层对象和 exportedAt：reconcileCloudAhead() 会把 exportedAt
    // 对齐到云端那份，不能污染缓存。records 只读共享，调用方不修改。
    return { ...base, exportedAt: Date.now() };
  }

  // 上传成功后的统一收尾。gen 是发起上传时的变化代数：
  // 上传进行中本机又有新存档的话（代数已变），这次上传的内容里没有它，「待同步」标记必须保留。
  function afterUpload(save, gen) {
    state.cloud = save;
    clearUploadUncertain();
    state.conflict = null;
    state.guard = null;
    state.confirmGuard = null;
    // v3.5.500：上传成功说明本机已是最新同步源；此前没点取消的「恢复/覆盖」确认框（尤其带
    // 历史 pendingRevision 的）必须一并收掉，不能留在界面上等玩家误确认旧修订号。
    state.confirmDownload = false;
    state.pendingRevision = null;
    state.autoPaused = false;
    state.autoError = null;
    state.clearedLocally = false;
    state.restoredVersion = null;
    const synced = gen === state.dirtyGen;
    if (synced) clearDirty();
    setOwner();
    saveLocalMeta({
      revision: save.revision,
      updatedAt: save.updatedAt,
      syncedAt: new Date().toISOString(),
      fingerprint: synced ? localFingerprint() : null,
    });
  }

  /* 手动上传。force 只豁免「修订号冲突」；
     allowEmpty / allowShrink 是玩家在数据保护提示里明确确认后才带的放行标记。 */
  async function doUpload(force = false, { allowEmpty = false, allowShrink = false } = {}) {
    if (!state.me) return;
    const uploadWait = backoffRemaining("upload");
    if (uploadWait > 0) {
      showBackoff("upload", state.backoffs.upload.code, uploadWait);
      return;
    }
    // 手动上传优先：取消可能还在排队的“替另一标签补传”。
    state.catchUpPending = false;
    // v3.4.55：本机存档属于另一个账号且玩家还没选择时，手动上传也不能绕过——
    // 必须先在「上传到当前账号 / 留在本机」里明确选一个
    if (state.ownerMismatch) {
      setMessage(`此浏览器上的存档属于账号 ${state.ownerMismatch}，请先在上方选择是否上传到当前账号`);
      return;
    }
    // v3.5.46：上次上传超时且核对失败，先确认云端是否其实已经有这份内容。
    // 这一步只发生在“不确定”状态，正常上传不会多一次 GET。
    let precheckBusy = false;
    if (state.uploadUncertain) {
      precheckBusy = true;
      setBusy(true);
      let pending;
      try {
        pending = await resolveUncertainUpload({ announce: false });
      } catch (_) {
        setBusy(false);
        setMessage("网络仍未恢复，云端状态未确认；本地存档不受影响");
        return;
      }
      if (pending.status === "unreachable") {
        setBusy(false);
        setMessage("网络仍未恢复，云端状态未确认；本地存档不受影响");
        return;
      }
      if (pending.status === "conflict") {
        setBusy(false);
        return;
      }
      if (pending.status === "matched") {
        // 云端已有这份内容。afterUpload 会按 dirtyGen 判断上传期间本机有没有新变化：
        // 代数一致 → dirty 已清，直接成功；代数变了 → dirty 仍在，继续把新内容传上去。
        if (!state.dirty) {
          setBusy(false);
          setMessage("已上传到云端（断网恢复后确认）", "ok");
          return;
        }
      }
    }
    if (!allowEmpty && !allowShrink) {
      const blocked = localBlocked(localProgress());
      if (blocked) {
        // v3.4.55：本机没有存档、或收集进度比云端少——不能直接覆盖，先让玩家确认
        if (precheckBusy) setBusy(false);
        state.guard = blocked;
        state.confirmGuard = { ...blocked, force };
        state.autoPaused = true;
        state.revealKind = "confirm-guard";
        render();
        setMessageQuiet(blocked.code === "empty_overwrite"
          ? "本机没有存档，不能直接覆盖云端" : "本机的收集进度比云端少，不能直接覆盖云端");
        return;
      }
    }
    // v3.5.50：跨标签上传锁。等待期间另一个标签可能已经传完，
    // 拿到锁后先重读 localStorage；同一份内容已同步就跳过，避免第二个修订号。
    const lockResult = await withUploadLock(async () => {
      refreshUploadStateFromStorage();
      // v3.5.499：force=true 是玩家在冲突块明确点「用本机覆盖云端」/数据保护二次确认后的强制覆盖。
      // 原实现仍先走 localAlreadySynced() 与不认 force 的 reconcileCloudAhead()：前者在本机未改动、
      // 云端被其它设备更新时误报「本机存档已是最新，无需重复上传」；后者一发现云端修订号领先且内容
      // 不同就再次判冲突返回，导致「用本机覆盖云端」点多少次都原地回到同一冲突块、云端修订号不动。
      // 强制覆盖必须跳过这两道客户端拦截，把 force 交给服务端原子事务（服务端 force 只豁免修订号
      // 冲突，empty_overwrite / progress_shrink 仍校验 allowEmpty / allowShrink）。
      if (!force && localAlreadySynced()) {
        setBusy(false);
        // v3.5.53：另一个标签已经传完时，本标签的 state.cloud 可能还停在旧 revision。
        // 面板会显示「本机存档已是最新」却仍写旧云端版本，容易让玩家以为没同步。
        // 这里补一次云端元信息刷新；失败也不影响“已同步”的判断。
        await refreshCloud().catch(() => null);
        render();
        setMessage("本机存档已是最新，无需重复上传", "ok");
        return;
      }
      const gen = state.dirtyGen;
      const ahead = force ? "none" : await reconcileCloudAhead(gen);
      if (ahead === "synced") {
        setBusy(false);
        render();
        setMessage("本机存档已是最新，无需重复上传", "ok");
        return;
      }
      if (ahead === "conflict") {
        setBusy(false);
        render();
        setMessageQuiet("云端已被其它设备更新，请选择保留哪一份");
        return;
      }
      if (ahead === "unverified") {
        setBusy(false);
        render();
        setMessage("云端状态未确认，本次未上传；本地存档不受影响");
        return;
      }
      const baseRevision = currentBaseRevision();
      const payload = buildCloudPayload();
      setBusy(true); setMessage("");
      try {
        const data = await request("/api/saves", {
          method: "PUT",
          timeout: tune.uploadTimeoutMs,
          body: { data: payload, baseRevision, force, allowEmpty, allowShrink },
        });
        afterUpload(data.save, gen);
        state.lastUploadAt = Date.now();
        state.history = null;
        if (state.showHistory) loadHistory();
        render();
        setMessage("已上传到云端", "ok");
      } catch (e) {
        if (e.code === "save_conflict" && e.data) {
          // v3.5.501：合并最新修订号/时间/大小/云端进度；手动与自动 catch 共用这一处逻辑。
          applyServerSnapshot(e.data);
          state.conflict = e.data;
          state.autoPaused = true;
          state.revealKind = "conflict";
          render();
          setMessageQuiet("云端已被其它设备更新，请选择保留哪一份");
        } else if ((e.code === "empty_overwrite" || e.code === "progress_shrink") && e.data) {
          applyServerSnapshot(e.data);
          state.guard = normalizeGuard(e.code, e.data);
          state.autoPaused = true;
          state.revealKind = state.confirmGuard ? "confirm-guard" : "guard";
          render();
          setMessageQuiet(errText(e.code));
        } else if (e.code === "timeout") {
          const handled = await reconcileTimedOutUpload(payload, baseRevision, gen);
          if (!handled) setMessage("上传超时，云端状态未确认；本地存档不受影响");
        } else {
          setError(e, "upload");
        }
      } finally { setBusy(false); }
    });
    if (lockResult === UPLOAD_LOCK_TIMEOUT) {
      setBusy(false);
      setMessage("另一个标签正在上传，请稍后再试");
      render();
    }
  }

  // 恢复到本机。revision 为空 = 云端最新；否则是历史版本（只恢复到本机，云端不变）
  async function doDownload(revision = null) {
    if (!state.me) return;
    setBusy(true); setMessage("");
    try {
      const query = revision != null ? `?revision=${encodeURIComponent(revision)}` : "";
      const data = await request(`/api/saves/data${query}`, { timeout: UPLOAD_TIMEOUT });
      state.suppressSync = true;
      const ok = Saves.importData(data.data);
      state.suppressSync = false;
      if (!ok) {
        const importError = Saves.lastImportError && Saves.lastImportError.error;
        const quota = importError && (
          importError.name === "QuotaExceededError"
          || importError.name === "NS_ERROR_DOM_QUOTA_REACHED"
          || /quota/i.test(String(importError.message || ""))
        );
        throw Object.assign(new Error("invalid"), { code: quota ? "restore_quota" : "invalid_saves" });
      }
      // 导入一成功就清「待同步」并记归属（此时本机内容 == 取回的那一份），不等后面的网络请求
      setOwner();
      clearDirty();
      state.pendingRevision = null;
      state.confirmDownload = false;
      // 云端最新修订号不因恢复历史版本而变化：本机锚点仍指向云端最新，
      // 之后的上传才不会撞修订号冲突（内容差异由数据保护来提示）
      state.cloud = revision != null ? await refreshCloud() : data.save;
      state.autoError = null;
      if (revision != null) {
        // 恢复的是旧版本：自动同步暂停，等玩家确认后再决定要不要同步回云端
        state.conflict = null;
        state.guard = null;
        state.confirmGuard = null;
        state.clearedLocally = false;
        state.restoredVersion = revision;
        state.autoPaused = true;
      } else {
        state.conflict = null;
        state.guard = null;
        state.confirmGuard = null;
        state.clearedLocally = false;
        state.restoredVersion = null;
        state.autoPaused = false;
      }
      saveLocalMeta({
        revision: state.cloud.revision,
        updatedAt: state.cloud.updatedAt,
        syncedAt: new Date().toISOString(),
        fingerprint: localFingerprint(),
        ...(revision != null ? { restoredVersion: revision } : {}),
      });
      // v3.5.491：setBusy(false) 不再整块重绘，恢复成功后面板要显式刷新云端版本/按钮状态
      render();
      if (typeof window.flashHint === "function") {
        window.flashHint(revision != null
          ? `已把历史版本 rev ${revision} 恢复到本机，自动同步已暂停`
          : "云端存档已恢复，请点「继续游戏」", revision != null ? 1800 : 1200, revision != null);
      }
    } catch (e) {
      state.suppressSync = false;
      setError(e, "cloud");
      render();
    } finally { setBusy(false); }
  }

  async function doRefreshCloud() {
    if (!state.me) return;
    setBusy(true); setMessage("");
    try {
      await refreshCloud();
      if (state.cloud && state.localMeta && state.cloud.revision > state.localMeta.revision) {
        state.conflict = {
          serverRevision: state.cloud.revision,
          serverUpdatedAt: state.cloud.updatedAt,
          serverBytes: state.cloud.bytes,
        };
        state.autoPaused = true;
      }
      if (state.showHistory) await loadHistory();
      if (state.conflict) state.revealKind = "conflict";
      render();
      if (state.conflict) setMessageQuiet("云端状态已刷新", "ok");
      else setMessage("云端状态已刷新", "ok");
    } catch (e) {
      setError(e, "cloud");
    } finally { setBusy(false); }
  }

  async function doProfile(form) {
    const fd = new FormData(form);
    const nickname = String(fd.get("nickname") || "").trim();
    setBusy(true); setMessage("");
    try {
      const data = await request("/api/account/profile", { method: "POST", body: { nickname } });
      state.me = { ...state.me, ...data.user };
      render();
      setMessage("昵称已更新", "ok", "profile");
    } catch (e) { setError(e, FORM_SCOPES.profile, "profile"); }
    finally { setBusy(false); }
  }

  async function doPassword(form) {
    const fd = new FormData(form);
    const currentPassword = String(fd.get("currentPassword") || "");
    const newPassword = String(fd.get("newPassword") || "");
    const confirm = String(fd.get("confirm") || "");
    if (newPassword !== confirm) return setMessage("两次输入的密码不一致", "error", "password");
    setBusy(true); setMessage("");
    try {
      await request("/api/account/password", { method: "POST", body: { currentPassword, newPassword } });
      form.reset();
      await refreshSessions();
      render();
      setMessage("密码已修改，其它设备已退出", "ok", "password");
    } catch (e) { setError(e, FORM_SCOPES.password, "password"); }
    finally { setBusy(false); }
  }

  async function doRotateRecovery(form) {
    const fd = new FormData(form);
    const password = String(fd.get("password") || "");
    setBusy(true); setMessage("");
    try {
      const data = await request("/api/account/recovery-code", { method: "POST", body: { password } });
      state.recoveryCode = data.recoveryCode;
      form.reset();
      render();
      setMessage("新找回码已生成，请立即保存", "ok", "recovery");
    } catch (e) { setError(e, FORM_SCOPES.recovery, "recovery"); }
    finally { setBusy(false); }
  }

  async function revokeSession(id) {
    setBusy(true); setMessage("");
    try {
      await request(`/api/account/sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
      await refreshSessions();
      render();
      setMessage("该设备已退出登录", "ok", "sessions");
    } catch (e) { setError(e, "sessions", "sessions"); }
    finally { setBusy(false); }
  }

  async function doExport() {
    setBusy(true); setMessage("");
    try {
      const data = await request("/api/account/export", { timeout: UPLOAD_TIMEOUT });
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      // v3.5.459：文件名日期按本地时区（此前 toISOString() 是 UTC，东八区凌晨会写成昨天）
      link.download = `sakura-account-${state.me.username}-${Saves.localDateStamp()}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("账号数据已导出", "ok", "sessions");
    } catch (e) { setError(e, "sessions", "sessions"); }
    finally { setBusy(false); }
  }

  async function doDelete(form) {
    const fd = new FormData(form);
    const password = String(fd.get("password") || "");
    if (!fd.get("ack")) return setMessage("请先勾选确认注销", "error", "delete");
    if (!window.confirm("确定注销账号并删除云端存档？本机存档仍会保留，此操作不可撤销。")) return;
    setBusy(true); setMessage("");
    try {
      await request("/api/account", { method: "DELETE", body: { password, ack: true } });
      state.authRev += 1;
      resetAuthState();
      render();
      setMessage("账号已注销，本机存档仍保留", "ok");
    } catch (e) {
      setError(e, FORM_SCOPES.delete, "delete");
    } finally { setBusy(false); }
  }

  function resetAuthState() {
    clearTimeout(state.autoTimer); state.autoTimer = null;
    if (state.backoffTimer) { clearInterval(state.backoffTimer); state.backoffTimer = null; }
    state.backoffs = {};
    clearUploadUncertain();
    state.me = null;
    state.session = null;
    state.cloud = null;
    state.sessions = [];
    state.localMeta = null;
    state.conflict = null;
    state.guard = null;
    state.confirmGuard = null;
    state.confirmDownload = false;
    state.pendingRevision = null;
    state.confirmLogout = false;
    state.recoveryCode = null;
    state.history = null;
    state.showHistory = false;
    state.ownerMismatch = null;
    state.autoError = null;
    state.clearedLocally = false;
    state.restoredVersion = null;
    state.view = "login";
    state.busy = false;
  }

  /* 退出登录。clearLocal = true：连同本机存档一起清除（公用电脑用）。
     v3.4.55：不清除时，本机存档与它的归属标记都保留——之后换账号登录，
     账号模块会据此提示「此浏览器上的存档属于另一个账号」，不再自动上传。 */
  async function doLogout(clearLocal) {
    state.authRev += 1;
    setBusy(true);
    try { await request("/api/auth/logout", { method: "POST", body: {} }); } catch (_) {}
    resetAuthState();
    if (clearLocal) {
      state.suppressSync = true;
      try { Saves.clearAll(); } catch (_) {}
      state.suppressSync = false;
      invalidateLocalCache();
      // 账号模块自己的标记一并清掉：归属、待同步、各账号的同步锚点、自动同步偏好
      try {
        for (const key of Object.keys(localStorage)) {
          if (key === OWNER_KEY || key === DIRTY_KEY || key === AUTOSYNC_KEY || key === UNCERTAIN_KEY || key.startsWith("gayme_cloud_meta:")) {
            localStorage.removeItem(key);
          }
        }
      } catch (_) {}
      state.autoSync = false;
      state.dirty = false;
      if (typeof window.__game?.closeOverlay === "function") window.__game.closeOverlay();
      if (typeof window.__game?.backToTitle === "function") window.__game.backToTitle();
      if (typeof window.flashHint === "function") window.flashHint("已退出登录，并清除了此浏览器上的存档");
      return;
    }
    render();
    setMessage("已退出登录（本机存档保留在此浏览器）", "ok");
  }

  /* ================= 自动同步 ================= */

  // 自动同步当前被什么挡住：返回原因，空字符串表示可以上传
  function autoSyncBlocker() {
    if (!state.me || !state.autoSync) return "off";
    if (state.ownerMismatch) return "owner";
    if (state.autoPaused) return "paused";
    if (state.suppressSync || state.busy || state.uploadInFlight) return "busy";
    return "";
  }

  /* 存档变化后安排一次上传：DEBOUNCE_MS 内没有新变化就传。
     delayMs 指定等待时间（限流重试、间隔顺延时用）。
     v3.5.51：接收标签的补传要等 AUTO_CATCHUP_DELAY_MS，不能按普通 5s 防抖抢跑。 */
  function scheduleAutoUpload(delayMs = null) {
    const blocker = autoSyncBlocker();
    if (blocker === "off" || blocker === "owner" || blocker === "paused") return;
    clearTimeout(state.autoTimer);
    const baseWait = delayMs != null
      ? delayMs
      : (state.catchUpPending ? AUTO_CATCHUP_DELAY_MS : DEBOUNCE_MS);
    // v3.5.63：上传 429 退避期内不再按普通防抖抢跑，统一顺延到 Retry-After 结束。
    const uploadWait = backoffRemaining("upload") * 1000;
    const wait = uploadWait > 0 ? Math.max(baseWait, uploadWait + 1000) : baseWait;
    state.autoTimer = setTimeout(() => {
      state.autoTimer = null;
      const now = autoSyncBlocker();
      if (now === "off" || now === "owner" || now === "paused") return;
      if (now === "busy") { scheduleAutoUpload(1500); return; }   // 界面正忙，稍后再试
      // v3.4.55：两次上传之间至少间隔 tune.minUploadIntervalMs；不够就顺延到间隔期满
      const remain = tune.minUploadIntervalMs - (Date.now() - state.lastUploadAt);
      if (remain > 0) { scheduleAutoUpload(remain); return; }
      autoUpload();
    }, wait);
  }

  function handleAutoFailure(e) {
    if (e.code === "save_conflict" && e.data) {
      // v3.5.501：后台自动同步撞 409 与手动上传走同一份快照合并，冲突块/保护块出现时
      // 「云端版本」行与收集进度提示必须和块里的 rev 一致。
      applyServerSnapshot(e.data);
      state.conflict = e.data;
      state.autoPaused = true;
      state.revealKind = "conflict";
      setMessageQuiet("自动同步暂停：云端已被其它设备更新，请选择保留哪一份");
      return;
    }
    if ((e.code === "empty_overwrite" || e.code === "progress_shrink") && e.data) {
      applyServerSnapshot(e.data);
      state.guard = normalizeGuard(e.code, e.data);
      state.autoPaused = true;
      state.revealKind = "guard";
      setMessageQuiet("自动同步暂停：" + errText(e.code));
      return;
    }
    // v3.4.55：其余失败原先被直接吞掉——玩家以为在同步，其实早就停了。现在一律显示在面板上。
    if (e.code === "rate_limited") {
      // v3.5.63：优先标准 Retry-After，JSON retryAfter 继续兼容；没有头/字段时保守退 60 秒。
      const seconds = Math.max(1, Math.min(RETRY_MAX_SECONDS,
        Math.ceil(Number(e.retryAfter || (e.data && e.data.retryAfter) || 60))));
      const minutes = Math.max(1, Math.ceil(seconds / 60));
      state.autoError = { code: e.code, text: `操作太频繁，约 ${minutes} 分钟后自动重试`, at: new Date().toISOString() };
      state.backoffs.upload = { until: Date.now() + seconds * 1000, code: e.code };
      ensureBackoffTimer();
      syncFormControls();
      scheduleAutoUpload(seconds * 1000 + 1000);
      return;
    }
    if (e.code === "unauthenticated" || e.code === "http_401") {
      state.autoError = { code: e.code, text: "登录已过期，请重新登录", at: new Date().toISOString() };
      return;
    }
    // 网络类失败不暂停自动同步，下一次存档变化会重试
    state.autoError = { code: e.code, text: errText(e.code), at: new Date().toISOString() };
  }

  async function autoUpload({ keepalive = false } = {}) {
    // v3.5.63：退避期内不重试；页面关闭时直接放弃，等下次打开/下次变化再传。
    const uploadWait = backoffRemaining("upload");
    if (uploadWait > 0) {
      if (!keepalive) scheduleAutoUpload(uploadWait * 1000 + 1000);
      return;
    }
    if (autoSyncBlocker()) return;
    // v3.4.55：没有变化就不上传。原先每次排定都会整包上传，修订号与限流额度被白白消耗。
    // v3.5.47：有待核对上传时即使 dirty 已被刷新流程清掉，也要先把云端状态确认完。
    if (!state.dirty && !state.uploadUncertain) {
      state.catchUpPending = false;
      settleCatchUpMessage();
      return;
    }
    // v3.5.51：这次上传是不是替另一个标签补传；成功后给玩家一个明确提示。
    const catchUp = state.catchUpPending;
    state.catchUpPending = false;
    // v3.5.46：上一次上传超时且核对失败，先看云端是否其实已经写入；一致就不再重复 PUT。
    if (state.uploadUncertain) {
      const pending = await resolveUncertainUpload();
      if (pending.status === "unreachable") {
        handleAutoFailure({ code: "network" });
        return;
      }
      if (pending.status === "conflict") return;
      if (pending.status === "matched") {
        if (state.dirty) scheduleAutoUpload();
        else settleCatchUpMessage();
        return;
      }
    }
    const lockResult = await withUploadLock(async () => {
      // 等锁期间另一个标签可能已上传成功；必须重读共享键再决定要不要 PUT。
      refreshUploadStateFromStorage();
      if (!state.dirty && !state.uploadUncertain) {
        settleCatchUpMessage();
        return;
      }
      if (state.uploadUncertain) {
        const pending = await resolveUncertainUpload();
        if (pending.status === "unreachable") {
          handleAutoFailure({ code: "network" });
          return;
        }
        if (pending.status === "conflict") return;
        if (pending.status === "matched") {
          if (state.dirty) scheduleAutoUpload();
          else settleCatchUpMessage();
          return;
        }
        if (!state.dirty) {
          settleCatchUpMessage();
          return;
        }
      }
      // 数据保护先行在本机判断，省一次注定被拒的请求（服务端还有同样的检查兜底）
      const blocked = localBlocked(localProgress());
      if (blocked) {
        state.guard = blocked;
        state.autoPaused = true;
        state.revealKind = "guard";
        setMessageQuiet("自动同步暂停：" + errText(blocked.code));
        return;
      }
      // 先记代数再打包：打包之后发生的存档写入都不在这次上传的内容里
      const gen = state.dirtyGen;
      const ahead = await reconcileCloudAhead(gen);
      if (ahead === "synced") {
        if (state.dirty) scheduleAutoUpload();
        else settleCatchUpMessage();
        if (state.root && state.root.isConnected) render();
        return;
      }
      if (ahead === "conflict") {
        setMessage("自动同步暂停：云端已被其它设备更新，请选择保留哪一份");
        // v3.5.55：setMessage 只重绘提示节点；冲突按钮/被暂停的自动同步开关
        // 需要整块重绘，否则自动路径进入冲突后面板仍显示旧操作区。
        if (state.root && state.root.isConnected) render();
        return;
      }
      if (ahead === "unverified") {
        // 保守：云端读不到就不 PUT，避免拿旧锚点覆盖；稍后重试。
        state.autoError = { code: "cloud_unverified", text: "云端状态未确认，稍后重试", at: new Date().toISOString() };
        setMessage("自动同步暂停：云端状态未确认，稍后重试");
        scheduleAutoUpload(10000);
        if (state.root && state.root.isConnected) render();
        return;
      }
      const payload = buildCloudPayload();
      const baseRevision = currentBaseRevision();
      const startedAt = Date.now();
      state.uploadInFlight = true;
      try {
        const data = await request("/api/saves", {
          method: "PUT", timeout: tune.uploadTimeoutMs, keepalive,
          body: { data: payload, baseRevision, force: false },
        });
        afterUpload(data.save, gen);
        state.lastUploadAt = startedAt;
        if (catchUp) {
          state.message = { type: "ok", text: "已自动补传另一标签的存档" };
        }
        // 上传期间又有新变化：接着安排下一次（会遵守最小间隔）
        if (state.dirty) scheduleAutoUpload();
      } catch (e) {
        if (e.code === "timeout") {
          const handled = await reconcileTimedOutUpload(payload, baseRevision, gen);
          if (handled) {
            // 超时核对期间本机又有新存档：继续排下一次；已被冲突/暂停挡住时 schedule 会自行返回。
            if (state.dirty) scheduleAutoUpload();
          } else {
            handleAutoFailure(e);
          }
        } else {
          handleAutoFailure(e);
        }
      } finally {
        state.uploadInFlight = false;
        if (state.root && state.root.isConnected) render();
      }
    });
    if (lockResult === UPLOAD_LOCK_TIMEOUT) {
      state.autoError = { code: "upload_locked", text: "另一个标签正在上传，稍后重试", at: new Date().toISOString() };
      scheduleAutoUpload(3000);
    }
  }

  /* v3.4.55：页面转入后台或关闭时立即上传一次。
     原先只有「5 秒后上传」的定时器，而页面一隐藏定时器就被浏览器冻结，关页时根本来不及发出，
     云端经常落后于本机。带 keepalive 的请求在页面关闭后仍能发出。
     监听要晚于引擎注册（见文件末尾）：引擎在同样的事件里先写最后一次自动进度，这里随后就传。 */
  function flushOnHide() {
    if (document.visibilityState !== "hidden") return;
    const blocker = autoSyncBlocker();
    if (blocker || !state.dirty) return;
    clearTimeout(state.autoTimer);
    state.autoTimer = null;
    if (localBlocked(localProgress())) return;   // 需要玩家选择，留到下次打开面板时提示
    autoUpload({ keepalive: true });
  }

  // 设置页点「清空」之后调用（js/ui/panels.js）。云端存档不受影响；
  // 自动同步必须暂停，否则重新开局的第一次自动存档就会把空状态推上云端。
  function onLocalCleared() {
    if (!state.me) return;
    // v3.5.57：设置页直接调 Saves.clearAll()，不会走 sakura:saved；这里必须手动失效。
    invalidateLocalCache();
    clearTimeout(state.autoTimer);
    state.autoTimer = null;
    state.clearedLocally = true;
    state.autoPaused = true;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => setMessage("找回码已复制", "ok")).catch(() => fallbackCopy(text));
    } else fallbackCopy(text);
  }

  function fallbackCopy(text) {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    try {
      area.select();
      document.execCommand("copy");
      setMessage("找回码已复制", "ok");
    } catch (_) {
      setMessage("复制失败，请手动选中保存");
    } finally {
      area.remove();
    }
  }

  function bind() {
    if (!state.root || state.root.dataset.acctBound === "1") return;
    state.root.dataset.acctBound = "1";

    state.root.addEventListener("submit", (e) => {
      const form = e.target.closest && e.target.closest("form[data-acct-form]");
      if (!form || !state.root.contains(form)) return;
      e.preventDefault();
      if (state.busy) return;
      const kind = form.dataset.acctForm;
      const blocked = formBlock(kind, form);
      if (blocked) { showBackoff(blocked.scope, blocked.code, blocked.wait); return; }
      if (kind === "login") doLogin(form);
      else if (kind === "register") doRegister(form);
      else if (kind === "recover") doRecover(form);
      else if (kind === "profile") doProfile(form);
      else if (kind === "password") doPassword(form);
      else if (kind === "recovery") doRotateRecovery(form);
      else if (kind === "delete") doDelete(form);
    });

    state.root.addEventListener("click", (e) => {
      const btn = e.target.closest && e.target.closest("[data-acct-action]");
      if (!btn || !state.root.contains(btn)) return;
      const action = btn.dataset.acctAction;
      if (action === "tab-login") { state.view = "login"; state.message = null; render(); }
      else if (action === "tab-register") { state.view = "register"; state.message = null; render(); }
      else if (action === "tab-recover") { state.view = "recover"; state.message = null; render(); }
      else if (action === "finish-register") {
        state.view = "account";
        state.recoveryCode = null;
        // v3.5.496：注册成功先展示找回码页（view="registered"），doRegister 里 applyOwnerPolicy 登记的
        // revealKind="owner" 会被那次 render 消费掉且页面上没有归属块；玩家保存找回码进入账号面板时
        // 必须重新登记，否则乙账号注册后归属冲突块停在可视区外（320×480@130% 顶 451 > 可视底 445、
        // 390×844@130% 顶 812 > 784、844×390@130% 顶 384 > 350）。
        if (state.ownerMismatch) state.revealKind = "owner";
        render();
        scheduleAutoUpload();
      }
      else if (action === "copy-recovery") { if (state.recoveryCode) copyText(state.recoveryCode); }
      else if (action === "upload") doUpload(false);
      else if (action === "upload-force") doUpload(true);
      // v3.5.500：常规「从云端恢复」/冲突块「用云端覆盖本机」永远是恢复云端最新，必须清掉
      // 之前历史版本确认残留的 pendingRevision，否则确认框与 doDownload 都会沿用旧修订号。
      else if (action === "download") {
        state.pendingRevision = null;
        state.confirmGuard = null;
        state.confirmLogout = false;
        state.confirmDownload = true;
        state.revealKind = "confirm-download";
        render();
      }
      else if (action === "download-confirm") doDownload(state.pendingRevision);
      else if (action === "download-cancel") { state.confirmDownload = false; state.pendingRevision = null; render(); }
      else if (action === "dismiss-conflict") {
        state.conflict = null;
        state.guard = null;
        state.confirmDownload = false;
        state.pendingRevision = null;
        state.confirmGuard = null;
        state.autoPaused = true;
        render();
        setMessage("已暂缓处理，自动同步保持暂停");
      }
      // v3.4.55 数据保护：仍要用本机覆盖云端 → 二次确认 → 带放行标记上传
      else if (action === "guard-force") {
        state.confirmDownload = false;
        state.pendingRevision = null;
        state.confirmLogout = false;
        state.confirmGuard = { ...(state.guard || {}), force: false };
        state.revealKind = "confirm-guard";
        render();
      }
      else if (action === "guard-force-cancel") { state.confirmGuard = null; render(); }
      else if (action === "guard-force-confirm") {
        const force = Boolean(state.confirmGuard && state.confirmGuard.force);
        state.confirmGuard = null;
        doUpload(force, { allowEmpty: true, allowShrink: true });
      }
      // v3.4.55 存档归属：本机存档属于另一个账号时的两个选择
      else if (action === "owner-adopt") {
        state.ownerMismatch = null;
        setOwner();
        render();
        doUpload(false);
      } else if (action === "owner-keep") {
        state.ownerMismatch = null;
        setAutoSyncPreference(false);
        clearTimeout(state.autoTimer); state.autoTimer = null;
        render();
        setMessage("本机存档已留在本机，自动同步已关闭", "ok");
      }
      // v3.4.55 历史版本
      else if (action === "toggle-history") {
        state.showHistory = !state.showHistory;
        render();
        if (state.showHistory && state.history === null) loadHistory();
      } else if (action === "restore-version") {
        state.pendingRevision = Number(btn.dataset.rev);
        state.confirmGuard = null;
        state.confirmLogout = false;
        state.confirmDownload = true;
        state.revealKind = "confirm-download";
        render();
      }
      else if (action === "refresh-cloud") doRefreshCloud();
      // v3.4.55 退出登录：先让玩家选是否一并清除本机存档（公用电脑）
      else if (action === "logout") {
        state.confirmDownload = false;
        state.pendingRevision = null;
        state.confirmGuard = null;
        state.confirmLogout = true;
        state.revealKind = "confirm-logout";
        render();
      }
      else if (action === "logout-cancel") { state.confirmLogout = false; render(); }
      else if (action === "logout-keep") doLogout(false);
      else if (action === "logout-clear") doLogout(true);
      else if (action === "export-data") doExport();
      else if (action === "revoke-session") revokeSession(btn.dataset.id);
      else if (action === "retry-health") { state.ready = false; state.health = "unknown"; boot(); }
    });

    // 登录用户名改变后立刻重算「这个用户名是否仍被锁定」，换号登录不必等刷新。
    state.root.addEventListener("input", (e) => {
      const form = e.target.closest && e.target.closest('form[data-acct-form="login"]');
      if (!form) return;
      // 原来那个用户名的锁定文案不再适用于新用户名时，及时收掉，避免按钮已可用但提示还在倒计时。
      if (!formBlock("login", form) && state.message && String(state.message.backoffScope || "").startsWith("login:")) {
        state.message = null;
        paintMessage();
      }
      syncFormControls();
    });

    state.root.addEventListener("change", (e) => {
      const box = e.target.closest && e.target.closest("[data-acct-auto]");
      if (!box || !state.root.contains(box)) return;
      setAutoSyncPreference(!!box.checked);
      if (state.autoSync) {
        // v3.4.55：存档归属未解决时不能靠「重新勾选」绕过去——那会把别人的存档传进当前账号
        if (!state.ownerMismatch) state.autoPaused = false;
        // 开启的那一刻本机就没有存档、或收集进度比云端少：现在就说清楚并暂停，
        // 而不是等上传被拒（新设备上勾「自动同步」的玩家，多半以为它会把云端存档拉下来）
        const blocked = state.ownerMismatch ? null : localBlocked(localProgress());
        if (blocked) {
          state.guard = blocked;
          state.autoPaused = true;
          state.revealKind = "guard";
          render();
          setMessageQuiet(blocked.code === "empty_overwrite"
            ? "本机没有存档，已暂停自动同步——请先从云端恢复" : "本机的收集进度比云端少，已暂停自动同步");
          return;
        }
        scheduleAutoUpload();
      } else {
        clearTimeout(state.autoTimer); state.autoTimer = null;
      }
    });
  }

  // mount 每次设置页重建都会替换容器；重新绑定事件，避免监听器丢失。
  const originalMount = mount;
  let mountedRoot = null;
  function mountWithBind(container) {
    if (!container) return;
    if (!ACCOUNT_ENABLED) { originalMount(container); return; }   // 关闭时不绑定任何事件
    if (container !== mountedRoot) {
      state.root = container;
      mountedRoot = container;
    }
    originalMount(container);
    bind();
  }

  // v3.5.57：非存档键的写入（设置/图鉴/结局等）只让包缓存失效，不标脏、不排上传。
  window.addEventListener("sakura:local-changed", () => {
    if (!ACCOUNT_ENABLED) return;
    invalidateLocalCache();
  });

  window.addEventListener("sakura:saved", (event) => {
    if (!ACCOUNT_ENABLED) return;   // 账号功能关闭时连「待同步」标记都不用写
    // v3.5.57：本机存档写入（含 suppressSync 的云端恢复/导入）必须让包缓存失效；
    // 即使不标 dirty，也不能拿恢复前的旧包去比对或上传。
    invalidateLocalCache();
    // v3.4.55：记下「有未上传的变化」。没有变化的排定不再上传。
    // v3.5.48：本地备份导入成功也会补发一次 sakura:saved（detail.imported=true），
    // 让导入后立即标脏并参与自动同步；云端恢复设置了 suppressSync，不会在这里标脏。
    if (!state.suppressSync) {
      markDirty();
      // 导入可能发生在标题页设置里，账号面板不会像游戏内导入那样被关闭重开；
      // 这里主动重绘一次，玩家不用退出再进就能看到「待同步」。
      if (event?.detail?.imported && state.root && state.root.isConnected) {
        state.message = { type: "ok", text: "备份已导入，待上传到云端" };
        render();
      }
    }
    scheduleAutoUpload();
  });

  /* v3.5.49：多标签页同步。
     storage 事件只在“其它标签”里触发；本标签自己的写入不会回放。
     另一个标签导入本地备份或普通存档后，会先写存档键，再由账号模块写 DIRTY_KEY。
     Saves 的 storage 监听会先重载存档聚合对象；这里再补上账号层的「待同步」状态，
     避免玩家必须切回原标签或刷新才能看到本机已变化。
     v3.5.51：接收标签也排一次补传。源标签会在 5s 防抖后自己传；若它在防抖内被关闭，
     就由本标签在 8s 后接手。两标签同时排定由 v3.5.50 上传锁串行化，后拿锁的会跳过。 */
  window.addEventListener("storage", (event) => {
    if (!ACCOUNT_ENABLED || !state.me) return;
    const isDirtyKey = event.key === DIRTY_KEY;
    const isAccountKey = event.key === null || event.key === OWNER_KEY
      || event.key === AUTOSYNC_KEY || event.key === UNCERTAIN_KEY
      || (event.key && event.key.startsWith("gayme_cloud_meta:"));
    // v3.5.58：其它标签写设置/图鉴/旗标等云端记录键时，也要让本标签缓存失效。
    // 之前只监听 dirty/账号键，跨标签改设置后本标签仍拿旧 payload，手动上传会丢设置。
    const isCloudKey = typeof Saves !== "undefined" && typeof Saves.isCloudRecordKey === "function"
      && Saves.isCloudRecordKey(event.key);
    if (!isDirtyKey && !isAccountKey && !isCloudKey) return;
    // v3.5.57：其它标签写 dirty 说明本机存档变了；清空 site data 也要失效缓存。
    if (event.key === null || isCloudKey || (isDirtyKey && event.newValue === "1")) invalidateLocalCache();
    // 非存档键（设置/图鉴/旗标）和清空删除只失效，不参与 dirty 重算：
    // 否则改设置会被当成“待上传存档”，与 v3.5.57「只失效、不标脏」的语义冲突。
    if (isCloudKey && !isDirtyKey && event.key !== null) {
      if (state.root && state.root.isConnected) render();
      return;
    }
    state.localMeta = loadLocalMeta();
    state.autoSync = autoSyncEnabled();
    state.uploadUncertain = loadUploadUncertain();
    if (isDirtyKey && event.newValue === "1") {
      // 另一个标签确实写了本机存档：标脏，并让本标签正在上传的任务失效。
      state.dirty = true;
      state.dirtyGen += 1;
      state.catchUpPending = true;
      state.message = { type: "ok", text: "本机存档已变化，待上传到云端" };
    } else {
      // DIRTY_KEY 被清掉或账号元信息变化：用本机指纹重算，不能盲目信 localStorage，
      // 因为另一个标签可能刚上传完，而本标签的旧上传任务还没收尾。
      state.dirty = hasUnsyncedLocal();
      if (!state.dirty) {
        state.catchUpPending = false;
        settleCatchUpMessage();
      }
    }
    // 本标签是接收方时也排一次；自动同步关闭、归属冲突或已暂停时 schedule 会自行返回。
    if (state.dirty) scheduleAutoUpload();
    if (state.root && state.root.isConnected) render();
  });

  window.addEventListener("i18nchange", () => { if (state.root && state.root.isConnected) render(); });

  // 页面转后台 / 关闭时补传。等页面脚本都跑完再注册：
  // 引擎在同样的事件里写最后一次自动进度，这里排在它后面才能把那次写入也传上去。
  if (ACCOUNT_ENABLED) {
    const registerFlush = () => {
      document.addEventListener("visibilitychange", flushOnHide);
      window.addEventListener("pagehide", flushOnHide);
    };
    if (document.readyState === "loading") {
      window.addEventListener("DOMContentLoaded", registerFlush, { once: true });
    } else {
      registerFlush();
    }
  }

  window.AccountUI = {
    mount: mountWithBind,
    enabled: ACCOUNT_ENABLED,   // v3.4.55：本部署是否启用账号功能
    state,
    boot,
    render,
    // v3.4.55：设置页「清空」后调用，暂停自动同步
    onLocalCleared,
    // v3.4.55：测试用——调整同步节奏参数
    _tune(overrides) { Object.assign(tune, overrides || {}); },
    // v3.5.57：测试用——本机包/指纹缓存命中统计
    _cacheStats() { return { epoch: localCacheEpoch, ...cacheStats }; },
  };
})();
