/* js/vendor.bundle.js · 由 tools/build_bundles.py 生成，勿手改；v3.4.84；源：js/saves.js, js/lifecycle.js, js/minigames.js, js/game-help.js, js/media-cache.js, js/gamekit.js, js/ui/panels.js, js/account.js, js/sw-register.js */

/* ===== js/saves.js ===== */
/* ========================================
   樱时信笺 · 存档系统 (saves.js) v2
   - 多槽位存档 / 读档 (localStorage)
   - 结局图鉴 / CG 图鉴 / 关键词收集 / 信件
   - 全局设置 / 多周目标记 / 流程图缓存
   ======================================== */

const SAVE_SLOTS = 9;
const STORAGE_KEY   = "sakura_letters_saves_v2";
const SETTINGS_KEY  = "sakura_letters_settings_v2";
const AUTOSAVE_KEY   = "sakura_letters_autosave_v2";   // 自动存档（防刷新丢失，v2.9.8）
const ENDINGS_KEY   = "sakura_letters_endings_v2";
const KEYWORDS_KEY  = "sakura_letters_keywords_v2";
const CG_KEY        = "sakura_letters_cg_v2";
const LETTERS_KEY   = "sakura_letters_letters_v2";
const FLAGS_KEY     = "sakura_letters_flags_v2";
const COMPOSED_KEY  = "sakura_letters_composed_v2";
const MEMORIES_KEY  = "sakura_letters_memories_v2";
/* v0.5.0 新玩法存储 */
const CLUES_KEY        = "sakura_letters_clues_v2";       // 环境线索
const INBOX_KEY        = "sakura_letters_inbox_v2";       // 角色主动来信
const MOMENTS_KEY      = "sakura_letters_moments_v2";     // 朋友圈动态
const MOMENT_LIKES_KEY = "sakura_letters_moment_likes_v2";
const MOMENT_COMMENTS_KEY = "sakura_letters_moment_comments_v2";
const DREAM_KEY        = "sakura_letters_dream_v2";       // 梦境碎片
const PERSONALITY_KEY  = "sakura_letters_personality_v2"; // 性格画像
// v3.3.3：性格画像完整维度集合（剧情/玩法实际会写入的 8 个维度；
// 此前默认结构仅 4 维，导致 careful/patient/calm/creative 在图鉴显示英文）
const PERSONALITY_DIMS = ["brave", "kind", "active", "honest", "careful", "patient", "calm", "creative"];
// v3.3.3：各维度正/负向中文标签 [正向, 负向]，供画像面板与性格标签统一取值
const PERSONALITY_LABELS = {
  brave: ["敢", "慎"], kind: ["温", "冷"], active: ["行", "思"], honest: ["真", "藏"],
  careful: ["细", "粗"], patient: ["耐", "急"], calm: ["静", "躁"], creative: ["新", "守"],
};
const DOODLE_KEY       = "sakura_letters_doodle_v2";     // 涂鸦记录
/* v0.6.0 新玩法存储 */
const COLLAGE_KEY      = "sakura_letters_collage_v2";    // 拼贴诗
const ECHO_KEY         = "sakura_letters_echo_v2";       // 回声台词
const PHOTO_KEY        = "sakura_letters_photo_v2";      // 摄影构图
const RHYTHM_KEY       = "sakura_letters_rhythm_v2";     // 节奏敲击

/* v0.7.0 新玩法存储 */
const SCENT_KEY        = "sakura_letters_scent_v2";       // 气味收集
const SILENCE_KEY      = "sakura_letters_silence_v2";     // 沉默选择记录
const TOUCH_KEY        = "sakura_letters_touch_v2";      // 触觉关怀记录
const TEMPERATURE_KEY  = "sakura_letters_temperature_v2";// 温度感知

/* v0.8.0 新玩法存储 */
const TAROT_KEY        = "sakura_letters_tarot_v2";       // 占卜抽牌
const DREAMWEAVE_KEY   = "sakura_letters_dreamweave_v2"; // 梦境编织
const HANDWRITING_KEY  = "sakura_letters_handwriting_v2";// 笔迹选择
const SPECTRUM_KEY     = "sakura_letters_spectrum_v2";   // 情绪光谱

/* v0.9.0 新玩法存储 */
const CONSTELLATION_KEY = "sakura_letters_constellation_v2"; // 星座连线
const STETHOSCOPE_KEY   = "sakura_letters_stethoscope_v2";   // 心声听诊
const PUZZLE_KEY        = "sakura_letters_puzzle_v2";         // 信物拼图
const PERFUME_KEY       = "sakura_letters_perfume_v2";       // 气味调香

/* v1.0.0 新玩法存储 */
const BREATH_KEY        = "sakura_letters_breath_v2";         // 呼吸引导
const TIMECAPSULE_KEY   = "sakura_letters_timecapsule_v2";   // 时光胶囊
const FOLD_KEY          = "sakura_letters_fold_v2";         // 信纸折痕
const REFLECTION_KEY    = "sakura_letters_reflection_v2";    // 倒影对齐

/* v1.1.0 新玩法存储 */
const LIGHTDRAW_KEY = "sakura_letters_lightdraw_v2";   // 光影描绘
const MIMIC_KEY     = "sakura_letters_mimic_v2";       // 声音模仿
const SEASON_KEY    = "sakura_letters_season_v2";      // 季节切换
const PULSE_KEY     = "sakura_letters_pulse_v2";       // 脉搏同步

/* v1.2.0 新玩法存储 */
const TEA_KEY       = "sakura_letters_tea_v2";         // 茶席品茗
const ASTRONOMY_KEY = "sakura_letters_astronomy_v2";   // 星象观测
const PALETTE_KEY   = "sakura_letters_palette_v2";     // 颜料调配
const PIANO_KEY     = "sakura_letters_piano_v2";       // 琴键演奏

/* v1.3.0 新玩法存储 */
const DICE_KEY    = "sakura_letters_dice_v2";        // 占星骰子
const WIND_KEY    = "sakura_letters_wind_v2";        // 风向感知
const DECODE_KEY  = "sakura_letters_decode_v2";      // 梦境解码
const RAIN_KEY    = "sakura_letters_rain_v2";        // 雨滴节奏

/* v1.4.0 新玩法存储 */
const RUBBING_KEY  = "sakura_letters_rubbing_v2";    // 拓印
const COLLECT_KEY  = "sakura_letters_collect_v2";    // 集字
const FOCUS_KEY    = "sakura_letters_focus_v2";      // 光影对焦
const SCENTMEM_KEY = "sakura_letters_scentmem_v2";   // 气味记忆

/* v1.5.0 新玩法存储 */
const TEALEAF_KEY = "sakura_letters_tealeaf_v2";   // 茶渍占卜
const SHADOW_KEY  = "sakura_letters_shadow_v2";    // 影子对齐
const CANDLE_KEY  = "sakura_letters_candle_v2";    // 烛火守护
const DIAL_KEY    = "sakura_letters_dial_v2";       // 电话拨号

/* v1.6.0 新玩法存储 */
const FOGGY_KEY   = "sakura_letters_foggy_v2";     // 雾窗描绘
const SUGAR_KEY   = "sakura_letters_sugar_v2";     // 糖块拼图
const CHIME_KEY   = "sakura_letters_chime_v2";     // 钟调共振
const HOURGLASS_KEY = "sakura_letters_hourglass_v2"; // 沙漏计时

/* v1.7.0 新玩法存储 */
const KITE_KEY    = "sakura_letters_kite_v2";       // 风筝引线
const LOCK_KEY    = "sakura_letters_lock_v2";       // 密码锁
const ORIGAMI_KEY = "sakura_letters_origami_v2";   // 折纸造型
const ORBIT_KEY   = "sakura_letters_orbit_v2";       // 星轨追踪

/* v1.8.0 新玩法存储 */
const FIREFLY_KEY    = "sakura_letters_firefly_v2";    // 萤火引路
const WINDCHIME_KEY  = "sakura_letters_windchime_v2"; // 风铃调音
const BOTTLE_KEY     = "sakura_letters_bottle_v2";    // 瓶中信
const ECHOLOC_KEY    = "sakura_letters_echoloc_v2";   // 回声定位

/* v1.9.0 新玩法存储 */
const COMPASS_KEY    = "sakura_letters_compass_v2";    // 罗盘导航
const TELEGRAPH_KEY  = "sakura_letters_telegraph_v2";  // 密码电报
const BALANCE_KEY    = "sakura_letters_balance_v2";    // 天平称重
const PENDULUM_KEY   = "sakura_letters_pendulum_v2";   // 钟摆节奏

/* v2.0.0 新玩法存储 */
const METRONOME_KEY  = "sakura_letters_metronome_v2";  // 节拍器同步
const STARCHART_KEY  = "sakura_letters_starchart_v2";  // 星图连线
const LENS_KEY        = "sakura_letters_lens_v2";        // 透镜聚焦
const TUNING_KEY      = "sakura_letters_tuning_v2";      // 弦音调音

/* v2.1.0 新玩法存储 */
const ECLIPSE_KEY     = "sakura_letters_eclipse_v2";     // 日蚀对位
const STAMP_KEY       = "sakura_letters_stamp_v2";       // 印章对齐
const ASTROLABE_KEY   = "sakura_letters_astrolabe_v2";   // 星盘仪
const SANDPAINT_KEY   = "sakura_letters_sandpaint_v2";   // 沙画凝形

/* v2.2.0 新玩法存储 */
const KALEIDO_KEY     = "sakura_letters_kaleido_v2";     // 万花筒
const ABACUS_KEY      = "sakura_letters_abacus_v2";      // 算盘珠
const GEAR_KEY        = "sakura_letters_gear_v2";        // 齿轮咬合
const TOPO_KEY        = "sakura_letters_topo_v2";        // 等高线

/* v2.3.0 新玩法存储 */
const SUNDIAL_KEY     = "sakura_letters_sundial_v2";     // 日晷对时
const DYE_KEY         = "sakura_letters_dye_v2";         // 染缸调色
const WINDMILL_KEY    = "sakura_letters_windmill_v2";    // 风车叶片
const WEAVE_KEY       = "sakura_letters_weave_v2";       // 经纬编织

/* v2.4.0 新玩法存储 */
const MIRROR_KEY      = "sakura_letters_mirror_v2";      // 镜面对称
const LANTERN_KEY     = "sakura_letters_lantern_v2";     // 灯笼排列
const RIPPLE_KEY      = "sakura_letters_ripple_v2";      // 水波纹
const MOSAIC_KEY     = "sakura_letters_mosaic_v2";      // 马赛克拼图

/* v2.5.0 新玩法存储 */
const STELE_KEY       = "sakura_letters_stele_v2";       // 碑帖拼合
const CELESTIAL_KEY   = "sakura_letters_celestial_v2";   // 星轨推演
const DRUM_KEY        = "sakura_letters_drum_v2";        // 节拍鼓点
const VANE_KEY        = "sakura_letters_vane_v2";        // 风向标

/* v2.6.0 新玩法存储 */
const CLEPSYDRA_KEY   = "sakura_letters_clepsydra_v2";   // 漏刻计时
const JIGSAW_KEY      = "sakura_letters_jigsaw_v2";      // 拼图归位
const CHESS_KEY       = "sakura_letters_chess_v2";       // 棋局推演
const FLAG_KEY        = "sakura_letters_flag_v2";        // 旗阵辨识
const TIMELINE_KEY     = "sakura_letters_timeline_v2";    // 后日谈时间线
const TRIAGE_KEY       = "sakura_letters_triage_v2";      // 后日谈回信分拣
const WALL_KEY         = "sakura_letters_wall_v2";        // 后日谈留言墙
const PROOFREAD_KEY    = "sakura_letters_proofread_v2";   // 后日谈校刊校对
const META_KEY        = "sakura_letters_meta_v3";
// v3.3.10：统计元数据（累计游玩时长等），与剧情 flags 分离，避免互相覆盖
const STATS_KEY       = "sakura_letters_stats_v2";
const STORAGE_SCHEMA_VERSION = 3;

const GAME_STORAGE_KEYS = [STORAGE_KEY, AUTOSAVE_KEY, ENDINGS_KEY, KEYWORDS_KEY, CG_KEY, LETTERS_KEY,
  FLAGS_KEY, STATS_KEY, SETTINGS_KEY, COMPOSED_KEY, MEMORIES_KEY,
  CLUES_KEY, INBOX_KEY, MOMENTS_KEY, MOMENT_LIKES_KEY, MOMENT_COMMENTS_KEY,
  DREAM_KEY, PERSONALITY_KEY, DOODLE_KEY, COLLAGE_KEY, ECHO_KEY, PHOTO_KEY, RHYTHM_KEY,
  SCENT_KEY, SILENCE_KEY, TOUCH_KEY, TEMPERATURE_KEY, TAROT_KEY, DREAMWEAVE_KEY,
  HANDWRITING_KEY, SPECTRUM_KEY, CONSTELLATION_KEY, STETHOSCOPE_KEY, PUZZLE_KEY,
  PERFUME_KEY, BREATH_KEY, TIMECAPSULE_KEY, FOLD_KEY, REFLECTION_KEY, LIGHTDRAW_KEY,
  MIMIC_KEY, SEASON_KEY, PULSE_KEY, TEA_KEY, ASTRONOMY_KEY, PALETTE_KEY, PIANO_KEY,
  DICE_KEY, WIND_KEY, DECODE_KEY, RAIN_KEY, RUBBING_KEY, COLLECT_KEY, FOCUS_KEY,
  SCENTMEM_KEY, TEALEAF_KEY, SHADOW_KEY, CANDLE_KEY, DIAL_KEY, FOGGY_KEY, SUGAR_KEY,
  CHIME_KEY, HOURGLASS_KEY, KITE_KEY, LOCK_KEY, ORIGAMI_KEY, ORBIT_KEY, FIREFLY_KEY,
  WINDCHIME_KEY, BOTTLE_KEY, ECHOLOC_KEY, COMPASS_KEY, TELEGRAPH_KEY, BALANCE_KEY,
  PENDULUM_KEY, METRONOME_KEY, STARCHART_KEY, LENS_KEY, TUNING_KEY, ECLIPSE_KEY,
  STAMP_KEY, ASTROLABE_KEY, SANDPAINT_KEY, KALEIDO_KEY, ABACUS_KEY, GEAR_KEY, TOPO_KEY,
  SUNDIAL_KEY, DYE_KEY, WINDMILL_KEY, WEAVE_KEY, MIRROR_KEY, LANTERN_KEY, RIPPLE_KEY,
  MOSAIC_KEY, STELE_KEY, CELESTIAL_KEY, DRUM_KEY, VANE_KEY, CLEPSYDRA_KEY, JIGSAW_KEY,
  CHESS_KEY, FLAG_KEY, TIMELINE_KEY, TRIAGE_KEY, WALL_KEY, PROOFREAD_KEY];

// 账号云同步只关心「存档变化」：整包存档与自动进度。设置滑杆等频繁写入不触发上传。
const SAVE_EVENT_KEYS = new Set([STORAGE_KEY, AUTOSAVE_KEY]);

const DEFAULT_SETTINGS = Object.freeze({
  textSpeed: 30,
  autoDelay: 1200,
  bgmVolume: 0.4,
  sfxVolume: 0.6,
  particles: true,
  bgm: true,
  // v3.3.12：界面字号缩放（0.9–1.3）与「减少动效」开关
  fontScale: 1,
  reduceMotion: false,
  // v3.4.50：界面模糊开关（关闭后取消 backdrop-filter，软件渲染 / 弱 GPU 更流畅）
  blurEffects: true,
  // v3.4.76：低配自动降级开关——默认开启，检测到低配时自动关模糊；手动改模糊即视为覆盖
  blurAuto: true,
});

function createDefaultSaveData() {
  return { slots: new Array(SAVE_SLOTS).fill(null), lastSlot: null };
}

function createDefaultEndings() {
  return { unlocked: [], count: 0 };
}

function createDefaultSettings() {
  return Object.assign({}, DEFAULT_SETTINGS);
}

const NUMERIC_SETTING_RANGES = Object.freeze({
  textSpeed: { min: 5, max: 80, integer: true },
  autoDelay: { min: 500, max: 4000, integer: true },
  bgmVolume: { min: 0, max: 1, integer: false },
  sfxVolume: { min: 0, max: 1, integer: false },
  fontScale: { min: 0.9, max: 1.3, integer: false },
});

function normalizeSettings(value) {
  const normalized = createDefaultSettings();
  if (!value || typeof value !== "object" || Array.isArray(value)) return normalized;

  for (const [key, range] of Object.entries(NUMERIC_SETTING_RANGES)) {
    const raw = value[key];
    if (typeof raw !== "number" || !Number.isFinite(raw)) continue;
    const bounded = Math.min(range.max, Math.max(range.min, raw));
    normalized[key] = range.integer ? Math.round(bounded) : bounded;
  }
  for (const key of ["particles", "bgm", "reduceMotion", "blurEffects", "blurAuto"]) {
    if (typeof value[key] === "boolean") normalized[key] = value[key];
  }
  return normalized;
}

function isKnownSetting(key) {
  return Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, key);
}

