/* ========================================
   樱时信笺 · 关于页路由模块（js/ui/about-route.js）v3.5.8
   —— 从 panels.js 拆出，只在打开「关于」时加载；标题页不解析这段 HTML。
   —— 由 js/sw-register.js 的 __loadRoute('about') 按需注入，SW 预缓存离线可用。
   ======================================== */
(function () {
  "use strict";

  function build(ctx) {
    const { GAME_VERSION, state, escapeHtml, renderPersonalityCard } = ctx;
    return `
      <div style="text-align:center;padding:30px 10px;line-height:2;">
        <h2 style="font-size:36px;letter-spacing:8px;background:linear-gradient(180deg,#ffe8f0,#ffb8c8);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;margin-bottom:10px;">樱时信笺</h2>
        <p style="color:rgba(255,200,220,0.6);letter-spacing:4px;margin-bottom:20px;">Sakura · Letters</p>
        <p style="color:#e8e0d0;">v${GAME_VERSION} · Demo</p>
        <details id="about-changelog" style="margin-top:10px;text-align:left;max-width:420px;margin-left:auto;margin-right:auto;">
          <summary style="cursor:pointer;color:rgba(255,200,220,0.6);font-size:12px;letter-spacing:2px;">版本更新</summary>
          <div id="about-changelog-body" data-rendered="0" style="margin-top:8px;font-size:11.5px;line-height:1.9;color:rgba(255,240,244,0.75);"></div>
        </details>
        <p style="color:rgba(255,255,255,0.6);margin-top:20px;">在樱花开落的季节，写下属于你的回信。</p>
        <p style="color:rgba(255,255,255,0.62);margin-top:30px;font-size:13px;">视觉小说 / 校园青春<br>3 位女主 + 学姐线 · 12 个结局 + 1 篇后日谈<br>多种互动玩法 · CG 图鉴 · 关键词收集<br>★ 时间循环 · 关键词合成 · 真实书写信件 · 视角切换<br>★ 环境线索探索 · 收件箱 · 朋友圈动态 · 梦境碎片 · 涂鸦系统 · 性格画像<br>多周目彩蛋 · 流程图 · BGM<br>建议在桌面浏览器全屏体验</p>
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

  function shell(ctx) {
    return `<div data-about-shell style="text-align:center;padding:30px 10px;line-height:2;">
      <h2 style="font-size:36px;letter-spacing:8px;background:linear-gradient(180deg,#ffe8f0,#ffb8c8);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;margin-bottom:10px;">樱时信笺</h2>
      <p style="color:rgba(255,200,220,0.6);letter-spacing:4px;margin-bottom:20px;">Sakura · Letters</p>
      <p style="color:#e8e0d0;">v${ctx.GAME_VERSION} · Demo</p>
      <p style="color:rgba(255,200,220,0.6);margin-top:18px;font-size:12px;">正在展开制作与素材说明…</p>
    </div>`;
  }

  let cachedVersion = "";
  let cachedHtml = "";
  // v3.5.8：details#about-changelog 会随 body.innerHTML 重建，不能把 toggle 绑在 details 上；
  // 改为在稳定的 #overlay-body 上做一次捕获委托（toggle 不冒泡，但捕获阶段可收到），
  // 每个 body 只注册一次，旧 details 被替换后不会留下逐周期累加的 listener。
  const changelogBoundBodies = new WeakSet();
  function bindChangelog(body, ctx) {
    if (!body || changelogBoundBodies.has(body)) return;
    changelogBoundBodies.add(body);
    body.addEventListener("toggle", (event) => {
      const changelog = event.target;
      if (!(changelog instanceof Element) || changelog.id !== "about-changelog") return;
      if (!changelog.open) return;
      // 版本更新默认折叠；展开时才拼 100+ 条 changelog，避免首开「关于」时解析全部历史。
      const target = changelog.querySelector("#about-changelog-body");
      if (!target || target.dataset.rendered === "1") return;
      target.innerHTML = (ctx.GAME_CHANGELOG || [])
        .map((c) => `<div><span style="color:#ffd88a;">v${c.ver}</span> — ${ctx.escapeHtml(c.note)}</div>`)
        .join("");
      target.dataset.rendered = "1";
    }, true);
  }

  function mount(body, ctx) {
    // 首帧只铺标题/版本（约 0.6KB），完整制作说明、署名与性格卡放到空闲回调再展开。
    // 这样「关于」点击事件本身不解析 5KB HTML，也不触发大段文本的首次布局。
    body.innerHTML = shell(ctx);
    const fill = () => {
      const shellNode = body.querySelector("[data-about-shell]");
      if (!shellNode) return;
      if (!body.isConnected || document.getElementById("overlay-title")?.textContent !== "关于") return;
      if (cachedVersion !== ctx.GAME_VERSION) {
        cachedHtml = build(ctx);
        cachedVersion = ctx.GAME_VERSION;
      }
      body.innerHTML = cachedHtml;
      body.dataset.aboutFull = "1";
      bindChangelog(body, ctx);
    };
    // v3.4.98：完整 HTML 必须等首帧 shell 真正绘制后再展开。
    // requestIdleCallback 可能在本次点击任务末尾就执行，仍会把 5KB HTML 的解析/布局
    // 算进 INP；改为 rAF 后 setTimeout，确保先出一帧，再做完整渲染。
    if (typeof window.requestAnimationFrame === "function") {
      // 双 rAF：第一帧先绘制 shell，第二帧（下一帧）再展开完整 HTML，
      // 避免 setTimeout(0) 在首帧 paint 前抢跑、把 5KB 布局算进点击 INP。
      // v3.4.98.1：双 rAF 后再让出一次宏任务，确保 fill 的 DOM 布局落在点击事件计时结束之后；
      // 线上 4× CPU 的关于页从 152ms 降到接近空 shell 的点击耗时。
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.setTimeout(fill, 0)));
    } else {
      window.setTimeout(fill, 60);
    }
  }

  window.SakuraAbout = { build, mount };
})();
