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

  function importModule(name) {
    const mod = MODULES[name];
    if (!mod) return Promise.reject(new Error(`未知玩法模块: ${name}`));
    const url = new URL(mod.file, document.baseURI);
    if (VERSION) url.searchParams.set("v", VERSION);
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

  function loadModule(name) {
    if (loaded.has(name)) return Promise.resolve(true);
    if (!loadPromises.has(name)) {
      console.info(`[games] 按需加载 ${name}（${MODULES[name]?.types?.length || 0} 个玩法）`);
      const p = Promise.all([ensureGamesCss(), importModule(name)]).then(() => true).catch((err) => {
        loadPromises.delete(name);
        throw err;
      });
      loadPromises.set(name, p);
    }
    return loadPromises.get(name);
  }

  function installStub(type, moduleName) {
    if (window.GameKit.has(type)) return;
    window.GameKit.register(type, (config, nodeId) => {
      loadModule(moduleName).then(() => {
        if (!window.GameKit.has(type)) throw new Error(`占位玩法未注册: ${type}`);
        // 此时真实 handler 已覆盖占位；再走一次 run 执行玩法。
        window.GameKit.run(type, config, nodeId);
      }).catch((err) => {
        const lastCsp = cspViolations[cspViolations.length - 1];
        const reason = lastCsp
          ? `玩法资源加载失败：CSP 拦截（${lastCsp.directive}）`
          : "玩法资源加载失败，请检查网络后重试";
        console.error(`[games] ${moduleName} 加载失败（${type}）: ${reason}`, err);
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
    loadModule,
    moduleOf: (type) => typeToModule.get(type) || null,
  };
})();