function cloneValue(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

/* ============ 存档方法工厂 ============
   历史上 100 多个 localStorage 键各自手写「读取 / 写入 / 读单条」三个方法，
   形态完全一致却重复上千行。以下两个工厂统一实现，仅保留键名与字段差异。 */

// 纯对象校验（排除数组与 null），作为默认的结构校验器
function isPlainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

// 「按 nodeId 记录」型：存储结构 { [nodeId]: { ...fields, ts } }
// 生成 getXxxRecords() / saveXxxRecord(nodeId, ...) / getXxxRecord(nodeId)
// names 用于覆盖方法名，兼容命名不规则的存储（如 Photo：getPhotos / savePhoto / getPhoto）
function recordStore(key, name, fields, names) {
  const listName = (names && names.list) || `get${name}Records`;
  const saveName = (names && names.save) || `save${name}Record`;
  const oneName = (names && names.one) || `get${name}Record`;
  return {
    [listName]() { return this._read(key, {}, isPlainObject); },
    [saveName](nodeId, ...args) {
      const all = this[listName]();
      const record = {};
      let argIndex = 0;
      // 字段可以是名字（取自入参），也可以是 [名字, 字面量]（固定默认值，如 delivered: false）
      fields.forEach((field) => {
        if (Array.isArray(field)) record[field[0]] = field[1];
        else record[field] = args[argIndex++];
      });
      record.ts = Date.now();
      all[nodeId] = record;
      return this._write(key, JSON.stringify(all));
    },
    [oneName](nodeId) { return this[listName]()[nodeId]; },
  };
}

// 「解锁型 id 列表」：存储结构 [id, id, ...]，已存在则返回 false，新增才写入
function unlockListStore(key, listName, addName, hasName) {
  return {
    [listName]() { return this._read(key, [], Array.isArray); },
    [addName](id) {
      const list = this[listName]();
      if (list.includes(id)) return false;
      list.push(id);
      return this._write(key, JSON.stringify(list));
    },
    [hasName](id) { return this[listName]().includes(id); },
  };
}

// 引擎可注入的会话快照与导入回调：保证导出/导入不只依赖 UI 路径
let sessionSnapshotProvider = null;
let importHandler = null;

// 导入前的关键结构校验：校验失败整体拒绝，避免非法数据清空有效存档
function validateImportedRecords(records) {
  if (STORAGE_KEY in records) {
    const v = records[STORAGE_KEY];
    if (!v || typeof v !== "object" || Array.isArray(v) || !Array.isArray(v.slots) || v.slots.length > SAVE_SLOTS) return false;
    for (const slot of v.slots) {
      if (slot === null) continue;
      if (!slot || typeof slot !== "object" || Array.isArray(slot) || typeof slot.nodeId !== "string") return false;
      if (slot.history !== undefined && !Array.isArray(slot.history)) return false;
      if (slot.visitedNodes !== undefined && (!slot.visitedNodes || typeof slot.visitedNodes !== "object" || Array.isArray(slot.visitedNodes))) return false;
    }
  }
  if (AUTOSAVE_KEY in records) {
    const v = records[AUTOSAVE_KEY];
    if (!v || typeof v !== "object" || Array.isArray(v) || !v.snapshot || typeof v.snapshot !== "object" || typeof v.snapshot.nodeId !== "string") return false;
  }
  if (INBOX_KEY in records) {
    const v = records[INBOX_KEY];
    if (!Array.isArray(v)) return false;
    for (const m of v) {
      if (!m || typeof m !== "object" || Array.isArray(m) || typeof m.id !== "string") return false;
      if (m.body !== undefined && typeof m.body !== "string") return false;
    }
  }
  if (COMPOSED_KEY in records) {
    const v = records[COMPOSED_KEY];
    if (!Array.isArray(v) || v.some((x) => typeof x !== "string")) return false;
  }
  return true;
}

const Saves = {
  data: createDefaultSaveData(),
  endings: createDefaultEndings(),
  settings: createDefaultSettings(),
  lastStorageError: null,
  cache: new Map(),
  _importing: false,

  _write(key, value) {
    try {
      localStorage.setItem(key, value);
      try { this.cache.set(key, cloneValue(JSON.parse(value))); }
      catch (parseError) { this.cache.delete(key); }
      this.lastStorageError = null;
      // 存档写入后广播，账号模块据此做防抖云同步；导入回滚期间不广播。
      if (!this._importing && SAVE_EVENT_KEYS.has(key) && typeof window !== "undefined"
        && typeof window.dispatchEvent === "function") {
        try { window.dispatchEvent(new CustomEvent("sakura:saved", { detail: { key } })); } catch (_) {}
      }
      return true;
    } catch (e) {
      this.lastStorageError = e;
      console.error(`写入本地存储失败 (${key}):`, e);
      return false;
    }
  },

  _remove(key) {
    try {
      localStorage.removeItem(key);
      this.cache.delete(key);
      this.lastStorageError = null;
      return true;
    } catch (e) {
      this.lastStorageError = e;
      console.error(`清理本地存储失败 (${key}):`, e);
      return false;
    }
  },

  _read(key, fallback, isValid) {
    try {
      if (this.cache.has(key)) return cloneValue(this.cache.get(key));
      const raw = localStorage.getItem(key);
      if (!raw) return cloneValue(fallback);
      const value = JSON.parse(raw);
      if (isValid && !isValid(value)) return cloneValue(fallback);
      this.cache.set(key, cloneValue(value));
      return cloneValue(value);
    } catch (e) {
      return cloneValue(fallback);
    }
  },

  /* ============ 存档槽位 ============ */
  init() {
    this._migrate();
    this._loadSaves();
    this._loadEndings();
    this._loadSettings();
  },

  _migrate() {
    const meta = this._read(META_KEY, {}, value => value && typeof value === "object" && !Array.isArray(value));
    const previousVersion = Number.isInteger(meta.schemaVersion) ? meta.schemaVersion : 0;
    if (previousVersion >= STORAGE_SCHEMA_VERSION) return;
    this._write(META_KEY, JSON.stringify({
      schemaVersion: STORAGE_SCHEMA_VERSION,
      migratedAt: Date.now(),
      previousVersion,
    }));
  },

  exportData() {
    const records = {};
    const failed = [];
    for (const key of GAME_STORAGE_KEYS) {
      try {
        const raw = localStorage.getItem(key);
        if (raw !== null) records[key] = JSON.parse(raw);
      } catch (e) {
        failed.push(key);
        console.warn(`导出本地存储失败 (${key}):`, e);
      }
    }
    const out = { schemaVersion: STORAGE_SCHEMA_VERSION, exportedAt: Date.now(), records };
    if (failed.length) out.incompleteKeys = failed.slice();
    if (typeof sessionSnapshotProvider === "function") {
      try { out.currentSession = sessionSnapshotProvider(); } catch (e) { /* 快照不可用则省略 */ }
    }
    return out;
  },
  setSessionSnapshotProvider(fn) {
    sessionSnapshotProvider = typeof fn === "function" ? fn : null;
  },
  setImportHandler(fn) {
    importHandler = typeof fn === "function" ? fn : null;
  },

  importData(payload) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)
      || !payload.records || typeof payload.records !== "object" || Array.isArray(payload.records)) return false;
    if (!Number.isInteger(payload.schemaVersion) || payload.schemaVersion < 0 || payload.schemaVersion > STORAGE_SCHEMA_VERSION) return false;
    if (!validateImportedRecords(payload.records)) return false;
    const before = new Map();
    for (const key of GAME_STORAGE_KEYS) {
      try { before.set(key, localStorage.getItem(key)); }
      catch (e) { return false; }
    }
    // 导入期间禁止触发云同步广播：否则可能把半成品状态上传到云端。
    this._importing = true;
    const rollback = () => {
      for (const [rollbackKey, raw] of before) {
        if (raw === null) this._remove(rollbackKey); else this._write(rollbackKey, raw);
      }
      this._importing = false;
      return false;
    };
    for (const [key, value] of Object.entries(payload.records)) {
      let serialized;
      try {
        const normalizedValue = key === SETTINGS_KEY ? normalizeSettings(value) : value;
        serialized = JSON.stringify(normalizedValue);
        if (serialized === undefined) throw new Error("记录值不可序列化");
      } catch (e) {
        serialized = null;
      }
      if (!GAME_STORAGE_KEYS.includes(key) || serialized === null || !this._write(key, serialized)) {
        return rollback();
      }
    }
    for (const key of GAME_STORAGE_KEYS) {
      if (!(key in payload.records) && !this._remove(key)) {
        return rollback();
      }
    }
    this._importing = false;
    this.cache.clear();
    this._migrate();
    this._loadSaves();
    this._loadEndings();
    this._loadSettings();
    // 导入成功后通知引擎切换会话；回调失败不影响导入结果
    if (typeof importHandler === "function") {
      try { importHandler(payload); } catch (e) { console.warn("导入会话切换失败:", e); }
    }
    return true;
  },

  _loadSaves() {
    this.data = createDefaultSaveData();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.slots)) throw new Error("存档结构无效");
        this.data.slots = parsed.slots.slice(0, SAVE_SLOTS);
        this.data.lastSlot = Number.isInteger(parsed.lastSlot) && parsed.lastSlot >= 0 && parsed.lastSlot < SAVE_SLOTS
          ? parsed.lastSlot : null;
      }
      while (this.data.slots.length < SAVE_SLOTS) this.data.slots.push(null);
    } catch (e) {
      console.warn("读取存档失败:", e);
      this.data = createDefaultSaveData();
    }
  },

  _saveSaves() {
    return this._write(STORAGE_KEY, JSON.stringify(this.data));
  },

  save(slot, snapshot) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= SAVE_SLOTS || !snapshot || typeof snapshot !== "object") return false;
    this._loadSaves();   // 跨标签写前重读，避免旧内存快照覆盖其他标签刚写入的槽位
    const data = {
      slot,
      timestamp: Date.now(),
      name: "",
      nodeId: snapshot.nodeId,
      variables: snapshot.variables,
      sceneLabel: snapshot.sceneLabel || "",
      dialogPreview: snapshot.dialogPreview || "",
      day: snapshot.day,
      time: snapshot.time,
      currentBg: snapshot.currentBg || "",
      history: Array.isArray(snapshot.history) ? snapshot.history : [],
      visitedNodes: snapshot.visitedNodes && typeof snapshot.visitedNodes === "object" ? snapshot.visitedNodes : {},
      loopCount: Number.isFinite(snapshot.loopCount) ? snapshot.loopCount : 0,
      playCount: Number.isFinite(snapshot.playCount) ? snapshot.playCount : 0,
    };
    const previousSlot = this.data.slots[slot];
    const previousLastSlot = this.data.lastSlot;
    this.data.slots[slot] = data;
    this.data.lastSlot = slot;
    if (this._saveSaves()) return true;
    this.data.slots[slot] = previousSlot;
    this.data.lastSlot = previousLastSlot;
    return false;
  },

  load(slot) {
    return Number.isInteger(slot) && slot >= 0 && slot < SAVE_SLOTS ? this.data.slots[slot] : null;
  },

  deleteSave(slot) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= SAVE_SLOTS) return false;
    this._loadSaves();
    const previousSlot = this.data.slots[slot];
    const previousLastSlot = this.data.lastSlot;
    this.data.slots[slot] = null;
    if (this.data.lastSlot === slot) this.data.lastSlot = null;
    if (this._saveSaves()) return true;
    this.data.slots[slot] = previousSlot;
    this.data.lastSlot = previousLastSlot;
    return false;
  },

  getQuickSave() { return this.data.slots[0]; },
  quickSave(snapshot) { return this.save(0, snapshot); },

  /* v3.3.13：单槽增强——重命名 / 导出 / 导入（备份与跨设备迁移） */
  renameSave(slot, name) {
    this._loadSaves();
    const data = this.load(slot);
    if (!data) return false;
    const previous = data.name;
    data.name = typeof name === "string" ? name.slice(0, 20) : "";
    if (this._saveSaves()) return true;
    data.name = previous;
    return false;
  },
  exportSlot(slot) {
    const data = this.load(slot);
    return data ? JSON.parse(JSON.stringify(data)) : null;
  },
  importSlot(slot, data) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= SAVE_SLOTS) return false;
    if (!data || typeof data !== "object" || Array.isArray(data) || typeof data.nodeId !== "string" || !data.nodeId) return false;
    const previousSlot = this.data.slots[slot];
    const previousLastSlot = this.data.lastSlot;
    this.data.slots[slot] = Object.assign({}, data, { slot, timestamp: data.timestamp || Date.now() });
    this.data.lastSlot = slot;
    if (this._saveSaves()) return true;
    this.data.slots[slot] = previousSlot;
    this.data.lastSlot = previousLastSlot;
    return false;
  },

  /* v2.9.8 自动存档：推进节点时静默写入最后位置，刷新 / 关页后可从「继续游戏」恢复。
     payload = { savedAt, snapshot }；写入失败静默返回 false（引擎节流重试）。 */
  autoSave(snapshot) {
    if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot) || !snapshot.nodeId) return false;
    return this._write(AUTOSAVE_KEY, JSON.stringify({ savedAt: Date.now(), snapshot }));
  },
  getAutoSnapshot() {
    const data = this._read(AUTOSAVE_KEY, null,
      (v) => v && typeof v === "object" && !Array.isArray(v) && v.snapshot && v.snapshot.nodeId);
    return data && data.snapshot ? data : null;
  },
  clearAutoSave() { return this._remove(AUTOSAVE_KEY); },

  /* ============ 结局图鉴 ============ */
  _loadEndings() {
    this.endings = createDefaultEndings();
    try {
      const raw = localStorage.getItem(ENDINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.unlocked)) throw new Error("结局结构无效");
        this.endings.unlocked = parsed.unlocked.filter(id => typeof id === "string");
        this.endings.count = this.endings.unlocked.length;
      }
    } catch (e) { this.endings = createDefaultEndings(); }
  },

  unlockEnding(endingId) {
    if (typeof endingId !== "string") return false;
    if (!Array.isArray(this.endings.unlocked)) this.endings = createDefaultEndings();
    if (!this.endings.unlocked.includes(endingId)) {
      this.endings.unlocked.push(endingId);
      this.endings.count = this.endings.unlocked.length;
      if (this._write(ENDINGS_KEY, JSON.stringify(this.endings))) return true;
      this.endings.unlocked.pop();
      this.endings.count = this.endings.unlocked.length;
    }
    return false;
  },

  isEndingUnlocked(endingId) { return this.endings.unlocked.includes(endingId); },

  /* ============ 关键词收集 ============ */
  ...unlockListStore(KEYWORDS_KEY, "getKeywords", "unlockKeyword", "isKeywordUnlocked"),

  /* ============ CG 图鉴 ============ */
  ...unlockListStore(CG_KEY, "getCGs", "unlockCG", "isCGUnlocked"),

  /* ============ 信件回执 ============ */
  ...recordStore(LETTERS_KEY, "Letter", ["answers"],
    { list: "getLetters", save: "saveLetter", one: "getLetter" }),

  /* ============ 全局标记（多周目） ============ */
  getFlags() {
    return this._read(FLAGS_KEY, {}, v => v && typeof v === "object" && !Array.isArray(v));
  },

  setFlag(key, value) {
    const flags = this.getFlags();
    const previous = flags[key];
    flags[key] = value;
    if (this._write(FLAGS_KEY, JSON.stringify(flags))) return true;
    if (previous === undefined) delete flags[key]; else flags[key] = previous;
    return false;
  },

  getFlag(key, def) {
    const v = this.getFlags()[key];
    return v === undefined ? def : v;
  },

  /* ============ 统计元数据（v3.3.10） ============ */
  getStats() {
    return this._read(STATS_KEY, { playMs: 0 }, v => v && typeof v === "object" && !Array.isArray(v));
  },
  addPlayMs(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return;
    const stats = this.getStats();
    const previous = stats.playMs;
    stats.playMs = (Number.isFinite(previous) ? previous : 0) + ms;
    if (!this._write(STATS_KEY, JSON.stringify(stats))) stats.playMs = previous;
  },

  /* ============ 设置 ============ */
  _loadSettings() {
    this.settings = createDefaultSettings();
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.settings = normalizeSettings(parsed);
      }
    } catch (e) { /* 用默认 */ }
  },

  saveSettings() {
    const previous = this.settings;
    this.settings = normalizeSettings(this.settings);
    if (this._write(SETTINGS_KEY, JSON.stringify(this.settings))) return true;
    this.settings = previous;
    return false;
  },

  updateSetting(key, value) {
    if (!isKnownSetting(key)) return false;
    const candidate = Object.assign({}, this.settings, { [key]: value });
    if (key in NUMERIC_SETTING_RANGES && (typeof value !== "number" || !Number.isFinite(value))) return false;
    if ((key === "particles" || key === "bgm") && typeof value !== "boolean") return false;
    const previous = this.settings;
    this.settings = normalizeSettings(candidate);
    if (this._write(SETTINGS_KEY, JSON.stringify(this.settings))) return true;
    this.settings = previous;
    return false;
  },

  /* ============ 合成关键词 ============ */
  getComposed() {
    return this._read(COMPOSED_KEY, [], Array.isArray);
  },
  composeKeyword(a, b, recipe) {
    const list = this.getComposed();
    if (!list.includes(recipe)) {
      list.push(recipe);
      return this._write(COMPOSED_KEY, JSON.stringify(list));
    }
    return false;
  },
  isComposed(recipe) { return this.getComposed().includes(recipe); },

  /* ============ 记忆片段（循环） ============ */
  getMemories() {
    return this._read(MEMORIES_KEY, [], Array.isArray);
  },
  saveMemory(memoryId, text, title) {
    const list = this.getMemories();
    if (!list.find(m => m.id === memoryId)) {
      list.push({ id: memoryId, text, title: title || "", ts: Date.now() });
      return this._write(MEMORIES_KEY, JSON.stringify(list));
    }
    return false;
  },
  isMemoryUnlocked(memoryId) {
    return !!this.getMemories().find(m => m.id === memoryId);
  },

  /* ============ 环境线索（背景可点击） ============ */
  ...unlockListStore(CLUES_KEY, "getClues", "markClueFound", "isClueFound"),

  /* ============ 收件箱（角色主动来信） ============ */
  getInbox() {
    return this._read(INBOX_KEY, [], Array.isArray);
  },
  saveInbox(msg) {
    const list = this.getInbox();
    if (!list.find(m => m.id === msg.id)) {
      // v3.3.6：新增 openedAt（限时消息首次打开时间戳，用于倒计时持久化防重置）
      list.push(Object.assign({ ts: Date.now(), read: false, replied: null, expired: false, openedAt: null }, msg));
      return this._write(INBOX_KEY, JSON.stringify(list));
    }
    return false;
  },
  // v3.3.6：记录限时消息首次打开时间（只记一次），返回该时间戳；消息不存在返回 null
  markInboxOpened(id) {
    const list = this.getInbox();
    const m = list.find(x => x.id === id);
    if (!m) return null;
    if (!m.openedAt) {
      m.openedAt = Date.now();
      if (!this._write(INBOX_KEY, JSON.stringify(list))) m.openedAt = Date.now(); // 写失败也返回本次时间，退回旧行为
    }
    return m.openedAt;
  },
  markInboxRead(id) {
    const list = this.getInbox();
    const m = list.find(x => x.id === id);
    if (!m || m.read) return false;
    m.read = true;
    if (this._write(INBOX_KEY, JSON.stringify(list))) return true;
    m.read = false;
    return false;
  },
  markInboxReplied(id, value) {
    const list = this.getInbox();
    const m = list.find(x => x.id === id);
    if (!m) return false;
    const previous = { replied: m.replied, read: m.read };
    m.replied = value; m.read = true;
    if (this._write(INBOX_KEY, JSON.stringify(list))) return true;
    Object.assign(m, previous);
    return false;
  },
  markInboxExpired(id) {
    const list = this.getInbox();
    const m = list.find(x => x.id === id);
    if (!m || m.replied !== null || m.expired) return false;
    m.expired = true;
    if (this._write(INBOX_KEY, JSON.stringify(list))) return true;
    m.expired = false;
    return false;
  },
  inboxUnreadCount() {
    return this.getInbox().filter(m => !m.read).length;
  },

  /* ============ 朋友圈动态 ============ */
  getMoments() {
    return this._read(MOMENTS_KEY, [], Array.isArray);
  },
  addMoment(id) {
    const list = this.getMoments();
    if (!list.includes(id)) {
      list.push({ id, ts: Date.now() });
      return this._write(MOMENTS_KEY, JSON.stringify(list));
    }
    return false;
  },
  isMomentPublished(id) { return this.getMoments().some(m => m.id === id); },
  getLikedMoments() {
    return this._read(MOMENT_LIKES_KEY, [], Array.isArray);
  },
  toggleLikeMoment(id) {
    const list = this.getLikedMoments();
    const i = list.indexOf(id);
    if (i >= 0) {
      list.splice(i, 1);
      return this._write(MOMENT_LIKES_KEY, JSON.stringify(list)) ? false : null;
    }
    list.push(id);
    return this._write(MOMENT_LIKES_KEY, JSON.stringify(list)) ? true : null;
  },
  getMomentComments() {
    return this._read(MOMENT_COMMENTS_KEY, {}, v => v && typeof v === "object" && !Array.isArray(v));
  },
  addMomentComment(id, value) {
    const all = this.getMomentComments();
    if (!all[id]) all[id] = [];
    if (!all[id].includes(value)) {
      all[id].push(value);
      if (this._write(MOMENT_COMMENTS_KEY, JSON.stringify(all))) return true;
      all[id].pop();
      return false;
    }
    return false;
  },

  /* ============ 梦境碎片 ============ */
  getDreamShards() {
    return this._read(DREAM_KEY, [], Array.isArray);
  },
  addDreamShard(id, text) {
    const list = this.getDreamShards();
    if (!list.find(s => s.id === id)) {
      list.push({ id, text, ts: Date.now() });
      return this._write(DREAM_KEY, JSON.stringify(list));
    }
    return false;
  },
  isDreamShardFound(id) { return this.getDreamShards().some(s => s.id === id); },

  /* ============ 性格画像 ============ */
  getPersonality() {
    // v3.3.3：统一补全 8 维度（旧存档可能缺键、玩法只写入部分维度）
    const p = this._read(PERSONALITY_KEY, {},
      v => v && typeof v === "object" && !Array.isArray(v));
    for (const dim of PERSONALITY_DIMS) if (typeof p[dim] !== "number") p[dim] = 0;
    return p;
  },
  addPersonality(dim, delta) {
    const p = this.getPersonality();
    const previous = p[dim] || 0;
    p[dim] = (p[dim] || 0) + delta;
    if (this._write(PERSONALITY_KEY, JSON.stringify(p))) return true;
    p[dim] = previous;
    return false;
  },
  getPersonalityProfile() {
    const p = this.getPersonality();
    // v3.3.3：性格标签覆盖全部 8 维度（与画像条形一致）；此前仅 4 维，
    // careful/patient/calm/creative 在图鉴以英文键名显示且不进标签
    const tags = PERSONALITY_DIMS.map((dim) => {
      const [hi, lo] = PERSONALITY_LABELS[dim];
      return (p[dim] || 0) >= 0 ? hi : lo;
    });
    return { tags, dims: p };
  },
  personalityLabels() { return PERSONALITY_LABELS; },

  /* ============ 涂鸦记录 ============ */
  ...recordStore(DOODLE_KEY, "Doodle", ["mood", "stats"],
    { list: "getDoodles", save: "saveDoodle", one: "getDoodle" }),

  /* ============ 拼贴诗 ============ */
  ...recordStore(COLLAGE_KEY, "Collage", ["words", "poem", "score", "tag"],
    { list: "getCollages", save: "saveCollage", one: "getCollage" }),

  /* ============ 回声台词（玩家说过的重要台词） ============ */
  getEchoes() {
    return this._read(ECHO_KEY, [], Array.isArray);
  },
  saveEcho(echoId, text, ctx) {
    const list = this.getEchoes();
    if (!list.find(e => e.id === echoId)) {
      list.push({ id: echoId, text, ctx: ctx || "", ts: Date.now() });
      return this._write(ECHO_KEY, JSON.stringify(list));
    }
    return false;
  },
  isEchoSaved(echoId) { return this.getEchoes().some(e => e.id === echoId); },
  getEcho(echoId) { return this.getEchoes().find(e => e.id === echoId); },
  acknowledgeEcho(echoId, choice) {
    const list = this.getEchoes();
    const e = list.find(x => x.id === echoId);
    if (!e) return false;
    const previous = e.acknowledged;
    e.acknowledged = choice;
    if (this._write(ECHO_KEY, JSON.stringify(list))) return true;
    if (previous === undefined) delete e.acknowledged; else e.acknowledged = previous;
    return false;
  },

  /* ============ 摄影构图 ============ */
  ...recordStore(PHOTO_KEY, "Photo", ["composition", "score", "tag"],
    { list: "getPhotos", save: "savePhoto", one: "getPhoto" }),

  /* ============ 节奏敲击 ============ */
  ...recordStore(RHYTHM_KEY, "Rhythm", ["hits", "accuracy", "tag"],
    { list: "getRhythms", save: "saveRhythm", one: "getRhythm" }),

  /* ============ v0.7.0 气味收集 ============ */
  // 气味卡结构：{ id, name, desc, scene, ts }
  getScents() {
    return this._read(SCENT_KEY, { collected: {}, recalled: {} },
      v => v && typeof v === "object" && !Array.isArray(v)
        && v.collected && typeof v.collected === "object" && !Array.isArray(v.collected)
        && v.recalled && typeof v.recalled === "object" && !Array.isArray(v.recalled));
  },
  collectScent(scent) {
    const all = this.getScents();
    if (all.collected[scent.id]) return false; // 已收集过
    all.collected[scent.id] = { ...scent, ts: Date.now() };
    return this._write(SCENT_KEY, JSON.stringify(all)); // true 表示新收集
  },
  isScentCollected(id) { return !!this.getScents().collected[id]; },
  // 闪回触发：用 scentId 关联已收集的气味
  markScentRecalled(scentId, recallId) {
    const all = this.getScents();
    if (!all.recalled[scentId]) all.recalled[scentId] = [];
    if (!all.recalled[scentId].includes(recallId)) {
      all.recalled[scentId].push(recallId);
      return this._write(SCENT_KEY, JSON.stringify(all));
    }
    return false;
  },
  isScentRecalled(scentId, recallId) {
    const r = this.getScents().recalled[scentId] || [];
    return r.includes(recallId);
  },

  /* ============ v0.7.0 沉默选择 ============ */
  // 记录每个沉默节点的最终选择：{ nodeId: { choice, silent, ts } }
  ...recordStore(SILENCE_KEY, "Silence", ["choice", "silent"]),
  getSilentCount() {
    const all = this.getSilenceRecords();
    return Object.values(all).filter(r => r.silent).length;
  },

  /* ============ v0.7.0 触觉关怀 ============ */
  // 记录每次触觉关怀的部位：{ nodeId: { parts: [], ts } }
  getTouchRecords() {
    return this._read(TOUCH_KEY, {}, v => v && typeof v === "object" && !Array.isArray(v));
  },
  saveTouchRecord(nodeId, partId, partLabel) {
    const all = this.getTouchRecords();
    if (!all[nodeId]) all[nodeId] = { parts: [], ts: Date.now() };
    if (!all[nodeId].parts.some(p => p.id === partId)) {
      all[nodeId].parts.push({ id: partId, label: partLabel });
      all[nodeId].ts = Date.now();
      return this._write(TOUCH_KEY, JSON.stringify(all));
    }
    return false;
  },
  getTouchRecord(nodeId) { return this.getTouchRecords()[nodeId]; },

  /* ============ v0.7.0 温度感知 ============ */
  // 记录每个温度节点的最终温度：{ nodeId: { temp, tag, ts } }
  ...recordStore(TEMPERATURE_KEY, "Temperature", ["temp", "tag"]),
  getCurrentTemperature() {
    const all = this.getTemperatureRecords();
    const vals = Object.values(all);
    if (!vals.length) return 0; // 默认常温
    return vals[vals.length - 1].temp;
  },

  /* ============ v0.8.0 占卜抽牌 ============ */
  // 记录每次占卜的三张牌：{ nodeId: { past, present, future, combo, ts } }
  ...recordStore(TAROT_KEY, "Tarot", ["past", "present", "future", "combo"]),
  getLastTarotCombo() {
    const all = this.getTarotRecords();
    const vals = Object.values(all);
    if (!vals.length) return null;
    return vals[vals.length - 1].combo;
  },

  /* ============ v0.8.0 梦境编织 ============ */
  // 记录每次拼接的顺序：{ nodeId: { sequence: [], meaning, tag, ts } }
  ...recordStore(DREAMWEAVE_KEY, "Dreamweave", ["sequence", "meaning", "tag"]),

  /* ============ v0.8.0 笔迹选择 ============ */
  // 记录每次写信的笔迹：{ nodeId: { style, label, ts } }
  ...recordStore(HANDWRITING_KEY, "Handwriting", ["style", "label"]),
  getLastHandwriting() {
    const all = this.getHandwritingRecords();
    const vals = Object.values(all);
    if (!vals.length) return null;
    return vals[vals.length - 1].style;
  },

  /* ============ v0.8.0 情绪光谱 ============ */
  // 记录每次选择的情绪点：{ nodeId: { x, y, tag, ts } }
  // x: -100(不悦)~+100(愉悦)，y: -100(平静)~+100(激活)
  ...recordStore(SPECTRUM_KEY, "Spectrum", ["x", "y", "tag"]),
  getLastSpectrum() {
    const all = this.getSpectrumRecords();
    const vals = Object.values(all);
    if (!vals.length) return null;
    return vals[vals.length - 1];
  },

  /* ============ v0.9.0 星座连线 ============ */
  // 记录每次连星的顺序：{ nodeId: { sequence: [], tag, ts } }
  ...recordStore(CONSTELLATION_KEY, "Constellation", ["sequence", "tag"]),

  /* ============ v0.9.0 心声听诊 ============ */
  // 记录每次心跳同步：{ nodeId: { hits, total, accuracy, tag, ts } }
  ...recordStore(STETHOSCOPE_KEY, "Stethoscope", ["hits", "total", "accuracy", "tag"]),

  /* ============ v0.9.0 信物拼图 ============ */
  // 记录每次拼图顺序：{ nodeId: { sequence: [], tag, ts } }
  ...recordStore(PUZZLE_KEY, "Puzzle", ["sequence", "tag"]),

  /* ============ v0.9.0 气味调香 ============ */
  // 记录每次调香配方：{ nodeId: { notes: { 前, 中, 后 }, tag, ts } }
  ...recordStore(PERFUME_KEY, "Perfume", ["notes", "tag"]),
  getLastPerfume() {
    const all = this.getPerfumeRecords();
    const vals = Object.values(all);
    if (!vals.length) return null;
    return vals[vals.length - 1];
  },

  /* ============ v1.0.0 呼吸引导 ============ */
  // 记录每次呼吸：{ nodeId: { cycles, avgSync, tag, ts } }
  ...recordStore(BREATH_KEY, "Breath", ["cycles", "avgSync", "tag"]),

  /* ============ v1.0.0 时光胶囊 ============ */
  // 记录每次写的胶囊：{ nodeId: { message, deliverAt, delivered, tag, ts } }
  // deliverAt 是未来某节点 id；delivered 标记是否已投递
  ...recordStore(TIMECAPSULE_KEY, "Timecapsule", ["message", "deliverAt", ["delivered", false], "tag"]),
  // 查找所有投递到 targetNodeId 的胶囊
  getTimecapsulesForNode(targetNodeId) {
    const all = this.getTimecapsuleRecords();
    return Object.entries(all)
      .filter(([k, v]) => v.deliverAt === targetNodeId && !v.delivered)
      .map(([k, v]) => ({ sourceNodeId: k, ...v }));
  },
  markTimecapsuleDelivered(nodeId) {
    const all = this.getTimecapsuleRecords();
    if (all[nodeId]) {
      all[nodeId].delivered = true;
      this._write(TIMECAPSULE_KEY, JSON.stringify(all));
    }
  },

  /* ============ v1.0.0 信纸折痕 ============ */
  // 记录每次折纸顺序：{ nodeId: { sequence: [], tag, ts } }
  ...recordStore(FOLD_KEY, "Fold", ["sequence", "tag"]),

  /* ============ v1.0.0 倒影对齐 ============ */
  // 记录每次对齐结果：{ nodeId: { offsetX, accuracy, tag, ts } }
  ...recordStore(REFLECTION_KEY, "Reflection", ["offsetX", "accuracy", "tag"]),

  /* ============ v1.1.0 光影描绘 ============ */
  // 记录每次描绘：{ nodeId: { litTargets: [...], coverage, tag, ts } }
  ...recordStore(LIGHTDRAW_KEY, "Lightdraw", ["litTargets", "coverage", "tag"]),

  /* ============ v1.1.0 声音模仿 ============ */
  // 记录每次模仿：{ nodeId: { pitch, tempo, diff, tag, ts } }
  ...recordStore(MIMIC_KEY, "Mimic", ["pitch", "tempo", "diff", "tag"]),

  /* ============ v1.1.0 季节切换 ============ */
  // 记录每次季节选择：{ nodeId: { chosenSeason, isTarget, tag, ts } }
  ...recordStore(SEASON_KEY, "Season", ["chosenSeason", "isTarget", "tag"]),

  /* ============ v1.1.0 脉搏同步 ============ */
  // 记录每次脉搏同步：{ nodeId: { hits, total, accuracy, tag, ts } }
  ...recordStore(PULSE_KEY, "Pulse", ["hits", "total", "accuracy", "tag"]),

  /* ============ v1.2.0 茶席品茗 ============ */
  // 记录每次泡茶：{ nodeId: { temp, amount, time, diff, tag, ts } }
  ...recordStore(TEA_KEY, "Tea", ["temp", "amount", "time", "diff", "tag"]),

  /* ============ v1.2.0 星象观测 ============ */
  // 记录每次星象对齐：{ nodeId: { angle, diff, tag, ts } }
  ...recordStore(ASTRONOMY_KEY, "Astronomy", ["angle", "diff", "tag"]),

  /* ============ v1.2.0 颜料调配 ============ */
  // 记录每次调色：{ nodeId: { r, g, b, diff, tag, ts } }
  ...recordStore(PALETTE_KEY, "Palette", ["r", "g", "b", "diff", "tag"]),

  /* ============ v1.2.0 琴键演奏 ============ */
  // 记录每次演奏：{ nodeId: { sequence, correct, total, accuracy, tag, ts } }
  ...recordStore(PIANO_KEY, "Piano", ["sequence", "correct", "total", "accuracy", "tag"]),

  /* ============ v1.3.0 占星骰子 ============ */
  // 记录每次掷骰：{ nodeId: { dice:[a,b,c], sum, tag, ts } }
  ...recordStore(DICE_KEY, "Dice", ["dice", "sum", "tag"]),

  /* ============ v1.3.0 风向感知 ============ */
  // 记录每次航行：{ nodeId: { progress, attempts, tag, ts } }
  ...recordStore(WIND_KEY, "Wind", ["progress", "attempts", "tag"]),

  /* ============ v1.3.0 梦境解码 ============ */
  // 记录每次解码：{ nodeId: { answer, correct, tag, ts } }
  ...recordStore(DECODE_KEY, "Decode", ["answer", "correct", "tag"]),

  /* ============ v1.3.0 雨滴节奏 ============ */
  // 记录每次雨滴：{ nodeId: { hits, total, accuracy, tag, ts } }
  ...recordStore(RAIN_KEY, "Rain", ["hits", "total", "accuracy", "tag"]),

  /* ============ v1.4.0 拓印 ============ */
  // 记录每次拓印：{ nodeId: { coverage, tag, ts } }
  ...recordStore(RUBBING_KEY, "Rubbing", ["coverage", "tag"]),

  /* ============ v1.4.0 集字 ============ */
  // 记录每次集字：{ nodeId: { collected, total, accuracy, tag, ts } }
  ...recordStore(COLLECT_KEY, "Collect", ["collected", "total", "accuracy", "tag"]),

  /* ============ v1.4.0 光影对焦 ============ */
  // 记录每次对焦：{ nodeId: { focus, diff, tag, ts } }
  ...recordStore(FOCUS_KEY, "Focus", ["focus", "diff", "tag"]),

  /* ============ v1.4.0 气味记忆 ============ */
  // 记录每次气味记忆：{ nodeId: { correct, total, tag, ts } }
  ...recordStore(SCENTMEM_KEY, "Scentmem", ["correct", "total", "tag"]),

  /* ============ v1.5.0 茶渍占卜 ============ */
  // { nodeId: { shape, score, tag, ts } }
  ...recordStore(TEALEAF_KEY, "Tealeaf", ["shape", "score", "tag"]),

  /* ============ v1.5.0 影子对齐 ============ */
  // { nodeId: { overlap, tag, ts } }
  ...recordStore(SHADOW_KEY, "Shadow", ["overlap", "tag"]),

  /* ============ v1.5.0 烛火守护 ============ */
  // { nodeId: { survived, total, ratio, tag, ts } }
  ...recordStore(CANDLE_KEY, "Candle", ["survived", "total", "ratio", "tag"]),

  /* ============ v1.5.0 电话拨号 ============ */
  // { nodeId: { dialed, target, correct, tag, ts } }
  ...recordStore(DIAL_KEY, "Dial", ["dialed", "target", "correct", "tag"]),

  /* ============ v1.6.0 雾窗描绘 ============ */
  // { nodeId: { coverage, shape, tag, ts } }
  ...recordStore(FOGGY_KEY, "Foggy", ["coverage", "shape", "tag"]),

  /* ============ v1.6.0 糖块拼图 ============ */
  // { nodeId: { placed, total, tag, ts } }
  ...recordStore(SUGAR_KEY, "Sugar", ["placed", "total", "tag"]),

  /* ============ v1.6.0 钟调共振 ============ */
  // { nodeId: { diff, tag, ts } }
  ...recordStore(CHIME_KEY, "Chime", ["diff", "tag"]),

  /* ============ v1.6.0 沙漏计时 ============ */
  // { nodeId: { error, tag, ts } }
  ...recordStore(HOURGLASS_KEY, "Hourglass", ["error", "tag"]),

  /* ============ v1.7.0 风筝引线 ============ */
  // { nodeId: { match, tag, ts } }
  ...recordStore(KITE_KEY, "Kite", ["match", "tag"]),

  /* ============ v1.7.0 密码锁 ============ */
  // { nodeId: { code, target, correct, tag, ts } }
  ...recordStore(LOCK_KEY, "Lock", ["code", "target", "correct", "tag"]),

  /* ============ v1.7.0 折纸造型 ============ */
  // { nodeId: { steps, tag, ts } }
  ...recordStore(ORIGAMI_KEY, "Origami", ["steps", "tag"]),

  /* ============ v1.7.0 星轨追踪 ============ */
  // { nodeId: { error, tag, ts } }
  ...recordStore(ORBIT_KEY, "Orbit", ["error", "tag"]),

  /* ============ v1.8.0 萤火引路 ============ */
  // { nodeId: { gathered, total, deviation, tag, ts } }
  ...recordStore(FIREFLY_KEY, "Firefly", ["gathered", "total", "deviation", "tag"]),

  /* ============ v1.8.0 风铃调音 ============ */
  // { nodeId: { matched, total, deviation, tag, ts } }
  ...recordStore(WINDCHIME_KEY, "Windchime", ["matched", "total", "deviation", "tag"]),

  /* ============ v1.8.0 瓶中信 ============ */
  // { nodeId: { power, reached, tag, ts } }
  ...recordStore(BOTTLE_KEY, "Bottle", ["power", "reached", "tag"]),

  /* ============ v1.8.0 回声定位 ============ */
  // { nodeId: { estimate, actual, error, tag, ts } }
  ...recordStore(ECHOLOC_KEY, "Echoloc", ["estimate", "actual", "error", "tag"]),

  /* ============ v1.9.0 罗盘导航 ============ */
  // { nodeId: { angle, target, error, tag, ts } }
  ...recordStore(COMPASS_KEY, "Compass", ["angle", "target", "error", "tag"]),

  /* ============ v1.9.0 密码电报 ============ */
  // { nodeId: { code, choice, correct, tag, ts } }
  ...recordStore(TELEGRAPH_KEY, "Telegraph", ["code", "choice", "correct", "tag"]),

  /* ============ v1.9.0 天平称重 ============ */
  // { nodeId: { left, right, diff, tag, ts } }
  ...recordStore(BALANCE_KEY, "Balance", ["left", "right", "diff", "tag"]),

  /* ============ v1.9.0 钟摆节奏 ============ */
  // { nodeId: { clickAt, targetAt, error, tag, ts } }
  ...recordStore(PENDULUM_KEY, "Pendulum", ["clickAt", "targetAt", "error", "tag"]),

  /* ============ v2.0.0 节拍器同步 ============ */
  // { nodeId: { hits, total, accuracy, tag, ts } }
  ...recordStore(METRONOME_KEY, "Metronome", ["hits", "total", "accuracy", "tag"]),

  /* ============ v2.0.0 星图连线 ============ */
  // { nodeId: { sequence, matched, total, tag, ts } }
  ...recordStore(STARCHART_KEY, "Starchart", ["sequence", "matched", "total", "tag"]),

  /* ============ v2.0.0 透镜聚焦 ============ */
  // { nodeId: { focus, target, error, tag, ts } }
  ...recordStore(LENS_KEY, "Lens", ["focus", "target", "error", "tag"]),

  /* ============ v2.0.0 弦音调音 ============ */
  // { nodeId: { stringIdx, tension, diff, tag, ts } }
  ...recordStore(TUNING_KEY, "Tuning", ["stringIdx", "tension", "diff", "tag"]),

  /* ============ v2.1.0 日蚀对位 ============ */
  // { nodeId: { moon, target, error, tag, ts } }
  ...recordStore(ECLIPSE_KEY, "Eclipse", ["moon", "target", "error", "tag"]),

  /* ============ v2.1.0 印章对齐 ============ */
  // { nodeId: { angle, target, error, tag, ts } }
  ...recordStore(STAMP_KEY, "Stamp", ["angle", "target", "error", "tag"]),

  /* ============ v2.1.0 星盘仪 ============ */
  // { nodeId: { angles, targets, avgError, tag, ts } }
  ...recordStore(ASTROLABE_KEY, "Astrolabe", ["angles", "targets", "avgError", "tag"]),

  /* ============ v2.1.0 沙画凝形 ============ */
  // { nodeId: { grid, matched, total, tag, ts } }
  ...recordStore(SANDPAINT_KEY, "Sandpaint", ["grid", "matched", "total", "tag"]),

  /* ============ v2.2.0 万花筒 ============ */
  // { nodeId: { angle, target, error, tag, ts } }
  ...recordStore(KALEIDO_KEY, "Kaleido", ["angle", "target", "error", "tag"]),

  /* ============ v2.2.0 算盘珠 ============ */
  // { nodeId: { counts, targets, diff, tag, ts } }
  ...recordStore(ABACUS_KEY, "Abacus", ["counts", "targets", "diff", "tag"]),

  /* ============ v2.2.0 齿轮咬合 ============ */
  // { nodeId: { angles, targets, avgError, tag, ts } }
  ...recordStore(GEAR_KEY, "Gear", ["angles", "targets", "avgError", "tag"]),

  /* ============ v2.2.0 等高线 ============ */
  // { nodeId: { points, matched, total, tag, ts } }
  ...recordStore(TOPO_KEY, "Topo", ["points", "matched", "total", "tag"]),

  /* ============ v2.3.0 日晷对时 ============ */
  // { nodeId: { angle, target, error, tag, ts } }
  ...recordStore(SUNDIAL_KEY, "Sundial", ["angle", "target", "error", "tag"]),

  /* ============ v2.3.0 染缸调色 ============ */
  // { nodeId: { rgb, target, diff, tag, ts } }
  ...recordStore(DYE_KEY, "Dye", ["rgb", "target", "diff", "tag"]),

  /* ============ v2.3.0 风车叶片 ============ */
  // { nodeId: { angles, target, avgError, tag, ts } }
  ...recordStore(WINDMILL_KEY, "Windmill", ["angles", "target", "avgError", "tag"]),

  /* ============ v2.3.0 经纬编织 ============ */
  // { nodeId: { grid, matched, total, tag, ts } }
  ...recordStore(WEAVE_KEY, "Weave", ["grid", "matched", "total", "tag"]),

  /* ============ v2.4.0 镜面对称 ============ */
  // { nodeId: { grid, matched, total, tag, ts } }
  ...recordStore(MIRROR_KEY, "Mirror", ["grid", "matched", "total", "tag"]),

  /* ============ v2.4.0 灯笼排列 ============ */
  // { nodeId: { order, target, matched, tag, ts } }
  ...recordStore(LANTERN_KEY, "Lantern", ["order", "target", "matched", "tag"]),

  /* ============ v2.4.0 水波纹 ============ */
  // { nodeId: { clicks, target, error, tag, ts } }
  ...recordStore(RIPPLE_KEY, "Ripple", ["clicks", "target", "error", "tag"]),

  /* ============ v2.4.0 马赛克拼图 ============ */
  // { nodeId: { grid, matched, total, tag, ts } }
  ...recordStore(MOSAIC_KEY, "Mosaic", ["grid", "matched", "total", "tag"]),

  /* ============ v2.5.0 碑帖拼合 ============ */
  // { nodeId: { placed, target, matched, tag, ts } }
  ...recordStore(STELE_KEY, "Stele", ["placed", "target", "matched", "tag"]),

  /* ============ v2.5.0 星轨推演 ============ */
  // { nodeId: { positions, target, error, tag, ts } }
  ...recordStore(CELESTIAL_KEY, "Celestial", ["positions", "target", "error", "tag"]),

  /* ============ v2.5.0 节拍鼓点 ============ */
  // { nodeId: { hits, target, matched, tag, ts } }
  ...recordStore(DRUM_KEY, "Drum", ["hits", "target", "matched", "tag"]),

  /* ============ v2.5.0 风向标 ============ */
  // { nodeId: { angle, target, error, tag, ts } }
  ...recordStore(VANE_KEY, "Vane", ["angle", "target", "error", "tag"]),

  /* ============ v2.6.0 漏刻计时 ============ */
  // { nodeId: { stopTime, target, error, tag, ts } }
  ...recordStore(CLEPSYDRA_KEY, "Clepsydra", ["stopTime", "target", "error", "tag"]),

  /* ============ v2.6.0 拼图归位 ============ */
  // { nodeId: { placed, target, matched, tag, ts } }
  ...recordStore(JIGSAW_KEY, "Jigsaw", ["placed", "target", "matched", "tag"]),

  /* ============ v2.6.0 棋局推演 ============ */
  // { nodeId: { moves, target, matched, tag, ts } }
  ...recordStore(CHESS_KEY, "Chess", ["moves", "target", "matched", "tag"]),

  /* ============ v2.6.0 旗阵辨识 ============ */
  // { nodeId: { selected, target, matched, tag, ts } }
  ...recordStore(FLAG_KEY, "Flag", ["selected", "target", "matched", "tag"]),

  /* ============ v2.7.3 后日谈时间线 ============ */
  // { nodeId: { order: [], correct, tag, ts } }
  ...recordStore(TIMELINE_KEY, "Timeline", ["order", "correct", "tag"]),

  /* ============ v2.7.3 后日谈回信分拣 ============ */
  // { nodeId: { assignment: { noteId: replyId }, correct, tag, ts } }
  ...recordStore(TRIAGE_KEY, "Triage", ["assignment", "correct", "tag"]),

  /* ============ v2.7.4 后日谈留言墙 ============ */
  // { nodeId: { assignment: { noteId: binId }, correct, tag, ts } }
  ...recordStore(WALL_KEY, "Wall", ["assignment", "correct", "tag"]),

  /* ============ v2.7.6 后日谈校刊校对 ============ */
  // { nodeId: { assignment: { cardId: binId }, correct, tag, ts } }
  ...recordStore(PROOFREAD_KEY, "Proofread", ["assignment", "correct", "tag"]),

  /* ============ 工具 ============ */
  formatTime(ts) {
    const d = new Date(ts);
    const pad = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  },

  clearAll() {
    // 复用 GAME_STORAGE_KEYS，避免与上方清单重复维护（此前两处各列 100 多项，易漏键）
    const keys = [META_KEY, ...GAME_STORAGE_KEYS];
    let success = true;
    keys.forEach((key) => {
      if (!this._remove(key)) success = false;
    });
    this.cache.clear();
    this._loadSaves();
    this._loadEndings();
    this._loadSettings();
    this._migrate();
    return success;
  },
};

