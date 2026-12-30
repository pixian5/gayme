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
    /* v3.5.378：0.55 时玩法说明压在玩法层底（rgba(20,18,32,0.86) 叠立绘，实测中位色 #2b2e3a）
       上只有 4.31:1，12px 小字未过 AA 4.5。提到 0.68 后实测 5.4:1（tools/qa-contrast.mjs）。 */
    dim:     "rgba(255,216,228,0.68)",
  };

  let styleInjected = false;
  let overlaySerial = 0;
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
  padding-top: 20px;
}
.mg-skip {
  /* v3.5.214：原来绝对定位在右上角，标题居中字距大，320×480 压住标题右端 126×15px、
     844×390 压 100×24px。改成 stage 顶部的一行（右对齐），任何视口都不重叠。
     同时补 min-height:40px —— 原来只有 26px 高，手指点不准。 */
  display: inline-flex; align-items: center; justify-content: center;
  min-height: 40px; margin: 0 0 10px auto;
  /* v3.5.445：迷你玩法是剧情必经界面，字号必须跟 --ui-scale 一起放大，
     否则玩家把正文调到 130%（20.8px）后，玩法标题/说明仍是 19px/11px，视觉断层。 */
  padding: 7px 18px; font-size: calc(13px * var(--ui-scale, 1)); letter-spacing: calc(2px * var(--ui-scale, 1));
  color: ${THEME.accent}; background: rgba(255,184,200,0.12);
  border: 1px solid ${THEME.primary}; border-radius: 18px;
  cursor: pointer; font-family: inherit;
  transition: background .2s, transform .2s;
}
.mg-skip:hover { background: rgba(255,184,200,0.3); transform: translateY(-1px); }
.mg-title {
  font-size: calc(26px * var(--ui-scale, 1)); letter-spacing: calc(6px * var(--ui-scale, 1));
  color: ${THEME.primary}; margin-bottom: 8px;
  text-shadow: 0 0 12px rgba(255,184,200,0.4);
}
.mg-hint {
  font-size: calc(13px * var(--ui-scale, 1)); letter-spacing: calc(1px * var(--ui-scale, 1));
  color: ${THEME.dim}; margin-bottom: 22px;
  /* v3.5.266：说明句原来铺满 stage（844×390 下实测一行 740px），一句 80 余字排成一行，
     末尾「快更重要」孤零零折到第二行只剩 4 个字，读起来像半句。收窄到 42em（≈546px）
     居中 + text-wrap:balance 让折行均衡；窄屏受 stage 宽度限制、本身多行时同样更均衡。 */
  max-width: 42em; margin: 0 auto 22px; text-wrap: balance;
}
.mg-timer {
  display: inline-block; min-width: 70px;
  font-size: calc(16px * var(--ui-scale, 1)); color: ${THEME.accent};
  padding: 4px 14px; margin-bottom: 18px;
  border: 1px solid rgba(255,184,200,0.35);
  border-radius: 14px; background: rgba(255,184,200,0.06);
}
.mg-score {
  font-size: calc(14px * var(--ui-scale, 1)); color: ${THEME.dim}; margin-top: 14px; letter-spacing: 1px;
}

/* —— 写作 —— */
.mg-poem {
  font-size: 34px; letter-spacing: 8px; line-height: 1.6;
  margin: 18px 0 26px; min-height: 1.6em;
}
.mg-poem .done { color: ${THEME.primary}; text-shadow: 0 0 10px rgba(255,184,200,0.5); }
/* v3.5.378：0.35 时「待打出」整句压在玩法层底上只有 2.71:1（34px 大字需 3.0），
   淡是想要「未完成」的层次，但不能淡到看不清要打什么。0.5 实测 3.99:1，与已打出
   （THEME.accent 实色）仍一眼分得开。 */
