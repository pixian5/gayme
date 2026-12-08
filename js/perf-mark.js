/* ========================================
   樱时信笺 · 首屏分段计时（perf-mark.js）
   —— v3.4.99 从 sw-register.js 拆出并前移到 main：
      v3.4.99 把 sw-register 移进 post.bundle 后，engine 打 first-screen-js 时
      __gaymeMark 还不存在，标记会被 optional call 静默吞掉。计时器必须比
      post 更早、且只占几百字节，所以单独放在 main 最前。
   ======================================== */
(function () {
  "use strict";
  if (window.__gaymeMark) return;
  const marks = new Set();
  window.__gaymeMark = (name) => {
    if (!name || marks.has(name)) return;
    marks.add(name);
    try { performance.mark("gayme:" + name); } catch (e) { /* 忽略性能 API 限制 */ }
  };
  // v3.4.99：boot/dcl 也在这里打点，不能等 post 里的 SW 注册（那会晚到首屏之后）。
  window.__gaymeMark("boot");
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => window.__gaymeMark("dcl"), { once: true });
  } else {
    window.__gaymeMark("dcl");
  }
  window.__gaymePerfMarks = () => {
    const out = {};
    for (const name of ["main-start", "engine-start", "init-start", "init-ui", "init-scene", "init-particles", "init-access", "init-prefetch", "init-hooks", "init-end", "boot", "dcl", "first-screen-js", "prefetch-game", "prefetch-post", "prefetch-engine", "story-prefetch", "first-image", "interactive", "story-start", "story-first-image"]) {
      const entry = performance.getEntriesByName("gayme:" + name)[0];
      out[name] = entry ? Math.round(entry.startTime * 10) / 10 : null;
    }
    return out;
  };
})();