Saves.init();

if (typeof window !== "undefined" && window.addEventListener) {
  window.addEventListener("storage", (event) => {
    if (event.key) Saves.cache.delete(event.key);
    else Saves.cache.clear();
    // 跨标签同步：按 key 重载聚合对象，避免旧内存快照覆盖新写入
    if (!event.key || event.key === STORAGE_KEY) Saves._loadSaves();
    if (!event.key || event.key === ENDINGS_KEY) Saves._loadEndings();
    if (!event.key || event.key === SETTINGS_KEY) Saves._loadSettings();
  });
}

;

/* ===== js/lifecycle.js ===== */
/* 交互生命周期：集中取消异步浮层，防止读档或返回标题后继续运行。 */
(function () {
  "use strict";

  const active = new Map();
  let nextId = 1;

  function register(layer, cancel) {
    const id = nextId++;
    const controller = new AbortController();
    const entry = { layer, cancel, controller };
    active.set(id, entry);

    return {
      id,
      signal: controller.signal,
      finish() {
        active.delete(id);
        if (!controller.signal.aborted) controller.abort();
      },
    };
  }

  function cancelAll() {
    for (const [id, entry] of Array.from(active.entries())) {
      active.delete(id);
      if (!entry.controller.signal.aborted) entry.controller.abort();
      entry.cancel?.();
    }
  }

  window.GameLifecycle = { register, cancelAll, activeCount: () => active.size };
})();

;

/* ===== js/minigames.js ===== */
/* ========================================
   樱时信笺 · 迷你游戏模块 (minigames.js)
   - writing()  写作打字游戏 (15s)
   - running()  跑步节奏游戏 (10s)
   - painting() 画画涂色匹配 (5s)
   全部返回 Promise<number>，resolve 0-100 整数得分
   玻璃磨砂粉色系 · 不依赖外部库
   ======================================== */

