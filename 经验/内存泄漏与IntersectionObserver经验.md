# 内存泄漏与 IntersectionObserver 经验（v3.5.7 起）

## 1. observer 不 disconnect，等于把整块 DOM 钉在闭包里

- `new IntersectionObserver((entries) => { ... }, opts)` 的回调闭包会引用 `grid`、`sentinel`、`moreHint` 等节点；只把 `#overlay` 加 `hidden` 或替换 `innerHTML`，observer 仍活着，旧 DOM 不会回收。
- 典型症状：`Memory.nodes` 每周期线性增长，`attached` 元素数稳定；`queryObjects(Node.prototype)` 中能看到同 class 的 detached root。
- 修复不是“关闭时 remove 节点”，而是 **disconnect observer**；`innerHTML` 替换后旧节点本来就会 detached，关键是断掉 JS 引用。

## 2. 三个必须断开的时点

1. **重开前**：`renderX()` 开头先 `dispose()`，防止上一轮 observer 未关。
2. **关闭时**：`closeOverlay()` 按当前 `overlayMode` 调对应 dispose；不要只加 `hidden`。
3. **异步批次发现根已脱离**：`appendBatch()` 里先判 `grid.isConnected`，false 立即 disconnect；双 rAF / `setTimeout` 经常在关闭后才跑到。

只做第 1 条不够：用户关闭后不再打开，observer 仍然活到页面结束。只做第 3 条也不够：grid 还在文档里但浮层隐藏时，observer 仍会持有。

## 3. 诊断口径：`Memory.nodes - attachedAll` 只是近似

- `Memory.getDOMCounters().nodes` 含文本/注释等节点；页面里 `querySelectorAll("*").length` 只算元素。两者相减是“detached 近似”，可看趋势，不能当精确节点数。
- 要定位具体泄漏根，用 CDP `Runtime.queryObjects(HTMLDivElement.prototype)`，按 class 过滤、只看 `!isConnected` 的节点，并累加 `querySelectorAll("*").length`。
- 每次采样前 `HeapProfiler.collectGarbage`，再等 100ms 左右；否则 GC 时机会让相邻周期抖动。
- 单独复现 `CG → gallery` 一次，比 5 周期总表更快判断“是不是这块”；改前 1 个 `.cg-grid` / 57 节点，改后 0 / 0。
- 包装 `IntersectionObserver` 时，`disconnect()` 必须同步清空自己记录的 `observed` 目标引用（`this.__leakRec.observed = []`）。否则 `window.__leakIO` 会替诊断器永久拖住已断连的 CG 卡片：10 分钟 soak 曾因此造出 `+9.2 节点/min` 的假斜率，清理后稳态回到 `53～55`、`+0.05 节点/min`。
- 10 分钟 soak 的首轮 `13→55` 是首局初始化，不是泄漏；判断斜率应去掉首轮预热，再看稳态。

## 4. listener 计数器的坑

- 包装 `EventTarget.prototype.addEventListener` 时，`{ once: true }` 的监听在触发后会自动注销，但包装层不会自动从 `live` 表删除；从未触发的 `once`（如 portrait `<img>` 的 `error`）也会永久留在账上，形成假增长。
- **正确口径**：`live` 只统计非 once 的持久监听，`once` 单独计数、不包 wrapper。试过“触发时减账”的 wrapper，但 wrapper 闭包被诊断器自己持有，会把 detached 从 46 抬到 68，反而制造泄漏。
- 本项目的 `portrait <img>` 的 `load/error { once:true }` 就是这种情况：旧账面每周期 +1 的 `main.bundle.js:16:17704` 从未触发，不是泄漏；修正后持久 listener 为 `19/20/20/20/20/20`。
- `bindChangelog()` 的 `toggle` 曾每轮 `renderAbout` 都 `addEventListener` 且没有 remove，+1/周期；v3.5.8 已改为在稳定的 `#overlay-body` 上做一次捕获委托（`toggle` 不冒泡，但捕获阶段可收到）。旧 details 被 `innerHTML` 替换后不再携带 listener。它从来不是 detached 139 节点主因，必须与 DOM 泄漏分开归因。
- **v3.5.9 补正**：v3.5.8 的 `WeakSet` 只解决“每次重开都 +1”，但第一次打开「关于」后，这个捕获委托会留在 `#overlay-body` 上直到页面结束，形成“首开 +1 常驻”。正确做法是 `changelogBinding = { body, handler }`，`SakuraAbout.dispose()` 在 `closeOverlay()` / 从 about 直接切到其它浮层时显式 `removeEventListener`，并用 `mountGeneration` 让关闭后才跑到的异步 `fill` 失效。基线 19，首开与连开 5 次后都回到 19。
- **`AbortController` 与诊断器会脱节**：`controller.abort()` 能移除产品监听，但只包装 `addEventListener/removeEventListener` 的诊断器收不到 remove 事件，账面会把已移除监听继续记下去（本项目 5 周期从 20 假涨到 23）。若产品用 signal，诊断器必须同时记账 abort 路径；否则宁可显式 remove，保证“产品行为 = 账面”。
- 如果监听目标是会被 `innerHTML` 重建的子元素，优先把监听放在稳定的父容器上做委托，或用 `WeakSet`/`data-*` 标记只绑一次；不要在每次重建时给新子元素重新 `addEventListener`。
- 判断监听是否泄漏，除了计数，还要看目标是否 detached、回调闭包是否持有大对象；仅“listener +1”不等于节点泄漏。