.mg-poem .todo { color: rgba(255,216,228,0.5); }
.mg-poem .err { color: #ff5c73; font-weight: 700; animation: mg-shake .3s; }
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
.mg-input:focus-visible, .mg-skip:focus-visible {
  outline: 3px solid ${THEME.primary};
  outline-offset: 3px;
}

/* —— 跑步 —— */
.mg-arrow {
  font-size: 120px; line-height: 1; color: ${THEME.primary};
  text-shadow: 0 0 24px rgba(255,184,200,0.6);
  transition: transform .1s;
}
.mg-arrow.tap { transform: scale(1.15); }
.mg-arrow.wrong { color: #ff8aa0; animation: mg-shake .25s; }
/* v3.5.214：节奏玩法原来只认键盘方向键，手机上没有键盘 —— 提示写着「按屏幕提示的方向键」
   却点不动（实测三视口点箭头 combo 恒为 0，键盘按对变 1）。改成左右两个可点大按钮，
   与键盘共用同一判定；当前该按的那一边高亮。 */
.mg-run-pad {
  display: flex; gap: 18px; justify-content: center; align-items: center;
  margin: 8px 0 4px;
}
.mg-run-btn {
  flex: 1 1 0; min-width: 0; max-width: 200px; min-height: 96px;
  font-family: inherit; font-size: 46px; line-height: 1;
  color: ${THEME.primary}; background: rgba(255,184,200,0.08);
  border: 1px solid rgba(255,184,200,0.28); border-radius: 18px;
  cursor: pointer; transition: transform .1s, background .15s, border-color .15s;
  -webkit-tap-highlight-color: transparent; touch-action: manipulation;
}
.mg-run-btn.on {
  background: rgba(255,184,200,0.26); border-color: ${THEME.primary};
  box-shadow: inset 0 0 0 2px rgba(255,184,200,0.35);
}
.mg-run-btn:active { transform: scale(0.96); }
.mg-run-btn.wrong { color: #ff8aa0; background: rgba(255,138,160,0.22); animation: mg-shake .25s; }
.mg-combo {
  font-size: 18px; color: ${THEME.accent}; margin-top: 18px; letter-spacing: 2px;
  /* v3.5.214：320×480 下「combo 0 · 累计 0 · 最高 0」一行放不下，折成两行且「最高 0」孤立。
     窄屏收小字号、缩小 b 的字号与字距，保持一行。 */
  white-space: nowrap;
}
@media (max-width: 480px) {
  .mg-combo { font-size: 15px; letter-spacing: 1px; }
  .mg-combo b { font-size: 20px; margin: 0 2px; }
  .mg-hint { font-size: calc(12px * var(--ui-scale, 1)); line-height: 1.6; }
  .mg-skip { padding: 5px 12px; font-size: calc(12px * var(--ui-scale, 1)); letter-spacing: calc(1px * var(--ui-scale, 1)); }
  .mg-run-btn { min-height: 88px; font-size: 40px; }
}
.mg-combo b { color: ${THEME.primary}; font-size: 24px; margin: 0 4px; }
/* v3.5.214：矮屏（844×390）整块内容高 421px > 390，stage 被居中后顶部 -15px，
   跳过键与标题被裁掉一截。矮屏收紧字号与间距，把整块压回视口内。 */
@media (max-height: 600px) {
  /* v3.5.261：玩法层顶部给说明栏让出 56px 后，涂色整块 338px 高、可用只有 326px，底部溢出 4px。
     这里再收紧 14px（跳过键/提示/计时各少 4~6px），把整块压回一屏。 */
  .mg-stage { padding: 4px 12px; }
  /* v3.5.263：矮屏把跳过键压到 36px 高换一屏放得下，但触控目标低于 40 手指点不准
     （defects 602 断言 small<39.5 直接判红）。回到 40px——实测三视口底部余量
     running 378/480、writing 435/480、painting 375/390，各还有 4px 以上空间，不会顶出视口。 */
  .mg-skip { margin-bottom: 4px; padding: 3px 10px; font-size: calc(11px * var(--ui-scale, 1)); min-height: 40px; }
  .mg-title { font-size: calc(19px * var(--ui-scale, 1)); letter-spacing: calc(4px * var(--ui-scale, 1)); margin-bottom: 2px; }
  .mg-hint { font-size: calc(11px * var(--ui-scale, 1)); line-height: 1.4; margin-bottom: 4px; }
  .mg-timer { font-size: calc(14px * var(--ui-scale, 1)); padding: 1px 10px; margin-bottom: 4px; }
  .mg-run-pad { margin: 2px 0; gap: 14px; }
  .mg-run-btn { min-height: 76px; font-size: 38px; }
  .mg-combo { font-size: 14px; margin-top: 6px; }
  .mg-combo b { font-size: 18px; }
  .mg-score { margin-top: 6px; font-size: calc(12px * var(--ui-scale, 1)); }}

/* —— 涂色 —— */
.mg-paint-board {
  display: flex; flex-direction: column; gap: 28px; align-items: center;
}
.mg-paint-row { display: flex; gap: 22px; justify-content: center; }
.mg-target {
  width: 78px; height: 78px; border-radius: 14px;
  border: 2px dashed rgba(255,216,228,0.4);
  display: flex; align-items: center; justify-content: center;
  /* v3.5.214：矮屏缩到 62px 后「隐藏目标 2」会撑出框外——允许换行并收一行高 */
  padding: 0 2px; line-height: 1.15; word-break: break-all; text-align: center;
  font-size: 12px; cursor: pointer;
  /* v3.5.378：目标框底色是内联随机亮色（HSL l 60%~75%），说明文字直接压上实测 1.04:1
     （浅粉字压浅绿框），12px 远不够 4.5。改为给文字垫一层深色胶囊，恒压深底后 6+:1，
     且不遮目标色本身（胶囊只占文字那一条）。 */
  color: ${THEME.accent};
  transition: border-color .2s, transform .2s;
}
.mg-target .mg-tag {
  background: rgba(20,18,32,0.78); color: ${THEME.accent};
  padding: 2px 6px; border-radius: 7px; line-height: 1.3;
  font-size: 12px; white-space: nowrap;
}
@media (max-height: 600px) { .mg-target .mg-tag { font-size: 10px; padding: 1px 4px; } }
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
.mg-paint-tip { font-size: calc(13px * var(--ui-scale, 1)); color: ${THEME.dim}; letter-spacing: 1px; }
/* v3.5.214：矮屏涂色整块高 419px > 390（底部溢出 29px）——行距与色块一起收。
   必须放在涂色基础规则之后，否则同优先级被 gap:28px / 78px 覆盖。 */
@media (max-height: 600px) {
  .mg-paint-board { gap: 12px; }
  .mg-paint-row { gap: 14px; }
  /* v3.5.445：文字字号开始跟 --ui-scale 放大后，844×390@130% 涂色整块 349px 高、
     顶部要让 HUD 56px、底部溢出 15px。这里按缩放反向补偿色块尺寸（100% 档仍是 62px，
     130% 档 62-12=50px，仍高于 40px 触控底线），把整块压回一屏。 */
  .mg-target, .mg-block { width: calc(62px - (var(--ui-scale, 1) - 1) * 40px); height: calc(62px - (var(--ui-scale, 1) - 1) * 40px); border-radius: 12px; }
  .mg-target { font-size: 10px; }
  .mg-paint-tip { font-size: calc(11px * var(--ui-scale, 1)); line-height: 1.25; }
}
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
    // v3.4.94：迷你游戏是模态交互，补 dialog 语义、标题关联和 Esc 退出。
    const titleId = `mg-title-${++overlaySerial}`;
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", titleId);

    const skip = document.createElement("button");
    skip.className = "mg-skip";
    skip.type = "button";
    skip.textContent = "跳过这个玩法 ⏎";
    skip.setAttribute("aria-label", "跳过这个玩法并继续剧情");

    const stage = document.createElement("div");
    stage.className = "mg-stage";
    overlay.appendChild(stage);
    // v3.5.214：跳过键跟着 stage 走，作为顶部一行参与排版（不再绝对定位压标题）
    stage.appendChild(skip);

    const title = document.createElement("div");
    title.className = "mg-title";
    title.id = titleId;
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
    // v3.5.264：迷你玩法同样是全屏浮层（.mg-overlay z-index 100），必须挂同一个「玩法浮层打开」标记。
    // 此前只有 gamekit 的 .game-layer 会挂 body.game-layer-open，迷你玩法不挂，于是 v3.5.224/263 的
    // HUD 让位规则对它完全失效：320×480 @130% 实测顶栏六个图标、日期条「第 3 日 · 上午」、
    // 心跳条「诗雨/夏树/桃花」全部整排压在「跳过这个玩法」胶囊与玩法标题上（心跳条与 .mg-stage
    // 重叠 4206px²），截图 qa-results/mg-320x480-before.png。
    document.body.classList.add("game-layer-open");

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
      // v3.5.264：还有 gamekit 玩法层或别的迷你玩法层时不撤标记（与 gamekit.js 同口径）
      if (!document.querySelector("#game > .game-layer, #game > .mg-overlay")) document.body.classList.remove("game-layer-open");
    }
    activeCancels.add(cancel);
    lifecycle = window.GameLifecycle?.register(overlay, cancel) || null;
    skip.addEventListener("click", () => {
      if (cleaned) return;
      cleanup();
      onSkip();
    });
    // Esc 与「跳过」同路径：任何内部控件获得焦点时都能退出，不改变游戏判定。
    overlay.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      skip.click();
    });
    // 打开即把焦点交给可退出控件；writing 会在 50ms 后把焦点移到输入框。
    setTimeout(() => { if (!cleaned && skip.isConnected) skip.focus(); }, 0);
    /* v3.5.360：这条浮层声明了 role=dialog / aria-modal=true（v3.4.94），但一直没有困焦 ——
       实测连按 Tab 会把焦点送到背后的顶栏按钮，读屏与键盘玩家等于走出了「模态」。
       困焦交给引擎的 trapFocusIn（引擎把自己的工具挂在 window 上，这里是独立脚本拿不到 C）。 */
    try { window.__sakuraTrapFocus?.(overlay, { initialFocus: skip }); } catch (e) { /* 困焦失败不影响玩法 */ }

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
  /* v3.5.377：此前按「每次 tick 减 1」递减。浏览器对后台标签的 setInterval 会节流
     （常见 1 次/分钟），玩家切去别的 App 十几分钟再回来，15 秒限时还剩十几秒 ——
     三个限时迷你玩法（写作 15s / 跑步 10s / 配对 5s）的时限形同虚设。实测把墙钟
     前拨 17 秒后倒计时仍显示 15s、玩法不结束。
     改为记录绝对截止时刻，每 tick 用 Date.now() 反推剩余；切回前台先对一次表，
     两条路径共用同一个 render()，超时结算只发生一次。 */
  function startTimer(timerEl, totalSec, onTick, onEnd) {
    const endsAt = Date.now() + totalSec * 1000;
    const fmt = (s) => (s < 10 ? "0" + s : "" + s);
    let shown = -1;
    let stopped = false;
    function stop() {
      if (stopped) return;
      stopped = true;
      clearInterval(iv);
      document.removeEventListener("visibilitychange", onVisible);
    }
    function render() {
      if (stopped) return;
      // 用 ceil：剩 0.4 秒仍显示 1s，与玩家直觉一致；归零才结束
      const remain = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      if (remain !== shown) {
        shown = remain;
        timerEl.textContent = "⏱ " + fmt(remain) + "s";
        if (onTick) onTick(remain);
      }
      if (remain <= 0) {
        stop();
        if (onEnd) onEnd();
      }
    }
    function onVisible() {
      if (!document.hidden) render();
    }
    const iv = setInterval(render, 500);
    document.addEventListener("visibilitychange", onVisible);
    render();
    return stop;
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
      let errAt = -1;   // v3.5.215：打错的那个字下标（-1 表示没有错字）

      function render() {
        let html = "";
        for (let i = 0; i < target.length; i++) {
          if (i < correct) html += `<span class="done">${target[i]}</span>`;
          else if (i === errAt) html += `<span class="err">${target[i]}</span>`;
          else html += `<span class="todo">${target[i]}</span>`;
        }
        poem.innerHTML = html;
        // 打错时分数行也要说清楚，否则玩家以为输入没生效
        scoreLine.textContent = errAt >= 0
          ? `已正确 ${correct} / ${target.length} 字 · 第 ${errAt + 1} 字打错了`
          : `已正确 ${correct} / ${target.length} 字`;
      }
      render();

      function handleInput() {
        const typed = input.value;
        let n = 0;
        for (let i = 0; i < typed.length && i < target.length; i++) {
          if (typed[i] === target[i]) n++;
          else break;
        }
        // v3.5.215：typed 比正确前缀更长 => 那个位置打错了（原来这里什么都不显示）
        const nextErr = (typed.length > n && n < target.length) ? n : -1;
        const changed = n !== correct || nextErr !== errAt;
        correct = n;
        errAt = nextErr;
        if (changed) {
          render();
          if (correct >= target.length) finish(100);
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

      // v3.5.215：手机软键盘弹出会压缩可视区，输入框可能被顶出屏幕——聚焦后滚到中间
      setTimeout(() => {
        input.focus();
        input.scrollIntoView({ block: "center", behavior: "smooth" });
      }, 50);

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
        "操作：点亮起来的那一边 ← 或 →（电脑上也可按键盘方向键） · 目标：跟着节奏按对，连击不断 · 提示：错一次 combo 清零，稳住比抢快更重要",
        () => finish(50)
      );

      // v3.5.214：左右两个可点按钮（手机唯一可行的操作方式），键盘方向键照旧可用
      const pad = document.createElement("div");
      pad.className = "mg-run-pad";
      const btnLeft = document.createElement("button");
      btnLeft.type = "button"; btnLeft.className = "mg-run-btn"; btnLeft.dataset.dir = "ArrowLeft";
      btnLeft.textContent = "←"; btnLeft.setAttribute("aria-label", "向左");
      const btnRight = document.createElement("button");
      btnRight.type = "button"; btnRight.className = "mg-run-btn"; btnRight.dataset.dir = "ArrowRight";
      btnRight.textContent = "→"; btnRight.setAttribute("aria-label", "向右");
      pad.appendChild(btnLeft); pad.appendChild(btnRight);
      body.appendChild(pad);

      const comboEl = document.createElement("div");
      comboEl.className = "mg-combo";
      body.appendChild(comboEl);

      let current = null;       // 'ArrowLeft' / 'ArrowRight'
      let count = 0;            // 累计正确次数
      let combo = 0;            // 当前连击
      let maxCombo = 0;

      // v3.5.214：错按后要立刻让人看到 combo 归零，所以拆出只刷数字的这一层
      function renderCombo() {
        comboEl.innerHTML = `combo <b>${combo}</b> · 累计 <b>${count}</b> · 最高 <b>${maxCombo}</b>`;
      }
      function render() {
        const btn = current === "ArrowLeft" ? btnLeft : btnRight;
        btnLeft.classList.toggle("on", current === "ArrowLeft");
        btnRight.classList.toggle("on", current === "ArrowRight");
        btn.classList.remove("wrong");
        renderCombo();
      }

      function nextArrow() {
        current = Math.random() < 0.5 ? "ArrowLeft" : "ArrowRight";
        render();
      }

      // 键盘与点击共用同一判定：按对+1 连击，按错清零并换成新方向（避免卡死）
      function hit(dir) {
        if (resolved) return;
        if (dir === current) {
          count++;
          combo++;
          if (combo > maxCombo) maxCombo = combo;
          nextArrow();
          return;
        }
        combo = 0;
        // v3.5.214：立刻重绘，否则要等 180ms 换向才看到连击清零
        renderCombo();
        const btn = dir === "ArrowLeft" ? btnLeft : btnRight;
        btn.classList.add("wrong");
        setTimeout(() => {
          if (resolved) return;
          btn.classList.remove("wrong");
          nextArrow();
        }, 180);
      }

      function onKey(e) {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        hit(e.key);
      }

      function onTap(e) {
        const dir = e.currentTarget.dataset.dir;
        e.preventDefault();
        hit(dir);
      }
      btnLeft.addEventListener("click", onTap);
      btnRight.addEventListener("click", onTap);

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
          // v3.5.378：文字包进深底胶囊（.mg-tag），否则浅色字压在随机亮色框上读不清
          const tag = document.createElement("span");
          tag.className = "mg-tag";
          tag.textContent = "目标 " + (index + 1);
          el.appendChild(tag);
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