(function () {
  "use strict";

  /* ---------- 主题常量 ---------- */
  const THEME = {
    bg:      "rgba(20,18,32,0.86)",
    primary: "#ffb8c8",
    accent:  "#ffd8e4",
    dim:     "rgba(255,216,228,0.55)",
  };

  let styleInjected = false;
  const activeCancels = new Set();

  /* ---------- 注入内联样式（仅一次） ---------- */
  function injectStyles() {
    if (styleInjected) return;
    const css = `
.mg-overlay {
  position: fixed; inset: 0; z-index: 100;
  background: ${THEME.bg};
  backdrop-filter: blur(14px) saturate(1.2);
  -webkit-backdrop-filter: blur(14px) saturate(1.2);
  display: flex; align-items: center; justify-content: center;
  font-family: "Noto Serif SC", "Songti SC", "STSong", serif;
  color: ${THEME.accent};
  animation: mg-fade 0.3s ease;
}
@keyframes mg-fade { from { opacity: 0; } to { opacity: 1; } }
.mg-stage {
  width: 90%; max-width: 760px; padding: 24px;
  text-align: center; user-select: none;
}
.mg-skip {
  position: absolute; top: 18px; right: 18px;
  padding: 7px 18px; font-size: 13px; letter-spacing: 2px;
  color: ${THEME.accent}; background: rgba(255,184,200,0.12);
  border: 1px solid ${THEME.primary}; border-radius: 18px;
  cursor: pointer; font-family: inherit;
  transition: background .2s, transform .2s;
}
.mg-skip:hover { background: rgba(255,184,200,0.3); transform: translateY(-1px); }
.mg-title {
  font-size: 26px; letter-spacing: 6px;
  color: ${THEME.primary}; margin-bottom: 8px;
  text-shadow: 0 0 12px rgba(255,184,200,0.4);
}
.mg-hint {
  font-size: 13px; letter-spacing: 1px;
  color: ${THEME.dim}; margin-bottom: 22px;
}
.mg-timer {
  display: inline-block; min-width: 70px;
  font-size: 16px; color: ${THEME.accent};
  padding: 4px 14px; margin-bottom: 18px;
  border: 1px solid rgba(255,184,200,0.35);
  border-radius: 14px; background: rgba(255,184,200,0.06);
}
.mg-score {
  font-size: 14px; color: ${THEME.dim}; margin-top: 14px; letter-spacing: 1px;
}

/* —— 写作 —— */
.mg-poem {
  font-size: 34px; letter-spacing: 8px; line-height: 1.6;
  margin: 18px 0 26px; min-height: 1.6em;
}
.mg-poem .done { color: ${THEME.primary}; text-shadow: 0 0 10px rgba(255,184,200,0.5); }
.mg-poem .todo { color: rgba(255,216,228,0.35); }
.mg-poem .err { color: #ff8aa0; animation: mg-shake .3s; }
@keyframes mg-shake {
  0%,100% { transform: translateX(0); }
  25% { transform: translateX(-3px); }
  75% { transform: translateX(3px); }
}
.mg-input {
  width: 80%; max-width: 460px; padding: 12px 18px;
  font-size: 20px; text-align: center; letter-spacing: 4px;
  color: ${THEME.accent}; background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,184,200,0.4); border-radius: 14px;
  font-family: inherit; outline: none;
  transition: border-color .2s, box-shadow .2s;
}
.mg-input:focus {
  border-color: ${THEME.primary};
  box-shadow: 0 0 16px rgba(255,184,200,0.35);
}

/* —— 跑步 —— */
.mg-arrow {
  font-size: 120px; line-height: 1; color: ${THEME.primary};
  text-shadow: 0 0 24px rgba(255,184,200,0.6);
  transition: transform .1s;
}
.mg-arrow.tap { transform: scale(1.15); }
.mg-arrow.wrong { color: #ff8aa0; animation: mg-shake .25s; }
.mg-combo {
  font-size: 18px; color: ${THEME.accent}; margin-top: 18px; letter-spacing: 2px;
}
.mg-combo b { color: ${THEME.primary}; font-size: 24px; margin: 0 4px; }

/* —— 涂色 —— */
.mg-paint-board {
  display: flex; flex-direction: column; gap: 28px; align-items: center;
}
.mg-paint-row { display: flex; gap: 22px; justify-content: center; }
.mg-target {
  width: 78px; height: 78px; border-radius: 14px;
  border: 2px dashed rgba(255,216,228,0.4);
  display: flex; align-items: center; justify-content: center;
  font-size: 12px; color: ${THEME.dim}; cursor: pointer;
  transition: border-color .2s, transform .2s;
}
.mg-target.sel { border-color: ${THEME.primary}; transform: scale(1.05); }
.mg-target.matched { border-style: solid; border-color: ${THEME.primary}; }
.mg-target.matched::after { content: "✓"; color: #fff; font-size: 28px; }
.mg-block {
  width: 78px; height: 78px; border-radius: 14px;
  border: 2px solid rgba(255,255,255,0.15); cursor: pointer;
  transition: transform .15s, box-shadow .15s, opacity .2s;
}
.mg-block:hover { transform: translateY(-3px); }
.mg-block.sel { transform: translateY(-6px); box-shadow: 0 6px 20px rgba(255,184,200,0.5); }
.mg-block.used { opacity: 0.25; pointer-events: none; }
.mg-paint-tip { font-size: 13px; color: ${THEME.dim}; letter-spacing: 1px; }
`;
    const style = document.createElement("style");
    style.id = "minigames-style";
    style.textContent = css;
    document.head.appendChild(style);
    styleInjected = true;
  }

  /* ---------- 通用：创建浮层 ---------- */
  function createOverlay(titleText, hintText, onSkip) {
    injectStyles();
    const overlay = document.createElement("div");
    overlay.className = "mg-overlay";

    const skip = document.createElement("button");
    skip.className = "mg-skip";
    skip.textContent = "跳过这个玩法 ⏎";
    skip.type = "button";
    overlay.appendChild(skip);

    const stage = document.createElement("div");
    stage.className = "mg-stage";
    overlay.appendChild(stage);

    const title = document.createElement("div");
    title.className = "mg-title";
    title.textContent = titleText;
    stage.appendChild(title);

    const hint = document.createElement("div");
    hint.className = "mg-hint";
    hint.textContent = hintText;
    stage.appendChild(hint);

    const timer = document.createElement("div");
    timer.className = "mg-timer";
    stage.appendChild(timer);

    const body = document.createElement("div");
    stage.appendChild(body);

    const scoreLine = document.createElement("div");
    scoreLine.className = "mg-score";
    stage.appendChild(scoreLine);

    // v3.4.9：挂载进 #game（此前挂 body，逃出引擎清理/减动效/全图走查的作用域）
    (document.getElementById("game") || document.body).appendChild(overlay);

    let cleaned = false;
    let lifecycle = null;
    const cancel = () => {
      if (!cleaned) onSkip();
    };
    function cleanup() {
      if (cleaned) return;
      cleaned = true;
      activeCancels.delete(cancel);
      lifecycle?.finish();
      overlay.remove();
    }
    activeCancels.add(cancel);
    lifecycle = window.GameLifecycle?.register(overlay, cancel) || null;
    skip.addEventListener("click", () => {
      if (cleaned) return;
      cleanup();
      onSkip();
    });

    return { overlay, stage, body, timer, scoreLine, cleanup };
  }

  function cancelAll() {
    Array.from(activeCancels).forEach(cancel => cancel());
  }

  /* ---------- 工具：分数限定 0-100 整数 ---------- */
  function clampScore(n) {
    n = Math.round(n);
    if (!Number.isFinite(n)) n = 0;
    if (n < 0) n = 0;
    if (n > 100) n = 100;
    return n;
  }

  /* ---------- 工具：倒计时 ---------- */
  function startTimer(timerEl, totalSec, onTick, onEnd) {
    let remain = totalSec;
    const fmt = (s) => (s < 10 ? "0" + s : "" + s);
    timerEl.textContent = "⏱ " + fmt(remain) + "s";
    const iv = setInterval(() => {
      remain--;
      if (remain < 0) remain = 0;
      timerEl.textContent = "⏱ " + fmt(remain) + "s";
      if (onTick) onTick(remain);
      if (remain <= 0) {
        clearInterval(iv);
        if (onEnd) onEnd();
      }
    }, 1000);
    return () => clearInterval(iv);
  }

  /* ========================================================
     游戏 1：writing 写作打字
     ======================================================== */
  function writing() {
    return new Promise((resolve) => {
      const POEMS = [
        "樱花落尽的春日",
        "月落乌啼霜满天",
        "春风又绿江南岸",
        "落霞与孤鹜齐飞",
        "人在天涯月如钩",
        "一寸相思一寸灰",
        "山有木兮木有枝",
      ];
      const target = POEMS[Math.floor(Math.random() * POEMS.length)];

      let resolved = false;
      const { body, timer, scoreLine, cleanup } = createOverlay(
        "写作 · 诗意",
        "操作：在下方输入框打出屏幕显示的诗句 · 目标：15 秒内打对越多分越高 · 提示：不用等整句显示完，边看边打更快",
        () => finish(50)
      );

      const poem = document.createElement("div");
      poem.className = "mg-poem";
      body.appendChild(poem);

      const input = document.createElement("input");
      input.className = "mg-input";
      input.type = "text";
      input.autocomplete = "off";
      input.spellcheck = false;
      input.placeholder = "在此输入…";
      body.appendChild(input);

      let correct = 0;
      let composing = false;

      function render() {
        let html = "";
        for (let i = 0; i < target.length; i++) {
          if (i < correct) html += `<span class="done">${target[i]}</span>`;
          else html += `<span class="todo">${target[i]}</span>`;
        }
        poem.innerHTML = html;
        scoreLine.textContent = `已正确 ${correct} / ${target.length} 字`;
      }
      render();

      function handleInput() {
        const typed = input.value;
        let n = 0;
        for (let i = 0; i < typed.length && i < target.length; i++) {
          if (typed[i] === target[i]) n++;
          else break;
        }
        if (n > correct) {
          correct = n;
          render();
          if (correct >= target.length) finish(100);
        } else if (n < correct) {
          correct = n;
          render();
        }
      }

      input.addEventListener("compositionstart", () => { composing = true; });
      input.addEventListener("compositionend", () => {
        composing = false;
        handleInput();
      });
      input.addEventListener("input", () => {
        if (!composing) handleInput();
      });

      setTimeout(() => input.focus(), 50);

      function finish(score) {
        if (resolved) return;
        resolved = true;
        stopTimer();
        const finalScore = clampScore(score);
        cleanup();
        resolve(finalScore);
      }

      const stopTimer = startTimer(timer, 15, null, () => {
        // 时间到：按正确率给分
        const s = (correct / target.length) * 100;
        finish(s);
      });
    });
  }

  /* ========================================================
     游戏 2：running 跑步节奏
     ======================================================== */
  function running() {
    return new Promise((resolve) => {
      let resolved = false;
      const { body, timer, scoreLine, cleanup } = createOverlay(
        "跑步 · 节奏",
        "操作：按屏幕提示的方向键 ← 或 →（也可用键盘方向键） · 目标：跟着节奏按对，连击不断 · 提示：错一次 combo 清零，稳住比抢快更重要",
        () => finish(50)
      );

      const arrow = document.createElement("div");
      arrow.className = "mg-arrow";
      body.appendChild(arrow);

      const comboEl = document.createElement("div");
      comboEl.className = "mg-combo";
      body.appendChild(comboEl);

      let current = null;       // 'ArrowLeft' / 'ArrowRight'
      let count = 0;            // 累计正确次数
      let combo = 0;            // 当前连击
      let maxCombo = 0;

      function render() {
        arrow.textContent = current === "ArrowLeft" ? "←" : "→";
        arrow.classList.remove("wrong");
        arrow.classList.add("tap");
        setTimeout(() => arrow.classList.remove("tap"), 100);
        comboEl.innerHTML = `combo <b>${combo}</b> · 累计 <b>${count}</b> · 最高 <b>${maxCombo}</b>`;
      }

      function nextArrow() {
        current = Math.random() < 0.5 ? "ArrowLeft" : "ArrowRight";
        render();
      }

      function onKey(e) {
        if (resolved) return;
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        if (e.key === current) {
          count++;
          combo++;
          if (combo > maxCombo) maxCombo = combo;
          nextArrow();
        } else {
          combo = 0;
          arrow.classList.add("wrong");
          // 错误后换一张新方向，避免卡死
          setTimeout(() => {
            if (resolved) return;
            nextArrow();
          }, 180);
        }
      }

      document.addEventListener("keydown", onKey);
      nextArrow();

      function finish(score) {
        if (resolved) return;
        resolved = true;
        document.removeEventListener("keydown", onKey);
        stopTimer();
        const finalScore = clampScore(score);
        cleanup();
        resolve(finalScore);
      }

      const stopTimer = startTimer(timer, 10, null, () => {
        // 时间到：count 主导，maxCombo 奖励
        const s = count * 8 + maxCombo * 2;
        finish(s);
      });
    });
  }

  /* ========================================================
     游戏 3：painting 画画涂色匹配
     ======================================================== */
  function painting() {
    return new Promise((resolve) => {
      let resolved = false;
      const { body, timer, scoreLine, cleanup } = createOverlay(
        "涂色 · 匹配",
        "操作：先点下方色块选中，再点上方目标框填入 · 目标：把每个目标框都填成与它一致的颜色 · 提示：先凑最像的那几个，剩下的颜色会自己排除",
        () => finish(50)
      );

      const board = document.createElement("div");
      board.className = "mg-paint-board";
      body.appendChild(board);

      const targetRow = document.createElement("div");
      targetRow.className = "mg-paint-row";
      board.appendChild(targetRow);

      const tip = document.createElement("div");
      tip.className = "mg-paint-tip";
      tip.textContent = "↓ 点击色块，再点击对应目标 ↓";
      board.appendChild(tip);

      const blockRow = document.createElement("div");
      blockRow.className = "mg-paint-row";
      board.appendChild(blockRow);

      let matched = 0;          // 累计成功匹配数
      let selectedBlock = null; // 当前选中的色块对象

      // 生成柔和颜色（HSL）
      function randomColor() {
        const h = Math.floor(Math.random() * 360);
        const s = 55 + Math.floor(Math.random() * 25);
        const l = 60 + Math.floor(Math.random() * 15);
        return `hsl(${h}, ${s}%, ${l}%)`;
      }

      function shuffle(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
      }

      function newRound() {
        targetRow.innerHTML = "";
        blockRow.innerHTML = "";
        selectedBlock = null;

        const colors = [randomColor(), randomColor(), randomColor()];
        const targets = colors.map((c) => ({ color: c, matched: false, el: null }));
        const blocks = shuffle(colors.map((c) => ({ color: c, used: false, el: null })));

        // 渲染目标
        targets.forEach((t, index) => {
          const el = document.createElement("div");
          el.className = "mg-target";
          // 目标色必须可见，否则玩家无法建立色块与目标的对应关系。
          el.style.background = t.color;
          el.textContent = "目标 " + (index + 1);
          el.setAttribute("aria-label", `目标色块 ${index + 1}`);
          el.addEventListener("click", () => onTargetClick(t));
          t.el = el;
          targetRow.appendChild(el);
        });

        // 渲染色块
        blocks.forEach((b) => {
          const el = document.createElement("div");
          el.className = "mg-block";
          el.style.background = b.color;
          el.addEventListener("click", () => onBlockClick(b));
          b.el = el;
          blockRow.appendChild(el);
        });
      }

      function onBlockClick(b) {
        if (resolved || b.used) return;
        // 切换选中
        if (selectedBlock) selectedBlock.el.classList.remove("sel");
        selectedBlock = b;
        b.el.classList.add("sel");
      }

      function onTargetClick(t) {
        if (resolved || t.matched || !selectedBlock) return;
        if (t.color === selectedBlock.color) {
          // 匹配成功
          t.matched = true;
          selectedBlock.used = true;
          matched++;
          t.el.classList.add("matched");
          t.el.textContent = "";
          t.el.style.background = t.color;
          selectedBlock.el.classList.add("used");
          selectedBlock.el.classList.remove("sel");
          selectedBlock = null;
          scoreLine.textContent = `已匹配 ${matched} 组`;

          // 全部匹配 → 下一轮
          if ([...targetRow.children].every((e) => e.classList.contains("matched"))) {
            setTimeout(() => {
              if (!resolved) newRound();
            }, 200);
          }
        } else {
          // 匹配失败：取消选中
          selectedBlock.el.classList.remove("sel");
          selectedBlock = null;
        }
      }

      newRound();

      function finish(score) {
        if (resolved) return;
        resolved = true;
        stopTimer();
        const finalScore = clampScore(score);
        cleanup();
        resolve(finalScore);
      }

      const stopTimer = startTimer(timer, 5, null, () => {
        // 时间到：每组 15 分，上限 100
        const s = matched * 15;
        finish(s);
      });
    });
  }

  /* ---------- 导出 ---------- */
  window.Minigames = { writing, running, painting, cancelAll };
})();

;

/* ===== js/game-help.js ===== */
/* ========================================
   樱时信笺 · 玩法说明数据 (js/game-help.js) v3.4.16
   —— 89 个玩法的「怎么看懂」：操作方式 / 目标 / 提示三行。
   由 GameKit.createShell({ help }) 统一渲染为可折叠说明栏 + 跳过按钮。
   写法约定：
     how  怎么操作（手势/键盘/滑杆，动词开头）
     goal 这一局要达成什么（判定口径，量化尽量写数字）
     tip  一次性的关键提示（只写最容易卡住的那一点）
   ======================================== */
window.GAME_HELP = {
  /* ===== 后日谈 ===== */
  postcard: { how: "点击。依次挑选两枚明信片印记。", goal: "选出的两枚印记组合要对应一种心意。", tip: "不确定就选让你想起她画的那些东西。", last: "完成交互后点「寄出明信片」" },
  timeline: { how: "点击左侧事件，再点右侧时间槽，把它放进去。", goal: "全部事件按发生先后排对顺序。", tip: "先找最早与最晚的那件事，中间就好排了。", last: "完成交互后点「确认顺序」" },
  triage: { how: "点击左边一张纸条，再点右边对应的回信箱。", goal: "每张纸条归到正确的箱子。", tip: "看纸条在问什么，而不是写给谁。" },
  wall: { how: "点击纸条，选择它的去向（公开 / 交还 / 暂存）。", goal: "按每张纸条本人的意愿处理。", tip: "写了「可以公开」的才贴墙上。" },
  proofread: { how: "点击稿件中可疑的词句，标出错误。", goal: "挑出所有需要核对的地方。", tip: "有具体数字与绝对说法的最可疑。" },

  /* ===== 手作与器物 ===== */
  origami: { how: "按顺序点击四个折纸步骤。", goal: "折出与某张图相符的形状（先对四步再解释）。", tip: "顺序不同折出来的东西也不同。", last: "完成交互后点「成型解读」" },
  jigsaw: { how: "点击两块碎片交换位置。", goal: "让整幅图的碎片全部归位。", tip: "先固定角落和四边。", last: "完成交互后点「确认」" },
  mosaic: { how: "点击格子填入小方块，可选择颜色。", goal: "填成目标图案。", tip: "对照右上角的小图逐行填。", last: "完成交互后点「确认」" },
  weave: { how: "交替点选经线与纬线。", goal: "织出目标纹样。", tip: "一行经线、一列纬线交替着来。", last: "完成交互后点「确认」" },
  dye: { how: "调节三个染缸的浓度滑杆。", goal: "调出与目标色接近的颜色。", tip: "先定主色，再用另两色微调。", last: "完成交互后点「确认」" },
  stele: { how: "拖动碎片到正确位置。", goal: "碑文重新连成通顺的句子。", tip: "按断句的语感找相邻的字。", last: "完成交互后点「确认」" },
  palette: { how: "调节三原色的比例滑杆。", goal: "调出的颜色尽量接近目标色。", tip: "先看目标偏红还是偏蓝。", last: "完成交互后点「就这色」" },
  lantern: { how: "按顺序点击灯笼点亮。", goal: "还原她念出的点亮顺序。", tip: "记不住就跟着亮过的节奏默念。", last: "完成交互后点「确认」" },
  mirror: { how: "点击格子，让左半镜像到右半。", goal: "两侧图案完全对称。", tip: "从中间的对称轴向两边做。", last: "完成交互后点「确认」" },
  chess: { how: "点击棋子，再点目标格移动。", goal: "把指定的棋子走到目标位置。", tip: "一步一格，不能跳过障碍。", last: "完成交互后点「确认」" },
  flag: { how: "看描述，点击对应的那面旗。", goal: "选中与描述完全相符的一面。", tip: "红底白圆居中——颜色、形状、位置都要对上。", last: "完成交互后点「确认」" },
  drum: { how: "听一遍节奏，然后在鼓面上敲出同样的节奏。", goal: "敲出的节拍与目标一致。", tip: "先数清一共有几下。", last: "完成交互后点「确认」" },
  piano: { how: "点击琴键弹出旋律。", goal: "弹出她哼过的那段旋律。", tip: "听最高和最低的那个音，先找到它们。", last: "完成交互后点「完成」" },

  /* ===== 图像与光影 ===== */
  shadow: { how: "拖动桌上的小物体。", goal: "让它的影子与墙上轮廓重合。", tip: "先把影子的尖端对准轮廓的尖端。", last: "完成交互后点「确认」" },
  candle: { how: "拖动挡风板，挡住吹来的风。", goal: "守住烛火不被吹灭。", tip: "风从哪边来，板就挡在哪边。", last: "完成交互后点「结束」" },
  stamp: { how: "拖动旋转印章。", goal: "让印章图案与目标角度对齐。", tip: "先对齐印章的边线再看图案。", last: "完成交互后点「确认」" },
  astrolabe: { how: "分别调节三层环的刻度。", goal: "三层都对到目标刻度。", tip: "一层一层来，对好一层再动下一层。", last: "完成交互后点「确认」" },
  sandpaint: { how: "点击沙盘上的格子。", goal: "还原纸上的星图。", tip: "先点出星星的位置，再管沙的流向。", last: "完成交互后点「确认」" },
  kaleido: { how: "拖动旋转万花筒。", goal: "让内部图案对齐目标角度。", tip: "找一片最显眼的彩玻璃当参照。", last: "完成交互后点「确认」" },
  topo: { how: "在地图上点击海拔相近的点。", goal: "把同一海拔的点都点出来。", tip: "看数字：数值相同或非常接近的是一组。", last: "完成交互后点「确认」" },
  windmill: { how: "拖动旋转每个叶片。", goal: "所有叶片都正对风向。", tip: "四个叶片方向要一致。", last: "完成交互后点「确认」" },
  ripple: { how: "点击水面制造波纹。", goal: "让所有浮着的花瓣都被波纹碰到。", tip: "从最外圈的花瓣开始点。", last: "完成交互后点「确认」" },
  bottle: { how: "按住蓄力，松开投出瓶子。", goal: "让瓶子落在对岸。", tip: "太轻会落水，太重会飞过头。", last: "完成交互后点「确认」" },
  echoloc: { how: "点击发出声音，听回声，再点你估计的位置。", goal: "点出的位置尽量接近真实物体。", tip: "回声越早回来，东西越近。", last: "完成交互后点「确认」" },
  lens: { how: "拖动调节透镜焦距。", goal: "让光线汇聚到屏上的目标线。", tip: "光斑最小最亮的时候就是焦点。", last: "完成交互后点「确认」" },

  /* ===== 自然天象 ===== */
  astronomy: { how: "拖动旋转星图盘。", goal: "让盘上的星象与今夜的星座对齐。", tip: "看题目给的线索，它提示了目标星座。", last: "完成交互后点「确认星象」" },
  wind: { how: "拖动调整船帆角度。", goal: "借风前进，尽量到达远处。", tip: "帆要迎着风来的方向斜一点。" },
  rain: { how: "听着雨滴落地的节奏，在窗台上按同样节奏点击。", goal: "点击尽量卡在雨滴落点的时间上。", tip: "先听两滴，找到间隔再开始点。" },
  constellation: { how: "依次点击星点连线。", goal: "连出题目描述的那个星座形状。", tip: "星点会记住顺序，点错可以重来。", last: "完成交互后点「解读星图」" },
  foggy: { how: "按住拖动，擦去玻璃上的雾。", goal: "用擦出的痕迹描出目标形状。", tip: "沿着轮廓慢慢擦，别急着涂满。", last: "完成交互后点「确认」" },
  kite: { how: "鼠标左右移动控制风筝方向。", goal: "把风筝牵引到指定高度。", tip: "风大时别猛拽线，稳住。", last: "完成交互后点「确认」" },
  orbit: { how: "在屏幕上点击，跟随移动的星点轨迹。", goal: "点得越贴合星轨越好。", tip: "提前一点点点下去。", last: "完成交互后点「确认」" },
  firefly: { how: "按住拖动光点靠近萤火虫。", goal: "把散开的萤火虫引回光圈。", tip: "一次引一只，别贪多。", last: "完成交互后点「确认」" },
  windchime: { how: "上下拖动四个铃片。", goal: "每个铃片对准一条目标高度线。", tip: "从最左边那个开始对。", last: "对好后点「敲击试音」听音确认" },
  starchart: { how: "按亮度从亮到暗依次点击星星连线。", goal: "连线顺序与亮度顺序一致。", tip: "最亮的那颗一定是第一个。", last: "完成交互后点「确认」" },
  eclipse: { how: "拖动月亮移动。", goal: "让月亮的影子恰好遮住那颗星。", tip: "看影子的边缘是否刚好切到星。", last: "完成交互后点「确认」" },
  celestial: { how: "拖动行星调整角度。", goal: "所有行星都转到目标角度。", tip: "每颗行星独立调整，转完一颗再下一颗。", last: "完成交互后点「确认」" },
  vane: { how: "拖动旋转风向标指针。", goal: "指针对准目标方位。", tip: "先转个大概，再看刻度微调。", last: "完成交互后点「确认」" },

  /* ===== 知觉与心绪 ===== */
  tarot: { how: "点击牌阵，抽三张牌。", goal: "抽出的牌组合对应一种解读。", tip: "跟着第一直觉点，牌不会错。", last: "完成交互后点「解读」" },
  dreamweave: { how: "拖动梦境碎片到画布，组成顺序。", goal: "拼出的顺序触发一种解读。", tip: "按你心里的故事顺序放。", last: "完成交互后点「解读梦境」" },
  stethoscope: { how: "跟随屏幕上的心跳节奏，一下一下点击。", goal: "点击尽量落在心跳窗口内。", tip: "看心跳波纹，波纹最亮时点。" },
  puzzle: { how: "拖动碎片拼合。", goal: "拼出完整的一封信。", tip: "先找带边缘的碎片。", last: "完成交互后点「解读拼图」" },
  perfume: { how: "从前调/中调/后调各选一种原料。", goal: "调出一种成型的香气。", tip: "同一调性的原料更容易配成。", last: "完成交互后点「解读香方」" },
  tea: { how: "调节水温与浸泡时间。", goal: "泡到目标的口感。", tip: "看提示里说的茶种，绿茶的合适温度更低。", last: "完成交互后点「奉茶」" },
  dice: { how: "点击掷出三枚骰子。", goal: "掷出符合线索的点数组合。", tip: "点数总和是关键。", last: "完成交互后点「解读」" },
  decode: { how: "拖动字符重排顺序。", goal: "排成一句通顺的话。", tip: "先找出句子的开头。", last: "完成交互后点「解读」" },
  rubbing: { how: "按住鼠标在纸上反复涂抹。", goal: "把整块纹理都拓出来。", tip: "用力均匀，慢慢移动。", last: "完成交互后点「完成拓印」" },
  collect: { how: "在飘落的文字里点击目标字。", goal: "收集到指定的那个字。", tip: "目标字会重复出现，别急。", last: "倒计时结束自动收尾" },
  focus: { how: "拖动调节焦距滑杆。", goal: "让画面变清晰，看清画中是什么。", tip: "模糊到清晰有个临界点，来回试。", last: "完成交互后点「确认焦距」" },
  scentmem: { how: "点击瓶子闻一闻，然后辨认哪些是之前闻过的。", goal: "把今天闻过的气味都选出来。", tip: "记住的顺序和出现的顺序不一定一致。", last: "完成交互后点「确认」" },
  tealeaf: { how: "拖动旋转茶杯。", goal: "让茶渍形成可读的图案。", tip: "慢慢转，图案会在某个角度显出来。", last: "完成交互后点「解读茶渍」" },
  sugar: { how: "拖动糖块到对应位置。", goal: "拼出完整的图案。", tip: "糖块数量刚好，不用留空。", last: "完成交互后点「确认」" },

  /* ===== 机械与律动 ===== */
  dial: { how: "点击数字键盘拨号。", goal: "拨出她重复过的那串号码。", tip: "她重复了一遍，注意数字之间的停顿。", last: "完成交互后点「拨号」" },
  chime: { how: "拖动调节钟摆角度，然后敲击。", goal: "让音与目标共振。", tip: "听到嗡的一声就是对准了。" },
  hourglass: { how: "点击翻转沙漏。", goal: "让沙在指定时刻正好落完。", tip: "在沙子剩一半的时候翻。", last: "完成交互后点「确认」" },
  lock: { how: "上下拖动数字轮拨出四位密码。", goal: "拨出线索指向的四位数字。", tip: "线索是「三月、七月、二日、九时」。", last: "完成交互后点「解锁」" },
  compass: { how: "拖动罗盘指针。", goal: "指针对准风来的方向。", tip: "看旗帜或树梢的偏向。", last: "完成交互后点「确认」" },
  telegraph: { how: "听完电报，从字母里选出你听到的那个。", goal: "选对电报编码对应的字母。", tip: "长音与短音的组合就是字母。", last: "完成交互后点「确认」" },
  balance: { how: "拖动物品放到天平左右两端。", goal: "让天平保持平衡。", tip: "先放最重的那块当基准。", last: "完成交互后点「确认」" },
  pendulum: { how: "钟摆经过目标位置时点「停」。", goal: "停在目标位置上。", tip: "在快到目标位置时提前一点点按。" },
  metronome: { how: "节拍器每响一次，就点一次「同步」。", goal: "点击尽量与响声重合。", tip: "闭上眼用耳朵听比用眼睛看准。" },
  tuning: { how: "拖动调节每根弦的张力。", goal: "三根弦都调到目标音高。", tip: "太紧会断，慢慢加。", last: "完成交互后点「确认」" },
  abacus: { how: "点击算珠上下拨动。", goal: "每档珠子的数量等于目标数。", tip: "一档一档对，最后统一检查。", last: "完成交互后点「确认」" },
  gear: { how: "拖动旋转每个齿轮。", goal: "所有标记齿都对齐顶部。", tip: "标记齿通常有一个凸起或颜色不同。", last: "完成交互后点「确认」" },
  sundial: { how: "拖动旋转日晷指针。", goal: "让影子的刻度对齐目标时间。", tip: "影子指向的刻度就是答案。", last: "完成交互后点「确认」" },
  clepsydra: { how: "点击放水，在目标时刻点「停」。", goal: "让水位停在目标刻度。", tip: "看侧面刻度的位置，别只看数字。", last: "完成交互后点「确认」" },

  /* ===== 直跳型 ===== */
  doodle: { how: "在画布上按住拖动涂鸦，可换颜色。", goal: "随便画，画完点「完成」——它会读你的情绪。", tip: "画得越放得开，读出来的情绪越清楚。" },
  collage: { how: "点击或拖动词语到画布上，拼成一句诗。", goal: "至少放两个词，然后点「完成」。", tip: "意象越丰富，评价越高。" },
  photo: { how: "拖动取景框对准画面，然后按快门。", goal: "把重要的人物或景物框进去。", tip: "取景框中心对准目标，构图分更高。" },
  rhythm: { how: "按屏幕上的节拍点击（或按空格）。", goal: "点击尽量卡在节拍上。", tip: "先听两拍再开始。", last: "节拍走完自动出结果，无需点按钮" },
  scent: { how: "点击气味卡片，闻一闻收下。", goal: "至少要细闻规定数量的气味。", tip: "全部闻完再点「继续」。", last: "完成交互后点「继续」" },
  silenceChoice: { how: "在倒计时内点击一个选项；不选就是沉默。", goal: "选择，或者接受沉默的结果。", tip: "沉默也是一种回答。" },
  touch: { how: "点击立绘上的可触碰部位。", goal: "触碰规定的部位数量后，点「收回手」。", tip: "每个部位都有一句话。", last: "触碰够了点「（你收回手。）」按钮" },
  temperature: { how: "拖动滑杆调节温度，然后点「就这样」。", goal: "选一个你觉得此刻合适的温度。", tip: "没有标准答案，跟着感觉走。", last: "完成交互后点「就这样」" },
  handwriting: { how: "点击一种笔迹。", goal: "选一种符合你此刻心情的笔迹。", tip: "把鼠标停在上面可以预览效果。", last: "选好点「确定」" },
  spectrum: { how: "在坐标系里点选或拖动。", goal: "把此刻的心情落在合适的位置，然后点「确定」。", tip: "横轴是愉悦程度，纵轴是起伏程度。", last: "完成交互后点「确定」" },

  /* ===== 身心感知（senses）===== */
  timecapsule: { how: "在输入框里用键盘打一句话。", goal: "写给未来的自己——明天它会重新出现。", tip: "写得具体一点，未来的你会更认得出来。", last: "完成交互后点「封存」" },
  fold: { how: "按顺序点击折痕，把信纸折起来。", goal: "折成她教的那种折法。", tip: "不同折法表达不同的心意。", last: "完成交互后点「解读折痕」" },
  mimic: { how: "按住麦克风或按提示的节奏模仿她说话的语气。", goal: "模仿得越像，评价越高。", tip: "注意句尾的上扬。", last: "完成交互后点「就这样」" },
  season: { how: "拖动滑杆切换四季。", goal: "停在藏着那句话的那个季节。", tip: "她说过的季节，就在前面某句里。", last: "完成交互后点「就选这个季节」" },
  breath: { how: "跟着屏幕上的呼吸节拍按住/松开。", goal: "呼吸节奏与引导一致。", tip: "吸气到顶、呼气到底，别抢拍。" },
  reflection: { how: "拖动下半张图。", goal: "让倒影与上半张完全对齐。", tip: "先对齐最明显的边缘。", last: "完成交互后点「确定对齐」" },
  lightdraw: { how: "按住鼠标在暗处拖动。", goal: "让光点连成她说的图案。", tip: "慢一点，光会留着。", last: "完成交互后点「收光」" },
  pulse: { how: "跟着她脉搏的节奏点击。", goal: "让点击节奏与脉搏同步。", tip: "数着她的节拍点，别数自己的。" },
};


