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
  // v3.5.7：CG 图鉴的 IntersectionObserver 单例。旧实现每次 renderCGGallery() 新建 observer，
  // 关闭浮层/替换 innerHTML 后 observer 仍持有 sentinel 与 grid 闭包，导致整块 CG DOM 无法回收。
  let activeCgObserver = null;
  const { el, state, Saves, SCRIPT, applyUiSettings, GAME_CHANGELOG, CGS, ENDINGS, KEYWORDS,
    applyAdd, applySet, updateHeartBar, cgArt, openCgViewer, trapFocusIn, showChoices, showLetter,
    triggerEcho, importSlotFromFile, fadeBgm, createDefaultVariables, COMPOSE_RECIPES, MOMENTS, escapeHtml, flashHint, flashAction, playSfx, gotoNode, backToTitle, newGame, closeOverlay, openOverlay, snapshot, quickSave, saveToSlot, loadFromSlot, confirmLoadOverCurrent, removeActiveInteractionLayers, startAfterword, hasAllGoodEndings, isTrueEndUnlocked, GAME_VERSION, updateInboxBadge, updateMomentsBadge, playBgmForScene, stopBgm, setSfxVolume, setBgmVolume, sfxGain, stopParticles, bgmAudioEl, bgmGain, bgmVolume, particles, playTickAt, updateParticles } = C;
  const get = (k) => C[k];
  /* v3.5.237：剧本 SCRIPT 是懒加载注入的——engine 建依赖对象 C 时用的是 main bundle 里的
     空占位 `Object.create(null)`，story.bundle.js 载入后 window.__setSakuraScript() 会把它
     换成 637 个节点的真对象，但本模块闭包里的 C.SCRIPT 一直指向那个空壳。
     症状：统计面板「剧情进度 2 / 0」（分母恒 0）、流程图 8 个分组全空（节点列表渲染成 ""）。
     这里每次渲染都重新取，优先 window.SCRIPT（注入后最新），再退回 C.SCRIPT。 */
  const getScript = () => (typeof window !== "undefined" && window.SCRIPT) || C.SCRIPT || {};

  /* v3.5.478：按 UTF-16 码元 slice 会切开 emoji 代理对。记忆片段保存的是玩家整段回复/自由信，
     卡片描述原用 m.text.slice(0,50)：前 49 字后接 emoji 时第 50 个码元正好是高代理项，
     渲染成「a×49 + \ud83c + …」的残缺字（isWellFormed=false）。这里按码点截断并返回是否超长。 */
  function sliceByCodePoint(text, max) {
    const chars = Array.from(String(text == null ? "" : text));
    if (chars.length <= max) return { text: chars.join(""), truncated: false };
    return { text: chars.slice(0, max).join(""), truncated: true };
  }

  /* v3.5.436：overlay-body 元素在整个游戏生命周期里是同一个（每个面板渲染只是 innerHTML 覆盖），
     而各面板的委托监听原来是「每次渲染都 addEventListener」—— 打开几次就叠几层、永不回收。
     实测流程图：第 1 次打开点节点正常展开；第 2 次打开「点了没反应」（两层 handler 各跑一次，
     第一层展开、第二层又把同一节点当成「已展开」收起），第 3 次又能展开（奇偶交替）。
     存档面的槽位名点击、空态提示的 flashHint 同理会被重复触发。
     这里改成「按 type+key 只绑一次 + 每次渲染更新最新 handler」：叠层消失，且永远用最新闭包状态。 */
  const overlayDelegates = new Map();
  const overlayDelegateBound = new Set();
  function onOverlayDelegated(type, key, handler) {
    const id = `${type}:${key}`;
    overlayDelegates.set(id, handler);
    if (overlayDelegateBound.has(id)) return;
    overlayDelegateBound.add(id);
    el.overlayBody.addEventListener(type, (e) => {
      const h = overlayDelegates.get(id);
      if (h) h(e);
    }, type === "scroll" ? { passive: true } : undefined);
  }

  /* v3.5.335：手机上长按选中 160 字再复制非常难操作（选区手柄会乱跑、`user-select:none` 的
     容器里更容易选飞）。这里给「过期草稿」一块内容配一个「复制这段」按钮：
     优先 navigator.clipboard（安全上下文才有），失败或不可用时退回 textarea + execCommand
     （与 account.js 的找回码复制同一套兜底思路），两条路都失败才提示手动选中。 */
  function copyPlainText(text, done) {
    const fallback = () => {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;";
      document.body.appendChild(area);
      let ok = false;
      try { area.select(); area.setSelectionRange(0, text.length); ok = !!document.execCommand("copy"); }
      catch (e) { ok = false; }
      finally { area.remove(); }
      return ok;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => done(true)).catch(() => done(fallback()));
      return;
    }
    done(fallback());
  }

  /* v3.5.313：存档「命名」原来用原生 window.prompt —— 它会弹出浏览器对话框，盖住整个游戏、
     样式与面板完全不一致、移动端容易被拦（部分 WebView 直接返回 null），而且 prompt 是同步阻塞，
     对话框开着时游戏主循环与音频都被卡住。改为**槽内就地编辑**：
       点「命名」→ 标题位置变成 <input>（预填原名、全选）→ 回车 / 点别处 = 保存，Esc = 取消。
     这条是 v3.5.310 与 v3.5.311（覆盖/删除/导入/读取四处补确认）漏掉的第五处「交互风格不一」。 */
  function startRenameSlot(slot, mode) {
    const data = Saves.load(slot);
    if (!data) { flashAction("该槽位没有存档"); return; }
    const slotEl = el.overlayBody.querySelector(`.save-slot[data-slot="${slot}"]`);
    const titleEl = slotEl?.querySelector(".slot-title");
    const actionsEl = slotEl?.querySelector(".slot-actions");
    if (!titleEl || !actionsEl || titleEl.querySelector(".slot-rename")) return;
    /* 保存**节点**而不是 innerHTML 字符串：取消时要连按钮上已绑的 onclick 一起还原，
       用字符串还原会让「覆盖 / 命名 / 导出 / 删除」变成死按钮（v3.5.313 第一版就踩了这个坑）。 */
    const oldTitleNodes = Array.from(titleEl.childNodes);
    const oldActionNodes = Array.from(actionsEl.children);
    const input = document.createElement("input");
    input.className = "slot-rename";
    input.type = "text";
    input.maxLength = 20;
    input.value = data.name || "";
    input.placeholder = "留空则清除命名";
    input.setAttribute("aria-label", "存档名称");
    titleEl.innerHTML = "";
    titleEl.appendChild(input);
    /* 编辑态把按钮组换成「确定 / 取消」：移动端软键盘上不一定有回车键，光靠「回车保存、
       点别处保存」玩家发现不了怎么落地，两个显式按钮才是可发现的出口。 */
    actionsEl.innerHTML = `<button data-act="rename-ok">确定</button><button data-act="rename-cancel">取消</button>`;
    const restore = () => {
      titleEl.textContent = "";
      oldTitleNodes.forEach((n) => titleEl.appendChild(n));
      actionsEl.textContent = "";
      oldActionNodes.forEach((n) => actionsEl.appendChild(n));
    };
    let finished = false;
    /* commit=true 保存（回车 / 点确定 / 失焦），false 取消（Esc / 点取消）。失焦按保存处理，
       是因为移动端软键盘收起、或玩家直接点了别处，都比「悄悄丢弃刚打的字」更符合预期。 */
    const finish = (commit) => {
      if (finished) return;
      finished = true;
      if (!commit) { restore(); return; }
      const next = input.value.trim();
      if (next === (data.name || "")) { restore(); return; }
      if (Saves.renameSave(slot, next)) {
        renderSaveSlots(mode);
        flashAction(next ? "已命名" : "已清除命名");
      } else {
        restore();
        flashAction("命名失败：浏览器存储不可用");
      }
    };
    /* 按钮必须在 pointerdown 阶段 preventDefault 抢在 input 的 blur 之前——否则点「取消」时
       先触发 blur → finish(true) 已经保存了，取消按钮等于没生效。 */
    const bindBtn = (act, commit) => {
      const btn = actionsEl.querySelector(`button[data-act="${act}"]`);
      if (!btn) return;
      btn.addEventListener("pointerdown", (e) => e.preventDefault());
      btn.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); finish(commit); });
    };
    bindBtn("rename-ok", true);
    bindBtn("rename-cancel", false);
    input.addEventListener("keydown", (e) => {
      /* 面板打开时 document 上有个全局 Escape → closeOverlay（engine.js 快捷键表），
         这里必须先吃掉按键，否则在输入框里按 Esc 会把整个存档面板关掉。 */
      e.stopPropagation();
      if (e.key === "Enter") { e.preventDefault(); finish(true); }
      else if (e.key === "Escape") { e.preventDefault(); finish(false); }
    });
    input.addEventListener("click", (e) => e.stopPropagation());
    input.addEventListener("blur", () => finish(true));
    input.focus();
    input.select();
  }

  function renderSaveSlots(mode) {
    let html = "";
    for (let i = 0; i < 9; i++) {
      const data = Saves.data.slots[i];
      const isQuick = i === 0;
      if (data) {
        /* v3.5.320：标题是单行省略（v3.5.307 为控槽高而定的），而自定义命名最长 20 字、
           场景名最长 8 字（「樱海学园·校门」），窄屏 112px 信息区里必然被截。
           原来截了就彻底看不到全名（连 title 都没有）。现在 title 属性留给桌面 hover，
           data-full-name 由下面的点按委托在触屏上给顶部提示。 */
        const fullName = `${data.name || data.sceneLabel || "未知场景"}${isQuick ? " · 快存" : ""}`;
        /* v3.5.321：副信息行（时间 · 对白预览）是两行 clamp（-webkit-line-clamp:2，v3.5.307 为控槽高），
           130% 字号下 844×390 / 390×844 / 320×480 三档实测 scrollHeight 66~88 > clientHeight 44，
           第三行起被切掉，且原来既没有 title、也没有任何展开途径——玩家永远读不到那句话的后半截。
           沿用 .slot-title 的做法：title 留给桌面 hover，data-full-meta 交给下方点按委托。 */
        const fullMeta = `${Saves.formatTime(data.timestamp)} · ${data.dialogPreview || ""}`;
        html += `<div class="save-slot" data-slot="${i}">
          <div class="slot-no">${i + 1}</div>
          <div class="slot-info">
            <div class="slot-title" role="button" tabindex="0" aria-label="查看完整存档名：${escapeHtml(fullName)}" title="${escapeHtml(fullName)}" data-full-name="${escapeHtml(fullName)}">${escapeHtml(fullName)}</div>
            <div class="slot-meta" role="button" tabindex="0" aria-label="查看完整存档信息：${escapeHtml(fullMeta)}" title="${escapeHtml(fullMeta)}" data-full-meta="${escapeHtml(fullMeta)}">${Saves.formatTime(data.timestamp)} · ${escapeHtml(data.dialogPreview || "")}</div>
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
            <div class="slot-title">${isQuick ? "快存槽" : "未存过档"}</div>
            <div class="slot-meta slot-empty">${mode === "save" ? "点「存档」" : "点「导入」"}</div>
          </div>
          <div class="slot-actions">${mode === "save" ? `<button data-act="save" data-slot="${i}">存档</button>` : ""}<button data-act="import" data-slot="${i}">导入</button></div>
        </div>`;
      }
    }
    /* v3.5.306：九个存档槽原来是九条单列长条（670px 宽），内容集中在两端、中间大片空白，
       1280×800 首屏只 6 条、844×390 只 2 条。外层包 .save-grid 走自动网格（窄屏 1 列、宽屏 2 列）。 */
    el.overlayBody.innerHTML = `<div class="save-grid">${html}</div>`;
    /* v3.5.320：标题被省略号截掉后没有别的途径看全名（触屏没有 hover）。
       点标题给一句顶部提示显示完整名字；只绑一次（overlayBody 元素恒定，innerHTML 换内容不换元素），
       命名编辑态（标题里已插入 input）与未被截断的标题都不打扰。
       v3.5.321：同一条委托顺带管副信息行 `.slot-meta`——它被 `-webkit-line-clamp:2` 从**纵向**截断，
       判据换成 scrollHeight > clientHeight；空槽的「点「存档」」提示不带 data-full-meta，天然不弹。 */
    if (!el.overlayBody.dataset.slotTitleBound) {
      el.overlayBody.dataset.slotTitleBound = "1";
      /* v3.5.349：把「看全名」抽成一个函数，click 与键盘 Enter/空格共用（两条路径各写一套迟早分叉）。
         判定「真的被截断」才弹：标题是横向溢出，副信息是两行 clamp 的纵向溢出。 */
      const showSlotFull = (el) => {
        if (!el) return false;
        if (el.querySelector(".slot-rename")) return false;   // 命名编辑态里点的是 input
        const name = el.dataset.fullName;
        if (name) {
          if (el.scrollWidth <= el.clientWidth + 1) return false;
          flashHint(name, 1200, true);   // v3.5.355：点按立刻回显，不排队
          return true;
        }
        const meta = el.dataset.fullMeta;
        if (meta) {
          if (el.scrollHeight <= el.clientHeight + 1) return false;
          flashHint(meta, 1200, true);   // v3.5.355：点按立刻回显，不排队
          return true;
        }
        return false;
      };
      onOverlayDelegated("click", "save-fullname", (e) => {
        if (!e.target || !e.target.closest) return;
        const t = e.target.closest(".slot-title");
        if (showSlotFull(t)) return;
        showSlotFull(e.target.closest(".slot-meta"));
      });
      /* 键盘同一条路：标题/副信息拿到焦点后按 Enter 或空格看全名。
         空格要 preventDefault，否则面板会跟着滚一屏；stopPropagation 免得被全局快捷键当成别的东西。 */
      onOverlayDelegated("keydown", "save-fullname", (e) => {
        if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
        const cur = e.target && e.target.closest ? e.target.closest(".slot-title, .slot-meta") : null;
        if (!cur) return;
        if (cur.tagName === "BUTTON" || cur.querySelector("input, textarea")) return;
        e.preventDefault();
        e.stopPropagation();
        showSlotFull(cur);
      });
    }
    el.overlayBody.querySelectorAll("button[data-act]").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const slot = parseInt(btn.dataset.slot);
        const act = btn.dataset.act;
        /* v3.5.310：覆盖 / 删除 / 导入到有存档的槽都是不可撤销的破坏性操作，此前只有「清空全部」
           有 confirm（v3.4.55），单个槽是点了就生效——手滑一下就丢档。三处统一加二次确认，
           文案带槽号 + 存档名 + 时间，让玩家能确认「我动的是哪一份」。
           注：游戏内快存（quickSave，槽 0）不走这里，快存语义本就是覆盖，不该弹确认。 */
        if (act === "save") {
          const old = Saves.load(slot);
          if (old) {
            const nm = old.name || old.sceneLabel || "未命名存档";
            if (!confirm(`覆盖槽位 ${slot + 1} 的存档「${nm}」（${Saves.formatTime(old.timestamp)}）？\n\n当前进度会写进这个槽，原存档无法恢复。`)) return;
          }
          saveToSlot(slot);
        }
        else if (act === "load") {
          /* v3.5.311：局内读档会整局替换当前进度，先确认（标题页 / 结局屏无进度可丢，不弹）。 */
          if (!confirmLoadOverCurrent(slot)) return;
          loadFromSlot(slot);
        }
        else if (act === "rename") startRenameSlot(slot, mode);
        else if (act === "export") {
          const slotData = Saves.exportSlot(slot);
          if (!slotData) { flashAction("该槽位没有存档"); return; }
          const blob = new Blob([JSON.stringify(slotData, null, 2)], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = `sakura-save-slot${slot + 1}.json`;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          flashAction(`已导出槽位 ${slot + 1}`);
        }
        else if (act === "import") importSlotFromFile(slot, mode);
        else if (act === "del") {
          const gone = Saves.load(slot);
          if (gone) {
            const nm = gone.name || gone.sceneLabel || "未命名存档";
            if (!confirm(`删除槽位 ${slot + 1} 的存档「${nm}」（${Saves.formatTime(gone.timestamp)}）？\n\n此操作不可撤销。`)) return;
          }
          if (Saves.deleteSave(slot)) {
            renderSaveSlots(mode);
            flashAction("已删除");
          } else {
            flashAction("删除失败：浏览器存储不可用");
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
        <input type="range" id="cfg-textspeed" min="5" max="80" value="${escapeHtml(String(s.textSpeed))}"
               aria-label="文字速度（越小越快）" aria-valuetext="${escapeHtml(String(s.textSpeed))}毫秒">
        <span id="cfg-textspeed-val" class="config-val">${escapeHtml(String(s.textSpeed))}ms</span>
      </div>
      <div class="config-row">
        <label>自动模式基础延迟</label>
        <input type="range" id="cfg-autodelay" min="500" max="4000" step="100" value="${escapeHtml(String(s.autoDelay))}"
               aria-label="自动模式基础延迟" aria-valuetext="${escapeHtml((s.autoDelay / 1000).toFixed(1))}秒">
        <span id="cfg-autodelay-val" class="config-val">${escapeHtml((s.autoDelay / 1000).toFixed(1))}s</span>
      </div>
      <div class="config-row"><label>粒子特效</label>
        <select id="cfg-particles" aria-label="粒子特效"><option value="true" ${s.particles ? "selected" : ""}>开启</option><option value="false" ${!s.particles ? "selected" : ""}>关闭</option></select>
      </div>
      <div class="config-row"><label>减少动效</label>
        <select id="cfg-reducemotion" aria-label="减少动效"><option value="true" ${s.reduceMotion ? "selected" : ""}>开启</option><option value="false" ${!s.reduceMotion ? "selected" : ""}>关闭</option></select>
      </div>
      <!-- v3.5.294：这一行三个选项文案最长（自动（低配关闭）），320@130% 下 select 需要 192px，
           而标签后只剩 146px——不管怎么缩短都会差几像素换行，落成「标签一行、下拉在左缩进」的错位观感。
           窄屏改为整行分区：标签独占一行、下拉满宽，看起来是刻意分组。 -->
      <div class="config-row config-row--wide-select"><label>界面模糊</label>
        <select id="cfg-blur" aria-label="界面模糊">
          <option value="auto" ${s.blurAuto !== false ? "selected" : ""}>自动（低配关闭）</option>
          <option value="on" ${s.blurAuto === false && s.blurEffects !== false ? "selected" : ""}>始终开启</option>
          <option value="off" ${s.blurAuto === false && s.blurEffects === false ? "selected" : ""}>始终关闭</option>
        </select>
      </div>
      <div class="config-row">
        <label>界面字号</label>
        <input type="range" id="cfg-fontscale" min="0.9" max="1.3" step="0.05" value="${escapeHtml(String(s.fontScale ?? 1))}"
               aria-label="界面字号" aria-valuetext="${escapeHtml(String(Math.round((s.fontScale ?? 1) * 100)))}%">
        <span id="cfg-fontscale-val" class="config-val">${Math.round((s.fontScale ?? 1) * 100)}%</span>
      </div>
      <div class="config-row"><label>背景音乐</label>
        <select id="cfg-bgm" aria-label="背景音乐"><option value="true" ${s.bgm ? "selected" : ""}>开启</option><option value="false" ${!s.bgm ? "selected" : ""}>关闭</option></select>
      </div>
      <!-- v3.5.456：v3.5.455 的提示只停留 1.8 秒 —— 玩家事后回到设置，仍然只看到「开启」这两个字，
           而音乐可能正被系统拦着。这里把真实状态补成一行常驻说明：默认 hidden（正常情况布局零变化），
           只有「被拦」「退化为合成音」这两种非正常态才出现。 -->
      <div class="config-row config-row--bgm-state" id="cfg-bgm-state" role="status" aria-live="polite" hidden>
        <span class="config-state-text"></span>
        <button type="button" class="config-state-retry" hidden>立即重试</button>
      </div>
      <!-- v3.5.293：试听按钮原来和滑杆同排，320@130% 下滑杆只剩 88px。改成两段结构：
           「标签 … 试听」一行、「滑杆 数值」一行——用 flex-basis:100% 的包裹层强制换行，
           这样不论界面字号是 100% 还是 130% 都不会再把滑杆挤窄（靠 order 的写法在 100% 档会四条挤一行）。 -->
      <div class="config-row config-row--sfx">
        <label>音效音量</label>
        <button id="cfg-sfx-test" type="button" class="config-sfx-test" aria-label="试听音效">▶ 试听</button>
        <div class="config-slider-line">
          <input type="range" id="cfg-sfxvolume" min="0" max="1" step="0.1" value="${escapeHtml(String(s.sfxVolume ?? 0.6))}"
                 aria-label="音效音量" aria-valuetext="${escapeHtml(String(Math.round((s.sfxVolume ?? 0.6) * 100)))}%">
          <span id="cfg-sfxvolume-val" class="config-val">${Math.round((s.sfxVolume ?? 0.6) * 100)}%</span>
        </div>
      </div>
      <!-- v3.5.458：音效行一直有「▶ 试听」，音乐行没有 —— 玩家拖 BGM 音量滑杆时听不到任何反馈
           （音乐没在播/被系统拦着/已关掉时尤其完全没有声），只能凭猜。这里补齐对称性：
           按钮点一下重起播并回报结果，滑杆松手也静默试一次（与音效行 onchange 的口径一致）。
           结构沿用 v3.5.293 为音效行定的两段式（标签+试听一行、滑杆+数值一行），
           否则 320@130% 下按钮会把滑杆挤到只剩 80px。 -->
      <div class="config-row config-row--sfx">
        <label>背景音乐音量</label>
        <button id="cfg-bgm-test" type="button" class="config-sfx-test" aria-label="试听背景音乐">▶ 试听</button>
        <div class="config-slider-line">
          <input type="range" id="cfg-bgmvolume" min="0" max="1" step="0.1" value="${escapeHtml(String(s.bgmVolume ?? 0.4))}"
                 aria-label="背景音乐音量" aria-valuetext="${escapeHtml(String(Math.round((s.bgmVolume ?? 0.4) * 100)))}%">
          <span id="cfg-bgmvolume-val" class="config-val">${Math.round((s.bgmVolume ?? 0.4) * 100)}%</span>
        </div>
      </div>
      <div class="config-row">
        <label style="color:#ff8888;">清空所有存档与图鉴</label>
        <button id="cfg-clear" style="padding:8px 16px;background:rgba(255,80,80,0.4);border:1px solid rgba(255,100,100,0.6);border-radius:8px;color:#fff;cursor:pointer;font-family:inherit;font-size:calc(13px * var(--ui-scale, 1));">清空</button>
      </div>
      <div class="config-row config-data-actions">
        <label>数据备份</label>
        <div>
          <button id="cfg-export" type="button">导出 JSON</button>
          <button id="cfg-import" type="button">导入 JSON</button>
          <input id="cfg-import-file" type="file" accept="application/json,.json" hidden aria-hidden="true">
        </div>
      </div>
      <div class="config-row"><label style="color:rgba(255,200,220,0.6);">已通关周目数</label><span style="color:#ffb8c8;">${state.playCount}</span></div>
      <div class="config-account-section" id="cfg-account"></div>
    `;
    const ts = document.getElementById("cfg-textspeed");
    const tsVal = document.getElementById("cfg-textspeed-val");
    ts.oninput = () => { tsVal.textContent = ts.value + "ms"; ts.setAttribute("aria-valuetext", ts.value + "毫秒"); Saves.updateSetting("textSpeed", parseInt(ts.value)); };
    const ad = document.getElementById("cfg-autodelay");
    const adVal = document.getElementById("cfg-autodelay-val");
    /* v3.5.312：延迟行原来显示「4000ms」，比其它行数值（「80ms」「130%」）宽 20px，把这一行的
       滑杆压短——320×480@130% 五条滑杆右端 217/197/217/217/217。改成秒（step 100ms = 0.1s，无损），
       五条数值都落在 4 个字符内，滑杆长度与右端一起对齐（右端全部 217、长度全部 175）。 */
    ad.oninput = () => { adVal.textContent = (ad.value / 1000).toFixed(1) + "s"; ad.setAttribute("aria-valuetext", (ad.value / 1000).toFixed(1) + "秒"); Saves.updateSetting("autoDelay", parseInt(ad.value)); };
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
    /* v3.5.456：把「玩家以为开了、其实没播起来」这件事常驻到设置里。
       数据来自 __game.bgmState()（v3.5.453 的只读诊断口，v3.5.455 补了 blocked）。
       hidden 默认 → 正常态不新增任何布局；只有异常态才多一行。 */
    const bgmStateRow = document.getElementById("cfg-bgm-state");
    const syncBgmState = () => {
      if (!bgmStateRow) return;
      const st = (typeof window.__game?.bgmState === "function") ? window.__game.bgmState() : null;
      const text = bgmStateRow.querySelector(".config-state-text");
      let msg = "";
      if (st && st.enabled) {
        if (st.blocked) msg = "⚠ 音乐被系统拦下，点一下屏幕即可播放";
        else if (st.program) msg = "当前为合成音（音频文件不可用）";
      }
      bgmStateRow.hidden = !msg;
      if (text) text.textContent = msg;
      // v3.5.457：只有「被拦」这种玩家能自救的状态才给按钮；合成音是资源问题，重试没意义
      const retryBtn = bgmStateRow.querySelector(".config-state-retry");
      if (retryBtn) retryBtn.hidden = !(st && st.enabled && st.blocked);
    };
    const bgmRetryBtn = bgmStateRow?.querySelector(".config-state-retry");
    if (bgmRetryBtn) {
      bgmRetryBtn.onclick = async () => {
        if (typeof window.__game?.retryBgm !== "function") return;
        bgmRetryBtn.disabled = true;
        bgmRetryBtn.textContent = "重试中…";
        let r = { ok: false };
        try { r = await window.__game.retryBgm(); } catch (e) { r = { ok: false }; }
        bgmRetryBtn.disabled = false;
        bgmRetryBtn.textContent = "立即重试";
        flashAction(r.ok ? "音乐已恢复播放" : "仍无法播放，请检查设备静音或音量", 2000);
        syncBgmState();
      };
    }
    syncBgmState();
    /* 引擎在状态变化时会派发 game:bgmstate（被拦 / 恢复 / 停播），面板开着就即时刷新 */
    const onBgmState = () => { if (!bgmStateRow.isConnected) { document.removeEventListener("game:bgmstate", onBgmState); return; } syncBgmState(); };
    document.addEventListener("game:bgmstate", onBgmState);
    document.getElementById("cfg-bgm").onchange = (e) => {
      Saves.updateSetting("bgm", e.target.value === "true");
      if (Saves.settings.bgm && state.currentBg) playBgmForScene(state.currentBg);
      else stopBgm();
      syncBgmState();
    };
    const sfxSlider = document.getElementById("cfg-sfxvolume");
    const sfxVal = document.getElementById("cfg-sfxvolume-val");
    sfxSlider.oninput = () => {
      const v = parseFloat(sfxSlider.value);
      sfxVal.textContent = Math.round(v * 100) + "%";
      sfxSlider.setAttribute("aria-valuetext", Math.round(v * 100) + "%");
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
    /* v3.5.458：音乐试听 —— 复用 457 的 retryBgm（重起播 + 650ms 真判定），
       这样「试听」与状态行「立即重试」走同一条路（同一件事只留一份实现）。
       按钮给了结果提示；滑杆松手静默试一次，不打扰玩家。 */
    const bgmTestBtn = document.getElementById("cfg-bgm-test");
    const previewBgm = async (quiet) => {
      if (!Saves.settings.bgm) {
        if (!quiet) flashAction("背景音乐已关闭，先打开再试听", 1800);
        return { ok: false };
      }
      let r = { ok: false };
      try { r = (await window.__game?.retryBgm?.()) || { ok: false }; } catch (e) { r = { ok: false }; }
      if (!quiet) {
        const vol = Math.round((Saves.settings.bgmVolume ?? 0.4) * 100);
        flashAction(r.ok ? "背景音乐已在播放（音量 " + vol + "%）" : "音乐被系统拦下：点一下屏幕，或检查设备静音", 2200);
      }
      return r;
    };
    if (bgmTestBtn) bgmTestBtn.onclick = () => { previewBgm(false); };
    const bgmSlider = document.getElementById("cfg-bgmvolume");
    const bgmVal = document.getElementById("cfg-bgmvolume-val");
    bgmSlider.oninput = () => {
      const v = parseFloat(bgmSlider.value);
      bgmVal.textContent = Math.round(v * 100) + "%";
      bgmSlider.setAttribute("aria-valuetext", Math.round(v * 100) + "%");
      Saves.updateSetting("bgmVolume", v);
      if (typeof setBgmVolume === "function") setBgmVolume(v);
      else {
        if (bgmGain) bgmGain.gain.value = v;
        // 真实 BGM 直接改音量（淡入过程中目标值也由 fadeBgm 每帧重读）
        if (bgmAudioEl) bgmAudioEl.volume = v;
      }
    };
    /* v3.5.458：松手时静默试听一次 —— 与音效行 「滑杆松手也试听一次」同一口径。
       音乐没在播（标题页回来 / 被拦过 / 刚打开过）时，这样一拖就能听出音量是否合适。 */
    bgmSlider.onchange = () => {
      if ((Saves.settings.bgmVolume ?? 0.4) > 0) previewBgm(true);
    };
    // v3.3.12：界面字号缩放滑杆
    const fontSlider = document.getElementById("cfg-fontscale");
    const fontVal = document.getElementById("cfg-fontscale-val");
    fontSlider.oninput = () => {
      const v = parseFloat(fontSlider.value);
      fontVal.textContent = Math.round(v * 100) + "%";
      fontSlider.setAttribute("aria-valuetext", Math.round(v * 100) + "%");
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
      // v3.5.459：文件名日期按本地时区（此前 toISOString() 是 UTC，东八区凌晨会写成昨天）
      link.download = `sakura-letters-backup-${Saves.localDateStamp()}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
      flashAction(backup.incompleteKeys && backup.incompleteKeys.length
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
          /* v3.5.351：导入后同样要刷角标 —— 备份里可能带着未读消息 / 未看动态 */
          updateInboxBadge();
          updateMomentsBadge();
          state.playCount = Saves.getFlag("playCount", 0);
          state.loopCount = Saves.getFlag("loopCount", 0);
          // 会话切换由引擎注册的导入回调统一处理；这里只兜底
          if (state.inGame) {
            closeOverlay();
            backToTitle();
            flashAction("备份已导入，请点「继续游戏」恢复");
          }
        } catch (e) {
          flashAction("导入失败：备份格式无效或存储不可用");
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
          flashAction("清空失败：浏览器存储不可用");
          return;
        }
        state.playCount = 0;
        state.visitedNodes = {};
        /* v3.5.370：累计探索度也要一起清。Saves.clearAll() 只清存储，内存里这份如果不重置，
           玩家清空后再走一个节点就会触发 flush，把清空前的累计原样写回 —— 等于「清空」被撤销。 */
        state.exploredNodes = {};
        state.loopCount = 0;
        state.variables = createDefaultVariables();
        // v3.4.55：通知账号模块暂停自动同步——此前清空后自动同步照常工作，
        // 重新开局的第一次自动存档就把空状态推上了云端，原云端存档被覆盖
        const paused = typeof window.AccountUI?.onLocalCleared === "function";
        if (paused) window.AccountUI.onLocalCleared();
        /* v3.5.351：清空只删了存储，顶栏红点（收件箱 / 朋友圈）还挂着清空前的数字，
           玩家点进去发现是空的。清完立刻同步两个角标。 */
        updateInboxBadge();
        updateMomentsBadge();
        flashAction(hasCloud ? "已清空本机存档；自动同步已暂停，云端存档未动" : "已清空");
        closeOverlay();
      }
    };
    // 账号与云存档：可选增强；v3.4.98 起账号模块按需加载。
    // 打开设置时若模块还没到，先加载，再把 AccountUI 挂到当前设置面板。
    const mountAccount = () => {
      if (!window.AccountUI || typeof window.AccountUI.mount !== "function") return;
      const host = document.getElementById("cfg-account");
      if (host && el.overlayTitle.textContent === "设置") window.AccountUI.mount(host);
    };
    if (window.AccountUI) mountAccount();
    else if (typeof window.__loadAccount === "function") {
      window.__loadAccount().then(mountAccount).catch(() => {});
    }
  }

  // v3.5.219：中文避头尾禁则（与 engine.js 的 kinsokuText 保持一致）。
  // 在这些禁止落行首的字符前插入 U+2060 WORD JOINER，窄屏下不再出现「——」孤悬行首。
  const KINSOKU_TRIGGER = /([\u2014\u2026\u3001\u3002\uff0c\uff1f\uff01\uff1b\uff1a\u201d\u300b\u300d\uff09\u300f\u3011,.;:?!)\]%])/g;
  const kinsoku = (s) => String(s ?? "").replace(KINSOKU_TRIGGER, "\u2060$1");
  /* v3.5.330：信件记录的 answers 有三种形态——字符串（选项式回信）、
     {content, matched}（自由写信）、{value, text}（选择回响）。历史版本回看要走同一套取文逻辑。 */
  const answerText = (raw) => (typeof raw === "string" ? raw
    : (raw && (raw.content || raw.text)) || "");

  function renderHistory() {
    const letters = Saves.getLetters();
    const echoes = Object.entries(letters)
      .filter(([id]) => String(id).startsWith("echo:"))
      .map(([id, rec]) => ({ id, answers: rec.answers || rec, ts: rec.ts }));
    /* v3.5.326：「回响」页此前只列 echo: 前缀的回声选择，玩家自己寄出的信（自由写信写满 200 字、
       或选项式回信）全都不在里面——写完再想回看，翻遍面板也找不到。这里把非 echo: 的信件记录
       一并列出来（数据一个字节没动，只扩展展示）。 */
    const written = Object.entries(letters)
      .filter(([id]) => !String(id).startsWith("echo:"))
      .map(([id, rec]) => ({ id, rec, ts: rec.ts || 0 }))
      .sort((a, b) => b.ts - a.ts);
    const echoCount = echoes.length + written.length;
    /* v3.5.327：这两颗切换按钮此前只是普通 button —— 读屏念「对话 按钮 / 回响 按钮」，
       听不出当前停在哪一页，键盘也只能 Tab 过去看不出选中态。补 tablist / tab / aria-selected
       与 aria-controls（面板就是 overlay-body 本身，id 固定）。 */
    const tabSel = (name) => (historyTab === name ? "true" : "false");
    const tabs = `<div role="tablist" style="display:flex;gap:8px;margin-bottom:12px;">
      <button role="tab" aria-selected="${tabSel("dialog")}" aria-controls="overlay-body" data-tab="dialog" style="flex:1;padding:8px;background:${historyTab === "dialog" ? "rgba(180,80,120,0.7)" : "rgba(255,255,255,0.08)"};border:1px solid rgba(255,200,220,0.3);border-radius:8px;color:#ffd8e4;cursor:pointer;font-family:inherit;font-size:calc(13px * var(--ui-scale, 1));">对话</button>
      <button role="tab" aria-selected="${tabSel("echo")}" aria-controls="overlay-body" data-tab="echo" style="flex:1;padding:8px;background:${historyTab === "echo" ? "rgba(180,80,120,0.7)" : "rgba(255,255,255,0.08)"};border:1px solid rgba(255,200,220,0.3);border-radius:8px;color:#ffd8e4;cursor:pointer;font-family:inherit;font-size:calc(13px * var(--ui-scale, 1));">回响${echoCount ? ` (${echoCount})` : ""}</button>
    </div>`;

    if (historyTab === "echo") {
      if (!echoCount) {
        el.overlayBody.innerHTML = tabs + '<div style="text-align:center;color:rgba(255,255,255,0.62);padding:40px;">还没有留下选择——你的每一次回答，都会在这里留下回响</div>';
      } else {
        const sectionHead = (text) => `<div style="font-size:calc(13px * var(--ui-scale, 1));color:#c8a8e0;letter-spacing:3px;margin:4px 0 10px;">${text}</div>`;
        /* v3.5.330：同一封信重写不再覆盖 —— saves.js 的 saveLetter 会把旧内容推进 history
           （最多 letterHistoryMax 版，最新在前）。说明里的数字只从 Saves 取，拿不到就不写，
           避免面板里再硬编码一个「5」跟存储层走偏。旧存档没有 history 字段，照常只显示当前版。 */
        const histMax = Number(window.Saves && window.Saves.letterHistoryMax) || 0;
        const writtenNote = written.length && histMax
          ? `<div class="history-limit-note">同一封信重写会保留此前写过的内容（最多 ${histMax} 版），点「展开」可回看</div>`
          : "";
        const writtenHtml = written.length ? sectionHead("✦ 你写下的信") + writtenNote + written.map((l) => {
          /* v3.5.326：信件记录是按 letter.id 存的（如 true_letter_free），与所在节点 id
             （true_break_4）不是同一个键，直接 getScript()[id] 必然查不到、只能显示「一封信」。
             先按节点 id 查，查不到再在剧本里反查 node.letter.id === 记录键 的节点，
             这样玩家能在信旁边看到当时是哪一幕。旧存档里节点已删除时仍退回「一封信」。 */
          let node = getScript()[l.id];
          /* v3.5.331：「改回这一版」要按节点 id 跳回去，而记录键是 letter.id（两者不是同一个键），
             所以反查时把命中的节点 key 一起留下；查不到节点时不给回填按钮（跳过去也是空）。 */
          let nodeKey = node ? l.id : "";
          if (!node) {
            const script = getScript();
            for (const key in script) {
              const candidate = script[key];
              if (candidate && candidate.letter && candidate.letter.id === l.id) { node = candidate; nodeKey = key; break; }
            }
          }
          const where = node && node.text ? node.text.slice(0, 24) + "…" : "一封信";
          const raw = l.rec && (l.rec.answers !== undefined ? l.rec.answers : l.rec.content);
          const what = answerText(raw);   // v3.5.330：与历史版本共用同一套取文逻辑
          /* v3.5.330：旧版本折叠在「展开此前 N 版」后面，默认收起（回响页本来就很长），
             展开后逐版标「第 N 版」并带时间，玩家能确认自己上次到底写了什么。 */
          const hist = Array.isArray(l.rec && l.rec.history) ? l.rec.history : [];
          const olderHtml = hist.length ? `<button type="button" class="history-more" data-more="${escapeHtml(l.id)}" aria-expanded="false">展开此前 ${hist.length} 版</button>
            <div class="history-older" data-older="${escapeHtml(l.id)}" hidden>${hist.map((h, i) => {
              const oldWhat = answerText(h.answers);
              const when = h.ts ? Saves.formatTime(h.ts) : "";
              /* v3.5.331：只能看不能回去，玩家想「还是第一版写得好」时要自己重打一遍。
                 这里给一条回填通道：点它跳回那封信、把这一版正文填进输入框（不自动寄出）。
                 旧存档里节点已删（拿不到 nodeKey）时不渲染按钮，避免点了跳到空处。 */
              const restoreBtn = nodeKey && String(oldWhat || "").trim()
                ? `<button type="button" class="history-restore" data-restore-node="${escapeHtml(nodeKey)}" data-restore-letter="${escapeHtml(l.id)}" data-restore-idx="${i}" aria-label="把第 ${hist.length - i} 版填回写信框">改回这一版</button>`
                : "";
              return `<div class="h-old"><div class="h-old-tag">第 ${hist.length - i} 版${when ? " · " + escapeHtml(when) : ""}</div>
                <div class="h-text">${kinsoku(escapeHtml(oldWhat))}</div>${restoreBtn}</div>`;
            }).join("")}</div>` : "";
          return `<div class="history-entry">
            <div class="h-speaker">你写的信 · ${escapeHtml(where)}</div>
            <div class="h-text">${kinsoku(escapeHtml(what))}</div>
            ${olderHtml}
          </div>`;
        }).join("") : "";
        const echoHtml = echoes.length ? sectionHead("✦ 留下过的回答") + echoes.slice().sort((a, b) => b.ts - a.ts).map((l) => {
          const nodeId = String(l.id).slice(5);
          const node = getScript()[nodeId];
          const where = node ? (node.text || "").slice(0, 24) + "…" : "那一刻";
          // v3.4.4：自由回信（answers.content）与选择回响（answers.text）都入列
          const what = (l.answers && (l.answers.text || l.answers.content)) || JSON.stringify(l.answers || "");
          return `<div class="history-entry">
            <div class="h-speaker">你的选择 · ${escapeHtml(where)}</div>
            <div class="h-text">${kinsoku(escapeHtml(what))}</div>
          </div>`;
        }).join("") : "";
        el.overlayBody.innerHTML = tabs + writtenHtml + echoHtml;
      }
      el.overlayBody.querySelectorAll("button[data-tab]").forEach((b) => {
        b.onclick = () => { historyTab = b.dataset.tab; renderHistory(); };
      });
      /* v3.5.331：展开/收起旧版本（默认收起；aria-expanded 同步，读屏能听出状态） */
      el.overlayBody.querySelectorAll("button[data-more]").forEach((btn) => {
        btn.onclick = () => {
          const box = el.overlayBody.querySelector(`[data-older="${btn.dataset.more}"]`);
          if (!box) return;
          const open = box.hasAttribute("hidden");
          if (open) box.removeAttribute("hidden"); else box.setAttribute("hidden", "");
          btn.setAttribute("aria-expanded", open ? "true" : "false");
          btn.textContent = open ? "收起此前版本" : `展开此前 ${box.children.length} 版`;
        };
      });
      /* v3.5.331：「改回这一版」→ 就地确认（跳回那封信会离开当前进度，误触代价不小）。
         不用原生 confirm：本作窄屏/触屏上原生弹窗既难看又会顶掉键盘避让。
         确认后交给引擎回填；引擎返回 false（节点已删）时保留确认条，玩家可以取消。 */
      el.overlayBody.querySelectorAll("button[data-restore-node]").forEach((btn) => {
        btn.onclick = () => {
          const row = btn.closest(".h-old");
          if (!row || row.querySelector(".h-restore-confirm")) return;
          const nodeId = btn.dataset.restoreNode;
          const letterId = btn.dataset.restoreLetter;
          const idx = Number(btn.dataset.restoreIdx || 0);
          btn.setAttribute("hidden", "");
          const bar = document.createElement("div");
          bar.className = "h-restore-confirm";
          bar.innerHTML = `<span class="h-restore-tip">会回到那封信重新填写，当前进度不会自动保存。</span>
            <button type="button" class="h-restore-yes">确认改回</button>
            <button type="button" class="h-restore-no">取消</button>`;
          row.appendChild(bar);
          bar.querySelector(".h-restore-no").onclick = () => {
            bar.remove();
            btn.removeAttribute("hidden");
          };
          bar.querySelector(".h-restore-yes").onclick = () => {
            const rec = Saves.getLetter(letterId);
            const entry = rec && Array.isArray(rec.history) ? rec.history[idx] : null;
            const text = answerText(entry && entry.answers);
            const restore = window.__game && window.__game.restoreLetterDraft;
            const done = typeof restore === "function" && text && restore(nodeId, text);
            if (!done) {
              // 存档里那一条已经没了：不要静默什么都不做
              bar.querySelector(".h-restore-tip").textContent = "这一版正文已不在存档里，无法回填。";
              bar.querySelector(".h-restore-yes").setAttribute("hidden", "");
            }
          };
        };
      });
      return;
    }

    /* v3.5.328：历史记录是有上限的（engine 的 MAX_HISTORY，超出从头部移出），但界面从没说过——
       玩家玩到上限后回看早期剧情只发现「没了」，没有任何解释，也不知道自己能回看多远。
       说明必须用真实条数与真实上限，所以上限只从 window.__game.maxHistory 取（拿不到就不显示，
       宁可不写也不写错数字）。 */
    const histLimit = Number(window.__game && window.__game.maxHistory) || 0;
    const histCount = state.history.length;
    const histNote = !histLimit ? ""
      : (histCount >= histLimit
        ? `<div class="history-limit-note">只保留最近 ${histLimit} 条对话——更早的已随剧情移出</div>`
        : `<div class="history-limit-note">显示最近 ${histCount} 条对话（最多保留 ${histLimit} 条）</div>`);
    if (!state.history.length) {
      el.overlayBody.innerHTML = tabs + '<div style="text-align:center;color:rgba(255,255,255,0.62);padding:40px;">暂无历史记录</div>';
    } else {
      el.overlayBody.innerHTML = tabs + histNote + state.history.slice().reverse().map((h) =>
        `<div class="history-entry">
          <div class="h-speaker">${escapeHtml(h.speaker)}</div>
          <div class="h-text">${kinsoku(escapeHtml(h.text))}</div>
        </div>`
      ).join("");
    }
    el.overlayBody.querySelectorAll("button[data-tab]").forEach((b) => {
      b.onclick = () => { historyTab = b.dataset.tab; renderHistory(); };
    });
  }

  function renderStats() {
    const totalNodes = Object.keys(getScript()).length;
    /* v3.5.369：剧情进度改为跨局累计的探索度（state.exploredNodes）。
       旧版取 state.visitedNodes（本周目），新开一局就归零，与同面板累计的
       结局 / CG / 关键词对不上；老版本 state 里没有 exploredNodes 时回退旧口径。 */
    const visited = Object.keys(state.exploredNodes || state.visitedNodes || {}).length;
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
    /* v3.5.305：八张统计卡原来是八条单列大卡（内联 margin-bottom 各自撑开），
       844×390 @130% 面板正文区宽 718px 却只排一列、首屏只容得下 2 张（第 3 张被面板底切掉），
       玩家想看「累计时长」要滚 6 屏；同一面板里流程图/图鉴早就是多列网格。
       改为外层 .stat-grid 自动网格（窄屏 1 列、宽屏 2 列），卡间距交给 gap。

       v3.5.439：卡片样式从内联搬到 CSS class（.stat-card / .stat-row / .stat-label / .stat-value /
       .stat-bar / .stat-bar-fill）。内联样式带 !important 级别的优先级，媒体查询根本改不动它 ——
       320×480 下 .stat-grid 只能排 1 列（内容区 251px < minmax 的 280px），八张卡各占一行、
       正文高 604px、视口只有 308px：首屏 3 张、看「累计时长」要滚 2 屏。搬到 class 后
       窄档（≤360px）走 2 列紧凑排版，八张一屏看完（见 css/style.css 同名注释）。 */
    el.overlayBody.innerHTML = `<div class="stat-grid">${rows.map(([label, val, pct]) => `
      <div class="stat-card">
        <div class="stat-row">
          <span class="stat-label">${label}</span>
          <span class="stat-value">${val}</span>
        </div>
        ${pct === null ? "" : `<div class="stat-bar"><div class="stat-bar-fill" style="width:${Math.round(pct * 100)}%;"></div></div>`}
      </div>`).join("")}</div>`;
  }

  /* v3.5.364：图鉴「新」角标。面板打开时由引擎记下待标记的类，渲染时把「还没看过」的条目挂上「新」，
     关闭面板才真正标记已读 —— 否则「一进图鉴就清零」，玩家永远看不到哪几张是新的（13 张结局 / 数十张 CG 看不完）。 */
  function galleryNewSet(kind) {
    try { return window.__gaymeGalleryNewSet?.(kind) || new Set(); } catch (_) { return new Set(); }
  }
  const galNewTag = `<span class="gal-new">新</span>`;

  /* v3.5.365：图鉴「新」角标有个致命前提被漏掉了 —— CG 图鉴首批只渲染 4 张（滚动到哨兵才追加），
     新解锁的 CG 若排在 CGS 列表第 5 张之后，玩家打开面板时**角标在还没渲染出来的卡上**：
     红点亮着、面板里一个「新」都看不到，只能一路滚到列表末尾自己找。
     结局图鉴 13 张、关键词一本十几条同理（角标在下面，玩家只看得到第一屏）。
     所以面板顶部补一条「本页 N 项新解锁」，点一下定位到第一条，「新」才真的看得见。 */
  /* v3.5.365 定稿二：定位条必须**零占用**正文布局高度。
     第一版做成整行按钮（+26px）→ 844×390@130% 首屏完整 CG 卡 4 → 0（1bk 判 ≥3 打红）；
     第二版塞进进度标题行（仍 +2~26px）→ 同一个用例仍然 fully = 0（该档本来就卡在临界）。
     所以最初做成浮在**面板底部中央**的胶囊：挂在 `.overlay-panel` 上、`position:absolute` 脱流。

     v3.5.372：这个「浮在正文之上」的选择本身有新代价 —— 浮层重叠普查（tools/qa-overlap.mjs，
     320×480@130% / 844×390@130% / 390×844 三档）实测 12 处 `.gal-banner` 压在卡片文字上：
     关键词页 6 处、结局图鉴 6 处，被压的是 `.g-title`（「？？？？」「真结局 · 林诗雨」这类卡名），
     最大一块 239px²。与 v3.5.280 修掉的「圆形 ↓ 浮标压字」是同一个错：**浮在内容之上的东西一定会压东西**。
     现在改挂到 `.overlay-header` 的标题行里（关闭键左侧）——标题行本来就占着高度，
     banner 高 4+17+4≈25px < 关闭键 32px，header 一个像素都不会变高，
     对正文布局仍然是零占用（1bk 首屏卡数不变），但**永远不会压到任何卡片**。
     窄屏文字收成「N 项新」（header 在 320 宽下留给它的只有约 118px），
     完整语义走 aria-label。 */
  function showGalBanner(count, kind) {
    const body = el.overlayBody;
    const panel = body && body.closest(".overlay-panel");
    if (!panel) return null;
    panel.querySelectorAll(".gal-banner").forEach((n) => n.remove());
    if (!count) return null;
    const head = panel.querySelector(".overlay-header");
    const closeBtn = head && head.querySelector(".overlay-close");
    if (!head || !closeBtn) return null;
    const narrow = (window.innerWidth || 1280) <= 480;
    const label = narrow ? `${count} 项新` : `本页 ${count} 项新解锁，点此定位`;
    closeBtn.insertAdjacentHTML("beforebegin",
      `<button type="button" class="gal-banner" data-gal-locate="${kind}" aria-label="本页 ${count} 项新解锁，点此定位">
        <span class="gal-banner-dot" aria-hidden="true"></span>${label}
      </button>`);
    return head.querySelector(".gal-banner");
  }
  // 滚动到第一个「新」并短暂描边高亮（三类面板共用）
  function locateFirstNew(root) {
    const tag = root.querySelector(".gal-new");
    const card = tag && tag.closest(".gallery-card, .cg-card");
    if (!card) return false;
    /* v3.5.427：目标卡可能落在默认折叠的段里（关键词面板的「已合成概念」）。
       hidden 容器内元素的 rect 全是 0，scrollIntoView 既不报错也不生效 ——
       定位条写着「本页 N 项新解锁」，点下去屏幕上什么都不动，玩家只会当成按钮坏了。
       先找最近的 [hidden] 祖先，按它的 id 反查折叠按钮并触发（复用同一套 sync，aria/箭头一起更新）。 */
    const hiddenBox = card.closest("[hidden]");
    if (hiddenBox && hiddenBox.id) {
      const toggle = root.querySelector(`button[aria-controls="${hiddenBox.id}"]`);
      /* 同步点开（toggle.onclick 里只改 hidden 与 aria，不重建 DOM），
         随后 range 一帧再滚动 —— smooth 滚动对「刚 display 出来的元素」在部分引擎里会算错起点。 */
      if (toggle) toggle.click();
    }
    card.scrollIntoView({ block: "center", behavior: "smooth" });
    card.classList.add("gal-flash");
    setTimeout(() => card.classList.remove("gal-flash"), 1600);
    return true;
  }

  function renderGallery() {
    // 收集进度（v3.3.1）：已解锁结局 / 总结局，让玩家看到收集缺口
    const unlockedCount = ENDINGS.filter((e) => Saves.isEndingUnlocked(e.id)).length;
    // v3.5.308：加 .cg-progress 作为三个收集面板的统一钩子（本面板内部仍走内联样式，矮屏压缩只作用于 CG 图鉴）
    const newEndings = galleryNewSet("endings");
    const progressBar = `<div class="cg-progress">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:8px;">
        <span style="font-size:calc(14px * var(--ui-scale, 1));color:#ffd8e4;letter-spacing:3px;">✦ 结局收集</span>
        <span style="font-size:calc(13px * var(--ui-scale, 1));color:#ffb8c8;">${unlockedCount} / ${ENDINGS.length}</span>
      </div>
      <div style="height:8px;background:rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;">
        <div style="height:100%;width:${Math.round((unlockedCount / ENDINGS.length) * 100)}%;background:linear-gradient(90deg,#ffb8c8,#c8a8e0);border-radius:4px;"></div>
      </div>
    </div>`;
    const galBtn = showGalBanner(newEndings.size, "endings");
    el.overlayBody.innerHTML = progressBar + `<div class="gallery-grid">` + ENDINGS.map((e) => {
      const unlocked = Saves.isEndingUnlocked(e.id);
      return `<div class="gallery-card ${unlocked ? "unlocked" : "locked"}">
        <div class="g-type g-type-ending">${e.type} · ${e.heroine}${unlocked && newEndings.has(e.id) ? galNewTag : ""}</div>
        <div class="g-title">${unlocked ? e.title : "？？？？"}</div>
        <div class="g-desc">${unlocked ? e.desc : "尚未解锁"}</div>
        ${unlocked && e.note ? `<div style="margin-top:6px;font-size:calc(11px * var(--ui-scale, 1));line-height:1.6;color:rgba(255,224,236,0.78);">${escapeHtml(e.note)}</div>` : ""}
      </div>`;
    }).join("") + "</div>";
    galBtn?.addEventListener("click", () => locateFirstNew(el.overlayBody));
  }

  function renderAbout() {
    // v3.4.97：关于页 HTML 拆到 js/ui/about-route.js；标题页空闲时由 __loadRoute 预取。
    // 未预取完成就点击时先显示轻量占位，模块到达后只在「关于」仍打开时补渲染。
    if (window.SakuraAbout) {
      window.SakuraAbout.mount(el.overlayBody, {
        GAME_VERSION, GAME_CHANGELOG, state, escapeHtml, renderPersonalityCard,
      });
      return;
    }
    el.overlayBody.innerHTML = `<div data-about-loading style="text-align:center;padding:80px 10px;color:rgba(255,200,220,0.65);letter-spacing:2px;">正在准备关于页…</div>`;
    const loadRoute = window.__loadRoute;
    if (typeof loadRoute !== "function") {
      el.overlayBody.innerHTML = `<div style="text-align:center;padding:80px 10px;color:rgba(255,200,220,0.65);">关于页加载失败，请刷新重试。</div>`;
      return;
    }
    loadRoute("about").then(() => {
      if (el.overlayTitle.textContent === "关于" && el.overlayBody.querySelector("[data-about-loading]")) {
        renderAbout();
      }
    }).catch(() => {
      if (el.overlayTitle.textContent === "关于") {
        el.overlayBody.innerHTML = `<div style="text-align:center;padding:80px 10px;color:rgba(255,200,220,0.65);">关于页加载失败，请检查网络后重试。</div>`;
      }
    });
  }

  /* v3.5.419：缺料清单默认折叠。零关键词的新玩家打开 🔑 时，「尚缺材料」11 条在 320×480@130%
     下铺成 2242px（每条 ≈204px，五个 chip 换三行），把「已发现关键词」推到 7 屏之后 ——
     面板首屏全是「你还差这个、还差那个」，玩家自己有什么反而看不到。
     折叠不是隐藏信息：标题行写明条数与「✕ 是还没集到的词」，点开就是完整清单，状态在本次会话内保留。 */
  let composeLackOpen = false;
  /* v3.5.426：「已合成概念」区同样默认折叠。11 条配方全合成后，320×480@130% 下这段是
     一叠「合成概念 / 名字 / 一行说明」的卡（每张 ≈150px），把下面的「记忆片段」推到第 6 屏之后 ——
     而面板的主要用途是「我现在有什么词、下一步合什么」，已合成是回看性质的内容。
     折叠头保留条数与最新一件的名字（成就感不被折掉），点开是完整卡；状态与缺料清单一样存会话级。 */
  let composeDoneOpen = false;
  /* v3.5.428：「记忆片段（循环保留）」同理默认折叠。满收集（11 词 / 10 合成 / 8 段记忆）时，
     320×480@130% 这段是 1300px（≈4.3 屏），「已发现关键词」被推到第 10 屏（3094）；
     390×844 段高 714、关键词在 2117。记忆是收藏回看性质，玩家打开 🔑 的主要目的仍是「我有什么词 / 下一步合什么」。
     折叠头保留条数与最新一段的标题；记忆解锁（含合成回忆）时先展开再重渲染，玩家看得到刚拿到的那段。 */
  let composeMemOpen = false;

  function renderKeywords() {
    const unlocked = Saves.getKeywords();
    const composed = Saves.getComposed();
    const memoryList = Saves.getMemories().slice()
      .sort((a, b) => (b.ts || 0) - (a.ts || 0));   // v3.3.28：按获得时间倒序
    const newKeywords = galleryNewSet("keywords");   // v3.5.364：「新」集合要在最前面取，后面「已合成概念」段更早用到
    const allAvailable = unlocked.concat(composed); // 合成产物也可作为新合成原料
    /* v3.5.415：缺料的配方也要列出来。原来这里只筛「两个原料都已拥有」的配方，
       于是玩家拿到 LOOP ENDING 后看到结局屏写着「还差合成『樱花信』」、打开这里，
       却连「樱花信」这一行都不存在（它要「祭信」+「未寄信」，而这两个本身还得先合成）——
       面板像是在说「没有这个东西」，玩家彻底断线索。现在分两组：可合成的在上，
       尚缺材料的在下并标出还差几个关键词（原料名照示，学姐台词本来就讲过要哪两个）。 */
    const availSet = new Set(allAvailable);
    const allRecipes = (window.COMPOSE_RECIPES || []);
    /* v3.5.416：原料本身也是合成产物时要说明白。玩家看到「✕ 祭信」会去找「祭信」这个词，
       但祭信不在关键词池里 —— 它得由 樱花祭+回信 合出来。不标这一句，缺料清单只是把谜语换了个位置。 */
    const resultSet = new Set(allRecipes.map(r => r.result));
    const recipes = allRecipes.filter(r => availSet.has(r.a) && availSet.has(r.b));
    const lockedRecipes = allRecipes.filter(r => availSet.has(r.a) ? !availSet.has(r.b) : true);

    // 收集进度（v3.3.1）：关键词 / 合成配方 / 记忆片段
    const kwTotal = Object.keys(KEYWORDS).length;
    const recipeTotal = (window.COMPOSE_RECIPES || []).length;
    // v3.5.308：加 .cg-progress 作为三个收集面板的统一钩子（本面板内部仍走内联样式，矮屏压缩只作用于 CG 图鉴）
    const progressBar = `<div class="cg-progress">
      <!-- v3.5.256：原来两边都允许收缩，320 宽 + 130% 时左侧「✦ 收集进度」被压到一两个汉字宽，
           断成「✦ 收」/「集进度」两行（右侧那串数字挤满整行）。左标题不换行、不收缩，
           右侧计数允许整体换到下一行并右对齐。 -->
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:4px 12px;margin-bottom:8px;">
        <span style="flex:0 0 auto;white-space:nowrap;font-size:calc(14px * var(--ui-scale, 1));color:#ffd8e4;letter-spacing:3px;">✦ 收集进度</span>
        <!-- v3.5.421：320×480@130% 实测这串计数折成「关键词 0/11 · 合成 0/11 · 记忆」+「0 段」，
             「记忆」和它的数值被拆到两行、第二行还右对齐顶到卡片边，读起来像错位的两个字段。
             拆成三个 nowrap 片段，换行只发生在「·」处；整串仍可换行、仍右对齐。 -->
        <span style="flex:1 1 auto;min-width:0;text-align:right;font-size:calc(13px * var(--ui-scale, 1));color:#ffb8c8;"><span class="kw-prog-seg">关键词 ${unlocked.length}/${kwTotal}</span> <span class="kw-prog-seg">· 合成 ${composed.length}/${recipeTotal}</span> <span class="kw-prog-seg">· 记忆 ${memoryList.length} 段</span></span>
      </div>
      <div style="height:8px;background:rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;">
        <div style="height:100%;width:${Math.round(((unlocked.length + composed.length) / (kwTotal + recipeTotal)) * 100)}%;background:linear-gradient(90deg,#ffb8c8,#c8a8e0);border-radius:4px;"></div>
      </div>
    </div>`;

    const galBtn = showGalBanner(newKeywords.size, "keywords");
    let html = progressBar;
    /* v3.5.420：零关键词的新玩家第一眼是「0/12」+ 一排锁定的「？？？」+ 折叠的缺料清单 ——
       面板没有一个字说关键词从哪来。首次进入（关键词与合成都为 0）给一句来源说明，
       有词之后自动消失，不长期占空间。 */
    if (unlocked.length === 0 && composed.length === 0) {
      html += `<div class="kw-empty-hint" style="margin-bottom:18px;padding:12px 14px;background:rgba(255,255,255,0.03);border:1px dashed rgba(255,200,220,0.22);border-radius:10px;color:rgba(255,200,220,0.72);font-size:calc(12.5px * var(--ui-scale, 1));line-height:1.7;letter-spacing:1px;">
        <!-- v3.5.422：130% 下这句占 4 行（137px），把「✦ 关键词合成台」标题压到视口底边 391。
             收成一句 26 字后稳定 3 行（109px），标题上到 363，玩家首屏能完整看见「合成台」四个字，
             不用先滚一下才知道面板下半段是什么。信息未丢：来源（剧情线索与选择）、门槛（集齐两个）、
             去处（下方合成台）都在。 -->
        关键词来自剧情线索与选择；集齐两个可在下方合成台合成新概念。
      </div>`;
    }

    // 合成台（v3.5.415：配方一条都没有可合成时也要显示，否则新玩家不知道「合成」存在）
    if (allRecipes.length > 0) {
      html += `<div style="margin-bottom:24px;padding:18px;background:linear-gradient(135deg, rgba(80,40,100,0.25), rgba(40,30,60,0.4));border:1px solid rgba(255,200,220,0.3);border-radius:14px;">
        <div style="font-size:calc(16px * var(--ui-scale, 1));color:#ffd8e4;letter-spacing:4px;margin-bottom:14px;">✦ 关键词合成台</div>
        <div style="font-size:calc(12px * var(--ui-scale, 1));color:rgba(255,200,220,0.6);margin-bottom:16px;letter-spacing:1px;">将两个关键词融合，得到新的概念。合成产物可作为隐藏对话选项。</div>
        <div class="compose-list" style="display:flex;flex-direction:column;gap:10px;">`;
      /* v3.5.430：合成台只列「还没合成」的配方。
         原来 recipes（原料已齐）里连已合成的也照列，只是把结果名换成真名 + 标「已合成」——
         满收集时 11 条里有 10 条是这种死行（320×480@130% 每条约 135px，合计 1485px = 5.2 屏），
         而同一批信息在下面「✦ 已合成概念」折叠段里已经有一份（含名字与说明）。
         同一件事讲两遍，还把「可合成的配方」挤出首屏。已合成的一律交给「已合成概念」段。 */
      const pendingRecipes = recipes.filter((r) => !composed.includes(r.result));
      pendingRecipes.forEach(r => {
        html += `<div class="compose-item" style="display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;padding:10px 14px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,200,220,0.15);border-radius:10px;">
          <span style="padding:4px 12px;background:rgba(168,197,232,0.2);border-radius:6px;color:#a8c5e8;font-size:calc(13px * var(--ui-scale, 1));">${r.a}</span>
          <span style="color:rgba(255,200,220,0.66);">＋</span>
          <span style="padding:4px 12px;background:rgba(240,184,120,0.2);border-radius:6px;color:#f0b878;font-size:calc(13px * var(--ui-scale, 1));">${r.b}</span>
          <span style="color:rgba(255,200,220,0.66);">→</span>
          <span style="padding:4px 12px;background:rgba(255,255,255,0.06);border-radius:6px;color:rgba(255,255,255,0.5);font-size:calc(13px * var(--ui-scale, 1));font-weight:600;">？？？？</span>
          <button class="compose-btn" data-a="${r.a}" data-b="${r.b}" data-result="${r.result}" data-result-name="${r.resultName}" style="padding:6px 14px;background:rgba(180,80,120,0.4);border:1px solid rgba(255,200,220,0.5);border-radius:6px;color:#ffd8e4;cursor:pointer;font-family:inherit;font-size:calc(12px * var(--ui-scale, 1));letter-spacing:2px;">合成</button>
        </div>`;
      });
      if (pendingRecipes.length === 0 && lockedRecipes.length === 0) {
        /* 全部合成完：列表空了不能说「没什么可合成」就完 —— 明确告诉玩家配方都合过了，
           下面「已合成概念」能回看。 */
        html += `<div style="padding:10px 14px;background:rgba(255,255,255,0.03);border:1px dashed rgba(255,200,220,0.2);border-radius:10px;color:rgba(255,200,220,0.7);font-size:calc(12px * var(--ui-scale, 1));letter-spacing:1px;">✦ ${allRecipes.length} 条配方已全部合成 —— 点下面「已合成概念」回看</div>`;
      }
      /* v3.5.415：尚缺材料的配方 —— 不隐藏，标出缺口数量，让玩家知道下一步该去集哪个词 */
      if (lockedRecipes.length > 0) {
        const lackHasSakura = lockedRecipes.some((r) => r.result === "樱花信");
        html += `<div class="compose-locked-title" style="margin:16px 0 12px;">
          <button class="compose-lack-toggle" type="button" aria-expanded="${composeLackOpen ? "true" : "false"}" aria-controls="compose-lack-body" style="display:block;width:100%;min-height:40px;padding:8px 12px;text-align:left;background:rgba(255,255,255,0.03);border:1px solid rgba(255,200,220,0.16);border-radius:10px;color:rgba(255,200,220,0.78);font-family:inherit;font-size:calc(13px * var(--ui-scale, 1));letter-spacing:2px;cursor:pointer;flex-wrap:wrap;box-sizing:border-box;">
            <span class="compose-lack-arrow" aria-hidden="true">${composeLackOpen ? "▾" : "▸"}</span>
            <span>🔒 尚缺材料 ${lockedRecipes.length} 条${lackHasSakura ? " · 含「樱花信」" : ""}</span>
            <span style="font-size:calc(11px * var(--ui-scale, 1));color:rgba(255,200,220,0.68);">${composeLackOpen ? " · 收起" : " · 点开"}</span>
          </button>
        </div>
        <div class="compose-lack-body" id="compose-lack-body"${composeLackOpen ? "" : " hidden"}>
        <div class="compose-lack-rule" style="font-size:calc(11px * var(--ui-scale, 1));color:rgba(255,200,220,0.68);margin:0 2px 10px;letter-spacing:1px;">✕ 是还没集到的词；两个都集齐才会出现「合成」</div>`;
        lockedRecipes.forEach(r => {
          const miss = (availSet.has(r.a) ? 0 : 1) + (availSet.has(r.b) ? 0 : 1);
          html += `<div class="compose-item is-locked" style="display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;padding:10px 14px;margin-bottom:10px;background:rgba(255,255,255,0.02);border:1px dashed rgba(255,200,220,0.14);border-radius:10px;opacity:0.86;">
          <span class="kw-chip${availSet.has(r.a) ? "" : " is-missing"}" style="padding:4px 12px;background:rgba(168,197,232,0.12);border-radius:6px;color:${availSet.has(r.a) ? "#a8c5e8" : "#a8c5e8"};${availSet.has(r.a) ? "" : "border:1px dashed rgba(168,197,232,0.5);"}font-size:calc(13px * var(--ui-scale, 1));">${availSet.has(r.a) ? "" : "✕ "}${r.a}</span>
          <span style="color:rgba(255,200,220,0.68);">＋</span>
          <span class="kw-chip${availSet.has(r.b) ? "" : " is-missing"}" style="padding:4px 12px;background:rgba(240,184,120,0.12);border-radius:6px;color:${availSet.has(r.b) ? "#f0b878" : "#f0b878"};${availSet.has(r.b) ? "" : "border:1px dashed rgba(240,184,120,0.5);"}font-size:calc(13px * var(--ui-scale, 1));">${availSet.has(r.b) ? "" : "✕ "}${r.b}</span>
          <span style="color:rgba(255,200,220,0.68);">→</span>
          <span style="padding:4px 12px;background:rgba(255,255,255,0.04);border-radius:6px;color:rgba(255,255,255,0.62);font-size:calc(13px * var(--ui-scale, 1));font-weight:600;">？？？？</span>
          <span class="compose-miss" style="font-size:calc(11px * var(--ui-scale, 1));color:rgba(255,200,220,0.68);letter-spacing:1px;">还差 ${miss} 个关键词${(availSet.has(r.a) ? [] : [r.a]).concat(availSet.has(r.b) ? [] : [r.b]).some((n) => resultSet.has(n)) ? " · 部分需先合成" : ""}</span>
        </div>`;
        });
        html += `</div>`;
      }
      html += `</div></div>`;
    }

    // 已合成产物
    if (composed.length > 0) {
      /* v3.5.426：改为折叠段（与「尚缺材料」同一套折叠语言）。
         头部要能独立读明白：条数 + 最新一件的名字，玩家不点开也知道自己合成了几件、最近合成了什么。 */
      const latestResult = composed[composed.length - 1];
      const latestRecipe = (window.COMPOSE_RECIPES || []).find(r => r.result === latestResult);
      const latestName = latestRecipe ? latestRecipe.resultName : latestResult;
      html += `<div style="margin-bottom:24px;">
        <button class="compose-done-toggle" type="button" aria-expanded="${composeDoneOpen ? "true" : "false"}" aria-controls="compose-done-body" style="display:block;width:100%;min-height:40px;padding:8px 12px;text-align:left;background:rgba(255,255,255,0.03);border:1px solid rgba(255,216,138,0.22);border-radius:10px;color:#ffd88a;font-family:inherit;font-size:calc(13px * var(--ui-scale, 1));letter-spacing:2px;cursor:pointer;flex-wrap:wrap;box-sizing:border-box;">
          <span class="compose-done-arrow" aria-hidden="true">${composeDoneOpen ? "▾" : "▸"}</span>
          <span>✦ 已合成概念 ${composed.length} 条 · 最新「${escapeHtml(latestName)}」</span>
          <span style="font-size:calc(11px * var(--ui-scale, 1));color:rgba(255,216,138,0.65);">${composeDoneOpen ? " · 收起" : " · 点开"}</span>
        </button>
        <div class="compose-done-body" id="compose-done-body"${composeDoneOpen ? "" : " hidden"} style="margin-top:10px;">
        <div class="gallery-grid">`;
      composed.forEach(c => {
        const recipe = (window.COMPOSE_RECIPES || []).find(r => r.result === c);
        const name = recipe ? recipe.resultName : c;
        const desc = recipe ? recipe.desc : "未知的概念。";
        /* v3.5.420：加 data-composed 锚点，合成成功后把这张新卡滚进视野（见下方 compose 回调） */
        html += `<div class="gallery-card unlocked" data-composed="${escapeHtml(c)}" style="background:linear-gradient(135deg, rgba(255,216,138,0.18), rgba(216,144,90,0.18));border-color:rgba(255,220,150,0.5);">
          <div class="g-type" style="color:#ffd88a;">合成概念${newKeywords.has(c) ? galNewTag : ""}</div>
          <div class="g-title" style="color:#ffe8c0;">${escapeHtml(name)}</div>
          <div class="g-desc">${escapeHtml(desc)}</div>
        </div>`;
      });
      html += `</div></div></div>`;
    }

    // 记忆片段
    const memories = Saves.getMemories();
    if (memories.length > 0) {
      /* v3.5.428：与「尚缺材料」「已合成概念」同一套折叠语言；头部写条数 + 最新一段标题。 */
      const latestMem = memories[0]?.title || memories[0]?.id || "";
      html += `<div style="margin-bottom:24px;">
        <button class="compose-mem-toggle" type="button" aria-expanded="${composeMemOpen ? "true" : "false"}" aria-controls="compose-mem-body" style="display:block;width:100%;min-height:40px;padding:8px 12px;text-align:left;background:rgba(255,255,255,0.03);border:1px solid rgba(200,168,224,0.24);border-radius:10px;color:#c8a8e0;font-family:inherit;font-size:calc(13px * var(--ui-scale, 1));letter-spacing:2px;cursor:pointer;flex-wrap:wrap;box-sizing:border-box;">
          <span class="compose-mem-arrow" aria-hidden="true">${composeMemOpen ? "▾" : "▸"}</span>
          <span>✦ 记忆片段（循环保留）${memories.length} 段 · 最新「${escapeHtml(latestMem)}」</span>
          <span style="font-size:calc(11px * var(--ui-scale, 1));color:rgba(200,168,224,0.75);">${composeMemOpen ? " · 收起" : " · 点开"}</span>
        </button>
        <div class="compose-mem-body" id="compose-mem-body"${composeMemOpen ? "" : " hidden"} style="margin-top:10px;">
        <div class="gallery-grid">`;
      memories.forEach(m => {
        const desc = sliceByCodePoint(m.text, 50);
        html += `<div class="gallery-card unlocked" style="background:linear-gradient(135deg, rgba(200,168,224,0.18), rgba(140,100,180,0.18));border-color:rgba(200,168,224,0.5);">
          <div class="g-type" style="color:#c8a8e0;">记忆</div>
          <div class="g-title" style="color:#e8d8f0;">${escapeHtml(m.title || m.id)}</div>
          <div class="g-desc">${escapeHtml(desc.text)}${desc.truncated ? '…' : ''}</div>
        </div>`;
      });
      html += `</div></div></div>`;
    }

    // 关键词列表
    html += `<div style="font-size:calc(14px * var(--ui-scale, 1));color:#ffd8e4;letter-spacing:4px;margin-bottom:12px;">✦ 已发现关键词</div><div class="gallery-grid">`;
    const RARITY_LABEL = { normal: "", rare: "稀有", hidden: "隐藏" };
    const RARITY_COLOR = { normal: "rgba(255,255,255,0.35)", rare: "#c8a8e0", hidden: "#ffd88a" };
    /* v3.5.429：未解锁关键词从「三行卡」改成「一行的锁位 chip」。
       原来 11 张锁卡在 320×480@130% 是单列（.gallery-grid 的 minmax(180px,1fr) 在 251px 内宽下只排一列），
       11 × 116px = 1280px，占满新玩家面板的 70%，而卡片正文只有「？？？？」+「尚未发现」两行废话 ——
       新玩家打开 🔑 看到的是整整两屏「你还没有」。
       锁位本身有价值（看得见还差几个、稀有度分布），所以不删，只压成一行：🔒 + ？？？？ + 稀有度 tag，
       另用 minmax(96px,1fr) 的两列网格排，11 个锁位 ≈ 300px。解锁卡仍是原来的三行卡（要在卡片里读描述）。 */
    const entries = Object.entries(KEYWORDS);
    const unlockedCards = [];
    const lockedChips = [];
    entries.forEach(([kw, def]) => {
      const desc = typeof def === "string" ? def : def.desc;       // 兼容旧字符串格式
      const rarity = typeof def === "string" ? "normal" : (def.rarity || "normal");
      const isUnlocked = unlocked.includes(kw);
      const tag = RARITY_LABEL[rarity] ? `<span style="font-size:calc(10px * var(--ui-scale, 1));color:${RARITY_COLOR[rarity]};border:1px solid ${RARITY_COLOR[rarity]};border-radius:4px;padding:1px 5px;margin-left:6px;">${RARITY_LABEL[rarity]}</span>` : "";
      if (isUnlocked) {
        unlockedCards.push(`<div class="gallery-card unlocked">
        <div class="g-type">关键词${tag}${newKeywords.has(kw) ? galNewTag : ""}</div>
        <div class="g-title">${kw}</div>
        <div class="g-desc">${escapeHtml(desc)}</div>
      </div>`);
      } else {
        lockedChips.push(`<div class="kw-locked-chip" aria-label="未发现的关键词" title="尚未发现"><span class="kw-locked-mark" aria-hidden="true">🔒</span><span class="kw-locked-name">？？？？</span>${tag}</div>`);
      }
    });
    html += unlockedCards.join("");
    html += "</div>";
    if (lockedChips.length) {
      html += `<div class="kw-locked-grid">${lockedChips.join("")}</div>`;
    }

    el.overlayBody.innerHTML = html;
    galBtn?.addEventListener("click", () => locateFirstNew(el.overlayBody));

    // v3.5.419：缺料清单折叠/展开（状态存模块级 composeLackOpen，同一会话内重渲染也保留）
    const lackToggle = el.overlayBody.querySelector(".compose-lack-toggle");
    const lackBody = el.overlayBody.querySelector(".compose-lack-body");
    if (lackToggle && lackBody) {
      const sync = () => {
        lackBody.hidden = !composeLackOpen;
        lackToggle.setAttribute("aria-expanded", composeLackOpen ? "true" : "false");
        const arrow = lackToggle.querySelector(".compose-lack-arrow");
        if (arrow) arrow.textContent = composeLackOpen ? "▾" : "▸";
      };
      sync();
      lackToggle.onclick = () => { composeLackOpen = !composeLackOpen; sync(); };
    }

    /* v3.5.428：「记忆片段」折叠/展开（同上） */
    const memToggle = el.overlayBody.querySelector(".compose-mem-toggle");
    const memBody = el.overlayBody.querySelector(".compose-mem-body");
    if (memToggle && memBody) {
      const syncMem = () => {
        memBody.hidden = !composeMemOpen;
        memToggle.setAttribute("aria-expanded", composeMemOpen ? "true" : "false");
        const arrow = memToggle.querySelector(".compose-mem-arrow");
        if (arrow) arrow.textContent = composeMemOpen ? "▾" : "▸";
      };
      syncMem();
      memToggle.onclick = () => { composeMemOpen = !composeMemOpen; syncMem(); };
    }

    /* v3.5.426：「已合成概念」折叠/展开（与上段同一套写法，状态存模块级 composeDoneOpen） */
    const doneToggle = el.overlayBody.querySelector(".compose-done-toggle");
    const doneBody = el.overlayBody.querySelector(".compose-done-body");
    if (doneToggle && doneBody) {
      const sync = () => {
        doneBody.hidden = !composeDoneOpen;
        doneToggle.setAttribute("aria-expanded", composeDoneOpen ? "true" : "false");
        const arrow = doneToggle.querySelector(".compose-done-arrow");
        if (arrow) arrow.textContent = composeDoneOpen ? "▾" : "▸";
      };
      sync();
      doneToggle.onclick = () => { composeDoneOpen = !composeDoneOpen; sync(); };
    }

    // 绑定合成按钮
    el.overlayBody.querySelectorAll(".compose-btn").forEach(btn => {
      btn.onclick = () => {
        const a = btn.dataset.a, b = btn.dataset.b;
        const result = btn.dataset.result, resultName = btn.dataset.resultName;
        if (Saves.composeKeyword(a, b, result)) {
          /* v3.5.416：樱花信是唯一有下游的产物，把「合成了什么」和「所以下一步」写成同一句 ——
             分两条发会被排队/覆盖掉（实测：后发的非抢占提示等 1.2s+320ms 才出来，玩家已经关面板了）。 */
          let composeMsg = `✦ 合成成功：${resultName}`;
          if (result === "樱花信") {
            const g = window.__game;
            const node = g?.state?.inGame ? getScript()[g.state.currentNode] : null;
            /* 文案要短：320×480@130% 下提示条 26 字折两行、底边只余 4px（实测 bottom 476/480），
               再长一点就会压出视口。 */
            composeMsg += !!(node && node.choice) ? " · 这一屏已多出一条选择" : " · 走到最后那屏会多出一条选择";
          }
          flashAction(composeMsg, result === "樱花信" ? 2400 : 1200);
          // 合成回忆（v2.9.6）：合成产物解锁时写入记忆图鉴，让合成不只是真结局门票
          const memory = window.COMPOSED_MEMORIES?.[result];
          if (memory && !Saves.isMemoryUnlocked(memory.id)) {
            Saves.saveMemory(memory.id, memory.text, memory.title);
            /* v3.5.428：刚写下的一段记忆必须看得见 —— 折叠态下它会藏在 hidden 容器里，
               而玩家此刻正被告知「✦ 合成回忆：X」，打开面板却找不到那段，等于没给。 */
            composeMemOpen = true;
            flashHint(`✦ 合成回忆：${memory.title}`);
            playSfx("memory");
          }
          /* v3.5.426：合成成功后「已合成概念」段必须先展开再重渲染 —— 折叠态下新卡在 hidden 容器里，
             v3.5.420 的 scrollIntoView 会滚到一片空白（元素有 rect 但不可见，滚动等于没发生）。 */
          composeDoneOpen = true;
          renderKeywords();
          /* v3.5.420：合成成功后把新卡片滚进视野。实测（320×480@130%）：玩家滚到合成台（scrollTop≈300）
             点「合成」，面板重建后 scrollTop 仍是 297，而「已合成概念」第一张卡在 sh 2502 之后 ——
             浮字说「合成成功」，屏幕上却什么都没变，玩家会怀疑是不是点漏了。
             scrollIntoView 只滚最近的滚动容器（.overlay-body），不会带动页面。 */
          const freshCard = Array.from(el.overlayBody.querySelectorAll("[data-composed]"))
            .find((card) => card.getAttribute("data-composed") === result);
          if (freshCard) freshCard.scrollIntoView({ block: "center", behavior: "smooth" });
          // v3.5.111：通知引擎——当前若停在选择上，关闭浮层要重绘选项
          window.dispatchEvent(new CustomEvent("gayme:compose", { detail: { result } }));
          // v3.5.363：合成产物也是「关键词收集」页里的新内容，合成完 🔑 红点要跟着亮
          window.__gaymeUpdateGalleryBadges?.();
        }
      };
    });
  }

  // v3.5.7：统一释放 CG 图鉴 observer；engine.closeOverlay 在 overlayMode==="cg" 时调用。
  function disposeCgGallery() {
    if (!activeCgObserver) return;
    activeCgObserver.disconnect();
    activeCgObserver = null;
  }


  function renderCGGallery() {
    // v3.5.7：重开前先断开上一轮 observer，避免旧 grid/sentinel 被闭包继续持有。
    disposeCgGallery();
    // 收集进度（v3.3.1）：已解锁 CG / 总 CG
    const unlockedCount = CGS.filter((cg) => Saves.isCGUnlocked(cg.id)).length;
    const newCgs = galleryNewSet("cgs");
    // v3.5.308：外框样式整体挪到 CSS 的 .cg-progress，矮屏（max-height:560px）才能覆盖 padding/margin
    const progressBar = `<div class="cg-progress">
      <div class="cg-progress-row">
        <span class="cg-progress-label">✦ CG 收集</span>
        <span class="cg-progress-count">${unlockedCount} / ${CGS.length}</span>
      </div>
      <div class="cg-progress-track">
        <div class="cg-progress-fill" style="width:${Math.round((unlockedCount / CGS.length) * 100)}%;"></div>
      </div>
    </div>`;
    // v3.4.97：首批 6 张，滚动到哨兵再追加；避免一次插入 11 张 <picture> 造成 400ms+ 长任务。
    const galBtn = showGalBanner(newCgs.size, "cgs");
    el.overlayBody.innerHTML = progressBar
      + `<div class="cg-grid" data-cg-grid></div>`
      + `<div data-cg-sentinel style="height:1px"></div>`
      // v3.5.434：这行从「纯提示」改成真按钮。大视口下 observer 不会再翻转，
      // 玩家滚到底看到这行字却点不动、也滚不出来 —— 第 9 张以后的 CG 直接看不到。
      + `<button type="button" data-cg-more style="display:block;width:100%;margin:0;border:0;background:transparent;cursor:pointer;text-align:center;color:rgba(255,255,255,0.55);padding:14px;font-size:calc(12px * var(--ui-scale, 1));text-decoration:underline;text-underline-offset:3px;">▼ 加载更多</button>`;

    const grid = el.overlayBody.querySelector("[data-cg-grid]");
    const sentinel = el.overlayBody.querySelector("[data-cg-sentinel]");
    const moreHint = el.overlayBody.querySelector("[data-cg-more]");
    let rendered = 0;
    // v3.4.98：首批从 6 张降到 4 张，给 4× CPU 的 INP 留余量；
    // cg_letter 是第 4 张，现有 e2e 解锁点击仍覆盖。
    const BATCH = 4;
    let observer = null;

    function bindCards() {
      grid.querySelectorAll("[data-cg]:not([data-bound])").forEach((card) => {
        card.dataset.bound = "1";
        card.style.cursor = "pointer";
        /* v3.5.358：不再 closeOverlay() —— 大图层已提到 z-index 60 盖在面板之上，
           关掉大图就回到图鉴原来的位置（此前先关面板，关一张图就丢上下文）。
           returnFocus 让关闭后焦点落回这张卡。 */
        const open = () => { openCgViewer(card.dataset.cg, { returnFocus: card }); };
        card.onclick = open;
        // v3.5.357：Enter / 空格等效点击；空格要挡掉默认滚动，否则面板会跳一屏、玩家以为没打开
        card.addEventListener("keydown", (e) => {
          if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
          e.preventDefault();
          open();
        });
      });
    }

    function appendBatch() {
      if (!grid.isConnected) {
        // v3.5.7：双 rAF/setTimeout 可能在浮层关闭后才跑到；grid 已脱离文档时立即断 observer。
        if (observer) {
          observer.disconnect();
          if (activeCgObserver === observer) activeCgObserver = null;
        }
        return;
      }
      const slice = CGS.slice(rendered, rendered + BATCH);
      if (!slice.length) return;
      grid.insertAdjacentHTML("beforeend", slice.map((cg) => {
        const unlocked = Saves.isCGUnlocked(cg.id);
        /* v3.5.357：解锁的 CG 卡此前是纯 div + JS 里挂 onclick —— 键盘 Tab 永远停不到、
           读屏也念不出它可以打开，纯键盘玩家等于看不到任何 CG（右键「CG 收集」是收集玩法的一半）。
           补 role/tabindex/aria-label，Enter 与空格都能打开查看器（与 v3.5.324 线索点、v3.5.346 收件箱一致）。
           未解锁卡保持不可聚焦：它没有 data-cg、点了也没反应。 */
        const isNewCg = unlocked && newCgs.has(cg.id);
        return `<div class="cg-card ${unlocked ? "unlocked" : "locked"}"${unlocked ? ` data-cg="${cg.id}" role="button" tabindex="0" aria-label="查看 CG：${escapeHtml(cg.title)}（${escapeHtml(cg.heroine)}）${isNewCg ? "（新）" : ""}"` : ""}>
          ${unlocked ? cgArt(cg, "card") : `<div class="cg-locked-placeholder"><div>？？？</div></div>`}
          <div class="cg-info">
            <div class="cg-title">${unlocked ? cg.title : "未解锁"}${isNewCg ? galNewTag : ""}</div>
            <div class="cg-heroine">${cg.heroine}</div>
          </div>
        </div>`;
      }).join(""));
      rendered += slice.length;
      bindCards();
      if (rendered >= CGS.length) {
        /* v3.5.442：置 disabled 之前先记下焦点是不是正停在这颗按钮上。禁用后浏览器会把焦点踢回 body，
           键盘玩家焦点凭空消失、第一次 Tab 也因为 ensureOverlayFocus 挑中 disabled 按钮而失效
           （qa-panel-open-scroll 的 390x844 cg 行 FAIL 的根因之一）。这里把焦点交给面板内第一个
           已解锁 CG 卡（没有就退回关闭按钮），保证焦点始终留在面板里。 */
        const hadFocus = document.activeElement === moreHint;
        moreHint.textContent = `已显示全部 ${CGS.length} 张`;
        moreHint.disabled = true;
        moreHint.style.cursor = "default";
        moreHint.style.textDecoration = "none";
        if (hadFocus) {
          const firstCard = grid.querySelector('[data-cg][tabindex="0"]');
          const fallback = el.overlay ? el.overlay.querySelector(".overlay-close") : null;
          (firstCard || fallback)?.focus?.({ preventScroll: true });
        }
        if (observer) {
          observer.disconnect();
          if (activeCgObserver === observer) activeCgObserver = null;
        }
      } else {
        // v3.5.434：仍有余量就把按钮文案带上剩余张数，玩家知道还能点几次
        moreHint.textContent = `▼ 加载更多（还剩 ${CGS.length - rendered} 张）`;
        window.setTimeout(fillViewport, 0);
      }
    }

    /* v3.5.434：IntersectionObserver 只在「相交状态翻转」时回调一次。
       大视口（390×844）下 sentinel 长期落在 rootMargin 240px 里，插入第二批之后不再翻转，
       结果全解锁时也只渲染 8 张、第 9~11 张永远出不来（底部那行旧文案还点不动）。
       补两步：①每批插入后自查 sentinel 仍在可视范围就继续补，直到填满视口/全部显示；
       ②底部提示改成真按钮（上方 innerHTML 已改），点击或回车直接补一批，作为 observer 失效时的兜底。 */
    function sentinelInView() {
      if (!sentinel.isConnected) return false;
      const rootRect = el.overlayBody.getBoundingClientRect();
      return sentinel.getBoundingClientRect().top <= rootRect.bottom + 240;
    }
    let fillRounds = 0;
    function fillViewport() {
      if (!grid.isConnected || rendered >= CGS.length) return;
      if (fillRounds++ > 40) return; // 防御：CGS 总数有限（当前 11 张），正常 2~3 轮就停
      if (!sentinelInView()) return;
      appendBatch();
    }
    // 按钮兜底：残留批次永远能通过「明确的一次点击」拿到，不依赖滚动事件
    moreHint?.addEventListener("click", () => {
      if (rendered >= CGS.length) return;
      appendBatch();
    });

    // v3.4.98：首批卡片等首帧绘制后再插入。CG 缩略图解码+布局会落在点击任务里，
    // 4× CPU 首次打开可到 200ms；先让浮层 shell 出一帧，再插卡片，INP 只算 shell。
    if (typeof window.requestAnimationFrame === "function") {
      // 双 rAF：首帧只画浮层 shell，下一帧再插卡片，避免缩略图解码/布局
      // 在点击事件的下一帧 paint 前完成、仍被算进 INP。
      // v3.4.98.1：双 rAF 后再让出一个宏任务，避免首批卡片布局/解码落进点击 INP。
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.setTimeout(appendBatch, 0)));
    } else {
      window.setTimeout(appendBatch, 0);
    }
    if (rendered < CGS.length) {
      if ("IntersectionObserver" in window) {
        observer = new IntersectionObserver((entries) => {
          if (entries.some((entry) => entry.isIntersecting)) appendBatch();
        }, { root: el.overlayBody, rootMargin: "240px 0px" });
        activeCgObserver = observer;
        observer.observe(sentinel);
      } else {
        /* v3.5.436：这条 scroll 兜底也在复用同一个 overlay-body 上，同样按 key 只绑一次 */
        onOverlayDelegated("scroll", "cg-fallback", () => {
          if (sentinel.getBoundingClientRect().top < el.overlayBody.getBoundingClientRect().bottom + 240) appendBatch();
        });
      }
    }
    /* v3.5.365：CG 图鉴首批只渲染 4 张，新解锁的 CG 若排在第 5 张之后，打开面板时角标根本还没进 DOM。
       点「定位」时先把批次补到出现第一个「新」（上限 guard 防止死循环：CGS 只有几十张、BATCH=4），再滚过去。 */
    galBtn?.addEventListener("click", () => {
      if (locateFirstNew(grid)) return;
      let guard = 0;
      while (!grid.querySelector(".gal-new") && rendered < CGS.length && guard++ < 60) appendBatch();
      locateFirstNew(grid);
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
    /* v3.5.435：页脚原来只有「已访问节点：N」这个绝对数，没有分母、没有百分比 ——
       玩家看不出自己走了多少、还差多少；同一批数据在统计面板里写的是「剧情进度 N / 637」，
       两处口径不一致。现在页脚改成与统计面板同一分母（脚本节点总数），并补百分比；
       另给每个分组标题补「本组已探 / 本组总数」，玩家能一眼看出哪条线还没走过。

       v3.5.437：上一版把「/ 637」摆到页脚之后，暴露出一个更扎眼的问题 —— 图上其实只有 66 个框。
       流程图是「主线骨架图」，白名单里只有 8 组共 66 个关键节点，而全剧本 637 个（逐日剧情、
       支线细节、玩法结果态都在里面）。玩家访问了 100 个节点、页脚写着 100 / 637，可桌面上数一遍
       只有 66 个框、其中亮着 20 个，两个数无论如何都对不上，只会以为自己漏了一整个面板。
       现在页脚改成**两个口径并列 + 一句对账说明**：
         主线节点 m / 66（p%）· 全剧本 N / 637（q%）
         另有 X 个已访问的逐日 / 支线细节节点不在图上，完整节点数见统计面板。
       其中 X = 已访问且不在主线白名单里的节点数（限定 node 存在，老档残留 id 不计数），
       恒有 m + X = N —— 玩家第一次能把「我走过多少」和「图上看到多少」对上账。 */
    const script = getScript();
    const totalNodes = Object.keys(script).length;
    const visitedMap = state.exploredNodes || state.visitedNodes || {};
    const visitedCount = Object.keys(visitedMap).length;
    const visitedPct = totalNodes ? Math.round((visitedCount / totalNodes) * 100) : 0;
    /* 跨局累计判据（v3.5.370 起）：刷新页面后仍记得走过，所以先读 exploredNodes 再回退 visitedNodes。 */
    const isVisited = (nid) => (state.exploredNodes?.[nid] || state.visitedNodes?.[nid] || 0) > 0;
    /* 主线骨架 = 8 组白名单里**真实存在**的节点（不存在的不进图、也不进分母，保证与 DOM 框数一致） */
    const mainIds = groups.flatMap((g) => g.nodes).filter((nid) => !!script[nid]);
    const mainTotal = mainIds.length;
    const mainSet = new Set(mainIds);
    const mainVisited = mainIds.filter((nid) => isVisited(nid)).length;
    const mainPct = mainTotal ? Math.round((mainVisited / mainTotal) * 100) : 0;
    const othersVisited = Object.keys(visitedMap).filter((nid) => script[nid] && !mainSet.has(nid)).length;
    const othersNote = othersVisited > 0
      ? `另 ${othersVisited} 个已访问的逐日 / 支线细节节点不在图上，完整节点数见统计面板。`
      : "逐日 / 支线细节节点不画在图上，完整节点数见统计面板。";
    el.overlayBody.innerHTML = groups.map(g => {
      const groupTotal = g.nodes.length;
      const groupVisited = g.nodes.filter((nid) => isVisited(nid)).length;
      return `<div class="flow-group">
        <div class="flow-group-title"><span>${g.title}</span><span class="flow-group-count">${groupVisited} / ${groupTotal}</span></div>
        <div class="flow-nodes">${g.nodes.map(nid => {
          const node = script[nid];
          if (!node) return "";
          const visited = isVisited(nid);
          const isEnding = node.ending;
          const text = node.ending ? node.ending.title : (node.choice ? "选择" : (node.text || "").slice(0, 16) + "…");
          /* v3.5.318：节点只显示前 16 字，完整正文原来只放在 title 属性里 —— 触屏设备没有 hover，
             手机上玩家永远读不到那段话，而「流程图」的用途正是认路。现在节点可点开看全文。 */
          return `<div class="flow-node ${visited ? "visited" : ""} ${isEnding ? "ending" : ""}" data-node="${escapeHtml(nid)}"
              role="button" tabindex="0" aria-expanded="false" title="${escapeHtml(node.text || "")}">
            ${visited ? "" : "🔒"}${escapeHtml(text)}
          </div>`;
        }).join("")}</div>
      </div>`;
    }).join("") + `<div class="flow-footer">
      <div class="flow-footer-main">主线节点 <b>${mainVisited}</b> / ${mainTotal}（${mainPct}%）· 全剧本 <b>${visitedCount}</b> / ${totalNodes}（${visitedPct}%）</div>
      <div class="flow-footer-note">流程图只画主线骨架（${mainTotal} 个关键节点）；${othersNote}</div>
    </div>`;

    /* v3.5.318：点节点展开该节点完整正文（触屏没有 title 悬停）。
       规则：①同一时间只展开一个节点，点已展开的节点收起；②详情插在该节点之后、独占整行；
       ③选择节点列出选项文字，结局节点补一行结局标题；④键盘 Enter/Space 等效。 */
    const closeDetail = () => {
      const d = el.overlayBody.querySelector(".flow-detail");
      if (d) d.remove();
      el.overlayBody.querySelectorAll('.flow-node[aria-expanded="true"]').forEach((n) => n.setAttribute("aria-expanded", "false"));
    };
    const openDetail = (nodeEl) => {
      const nid = nodeEl.getAttribute("data-node");
      const node = getScript()[nid];
      if (!node) return;
      const already = nodeEl.getAttribute("aria-expanded") === "true";
      closeDetail();
      if (already) return;
      const parts = [];
      if (node.ending) parts.push(`<div class="flow-detail-line"><b>结局</b>${escapeHtml(node.ending.title || "")}</div>`);
      if (node.choice) {
        const opts = (node.choice.options || node.choice.choices || []).map((o) => escapeHtml(o.text || o.label || String(o)));
        parts.push(`<div class="flow-detail-line"><b>选项</b></div>`);
        if (opts.length) parts.push(`<ul class="flow-detail-opts">${opts.map((t) => `<li>${t}</li>`).join("")}</ul>`);
      } else if (node.text) {
        parts.push(`<div class="flow-detail-line"><b>正文</b>${escapeHtml(node.text)}</div>`);
      }
      if (!parts.length) parts.push(`<div class="flow-detail-line"><b>说明</b>该节点没有可显示的正文（流程转向节点）。</div>`);
      const box = document.createElement("div");
      box.className = "flow-detail";
      box.innerHTML = parts.join("");
      nodeEl.insertAdjacentElement("afterend", box);
      nodeEl.setAttribute("aria-expanded", "true");
      /* v3.5.438：详情插在节点**后面**，而玩家常常正把某组最后几个节点摆在面板底边点开 ——
         实测三档（320×480 / 390×844 / 844×390）节点底沿距视口底只剩 2px 时，详情整块 100~125px
         落在滚动区之外，屏幕上唯一变化是几乎看不出的节点态切换，玩家只会认为「点了没反应」。
         这里按详情矩形把面板滚到能看见它为止（底部露全、顶部补 8px 余量）。 */
      const bodyEl = el.overlayBody;
      const bodyRect = bodyEl.getBoundingClientRect();
      const detailRect = box.getBoundingClientRect();
      const margin = 8;
      if (detailRect.bottom > bodyRect.bottom - margin) {
        bodyEl.scrollTop += detailRect.bottom - bodyRect.bottom + margin;
      } else if (detailRect.top < bodyRect.top + margin) {
        bodyEl.scrollTop -= bodyRect.top + margin - detailRect.top;
      }
    };
    onOverlayDelegated("click", "flow-node", (e) => {
      const nodeEl = e.target.closest(".flow-node");
      if (!nodeEl) return;
      openDetail(nodeEl);
    });
    onOverlayDelegated("keydown", "flow-node", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const nodeEl = e.target.closest(".flow-node");
      if (!nodeEl) return;
      e.preventDefault();
      openDetail(nodeEl);
    });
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
      <div style="font-size:calc(14px * var(--ui-scale, 1));color:#ffd88a;letter-spacing:4px;">✦ 性格画像</div>
      <div class="personality-tags">${prof.tags.map(t => `<span class="p-tag">${t}</span>`).join("")}</div>
      ${bars}
    </div>`;
  }

  // v3.5.423：收件箱 / 朋友圈空态原本只有一行居中字（「收件箱是空的」「还没有动态」），
  // 与 CG 图鉴的空态说明卡（图标 + 主标题 + 指引）不一致 —— 新玩家点开空面板不知道该等什么。
  // 统一成同一套空态卡：图标 + 主标题 + 一句「什么时候会有内容」的指引，字号随 --ui-scale 缩放。
  function emptyStateCard(icon, title, hint) {
    return `<div class="empty-card" role="status">
      <div class="empty-card-icon" aria-hidden="true">${icon}</div>
      <div class="empty-card-title">${title}</div>
      <div class="empty-card-hint">${hint}</div>
    </div>`;
  }
  /* v3.5.425：把空态卡构造器挂到全局，供 engine.js 的 CG 图鉴空态层复用。
     本文件在 post.bundle 里（先于 engine.bundle 执行），但引擎侧仍按「取不到就用同构兜底」写，
     避免将来打包顺序调整后空态在这一层退化成一行字（构造器零依赖，仅拼字符串，挂全局无副作用）。 */
  window.SakuraEmptyCard = emptyStateCard;

  function renderInbox() {
    const list = Saves.getInbox().slice().reverse();
    if (!list.length) {
      el.overlayBody.innerHTML = emptyStateCard("✉", "收件箱是空的", "推进剧情，诗雨、夏织、苏念会写信给你。");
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
      /* v3.5.346：列表项原来是裸 <div> + onclick —— 键盘玩家 Tab 只能停在标题栏的关闭按钮上打转，
         一条消息都打不开（实测 20 次 Tab，焦点 20/20 落在 .overlay-close，Enter 毫无反应）。
         收件箱是限时玩法，键盘/读屏用户等于完全用不了。补 role=button + tabindex + aria-label，
         并在下面把「打开这条消息」抽成一个函数，click 与 Enter/Space 共用。 */
      const stateLabel = m.expired && m.replied === null ? "已超时" : (m.replied !== null ? "已回复" : (!m.read ? "未读" : "已读"));
      const aria = `${ch.name}，${stateLabel}，${m.title || preview || "无标题"}`;
      return `<div class="inbox-msg ${!m.read ? 'unread' : ''} ${m.expired && m.replied === null ? 'expired' : ''}" data-id="${escapeHtml(m.id)}" role="button" tabindex="0" aria-label="${escapeHtml(aria)}">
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
      // v3.5.346：鼠标点与键盘确认走同一条路径（Enter / 空格）；空格要 preventDefault，
      // 否则面板会跟着向下滚一屏，玩家以为「按了没反应」。
      const openMsg = () => {
        const id = node.dataset.id;
        const msg = Saves.getInbox().find(x => x.id === id);
        if (!msg) return;
        Saves.markInboxRead(id);
        updateInboxBadge();
        showInboxReply(msg);
      };
      node.onclick = openMsg;
      node.onkeydown = (ev) => {
        if (ev.key === "Enter" || ev.key === " " || ev.key === "Spacebar") {
          ev.preventDefault();
          ev.stopPropagation();
          openMsg();
        }
      };
    });
  }

  /* v3.5.359：窄屏（390×844）顶栏把「消息 / 朋友圈 / 存档…」折叠掉，只留存档、设置、标题、自动、
     跳过、更多 —— #btn-inbox 实测 display:none（getClientRects 为 0）。此前 v3.5.342 的
     「超时关卡片后把焦点送回收件箱」在这块屏上直接静默失败（focus() 对 display:none 元素无效，
     activeElement 仍是 body），玩家按 Tab 从被隐藏的按钮位置开始乱跳。统一改成「按可见性找入口」：
     优先收件箱本体，其次折叠菜单「更多」，再次顶栏里第一颗可见按钮。 */
  function focusInboxOpener() {
    const cands = [document.getElementById("btn-inbox"), document.getElementById("btn-more")]
      .concat(Array.prototype.slice.call(document.querySelectorAll("#top-bar button")));
    for (let i = 0; i < cands.length; i++) {
      const node = cands[i];
      if (node && node.getClientRects().length) {
        try { node.focus({ preventScroll: true }); return node; } catch (e) {}
      }
    }
    return null;
  }

  function showInboxReply(msg) {
    let layer = document.getElementById("inbox-reply-layer");
    /* v3.5.345：切换到另一条消息时，此前只是 layer.innerHTML = "" 复用同一张卡 ——
       旧卡片那个限时倒计时的 setInterval 只在 layer.remove() 里被清，于是旧 timer 到点执行的
       layer.remove() 删掉的是**此刻这张新卡**：玩家正在写的内容随卡片一起消失，还收到一句
       「消息超时未回复」的误导提示（过期的是上一条，提示说的却是眼前这条）。
       改为先把旧层整体移除（走包装过的 remove，顺带清 timer 与 visibilitychange 监听）再重建。 */
    if (layer) {
      layer.remove();
      layer = null;
    }
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "inbox-reply-layer";
      layer.className = "inbox-reply-layer";
      document.getElementById("game").appendChild(layer);
    }
    layer.innerHTML = "";
    // v3.5.204：收件箱是从顶栏的 #overlay（z-index 50）里点开的，回信层只有 z-index 40，
    // 原来不关 overlay 就把卡挂上去——卡被压在面板下面，「✉ 寄出」整片点不到（实测点击超时、
    // 手机截图上肉眼也看不见）。这里先关面板，回信卡才真正露出来。
    closeOverlay();
    const ch = CHARACTERS[msg.char] || { name: msg.from || "未知", color: "#d8d8d8" };
    const card = document.createElement("div");
    card.className = "inbox-reply-card";
    /* v3.5.403：头像行与来信正文包进 .inbox-reply-scroll（卡内唯一的滚动区）。
       矮横屏（844×390，iPhone 横屏）原来整张卡 472px / 130% 档 522px 超出 390 视口，
       「✉ 寄出」落在 366–422（130% 档完全在视口外）、「稍后回复」430–464，两个按钮都要盲滚。
       现在滚动只发生在正文区，回复区（textarea + 寄出 + 稍后回复）常驻卡底、不遮挡正文。
       v3.5.405：这块可滚区一直是不可聚焦的普通 div（tabIndex -1），键盘 Tab 序列直接跳过它 ——
       130% 矮横屏下正文 195px 只露 86px，纯键盘玩家按 Tab 只能落在「稍后回复 / 输入框 / 寄出」，
       焦点在输入框里按 PageDown / 方向键被 textarea 吃掉，正文下半段永远读不到（限时 30 秒回信，
       读不全就写不好）。加 tabindex="0" 让它能进 Tab 序列、方向键与 PageDown 原生可滚，
       role="region" + aria-label 让读屏念出这是「来信正文」区域（否则只念内容、听不出可滚）。 */
    card.innerHTML = `
      <div class="inbox-reply-scroll" tabindex="0" role="region" aria-label="来信正文">
        <div class="inbox-reply-head" style="display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:18px;">
          <div class="inbox-avatar" style="background:${ch.color};color:#1a1020;width:42px;height:42px;">${escapeHtml(ch.name.slice(0,1))}</div>
          <!-- v3.5.451：中间这列必须能收缩（min-width:0 + flex:1 1 auto），名字与标题单行省略。
               此前中间列是不可收缩的自动宽度：130% 档遇到长名字（实测 8 字）或长标题（16 字）时，
               整列只能换行——320×480@130% 卡头行从 51px 涨到 162px，把读信区挤成可滚，
               玩家看到的是「一封短信要滚着读」。单行省略后卡头行高度恒为 51px，
               名字被截断成「欧阳雨晴晴…」而不是把正文挤走。 -->
          <div style="min-width:0;flex:1 1 96px;">
            <div class="inbox-head-name" role="button" tabindex="0" title="${escapeHtml(ch.name)}" data-full-name="${escapeHtml(ch.name)}" aria-label="查看完整发信人：${escapeHtml(ch.name)}" style="font-size:calc(15px * var(--ui-scale, 1));letter-spacing:3px;color:#ffd8e4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(ch.name)}</div>
            ${msg.title ? `<div class="inbox-head-title" role="button" tabindex="0" title="${escapeHtml(msg.title)}" data-full-name="${escapeHtml(msg.title)}" aria-label="查看完整标题：${escapeHtml(msg.title)}" style="font-size:calc(12px * var(--ui-scale, 1));color:rgba(255,200,220,0.66);letter-spacing:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(msg.title)}</div>` : ""}
          </div>
        </div>
        <div style="font-size:calc(14px * var(--ui-scale, 1));line-height:2;color:rgba(255,240,248,0.9);letter-spacing:1px;margin-bottom:18px;white-space:pre-wrap;">${escapeHtml(msg.body || "")}</div>
      </div>
    `;
    layer.appendChild(card);
    /* v3.5.452：卡头行的名字/标题在 v3.5.451 里改成「单行省略」后留下一个可见缺口 ——
       320×480@130% 下 8 字名字只露 4 个字（「欧阳雨晴…」），而**截断后没有任何途径看全名**
       （触屏没有 hover，也没有 Tab 站）。玩家分不清这封信是谁寄的、主题是什么。
       存档槽在 v3.5.307 / 3.5.320 / 3.5.349 已经立过这条规矩：「被截断的单行必须能点一下看全名」，
       这里补上同一条：title 属性留给桌面 hover，点按 / Enter / 空格给顶部提示（flashHint preempt，
       与存档槽一致）。只有**真的被截断**的元素才进 Tab 序列、才保留 button 语义 ——
       没截断时点它应该是「没反应」而不是「说一句它已经显示的字」
       （口径同 v3.5.405 滚动区 tabIndex：不可滚就不占 Tab 站）。
       提示条本身是 fixed + z-index 9999（js/engine.js showHintNow），压在限时回信层之上，不会被卡片遮住。 */
    const showHeadFull = (node) => {
      if (!node) return;
      if (node.scrollWidth <= node.clientWidth + 1) return;   // 没被截断：不打扰
      flashHint(node.dataset.fullName || node.textContent || "", 1200, true);
    };
    [card.querySelector(".inbox-head-name"), card.querySelector(".inbox-head-title")].forEach((node) => {
      if (!node) return;
      node.addEventListener("click", () => showHeadFull(node));
      node.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
        e.preventDefault();      // 空格否则会让卡内滚动区跟着滚一屏
        e.stopPropagation();
        showHeadFull(node);
      });
    });
    /* 字宽要等字体就位才算准：首帧字体可能还没上，此刻 scrollWidth 偏小，会把「其实已截断」
       误判成「没截断」—— 于是 tabIndex 留 -1、role 还被剥掉，键盘与读屏就再没有途径看全名
       （实测本机首帧就绪、弱机/慢网不一定）。所以判两次：下一帧一次，document.fonts.ready
       之后再一次（字体换过尺寸就变了）；两次都做幂等赋值，谁后到以谁为准。 */
    const syncHeadFullAffordance = () => {
      [card.querySelector(".inbox-head-name"), card.querySelector(".inbox-head-title")].forEach((node) => {
        if (!node || !node.isConnected) return;
        const cut = node.scrollWidth - node.clientWidth > 2;
        node.tabIndex = cut ? 0 : -1;
        /* 注意：这里刻意拆成两个独立 if、不写 else 分支 —— 既有契约（tests/inbox-draft-copy、
           inbox-timeout-draft）用「函数体里第一个 else 块的起点」切过期分支，本函数里任何 else
           都会抢到那个位置、把过期分支的断言切空（本条曾把两条老契约判红；注释里也不能出现那个
           字面片段，字符串匹配会把注释也算进去）。 */
        if (cut) {
          node.setAttribute("role", "button");
          node.setAttribute("aria-label", `查看完整${node.classList.contains("inbox-head-name") ? "发信人" : "标题"}：${node.dataset.fullName || node.textContent || ""}`);
        }
        if (!cut) {
          node.removeAttribute("role");
          node.removeAttribute("aria-label");
        }
      });
    };
    requestAnimationFrame(syncHeadFullAffordance);
    if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === "function") {
      document.fonts.ready.then(syncHeadFullAffordance).catch(() => {});
    }
    // 已回复 / 已过期两种收尾内容也进同一个滚动区，避免 130% 矮横屏下被卡片裁掉
    const scrollArea = card.querySelector(".inbox-reply-scroll");
    /* v3.5.404：卡内滚动区两端渐隐（判据来自 js/ui/scroll-fade.js，与后日谈四层共用）。
       130% 矮横屏下这块只有 88px，滚到中段时上下都被切断，没有任何「上面/下面还有」的提示。
       内容变化（切到已回复/已过期、倒计时文案变长）后要调一次 refresh 重算。 */
    const fadeRefreshInbox = window.SakuraScrollFade && typeof window.SakuraScrollFade.bind === "function"
      ? window.SakuraScrollFade.bind(scrollArea)
      : () => {};
    /* v3.5.405：不可滚的档位（320×480 / 390×844 实测 ch = sh = 193）不该占一个 Tab 站 ——
       键盘玩家会在这儿白停一次、什么也滚不动。可滚才 tabIndex=0，不可滚退回 -1。
       模板里的 tabindex="0" 只是兜底默认值，这里按真实可滚性兜住。 */
    const refreshInboxFade = () => {
      fadeRefreshInbox();
      scrollArea.tabIndex = scrollArea.scrollHeight - scrollArea.clientHeight > 2 ? 0 : -1;
    };
    refreshInboxFade();

    // v3.3.6：限时消息倒计时持久化——首次打开记录时间戳；若离线期间已超时，
    // 打开即判定过期（此前每次打开都从满值倒计时，反复开关可无限续命）
    if (msg.replied === null && !msg.expired && msg.deadline) {
      const openedAt = Saves.markInboxOpened(msg.id);
      if (openedAt && Date.now() - openedAt >= msg.deadline) Saves.markInboxExpired(msg.id);
      msg = Saves.getInbox().find((x) => x.id === msg.id) || msg;
    }

    const isExpired = msg.expired && msg.replied === null;
    const isReplied = msg.replied !== null;

    /* v3.5.333：收件箱自由回复与自由写信是同一类「输入型内容」——写一半点「稍后回复」或直接关浮层，
       之前写的内容全丢（这封有倒计时，玩家常因想不出怎么写先退出，回来面对空输入框）。草稿按
       `inbox:<msg.id>` 存在同一张草稿表里（与信件草稿用 letter.id 并列，键前缀区分不串档）。
       已经回复过 / 已过期的消息不会再让玩家输入，顺手把残留草稿清掉，避免 localStorage 越攒越多。 */
    const INBOX_DRAFT_KEY = "inbox:" + msg.id;
    /* v3.5.334：过期时**不再**清草稿。此前超时一到，卡片自动关闭、消息标死、草稿被删，
       玩家在最后几秒写的东西一个界面痕迹都不留（实测写 22 字到点，重开只看到「未在限时内回复」）。
       限时失败是设计，「写过的字连看都看不到」不是 —— 过期卡片改为把当时写的内容只读展示。
       只有「已回复」才清（已经寄出的回复在 msg.replied 里，草稿没有意义）。 */
    if (isReplied) {
      try { Saves.clearLetterDraft(INBOX_DRAFT_KEY); } catch (e) {}
    }
    if (isReplied) {
      const replyShow = document.createElement("div");
      replyShow.style.cssText = "margin-top:8px;padding:12px;background:rgba(120,200,140,0.12);border-left:3px solid rgba(150,220,170,0.5);border-radius:6px;font-size:calc(13px * var(--ui-scale, 1));color:#c8f0d0;line-height:1.8;letter-spacing:1px;";
      replyShow.innerHTML = `<b style="color:#a8d8b8;">你的回复：</b><br>${escapeHtml(typeof msg.replied === "string" ? msg.replied : "（已选择）")}`;
      // v3.5.403：真回复内容进卡内滚动区，关闭按钮留在常驻区
      scrollArea.appendChild(replyShow);
      const close = document.createElement("button");
      close.textContent = "关闭";
      close.className = "choice-btn";
      close.style.cssText = "margin-top:18px;display:block;margin-left:auto;padding:8px 22px;background:rgba(60,40,80,0.6);border:1px solid rgba(255,200,220,0.4);color:#ffd8e4;border-radius:8px;cursor:pointer;letter-spacing:3px;";
      close.onclick = () => layer.remove();
      card.appendChild(close);
      refreshInboxFade();
    } else if (isExpired) {
      const note = document.createElement("div");
      note.style.cssText = "margin-top:8px;padding:12px;background:rgba(120,120,140,0.12);border-left:3px solid rgba(150,150,170,0.5);border-radius:6px;font-size:calc(13px * var(--ui-scale, 1));color:#c0c0c0;line-height:1.8;";
      /* v3.5.413：文案要跟 v3.5.412 的机制一致。此前这里只写「消息已过期」，而 v3.5.412 起
         超时未回复的消息在**下一轮循环**会重新出现可再回（存档层 saveInbox 按周目重置）——
         文案不说明这件事，玩家就以为这封信永久失效、不会再去下一轮碰它，那次的修复等于白做。
         措辞必须限在「下一轮循环」：同一周目内不会重置，写成「随时能再回」就是假承诺。 */
      note.textContent = "未在限时内回复。这条这一轮错过了；下一轮循环里，它还会再来。";
      // v3.5.403：过期说明与残留草稿都进滚动区，按钮常驻
      scrollArea.appendChild(note);
      // v3.5.334：把你当时写的内容还给你 —— 只读，不可再寄出（超时的消息不会再被回复）
      const lostDraft = (() => { try { return Saves.getLetterDraft(INBOX_DRAFT_KEY); } catch (e) { return null; } })();
      if (lostDraft && lostDraft.text) {
        const mine = document.createElement("div");
        mine.className = "inbox-lost-draft";
        mine.style.cssText = "margin-top:8px;padding:12px;background:rgba(90,80,110,0.18);border-left:3px solid rgba(180,160,200,0.5);border-radius:6px;font-size:calc(13px * var(--ui-scale, 1));color:rgba(240,232,248,0.86);line-height:1.8;letter-spacing:1px;white-space:pre-wrap;user-select:text;-webkit-user-select:text;";
        mine.innerHTML = `<b style="color:#d8c8e8;">你写了一半（没能寄出）：</b><br>${escapeHtml(lostDraft.text)}`;
        scrollArea.appendChild(mine);
        // v3.5.335：猜你想把它留下 —— 一键复制，省得在手机上跟选区手柄搏斗
        const copyMine = document.createElement("button");
        copyMine.textContent = "复制这段";
        copyMine.className = "inbox-copy-draft";
        copyMine.style.cssText = "margin-top:8px;padding:6px 16px;background:rgba(60,40,80,0.6);border:1px solid rgba(255,200,220,0.35);border-radius:8px;color:#ffd8e4;font-family:inherit;font-size:calc(12px * var(--ui-scale, 1));letter-spacing:2px;cursor:pointer;";
        copyMine.onclick = () => copyPlainText(lostDraft.text, (ok) => {
          flashAction(ok ? "已复制" : "复制失败，可长按选中这段文字");
        });
        card.appendChild(copyMine);
      }
      const close = document.createElement("button");
      close.textContent = "关闭";
      close.className = "choice-btn";
      close.style.cssText = "margin-top:18px;display:block;margin-left:auto;padding:8px 22px;background:rgba(60,40,80,0.6);border:1px solid rgba(255,200,220,0.4);color:#ffd8e4;border-radius:8px;cursor:pointer;letter-spacing:3px;";
      close.onclick = () => layer.remove();
      card.appendChild(close);
      refreshInboxFade();
    } else {
      /* v3.5.333：倒计时只在真有 deadline 时启动。此前 deadline 缺失/为 0 的消息也会建 timer，
         1 秒后 `remaining <= 0` 命中过期分支 —— 卡片自动关闭、消息被标成「未在限时内回复」，
         玩家连一次都回复不了（本轮造无时限测试消息时实测）。现有三条消息都带 deadline，
         所以没被玩家撞到；这里补上防护，避免以后新增无时限消息时踩同一个坑。
         另外超时用 `layer.remove()` 会顺带清掉正在输入的内容 —— 草稿机制（同上）已经兜住，
         下次进入那条消息时若能回复就带出，过期则由 isExpired 分支清残留。 */
      let timer = null;
      if (msg.deadline > 0) {
        // 限时倒计时（v3.3.6：按首次打开时间推算剩余，反复开关不再重置）
        let remaining = Math.max(0, msg.deadline - (Date.now() - (msg.openedAt || Date.now())));
        const countdown = document.createElement("div");
        countdown.className = "inbox-countdown";
        /* v3.5.450：倒计时从滚动区末尾挪到卡头那一行右侧（与头像/发信人同一行）。
           v3.5.403 当初放滚动区末尾是为了给「寄出」腾位置，但 130% 字号下滚动区只剩 84~233px，
           倒计时在 320×480@1.3 落在下沿外（初始完全看不到）、在 844×390@1.3 横在正文上，
           限时的时效信息反而成了最看不见的东西。挂进卡头行后高度零增长、进卡即见。 */
        const headRow = card.querySelector(".inbox-reply-head");
        (headRow || scrollArea).appendChild(countdown);
        function updateCountdown() {
          const s = Math.max(0, Math.floor(remaining / 1000));
          // v3.5.334：最后 5 秒告诉玩家还有「稍后回复」这条路 —— 草稿会留住，不必硬赶
        /* v3.5.450：文案收短（原来最后 5 秒会追加「写不完可先点下方『稍后回复』」，
           而卡片底部的按钮本就写着「稍后回复（保留倒计时）」，重复且撑爆卡头行宽度）。 */
        countdown.textContent = `⏳ 限时 ${s}s`;
          countdown.classList.toggle("warn", s <= 10);
          refreshInboxFade();
        }
        updateCountdown();
        /* v3.5.341：倒计时此前按「每次 tick 减 1000」推进，而浏览器会节流后台标签的 setInterval
           （常见 1 次/分钟）—— 玩家开着限时消息切去别的标签或接个电话回来，倒计时只走了几秒，
           等于白捡了大量时间，「限时回复」形同虚设。改成按墙钟算：记下绝对截止时刻，
           每次 tick 用 Date.now() 反推剩余；切回前台时立刻追平一次，别让玩家看着不动的数字。 */
        const deadlineAt = Date.now() + remaining;
        /* v3.5.376：超时结算抽成幂等函数 —— interval tick 与「切回前台对表」两条路径都要能结算。
           此前只有 tick 会结算，而 onVisible 里写了 `if (remaining > 0)`：切回前台时如果墙钟
           早已越过 deadline，这一支**什么都不做**，只能干等 setInterval 恢复（移动端切后台
           定时器可能被冻结/延后，卡片就停在切走时的秒数上，玩家还能回复一条早已过期的消息）。 */
        let expiredDone = false;
        function expireNow() {
          if (expiredDone) return;
          expiredDone = true;
          clearInterval(timer);
          Saves.markInboxExpired(msg.id);
          /* v3.5.342：这张卡片是**自动**移除的（玩家没点关闭），而焦点此刻多半在输入框里、
             甚至正在打字 —— 移除后焦点落回 body：面板还开着但焦点在面板外，键盘/读屏玩家
             既不知道发生了什么，按 Tab 还被送到背后被盖住的工具栏按钮（实测落到 #btn-inbox，
             v3.5.338 的 Tab 陷阱在面板外收不到）。这里把焦点先送回面板，人还留在收件箱里。 */
          layer.remove();
          /* 「送回面板」在这里不成立 —— 回信卡是挂在 #game 上的独立层，打开它时浮层已经关了
             （showInboxReply 里先 closeOverlay）。所以正确的落点是打开收件箱的那颗按钮：
             玩家按 Enter 就能重新打开列表，看到这条已过期的消息和保留的草稿。
             不处理时焦点落在 body，Tab 会从背后工具栏重新开始 —— 键盘/读屏玩家丢失位置。 */
          if (!document.activeElement || document.activeElement === document.body) focusInboxOpener();
          /* v3.5.413：同上——补一句「下一轮还会再来」，字数与原句基本持平（24→26），窄屏提示条不额外增高 */
          flashAction("消息超时未回复 · 写过的字还在这条里，下一轮循环还会再来");
        }
        timer = setInterval(() => {
          remaining = deadlineAt - Date.now();
          if (remaining <= 0) expireNow();
          else updateCountdown();
        }, 500);
        /* 切回前台立刻对一次表：后台期间 tick 被节流，不补这一次会先显示一个过时的秒数。
           v3.5.376：墙钟已越过 deadline 时也要当场结算（原先只处理 remaining > 0，过期那一支
           什么也不做 —— 等于把「已经超时」这件事交给可能被冻结的定时器）。 */
        const onVisible = () => {
          if (document.hidden) return;
          remaining = deadlineAt - Date.now();
          if (remaining <= 0) expireNow();
          else updateCountdown();
        };
        document.addEventListener("visibilitychange", onVisible);
        const _removeForVisibility = layer.remove;
        layer.remove = function () {
          document.removeEventListener("visibilitychange", onVisible);
          _removeForVisibility.apply(layer, arguments);
        };
        card._countdownTimer = timer;
      }
      // 卸载时清理
      const origRemove = layer.remove.bind(layer);
      layer.remove = function() { if (timer) clearInterval(timer); origRemove(); };

      // 回复区
      const replyArea = document.createElement("div");
      /* v3.5.403：给回复区一个 class —— 矮横屏（844×390，iPhone 横屏就是这一档）下回信卡高 472px
         （130% 字号更是 522px），「✉ 寄出」被顶到 390 视口之外，两个按钮都点不到，只能盲滚。
         现在整张卡改成 flex 竖排并夹到视口高度内自己滚，回复区（textarea + 寄出 + 稍后回复）
         用 CSS 的 position:sticky 常驻卡底，任何档位都首屏可见可点。 */
      replyArea.className = "inbox-reply-form";
      replyArea.style.cssText = "margin-top:14px;display:flex;flex-direction:column;gap:10px;";
      card.appendChild(replyArea);

      if (msg.type === "free") {
        const ta = document.createElement("textarea");
        ta.placeholder = msg.hint || "在此写下你想说的话…";
        ta.style.cssText = "width:100%;height:100px;padding:14px;background:rgba(20,15,30,0.85);border:1px solid rgba(255,200,220,0.3);border-radius:10px;color:#ffe8f0;font-family:inherit;font-size:calc(max(16px, 14px * var(--ui-scale, 1)));line-height:1.8;resize:none;";
        ta.maxLength = 160;
        // v3.5.333：带出上次没写完的回复（与自由写信同一套草稿机制，防抖 350ms 落盘、写空即删）
        const savedInboxDraft = (() => { try { return Saves.getLetterDraft(INBOX_DRAFT_KEY); } catch (e) { return null; } })();
        if (savedInboxDraft && savedInboxDraft.text) {
          ta.value = savedInboxDraft.text;
          flashAction("已带出上次没写完的回复");
          setTimeout(() => { try { ta.focus({ preventScroll: true }); } catch (e) {} }, 80);
        }
        let inboxDraftTimer = 0;
        const flushInboxDraft = () => {
          clearTimeout(inboxDraftTimer);
          inboxDraftTimer = 0;
          try { Saves.saveLetterDraft(INBOX_DRAFT_KEY, ta.value); } catch (e) {}
        };
        ta.oninput = () => {
          clearTimeout(inboxDraftTimer);
          inboxDraftTimer = setTimeout(flushInboxDraft, 350);
        };
        /* v3.5.339：这块输入框（160 字上限）连字数计数都没有，粘贴超长文本时
           maxlength 静默截断，玩家完全无从发现后半截没进去 —— 粘贴时明确告知被截了多少。 */
        ta.addEventListener("paste", (ev) => {
          const pasted = ((ev.clipboardData || window.clipboardData)?.getData("text")) || "";
          const selected = Math.max(0, (ta.selectionEnd || 0) - (ta.selectionStart || 0));
          const willBe = ta.value.length - selected + pasted.length;
          if (willBe > ta.maxLength) {
            const dropped = willBe - ta.maxLength;
            setTimeout(() => flashAction(`最多 ${ta.maxLength} 字：超出的 ${dropped} 字没有写入`), 0);
          }
        });
        replyArea.appendChild(ta);
        const send = document.createElement("button");
        send.textContent = "✉ 寄出";
        send.className = "choice-btn";
        send.style.cssText = "padding:10px 22px;background:linear-gradient(135deg,rgba(180,80,120,0.5),rgba(140,60,160,0.5));border:1px solid rgba(255,200,220,0.5);border-radius:8px;color:#ffd8e4;letter-spacing:3px;cursor:pointer;";
        send.onclick = () => {
          const v = ta.value.trim();
          if (!v) { flashAction("不能为空"); return; }
          clearInterval(timer);
          // v3.5.333：寄出后草稿没有意义，先停掉挂起的防抖再清，否则 350ms 后又写回来
          clearTimeout(inboxDraftTimer);
          inboxDraftTimer = 0;
          try { Saves.clearLetterDraft(INBOX_DRAFT_KEY); } catch (e) {}
          Saves.markInboxReplied(msg.id, v);
          // 关键词检测：与 letter 节点共用 Saves.rankReplies（v3.5.113）
          // 此前这里仍是「第一个命中谁就赢」，同一句话在收件箱和信件里会判成不同分支。
          const matched = Saves.rankReplies(msg.matchings, v);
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
          // v3.5.325：此前直出 matched[0].id（brave / calm / write_on / take_break / yes_run /
          // rest_first 这些英文内部 id），玩家会看到「✦ 回复触发：brave」。改为念这次回复
          // 解锁的记忆标题（如「回信·推开门」），没有标题时才退到一句不带内部信息的「有回应」。
          flashAction(matched.length > 0
            ? `✦ 回复触发：${matched[0].memoryTitle || matched[0].title || "有回应"}`
            : "已寄出");
          layer.remove();
          updateHeartBar();
        };
        /* v3.5.340：与自由写信同一套 —— 手机软键盘「发送」要有反应（Enter 寄出、Shift/Alt+Enter 换行），
           组合输入（拼音选词）期间的 Enter 是确认候选词，绝不能当寄出。 */
        ta.setAttribute("enterkeyhint", "send");
        ta.addEventListener("keydown", (e) => {
          if (e.key !== "Enter") return;
          if (e.isComposing || e.keyCode === 229) return;
          if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
          e.preventDefault();
          send.click();
        });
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
            flashAction("已回复");
            layer.remove();
          };
          replyArea.appendChild(btn);
        });
      }
      // 稍后回复按钮
      const later = document.createElement("button");
      later.textContent = "稍后回复（保留倒计时）";
      /* v3.5.350：这个按钮是回信卡底部的次要出口，只有 29px 高（12px 字 + 6px 上下内边距），
         粗指针实测落在上面容易滑到卡片背景。撑高会顶动卡片右下角那排按钮，所以用类挂透明命中区
         （CSS `#inbox-reply-layer button.inbox-later::after`），盒子尺寸一点没变。 */
      later.className = "inbox-later";
      /* v3.5.350：上边距 4 → 8px。这个按钮的命中区往上扩了 6px（见 .inbox-later::after），
         而它上面紧跟着「选项一/选项二」按钮，间距只有 4px —— 实测扩张后会盖住最后一个选项的
         底下 1~3px，点选项二的最底边反而触发「稍后回复」（卡片关掉、以为回复失败）。
         拉开到 8px 后扩张区（6px）落在空隙里，实测最后一个选项的下沿与下沿 +2px 都命中选项本身。 */
      later.style.cssText = "margin-top:6px;padding:6px 14px;background:transparent;border:none;color:rgba(255,200,220,0.66);font-size:calc(12px * var(--ui-scale, 1));cursor:pointer;letter-spacing:2px;align-self:flex-start;";
      later.onclick = () => { clearInterval(timer); layer.remove(); };
      /* v3.5.403：原来 append 到 card 上，是卡片的最后一个兄弟节点 —— 卡片内滚时它会滚出视野，
         玩家只剩「寄出」一条路。改挂进 replyArea（同一个 flex 列、gap 10px），和寄出按钮一起常驻；
         margin-top 6px + gap 10px = 16px 空隙，仍大于 ::after 向上扩张的 6px（否则会抢走上方
         「选项」按钮底边的点击，测试 tap-target-coarse 锁着这一条）；align-self 保持原来的左对齐小字。 */
      replyArea.appendChild(later);
    }
    /* v3.5.359：回信卡是挂在 #game 上的独立模态层（打开时先把 #overlay 关了），引擎那套
       Tab 陷阱只装在 el.overlay 上，这里此前没有任何困焦 —— 实测 390×844 打开回信卡后焦点仍在
       <body>，按一次 Tab 就跳到背后顶栏按钮（焦点环跑到卡片外，键盘玩家以为卡里没按钮）。
       初始焦点落在第一颗「选项 / 寄出」按钮上，不主动聚焦 textarea（手机上会立刻弹软键盘，
       玩家可能只是想先读完这封信）。 */
    trapFocusIn(layer, { initialFocus: layer.querySelector(".choice-btn, .inbox-later") });
    /* 卡关掉之后焦点不能丢给 <body>：这条消息是从顶栏「收件箱」里点进来的，回退目标就是那颗按钮，
       玩家按 Enter 能重新打开列表。只在「焦点本来就在卡内（或已经掉到 body）」时才抢，
       避免覆盖寄出后 gotoNode 之类自己安排的焦点。 */
    const _removeBeforeFocusReturn = layer.remove;
    layer.remove = function () {
      const active = document.activeElement;
      const hadFocusInside = !active || active === document.body || layer.contains(active);
      _removeBeforeFocusReturn.apply(layer, arguments);
      if (!hadFocusInside) return;
      focusInboxOpener();
    };
  }

  // focusMomentId：重渲染后把焦点送回哪条动态（键盘连续评论时不能丢焦点）
  function renderMoments(focusMomentId) {
    const moments = (window.MOMENTS || []);
    const published = Saves.getMoments().slice().reverse();
    if (!published.length) {
      el.overlayBody.innerHTML = emptyStateCard("✦", "还没有动态", "走完新的一天，她们的朋友圈会出现在这里。");
      return;
    }
    const liked = Saves.getLikedMoments();
    const allComments = Saves.getMomentComments();
    /* v3.5.366：没看过的动态挂「新」徽标（口径与图鉴一致：打开面板不清零，关闭才标记已看）。
       徽标放行内、跟名字并排 —— 卡片右上角是时间，「新」压上去会和时间叠字。 */
    const seenMomentIds = new Set(Saves.getSeenMoments());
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
        ? `<div class="moment-comments" data-id="${m.id}">${commentOpts.map(o => `<button type="button" class="moment-action comment-opt" data-id="${m.id}" data-value="${escapeHtml(o.value)}" aria-label="评论：${escapeHtml(o.text)}" style="margin-right:8px;margin-bottom:4px;font-size:calc(12px * var(--ui-scale, 1));">${escapeHtml(o.text)}</button>`).join("")}</div>`
        : "";
      return `<div class="moment-card" data-id="${m.id}">
        <div class="moment-head">
          <div class="moment-avatar" style="background:${ch.color};color:#1a1020;">${escapeHtml(ch.name.slice(0,1))}</div>
          <div class="moment-name" style="color:${ch.color};">${escapeHtml(ch.name)}${seenMomentIds.has(m.id) ? "" : '<span class="moment-new">新</span>'}</div>
          <div class="moment-time">${Saves.formatTime(pm.ts).slice(5, 16)}</div>
        </div>
        <div class="moment-text">${escapeHtml(m.text)}</div>
        ${m.image ? `<img class="moment-image" src="${m.image}" alt="">` : ""}
        <div class="moment-actions">
          <button type="button" class="moment-action like-btn ${isLiked ? 'liked' : ''}" data-id="${m.id}" aria-pressed="${isLiked ? 'true' : 'false'}" aria-label="${isLiked ? '取消点赞' : '点赞'} ${escapeHtml(ch.name)} 的动态">${isLiked ? '❤️' : '🤍'} ${isLiked ? '已赞' : '点赞'}</button>
          <span class="moment-action moment-likes" style="color:rgba(255,200,220,0.66);cursor:default;">${(m.likes || 0) + (isLiked ? 1 : 0)} 人赞</span>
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
          flashAction("操作失败：浏览器存储不可用");
          return;
        }
        const m = moments.find(x => x.id === id);
        if (nowLiked && m && m.likeAffection) {
          applyAdd(m.likeAffection);
          updateHeartBar();
        }
        btn.classList.toggle("liked", nowLiked);
        btn.innerHTML = nowLiked ? '❤️ 已赞' : '🤍 点赞';
        // 文字变了，读屏用的标签与按下态要同步（否则读屏还念「点赞」）
        btn.setAttribute("aria-pressed", nowLiked ? "true" : "false");
        btn.setAttribute("aria-label", `${nowLiked ? "取消点赞" : "点赞"} ${m ? (CHARACTERS[m.char] || {}).name || "" : ""} 的动态`);
        /* v3.5.355：可见的「N 人赞」一直不跟着点赞变 —— 渲染时才 `m.likes + (isLiked?1:0)`，
           onclick 只改了按钮文字，玩家点完看到「已赞」但旁边还是 12 人赞（自己那一票没进数）。
           同一行原本还挂着 aria-hidden="true"，读屏用户更是从头到尾听不到赞数。 */
        const likesEl = btn.parentElement && btn.parentElement.querySelector(".moment-likes");
        if (likesEl && m) likesEl.textContent = `${(m.likes || 0) + (nowLiked ? 1 : 0)} 人赞`;
        flashAction(nowLiked ? "已点赞" : "取消点赞");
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
          flashAction("已评论");
          renderMoments(id); // 刷新，并把焦点送回这条动态（键盘连续评论不能掉焦点）
        }
      };
    });

    // 重渲染后恢复焦点：优先下一个待评论选项，都评完了就停在点赞上
    if (focusMomentId) {
      const card = el.overlayBody.querySelector(`.moment-card[data-id="${focusMomentId}"]`);
      const next = card && (card.querySelector(".comment-opt") || card.querySelector(".like-btn"));
      if (next) next.focus();
    }
  }

  function showClueTip(clue, anchor) {
    document.querySelectorAll(".clue-tip").forEach(t => t.remove());
    const tip = document.createElement("div");
    tip.className = "clue-tip";
    const titleHtml = clue.title ? `<div style="color:#ffd88a;font-size:calc(13px * var(--ui-scale, 1));margin-bottom:6px;letter-spacing:2px;">${escapeHtml(clue.title)}</div>` : "";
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
    // v3.5.205：反手翻到左边之后没有再夹紧。prologue_8 的两个线索点在 320×480 上实测气泡落到
    // left=-130 / -270（几乎整块在屏外，玩家点了线索只看到一片空白），390×844 也是 -86 / -258。
    // 统一夹在游戏区内，气泡再长也不会跑出屏幕。
    const maxLeft = Math.max(10, gameRect.width - tipRect.width - 10);
    if (left > maxLeft) left = maxLeft;
    if (left < 10) left = 10;
    tip.style.left = left + "px";
    tip.style.top = top + "px";
    setTimeout(() => {
      const close = document.createElement("div");
      close.textContent = "✕ 收起";
      // v3.5.206：原来只靠 12px 字号撑出 22px 高的一行，手机上很难点中（气泡还盖着屏幕）。
      // 加 .clue-close 类，窄屏/触控下按 40px 最小触点处理。
      close.className = "clue-close";
      close.style.cssText = "margin-top:10px;text-align:right;color:rgba(255,200,220,0.6);font-size:calc(12px * var(--ui-scale, 1));cursor:pointer;letter-spacing:2px;";
      // v3.5.324：气泡的「✕ 收起」也是 div + onclick，键盘拿不到焦点；气泡盖在屏幕上时
      // 键盘玩家只能靠点别处或等它消失。补按钮语义与键盘触发。
      close.setAttribute("role", "button");
      close.tabIndex = 0;
      close.setAttribute("aria-label", "收起线索气泡");
      close.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); close.click(); }
      });
      close.onclick = (e) => { e.stopPropagation(); tip.remove(); };
      tip.appendChild(close);
    }, 100);
  }

  return {
    renderSaveSlots, renderConfig, renderHistory, renderStats, renderGallery, renderAbout, renderKeywords, renderCGGallery, renderFlowchart, renderPersonalityCard, renderInbox, showInboxReply, renderMoments, showClueTip, disposeCgGallery,
  };
};