## 5. 修复后的验收标准

- active observer 必须每轮为 0，而不是“比上一轮少”。
- detached 不再随周期线性增长；允许在一个平台值上下抖动（本轮 39–48），不要强求回到 base 13。
- `Memory.nodes` 应进入平台（本轮 587–593），而不是每轮 +100。
- 同时保留未修项作为对照（本轮 `bindChangelog`），否则无法证明增长来自哪里。
- 本地与线上基线不同，先看趋势与 observer 数，再比绝对值。

## `Memory.nodes - TreeWalker` 会把 UA Shadow DOM 算成 detached（v3.5.9）

- `detached = Memory.getDOMCounters().nodes - document TreeWalker(SHOW_ALL)` 的口径里，TreeWalker 不进 UA Shadow DOM；`<audio>` 的 `ShadowRoot`、`TimeRanges`、`AudioTrackList`、`VideoTrackList`、`RemotePlayback` 等内部节点会被计入“detached”。
- 5 个 BGM audio 一次性创建后，30s 会出现约 +30 的“detached”跳变；快照里真实 `detachedness=2` 根只有这 5 个 audio（每个 6 个 DOM 计数：audio + 5 个媒体内部节点），不是 about/CG 泄漏。
- 判断方法：`HeapProfiler.takeHeapSnapshot` 看 `detachedness=2` 根，再按 audio src / retainer 归类；同时看 `persistentListeners`、Worker 数是否变。BGM audio 的 jsEventListeners 会同步增加，但属于 5 个元素的原生媒体 listener，不是 JS 闭包账本。
- `bgmTracks` 是刻意缓存，释放会改变 BGM 行为；这类一次性暖机只记录、不修。另注意 `stopBgm()` 若无条件 `ensureBgmTracks()`，BGM 关闭时也会创建 5 个 audio，可单独作为“避免无意义创建”的小优化。

## `stopBgm` 不要在关闭 BGM 时反向创建缓存（v3.5.10）

- `stopBgm()` 如果写 `Object.values(ensureBgmTracks()).forEach(...)`，调用 `ensureBgmTracks()` 本身会在缓存为空时创建 5 个 audio；BGM 关闭时 `playBgmForScene()` 正好调用 `stopBgm()`，于是“关闭 BGM”反而多出 5 个媒体对象。
- 正确写法：`if (bgmTracks) { Object.values(bgmTracks).forEach(...) }`。停止只处理已存在的资源，创建只发生在真正要播放时。
- 同条件 A/B（BGM 关闭、390×844、4× CPU、0→30s）：3.5.9 创建 5 个 audio、detached +31；3.5.10 创建 0 个、detached +20~+22。BGM 开启对照仍创建 5 个、detached +30。
- **不要用 `+32 - 5` 推算预期值。** `detached = Memory.nodes - TreeWalker` 这个口径下，5 个 audio 实际只贡献约 9~11 个计数；剩余约 20 个是 about/CG 浮层在周期里的 detached 残留。验收主判据应是 `audioCreated`/`Runtime.queryObjects(HTMLAudioElement.prototype)`，其次才看 detached 总数。

## 3.5.10 十分钟长稳：快照根数比总 detached 更能定性（2026-12-04）

- 390×844、4× CPU、BGM 默认开启，21 样本 / 74 周期：listener 0/周期、observer 0、heap +0.029 MB/min、detached +0.024 节点/min，四项严格门禁 PASS。
- 30s 快照 detached 根 7 个（5 个 BGM audio + `#boot-screen` + Text），600s 为 6 个（5 audio + boot）；**根数没有增加**，说明总 detached 的 38–45 平台是同一批对象在抖动，不是新泄漏。
- 30→600s 快照 self_size +0.52MB，其中 code +0.34MB、native +0.13MB；无新增 detached 根、稳态斜率低于 0.05，更像 V8 对更多已走路径的惰性编译/字节码，不要只凭总 heap 增长判泄漏。
- 30s 快照会占用采样窗口，本轮周期数从无快照的 83 降到 74；门禁按样本回归，不要拿周期数直接对比。