;

/* ===== js/media-cache.js ===== */
/* ========================================
   樱时信笺 · 页面侧媒体缓存 (media-cache.js) v3.4.41
   —— 在 Service Worker 之外实现 BGM / CG / 位图立绘的离线可用。

   背景（为什么不用 SW 缓存媒体）：v3.4.33 四组对照实验证明 SW 拦截媒体请求会
   触发 Firefox 的 "ServiceWorker encountered an unexpected error"（媒体层 0/6 通过），
   因此 sw.js 对 /audio/ /assets/cg/ /assets/portraits/ 一律放行不拦截——代价是
   离线时 BGM 沉默、CG 空白、立绘回退 SVG。

   方案：用页面上下文即可用的 Cache API（window.caches）另开一个缓存仓，
   在线时后台预热；任何媒体加载失败（典型场景：离线）时先把 src 换成缓存里的
   blob URL 重试，缓存也没有才走原有兜底（程序化配乐 / SVG 立绘）。
   全程不经过 SW 拦截，Firefox 稳定性不受影响。

   仓名 "sakura-media-page-v2"：与 SW 的 sakura-v* / sakura-media 错开，
   且 activate 只清 sakura-v 前缀 → 本仓跨版本沿用；媒体文件本身换代时升下一个版本号。
   ======================================== */
