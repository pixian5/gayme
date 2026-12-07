/* ========================================
   樱时信笺 · 标题页轻量存档门面（v3.5.12）
   只保留标题首帧真正会用到的读取能力：
   - 设置（粒子/减弱动效）
   - 全局 flags（继续/新游戏初始化）
   - 快速存档 / 自动存档时间戳（继续按钮）
   - 结局解锁判断（真结局入口）
   完整存档系统仍在 js/saves.js，由 post.bundle 在首屏后加载并
   Object.assign 到同一个 window.Saves 对象上；本文件不重复实现
   槽位写入、图鉴、回忆、小游戏记录等重逻辑。
   ======================================== */
(function () {
  "use strict";
  if (typeof window === "undefined" || window.Saves) return;

  const SETTINGS_KEY = "sakura_letters_settings_v2";
  const FLAGS_KEY = "sakura_letters_flags_v2";
  const AUTOSAVE_KEY = "sakura_letters_autosave_v2";
  const STORAGE_KEY = "sakura_letters_saves_v2";
  const ENDINGS_KEY = "sakura_letters_endings_v2";
  const INBOX_KEY = "sakura_letters_inbox_v2";
  const DEFAULT_SETTINGS = Object.freeze({
    textSpeed: 30, autoDelay: 1200, bgmVolume: 0.4, sfxVolume: 0.6,
    particles: true, bgm: true, fontScale: 1, reduceMotion: false,
    blurEffects: true, blurAuto: true,
  });

  // 大存档会以 LZ1: 前缀压缩存储；标题页只读快速存档，也要先解压。
  function decodeStored(raw) {
    const codec = window.SavesCodec;
    return codec && typeof codec.decode === "function" ? codec.decode(raw) : raw;
  }

  function readJson(key, fallback) {
    try {
      const raw = decodeStored(localStorage.getItem(key));
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function normalizeSettings(value) {
    const out = Object.assign({}, DEFAULT_SETTINGS);
    if (!value || typeof value !== "object" || Array.isArray(value)) return out;
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (typeof out[key] === typeof value[key]) out[key] = value[key];
    }
    return out;
  }

  const Saves = {
    // 完整存档系统加载前的占位；post.bundle 会覆盖这些字段。
    data: { slots: new Array(9).fill(null), lastSlot: null },
    endings: { unlocked: [], count: 0 },
    settings: normalizeSettings(readJson(SETTINGS_KEY, null)),
    cache: new Map(),
    _pendingSessionSnapshotProvider: null,
    _pendingImportHandler: null,

    getFlags() {
      const value = readJson(FLAGS_KEY, {});
      return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    },
    getFlag(name, fallback) {
      const value = this.getFlags()[name];
      return value === undefined ? fallback : value;
    },
    setFlag(name, value) {
      const flags = this.getFlags();
      flags[name] = value;
      try {
        localStorage.setItem(FLAGS_KEY, JSON.stringify(flags));
        // v3.5.57：标题页占位 Saves 直接写 localStorage，不经过完整 Saves._write；
        // 这里补发轻量事件，让已加载的账号模块失效云端包缓存。
        try {
          if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
            window.dispatchEvent(new CustomEvent("sakura:local-changed", { detail: { key: FLAGS_KEY } }));
          }
        } catch (_) {}
        return true;
      } catch (err) {
        return false;
      }
    },
    getInbox() {
      const value = readJson(INBOX_KEY, []);
      return Array.isArray(value) ? value : [];
    },
    inboxUnreadCount() {
      return this.getInbox().filter((item) => item && !item.read).length;
    },
    isEndingUnlocked(id) {
      const value = readJson(ENDINGS_KEY, {});
      return !!(value && Array.isArray(value.unlocked) && value.unlocked.includes(id));
    },
    getQuickSave() {
      const value = readJson(STORAGE_KEY, null);
      return value && Array.isArray(value.slots) ? value.slots[0] || null : null;
    },
    getAutoSnapshot() {
      const value = readJson(AUTOSAVE_KEY, null);
      return value && value.snapshot && value.snapshot.nodeId ? value : null;
    },
    setSessionSnapshotProvider(fn) {
      this._pendingSessionSnapshotProvider = typeof fn === "function" ? fn : null;
    },
    setImportHandler(fn) {
      this._pendingImportHandler = typeof fn === "function" ? fn : null;
    },
  };

  window.Saves = Saves;
})();