## 门禁基线必须与要证明的区间对齐（v3.5.253）

- 10 分钟 soak 四项里只有 listener 判红 `+0.024/周期`，而原始曲线是 `0s=21 → 30s=23 → 600s 仍是 23`：
  这 +2 是首帧绑定 UI 的一次性初始化，不是每周期泄漏。heap/detached 早就用稳态窗口（丢 0s），
  只有 listener 拿 0s 当基线，于是把初始化算成斜率。
- 口径：**基线取稳态首样本（30s）**，与 heap/detached 一致；初始化增量单列（`listenerInitGrowth`）只报告不判失败；
  稳态内 `max - 基线` 仍照旧判，中途涨了又回落照样红，不放松。
- 反例提醒：改成稳态基线后，原本"0s 19 → 其余 20"的负例其实不该红了，测试要同步把增长挪到 30s 之后，
  否则是在用旧口径守门。
- 判红顺序：先看 detached/heap/observer 是否有趋势，再单独审 listener；四项里只有 listener 红而其余全平，
  九成是口径问题而不是产品泄漏。

## 6. observer 是「翻转即回调一次」，不是「一直相交就一直回调」（v3.5.434）

CG 图鉴按批插入卡片（每批 4 张），靠 `IntersectionObserver` 观察哨兵补下一批。问题出在对语义的误判：

- 390×844 档内容高 747、容器 647，`rootMargin: "240px 0px"`，**哨兵从第一批起就一直在相交范围内**；
- 插完第二批后，相交状态不再变化 → observer 不再触发 → 全解锁 11 张也只渲染 8 张，滚到底（`scrollTop` 最多 100）也出不来；
- 320×480（内容 2145 vs 容器 308）每次插入都把哨兵推出界，滚动就是一次真实翻转，所以从来不出问题 —— **这个 bug 只在「内容只比容器高一点点」的档位出现**。

正确做法（两条一起上，缺一条都还能被卡住）：

1. **补批后自查**：每批插入完成，判断哨兵是否仍在 `rootRect.bottom + rootMargin` 之内，是就继续 `appendBatch()`（用 `setTimeout(…, 0)` 而不是同步递归，保住分批插入的 INP 收益），并给一个轮数 guard 防死循环。
2. **把提示做成真控件**：底部「加载更多」必须是 `<button>`（可点、可 Tab、可 Enter），文案带剩余张数，全部显示后 `disabled` + 「已显示全部 N 张」。原实现是一句 `<div>` 文案，自动路径一失效，玩家连手动补都做不到。

判据：三档视口（320×480 / 390×844 / 1280×900）都要「滚到底 = 全量」，并单独把 390 档的「打开即全量」当回归判据；对旧版跑同一探针必须报红，否则探针没抓住缺陷。

## 7. 监听账本必须按「目标是否仍连接」过滤，否则把随元素回收的监听算成泄漏（v3.5.441）

10 分钟长稳长期报 `listener 每周期 +1.96`（要求 ≤0），但同一份报告里 `detached` 稳态 **-0.01**、`heap` **0.046**
都 PASS —— 监听在涨、元素却没留住，这本身就自相矛盾，应该先怀疑口径。

按挂载点聚合（临时副本打印 `layer | type | site`）定位到 CG 图鉴：

```
13x overlay | click   | renderCGGallery
12x overlay | keydown | 同函数内的卡片/按钮绑定
```

这些监听挂在**每次渲染新建的元素**上（图鉴定位条、加载更多按钮、`[data-cg]` 卡片）。下一个 `innerHTML` 重建
时元素被回收、监听随之消失 —— 但账本只按 key 记字符串描述、从不跟踪 GC，于是每开一次 CG 面板 +2。

正确做法：

1. 账本每条记录存 `elRef = new WeakRef(this)`（`this` 是 EventTarget）；window/document 一律算「仍连接」。
2. 采样时 `deref()?.isConnected` 过滤，产出**两个数**：`persistentListeners`（账本全量，只报告）与
   `connectedListeners`（门禁口径）。
3. 门禁只判 `connectedListeners`；老报告没有该字段时才回退旧口径。

实测对比（同一次 2 分钟运行）：账本全量 24→59（**+1.86/周期**，FAIL）／仍连接 24→30（**0.00/周期**，PASS）。
再跑 10 分钟确认 30 稳定不涨 → 结论「无真实泄漏」。

**教训**：探针本身也会腐烂。凡是「只有一项红、其余三项全平」的门禁报告，先把口径当嫌疑人。