(function () {
  "use strict";

  const CACHE_NAME = "sakura-media-page-v2";
  // Cache API 需安全上下文（https / localhost）；file:// 打开时静默降级为直连
  const SUPPORTED = typeof caches !== "undefined" && window.isSecureContext && typeof fetch === "function";

  /* ---------- 缓存键：去掉 ?v= 查询，避免预热 URL 与页面 URL 对不上 ----------
     v3.4.73 给 CG/立绘加了 ?v= 绕过 immutable 缓存；Cache API 按完整 URL 匹配，
     若预热写无查询、页面读带查询，离线就会命中不了。统一按去查询后的路径存取。 */
  function cacheKey(path) {
    return String(path).split("#")[0].split("?")[0];
  }

  /* ---------- 读：命中返回 blob URL，未命中返回 null ---------- */
  async function cachedUrl(path) {
    if (!SUPPORTED) return null;
    try {
      const cache = await caches.open(CACHE_NAME);
      const res = await cache.match(cacheKey(path));
      if (!res || !res.ok) return null;
      const blob = await res.blob();
      if (!blob || !blob.size) return null;
      return URL.createObjectURL(blob);
    } catch (e) {
      return null;
    }
  }

  /* ---------- 写：拉取并入仓（已有则跳过）。返回是否可用 ---------- */
  async function put(path) {
    if (!SUPPORTED) return false;
    try {
      const cache = await caches.open(CACHE_NAME);
      if (await cache.match(cacheKey(path))) return true;
      const res = await fetch(path);
      if (!res || !res.ok) return false;
      await cache.put(cacheKey(path), res);
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---------- 预热：顺序拉一批（并发 2，避免挤占首屏带宽） ----------
     返回 Promise<{ok,n,total}>；重复调用共享同一轮任务。 */
  let warming = null;
  function warm(list) {
    if (!SUPPORTED || warming) return warming || Promise.resolve({ ok: 0, n: 0, total: 0 });
    const paths = [...new Set(list)].filter(Boolean);
    warming = (async () => {
      let ok = 0, n = 0;
      const queue = paths.slice();
      const worker = async () => {
        while (queue.length) {
          const p = queue.shift();
          if (await put(p)) ok++;
          n++;
        }
      };
      await Promise.all([worker(), worker()]);
      warming = null;   // 本轮结束，允许之后再次触发（如 online 事件补热）
      return { ok, n, total: paths.length };
    })();
    return warming;
  }

  /* ---------- 统计：已缓存条目数（测试与诊断用） ---------- */
  async function size() {
    if (!SUPPORTED) return 0;
    try {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.keys()).length;
    } catch (e) {
      return 0;
    }
  }

  /* ---------- 统一的 <img> 失败兜底 ----------
     约定：带 data-mc="<原始路径>" 的图片加载失败时，自动换缓存 blob 重试一次。
     用 document 捕获阶段的 error 委托（img 的 error 不冒泡），一处监听覆盖
     CG 查看器 / 图鉴缩略图等所有 cgArt 输出，业务代码零改动。 */
  if (SUPPORTED) {
    document.addEventListener("error", (e) => {
      const t = e.target;
      if (!t || t.tagName !== "IMG") return;
      const path = t.getAttribute("data-mc");
      if (!path || t.dataset.mcTried) return;   // 只重试一次，防死循环
      t.dataset.mcTried = "1";
      cachedUrl(path).then((url) => {
        if (url && t.isConnected) t.src = url;
      });
    }, true);
  }

  window.MediaCache = { SUPPORTED, cachedUrl, put, warm, size, CACHE_NAME };
})();

;

/* ===== js/gamekit.js ===== */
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
    const layer = document.createElement("div");
    layer.className = `${kind}-layer`;
    layer.id = `${kind}-layer`;

    // 直跳型玩法（collage/photo/rhythm 等）原本不隐藏对话框，用 keepDialog 保持原行为
    if (!options.keepDialog) document.getElementById("dialog-box")?.classList.add("hidden");
    document.getElementById("game").appendChild(layer);

    let cleaned = false;
    let lifecycle = null;
    // 读档 / 返回标题时，由统一生命周期销毁浮层并执行取消钩子
    if (window.GameLifecycle?.register) {
      lifecycle = window.GameLifecycle.register(layer, () => { cleanup(); });
    }

    /* v3.4.16 统一说明栏 + 跳过：所有玩法自动获得
       —— 「怎么看懂」：折叠式操作/目标说明（js/game-help.js 按 kind 取，可被 options.help 覆盖）
       —— 「怎么脱身」：跳过按钮 → 中性收尾（不写记录、不加成，直达 next） */
    /* 注意：玩法普遍在 createShell 后执行 layer.innerHTML = ...，会覆盖 layer 内部节点，
       因此说明栏挂到 #game 下作为兄弟节点（随 cleanup 一并移除），不放进 layer 内。 */
    const helpData = options.help || window.GAME_HELP?.[kind] || window.GAME_HELP?.[nodeId];
    const helpBar = attachHelpBar(kind, helpData, () => {
      if (cleaned) return;
      cleanup();
      jumpNext(nodeId, undefined);
    });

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
        cleanup();
        jumpNext(nodeId, undefined);
      }, 300);
      fastCancel = () => { clearTimeout(fastTimer); bar.remove(); };
      bar.addEventListener("click", fastCancel, { once: true });
    }

    /* 无进展兜底：长时间未收尾时先高亮跳过按钮，再自动中性收尾。
       触摸/手势类玩法（风筝、星图、排序）在未达成条件时确认键不可用，
       此前只能反复尝试；这里给玩家与自动化一条确定的退出路径。 */
    const SKIP_NUDGE_MS = 60000;
    const AUTO_SKIP_MS = 180000;
    const nudgeTimer = setTimeout(() => {
      if (cleaned || !layer.isConnected) return;
      helpBar?.classList.add("gh-nudge");
      flashHint("这个玩法停留有点久——点「跳过这个玩法」可以继续");
    }, SKIP_NUDGE_MS);
    const autoSkipTimer = setTimeout(() => {
      if (cleaned || !layer.isConnected) return;
      flashHint("已自动跳过这个玩法，继续剧情");
      cleanup();
      jumpNext(nodeId, undefined);
    }, AUTO_SKIP_MS);

    /* 幂等清理：移除浮层 → 执行取消钩子 → 注销生命周期 */
    function cleanup() {
      if (cleaned) return;
      cleaned = true;
      clearTimeout(nudgeTimer);
      clearTimeout(autoSkipTimer);
      fastCancel?.();   // v3.4.13：任何清理路径都先撤快通定时器
      helpBar?.remove(); // v3.4.16：说明栏与浮层同生共死
      layer.remove();
      try {
        options.onCancel?.();
      } catch (err) {
        console.error("[GameKit] onCancel 清理异常:", err);
      }
      lifecycle?.finish();
    }

    /* 统一收尾：写入记录 → 应用数值/性格/记忆 → 展示结果面板 → 关闭并跳转
       result: { label, text, add?, personality?, memory?, next?, record? } */
    let finishing = false;
    function finish(result) {
      if (cleaned || finishing) return;   // 同一次交互只结算一次
      finishing = true;
      const matched = result || {};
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
      showReading({
        layer,
        prefix,
        matched,
        onClose: () => { cleanup(); jumpNext(nodeId, matched.next); },
      });
    }

    /* v3.4.21 确认按钮提示：按钮灰置（disabled）时补 title/aria-disabled 说明，
       让玩家知道「还要做什么才能点」。观察 layer 内的按钮状态变化，动态同步文案。 */
    const CONFIRM_SEL = 'button[class*="-confirm"], button[class*="-submit"], button[class*="-finish"]';
    function syncConfirmHints() {
      layer.querySelectorAll(CONFIRM_SEL).forEach((btn) => {
        const label = (btn.textContent || "").trim().slice(0, 8) || "确认";
        if (btn.disabled) {
          if (!btn.dataset.hintApplied) {
            btn.dataset.hintApplied = "1";
            btn.title = `还没完成交互——${label} 目前不可用`;
            btn.setAttribute("aria-disabled", "true");
            btn.classList.add("confirm-locked");
          }
        } else if (btn.dataset.hintApplied) {
          delete btn.dataset.hintApplied;
          btn.title = "";
          btn.removeAttribute("aria-disabled");
          btn.classList.remove("confirm-locked");
        }
      });
    }
    if (typeof MutationObserver === "function") {
      const mo = new MutationObserver(() => syncConfirmHints());
      mo.observe(layer, { subtree: true, childList: true, attributes: true, attributeFilter: ["disabled"] });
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
    if (!help || (!help.how && !help.goal)) return null;
    const seen = helpSeenSet().has(kindName);

    const bar = document.createElement("div");
    bar.className = "game-help-bar" + (seen ? " collapsed" : "");
    bar.innerHTML = `
      <div class="gh-head">
        <span class="gh-icon">?</span>
        <span class="gh-title">怎么玩</span>
        <button class="gh-toggle" type="button">${seen ? "展开" : "收起"}</button>
      </div>
      <div class="gh-body">
        ${help.how ? `<div class="gh-row"><b>操作</b>${escapeHtml(help.how)}</div>` : ""}
        ${help.goal ? `<div class="gh-row"><b>目标</b>${escapeHtml(help.goal)}</div>` : ""}
        ${help.tip ? `<div class="gh-row gh-tip"><b>提示</b>${escapeHtml(help.tip)}</div>` : ""}
        ${help.last ? `<div class="gh-row gh-last"><b>收尾</b>${escapeHtml(help.last)}</div>` : ""}
      </div>
      <button class="gh-skip" type="button">跳过这个玩法</button>
    `;
    const body = bar.querySelector(".gh-body");
    const toggle = bar.querySelector(".gh-toggle");
    const syncBody = () => { body.style.display = bar.classList.contains("collapsed") ? "none" : ""; };
    syncBody();
    toggle.addEventListener("click", () => {
      const collapsed = bar.classList.toggle("collapsed");
      toggle.textContent = collapsed ? "展开" : "收起";
      syncBody();
      if (collapsed) markHelpSeen(kindName);
    });
    if (!seen) markHelpSeen(kindName);

    bar.querySelector(".gh-skip").addEventListener("click", (e) => {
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
  function showReading({ layer, prefix, matched, onClose }) {
    const reading = document.createElement("div");
    reading.className = `${prefix}-reading`;
    reading.innerHTML = `<div class="${prefix}-reading-title">${escapeHtml(matched.label || "")}</div>
      <div class="${prefix}-reading-text">${escapeHtml(matched.text || "")}</div>
      <button class="${prefix}-reading-close" type="button">继续</button>`;
    reading.querySelector(`.${prefix}-reading-close`).addEventListener("click", () => {
      reading.remove();
      onClose();
    });
    layer.appendChild(reading);
  }

  /* ---------- 进度文案 ---------- */
  function formatProgress(count, total, verb) {
    return `${verb || "已处理"} ${count} / ${total}`;
  }

  window.GameKit = { attachHost, register, has, types, run, createShell, showReading, formatProgress, escapeHtml, flashHint, attachHelpBar, host };
})();

;

/* ===== js/ui/panels.js ===== */
/* ========================================
   樱时信笺 · 浮层渲染器 (js/ui/panels.js) v3.4.7
   —— 从 engine.js 迁出的浮层面板渲染：存读档/设置/历史+回响/统计/图鉴/关于/
      关键词合成台/CG 图鉴/流程图/性格画像/收件箱/朋友圈/线索提示。
   模式：工厂 + ctx 注入。engine.js 启动时构建 ctx，本文件零全局依赖。
   交互层（showChoices/showLetter/triggerEcho 等）与状态机耦合深，保留在引擎。
   ======================================== */
window.SakuraPanels = function (C) {
  "use strict";
  let historyTab = "dialog";   // 历史面板当前 Tab（工厂局部状态）
  const { el, state, Saves, SCRIPT, applyUiSettings, GAME_CHANGELOG, CGS, ENDINGS, KEYWORDS,
    applyAdd, applySet, updateHeartBar, cgArt, openCgViewer, showChoices, showLetter,
    triggerEcho, importSlotFromFile, fadeBgm, createDefaultVariables, COMPOSE_RECIPES, MOMENTS, escapeHtml, flashHint, playSfx, gotoNode, backToTitle, newGame, closeOverlay, openOverlay, snapshot, quickSave, saveToSlot, loadFromSlot, removeActiveInteractionLayers, startAfterword, hasAllGoodEndings, isTrueEndUnlocked, GAME_VERSION, updateInboxBadge, playBgmForScene, stopBgm, setSfxVolume, setBgmVolume, sfxGain, stopParticles, bgmAudioEl, bgmGain, bgmVolume, particles, playTickAt, updateParticles } = C;
  const get = (k) => C[k];

  function renderSaveSlots(mode) {
    let html = "";
    for (let i = 0; i < 9; i++) {
      const data = Saves.data.slots[i];
      const isQuick = i === 0;
      if (data) {
        html += `<div class="save-slot" data-slot="${i}">
          <div class="slot-no">${i + 1}</div>
          <div class="slot-info">
            <div class="slot-title">${escapeHtml(data.name || data.sceneLabel || "未知场景")}${isQuick ? " · 快存" : ""}</div>
            <div class="slot-meta">${Saves.formatTime(data.timestamp)} · ${escapeHtml(data.dialogPreview || "")}</div>
          </div>
          <div class="slot-actions">
            ${mode === "save" ? `<button data-act="save" data-slot="${i}">覆盖</button>` : `<button data-act="load" data-slot="${i}">读取</button>`}
            <button data-act="rename" data-slot="${i}">命名</button>
            <button data-act="export" data-slot="${i}">导出</button>
            <button data-act="del" data-slot="${i}">删除</button>
          </div>
        </div>`;
      } else {
        html += `<div class="save-slot" data-slot="${i}">
          <div class="slot-no">${i + 1}</div>
          <div class="slot-info">
            <div class="slot-title">${isQuick ? "快存槽" : "空槽位"}</div>
            <div class="slot-meta slot-empty">— 空 —</div>
          </div>
          <div class="slot-actions">${mode === "save" ? `<button data-act="save" data-slot="${i}">存档</button>` : ""}<button data-act="import" data-slot="${i}">导入</button></div>
        </div>`;
      }
    }
    el.overlayBody.innerHTML = html;
    el.overlayBody.querySelectorAll("button[data-act]").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const slot = parseInt(btn.dataset.slot);
        const act = btn.dataset.act;
        if (act === "save") saveToSlot(slot);
        else if (act === "load") loadFromSlot(slot);
        else if (act === "rename") {
          const data = Saves.load(slot);
          const name = window.prompt("为该存档命名（留空则清除）", data?.name || "");
          if (name !== null && Saves.renameSave(slot, name)) { renderSaveSlots(mode); flashHint("已命名"); }
        }
        else if (act === "export") {
          const slotData = Saves.exportSlot(slot);
          if (!slotData) { flashHint("该槽位没有存档"); return; }
          const blob = new Blob([JSON.stringify(slotData, null, 2)], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = `sakura-save-slot${slot + 1}.json`;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          flashHint(`已导出槽位 ${slot + 1}`);
        }
        else if (act === "import") importSlotFromFile(slot, mode);
        else if (act === "del") {
          if (Saves.deleteSave(slot)) {
            renderSaveSlots(mode);
            flashHint("已删除");
          } else {
            flashHint("删除失败：浏览器存储不可用");
          }
        }
      };
    });
  }

  function renderConfig() {
    const s = Saves.settings;
    el.overlayBody.innerHTML = `
      <div class="config-row">
        <label>文字速度（越小越快）</label>
        <input type="range" id="cfg-textspeed" min="5" max="80" value="${escapeHtml(String(s.textSpeed))}">
        <span id="cfg-textspeed-val" style="color:#ffb8c8;width:50px;">${escapeHtml(String(s.textSpeed))}ms</span>
      </div>
      <div class="config-row">
        <label>自动模式延迟</label>
        <input type="range" id="cfg-autodelay" min="500" max="4000" step="100" value="${escapeHtml(String(s.autoDelay))}">
        <span id="cfg-autodelay-val" style="color:#ffb8c8;width:70px;">${escapeHtml(String(s.autoDelay))}ms</span>
      </div>
      <div class="config-row"><label>粒子特效</label>
        <select id="cfg-particles"><option value="true" ${s.particles ? "selected" : ""}>开启</option><option value="false" ${!s.particles ? "selected" : ""}>关闭</option></select>
      </div>
      <div class="config-row"><label>减少动效</label>
        <select id="cfg-reducemotion"><option value="true" ${s.reduceMotion ? "selected" : ""}>开启</option><option value="false" ${!s.reduceMotion ? "selected" : ""}>关闭</option></select>
      </div>
      <div class="config-row"><label>界面模糊</label>
        <select id="cfg-blur">
          <option value="auto" ${s.blurAuto !== false ? "selected" : ""}>自动（低配关闭）</option>
          <option value="on" ${s.blurAuto === false && s.blurEffects !== false ? "selected" : ""}>始终开启</option>
          <option value="off" ${s.blurAuto === false && s.blurEffects === false ? "selected" : ""}>始终关闭</option>
        </select>
      </div>
      <div class="config-row">
        <label>界面字号</label>
        <input type="range" id="cfg-fontscale" min="0.9" max="1.3" step="0.05" value="${escapeHtml(String(s.fontScale ?? 1))}">
        <span id="cfg-fontscale-val" style="color:#ffb8c8;width:40px;">${Math.round((s.fontScale ?? 1) * 100)}%</span>
      </div>
      <div class="config-row"><label>背景音乐</label>
        <select id="cfg-bgm"><option value="true" ${s.bgm ? "selected" : ""}>开启</option><option value="false" ${!s.bgm ? "selected" : ""}>关闭</option></select>
      </div>
      <div class="config-row">
        <label>音效音量</label>
        <input type="range" id="cfg-sfxvolume" min="0" max="1" step="0.1" value="${escapeHtml(String(s.sfxVolume ?? 0.6))}">
        <span id="cfg-sfxvolume-val" style="color:#ffb8c8;width:40px;">${Math.round((s.sfxVolume ?? 0.6) * 100)}%</span>
        <button id="cfg-sfx-test" type="button" class="config-sfx-test" aria-label="试听音效">▶ 试听</button>
      </div>
      <div class="config-row">
        <label>背景音乐音量</label>
        <input type="range" id="cfg-bgmvolume" min="0" max="1" step="0.1" value="${escapeHtml(String(s.bgmVolume ?? 0.4))}">
        <span id="cfg-bgmvolume-val" style="color:#ffb8c8;width:40px;">${Math.round((s.bgmVolume ?? 0.4) * 100)}%</span>
      </div>
      <div class="config-row">
        <label style="color:#ff8888;">清空所有存档与图鉴</label>
        <button id="cfg-clear" style="padding:8px 16px;background:rgba(255,80,80,0.4);border:1px solid rgba(255,100,100,0.6);border-radius:8px;color:#fff;cursor:pointer;font-family:inherit;">清空</button>
      </div>
      <div class="config-row config-data-actions">
        <label>数据备份</label>
        <div>
          <button id="cfg-export" type="button">导出 JSON</button>
          <button id="cfg-import" type="button">导入 JSON</button>
          <input id="cfg-import-file" type="file" accept="application/json,.json" hidden>
        </div>
      </div>
      <div class="config-row"><label style="color:rgba(255,200,220,0.6);">已通关周目数</label><span style="color:#ffb8c8;">${state.playCount}</span></div>
      <div class="config-account-section" id="cfg-account"></div>
    `;
    const ts = document.getElementById("cfg-textspeed");
    const tsVal = document.getElementById("cfg-textspeed-val");
    ts.oninput = () => { tsVal.textContent = ts.value + "ms"; Saves.updateSetting("textSpeed", parseInt(ts.value)); };
    const ad = document.getElementById("cfg-autodelay");
    const adVal = document.getElementById("cfg-autodelay-val");
    ad.oninput = () => { adVal.textContent = ad.value + "ms"; Saves.updateSetting("autoDelay", parseInt(ad.value)); };
    document.getElementById("cfg-particles").onchange = (e) => {
      Saves.updateSetting("particles", e.target.value === "true");
      if (!Saves.settings.particles) stopParticles();
      else if (state.currentBg) updateParticles(state.currentBg);
    };
    // v3.3.12：减少动效开关
    document.getElementById("cfg-reducemotion").onchange = (e) => {
      Saves.updateSetting("reduceMotion", e.target.value === "true");
      applyUiSettings();
      if (state.currentBg) updateParticles(state.currentBg);
    };
    // v3.4.50：界面模糊开关（与「减少动效」互相独立，关模糊只摘 backdrop-filter）
    // v3.4.76：三态——自动/始终开启/始终关闭；选“自动”恢复低配自动降级
    document.getElementById("cfg-blur").onchange = (e) => {
      const mode = e.target.value;
      if (mode === "auto") {
        Saves.updateSetting("blurAuto", true);
        Saves.updateSetting("blurEffects", true);
      } else {
        Saves.updateSetting("blurAuto", false);
        Saves.updateSetting("blurEffects", mode === "on");
      }
      applyUiSettings();
    };
    document.getElementById("cfg-bgm").onchange = (e) => {
      Saves.updateSetting("bgm", e.target.value === "true");
      if (Saves.settings.bgm && state.currentBg) playBgmForScene(state.currentBg);
      else stopBgm();
    };
    const sfxSlider = document.getElementById("cfg-sfxvolume");
    const sfxVal = document.getElementById("cfg-sfxvolume-val");
    sfxSlider.oninput = () => {
      const v = parseFloat(sfxSlider.value);
      sfxVal.textContent = Math.round(v * 100) + "%";
      Saves.updateSetting("sfxVolume", v);
      if (typeof setSfxVolume === "function") setSfxVolume(v);
      else if (sfxGain) sfxGain.gain.value = v;
    };
    // v3.4.32：音效试听——按钮播放信纸采样；滑杆松手也试听一次，按当下音量判断是否合适
    const sfxTestBtn = document.getElementById("cfg-sfx-test");
    if (sfxTestBtn) sfxTestBtn.onclick = () => playSfx("letter");
    sfxSlider.onchange = () => {
      if ((Saves.settings.sfxVolume ?? 0.6) > 0) playSfx("letter");
    };
    // v3.3.5：背景音乐音量滑杆（此前设置面板只有音效音量，BGM 音量无 UI）
    const bgmSlider = document.getElementById("cfg-bgmvolume");
    const bgmVal = document.getElementById("cfg-bgmvolume-val");
    bgmSlider.oninput = () => {
      const v = parseFloat(bgmSlider.value);
      bgmVal.textContent = Math.round(v * 100) + "%";
      Saves.updateSetting("bgmVolume", v);
      if (typeof setBgmVolume === "function") setBgmVolume(v);
      else {
        if (bgmGain) bgmGain.gain.value = v;
        // 真实 BGM 直接改音量（淡入过程中目标值也由 fadeBgm 每帧重读）
        if (bgmAudioEl) bgmAudioEl.volume = v;
      }
    };
    // v3.3.12：界面字号缩放滑杆
    const fontSlider = document.getElementById("cfg-fontscale");
    const fontVal = document.getElementById("cfg-fontscale-val");
    fontSlider.oninput = () => {
      const v = parseFloat(fontSlider.value);
      fontVal.textContent = Math.round(v * 100) + "%";
      Saves.updateSetting("fontScale", v);
      applyUiSettings();
    };
    document.getElementById("cfg-export").onclick = () => {
      // v3.4.40：currentSession 由引擎注入的 sessionSnapshotProvider 在 exportData 内统一附带，不再重复展开
      const backup = Saves.exportData();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `sakura-letters-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
      flashHint(backup.incompleteKeys && backup.incompleteKeys.length
        ? "备份不完整：部分本地数据无法读取"
        : "备份已导出");
    };
    const importFile = document.getElementById("cfg-import-file");
    document.getElementById("cfg-import").onclick = () => importFile.click();
    importFile.onchange = () => {
      const file = importFile.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const payload = JSON.parse(reader.result);
          if (!Saves.importData(payload)) throw new Error("invalid backup");
          state.playCount = Saves.getFlag("playCount", 0);
          state.loopCount = Saves.getFlag("loopCount", 0);
          // 会话切换由引擎注册的导入回调统一处理；这里只兜底
          if (state.inGame) {
            closeOverlay();
            backToTitle();
            flashHint("备份已导入，请点「继续游戏」恢复");
          }
        } catch (e) {
          flashHint("导入失败：备份格式无效或存储不可用");
        } finally {
          importFile.value = "";
        }
      };
      reader.readAsText(file);
    };
    document.getElementById("cfg-clear").onclick = () => {
      // v3.4.55：已登录且云端有存档时，说清楚云端那一份的去向
      const acct = typeof window.AccountUI === "object" ? window.AccountUI.state : null;
      const hasCloud = Boolean(acct && acct.me && acct.cloud);
      const tip = hasCloud
        ? "确定清空本机所有存档、图鉴、CG、关键词、合成、记忆和设置吗？此操作不可撤销。\n\n云端存档不会被删除。自动同步会随之暂停，避免新开局的空存档把它覆盖掉。"
        : "确定清空所有存档、图鉴、CG、关键词、合成、记忆和设置吗？此操作不可撤销。";
      if (confirm(tip)) {
        if (!Saves.clearAll()) {
          flashHint("清空失败：浏览器存储不可用");
          return;
        }
        state.playCount = 0;
        state.visitedNodes = {};
        state.loopCount = 0;
        state.variables = createDefaultVariables();
        // v3.4.55：通知账号模块暂停自动同步——此前清空后自动同步照常工作，
        // 重新开局的第一次自动存档就把空状态推上了云端，原云端存档被覆盖
        const paused = typeof window.AccountUI?.onLocalCleared === "function";
        if (paused) window.AccountUI.onLocalCleared();
        flashHint(hasCloud ? "已清空本机存档；自动同步已暂停，云端存档未动" : "已清空");
        closeOverlay();
      }
    };
    // 账号与云存档：可选增强；未部署账号服务时只显示离线提示，不影响本地存档。
    if (window.AccountUI && typeof window.AccountUI.mount === "function") {
      window.AccountUI.mount(document.getElementById("cfg-account"));
    }
  }

  function renderHistory() {
    const letters = Saves.getLetters();
    const echoes = Object.entries(letters)
      .filter(([id]) => String(id).startsWith("echo:"))
      .map(([id, rec]) => ({ id, answers: rec.answers || rec, ts: rec.ts }));
    const tabs = `<div style="display:flex;gap:8px;margin-bottom:12px;">
      <button data-tab="dialog" style="flex:1;padding:8px;background:${historyTab === "dialog" ? "rgba(180,80,120,0.7)" : "rgba(255,255,255,0.08)"};border:1px solid rgba(255,200,220,0.3);border-radius:8px;color:#ffd8e4;cursor:pointer;font-family:inherit;">对话</button>
      <button data-tab="echo" style="flex:1;padding:8px;background:${historyTab === "echo" ? "rgba(180,80,120,0.7)" : "rgba(255,255,255,0.08)"};border:1px solid rgba(255,200,220,0.3);border-radius:8px;color:#ffd8e4;cursor:pointer;font-family:inherit;">回响${echoes.length ? ` (${echoes.length})` : ""}</button>
    </div>`;

    if (historyTab === "echo") {
      if (!echoes.length) {
        el.overlayBody.innerHTML = tabs + '<div style="text-align:center;color:rgba(255,255,255,0.4);padding:40px;">还没有留下选择——你的每一次回答，都会在这里留下回响</div>';
      } else {
        el.overlayBody.innerHTML = tabs + echoes.slice().sort((a, b) => b.ts - a.ts).map((l) => {
          const nodeId = String(l.id).slice(5);
          const node = SCRIPT[nodeId];
          const where = node ? (node.text || "").slice(0, 24) + "…" : nodeId;
          // v3.4.4：自由回信（answers.content）与选择回响（answers.text）都入列
          const what = (l.answers && (l.answers.text || l.answers.content)) || JSON.stringify(l.answers || "");
          return `<div class="history-entry">
            <div class="h-speaker">你的选择 · ${escapeHtml(where)}</div>
            <div class="h-text">${escapeHtml(what)}</div>
          </div>`;
        }).join("");
      }
      el.overlayBody.querySelectorAll("button[data-tab]").forEach((b) => {
        b.onclick = () => { historyTab = b.dataset.tab; renderHistory(); };
      });
      return;
    }

    if (!state.history.length) {
      el.overlayBody.innerHTML = tabs + '<div style="text-align:center;color:rgba(255,255,255,0.4);padding:40px;">暂无历史记录</div>';
    } else {
      el.overlayBody.innerHTML = tabs + state.history.slice().reverse().map((h) =>
        `<div class="history-entry">
          <div class="h-speaker">${escapeHtml(h.speaker)}</div>
          <div class="h-text">${escapeHtml(h.text)}</div>
        </div>`
      ).join("");
    }
    el.overlayBody.querySelectorAll("button[data-tab]").forEach((b) => {
      b.onclick = () => { historyTab = b.dataset.tab; renderHistory(); };
    });
  }

  function renderStats() {
    const totalNodes = Object.keys(SCRIPT).length;
    const visited = Object.keys(state.visitedNodes).length;
    const endingsGot = ENDINGS.filter((e) => Saves.isEndingUnlocked(e.id)).length;
    const cgGot = Saves.getCGs().length;
    const kwGot = Saves.getKeywords().length;
    const composedGot = Saves.getComposed().length;
    const memGot = Saves.getMemories().length;
    const totalKw = Object.keys(KEYWORDS).length;
    const totalRecipes = (window.COMPOSE_RECIPES || []).length;
    const playMs = Saves.getStats().playMs + (state.inGame ? Math.max(0, Date.now() - playTickAt) : 0);
    const fmtMs = (ms) => {
      const min = Math.floor(ms / 60000);
      const h = Math.floor(min / 60);
      return h > 0 ? `${h} 时 ${min % 60} 分` : `${min} 分`;
    };
    const rows = [
      ["剧情进度", `${visited} / ${totalNodes}`, totalNodes ? visited / totalNodes : null],
      ["结局收集", `${endingsGot} / ${ENDINGS.length}`, ENDINGS.length ? endingsGot / ENDINGS.length : null],
      ["CG 收集", `${cgGot} / ${CGS.length}`, CGS.length ? cgGot / CGS.length : null],
      ["关键词", `${kwGot} / ${totalKw}`, totalKw ? kwGot / totalKw : null],
      ["合成回忆", `${composedGot} / ${totalRecipes}`, totalRecipes ? composedGot / totalRecipes : null],
      ["记忆片段", `${memGot} 条`, null],
      ["游玩周目", `第 ${state.playCount || 1} 周目`, null],
      ["累计时长", fmtMs(playMs), null],
    ];
    el.overlayBody.innerHTML = rows.map(([label, val, pct]) => `
      <div style="margin-bottom:12px;padding:14px 18px;background:linear-gradient(135deg, rgba(80,40,100,0.22), rgba(40,30,60,0.35));border:1px solid rgba(255,200,220,0.25);border-radius:12px;">
        <div style="display:flex;justify-content:space-between;align-items:baseline;">
          <span style="font-size:14px;color:#ffd8e4;letter-spacing:3px;">${label}</span>
          <span style="font-size:14px;color:#ffb8c8;">${val}</span>
        </div>
        ${pct === null ? "" : `<div style="height:8px;margin-top:8px;background:rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;">
          <div style="height:100%;width:${Math.round(pct * 100)}%;background:linear-gradient(90deg,#ffb8c8,#c8a8e0);border-radius:4px;"></div>
        </div>`}
      </div>`).join("");
  }

  function renderGallery() {
    // 收集进度（v3.3.1）：已解锁结局 / 总结局，让玩家看到收集缺口
    const unlockedCount = ENDINGS.filter((e) => Saves.isEndingUnlocked(e.id)).length;
    const progressBar = `<div style="margin-bottom:16px;padding:14px 18px;background:linear-gradient(135deg, rgba(80,40,100,0.22), rgba(40,30,60,0.35));border:1px solid rgba(255,200,220,0.25);border-radius:12px;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">
        <span style="font-size:14px;color:#ffd8e4;letter-spacing:3px;">✦ 结局收集</span>
        <span style="font-size:13px;color:#ffb8c8;">${unlockedCount} / ${ENDINGS.length}</span>
      </div>
      <div style="height:8px;background:rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;">
        <div style="height:100%;width:${Math.round((unlockedCount / ENDINGS.length) * 100)}%;background:linear-gradient(90deg,#ffb8c8,#c8a8e0);border-radius:4px;"></div>
      </div>
    </div>`;
    el.overlayBody.innerHTML = progressBar + `<div class="gallery-grid">` + ENDINGS.map((e) => {
      const unlocked = Saves.isEndingUnlocked(e.id);
      return `<div class="gallery-card ${unlocked ? "unlocked" : "locked"}">
        <div class="g-type">${e.type} · ${e.heroine}</div>
        <div class="g-title">${unlocked ? e.title : "？？？？"}</div>
        <div class="g-desc">${unlocked ? e.desc : "尚未解锁"}</div>
        ${unlocked && e.note ? `<div style="margin-top:6px;font-size:11px;line-height:1.6;color:rgba(255,216,228,0.55);">${escapeHtml(e.note)}</div>` : ""}
      </div>`;
    }).join("") + "</div>";
  }

  function renderAbout() {
    el.overlayBody.innerHTML = `
      <div style="text-align:center;padding:30px 10px;line-height:2;">
        <h2 style="font-size:36px;letter-spacing:8px;background:linear-gradient(180deg,#ffe8f0,#ffb8c8);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;margin-bottom:10px;">樱时信笺</h2>
        <p style="color:rgba(255,200,220,0.6);letter-spacing:4px;margin-bottom:20px;">Sakura · Letters</p>
        <p style="color:#e8e0d0;">v${GAME_VERSION} · Demo</p>
        <details style="margin-top:10px;text-align:left;max-width:420px;margin-left:auto;margin-right:auto;">
          <summary style="cursor:pointer;color:rgba(255,200,220,0.6);font-size:12px;letter-spacing:2px;">版本更新</summary>
          <div style="margin-top:8px;font-size:11.5px;line-height:1.9;color:rgba(255,240,244,0.75);">
            ${(GAME_CHANGELOG || []).map((c) => `<div><span style="color:#ffd88a;">v${c.ver}</span> — ${escapeHtml(c.note)}</div>`).join("")}
          </div>
        </details>
        <p style="color:rgba(255,255,255,0.6);margin-top:20px;">在樱花开落的季节，写下属于你的回信。</p>
        <p style="color:rgba(255,255,255,0.4);margin-top:30px;font-size:13px;">视觉小说 / 校园青春<br>3 位女主 + 学姐线 · 12 个结局 + 1 篇后日谈<br>多种互动玩法 · CG 图鉴 · 关键词收集<br>★ 时间循环 · 关键词合成 · 真实书写信件 · 视角切换<br>★ 环境线索探索 · 收件箱 · 朋友圈动态 · 梦境碎片 · 涂鸦系统 · 性格画像<br>多周目彩蛋 · 流程图 · BGM<br>建议在桌面浏览器全屏体验</p>
        <p style="margin-top:26px;">
          <a href="mailto:hqlak47@gmail.com?subject=%E3%80%8A%E6%A8%B1%E6%97%B6%E4%BF%A1%E7%AE%80%E3%80%8B%E5%8F%8D%E9%A6%88"
             style="display:inline-block;padding:8px 22px;border:1px solid rgba(255,200,220,0.4);border-radius:20px;
                    color:#ffd8e4;text-decoration:none;font-size:13px;letter-spacing:2px;background:rgba(180,80,120,0.15);">
            ✉ 反馈建议 · 邮件直达
          </a>
        </p>
        ${state.loopCount > 0 ? `<p style="color:#c8a8e0;margin-top:20px;">⟲ 当前处于第 ${state.loopCount} 次循环</p>` : ""}
        ${state.playCount >= 1 ? `<p style="color:#ffd88a;margin-top:6px;">已打破循环 ${state.playCount} 次。彩蛋已开启 ♪</p>` : ""}
        <p style="color:rgba(255,200,220,0.55);margin-top:16px;font-size:12px;">反馈与问题：请使用上方邮件入口（附标题页右下角的版本号）</p><p style="color:rgba(255,255,255,0.35);margin-top:22px;font-size:12px;line-height:1.9;">
          BGM：Patrick de Arteaga ·
          <a href="https://patrickdearteaga.com" target="_blank" rel="noopener" style="color:#ffb8c8;">patrickdearteaga.com</a>
          （CC BY 4.0）<br>
          音效：Kenney Interface Sounds（CC0）· OpenGameArt 作者
          <a href="https://opengameart.org/users/voltiment555" target="_blank" rel="noopener" style="color:#ffb8c8;">Voltiment555</a> /
          <a href="https://opengameart.org/users/luckius" target="_blank" rel="noopener" style="color:#ffb8c8;">Luckius</a> /
          <a href="https://opengameart.org/users/pwl" target="_blank" rel="noopener" style="color:#ffb8c8;">PWL</a> /
          <a href="https://opengameart.org/users/kresiek-the-furry" target="_blank" rel="noopener" style="color:#ffb8c8;">Kresiek The Furry</a> /
          <a href="https://opengameart.org/users/syncopika" target="_blank" rel="noopener" style="color:#ffb8c8;">syncopika</a>
          （CC0）<br>字体：Noto Serif SC（SIL OFL 1.1）<br>
          AI 辅助：部分 CG / 立绘由智谱 CogView-3-Flash 生成，经人工筛选、LaMa 去水印与 rembg 抠图处理
        </p>
      </div>
      ${renderPersonalityCard()}
    `;
  }

  function renderKeywords() {
    const unlocked = Saves.getKeywords();
    const composed = Saves.getComposed();
    const memoryList = Saves.getMemories().slice()
      .sort((a, b) => (b.ts || 0) - (a.ts || 0));   // v3.3.28：按获得时间倒序
    const allAvailable = unlocked.concat(composed); // 合成产物也可作为新合成原料
    const recipes = (window.COMPOSE_RECIPES || []).filter(r => allAvailable.includes(r.a) && allAvailable.includes(r.b));

    // 收集进度（v3.3.1）：关键词 / 合成配方 / 记忆片段
    const kwTotal = Object.keys(KEYWORDS).length;
    const recipeTotal = (window.COMPOSE_RECIPES || []).length;
    const progressBar = `<div style="margin-bottom:16px;padding:14px 18px;background:linear-gradient(135deg, rgba(80,40,100,0.22), rgba(40,30,60,0.35));border:1px solid rgba(255,200,220,0.25);border-radius:12px;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">
        <span style="font-size:14px;color:#ffd8e4;letter-spacing:3px;">✦ 收集进度</span>
        <span style="font-size:13px;color:#ffb8c8;">关键词 ${unlocked.length}/${kwTotal} · 合成 ${composed.length}/${recipeTotal} · 记忆 ${memoryList.length} 段</span>
      </div>
      <div style="height:8px;background:rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;">
        <div style="height:100%;width:${Math.round(((unlocked.length + composed.length) / (kwTotal + recipeTotal)) * 100)}%;background:linear-gradient(90deg,#ffb8c8,#c8a8e0);border-radius:4px;"></div>
      </div>
    </div>`;

    let html = progressBar;

    // 合成台
    if (recipes.length > 0) {
      html += `<div style="margin-bottom:24px;padding:18px;background:linear-gradient(135deg, rgba(80,40,100,0.25), rgba(40,30,60,0.4));border:1px solid rgba(255,200,220,0.3);border-radius:14px;">
        <div style="font-size:16px;color:#ffd8e4;letter-spacing:4px;margin-bottom:14px;">✦ 关键词合成台</div>
        <div style="font-size:12px;color:rgba(255,200,220,0.6);margin-bottom:16px;letter-spacing:1px;">将两个关键词融合，得到新的概念。合成产物可作为隐藏对话选项。</div>
        <div class="compose-list" style="display:flex;flex-direction:column;gap:10px;">`;
      recipes.forEach(r => {
        const isComposed = composed.includes(r.result);
        html += `<div class="compose-item" style="display:flex;align-items:center;gap:14px;padding:10px 14px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,200,220,0.15);border-radius:10px;">
          <span style="padding:4px 12px;background:rgba(168,197,232,0.2);border-radius:6px;color:#a8c5e8;font-size:13px;">${r.a}</span>
          <span style="color:rgba(255,200,220,0.5);">＋</span>
          <span style="padding:4px 12px;background:rgba(240,184,120,0.2);border-radius:6px;color:#f0b878;font-size:13px;">${r.b}</span>
          <span style="color:rgba(255,200,220,0.5);">→</span>
          <span style="padding:4px 12px;background:${isComposed ? 'rgba(255,216,138,0.25)' : 'rgba(255,255,255,0.06)'};border-radius:6px;color:${isComposed ? '#ffd88a' : 'rgba(255,255,255,0.5)'};font-size:13px;font-weight:600;">${isComposed ? r.resultName : '？？？？'}</span>
          ${isComposed ? '<span style="font-size:11px;color:rgba(255,200,220,0.4);letter-spacing:2px;">已合成</span>' : `<button class="compose-btn" data-a="${r.a}" data-b="${r.b}" data-result="${r.result}" data-result-name="${r.resultName}" style="padding:6px 14px;background:rgba(180,80,120,0.4);border:1px solid rgba(255,200,220,0.5);border-radius:6px;color:#ffd8e4;cursor:pointer;font-family:inherit;font-size:12px;letter-spacing:2px;">合成</button>`}
        </div>`;
      });
      html += `</div></div>`;
    }

    // 已合成产物
    if (composed.length > 0) {
      html += `<div style="margin-bottom:24px;">
        <div style="font-size:14px;color:#ffd88a;letter-spacing:4px;margin-bottom:12px;">✦ 已合成概念</div>
        <div class="gallery-grid">`;
      composed.forEach(c => {
        const recipe = (window.COMPOSE_RECIPES || []).find(r => r.result === c);
        const name = recipe ? recipe.resultName : c;
        const desc = recipe ? recipe.desc : "未知的概念。";
        html += `<div class="gallery-card unlocked" style="background:linear-gradient(135deg, rgba(255,216,138,0.18), rgba(216,144,90,0.18));border-color:rgba(255,220,150,0.5);">
          <div class="g-type" style="color:#ffd88a;">合成概念</div>
          <div class="g-title" style="color:#ffe8c0;">${escapeHtml(name)}</div>
          <div class="g-desc">${escapeHtml(desc)}</div>
        </div>`;
      });
      html += `</div></div>`;
    }

    // 记忆片段
    const memories = Saves.getMemories();
    if (memories.length > 0) {
      html += `<div style="margin-bottom:24px;">
        <div style="font-size:14px;color:#c8a8e0;letter-spacing:4px;margin-bottom:12px;">✦ 记忆片段（循环保留）</div>
        <div class="gallery-grid">`;
      memories.forEach(m => {
        html += `<div class="gallery-card unlocked" style="background:linear-gradient(135deg, rgba(200,168,224,0.18), rgba(140,100,180,0.18));border-color:rgba(200,168,224,0.5);">
          <div class="g-type" style="color:#c8a8e0;">记忆</div>
          <div class="g-title" style="color:#e8d8f0;">${escapeHtml(m.title || m.id)}</div>
          <div class="g-desc">${escapeHtml(m.text.slice(0, 50))}${m.text.length > 50 ? '…' : ''}</div>
        </div>`;
      });
      html += `</div></div>`;
    }

    // 关键词列表
    html += `<div style="font-size:14px;color:#ffd8e4;letter-spacing:4px;margin-bottom:12px;">✦ 已发现关键词</div><div class="gallery-grid">`;
    const RARITY_LABEL = { normal: "", rare: "稀有", hidden: "隐藏" };
    const RARITY_COLOR = { normal: "rgba(255,255,255,0.35)", rare: "#c8a8e0", hidden: "#ffd88a" };
    html += Object.entries(KEYWORDS).map(([kw, def]) => {
      const desc = typeof def === "string" ? def : def.desc;       // 兼容旧字符串格式
      const rarity = typeof def === "string" ? "normal" : (def.rarity || "normal");
      const isUnlocked = unlocked.includes(kw);
      const tag = RARITY_LABEL[rarity] ? `<span style="font-size:10px;color:${RARITY_COLOR[rarity]};border:1px solid ${RARITY_COLOR[rarity]};border-radius:4px;padding:1px 5px;margin-left:6px;">${RARITY_LABEL[rarity]}</span>` : "";
      return `<div class="gallery-card ${isUnlocked ? "unlocked" : "locked"}">
        <div class="g-type">关键词${tag}</div>
        <div class="g-title">${isUnlocked ? kw : "？？？？"}</div>
        <div class="g-desc">${isUnlocked ? escapeHtml(desc) : "尚未发现"}</div>
      </div>`;
    }).join("");
    html += "</div>";

    el.overlayBody.innerHTML = html;

    // 绑定合成按钮
    el.overlayBody.querySelectorAll(".compose-btn").forEach(btn => {
      btn.onclick = () => {
        const a = btn.dataset.a, b = btn.dataset.b;
        const result = btn.dataset.result, resultName = btn.dataset.resultName;
        if (Saves.composeKeyword(a, b, result)) {
          flashHint(`✦ 合成成功：${resultName}`);
          // 合成回忆（v2.9.6）：合成产物解锁时写入记忆图鉴，让合成不只是真结局门票
          const memory = window.COMPOSED_MEMORIES?.[result];
          if (memory && !Saves.isMemoryUnlocked(memory.id)) {
            Saves.saveMemory(memory.id, memory.text, memory.title);
            flashHint(`✦ 合成回忆：${memory.title}`);
            playSfx("memory");
          }
          renderKeywords();
        }
      };
    });
  }

  function renderCGGallery() {
    // 收集进度（v3.3.1）：已解锁 CG / 总 CG
    const unlockedCount = CGS.filter((cg) => Saves.isCGUnlocked(cg.id)).length;
    const progressBar = `<div style="margin-bottom:16px;padding:14px 18px;background:linear-gradient(135deg, rgba(80,40,100,0.22), rgba(40,30,60,0.35));border:1px solid rgba(255,200,220,0.25);border-radius:12px;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">
        <span style="font-size:14px;color:#ffd8e4;letter-spacing:3px;">✦ CG 收集</span>
        <span style="font-size:13px;color:#ffb8c8;">${unlockedCount} / ${CGS.length}</span>
      </div>
      <div style="height:8px;background:rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;">
        <div style="height:100%;width:${Math.round((unlockedCount / CGS.length) * 100)}%;background:linear-gradient(90deg,#ffb8c8,#c8a8e0);border-radius:4px;"></div>
      </div>
    </div>`;
    el.overlayBody.innerHTML = progressBar + `<div class="cg-grid">` + CGS.map((cg) => {
      const unlocked = Saves.isCGUnlocked(cg.id);
      return `<div class="cg-card ${unlocked ? "unlocked" : "locked"}"${unlocked ? ` data-cg="${cg.id}"` : ""}>
        ${unlocked ? cgArt(cg) : `<div class="cg-locked-placeholder"><div>？？？</div><div style="font-size:11px;color:rgba(255,255,255,0.4);margin-top:8px;">${cg.heroine}</div></div>`}
        <div class="cg-info">
          <div class="cg-title">${unlocked ? cg.title : "未解锁"}</div>
          <div class="cg-heroine">${cg.heroine}</div>
        </div>
      </div>`;
    }).join("") + "</div>";
    // v3.3.11：点击已解锁 CG 打开大图查看器
    el.overlayBody.querySelectorAll("[data-cg]").forEach((card) => {
      card.style.cursor = "pointer";
      card.onclick = () => { closeOverlay(); openCgViewer(card.dataset.cg); };
    });
  }

  function renderFlowchart() {
    const groups = [
      { title: "序章 · 第 1 日", nodes: ["prologue_1", "prologue_8", "prologue_19", "prologue_25", "prologue_32"] },
      { title: "共通线 · 第 2-5 日", nodes: ["common_day2_morning", "day2_choice", "d2_senior_easter", "d2_noon", "common_day3_morning", "d3_choice", "d3_xiazhi_minigame", "d3_noon", "common_day4_morning", "d4_choice", "d4_shiyu_minigame", "d4_sunian_minigame", "d4_noon", "common_day5_morning", "d5_route_check"] },
      { title: "林诗雨线", nodes: ["route_shiyu_1", "sy_9", "sy_minigame", "sy_choice_1", "sy_ending_good", "sy_ending_normal", "sy_ending_bad"] },
      { title: "夏织线", nodes: ["route_xiazhi_1", "xz_9", "xz_minigame", "xz_choice_1", "xz_ending_good", "xz_ending_normal", "xz_ending_bad"] },
      { title: "苏念线", nodes: ["route_sunian_1", "sn_9", "sn_minigame", "sn_choice_1", "sn_ending_good", "sn_ending_normal", "sn_ending_bad"] },
      { title: "学姐线", nodes: ["route_senior_1", "senior_3", "senior_6", "senior_10", "senior_11", "senior_12", "senior_14", "senior_ending"] },
      { title: "真结局", nodes: ["true_end_entry", "true_choice", "true_ending"] },
      { title: "后日谈", nodes: ["afterword_entry", "afterword_postcard", "afterword_reply", "afterword_timeline", "afterword_autumn", "afterword_mailbox_reply", "afterword_mailbox_rules", "afterword_mailbox_triage", "afterword_wall", "afterword_wall_reflection", "afterword_proofread", "afterword_proofread_clean", "afterword_proofread_recheck", "afterword_ending"] },
    ];
    el.overlayBody.innerHTML = groups.map(g => {
      return `<div class="flow-group">
        <div class="flow-group-title">${g.title}</div>
        <div class="flow-nodes">${g.nodes.map(nid => {
          const node = SCRIPT[nid];
          if (!node) return "";
          const visited = state.visitedNodes[nid] > 0;
          const isEnding = node.ending;
          const text = node.ending ? node.ending.title : (node.choice ? "选择" : (node.text || "").slice(0, 16) + "…");
          return `<div class="flow-node ${visited ? "visited" : ""} ${isEnding ? "ending" : ""}" title="${escapeHtml(node.text || "")}">
            ${visited ? "" : "🔒"}${escapeHtml(text)}
          </div>`;
        }).join("")}</div>
      </div>`;
    }).join("") + `<div style="text-align:center;color:rgba(255,255,255,0.4);padding:20px;font-size:12px;">已访问节点：${Object.keys(state.visitedNodes).length}</div>`;
  }

  function renderPersonalityCard() {
    const prof = Saves.getPersonalityProfile();
    const p = prof.dims;
    // v3.3.4：维度中文名统一取自 Saves.personalityLabels（覆盖全部 8 维），
    // 此前仅 4 维映射，careful/patient/calm/creative 会直接显示英文键名
    const labels = Saves.personalityLabels();
    let bars = "";
    for (const dim in p) {
      const v = p[dim];
      const label = labels[dim] ? `${labels[dim][0]}/${labels[dim][1]}` : dim;
      const pct = Math.min(50, Math.abs(v) * 10);
      const left = v >= 0 ? 50 : 50 - pct;
      bars += `<div class="p-bar">
        <span style="width:48px;">${label}</span>
        <div class="p-bar-track"><div class="p-bar-fill" style="left:${left}%;width:${pct}%;"></div></div>
        <span style="width:30px;text-align:right;">${v > 0 ? "+" : ""}${v}</span>
      </div>`;
    }
    return `<div class="personality-card">
      <div style="font-size:14px;color:#ffd88a;letter-spacing:4px;">✦ 性格画像</div>
      <div class="personality-tags">${prof.tags.map(t => `<span class="p-tag">${t}</span>`).join("")}</div>
      ${bars}
    </div>`;
  }

  function renderInbox() {
    const list = Saves.getInbox().slice().reverse();
    if (!list.length) {
      el.overlayBody.innerHTML = '<div style="text-align:center;color:rgba(255,255,255,0.4);padding:60px 10px;letter-spacing:3px;">收件箱是空的</div>';
      return;
    }
    const html = '<div class="inbox-list">' + list.map(m => {
      const ch = CHARACTERS[m.char] || { name: m.from || "未知", color: "#d8d8d8" };
      const avatar = m.char ? (ch.name?.slice(0,1) || "？") : "✉";
      const preview = (m.body || "").slice(0, 40);
      let tags = "";
      if (m.expired && m.replied === null) tags = `<span class="inbox-tag expired">超时</span>`;
      else if (m.replied !== null) tags = `<span class="inbox-tag replied">已回复</span>`;
      else if (!m.read) tags = `<span class="inbox-tag unread">未读</span>`;
      return `<div class="inbox-msg ${!m.read ? 'unread' : ''} ${m.expired && m.replied === null ? 'expired' : ''}" data-id="${escapeHtml(m.id)}">
        <div class="inbox-avatar" style="background:${ch.color};color:#1a1020;">${escapeHtml(avatar)}</div>
        <div class="inbox-body">
          <div class="inbox-from">${tags}${escapeHtml(ch.name)}</div>
          <div class="inbox-preview">${escapeHtml(preview || m.title || "（无内容）")}</div>
          <div class="inbox-meta">${m.title ? escapeHtml(m.title) + " · " : ""}${Saves.formatTime(m.ts)}</div>
        </div>
      </div>`;
    }).join("") + '</div>';
    el.overlayBody.innerHTML = html;
    el.overlayBody.querySelectorAll(".inbox-msg").forEach(node => {
      node.onclick = () => {
        const id = node.dataset.id;
        const msg = Saves.getInbox().find(x => x.id === id);
        if (!msg) return;
        Saves.markInboxRead(id);
        updateInboxBadge();
        showInboxReply(msg);
      };
    });
  }

  function showInboxReply(msg) {
    let layer = document.getElementById("inbox-reply-layer");
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "inbox-reply-layer";
      layer.className = "inbox-reply-layer";
      document.getElementById("game").appendChild(layer);
    }
    layer.innerHTML = "";
    const ch = CHARACTERS[msg.char] || { name: msg.from || "未知", color: "#d8d8d8" };
    const card = document.createElement("div");
    card.className = "inbox-reply-card";
    card.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:18px;">
        <div class="inbox-avatar" style="background:${ch.color};color:#1a1020;width:42px;height:42px;">${escapeHtml(ch.name.slice(0,1))}</div>
        <div>
          <div style="font-size:15px;letter-spacing:3px;color:#ffd8e4;">${escapeHtml(ch.name)}</div>
          ${msg.title ? `<div style="font-size:12px;color:rgba(255,200,220,0.5);letter-spacing:2px;">${escapeHtml(msg.title)}</div>` : ""}
        </div>
      </div>
      <div style="font-size:14px;line-height:2;color:rgba(255,240,248,0.9);letter-spacing:1px;margin-bottom:18px;white-space:pre-wrap;">${escapeHtml(msg.body || "")}</div>
    `;
    layer.appendChild(card);

    // v3.3.6：限时消息倒计时持久化——首次打开记录时间戳；若离线期间已超时，
    // 打开即判定过期（此前每次打开都从满值倒计时，反复开关可无限续命）
    if (msg.replied === null && !msg.expired && msg.deadline) {
      const openedAt = Saves.markInboxOpened(msg.id);
      if (openedAt && Date.now() - openedAt >= msg.deadline) Saves.markInboxExpired(msg.id);
      msg = Saves.getInbox().find((x) => x.id === msg.id) || msg;
    }

    const isExpired = msg.expired && msg.replied === null;
    const isReplied = msg.replied !== null;

    if (isReplied) {
      const replyShow = document.createElement("div");
      replyShow.style.cssText = "margin-top:8px;padding:12px;background:rgba(120,200,140,0.12);border-left:3px solid rgba(150,220,170,0.5);border-radius:6px;font-size:13px;color:#c8f0d0;line-height:1.8;letter-spacing:1px;";
      replyShow.innerHTML = `<b style="color:#a8d8b8;">你的回复：</b><br>${escapeHtml(typeof msg.replied === "string" ? msg.replied : "（已选择）")}`;
      card.appendChild(replyShow);
      const close = document.createElement("button");
      close.textContent = "关闭";
      close.className = "choice-btn";
      close.style.cssText = "margin-top:18px;display:block;margin-left:auto;padding:8px 22px;background:rgba(60,40,80,0.6);border:1px solid rgba(255,200,220,0.4);color:#ffd8e4;border-radius:8px;cursor:pointer;letter-spacing:3px;";
      close.onclick = () => layer.remove();
      card.appendChild(close);
    } else if (isExpired) {
      const note = document.createElement("div");
      note.style.cssText = "margin-top:8px;padding:12px;background:rgba(120,120,140,0.12);border-left:3px solid rgba(150,150,170,0.5);border-radius:6px;font-size:13px;color:#c0c0c0;line-height:1.8;";
      note.textContent = "未在限时内回复。消息已过期。";
      card.appendChild(note);
      const close = document.createElement("button");
      close.textContent = "关闭";
      close.className = "choice-btn";
      close.style.cssText = "margin-top:18px;display:block;margin-left:auto;padding:8px 22px;background:rgba(60,40,80,0.6);border:1px solid rgba(255,200,220,0.4);color:#ffd8e4;border-radius:8px;cursor:pointer;letter-spacing:3px;";
      close.onclick = () => layer.remove();
      card.appendChild(close);
    } else {
      // 限时倒计时（v3.3.6：按首次打开时间推算剩余，反复开关不再重置）
      let remaining = Math.max(0, (msg.deadline || 0) - (Date.now() - (msg.openedAt || Date.now())));
      const countdown = document.createElement("div");
      countdown.className = "inbox-countdown";
      card.appendChild(countdown);
      function updateCountdown() {
        const s = Math.max(0, Math.floor(remaining / 1000));
        countdown.textContent = `⏳ 倒计时 ${s}s`;
        countdown.classList.toggle("warn", s <= 10);
      }
      updateCountdown();
      const timer = setInterval(() => {
        remaining -= 1000;
        if (remaining <= 0) {
          clearInterval(timer);
          Saves.markInboxExpired(msg.id);
          layer.remove();
          flashHint("消息超时未回复");
        } else updateCountdown();
      }, 1000);
      card._countdownTimer = timer;
      // 卸载时清理
      const origRemove = layer.remove.bind(layer);
      layer.remove = function() { clearInterval(timer); origRemove(); };

      // 回复区
      const replyArea = document.createElement("div");
      replyArea.style.cssText = "margin-top:14px;display:flex;flex-direction:column;gap:10px;";
      card.appendChild(replyArea);

      if (msg.type === "free") {
        const ta = document.createElement("textarea");
        ta.placeholder = msg.hint || "在此写下你想说的话…";
        ta.style.cssText = "width:100%;height:100px;padding:14px;background:rgba(20,15,30,0.85);border:1px solid rgba(255,200,220,0.3);border-radius:10px;color:#ffe8f0;font-family:inherit;font-size:14px;line-height:1.8;resize:none;";
        ta.maxLength = 160;
        replyArea.appendChild(ta);
        const send = document.createElement("button");
        send.textContent = "✉ 寄出";
        send.className = "choice-btn";
        send.style.cssText = "padding:10px 22px;background:linear-gradient(135deg,rgba(180,80,120,0.5),rgba(140,60,160,0.5));border:1px solid rgba(255,200,220,0.5);border-radius:8px;color:#ffd8e4;letter-spacing:3px;cursor:pointer;";
        send.onclick = () => {
          const v = ta.value.trim();
          if (!v) { flashHint("不能为空"); return; }
          clearInterval(timer);
          Saves.markInboxReplied(msg.id, v);
          // 关键词检测
          const matched = (msg.matchings || []).filter(m => m.keywords.some(kw => v.includes(kw)));
          if (matched.length > 0 && matched[0].add) applyAdd(matched[0].add);
          if (matched.length > 0 && matched[0].personality) {
            for (const dim in matched[0].personality) Saves.addPersonality(dim, matched[0].personality[dim]);
          }
          // v3.3.4：inbox 记忆规范为字符串 id（与 free letter 一致）；兼容旧对象格式 { id, text }
          // 修复前错误地取 memory.id（字符串取不到 id → 回退 matched[0].id），导致 "brave" 等英文 id 混入图鉴
          if (matched.length > 0 && matched[0].memory) {
            const memId = typeof matched[0].memory === "string" ? matched[0].memory : matched[0].memory.id;
            if (memId) Saves.saveMemory(memId, v, matched[0].memoryTitle);
          }
          flashHint(matched.length > 0 ? `✦ 回复触发：${matched[0].id}` : "已寄出");
          layer.remove();
          updateHeartBar();
        };
        replyArea.appendChild(send);
      } else {
        (msg.options || []).forEach(opt => {
          const btn = document.createElement("button");
          btn.className = "choice-btn";
          btn.textContent = opt.text;
          btn.style.cssText = "padding:10px 18px;background:rgba(60,40,80,0.6);border:1px solid rgba(255,200,220,0.3);border-radius:8px;color:#ffd8e4;letter-spacing:2px;cursor:pointer;text-align:left;";
          btn.onclick = () => {
            clearInterval(timer);
            Saves.markInboxReplied(msg.id, opt.text);
            if (opt.add) { applyAdd(opt.add); updateHeartBar(); }
            if (opt.personality) {
              for (const dim in opt.personality) Saves.addPersonality(dim, opt.personality[dim]);
            }
            flashHint("已回复");
            layer.remove();
          };
          replyArea.appendChild(btn);
        });
      }
      // 稍后回复按钮
      const later = document.createElement("button");
      later.textContent = "稍后回复（保留倒计时）";
      later.style.cssText = "margin-top:4px;padding:6px 14px;background:transparent;border:none;color:rgba(255,200,220,0.5);font-size:12px;cursor:pointer;letter-spacing:2px;";
      later.onclick = () => { clearInterval(timer); layer.remove(); };
      card.appendChild(later);
    }
  }

  function renderMoments() {
    const moments = (window.MOMENTS || []);
    const published = Saves.getMoments().slice().reverse();
    if (!published.length) {
      el.overlayBody.innerHTML = '<div style="text-align:center;color:rgba(255,255,255,0.4);padding:60px 10px;letter-spacing:3px;">还没有动态</div>';
      return;
    }
    const liked = Saves.getLikedMoments();
    const allComments = Saves.getMomentComments();
    const html = '<div class="moments-list">' + published.map(pm => {
      const m = moments.find(x => x.id === pm.id);
      if (!m) return "";
      const ch = CHARACTERS[m.char] || { name: "未知", color: "#d8d8d8" };
      const isLiked = liked.includes(m.id);
      const myComments = allComments[m.id] || [];
      const commentHtml = m.comments
        ? `<div class="moment-comment-list" data-id="${m.id}">${myComments.map(c => {
            const opt = m.comments.find(o => o.value === c);
            return `<div class="moment-comment"><b>我：</b> ${escapeHtml(opt ? opt.text : c)}</div>`;
          }).join("")}</div>`
        : "";
      const commentOpts = (m.comments || []).filter(o => !myComments.includes(o.value));
      const commentBtns = commentOpts.length > 0
        ? `<div class="moment-comments" data-id="${m.id}">${commentOpts.map(o => `<span class="moment-action comment-opt" data-id="${m.id}" data-value="${escapeHtml(o.value)}" style="display:inline-block;margin-right:8px;margin-bottom:4px;font-size:12px;">${escapeHtml(o.text)}</span>`).join("")}</div>`
        : "";
      return `<div class="moment-card" data-id="${m.id}">
        <div class="moment-head">
          <div class="moment-avatar" style="background:${ch.color};color:#1a1020;">${escapeHtml(ch.name.slice(0,1))}</div>
          <div class="moment-name" style="color:${ch.color};">${escapeHtml(ch.name)}</div>
          <div class="moment-time">${Saves.formatTime(pm.ts).slice(5, 16)}</div>
        </div>
        <div class="moment-text">${escapeHtml(m.text)}</div>
        ${m.image ? `<img class="moment-image" src="${m.image}" alt="">` : ""}
        <div class="moment-actions">
          <span class="moment-action like-btn ${isLiked ? 'liked' : ''}" data-id="${m.id}">${isLiked ? '❤️' : '🤍'} ${isLiked ? '已赞' : '点赞'}</span>
          <span class="moment-action" style="color:rgba(255,200,220,0.5);">${(m.likes || 0) + (isLiked ? 1 : 0)} 人赞</span>
        </div>
        ${commentHtml}
        ${commentBtns}
      </div>`;
    }).join("") + '</div>';
    el.overlayBody.innerHTML = html;

    // 点赞
    el.overlayBody.querySelectorAll(".like-btn").forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.id;
        const nowLiked = Saves.toggleLikeMoment(id);
        if (nowLiked === null) {
          flashHint("操作失败：浏览器存储不可用");
          return;
        }
        const m = moments.find(x => x.id === id);
        if (nowLiked && m && m.likeAffection) {
          applyAdd(m.likeAffection);
          updateHeartBar();
        }
        btn.classList.toggle("liked", nowLiked);
        btn.innerHTML = nowLiked ? '❤️ 已赞' : '🤍 点赞';
        flashHint(nowLiked ? "已点赞" : "取消点赞");
      };
    });
    // 评论
    el.overlayBody.querySelectorAll(".comment-opt").forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.id;
        const value = btn.dataset.value;
        if (Saves.addMomentComment(id, value)) {
          const m = moments.find(x => x.id === id);
          const opt = m?.comments?.find(o => o.value === value);
          if (opt && opt.add) { applyAdd(opt.add); updateHeartBar(); }
          if (opt && opt.personality) {
            for (const dim in opt.personality) Saves.addPersonality(dim, opt.personality[dim]);
          }
          flashHint("已评论");
          renderMoments(); // 刷新
        }
      };
    });
  }

  function showClueTip(clue, anchor) {
    document.querySelectorAll(".clue-tip").forEach(t => t.remove());
    const tip = document.createElement("div");
    tip.className = "clue-tip";
    const titleHtml = clue.title ? `<div style="color:#ffd88a;font-size:13px;margin-bottom:6px;letter-spacing:2px;">${escapeHtml(clue.title)}</div>` : "";
    tip.innerHTML = titleHtml + escapeHtml(clue.text);
    el.clueLayer.appendChild(tip);
    // 定位到锚点附近
    const rect = anchor.getBoundingClientRect();
    const gameRect = document.getElementById("game").getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    let left = rect.left - gameRect.left + rect.width + 8;
    let top = rect.top - gameRect.top;
    if (left + tipRect.width > gameRect.width - 10) left = rect.left - gameRect.left - tipRect.width - 8;
    if (top + tipRect.height > gameRect.height - 10) top = gameRect.height - tipRect.height - 10;
    if (top < 10) top = 10;
    tip.style.left = left + "px";
    tip.style.top = top + "px";
    setTimeout(() => {
      const close = document.createElement("div");
      close.textContent = "✕ 收起";
      close.style.cssText = "margin-top:10px;text-align:right;color:rgba(255,200,220,0.6);font-size:12px;cursor:pointer;letter-spacing:2px;";
      close.onclick = (e) => { e.stopPropagation(); tip.remove(); };
      tip.appendChild(close);
    }, 100);
  }

  return {
    renderSaveSlots, renderConfig, renderHistory, renderStats, renderGallery, renderAbout, renderKeywords, renderCGGallery, renderFlowchart, renderPersonalityCard, renderInbox, showInboxReply, renderMoments, showClueTip,
  };
};

;

/* ===== js/account.js ===== */
/* ========================================
   樱时信笺 · 账号与云存档界面（js/account.js）
   设计原则：
   1) 账号是可选增强：账号服务不可用时游戏照常离线玩，只在设置页提示；
   2) 云同步整包上传 Saves.exportData()（9 个本地槽 + 图鉴/关键词/设置等），
      与现有「导出 JSON / 导入 JSON」共用同一套结构；
   3) 冲突必须由用户选择：云端覆盖本机 / 本机覆盖云端，不做静默覆盖；
   4) 所有请求同源 Cookie（HttpOnly），非 GET 带 X-Requested-With。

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
  const REQUEST_TIMEOUT = 15000;
  const UPLOAD_TIMEOUT = 30000;
  const DEBOUNCE_MS = 5000;                    // 存档变化后等多久上传
  const KEEPALIVE_MAX_BYTES = 60 * 1024;       // 带 keepalive 的请求体上限（浏览器约定约 64KB，留余量）
  // v3.4.55 可调参数（测试可经 AccountUI._tune 覆盖）
  const tune = { minUploadIntervalMs: 60000 };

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
    history: null,              // 历史版本列表（null = 未读取）
    historyKept: null,
    showHistory: false,
    pendingRevision: null,      // 待恢复到本机的历史修订号
    autoError: null,            // 最近一次自动同步失败 { code, text, at }
    dirty: false,               // 本机存档有未上传的变化
    dirtyGen: 0,                // 变化代数：每次存档写入加一，上传成功时据此判断期间有没有新变化
    uploadInFlight: false,
    lastUploadAt: 0,
    clearedLocally: false,      // 设置页点过「清空」：自动同步暂停，直到玩家上传或恢复
    restoredVersion: null,      // 刚恢复到本机的历史修订号：自动同步暂停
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
    invalid_saves: "存档格式异常，无法上传",
    save_corrupted: "云端存档损坏，请联系管理员",
    csrf_blocked: "请求被安全策略拦截，请刷新页面重试",
    json_required: "请求格式错误",
    invalid_revision: "同步版本无效，请刷新云端状态",
    no_save: "云端还没有存档",
    no_version: "没有这个历史版本",
    ack_required: "请先确认注销账号",
    internal_error: "服务器开小差了，请稍后再试",
    network: "账号服务连接失败，本地存档不受影响",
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

  async function request(path, { method = "GET", body = null, timeout = REQUEST_TIMEOUT, keepalive = false } = {}) {
    const base = apiBase();
    if (base == null) throw Object.assign(new Error("offline"), { code: "network" });
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeout) : null;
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
      throw Object.assign(new Error("network"), { code: "network" });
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
      throw err;
    }
    return data;
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[ch]));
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
  function localProgress() {
    const records = {};
    for (const key of [SAVES_KEY, AUTOSAVE_KEY, ...COLLECT_KEYS]) {
      try {
        const raw = localStorage.getItem(key);
        records[key] = raw ? JSON.parse(raw) : null;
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
    try { localStorage.removeItem(DIRTY_KEY); } catch (_) {}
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
  }

  function paintMessage() {
    if (!state.root) return;
    let box = state.root.querySelector(".acct-message");
    if (!box) {
      const wrap = document.createElement("div");
      wrap.className = "acct-message";
      state.root.appendChild(wrap);
      box = wrap;
    }
    box.className = "acct-message" + (state.message ? ` ${state.message.type}` : "");
    box.textContent = state.message ? state.message.text : "";
    box.hidden = !state.message;
  }

  function setMessage(text, type = "error") {
    state.message = text ? { type, text } : null;
    if (state.root && state.root.querySelector(".acct-message")) paintMessage();
    else render();
    if (text && type === "ok" && typeof window.flashHint === "function") window.flashHint(text);
  }

  function setBusy(busy) {
    state.busy = busy;
    render();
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
    const cloud = state.cloud;
    if (!(cloud && (!state.localMeta || cloud.revision > state.localMeta.revision))) return;
    if (localSaveInfo().count === 0) return;
    state.conflict = {
      serverRevision: cloud.revision,
      serverUpdatedAt: cloud.updatedAt,
      serverBytes: cloud.bytes,
    };
    state.autoPaused = true;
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
        state.dirty = loadDirty();
        state.view = "account";
        detectConflict();
        applyOwnerPolicy();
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
        <div class="acct-avatar">${esc((u.nickname || u.username).slice(0, 1))}</div>
        <div class="acct-id"><div class="acct-name">${esc(u.nickname || u.username)}</div><div class="acct-sub">@${esc(u.username)} · 注册于 ${esc(fmtTime(u.createdAt))}</div></div>
        <span class="acct-pill">已登录</span>
      </div>

      <div class="acct-block">
        <div class="acct-block-title">云存档</div>
        <div class="acct-kv"><span>云端版本</span><b>${cloudRev ? `rev ${cloudRev}` : "—"}</b></div>
        <div class="acct-kv"><span>云端更新时间</span><b>${esc(cloud ? fmtTime(cloud.updatedAt) : "尚无云端存档")}</b></div>
        <div class="acct-kv"><span>云端大小</span><b>${cloud ? bytesText(cloud.bytes) : "—"}</b></div>
        <div class="acct-kv"><span>本机存档</span><b>${local.count ? `${local.count} / 9 · ${esc(fmtTime(local.latestTime))}` : "还没有存档"}</b></div>
        <div class="acct-kv"><span>上次同步</span><b>${esc(lastSync)}</b></div>
        ${state.dirty ? '<div class="acct-kv"><span>待同步</span><b>本机存档有变化，尚未上传</b></div>' : ""}
        ${state.ownerMismatch ? `<div class="acct-conflict">
          <div>此浏览器上的存档属于账号 <b>${esc(state.ownerMismatch)}</b>，不是当前账号。要把它上传到 <b>${esc(u.username)}</b> 的云端吗？</div>
          <div class="acct-actions">
            <button class="acct-btn" type="button" data-acct-action="owner-adopt" ${busyAttr}>上传到当前账号</button>
            <button class="acct-btn" type="button" data-acct-action="owner-keep">留在本机，并关闭自动同步</button>
          </div>
        </div>` : ""}
        ${conflict ? `<div class="acct-conflict">
          <div>云端存档已被其它设备更新（rev ${esc(conflict.serverRevision)} · ${esc(fmtTime(conflict.serverUpdatedAt))}）。请选择保留哪一份${esc(conflictHint)}：</div>
          <div class="acct-actions">
            <button class="acct-btn danger" type="button" data-acct-action="download" ${busyAttr}>用云端覆盖本机</button>
            <button class="acct-btn" type="button" data-acct-action="upload-force" ${busyAttr}>用本机覆盖云端</button>
            <button class="acct-btn" type="button" data-acct-action="dismiss-conflict">暂不处理</button>
          </div>
        </div>` : ""}
        ${guard && !state.confirmGuard ? `<div class="acct-conflict">
          <div>${esc(guardText(guard))}</div>
          <div class="acct-actions">
            <button class="acct-btn danger" type="button" data-acct-action="download" ${busyAttr}>从云端恢复</button>
            <button class="acct-btn" type="button" data-acct-action="guard-force" ${busyAttr}>仍用本机覆盖云端</button>
            <button class="acct-btn" type="button" data-acct-action="dismiss-conflict">暂不处理</button>
          </div>
        </div>` : ""}
        ${state.confirmGuard ? `<div class="acct-conflict">
          <div>确定用本机覆盖云端？云端现在这一份会进入历史版本（可随时恢复），之后云端的内容以本机为准。</div>
          <div class="acct-actions">
            <button class="acct-btn danger" type="button" data-acct-action="guard-force-confirm" ${busyAttr}>确认覆盖</button>
            <button class="acct-btn" type="button" data-acct-action="guard-force-cancel">取消</button>
          </div>
        </div>` : ""}
        ${state.confirmDownload ? `<div class="acct-conflict">
          <div>${esc(downloadText)}</div>
          <div class="acct-actions"><button class="acct-btn danger" type="button" data-acct-action="download-confirm" ${busyAttr}>确认覆盖</button><button class="acct-btn" type="button" data-acct-action="download-cancel">取消</button></div>
        </div>` : ""}
        <div class="acct-actions">
          <button class="acct-btn primary" type="button" data-acct-action="upload" ${busyAttr}>上传到云端</button>
          <button class="acct-btn" type="button" data-acct-action="download" ${busyAttr}>从云端恢复</button>
          <button class="acct-btn" type="button" data-acct-action="refresh-cloud" ${busyAttr}>刷新云端状态</button>
          <button class="acct-btn" type="button" data-acct-action="toggle-history">${state.showHistory ? "收起历史版本" : "历史版本"}</button>
        </div>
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
      </div>

      <div class="acct-block">
        <div class="acct-block-title">密码与找回码</div>
        <form class="acct-form" data-acct-form="password">
          <label>当前密码<input name="currentPassword" type="password" required autocomplete="current-password"></label>
          <label>新密码<input name="newPassword" type="password" minlength="8" maxlength="72" required autocomplete="new-password"></label>
          <label>确认新密码<input name="confirm" type="password" minlength="8" maxlength="72" required autocomplete="new-password"></label>
          <div class="acct-actions"><button class="acct-btn" type="submit">修改密码（其它设备退出）</button></div>
        </form>
        <form class="acct-form" data-acct-form="recovery">
          <label>输入密码以重新生成找回码<input name="password" type="password" required autocomplete="current-password"></label>
          <div class="acct-actions"><button class="acct-btn" type="submit">重新生成找回码</button></div>
        </form>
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
        <div class="acct-actions">
          <button class="acct-btn" type="button" data-acct-action="export-data">导出我的账号数据</button>
          <button class="acct-btn" type="button" data-acct-action="logout">退出登录</button>
        </div>
        ${state.confirmLogout ? `<div class="acct-conflict">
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
      </div>
      <div class="acct-message" hidden></div>
    </div>`;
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
      return;
    }
    // 注册成功或找回密码后，先强制展示一次性找回码页面，确认保存后再进入账号面板。
    state.root.innerHTML = (state.me && state.view !== "registered") ? renderAccount() : renderGuest();
    paintMessage();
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
    state.dirty = loadDirty();
    state.lastUploadAt = 0;
    state.view = "account";
    await refreshSessions();
    detectConflict();
    applyOwnerPolicy();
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
      setMessage("登录成功", "ok");
    } catch (e) {
      setMessage(errText(e.code));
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
      state.cloud = null;
      state.localMeta = null;
      state.autoSync = autoSyncEnabled();
      state.recoveryCode = data.recoveryCode;
      state.dirty = loadDirty();
      state.view = "registered";
      state.authRev += 1;
      applyOwnerPolicy();
      render();
    } catch (e) {
      setMessage(errText(e.code));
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
      setMessage(errText(e.code));
    } finally { setBusy(false); }
  }

  function buildCloudPayload() {
    const payload = Saves.exportData();
    // 云端只保存存档数据，不保存当前设备的瞬时会话快照。
    delete payload.currentSession;
    delete payload.incompleteKeys;
    return payload;
  }

  // 上传成功后的统一收尾。gen 是发起上传时的变化代数：
  // 上传进行中本机又有新存档的话（代数已变），这次上传的内容里没有它，「待同步」标记必须保留。
  function afterUpload(save, gen) {
    state.cloud = save;
    state.conflict = null;
    state.guard = null;
    state.confirmGuard = null;
    state.autoPaused = false;
    state.autoError = null;
    state.clearedLocally = false;
    state.restoredVersion = null;
    if (gen === state.dirtyGen) clearDirty();
    setOwner();
    saveLocalMeta({
      revision: save.revision,
      updatedAt: save.updatedAt,
      syncedAt: new Date().toISOString(),
    });
  }

  /* 手动上传。force 只豁免「修订号冲突」；
     allowEmpty / allowShrink 是玩家在数据保护提示里明确确认后才带的放行标记。 */
  async function doUpload(force = false, { allowEmpty = false, allowShrink = false } = {}) {
    if (!state.me) return;
    // v3.4.55：本机存档属于另一个账号且玩家还没选择时，手动上传也不能绕过——
    // 必须先在「上传到当前账号 / 留在本机」里明确选一个
    if (state.ownerMismatch) {
      setMessage(`此浏览器上的存档属于账号 ${state.ownerMismatch}，请先在上方选择是否上传到当前账号`);
      return;
    }
    if (!allowEmpty && !allowShrink) {
      const blocked = localBlocked(localProgress());
      if (blocked) {
        // v3.4.55：本机没有存档、或收集进度比云端少——不能直接覆盖，先让玩家确认
        state.guard = blocked;
        state.confirmGuard = { ...blocked, force };
        state.autoPaused = true;
        render();
        setMessage(blocked.code === "empty_overwrite"
          ? "本机没有存档，不能直接覆盖云端" : "本机的收集进度比云端少，不能直接覆盖云端");
        return;
      }
    }
    const baseRevision = state.cloud ? state.cloud.revision : 0;
    const gen = state.dirtyGen;
    const payload = buildCloudPayload();
    setBusy(true); setMessage("");
    try {
      const data = await request("/api/saves", {
        method: "PUT",
        timeout: UPLOAD_TIMEOUT,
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
        state.conflict = e.data;
        state.autoPaused = true;
        render();
        setMessage("云端已被其它设备更新，请选择保留哪一份");
      } else if ((e.code === "empty_overwrite" || e.code === "progress_shrink") && e.data) {
        state.guard = normalizeGuard(e.code, e.data);
        state.autoPaused = true;
        render();
        setMessage(errText(e.code));
      } else {
        setMessage(errText(e.code));
      }
    } finally { setBusy(false); }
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
      if (!ok) throw Object.assign(new Error("invalid"), { code: "invalid_saves" });
      // 导入一成功就清「待同步」并记归属（此时本机内容 == 取回的那一份），不等后面的网络请求
      setOwner();
      clearDirty();
      state.pendingRevision = null;
      state.confirmDownload = false;
      // 云端最新修订号不因恢复历史版本而变化：本机锚点仍指向云端最新，
      // 之后的上传才不会撞修订号冲突（内容差异由数据保护来提示）
      state.cloud = revision != null ? await refreshCloud() : data.save;
      state.autoError = null;
      saveLocalMeta({
        revision: state.cloud.revision,
        updatedAt: state.cloud.updatedAt,
        syncedAt: new Date().toISOString(),
      });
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
      if (typeof window.flashHint === "function") {
        window.flashHint(revision != null
          ? `已把历史版本 rev ${revision} 恢复到本机，自动同步已暂停`
          : "云端存档已恢复，请点「继续游戏」");
      }
    } catch (e) {
      state.suppressSync = false;
      setMessage(errText(e.code));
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
      render();
      setMessage("云端状态已刷新", "ok");
    } catch (e) {
      setMessage(errText(e.code));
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
      setMessage("昵称已更新", "ok");
    } catch (e) { setMessage(errText(e.code)); }
    finally { setBusy(false); }
  }

  async function doPassword(form) {
    const fd = new FormData(form);
    const currentPassword = String(fd.get("currentPassword") || "");
    const newPassword = String(fd.get("newPassword") || "");
    const confirm = String(fd.get("confirm") || "");
    if (newPassword !== confirm) return setMessage("两次输入的密码不一致");
    setBusy(true); setMessage("");
    try {
      await request("/api/account/password", { method: "POST", body: { currentPassword, newPassword } });
      form.reset();
      await refreshSessions();
      render();
      setMessage("密码已修改，其它设备已退出", "ok");
    } catch (e) { setMessage(errText(e.code)); }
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
      setMessage("新找回码已生成，请立即保存", "ok");
    } catch (e) { setMessage(errText(e.code)); }
    finally { setBusy(false); }
  }

  async function revokeSession(id) {
    setBusy(true); setMessage("");
    try {
      await request(`/api/account/sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
      await refreshSessions();
      render();
      setMessage("该设备已退出登录", "ok");
    } catch (e) { setMessage(errText(e.code)); }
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
      link.download = `sakura-account-${state.me.username}-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("账号数据已导出", "ok");
    } catch (e) { setMessage(errText(e.code)); }
    finally { setBusy(false); }
  }

  async function doDelete(form) {
    const fd = new FormData(form);
    const password = String(fd.get("password") || "");
    if (!fd.get("ack")) return setMessage("请先勾选确认注销");
    if (!window.confirm("确定注销账号并删除云端存档？本机存档仍会保留，此操作不可撤销。")) return;
    setBusy(true); setMessage("");
    try {
      await request("/api/account", { method: "DELETE", body: { password, ack: true } });
      state.authRev += 1;
      resetAuthState();
      render();
      setMessage("账号已注销，本机存档仍保留", "ok");
    } catch (e) {
      setMessage(errText(e.code));
    } finally { setBusy(false); }
  }

  function resetAuthState() {
    clearTimeout(state.autoTimer); state.autoTimer = null;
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
      // 账号模块自己的标记一并清掉：归属、待同步、各账号的同步锚点、自动同步偏好
      try {
        for (const key of Object.keys(localStorage)) {
          if (key === OWNER_KEY || key === DIRTY_KEY || key === AUTOSYNC_KEY || key.startsWith("gayme_cloud_meta:")) {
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
     delayMs 指定等待时间（限流重试、间隔顺延时用）。 */
  function scheduleAutoUpload(delayMs = null) {
    const blocker = autoSyncBlocker();
    if (blocker === "off" || blocker === "owner" || blocker === "paused") return;
    clearTimeout(state.autoTimer);
    state.autoTimer = setTimeout(() => {
      state.autoTimer = null;
      const now = autoSyncBlocker();
      if (now === "off" || now === "owner" || now === "paused") return;
      if (now === "busy") { scheduleAutoUpload(1500); return; }   // 界面正忙，稍后再试
      // v3.4.55：两次上传之间至少间隔 tune.minUploadIntervalMs；不够就顺延到间隔期满
      const remain = tune.minUploadIntervalMs - (Date.now() - state.lastUploadAt);
      if (remain > 0) { scheduleAutoUpload(remain); return; }
      autoUpload();
    }, delayMs != null ? delayMs : DEBOUNCE_MS);
  }

  function handleAutoFailure(e) {
    if (e.code === "save_conflict" && e.data) {
      state.conflict = e.data;
      state.autoPaused = true;
      setMessage("自动同步暂停：云端已被其它设备更新，请选择保留哪一份");
      return;
    }
    if ((e.code === "empty_overwrite" || e.code === "progress_shrink") && e.data) {
      state.guard = normalizeGuard(e.code, e.data);
      state.autoPaused = true;
      setMessage("自动同步暂停：" + errText(e.code));
      return;
    }
    // v3.4.55：其余失败原先被直接吞掉——玩家以为在同步，其实早就停了。现在一律显示在面板上。
    if (e.code === "rate_limited") {
      const minutes = Math.max(1, Math.ceil(Number(e.data && e.data.retryAfter || 60) / 60));
      state.autoError = { code: e.code, text: `操作太频繁，约 ${minutes} 分钟后自动重试`, at: new Date().toISOString() };
      scheduleAutoUpload(Math.max(5, Number(e.data && e.data.retryAfter || 60)) * 1000 + 1000);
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
    if (autoSyncBlocker()) return;
    // v3.4.55：没有变化就不上传。原先每次排定都会整包上传，修订号与限流额度被白白消耗。
    if (!state.dirty) return;
    // 数据保护先行在本机判断，省一次注定被拒的请求（服务端还有同样的检查兜底）
    const blocked = localBlocked(localProgress());
    if (blocked) {
      state.guard = blocked;
      state.autoPaused = true;
      setMessage("自动同步暂停：" + errText(blocked.code));
      return;
    }
    // 先记代数再打包：打包之后发生的存档写入都不在这次上传的内容里
    const gen = state.dirtyGen;
    const payload = buildCloudPayload();
    const baseRevision = state.cloud ? state.cloud.revision : 0;
    const startedAt = Date.now();
    state.uploadInFlight = true;
    try {
      const data = await request("/api/saves", {
        method: "PUT", timeout: UPLOAD_TIMEOUT, keepalive,
        body: { data: payload, baseRevision, force: false },
      });
      afterUpload(data.save, gen);
      state.lastUploadAt = startedAt;
      // 上传期间又有新变化：接着安排下一次（会遵守最小间隔）
      if (state.dirty) scheduleAutoUpload();
    } catch (e) {
      handleAutoFailure(e);
    } finally {
      state.uploadInFlight = false;
      if (state.root && state.root.isConnected) render();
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
      const kind = form.dataset.acctForm;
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
      else if (action === "finish-register") { state.view = "account"; state.recoveryCode = null; render(); scheduleAutoUpload(); }
      else if (action === "copy-recovery") { if (state.recoveryCode) copyText(state.recoveryCode); }
      else if (action === "upload") doUpload(false);
      else if (action === "upload-force") doUpload(true);
      else if (action === "download") { state.confirmDownload = true; render(); }
      else if (action === "download-confirm") doDownload(state.pendingRevision);
      else if (action === "download-cancel") { state.confirmDownload = false; state.pendingRevision = null; render(); }
      else if (action === "dismiss-conflict") {
        state.conflict = null;
        state.guard = null;
        state.autoPaused = true;
        render();
        setMessage("已暂缓处理，自动同步保持暂停");
      }
      // v3.4.55 数据保护：仍要用本机覆盖云端 → 二次确认 → 带放行标记上传
      else if (action === "guard-force") { state.confirmGuard = { ...(state.guard || {}), force: false }; render(); }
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
        state.confirmDownload = true;
        render();
      }
      else if (action === "refresh-cloud") doRefreshCloud();
      // v3.4.55 退出登录：先让玩家选是否一并清除本机存档（公用电脑）
      else if (action === "logout") { state.confirmLogout = true; render(); }
      else if (action === "logout-cancel") { state.confirmLogout = false; render(); }
      else if (action === "logout-keep") doLogout(false);
      else if (action === "logout-clear") doLogout(true);
      else if (action === "export-data") doExport();
      else if (action === "revoke-session") revokeSession(btn.dataset.id);
      else if (action === "retry-health") { state.ready = false; state.health = "unknown"; boot(); }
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
          render();
          setMessage(blocked.code === "empty_overwrite"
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

  window.addEventListener("sakura:saved", () => {
    if (!ACCOUNT_ENABLED) return;   // 账号功能关闭时连「待同步」标记都不用写
    // v3.4.55：记下「有未上传的变化」。没有变化的排定不再上传。
    if (!state.suppressSync) markDirty();
    scheduleAutoUpload();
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
  };
})();

;

/* ===== js/sw-register.js ===== */
/* ========================================
   樱时信笺 · Service Worker 注册（sw-register.js）
   —— v3.4.48 从 index.html 末尾的 inline <script> 外置而来：
   为启用 CSP script-src 'self'（禁止一切内联脚本）铺路，逻辑与原 inline 版一字未改。
   —— v3.4.80：更新提示改成可点击的常驻条，不再只闪 1.2 秒。
   —— v3.4.81：提示条显示目标版本号，并加「稍后」；稍后只隐藏当前提示，
      更新仍保留在 reg.waiting，下次刷新/重开页面会再次提示。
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
      button.addEventListener("click", () => location.reload());
      bar.append(text, later, button);
      document.body.appendChild(bar);
    }
    const text = bar.querySelector(".sw-update-text");
    if (text) {
      text.textContent = version
        ? `有新版本 v${version}，刷新后生效`
        : "有新版本，刷新后生效";
    }
    bar.hidden = false;
    bar.style.display = "flex";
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

  if (document.readyState === "complete") scheduleServiceWorker();
  else addEventListener("load", scheduleServiceWorker, { once: true });
})();

;
