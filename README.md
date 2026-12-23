# 樱时信笺 · Sakura Letters

> 一款以「写信 / 回信」为核心交互的 HTML5 视觉小说：校园群像 + 时间循环 + 多结局。
> 在樱海学园的樱花季里，帮助三位女主角走出各自的困境，并最终写下自己。

- 当前版本：**v3.5.295**（内部技术测试版；**QA 工具去假阳性**，2026-12-23 09:06）。构建指纹 `3.5.295-3db4ba30`。`tools/games-font-audit.mjs` 的「越界」判据原来把三类正常情况算成缺陷：元素在可滚容器里只是滚出视口、锚点标签比它挂的点宽、@130% 下按钮换行（高 >64px）。改为逐级求「视口 ∩ `overflow:hidden/clip` 祖先」的硬裁剪矩形 + 可滚祖先另计 `scrollable` + 父容器任一边 <40px 视为锚点 + 按钮只看真的被裁。**320 档 `clipped 34 → hardClip 0`、`btnIssue 14 → 0`；390 档 `10 → 0`、`14 → 0`**，不改任何游戏行为。详见 [docs/20261223-0906-审计工具去假阳性-v3.5.295-Doubao.md](docs/20261223-0906-审计工具去假阳性-v3.5.295-Doubao.md)。
- 上一版本 **v3.5.294**（内部技术测试版；**「界面模糊」窄屏整块分区**，2026-12-23 08:37）。构建指纹 `3.5.294-d8cf7826`。320×480@130% 下「界面模糊」选项最长「自动（低配关闭）」要 192px，标签后只剩 146px（缩到「自动（低配）」仍差 2px），落成「标签一行、下拉缩进在左」的错位观感；窄屏改为标签独占一行、下拉满宽（235px），语义一字未改。另经全量重扫（390×844@130%：63 个溢出节点逐个翻到底逐字量行）确认待办里的「末行 2 字」已不再复现。详见 [docs/20261223-0837-界面模糊整行分区-v3.5.294-Doubao.md](docs/20261223-0837-界面模糊整行分区-v3.5.294-Doubao.md)。
- 上一版本 **v3.5.293**（内部技术测试版；**星盘 173→187、音效滑杆 88→175**，2026-12-23 07:50）。构建指纹 `3.5.293-f8c6178b`。① 星象滑杆下 8 个星座名原写全「白羊座」，31px 列宽里折两行、第二行只剩「座」，改写成「白羊 / 金牛…」（「当前：天秤座」仍全名）后单行 16px，省下的高度给盘：36vh → 39vh，**173 → 187px**，空白态与对齐态 `scroll=0`、重叠 0；② 设置里「▶ 试听」原来与滑杆同排把滑杆挤到 88px，移到标签行右侧后 **175px**。详见 [docs/20261223-0750-星座名单行与试听进标签行-v3.5.293-Doubao.md](docs/20261223-0750-星座名单行与试听进标签行-v3.5.293-Doubao.md)。
- 上一版本 **v3.5.292**（内部技术测试版；**设置面板滑杆行排版修正**，2026-12-23 07:22）。构建指纹 `3.5.292-2b1ddc0a`。320×480@130% 打开设置时，「界面字号」被挤成「标签+滑杆」一行、「130%」掉到第二行最左——数值标签写死了 `width:40px`，而 @130% 下「130%」本身要 52px，溢出把整行撑破。改为 `min-width:2.6em` + 右对齐、窄屏滑杆改弹性宽度（`flex-basis 76px`）、滑杆行标签独占一行：五条滑杆行全部稳定成「标签 / 滑杆+数值」，数值零裁字、滑杆 154~175px。详见 [docs/20261223-0722-设置面板滑杆行错位-v3.5.292-Doubao.md](docs/20261223-0722-设置面板滑杆行错位-v3.5.292-Doubao.md)。
- 上一版本 **v3.5.291**（内部技术测试版；**短屏星盘 158→173px**，2026-12-23 06:42）。构建指纹 `3.5.291-49d6034b`；`npm test` **170/170**、`test:defects` **89 项**（新增 1au）。320×480@130% 的玩法说明「旋转星图盘——对齐今夜最亮的星座」18px + 3px 字距折成两行白吃 27px；改 17px / 字距 0 后单行（52 → 25px），省下的高度全给盘：33vh → 36vh，**158 → 173px（+9.5%）**；并对齐成功、提示句出现后整层不再溢出（旧对齐态要滚 7px、「当前：X」贴住吸底确认键，现在 `scroll=0`、重叠 0）。四视口（对齐态）390×844 285 / 667×375 211 / 844×390 219 / 1280×800 285 零滚动不变。详见 [docs/20261223-0642-短屏星盘再放大一档-v3.5.291-Doubao.md](docs/20261223-0642-短屏星盘再放大一档-v3.5.291-Doubao.md)。
- 上一版本 **v3.5.290**（内部技术测试版；**正文末行不再被切三分之一**，2026-12-23 06:03）。构建指纹 `3.5.290-e4b4b647`；`npm test` **170/170**、`test:defects` **87/88**（1 项设计性跳过：离线启动需 SW，本环境未接管；新增 1at）。320×480@130% 的正文框 CSS 上限 197.6px、行高 41.99px＝4.71 行，静止画面最下面那行只露 16.8px（约四成），全量 523 个 ≥20 字节点里 270 个溢出、**269 个**带半截行。现在打字结束 / 转屏 / 改字号后按行高向下取整（`snapDialogLineBox`，<3 行不动、无溢出交回 CSS），末行永远完整、藏起来的是「整行以下」，翻页照旧读全：半截行 **269 → 0**。踩坑：内联 `max-height` 残留会让重算量到旧高度并「判定无需调整→清空」，必须**先清再量**。详见 [docs/20261223-0603-正文末行不切半-v3.5.290-Doubao.md](docs/20261223-0603-正文末行不切半-v3.5.290-Doubao.md)。
- 上一版本 **v3.5.289**（内部技术测试版；**竖屏星象盘 144→158px**，2026-12-23 05:21）。构建指纹 `3.5.289-9ca19440`；`npm test` **170/170**、`test:defects` **87/87**。320×480@130% 的星象玩法里，`.as-clue`（对齐成功后才写入提示句）平时一个字都没有，却带着 `min-height:20px` 常驻 + 8px 行距，白占 28px；现在 `.as-clue:empty` 不占位，余量全给盘：30vh → 33vh，**144 → 158px（+10%）**。上限是扫出来的：164px 起「当前：X」会被吸底「确认星象」压住（510px²），158px 时重叠 0、对齐态只多滚 7px；390×844 / 667×375 / 844×390 三档盘径不变。详见 [docs/20261223-0521-竖屏星盘收空白行-v3.5.289-Doubao.md](docs/20261223-0521-竖屏星盘收空白行-v3.5.289-Doubao.md)。
- 上一版本 **v3.5.288**（内部技术测试版；**一屏余量不再报「1/2」**，2026-12-23 04:21）。构建指纹 `3.5.288-30d6d565`；`npm test` **170/170**、`test:defects` **87/87**。320×480@130% 的 270 个溢出节点里 **132 个**「一屏就能看完」（32 个余量不足一行，最少只多 12px），提示却写「▼ 下翻 1/2」，玩家以为还有两屏、点一下已经到底。现在只有一屏余量（`total === 2`）只写「▼ 下翻」，`total ≥ 3` 才报 `p/total`（`sy_13_good_2` 130% 下仍 `1/10`）；翻到底回「▼」、节点推进与阅读比例还原不变。新增缺陷回归 1as。详见 [docs/20261223-0421-一屏余量不报页码-v3.5.288-Doubao.md](docs/20261223-0421-一屏余量不报页码-v3.5.288-Doubao.md)。
- 上一版本 **v3.5.287**（内部技术测试版；**横屏星象盘放大 2.3 倍、改左右两栏**，2026-12-23 03:46）。构建指纹 `3.5.287-936eb280`；`npm test` **170/170**、`test:defects` **86/86**。横屏手机（844×390 / 667×375）上星象玩法为「零遮挡」把 `.as-disk` 压到 24vh（≈93px，v3.5.284 的收法），星位、指针、中央窗口在 93px 内叠死，玩家看不出盘指着哪个星座，玩法核心丢了。现在宽 ≥600 且高 ≤420 时改左右两栏：盘在左放到 `min(220px, 56vh)`（844 档 **218px**、667 档 210px，是原来的 **2.3 倍**），滑杆 + 星座名 + 「当前：X」+ 对齐提示 + 「确认星象」在右列，且不再吸底；实测层高 390=390 / 375=375 零滚动、0 个可交互元素出屏、确认键底 359/348 留 30px 余量，竖屏 320 档（144px）与桌面（280px）不变。详见 [docs/20261223-0346-横屏星象盘可辨两栏-v3.5.287-Doubao.md](docs/20261223-0346-横屏星象盘可辨两栏-v3.5.287-Doubao.md)。
- 上一版本 **v3.5.286**（内部技术测试版；**翻页末页不再只多露半行**，2026-12-23 03:11）。构建指纹 `3.5.286-14133dc4`；`npm test` **170/170**、`test:defects` **86/86**。翻页步长原先固定 0.82 屏（320 档 162px），溢出量除不尽时最后一页只比上一页多露几十像素——某节点溢出 190px 时第二下只多 28px（不到一行 32px），看起来像「点了没反应」；实测 320×480 的 350 个溢出节点里 **71 个**如此（390 档 47、844×390 2）。改为把溢出量等分（`dialogPageMetrics`：`steps = ceil(over / 0.82屏)`、`size = over / steps`），每下新增量相同且必然 ≥ cap/2，最后一步直接贴底避免浮点误差；抽样 20 个长节点复测末页新增 < 24px 的 **0 个**，页码契约不变。详见 [docs/20261223-0311-翻页末页半行-v3.5.286-Doubao.md](docs/20261223-0311-翻页末页半行-v3.5.286-Doubao.md)。
- 上一版本 **v3.5.285**（内部技术测试版；**对白末行不再只剩两字**，2026-12-23 02:32）。构建指纹 `3.5.285-c052bc5a`；`npm test` **170/170**、`test:defects` **86/86**。`#dialog-text` 一直没设 `text-wrap`，中文长对白末行常只剩两字（「路。」「毯。」）；383 个 ≥40 字节点实测：320×480@130%（正文 259px）末行 ≤2 字的 **50 → 0**、390×844（325px）**22 → 1**、1280×800（1070px）**11 → 0**，反向变差 0 个（中文单字等宽、无劈词风险），一行 `text-wrap: pretty` 解决。真实渲染对比见 `qa-results/s285-d5_rewind-off|pretty.png`。详见 [docs/20261223-0232-对白末行孤字-v3.5.285-Doubao.md](docs/20261223-0232-对白末行孤字-v3.5.285-Doubao.md)。
- 上一版本 **v3.5.284**（内部技术测试版；**矮屏玩法层不再压掉最后一行**，2026-12-23 01:49）。构建指纹 `3.5.284-bb2a6e27`；测试 **170/170**、缺陷回归 **86/86**。三处同症状不同根因：①星象玩法 `.as-disk` 44vh 让 320×480@130% 层总高 546 > 480，星座名行被吸底「确认星象」压掉 1938px² → 收到 30vh（≤420 高再收 24vh），复测 `scrollHeight = clientHeight`；②茶道「相似度：90%」1600px² / 钢琴「先听一遍旋律——」2814px²，根因是 37 个玩法层共写 `padding:24px;gap:16px`，横屏内容高出 60~70px → 纵向改 `padding-block:10px;row-gap:8px`，横屏再收茶碗 96/80px、琴键 96px；③设置面板「数据备份」行在 215px 滚动区里吸底压住「粒子特效」1472px²——裸 `[class$="-actions"]` 命中了 `.config-data-actions` 等正文行，而 `#overlay` 就在 `#game` 内部（加 `#game` 前缀不隔离）→ 收窄为 `#game > .game-layer` / `#game > .mg-overlay` 的直接子层。工具 `qa-overlap.mjs` 新增 `--gk=1`（15 个剧情玩法 + 5 个后日谈），并修四处判定：`__ROOT_MISSING__` 不再退回 `document.body`、结局屏开着先回标题、进玩法点掉 `.gh-modal`、层内滚到底再量——五视口 **175 状态 0 重叠 0 未覆盖**。详见 [docs/20261223-0149-矮屏玩法层压字三处-v3.5.284-Doubao.md](docs/20261223-0149-矮屏玩法层压字三处-v3.5.284-Doubao.md)。
- 上一版本 **v3.5.283**（内部技术测试版；**结局屏四处目视缺陷 + 面板底部渐隐**，2026-12-23 00:55）。测试 **170/170**。真结局「★ 循环打破 ★」toast 压在结局大标题上（320 下盖住「花 信」）、正文末行 4 个结局只有 2 字、循环提示 22 字必折两行末行只剩「保留」、「樱 花 信 · 破 环」折成单字孤行——四处分别用删 toast / `text-wrap: pretty` / 拆 span + 窄屏隐藏分隔符 / `text-wrap: balance` 修掉；另给可滚面板正文加 30px 底部渐隐。详见 [docs/20261223-0055-结局屏四处目视缺陷与面板渐隐-v3.5.283-Doubao.md](docs/20261223-0055-结局屏四处目视缺陷与面板渐隐-v3.5.283-Doubao.md)。
- 上一版本 **v3.5.282**（内部技术测试版；**顶部提示不再压好感心条**，2026-12-23 00:15）。`flashHint` 写死 `top:88px`，320×480@130% 下提示条 88~200 压住心条 92~117（4000px²），改成按 `#heart-bar` 底边 +10px 定位并夹在对话框上沿之上；同版新增 `tools/qa-overlap.mjs`（可见元素两两相交普查 + `--selftest` 注入色块防假阴性）。详见 [docs/20261223-0015-提示条压心条与重叠普查-v3.5.282-Doubao.md](docs/20261223-0015-提示条压心条与重叠普查-v3.5.282-Doubao.md)。
- 上一版本 **v3.5.281**（内部技术测试版；**可滚提示条移到滚动区外**，2026-12-23 00:05）。sticky 圆形「↓」浮在正文上，12 面板 × 2 视口普查抓到 3 处压字 → 面板底部独立一行「↓ 往下还有」，滚到底收起。详见 [docs/20261223-0005-可滚提示条移到滚动区外-v3.5.281-Doubao.md](docs/20261223-0005-可滚提示条移到滚动区外-v3.5.281-Doubao.md)。
- 上一版本 **v3.5.280**（内部技术测试版；**浮层遮罩加深 + 面板可滚提示**，2026-12-22 23:58）。`#overlay` 透光 18% 能让标题页大标题透出来 → 加深到 0.92；`.overlay-body` 加可滚提示。
- 上一版本 **v3.5.279**（内部技术测试版；**解锁态标题页不再溢出、可滚提示不再误报**，2026-12-22 23:50）。构建指纹 `3.5.279-91072dcb`；测试 **170/170**。打通三条线后标题页是 11 项（多「★ 真结局 ★」「樱海后日谈」），1280×800 上内容高从 800 涨到 890，「关于」重新掉出视口；390×844 更出现「11 项全可见却弹 ↓」的误报（判据把底部版本号也算成要滚）。修法：中等高度档按 11 项再收一档（按钮内边距 11→9、间距 10→8、标题 68→62、英文行 12→9），890 → **800**、11 项全可见；`watchTitleScroll()` 判据改为「最后一个可见按钮是否完整落在视口内」。详见 [docs/20261222-2350-解锁态标题页溢出与可滚误报-v3.5.279-Doubao.md](docs/20261222-2350-解锁态标题页溢出与可滚误报-v3.5.279-Doubao.md)。
- 上一版本 **v3.5.278**（内部技术测试版；**标题页一屏放不下 → 桌面「关于」回到屏内 + 矮屏补滚动提示**，2026-12-22 22:55）。构建指纹 `3.5.278-5f2df330`；测试 **170/170**。1280×800 桌面窗口里标题页内容高 862 > 800，最末「关于」整项在屏外（未命中 max-height:560 与 max-width:768 两个压缩档）；320×480 @130% 首屏只露 5 个半按钮且无滚动提示。修法：中等高度档收标题与按钮（862 → 745）、`watchTitleScroll()` 溢出显示右下圆形「↓」、矮屏版本号改流式。
- 上一版本 **v3.5.277**（内部技术测试版；**CG 锁定卡不再重复显示角色名**，2026-12-22 22:30）。构建指纹 `3.5.277-51daf88b`；测试 **170/170**。CG 图鉴锁定卡的占位区与卡片底部各写了一次角色名，320×480 @130% 下同一张卡上「林诗雨」上下各出现一次，看起来像渲染重复；去掉占位区那份，占位区只留「？？？」，底部保留「未解锁 / 角色名」。同轮 11 个面板扫描（两视口 @130%）：横向越界 0，`overlay-body` 均可滚（save 1201 / cg 2003 / config 1042 / flowchart 3724 / keywords 1485 / gallery 1680 / about 1397，clientH 334）。
- 同轮前四修 **v3.5.272 / v3.5.273 / v3.5.275 / v3.5.276**（CG 图鉴查看器）：①翻页按钮 320×480@130% 被压到 65px、「‹ 上一张」四字逐字竖排 → 按钮 `nowrap` + `flex:0 0 auto`、窄档标题独占一行，实测 **96×45** 单行；②标题「（1 / 3）」被劈成「（1 /」+「3）」→ 计数包 `.cg-view-count` + nowrap；③遮罩 `rgba(8,4,16,0.92)` 透出背后正文与标题叠字 → **0.985**（no-blur 0.99）；④空态 `if (!unlocked.length) return;` 点了没反应 → 改说明卡（总张数 + 指引），✕ / 点遮罩 / Esc 三路可关。详见 [docs/20261222-2111-图鉴大图查看器小屏排版-v3.5.272-273-Doubao.md](docs/20261222-2111-图鉴大图查看器小屏排版-v3.5.272-273-Doubao.md)。
- 上一版本 **v3.5.276**（内部技术测试版；**图鉴空态改说明卡**，2026-12-22 22:05）。构建指纹 `3.5.276-42f64408`；测试 **170/170**。新存档在结局屏点「结局图鉴」以前零反应（`if (!unlocked.length) return;`），改为开一层说明卡：「还没有解锁的画」+ 画面总张数 + 下一步指引，✕ / 点遮罩 / Esc 三路可关。
- 上一版本 **v3.5.275**（内部技术测试版；**图鉴查看器遮罩不再透出背后正文**，2026-12-22 21:38）。构建指纹 `3.5.275-a6763f86`；测试 **170/170**。底色 0.92→0.985（低配 `no-blur` 用 0.99）。
- 上一版本 **v3.5.273**（内部技术测试版；**图鉴查看器页码「（1 / 3）」不再被劈成两行**，2026-12-22 21:24）。构建指纹 `3.5.273-4ef7ca7a`；测试 **170/170**。
- 上一版本 **v3.5.271**（内部技术测试版；**结局屏按钮不再折成两行、心动小结不再压住按钮、进结局不再有浮层盖标题**，2026-12-22 20:38）。构建指纹 `3.5.271-a3150212`；测试 **170/170**。发版后按「真实可见缺陷」口径复核线上结局屏截图，抓到三条断言抓不到的：①「返回标题」「结局图鉴」130% 下需 156px 而只有 136px，被折成「返回标/题」（修：nowrap + padding 18 / 字距 2，124px 单行）；②「♥ 苏念 · 心动 0 / 10」`margin-top:-16px` 与按钮下缘重叠 16px（100%/130% 都重叠，已归零）；③进普通结局的 toast「⟲ 时间回溯 · 第 N 次循环」压住结局标题，且与底部提示重复（已不弹）。v3.5.270 记录中文 `text-wrap: balance` 会劈词的尝试与撤回；v3.5.271 修掉 nowrap 带来的 390×844 容器被撑宽 18px（`.ending-content` 加 `width:100%`+border-box，窄档上限 340→480）。详见 [docs/20261222-2038-结局屏三处可见缺陷-v3.5.269-Doubao.md](docs/20261222-2038-结局屏三处可见缺陷-v3.5.269-Doubao.md)。
- 上一版本 **v3.5.268**（内部技术测试版；**320×480@130% 结局屏底部「第 N 次循环」不再被裁**，2026-12-22 20:09）。构建指纹 `3.5.268-a2127413`；测试 **170/170**。根因不是渲染抖动：矮屏档给 `#ending-title` / `#ending-text` 收窄 margin 的两条规则与基础规则**特异性相同（都是 1,0,0）且写在前面**，一直被后写的基础规则覆盖，v3.5.235 的矮屏收窄只生效了 padding，内容底部恰好等于 480（零余量），行高稍差就变 483 > 480。现改用 `#ending-screen #ending-title` / `#ending-screen #ending-text`（1,1,0），margin 真正收到 12px / 20px，实测 `.ending-content` top 16 / bottom **464**、余量 16px，`.ending-loop-hint` 完整在屏内。详见 [docs/20261222-2009-结局屏矮屏零余量与CSS特异性覆盖-v3.5.268-Doubao.md](docs/20261222-2009-结局屏矮屏零余量与CSS特异性覆盖-v3.5.268-Doubao.md)。
- 上一版本 **v3.5.267**（内部技术测试版；**320×480 气味记忆第三行卡片不再被吸底「确认」盖住**，2026-12-22 19:38）。构建指纹 `3.5.267-41d63502`；测试 **170/170**。改前 `#scentmem-layer` 内容 584 > 视口 480，第三行卡片被 `sticky bottom:0` 的「确认」压住（卡片∩吸底 5733px²）、底部提示 489~511 出屏；新增 `@media (max-height:520px) and (max-width:480px)` 改 3 列 2 行，实测 480=480 免滚、卡片∩吸底 0。同轮把玩法内文字对比度定量收口（中位 10.38，可见文字无低于 4.5:1，不改样式），见 [docs/20261222-1938-玩法文字对比度定量测量收口-Doubao.md](docs/20261222-1938-玩法文字对比度定量测量收口-Doubao.md)。
- 上一版本 **v3.5.266**（内部技术测试版；**844×390 横屏说明孤字行 + 塔罗牌堆被裁**，2026-12-22 19:05）。构建指纹 `3.5.266-d9c2ed8e`；测试 **170/170**。迷你玩法 `.mg-hint` 铺满 stage 760px、跑步说明尾句「快更重要」4 字孤行 → 收窄 42em + `text-wrap:balance`；塔罗层 543 > 390、牌堆 340~470 底部裁 80px → `@media (max-height:420px)` 收槽 76×108、牌堆 66×92、标题单行，实测整层 390=390 免滚、牌堆 227~319 全屏内、点 3 次 filled 3。
- 上一版本 **v3.5.265**（内部技术测试版；**320×480@130% 塔罗三张牌槽排成 2+1、第三张「未来」整张出屏**，2026-12-22 18:42）。构建指纹 `3.5.265-411bb7c3`；测试 **170/170**。窄屏 nowrap + 卡宽 86 + 标题压两行，实测需滚 0px。踩到「媒体查询不改特异性」：块写在基础规则之前只有 padding/gap 生效。
- 上一版本 **v3.5.186**（内部技术测试版；**线上 v3.5.185 自检首次全绿 + 取数容错提到 4 次**，2026-12-20 17:34）。构建指纹 `3.5.186-b0105b0a`；测试 **160/160**。
- 上一版本 **v3.5.185**（内部技术测试版；**发版自检区分「入口抖动」与「目录泄露」**，2026-12-20 16:37）。构建指纹 `3.5.185-0121c7f3`；测试 **160/160**。
- 上一版本 **v3.5.184**（内部技术测试版；**发版自检 404 检查时长收口 + 线上 v3.5.183 逐字节核对 5/5**，2026-12-20 15:50）。构建指纹 `3.5.184-48e0ab60`；测试 **160/160**。
- 上一版本 **v3.5.183**（内部技术测试版；**发版自检补「产物逐字节核对」+ 入口层 000 重试**，2026-12-20 14:35）。构建指纹 `3.5.183-07ab9cdf`；测试 **160/160**。
- 上一版本 **v3.5.182**（内部技术测试版；**索引契约扩到 `经验/`：补齐 3 篇漏收经验文件（16/16 收录）**，2026-12-20 11:26）。构建指纹 `3.5.182-defb1b02`；测试 **159/159**。
- 上一版本 v3.5.181（内部技术测试版；**`docs/` 文档必须进 [文档索引.md](文档索引.md)：补齐 10 篇历史漏收 + 第 60 条索引一致性契约**，2026-12-20 02:46）。构建指纹 `3.5.181-c58b7df1`；测试 **159/159**。上一版本 v3.5.180 见 [CHANGELOG 与 docs](文档索引.md)。
- 上一版本 v3.5.180（内部技术测试版；**`lazy-csp.e2e.mjs` 拆成共享 harness + 4 个分区用例文件**（`lazy-csp-helpers.mjs` 193 行 + load/gap/hedge/gamekit 共 22 条 + 17 行入口 runner，P2 #13），新增第 59 条契约；线上全量 11 画像 11/11、3,969 步、0 报错）。
- 上一版本 v3.5.179（内部技术测试版；**同一 kind 的玩法浮层还挂着时，重复 `createShell` 先收掉旧层再建新层（P2 #12）**——原来每次 `createShell` 直接建新层不查同 kind 旧层，上游重复调用或旧层异常未清理时会叠出两个同 id 的 `.game-layer`：旧层 60s 停留提醒 / 180s 自动跳过 / 读快通计时器仍在跑、说明栏还挂着、生命周期多登记一份。现 `createShell` 开头先查 ``document.getElementById(`${kind}-layer`)`` 且带 `.game-layer` 类：打一条 `console.warn` 并优先调用旧层挂载的幂等 cleanup（`stale.__gkCleanup()`：停计时器、移说明栏、移除 layer、注销生命周期），无属性则 `stale.remove()` 兜底，再建新层；`cleanup()` 定义后加 `layer.__gkCleanup = cleanup;`，旧层迟到 `finish()`/`cleanup()` 因 `cleaned` 守卫无效；正常路径上游不重复调用、行为不变。lazy-csp 新增第 22 条 `DUPLICATE_SHELL`（重复后仅剩 1 层、旧层 disconnected、activeCount=1、说明栏 1 个属新层、旧层迟到调用无效、新层 cleanup 全归零）+ consistency 第 58 条；反证关守卫重建单跑新用例报 `AssertionError expected 1 / actual 2`；`npm test` **157/157**（consistency **58 条**）、lazy-csp Chromium **22/22**（165.6s）、audit 637/637 + 979 边 0 断链；指纹 `3.5.179-7047c96c`，post br **44,595B** / raw **184,942B**（+41B/+258B），engine br **42,239B** / raw **134,170B**（+336B/+708B，仅头注+changelog）；玩法规则、剧本、判定与样式零改动；**已部署并核对**：`89473d9` 推 origin + gitcode 一次成功，13:15:10 CST `/VERSION=3.5.179`、13:15:18 CST health `version=3.5.179`/`database=ok`、13:15:19 CST 首页 200/18,715B `3.5.179-7047c96c` 6 处、线上 post 184,942B / engine 134,170B / sw 18,637B / gamekit.js 23,582B 与本地 `cmp` 一致；线上 `fast` 冒烟第 1 次 `page.goto` `net::ERR_TIMED_OUT` 自动重开 1 次后通过 206 步/62.9s/浮层 42/chunk失败 0 重试 0/控制台错误 0 → `shiyu_normal`（等加载 1 拍 `d1_night_stars` 0.2s）；**线上全量 11 画像回归 11/11 通过**（2026-12-18 14:58 CST 验证轮：首轮 9/11 + `sunan` / `xiazhi_rev` 单画像补跑各 1/1，**3,820 步 / 0 控制台错误 / 0 报错**，落点与 v3.5.178 一致；全轮入口失败 9/20 次约 45%，`/VERSION` 探活 9 次仅 3 次 200、6 次 8–10s 超时，维持收窄到 Instabox 盒子 / 隧道入口层）。）
- 上一版本 v3.5.178（内部技术测试版；**线上全量 11 画像 11/11 通过**（2026-12-18 13:02，3,891 步 / 0 报错）；**构建脚本单跑自动重算资源指纹**——单独运行 `tools/build_bundles.py`（不改版本号、只重建）会把 `index.html` / `sw.js` 的 `?v=<版本>-<8位指纹>` 重置为裸版本号，发布后可能命中 immutable 旧缓存（v3.5.177 反证重建时已踩到，只能手工补跑 `bump_version.py` 恢复）；现 `tools/asset_fingerprint.py` 拆出 `apply_fingerprint()` 并新增 `--apply-only`（只重算指纹不重建），`tools/build_bundles.py` 结尾（`gen_sri.mjs` 与清理旧包之后）在未设置 `GAYME_SKIP_FINGERPRINT` 时自动调用它；`bump_version.py` 发起的构建带 `GAYME_SKIP_FINGERPRINT=1`，由 bump 结尾统一算一次，指纹口径与顺序不变；`tests/consistency.test.mjs` 新增第 57 条契约；探针：无改动直跑保持 `3.5.178-56f03748`、临时改 `css/style.css` 后直跑自动变 `3.5.178-77ea0dc0`、还原后回到 `56f03748`，复跑 `bump_version.py 3.5.178` 只 1 次构建 + 1 次指纹；`npm test` **156/156**（consistency 57 条）、lazy-csp Chromium **21/21**（163.97s）、audit 637/637 + 979 边 0 断链；`57a87f8` 推 origin + gitcode，11:27:17 CST `/VERSION=3.5.178`、health `version=3.5.178`/`database=ok`、首页 6 处指纹、线上 engine/sw 与本地逐字节一致；线上 `fast` 冒烟第 1 次 `page.goto` `ERR_TIMED_OUT` 自动重开 1 次后通过 202 步/60.1s/0 报错 → `shiyu_normal`；玩法规则、剧本、判定与样式零改动；指纹 `3.5.178-56f03748`。）
- 上一版本 v3.5.177（内部技术测试版；**玩法浮层退出后焦点交还新节点**——结果面板「继续」/未结算「跳过这个玩法」/Esc 关掉浮层时，原焦点按钮随 `cleanup()` 被移除、`activeElement` 落回 body，读屏听不到下一个节点正文、键盘焦点也丢了；现 `gamekit.exitNode` 跳完新节点后经宿主 `focusNodeContent` 补位（只在焦点确实悬空时接管，不抢顶栏等其它控件）：对白/信件/结局节点立即落到 `#dialog-text`（`tabindex=0`、`aria-live=polite`，打字机结束撤 `aria-busy` 后随焦点朗读，空格/回车照旧推进）；选项/下一场玩法层先等它们自己的 rAF 落焦点，仍悬空再在 `#choices`/`.game-layer`/`.mg-overlay` 找首个可见可操作元素兜底；lazy-csp 新增第 21 条 `FOCUS_RESTORE` 用例与 consistency 第 56 条契约，`npm test` 155/155、lazy-csp 21/21，反证去掉调用即报 `<BODY id="">`；指纹 `3.5.177-92490c7d`。）
- 上一版本 v3.5.176（内部技术测试版；**试玩全量验收按画像自动重开入口类失败**——线上 Instabox 盒子 / 隧道入口层间歇不可用时，11 画像一轮常有一半卡在 `page.goto` 60s 超时（07:16 验证轮首轮 4/11 + 7 个 `net::ERR_TIMED_OUT`），只能人工逐画像复跑。现 `tests/browser/playtest.e2e.mjs` 把 `page.goto` 与引擎就绪两步失败标 `e.navFailure`，原单次执行改名 `runOnce`、外层 `runOne` 只对 `navFailure` 整画像重开（默认最多 2 次，`PLAY_RETRIES` 可调、0 关闭），进页后的卡住 / 控制台报错 / 断言失败照旧立刻判红；每次重开打印 `[play] 重试 <画像>：第 N 次没打开页面（原因）→ 第 N+1/M 次尝试`，跑完汇总 `[play] 逐画像重试：…`；整条用例上限统一 m30（1800s）给重开留时间，页面内等待与断言不变。新增 consistency 第 55 条契约；`npm test` **154/154**（consistency 55 条、story-graph 30 条）、audit 637/637 + 979 边 0 断链；反证 `PLAY_BASE_URL=http://127.0.0.1:9/ PLAY_RETRIES=1 PERSONA=fast` 恰 2 次尝试后打印重试行与汇总并 `# fail 1`；本机 `fast` 整局 202 步/66.5s/浮层 39/chunk失败 0 重试 0/0 报错 → `shiyu_normal`（无重开时日志与旧版一致）；指纹 `3.5.176-e12a4ab5`，main br 2,422B、title br 3,829B、post br 44,517B（未变）、engine br 41,345B（+257B 仅头注/changelog）、story br 94,974B；产品玩法、剧本与判定零改动；已推双远端（`9c6890e`），09:03:10 CST `/VERSION=3.5.176`，09:03:14 CST health `version=3.5.176`/`database=ok`，09:05:20 CST 首页 `?v=3.5.176-e12a4ab5`，09:05:22 线上 `engine.bundle.js` 含 `3.5.176`，09:05:24 `post.bundle.js` 200（184,639B）；线上全量 11 画像（默认重开 2 次，634.0s）：10/11 单轮完成 0 报错，4 个画像被自动重开（`loop`/`shiyu_bad`/`sunan` 各 1 次后通过，`explore` 重开 2 次用尽仍入口超时并在汇总行如实报出））
- 上一版本 v3.5.175（内部技术测试版；**线上全量 11 画像 11/11 通过**（2026-12-18 07:16，3,985 步 / 0 报错）；**玩法结果面板补读屏语义**——v3.5.172 起玩法 `finish()` 结算后焦点落到「继续」按钮，但 `js/gamekit.js` 的 `showReading()` 结果面板只是无中文档语义的 div/button，读屏只念「继续 按钮」，刚结算出的标题与说明听不到。评估后不挂 `role="status"`/`aria-live`（动态插入的实时区初始内容常不播报，且会与焦点朗读重复），也不在已有 `role="dialog"` 的玩法层里嵌套 dialog；现给结果面板 `role="group"` + `aria-labelledby`（标题 id）+ `aria-describedby`（正文 id），标题/正文由递增 `readingSerial` 发唯一 id（类名与样式不变），「继续」按钮 `aria-describedby` 同时指向标题与正文 id，焦点落上即把本次结算文案一起念出。lazy-csp 第 20 条 `SETTLED_CLEANUP` 扩 `a11y` 快照 + 新增 10 条断言（构建前旧包首跑即 `role=''` not ok 反证），新增 consistency 第 54 条契约；`npm test` **153/153**（consistency 54 条、story-graph 30 条）、lazy-csp **20/20**、audit 637/637 + 979 边 0 断链、本机 `fast` 整局（`/tmp/local-fast-35175.log`）205 步/65.0s/快通 40 兜底 2/浮层 42/chunk失败 0 重试 0/控制台错误 0 → `shiyu_normal`（等加载 2 拍：`d1_night_stars` 1 拍/0.2s，`d5_palette` 1 拍/0.2s）；指纹 `3.5.175-7bb09635`，main br 2,422B、title br 3,829B、post br 44,517B（+52B）、engine br 41,088B（+175B 仅头注/changelog）、story br 94,974B；产品玩法、剧本与判定零改动；已推双远端（`d3d4aca`），05:12:15 CST 部署核对 `/VERSION=3.5.175`，05:13:15 CST health `version=3.5.175`/`database=ok`，首页 `?v=3.5.175-7bb09635`，线上 `post.bundle.js` 200 含 `setAttribute("role","group")`、`engine.bundle.js` 200 含 `3.5.175`；线上 `fast` 整局冒烟第 1 次通过：205 步/64.0s/浮层 42/chunk失败 0 重试 0/0 报错 → `shiyu_normal`，等加载 3 拍（3 段：`d1_night_stars`、`d5_palette`、`d4_shadow` 各 1 拍/0.2s）；未跑线上全量 11 画像）
- 上一版本 v3.5.174（内部技术测试版；**试玩页面导航与引擎就绪等待上限收进 `PAGE_TIMEOUT`**——`playtest.e2e.mjs` 的 `page.goto` 60000 与引擎就绪 `waitForFunction` 30000 原来直接写在调用处，线上盒子抖动想单独调 goto 得翻调用处、也容易与 `TEST_TIMEOUT` 用例上限混改；现收进 `tests/browser/test-timeouts.mjs` 的 `PAGE_TIMEOUT = { goto: 60_000, engineReady: 30_000 }`，数值不变，`consistency` 第 50 条改走常量 + 新增第 53 条锁导出/导入/引用并禁止写回硬编码；`npm test` **152/152**（consistency 53 条）；本机 `fast` 整局 205 步/59.2s/0 报错；指纹 `3.5.174-5315b532`，engine br 40,913B（+126B，仅头注/changelog）；仅改测试脚本与头注/changelog，玩法与剧情零改动；已部署并核对（03:03:09 CST `/VERSION=3.5.174`、health `version=3.5.174`/`database=ok`、首页 `?v=3.5.174-5315b532`、post 03:04:45 CST 200、线上 engine bundle 含 `3.5.174`），线上用新 playtest 跑 `fast` 冒烟：第 1 次 `page.goto` 遇盒子 `ERR_TIMED_OUT`，第 2 次通过——208 步/61.9s/快通 40 兜底 2/浮层 42/chunk失败 0 重试 0/0 报错 → `shiyu_normal`，输出 `等加载 3 拍（3 段：d1_night_stars 1 拍/0.2s，d5_palette 1 拍/0.2s，d4_shadow 1 拍/0.2s）`）
- 上一版本 v3.5.173（内部技术测试版；**试玩等加载诊断按节点记拍数与真实耗时**——v3.5.172 线上验收遇盒子抖动时日志只报「等加载 792 拍」，看不出卡在哪个节点、几段等待、真实等了多久。现 `tests/browser/playtest.e2e.mjs` 的 `stats` 新增等加载账本 `loadingByNode` / `loadingOrder` / `loadingMsByNode` / `loadingRuns`，`closeLoadingRun()` 在换节点、pending 清空、结局、卡死、超时收尾时结算真实毫秒；`[play]` 行输出 `等加载 N 拍（M 段：node A 拍/Xs，…）`，等满 50s 预算落进卡死判定时打印「卡住时的等加载：node/waited/ticks/pending」。新增 consistency 第 52 条（并更新第 50 条适配 `closeLoadingRun`）。`npm test` **151/151**、audit 637/637 + 979 边 0 断链、本机 `lazy` 368 步 / 59.3s / 浮层 85 / 0 报错；指纹 `3.5.173-a1a4d42f`，engine br 40,787B（+115B，仅头注与 changelog）；已部署并核对（01:06:49 CST `/VERSION=3.5.173`、health ok、首页 `?v=3.5.173-a1a4d42f`、post 200），线上 `fast` 冒烟通过（首次 `page.goto` 遇盒子 `ERR_TIMED_OUT`，重试 205 步/63.7s/0 报错 → `shiyu_normal`），新格式线上可见 `等加载 3 拍（3 段：d1_night_stars 1 拍/0.2s，d5_palette 1 拍/0.2s，d4_shadow 1 拍/0.2s）`；玩法与剧情不变、产品玩法代码零改动）
- 上一版本 v3.5.172（内部技术测试版；**玩法结算后收走「跳过这个玩法」并停掉自动跳过计时器**——`js/gamekit.js` 的 `createShell.finish()` 结果面板出现后，原说明栏（含 `.gh-skip`「跳过这个玩法」）仍挂在 DOM 上，60 秒 `nudgeTimer`（高亮并提示去跳过）、180 秒 `autoSkipTimer`（「已自动跳过这个玩法」直接关结果面板跳走）与快通 `fastCancel` 都没停；读结果时会被误导甚至 3 分钟后被送走。现 `finish()` 立即 `clearTimeout(nudgeTimer)` / `clearTimeout(autoSkipTimer)` / `fastCancel?.()`，`helpBar?.remove(); helpBar = null`（`helpBar` 改 `let`），并在 `showReading` 后把焦点移到 `.${prefix}-reading-close`「继续」；入场 rAF 焦点加 `!resultSettled` 守卫避免同帧结算被抢回。Esc 仍按 v3.5.168 的 `exitNode()`（结算过按 `resultNext`）退出。新增 `__GAME_KIT_TIMEOUTS__ = { nudge, autoSkip }` 仅供 e2e 缩短 60s/180s。lazy-csp 第 16 条更新（结算后无说明栏/跳过）、新增第 20 条 `SETTLED_CLEANUP`（未结算 250ms 亮 `gh-nudge`、~700ms 自动跳过；结算后等 1.3s 结果仍在/无说明栏/焦点在继续，点继续按 `d2_evening` 分支）+ consistency 第 51 条；反证撤回 3.5.171 版 gamekit 第 20 条即 `not ok`。`npm test` **150/150**（consistency 51 条）、lazy-csp **20/20**、audit 637/637 + 979 边 0 断链、本机 `lazy` 369 步 / 59.0s / 浮层 85 / 0 报错。指纹 `3.5.172-6c2176ba`；已部署并核对（15:27:09 CST `/VERSION=3.5.172`、health ok、首页 `?v=3.5.172-6c2176ba`、post 200 含 `__GAME_KIT_TIMEOUTS__`）；线上验收遇 Instabox 隧道/盒子抖动（`/VERSION` 偶发无响应、恢复后 2.8–4.1s），两轮全量各有 2 个画像 `ERR_TUNNEL_CONNECTION_FAILED`，第 2 轮跑通的 8 个画像全绿、定向复跑 `reverse`/`careful`/`sunan_web` **3/3 清白通过**，合并覆盖 **11/11 在 v3.5.172 上 0 报错到达结局**（3,881 步、全画像 chunk失败 0 重试 0）；玩法与剧情不变）
- 上一版本 v3.5.171（内部技术测试版；**过期对冲迟到成功要兑现当前闸门放行当前占位**——v3.5.170 首版的写法是每个占位各自建 `hedgePromise`，`hedgeModule` 成功时只喊自己那个占位的 `hedgeResolve`；当上一节点超时作废后发出的旧对冲在新节点占位（`d3_tarot`）就位之后才成功：旧占位早已 `settled` 不理，新占位还等着自己那轮 `loadModule` 的永挂 Promise —— 模块明明已 `loaded` + 注册、`pending=[]`，界面却被占位收着（`dialog hidden`）、浮层不开、节点卡住（v3.5.170 线上全量 `lazy` 实测 784 步/163.9s 卡 `d3_tarot`）。现 `js/games/lazy-loader.js` 的 `loadModule(name)` 每轮载入建共享闸门 `token.releaseGate`，返回 `Promise.race([Promise.all([ensureGamesCss(), importModule(name, token)]).then(() => true), gate])`；`hedgeModule` 成功时取**当前**令牌兑现闸门（放行所有等待这一轮载入的调用方）再换缓存项；占位 handler 回到直接 `loadModule(moduleName).then(...)`，不再自建对冲 Promise。另修 harness 误报：`tests/browser/playtest.e2e.mjs` 的等加载 50 秒预算改为按节点重置（`loadingSince` + `loadingNode`）——两个同模块玩法节点背靠背超时（`d2_dreamweave → d3_tarot`）时 `pending` 一刻不空，原预算被第一段 45 秒吃掉大半，第二段才等 5 秒就落进卡死判定（v3.5.170 线上全量 `sunan` 实测 573 步/113.5s「卡在 d3_tarot」为误报）。新增 lazy-csp 第 19 条（扣住旧占位发出的第一条对冲、新占位就位后放行 → 当前占位 50ms 内开出 `#collage-layer`、`failures` 仍 1、`hedged={total:2,succeeded:1,byModule:{direct:2}}`）+ consistency 第 49 条更新 + 第 50 条；反证撤 lazy-loader 回 3.5.170 首版第 19 条即 `not ok`。`npm test` **149/149**、lazy-csp **19/19**、audit 637/637 + 979 边 0 断链、本机 `lazy` 371 步/54.9s/浮层 85/0 报错。指纹 `3.5.171-c9bf7185`；已部署并核对（10:57:13 CST），**线上全量 11 画像 11/11**（3,977 步 / 440.2s / 0 报错 / 0 没跑完；`lazy` 368 步/65.2s → `shiyu_normal`、`sunan` 369 步/60.0s → `sunian_bad`）；玩法与剧情不变）
- 上一版本 v3.5.170（内部技术测试版；**慢提示时并行发换 URL 的对冲请求，别干等 45 秒跳过整段玩法**——3.5.169 解决了挂一次连累整个模块，但当次那段玩法仍会丢（3.5.168 线上全量首次跑的 `sunan_web` 就是 `nature.js` 挂 >45s 被跳过）；线上只读探针显示 SW 接管页面约在导航后 4–6 秒（接管后预缓存 23 条完整、chunk 走缓存秒开），开局前几秒的玩法节点走直连网络，托管抖动直接打到玩家身上。现 `js/games/lazy-loader.js` 新增 `hedged` / `hedgeSeq` / `hedgeModule(name)`：慢提示（默认 8 秒）回调里若节点未换走、未对冲过、未加载，就并行发一条换 URL 的 `retry=N` 请求（序号 = 作废基数 + 重试档数 + 对冲序号，首个即 `retry=4`，不与 `retry=1/2` 撞键），占位等待改 `Promise.race([loadModule(moduleName), hedgePromise])`——对冲先回来就照常开层、看护收手、不记失败；对冲成功把缓存项换成已兑现并作废旧令牌；对冲失败静默，原请求与 45 秒看护链照旧。`__GAME_LAZY__.hedged` 记 `total/succeeded/byModule`。新增 lazy-csp 第 18 条（首条请求挂住 → 300ms 慢提示发对冲 → 700ms 左右开出 `#spectrum-layer`、`failures=0`、`hedged={total:1,succeeded:1}`）+ 第 17 条适配对冲（路由把对冲也挂住、只放行作废后的 `retry=1`）+ consistency 第 49 条；反证撤 lazy-loader 改动第 18 条即挂。`npm test` **148/148**、lazy-csp **18/18**、audit 637/637 + 979 边 0 断链、本机 `lazy` 370 步/56.3s/浮层 85/0 报错。指纹 `3.5.170-16f6a4e9`；玩法与剧情不变；**10:18:13 CST 部署后线上全量 9/11：`lazy` 卡 `d3_tarot` 为过期对冲缺陷、`sunan` 卡 `d3_tarot` 为 harness 等加载预算误报，均于 v3.5.171 修复**）
- 上一版本 v3.5.169（内部技术测试版；**一个玩法包挂死一次，不再让整个模块报废一整局**——v3.5.168 线上全量首次跑时 `sunan_web` 的 `nature.js` 挂住 >45s，看护链按设计跳过 `constellation` 让玩家继续，但那条 `import` 既不 resolve 也不 reject，`loadPromises` 里永远留着它：之后再进同模块玩法节点（星图 / 风筝 / 萤火……）拿到的仍是这条永挂 Promise，只能再等 45 秒再被跳过；同 URL 再 `import()` 也只会并回模块表里那条挂住的旧请求。现 `js/games/lazy-loader.js` 超时跳过时作废这次载入（`invalidateHungModule`，且必须早于 `skipBrokenNode`）：旧重试循环令牌 `cancelled` 停手、摘掉 `loadPromises` 缓存项（`loadModule` 的 catch 加身份守卫只清自己那条）、`hungRetries[name]+1`，下次用 `retry=N` 换 URL 重发；`__GAME_LAZY__.hungRetries` 可查。正常首次载入 URL 与此前一致。新增 lazy-csp 第 17 条（`direct.js` 首条请求永不返回 → 跳过 `d3_spectrum` → 进 `d4_shiyu_collage` 应换 `retry=1` URL 重新载入并开出 `#collage-layer`，`failures` 仍 1）+ consistency 第 48 条；反证：撤 lazy-loader 改动即挂。`npm test` **147/147**、lazy-csp **17/17**、audit 637/637 + 979 边 0 断链、本机 `lazy` 370 步/56.2s/浮层 85/0 报错。指纹 `3.5.169-c5585139`；已部署并核对（09:27 CST），**线上全量 11 画像 11/11**（3,869 步 / 507.8s / 0 报错 / 0 没跑完）；玩法与剧情不变）
- 上一版本 v3.5.168（内部技术测试版；**结果面板上按 Esc 会丢掉刚匹配到的分支 next**——`createShell` 的 `finish()` 把结果面板挂进浮层后，面板开着时 `cleaned` 仍是 false：layer 的 Esc keydown、还挂着的「跳过这个玩法」、180s 自动兜底定时器都能触发，原来一律 `jumpNext(nodeId, undefined)` 走节点默认 next，把 `matched.next` 的分支覆盖丢了（剧本里有 18 处分支 next 与节点默认 next 不同，玩法侧如 `d4_puzzle` / `d5_perfume` / `d7_echoloc` / `d15_flag` / `afterword_proofread` 的成功·失败分支）。现 `js/gamekit.js` 新增 `resultSettled` / `resultNext` 与统一出口 `exitNode()`（结算过按 `resultNext`，没结算按默认 next），五处出口（跳过 / 已读快通 / 自动兜底 / Esc / 结果面板「继续」）同一口径。新增 lazy-csp 第 16 条用例（Esc / 继续 / 结算后点跳过都落到匹配分支 `d2_evening`，未结算 Esc 仍走默认 `d1_night_home`）+ consistency 第 47 条；反证：撤 gamekit 改动新用例报实际 `d1_night_home`。`npm test` **146/146**、lazy-csp **16/16**、audit 637/637 + 979 边 0 断链、本机 `lazy` 372 步/54.5s/85 浮层/0 报错。指纹 `3.5.168-193726e3`；已部署并核对（08:24 CST），**线上全量复跑 11 画像 11/11**（4,005 步 / 456.7s / 0 报错 / 0 没跑完；第一次全量 `sunan_web` 偶遇 `nature.js` 挂住 >45s，产品按设计跳过并跑完，单跑复验通过）；玩法与剧情不变）
- 上一版本 v3.5.167（内部技术测试版；**玩法包慢时，加载间隙只剩空屏**——3.5.162 为了不让玩家把玩法节点点过去，占位期把对话框藏了；可玩法包没回来的那几秒（弱网 / 连接半死）屏幕上是纯空白：没有对白、没有浮层、没有任何文字，直到 8 秒慢提示才有「玩法资源正在加载…」一句，玩家分不清在等还是卡死。现 `js/games/lazy-loader.js` 占位超过 300ms 就往 `#game` 挂一条「玩法准备中…」提示条（`role=status`、`pointer-events:none`、不设 class 以免被 `hasActiveInteractionLayer` 当成互动层）：包回来 / 超时 / 失败收尾即收；返回标题、读档换节点、重开由 200ms 看门狗按 `nodeChangedSince` 收走。新增 lazy-csp 两条回归用例（出现与收起；挂住后换节点跟着收走）+ consistency 第 46 条；反证：撤修复新用例即挂。`npm test` **145/145**、lazy-csp **15/15**、audit 637/637 + 979 边 0 断链、本机 `lazy` 368 步/61.1s/85 浮层/0 报错。指纹 `3.5.167-b9eda53c`；已部署并核对（07:30 CST），**线上全量 11 画像 11/11**（3,780 步 / 555.9s / 0 报错 / 0 没跑完）；玩法与剧情不变）
- 上一版本 v3.5.166（内部技术测试版；**返回标题或读档换节点后，8 秒加载提示还会弹在标题页上**——3.5.152 的 `slowTimer` 只看 `settled`，玩家进了玩法节点等不到包、返回标题（`currentNode=null`）或读档换到别的节点后，`WATCHDOG.slow` 到点照样弹「玩法资源正在加载，网络慢时会多等一会儿」（探针实测标题页 `inGame=false` 时仍收到）。现 `slowTimer` 也走 `nodeChangedSince(nodeId, entrySeq)`（`currentNode` + `nodeEnterSeq` 两道判定），节点已换走就闭嘴；`giveUpTimer` 原本已有同样守卫。新增 lazy-csp 回归用例「玩法包挂住时返回标题或读档换节点，迟到的加载提示不能弹在别的界面上」（反证：撤修复即报标题页收到该提示）+ consistency 第 45 条。`npm test` **144/144**、lazy-csp **13/13**、audit 637/637 + 979 边 0 断链、本机 `lazy` 367 步/60.0s/85 浮层/0 报错。指纹 `3.5.166-5c921538`；已部署并核对，**线上全量 11 画像 11/11**（3,801 步 / 552.3s / 0 报错）；玩法与剧情不变）
- 上一版本 v3.5.165（内部技术测试版；**玩法包没回来时读档到同一节点，会叠出两个浮层**——3.5.162/163 的 `nodeChangedSince` 只比 `state.currentNode`，读档 `restoring` 回同一节点时 `currentNode` 当然还是它：上一次占位以为「没换走」照常开层，新一次进入也开一次（实测 `d2_dreamweave` 上叠出两个 `dreamweave-layer`）。现 `js/engine.js` 的 `state` 新增 `nodeEnterSeq`，`gotoNode()` 每真进一次节点（含 restoring）+1；占位 handler 进入时记下 `entrySeq`，`nodeChangedSince(nodeId, entrySeq)` 先比 `currentNode` 再比 `nodeEnterSeq`，对不上同样算「已换走」（只记 `staleOpens`、不动界面）。新增 lazy-csp 回归用例「玩法包没回来时读档到同一节点不能叠出两个浮层」（反证：撤修复即报实际 `["dreamweave-layer","dreamweave-layer"]`）+ consistency 第 44 条。`npm test` **143/143**、lazy-csp **12/12**、audit 637/637 + 979 边 0 断链、本机 `lazy` 371 步/58.1s/85 浮层/0 报错。指纹 `3.5.165-58f41fb0`；已部署并核对，**线上全量 11 画像 11/11**（3,877 步 / 503.8s / 0 报错）；玩法与剧情不变）
- 上一版本 v3.5.164（内部技术测试版；**试玩回归一条画像失败不再吞掉后面整批、也不吊住进程**——3.5.163 线上全量里 `careful` 在 `page.goto` 等 `load` 上偶发 30 秒超时 → `Promise.all` 立刻 reject → 抛错跳过 `browser.close()` → node 吊到外层 `timeout 1200` 才被杀，后面的 `sunan` / `sunan_web` / `xiazhi_rev` 根本没跑。现每批 `Promise.allSettled` 把失败收进 `batchFailures`、其余批次照跑；`browser.close()` 进 `finally`；结尾统一断言；`goto` 改等 `domcontentloaded`（60s）、引擎就绪等待 15s→30s。新增 consistency 第 43 条；反证：旧脚本连不上端口吊到 `timeout 45`（exit 124），新脚本 4.0s 收尾。`npm test` **142/142**、audit 637/637 + 979 边 0 断链；已部署并核对（`/VERSION=3.5.164`、health `database=ok`、首页 `?v=3.5.164-fbe65540`），**线上全量 11 画像 11/11**（3,789 步 / 564.3s / 0 报错 / 0 没跑完）。只改测试脚本，产品代码与剧情不变）
- 上一版本 v3.5.163（内部技术测试版；补 3.5.162 守卫的洞——**加载间隙返回标题时，迟到的玩法包会在标题页开浮层**。`backToTitle()` 把 `state.currentNode` 置为 null，而 3.5.162 的 `nodeChangedSince` 写成 `!!current && current !== nodeId`，把 null 当成「没变」，包回来后又照旧 nodeId 调 `GameKit.run`（实测标题页上出现 `dreamweave-layer`）。现只要引擎状态在就严格比对 `currentNode`；节点已换走时不再动对话框（新节点 / 标题页已自己设好显隐），三处守卫只记 `staleOpens` 后 return；`giveUpTimer` / `.catch` 也不再按旧节点 `skipBrokenNode`。新增 lazy-csp 回归用例「返回标题后包回来不能在标题页开浮层」（反证：撤修复即挂）+ consistency 第 42 条。`npm test` **141/141**、lazy-csp **11/11**、audit 637/637 + 979 边 0 断链、本机 `lazy` 368 步/58.9s/85 浮层/0 报错。指纹 `3.5.163-6faa2d7e`；玩法与剧情不变）
- 上一版本 v3.5.162（内部技术测试版；**玩法包没回来时点对白会把玩法节点点过去**——通用玩法分发不隐藏对话框（隐藏本来是 `createShell` 干的），占位 handler 接管的那几秒对话框还停在上一节点的文字上，玩家再点一下就走 `advance()` → `gotoNode(node.next)`：实测 `d2_dreamweave` 一下点成 `d3_tarot`，包回来后又照旧 nodeId 开浮层，`dreamweave-layer` 叠在 `tarot-layer` 上。现占位期先藏对话框并挂 `pendingInteraction`（对话框点击 / 空格 / 回车 / auto 全停住），包回来时先把界面恢复原样再交给真实 handler；若节点已换走则放弃开层并记进 `__GAME_LAZY__.staleOpens`，超时/失败没能跳过时也把界面还给玩家。新增 lazy-csp 回归用例「玩法包没回来时点对白不会把玩法节点点过去」+ consistency 第 41 条。`npm test` **140/140**、lazy-csp **10/10**、audit 637/637 + 979 边 0 断链、本机 `lazy` 369 步/58.3s/85 浮层/0 报错。指纹 `3.5.162-e1425318`；玩法与剧情不变；已部署：线上 `/VERSION=3.5.162`、health `version=3.5.162`/`database=ok`、首页 `?v=3.5.162-e1425318`；**线上全量 11 画像 11/11**（3,872 步 / 515.4s / 0 报错；`fast` 出现「等加载 3 拍」——3.5.161 的等待判定第一次在线上真被走到，没卡住））
- 上一版本 v3.5.161（内部技术测试版；**线上全量 11 画像 11/11 通过**（2026-12-16 04:23，3,988 步 / 425.3s / 0 报错）；卡在玩法节点先分清「在加载」还是「真卡死」——v3.5.160 线上全量回归 10/11，唯一失败的 `sunan` 卡在 `d3_rubbing`：26 秒、浮层 0、对白 0、控制台 0 错误，而同批 `sunan_web` 在同一节点正常开浮层 85 次、本地单跑 370 步/53.1s 也正常。玩法节点既不建浮层也不出对白（引擎通用分发直接 `GameKit.run`，不走打字机），**玩法包没回来的那几秒屏幕本来就是空的**，被「连续 11 步无进展」判成死循环。现 `__GAME_LAZY__.pending()` 暴露正在加载的模块，试玩 `pending` 非空即按「等加载」计（每次 +200ms，上限 50 秒——产品侧 45 秒会自己按 `next` 跳过），加载结束重新计数；卡住时另打两条取证行（`pending/loaded/failures/lazyLoader/GameKit 型数` 与 `node/keys/dialog/层/#game`），`[play]` 在有等待时追加 `等加载 N 拍`。consistency 第 40 条锁形态与上限。`npm test` **139/139**、audit 637/637 + 979 边 0 断链；本机 `sunan` 370 步/53.1s/85 浮层/0 报错，`sunan,sunan_web` 2/2。指纹 `3.5.161-52f65b60`；产品玩法逻辑、剧情、判定、节点数、UI 均未改；已部署：19:45 CST 线上 `/VERSION=3.5.161`、health `version=3.5.161`/`database=ok`、首页 `?v=3.5.161-52f65b60` 一致，线上 `sunan` **370 步 / 56.3s / 85 浮层 / 0 报错** → `sunian_bad`、`sunan_web` 371 步 / 58.1s → `sunian_normal`——上一轮失败的那条画像线上已通过；**随后全量 11 画像 11/11 通过**（2026-12-16 04:23，3,988 步 / 425.3s / 0 报错，`等加载` 0 次））
- 上一版本 v3.5.160（内部技术测试版；试玩回归失败要留证并收尾——线上 11 画像全量在第 4 批挂住：`constellation` 浮层截住 `day2_choice` 的选项点击，报错只有一句 locator 超时，看不出是哪一层；更糟的是失败后 `ctx.close()` 没执行、node 进程吊住不退出，只能手工 kill。现 `runOne` 拆成两层，外层只负责 `finally { closePageQuietly(page, ctx, null) }`（browser 是共用对象，只关上下文），内层 `playOne` 保持原逻辑；选项点击失败先 `dumpChoiceIntercept()` 取证——当前节点、`elementFromPoint` 命中元素、所有仍存在的 `.game-layer` 的 id/class/矩形——再抛出带选项与节点的错误。consistency 第 39 条锁这两件事。**那条浮层本身仍未定性**：本地与线上单跑都不复现（`careful` 408 步/168.6s、`explore` 408 步/177.0s 均通过），属负载下偶发，所以先把取证装上。`npm test` **138/138**、audit 637/637 + 979 边 0 断链；指纹 `3.5.160-76b77c84`；产品代码零改动，剧情、判定、节点数、UI 未改）
- 上一版本 v3.5.159（标题包指标进试玩日志——前五轮把加载链每段都补了「退避重试 + 8s/20s/45s 看护」，日志只跟进了 chunk / 剧本 / 标题壳脚本三段，**标题包是唯一不进 `[play]` 行的环节**；而它恰好是「挂了玩家连标题页都进不去」的那一包，整局试玩照跑、事后一句「这次开局顺不顺」都答不上来。现每画像结束读 `__BOOT_LOAD__`，`[play]` 新增 `| 标题加载 N 次（失败 F 超时 T）`，**只记录不判红**——正常局面恒 `1/0/0`，大于 1 才说明这一次开局真失败/超时过。consistency 第 38 条：必须读 `__BOOT_LOAD__`、必须报这两段，且 `assert` 里不得出现 `bootFailures`（防后续改成硬断言）。`npm test` **137/137**、audit 637/637 + 979 边 0 断链、本地 fast **204 步 / 60.9s / 0 报错**，新字段实测 `标题加载 1 次（失败 0 超时 0）`；指纹 `3.5.159-e27a7d9f`；产品代码零改动，剧情、判定、节点数、UI 未改；已随 push（`aac06cd`）由盒子 cron 自动部署，18:50 CST 线上 `/VERSION=3.5.159`、health `{"ok":true,"database":"ok"}`、首页指纹 `?v=3.5.159-e27a7d9f` 一致；线上 fast **205 步 / 57.5s / 0 报错**，新字段线上可见 `标题加载 1 次（失败 0 超时 0）`）
- 上一版本 v3.5.158（测试基建收尾护栏——上一轮用 Firefox 跑 title-prefetch 时，「503」用例断言失败 → `context.close()` 没执行 → 下一条「挂住」用例里那条永不 fulfill 的 `page.route` 一直悬着，Playwright 让 node 进程吊了 20 多分钟，一次 5 分钟的回归变成半小时。现新增 `tests/browser/close-guard.mjs`：`closePageQuietly()` 先 `unrouteAll({ behavior: "ignoreErrors" })` 摘掉路由且不等挂起的 handler，再给 `context.close()` / `browser.close()` 各加 5 秒死线（`timer.unref()` 不让计时器留住进程）；`title-prefetch` 九条用例统一改走 `withPage(fn)`，收尾全部搬进 `finally`，`lazy-csp` 的 `withApp` 同口径；consistency 第 37 条禁止用例自己 launch/close，并要求用例数等于包装数。护栏自证：模拟「断言抛错 + 永不 fulfill 的 route」**4.9 秒退出**。`npm test` **136/136**、audit 637/637 + 979 边 0 断链、title-prefetch 与 lazy-csp 双内核各 **9/9**（Firefox title 整套 31.2s）、本地 fast **206 步 / 60.9s / 0 报错**；指纹 `3.5.158-6c4ee9b5`；产品代码零改动，剧情、判定、节点数、UI 未改）
- 上一版本 v3.5.157（标题包补重试与看护——前四轮把加载链从下往上补完了（chunk → 剧本 → 标题壳三脚本），最顶上一包 `title.bundle.js` 反而最裸：一次 `onerror` 只弹「请刷新后重试」、不重试；请求挂住时连 `onerror` 都没有，点按钮后永远停在「正在展开信笺…」。现在 300/900ms 退避 + `retry=N`、`BOOT_WATCHDOG={slow:8000, attempt:20000, giveUp:45000}`，`settled/timedOut` 守卫让迟到脚本不算成功，全失败清 `titlePromise` 让「点一次重试」真能重来；`__BOOT_LOAD__` 记 attempts/failures/timeouts。新增 title-prefetch 两条（偶发 503 / 挂住），双内核各 **9/9**；consistency 第 36 条。`npm test` **135/135**、audit 637/637 + 979 边 0 断链、本地 fast **201 步 / 64.8s / 0 报错**；指纹 `3.5.157-cd170265`（main br 1,946→2,422B，容错逻辑进主包）；剧情、判定、节点数、UI 未改；已随 push（`172fb45`）由盒子 cron 自动部署，12:55 CST 线上 `/VERSION=3.5.158`、health `{"ok":true,"database":"ok"}`、首页指纹 `?v=3.5.158-6c4ee9b5` 一致；线上 fast **207 步 / 62.2s / 0 报错**，`chunk失败 0 重试 0`、`剧本加载 1 次（失败 0 超时 0，脚本超时 0）`）
- 上一版本 v3.5.156（线上 11 画像全量验收 + 看护指标进日志——3.5.153/154/155 连续三轮改加载与容错，但每轮线上只验了 `fast`；`careful`/`explore` 单局近 180 秒、跨 400 步，是最可能和 45 秒看护撞车的两条。本轮在线上 **3.5.155** 跑全量：**11/11 到达结局、0 控制台错误、3,938 步、墙钟 476.9s**，十一个落点与 3.5.151 基线一致，`chunk失败 0 重试 0` 全画像为 0（`careful` 404 步/179.1s、`explore` 406 步/182.7s 均正常）。顺手把看不见的观测补上：试玩每个画像结束读 `__STORY_LOAD__`（attempts/failures/timeouts）与 `__SCRIPT_LOAD__.timeouts`，`[play]` 行报 `剧本加载 N 次（失败 F 超时 T，脚本超时 S）`，只记录不判红。`npm test` **134/134**、audit 637/637 + 979 边 0 断链、本地 fast 204 步/63.4s、lazy 370 步/56.2s（两者看护计数全 0）；指纹 `3.5.156-f952b3e9`；产品逻辑与剧情未改；已随 push 由盒子 cron 自动部署，09:03 CST 线上 `/VERSION=3.5.156`、health `database=ok`、首页指纹一致，线上 fast 205 步 / 65.3s / 0 报错，`剧本加载 1 次（失败 0 超时 0，脚本超时 0）` 已在线上跑出）
- 上一版本 v3.5.155（标题壳脚本补超时看护——v3.5.153 的重试只接得住 reject，`engine.bundle` 请求挂住时 `<script>` 既不 `onload` 也不 `onerror`：点击后标题页永远停在「正在展开信笺…」，不重试、不报错、按钮不回态，玩家只能刷新。现 `SCRIPT_WATCHDOG={slow:8000, attempt:20000, giveUp:45000}`：8 秒提示「游戏资源正在加载」，单次 20 秒、**整体 45 秒收手**；`settled/timedOut` 守卫让迟到脚本不算成功并摘掉，`__SCRIPT_LOAD__.timeouts` 计数，`__SCRIPT_TIMEOUTS__` 可覆盖；失败文案改为「请检查网络后点一次重试」（`ensureGame` 的 catch 已清 `gamePromise`，再点确实重发）。新增 title-prefetch「engine.bundle 挂住不返回」用例，双内核各 **7/7**；consistency 第 34 条。`npm test` **133/133**、audit 637/637 + 979 边 0 断链、本地 fast **205 步 / 61.3s / 0 报错**；指纹 `3.5.155-d4faa056`；剧情、判定、节点数、UI 未改；已随 push 由盒子 cron 自动部署，06:51 CST 线上 `/VERSION=3.5.155`、health `database=ok`、首页指纹一致，线上 fast 203 步 / 61.6s / 0 报错）
- 上一版本 v3.5.154（剧本包补超时看护——v3.5.153 的重试只接得住 reject，请求发出去就挂着时 `<script>` 既不 `onload` 也不 `onerror`，`loadStory()` 停在第一次 `await`：标题页点「开始新游戏」**什么都不发生**，没提示、没第二次尝试。现与玩法 chunk 同一口径 `STORY_WATCHDOG={slow:8000, attempt:20000, giveUp:45000}`：8 秒先提示「剧本资源正在加载」，单次 20 秒、**整体 45 秒收手**（否则三次各等满会拖到一分多钟）；`settled` 守卫让超时后迟到的脚本不再算成功并摘掉，`__STORY_LOAD__.timeouts` 记次数，可用 `__STORY_TIMEOUTS__` 覆盖。新增 lazy-csp「剧本包挂住不返回」用例（route 永不 fulfill + 毫秒级看护），双内核各 **9/9**；consistency 第 33 条。`npm test` **132/132**、audit 637/637 + 979 边 0 断链、本地 fast **204 步 / 64.8s / 0 报错**；指纹 `3.5.154-bdefb7ea`；剧情、判定、节点数、UI 未改；已随 push 由盒子 cron 自动部署，04:52 CST 线上 `/VERSION=3.5.154`、health `database=ok`、首页指纹一致，线上 fast 205 步 / 64.1s / 0 报错，`__STORY_LOAD__={attempts:1,failures:0,timeouts:0}`）
- 上一版本 v3.5.153（内部技术测试版；开局脚本加载补退避重试——v3.5.150~152 把玩法 chunk 的重试/跳过/看护补齐了，但开局最要紧的两包还是裸加载：剧本包 95KB 一次 503 只弹「剧本加载失败，请检查网络后重试」、**不重试也不推进**，玩家只能自己再点；标题壳的 `engine/post/fflate` 更是一次 `onerror` 就 reject。现统一 **300/900ms 退避两次**、重试带 `retry=N` 绕开失败缓存条目；剧本全部失败后 **清掉 `storyLoadPromise`**——否则玩家再点拿到的还是同一个 rejected promise，「再点一次」永远失败；提示改成「请检查网络后**点一次继续**」。`__STORY_LOAD__` / `__SCRIPT_LOAD__` 暴露 attempts/failures，线上偶发失败可核对。新增 e2e 三条（剧本偶发 503、剧本持续 503 再点重来、engine.bundle 偶发 503），双内核全过；consistency 第 32 条。`npm test` **131/131**、audit 637/637 + 979 边 0 断链、懒加载双内核各 **8/8**、title-prefetch 双内核各 **6/6**、本地 fast **204 步 / 60.8s / 0 报错**；指纹 `3.5.153-23e4bc06`；剧情、判定、节点数、UI 未改；已随 push 由盒子 cron 自动部署，02:54 CST 线上核对 `/VERSION=3.5.153`、health `database=ok`、首页指纹 `?v=3.5.153-23e4bc06` 一致；线上 `fast` 210 步 / 60.5s / chunk失败 0 重试 0 / 0 报错，`__STORY_LOAD__={attempts:1,failures:0}`、剧本包只请求 1 次（预取命中，无 retry 参数））
- 上一版本 v3.5.152（内部技术测试版；chunk 挂着不返回也要有出路——v3.5.150 的重试只能接住「请求失败」，遇到连接半死/代理吞包时 Promise 既不 resolve 也不 reject，占位 handler 什么都不做：浮层不开、无提示、节点不推进，玩家面对空屏。现加两个看护：**8 秒**提示「玩法资源正在加载」、**45 秒**仍无音讯按失败处理并走同一条 `jumpNext` 跳过，记 `timeout`；`settled` 守卫保证超时后迟到的模块不再开浮层。新增 lazy-csp「挂住不返回」用例（路由永不 fulfill + 毫秒级看护），consistency 第 31 条。`npm test` **130/130**、audit 637/637 + 979 边 0 断链、懒加载双内核各 **6/6**；指纹 `3.5.152-4ccf8511`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.152`、health `database=ok`，线上 `lazy` 370 步 / 56.9s / chunk失败 0）
- 上一版本 v3.5.151（内部技术测试版；线上整局验收 + chunk 失败可观测——先用线上构建跑完整 11 画像：**11/11、0 控制台错误、3,731 步、545.7s**，落点与本地一致；但这局是否再撞上 503 说不清（上一轮是靠“卡住”倒推），于是把失败做成数据：每次最终失败记进 `__GAME_LAZY__.failures`（模块/节点/原因/是否跳过/重试次数），重试数记进 `retried`，playtest 每个画像日志加 `chunk失败 N 重试 M`，只记录不判红；consistency 第 30 条锁结构。`npm test` **129/129**、audit 637/637 + 979 边 0 断链、懒加载双内核各 **5/5**；指纹 `3.5.151-5043a34f`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.151`、health `database=ok`，线上 `careful` **406 步 / 176.5s / chunk失败 0 重试 0**）
- 上一版本 v3.5.150（内部技术测试版；玩法 chunk 加载失败不再卡死——对线上构建跑整局时 `explore` 19 秒卡死在 `d3_spectrum`，查下去是线上静态托管**偶发 503**（`js/games/imagery.js` 一次 503、重试即 200、字节完整），而 lazy-loader 一次失败只 `flashHint`：浮层没打开、节点不推进、也没有重试，玩家只能刷新重来。现改为退避重试两次（`retry=N` 绕开失败缓存条目）、CSP 拦截不重试；彻底失败按节点 `next` 跳过这一小段并提示「已跳过这一小段」，`GameKit` 外露 `jumpNext` 与「跳过这个玩法」共用同一条推进；consistency 第 29 条防回退。`npm test` **128/128**、audit 637/637 + 979 边 0 断链；`test:lazy:csp` 与 Firefox 版各 **5/5**（含新增偶发 503、持续失败两条）；本地 fast **204 步 / 64.8s / 0 报错**；剧情、判定、节点数、UI 未改；指纹 `3.5.150-a351f785`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.150`、health `database=ok`，线上复跑 `explore` **408 步 / 175.1s / 0 报错 / sunian_good**）
- 上一版本 v3.5.149（内部技术测试版；跨内核试玩跑通与启动参数收口——`BROWSER=firefox npm run test:play` 这条早就写在用法注释里的入口其实跑不起来：playtest 没有 Firefox 可执行文件回退，还无条件把 Chromium 的 `--no-sandbox` 传给 Firefox；而这段回退顺序在 engine/graph/lazy-csp/title-prefetch 已各抄一份。现统一收进 `tests/browser/browser-paths.mjs` 的 `findFirefoxPath()` / `browserLaunchOptions()`，五处共用，consistency 第 28 条禁止再抄副本或自己传 Chromium 参数。**Firefox 全量 11 画像首次跑通：11/11、0 控制台错误、3,358 步、780.7s**（Chromium 463.9s，约 1.68×），整条用例上限对 Firefox 改用新增的 `m30`（780.7s 离 900s 只剩 119s）。`npm test` **127/127**、audit 637/637 + 979 边 0 断链；Firefox graph 637 节点 0 坏、lazy-csp 3/3、title-prefetch 5/5、engine 1/1；只改测试基建与版本说明，产品、剧情、判定、UI 未改；指纹 `3.5.149-5ed675eb`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.149`、health `database=ok`、首页指纹一致）
- 上一版本 v3.5.148（内部技术测试版；跨内核回归与图走查门禁硬化——Firefox `graph` / `lazy:csp` / `title-prefetch` 三套件全过：**637 节点 / 0 坏节点 / 12.4s**、**3/3**、**5/5**，串行 58.9s。跑 graph 时发现标题写死「441 节点」而实际已 637，且断言只要求 `ids.length > 400`，一次删掉 200 多个节点也能绿——标题去掉数字，新增 `MIN_NODES=637` 并把断言收紧为 `>= MIN_NODES`，consistency 第 27 条防止退回旧数字/旧阈值。Chromium graph 同步复验 **637 节点 / 0 坏 / 12.3s**。`npm test` **126/126**、audit 637/637 + 979 边 0 断链；只改测试/文档，产品、剧情、判定、UI 均未改；指纹 `3.5.148-904e84d1`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.148`、health `database=ok`、首页指纹一致）
- 上一版本 v3.5.147（内部技术测试版；结局浮层观察项核清——v3.5.146 全量回归里 `fast` 的「未自动收尾的浮层：echo-layer，dream-layer」容易被读成结局残留。把 `ffbd6e6`（v3.5.146）拉临时 worktree 补结局断言实测，旧版 `fast` 结局 `endingLayers=[]`，两层只是快通兜底时被 `skipMinigame` 收掉的记录，不是残留。因此撤回临时 `showEnding()` 清理，产品行为不变；日志改为「快通兜底浮层（已收尾）」，每画像新增结局无残留浮层断言，consistency 第 26 条锁住。`npm test` **125/125**、audit 637/637 + 979 边 0 断链；全量 11 画像 **11/11、0 报错、3,906 步、463.9s**；指纹 `3.5.147-c87cd8aa`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.147`、health `database=ok`、首页指纹一致）
- 上一版本 v3.5.146（内部技术测试版；持久化 e2e 推进等待事件化——`advance()` 原本每个节点固定等 260ms，95 个推进节点约 25s；改为点击跳过打字后等 `isTyping=false`、再点击推进后等 `currentNode` 真变化，保留两次真实 DOM 点击。`test:persistence` **54.9s→24.8s（8/8，−55%）**；新增 consistency 第 25 条禁止退回固定 sleep；`npm test` **124/124**；`audit --strict` 637/637 + 979 边 0 断链；剧本未改，诗雨 101/7,891、夏织 91/7,986、苏念 90/7,999；全量 11 画像 **11/11、0 报错、450.8s**；指纹 `3.5.146-f9426dd6`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.146`、health `database=ok`、首页指纹一致）
- 上一版本 v3.5.145（内部技术测试版；诗雨 BAD 结局补旧书摊与图书馆空桌——原链在最终选择后只剩 35 字概述，空课桌、没署名的稿纸、旧书摊这些前文物证都没再出现。新增 `sy_13_bad`（摊主记得她买走外婆集子时说过「以后还来」）与 `sy_13_bad_2`（靠窗空桌留着指甲划痕，稿纸最上面一页仍无署名），结局收在她带走的那本集子上；不加分支、不改判定。诗雨 99/7,656→**101/7,891**，全图 **637 节点 / 979 边**；`npm test` **123/123**、`audit --strict` 637/637 + 979 边 0 断链；`PERSONA=shiyu_bad` 整局 **373 步 / 58.8s / 0 报错**；指纹 `3.5.145-f26fc374`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.145`、health `database=ok`、首页指纹一致）
- 上一版本 v3.5.144（内部技术测试版；浏览器用例上限收口——41 处 `test()` 的 timeout 原本散在 19 个 e2e，从 60s 到 900s 共九档；抽到 `tests/browser/test-timeouts.mjs`，按分钟命名 `m1`–`m15`，26 个 e2e 统一引用。只改用例上限，页面内 `waitForFunction` / click 的毫秒等待未动，断言不因放大上限而变松。`consistency` 新增契约禁止再写死数字，`npm test` **122/122**；`audit --strict` 635/635 + 977 边 0 断链；剧本未改，三线 99/7,656、91/7,986、90/7,999；指纹 `3.5.144-f8a57008`；已随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.144`、health `database=ok`、首页指纹 `?v=3.5.144-f8a57008`）
- 上一版本 v3.5.143（内部技术测试版；浏览器测试路径收口——26 个 e2e unified `tests/browser/browser-paths.mjs`，显式路径先验存在，否则按 `chromium-<数字>` 版本降序扫描，坏路径不采、缺失不伪造；PWA 安装性改持久化 user-data 上下文，匿名上下文的 `in-incognito` 不再淹断言，6/6。`npm test` **121/121**；不传 `CHROME_PATH` 跑通 20+ 套件；`audit --strict` 635/635 + 977 边 0 断链；剧本未改；指纹 `3.5.143-a064f7be`；已于 2026-12-14 03:12 CST 随 push 由盒子 cron 自动部署）
- 上一版本 v3.5.142（内部技术测试版；试玩补诗雨 BAD 画像——此前 `shiyu_bad` 只有 story-graph 静态可达断言，`lazy` 走 NORMAL、`reverse` 走 GOOD，没有人把「也许她真的该消失一次」真点下去。新增 `PERSONA=shiyu_bad`：走诗雨线、最终三选一取「消失」，整局真实点击覆盖 `sy_10_bad → sy4_bad_gate → sy_11_bad → shiyu_bad`，**372 步 / 54.0s / 跳过 85 / 选项 12 / 0 报错**；全量 11 画像 **11/11、0 报错、421s**。`npm test` **120/120**（新增第 114 条契约锁画像清单、选消失标记、两个必经节点与结局落点）；`audit --strict` 635/635、977 边 0 断链；剧本未改；指纹 `3.5.142-1359e17d`；已于 2026-12-14 01:06 CST 随 push 由盒子 cron 自动部署）
- 上一版本 v3.5.141（内部技术测试版；断链审计补三条非 next 命名结果边——`scentRecall.acknowledgedNext` / `skipNext`、`timecapsule.deliverAt`，扫描 974→**977** 条；`thresholds` / `interpretations` / `recipes` 的分支目标都叫 `next`，已被通用递归覆盖，无需单列。新增 story-graph 第 29 条契约，合成样本先红、真实扫描不得低于 977。`npm test` **119/119**、story-graph 29/29；`audit --strict` 635/635、977 边 0 断链；剧本未改，三线 99/7,656、91/7,986、90/7,999；指纹 `3.5.141-7def5ffa`；已于 2026-12-14 00:42 CST 随 push 由盒子 cron 自动部署，线上 `/VERSION=3.5.141`、health `database=ok`、首页指纹一致）
- 上一版本 v3.5.140（内部技术测试版；远端 Trae 文档/门禁回填，不改剧情与判定——修正「未部署」与实际 v3.5.139 已上线的偏差；测试计数 95→118、画像 5→10、节点 441→635 同步；`save-compat` 无 Chromium 显式跳过 4 条旧档用例；备用站版本核对写进发版流程。`npm test` 118 项：114 通过 + 4 跳过（无浏览器）、`audit --strict` 635/635 + 974 边 0 断链；指纹 `3.5.140-a808b081`；推送后由盒子 cron 拉取，随后被 3.5.141 覆盖上线）
- 上一版本 v3.5.139（内部技术测试版；锁真结局入口口径——v3.3.22 changelog 的「真结局线仅 loopCount≥3 可达」是历史路径，当前标题按钮与 `trueend` 动作都只认三线 GOOD，不读 `loopCount`；隐藏项 `minLoop:0` 只认合成樱花信。新增 story-graph 第 28 条契约，锁两段入口代码只认 `hasAllGoodEndings`、不出现 `loopCount`；旧 changelog 原文保留作历史。`npm test` **118/118**、story-graph 28/28、trueend 2/2；审计 635/635、974 条边 0 断链；剧本未改，三线 99/7,656、91/7,986、90/7,999；指纹 `3.5.139-3edb0b17`；**已部署** 2026-12-13 22:51 CST，线上 `/VERSION=3.5.139`、health `database=ok`、首页指纹一致）
- 上一版本 v3.5.119（内部技术测试版；夏织 BAD 结局链接回医院两访——`xz_13_bad` 原本直接进 `xz_ending_bad`，139 字的两次去医院/转院签字/旧钉鞋没人看得到；接回 `xz_13_bad → xz_13_bad_b → xz_ending_bad`，两访挪到第 31 日傍晚、结局同夜；文本压到 112 字，夏织 90→91 节点、7,890→7,989 字；另删 `xz4_1` 对第 5 日肌贴的悬空回指。`npm test` 101/101；指纹 `3.5.119-48d0d7c8`；未部署）
- 上一版本 v3.5.118（内部技术测试版；自由回信否定作用域从「关键词前 1–2 字」扩到「整个子句」并按否定词个数奇偶判定——标点/空白止步、最长回看 8 字，`但/可是/不过/而是/却/也/又/了/过` 截断；`并不是真的想离开` 不再判成想走，`我没说不想留下` 能落到留下，`走不了/走不动/走不开` 按后缀否定跳过；`不管/不仅/不但` 里的「不」不算否定；`senior_12.留下` 补「别走」「不要走」；先落 14 句边界表再改代码。`npm test` **100/100**、`test:senior` **5/5**（自由信 10 个写法）；指纹 `3.5.118-383e73ef`；未部署）
- 上一版本 v3.5.117（内部技术测试版；自由回信判定补两道口——① 双重否定「不是不想走」翻回肯定，`不是/并非/绝非/未尝` 四种前导，「要不是」条件句不翻；② 屏蔽词 `avoid`：关键词落在短语内部不算命中，「走廊」里的「走」不再把等待判成离开，只跳单次出现不排除分支；四处带单字「走」的分支配 `avoid: ["走廊"]`。`npm test` **99/99**、`test:senior` **5/5**（自由信 6 个写法）；指纹 `3.5.117-5111cf15`；未部署）
- 上一版本 v3.5.116（内部技术测试版；学姐线 e2e 补最后两条没点过的路径——不写信支 `senior_11c`（跳过 `senior_12` 自由信直达樱花祭，断言无 `senior_letter_free`、CG 与 `senior_shadow` 照常、`loopCount` 1→2）与四个普通分支 `senior_4b/4c/9a/9b`（各落一次确认汇回 `senior_5`/`senior_10`）；产品代码零改动。`npm test` **98/98**、`test:senior` **5/5**（91.3s）；构建指纹 `3.5.116-cc4c552b`；未部署）
- 上一版本 v3.5.75（内部技术测试版；fflate 拆懒加载：独立 `js/fflate.bundle.js`，title 在 boot 后 idle 预取；`save-codec` 保持同步 API，未就绪按原值回退并在 `sakura:fflate-ready` 后重读。title raw **20,276→10,590 B（−47.8%）**、br **7,939→3,385 B（−57.4%）**；fflate 块 10,601 B / br 4,762 B 按需加载；首屏 4 请求不变。`consistency`+`static` **41/41**（本轮按指令未跑全量）；构建指纹 `3.5.75-3a8a421f`）
- 上一版本 v3.5.74（内部技术测试版；fflate 树摇：只保留 `zlibSync`/`unzlibSync`/`strToU8`/`strFromU8`，32,665→10,888 B；title raw 42,378→20,276 B、br 14,460→7,939 B；`npm test` **95/95**）
- 上一版本 v3.5.73（内部技术测试版；移除外部推送通知：部署、备份、账号加固脚本只写日志，不再读取推送凭据或发起告警请求；三套 Shell 离线测试改为断言无外部 POST；`npm test` **95/95**、`test:syntax` **1/1**、`test:e2e` **1/1（7/7）**、`test:title-prefetch` **5/5**、`test:persistence` **8/8（48.6s）**；构建指纹 `3.5.73-3facb67e`；功能提交 `85149a8`；15:27 CST 自动部署完成，线上 `/VERSION=3.5.73`、health 3.5.73/database=ok、首页指纹 `3.5.73-3facb67e`；发版自检 **20/20**，INP 4× 最大 **56ms**，首样本 P95 **85ms**）
- 上一版本 v3.5.71（内部技术测试版；持久化测试环境修复：persistence e2e 自动回退可用 Chromium；刷新后先加载 post 等完整 Saves，再做关键词/槽位断言；`saveToSlot()` 仅在存档浮层打开时刷新槽位，`window.__game` 直写不再空引用。`test:persistence` **8/8**、`npm test` **95/95**、`test:syntax` **1/1**、`test:e2e` **1/1（7/7）**、`test:title-prefetch` **5/5**；构建指纹 `3.5.71-f0b489d8`；13:57 CST 自动部署 v3.5.71，线上 `/VERSION`、health、首页指纹均核对，浮层关闭直写槽位与浮层 9 槽位渲染均通过，错误 0）
- 上一版本 v3.5.70（内部技术测试版；压缩库去重：`fflate` 与 `save-codec` 只保留在 `title.bundle.js`，`post.bundle.js` 复用同一份 `window.SavesCodec`/`window.fflate`，不再重复下载、解析压缩库。post raw **216,745→182,250 B（-15.92%）**、gzip level 5 **67,236→53,672 B（-20.17%）**、Brotli **55,593→43,613 B（-21.55%）**；title 不变，首屏 4 请求不变。`npm test` **95/95**、`test:syntax` **1/1**、`test:e2e` **1/1（7/7）**、`test:title-prefetch` **5/5**；压缩设置专项 `textSpeed=43` 经 `ZL1:` 存储后 title 正确解压、post 引用未变、`Saves.save` 可用、错误 0。构建指纹 `3.5.70-6b79905b`；功能提交 `dcbcd74`；13:37 CST 自动部署完成，线上 `/VERSION=3.5.70`、health 3.5.70、post 182,250 B 且 `fflate` 命中 0，线上压缩设置专项 `codecSame=true`/`fflateSame=true`）
- 上一版本 v3.5.69（内部技术测试版；title bundle 完成 `Engine._titleReady` 后，`requestIdleCallback(timeout=800)` 插入 `rel=preload as=script crossorigin=anonymous fetchpriority=low`，只预取 `js/story.bundle.js`，不执行剧本、不切完整 CSS；story 预取与 `loadStory()`、`sw.js` PRECACHE 统一用构建指纹 `?v=`，点击复用同一 URL。线上 6×2 交替 A/B：`interactive+800ms` 点击的 click→story 中位 **863.4→420.1ms（-443.3ms，-51.34%）**，`interactive+2000ms` 为 **1053.8→76.3ms（-977.5ms，-92.76%）**；两档均 6/6 只 1 条 story 请求、预取臂 `initiatorType=link`；SW 二次访问 3/3 `transferSize=0`、click→story 57.7–61.0ms；正常流程 2/2 点击前后均 1 条 story 请求。弱网 4G/Fast 3G 各 6×2：titleReady 前 story 0B，**24/24 LCP 早于 story**；4G titleReady +140.5ms / LCP -24ms，Fast 3G titleReady -199.1ms / LCP -232ms（方向相反、CI 含 0）；两档总字节 281,510B、story 87,700B×1 均相同。`npm test` 95/95、`test:title-prefetch` 5/5、`test:title-prefetch:firefox` **5/5×3**、`test:e2e` 1/1、`test:e2e:firefox` **1/1×3**、`test:graph:firefox` **1/1×3**、`test:lazy:csp` **修复后 20/20**（原始 20 次 16 失败；测试过滤漏 `data-sakura-story-prefetch`，只改测试、不改产品代码）、`test:lazy:csp:firefox` **3/3×3**（Firefox 17 路由/CSP 回归，CI 已纳入）、`test:perf` 2/2、`test:perf-budget` PASS（interactive 435ms/heap 5MB）；构建指纹 `3.5.69-dca4eb81`；10:05 CST 部署 `SELFCHECK 5/5`、`result=OK`，线上 `/VERSION=3.5.69`；功能提交 `65d18b0`）
- 弱网点击（v3.5.69，本地同代码，2026-12-08 11:12 CST）：主站 11:07 CST 进入 Instabox `machine_cooldown`（12:53 CST 恢复），改用本地 gzip 站 + CDP 4G/Fast3G，各 6×4；**48/48 点击早于 `Engine.ready`**、post/engine 48/48 已在点击前发出；`title+200` click→story 4G **730→220ms**、Fast3G **2130.2→803.6ms**；`interactive+800` 4G **707.1→25.5ms**、Fast3G **1754.2→318.9ms**；早期点击 on 臂 Engine 晚 **115.3/268.2ms**，净 story 仍更快；story 48/48 仅 1 条请求、0 错误
- 上一版本 v3.5.68（内部技术测试版；预取从 `titleReady` 提前到标题首帧：main 包 `markInteractive` 后双 rAF + idle preload `post.bundle`/`engine.bundle`，title 包只兜底；仍只下载不执行、不切完整 CSS；线上 6×2 交替 A/B：click→story 中位 **1021.4→899.2ms（-122.2ms，-11.96%）**，绝对 story-start 中位 **4039.1→3774.5ms（-264.6ms）**，`prefetch-game` 中位 **2048.0ms**、比 titleReady 早 **217.8ms**，post/engine 各 1 次请求；`npm test` 94/94、`test:title-prefetch` 3/3、`test:e2e` 1/1、`test:lazy:csp` 3/3、`test:perf` 2/2、`test:perf-budget` PASS（interactive 431ms/heap 5MB）；构建指纹 `3.5.68-589ca524`；09:18 CST 部署 `SELFCHECK 5/5`、`result=OK`，线上 `/VERSION=3.5.68`；功能提交 `4f3d16f`）
- 上一版本 v3.5.67（内部技术测试版；标题可见后 idle 预取 `post.bundle`/`engine.bundle`，只下载不执行、不切完整 CSS；线上 A/B 3×2：点击→剧情中位 **1541.6→970.3ms（-571.3ms，-37.1%）**，post/engine 各 1 次请求；`npm test` 94/94、`test:title-prefetch` 2/2、`test:e2e` 1/1、`test:lazy:csp` 3/3、`test:perf` 2/2、`test:perf-budget` PASS（interactive 414ms/heap 4.8MB）；构建指纹 `3.5.67-26d9659c`；09:01 CST 部署 `SELFCHECK 5/5`、`result=OK`，线上 `/VERSION=3.5.67`；功能提交 `5d54199`）
- 上一版本 v3.5.66（内部技术测试版；5 首 BGM 从 128kbps 压到 96kbps Vorbis，总 8.38MB→4.93MB（-41.22%），格式/路径/播放与切歌逻辑不变；BGM 地址带 `?v=` 绕过 immutable，页面缓存保留 BGM 查询串并清理旧音轨；`npm test` 93/93、`test:e2e` 1/1、`test:lazy:csp` 3/3、`test:account` 36/36、`test:cloud` 7/7、`test:defects` 13/14+1skip；构建指纹 `3.5.66-4cc61e6f`；07:54 CST 已部署；文档提交 `dc17fa8` 于 08:06 CST 自动重部署，版本不变，线上 `/VERSION=3.5.66`）
- 上一版本 v3.5.65（标题包 `preload` 使用 `fetchpriority="low"`：`titleReady` 中位数提前约 330ms、`bootHidden` 提前约 71ms；`npm test` 92/92、`test:e2e` 1/1、`test:lazy:csp` 3/3、`test:account` 36/36、`test:cloud` 7/7；构建指纹 `3.5.65-8e57375e`；07:33 CST 已部署）
- 上一版本 v3.5.64（标题包预加载默认 `auto` 优先级；同日被 v3.5.65 的 `low` 优先级取代）
- 上一版本 v3.5.63（前端按 429 `Retry-After` 退避：标准头优先、JSON 兜底，分作用域倒计时；e2e 2/2、`npm test` 91/91；06:38 CST 已部署）
- 上一版本 v3.5.62（429 响应补标准 `Retry-After`，与 JSON `retryAfter` 同值；05:57 CST 已部署）
- 上一版本 v3.5.61（reset 失败负例并入默认全量主流程：情形 25 验证坏 HEAD、`failed.sha`、兜底页与同一失败提交跳过自愈；只改测试，无玩法改动；`test-auto-rollback` 4/4、部署流程测试 254 条全过、`npm test` 91/91、`test:account` 36/36、`test:cloud` 7/7；构建指纹 `3.5.61-cad02197`；05:15 CST 已部署，线上 `/VERSION=3.5.61`）
- 上一版本 v3.5.60（自动回滚 `git reset --hard PREV` 失败负例快跑 4/4，部署流程 242 条；已部署）
- 上一版本 v3.5.59（部署兜底页：自动回滚也失败时切到自包含静态页，提供 GitHub Pages 完整镜像与重试主站入口；只改部署脚本；04:27 CST 已部署）
- 上一版本 v3.5.58（跨标签缓存失效补全：其它标签写设置/图鉴/旗标等云端记录键或清空本机时，本标签也失效 payload/指纹缓存，只失效、不标脏；专项 9/9 PASS，03:00 CST 已部署 InstaBox）
- 上一版本 v3.5.52（内部技术测试版；跨标签补传文案收尾：接收标签等锁重读发现已同步时，把残留「待上传」改为「另一标签已上传到云端」；21:12 CST 已部署，真实主站弱网 2/2 PASS）
- 上一版本 v3.5.51（内部技术测试版；跨标签自动补传：接收标签在源标签 5 秒防抖窗口后自动接手，源标签在防抖内关闭也能补传；仍尊重自动同步开关；19:59 CST 已部署，线上真实临时账号两次 PASS，弱网 2/2 PASS）
- 上一版本 v3.5.50（内部技术测试版；跨标签上传锁：Web Locks 账号级互斥 + localStorage 租约锁降级；两个标签同时上传 `PUT=1 / maxActive=1 / skipped=1`；19:15 CST 已部署，线上真实临时账号两路径各 1/1）
- 当前用途：仅限项目内部技术测试、稳定性验证与验收；不是对外版本，不提供公开下载或对外入口
- 技术形态：游戏本体纯前端；首屏产物由 `tools/build_bundles.py` 生成（critical CSS 内联 + 单 main bundle + 压缩 CSS，全部 minify），
  仓库内保留构建后的 `index.html` 与包，运行时无需构建；v3.5.8 收 changelog 的 +1 listener（改为 #overlay-body 捕获委托）；v3.5.7 修 CG 图鉴 observer 主泄漏；v3.5.6 起 core 字体标题 load 后 idle 预载；v3.5.0 起 CI 首样本门（runner 220ms）与 30 分钟长稳脚本入库；v3.5.10 起线上跑 3.5.10；v3.4.99 起浮层 UI/SW/小游戏与角色元数据拆到 post、标题场景/粒子移出首屏标记、全新 profile 首样本进 verify 硬门；v3.4.98 起关于页/CG 首批双 rAF 后渲染、标题/场景音频延后到首帧后、GPU 探测移出首屏、账号模块按需加载；v3.4.97 起剧本拆为 story 懒加载，首屏 JS 当前为同源 `js/main.bundle.js`（v3.4.85 曾评估/使用 jsDelivr，当前构建未启用；真实浏览器 10 个首屏资源无 jsDelivr 请求），完整 `style.min.css` 异步加载，HTML 与 `/api` 仍留 InstaBox；账号与云存档为**可选**的同源 Node/SQLite 服务，不启动也能离线玩
- 存档方式：localStorage（schema v3，9 个槽位，槽位 1 为快存槽；快捷键 S 快存）；可选整包云同步
- 自动进度：推进剧情即自动记录最后位置（防刷新 / 关页丢失），标题页「继续游戏」一键恢复
- 线上测试环境（内部测试入口；唯一部署目标 · InstaBox 盒子）：https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/
  （推 GitCode 后盒子的 root 计划任务每 3 分钟自动部署；`bash tools/deploy_box.sh` 可手动直推；
  **只在此部署与测试**）
- 历史静态镜像（已停更，仅技术存档）：
  https://xbzsb-sakura-letters.static.hf.space/index.html
- 旧 Pages 链接已 301 重定向到当前测试站（gh-pages 分支保留跳转页；`fallback/` 已于 2026-12-14 同步到 v3.5.141 完整游戏镜像，与主站同版本，不再只是冷却兜底页）

## 运行方式

直接用浏览器打开 `index.html`；或起本地静态服务器：

```bash
python3 -m http.server 4173   # 然后访问 http://127.0.0.1:4173
```

## 可选账号与云存档

账号系统是独立可选组件：不登录时游戏仍是纯本地、离线可玩；账号服务未启动或不可达时，设置页只显示「账号服务未连接」，本地存档、剧情、图鉴、离线缓存全部照常。

**能力**：注册 / 登录 / 一次性找回码重置密码 / 修改昵称与密码 / 登录设备列表与单设备退出 / 导出账号数据 / 注销账号；云存档按整包同步（9 个槽位 + 图鉴 + 关键词 + 收件箱 + 设置），用 `revision` 检测多设备冲突，冲突时必须手动选择「云端覆盖本机」或「本机覆盖云端」，不会静默覆盖。

**本地启动**：

```bash
# 首次：可选复制环境变量
cp server/.env.example server/.env

bash server/ctl.sh start      # 默认 127.0.0.1:8096，SQLite 落在 server/data/game.db
bash server/ctl.sh status     # 进程 + /api/health
bash server/ctl.sh backup     # 在线备份 SQLite（保留最近 30 份）
bash server/ctl.sh stop
```

启动后访问 `http://127.0.0.1:8096/`（同一进程同时提供游戏静态页和 `/api`，Cookie 同源）。

**账号功能由部署决定（v3.4.55 起）**：仓库里 `index.html` 的 `<meta name="gayme-account-api" content="off">`
默认是**关闭**——纯静态部署（静态镜像、测试环境）不向 `/api/` 发任何请求，设置页也不显示账号区块。
带账号服务的部署在部署期把它改成空串（同源打开）：

| 部署方式 | 怎么打开 |
| --- | --- |
| `server/index.mjs` 自带接口 | 不用管：提供首页时在内存里自动改写，磁盘文件不动 |
| InstaBox 盒子（nginx 静态 + `/api/` 反代） | 不用管：`tools/box_cron_deploy.sh` 同步站点后执行 `tools/patch_account_flag.py on`，开关没打开算部署失败 |
| 其它静态服务器 + 账号服务 | 部署时手动执行 `python3 tools/patch_account_flag.py on <站点根目录>` |

开关关闭时本地游玩完全不受影响。

**服务部署（内部测试）**：建议 nginx/Cloudflare 终止 TLS 后反代到本进程，且让游戏与 `/api/` 同源；设置
`GAYME_TRUST_PROXY=1` 与 `GAYME_COOKIE_SECURE=auto`（HTTPS 自动加 Secure Cookie）。账号服务只需要 Node ≥ 22
（使用内置 `node:sqlite`），不依赖 npm 包；数据库与日志都在 `server/data/`，迁移时整目录复制即可。

## 测试

```bash
npm test                    # Node 原生测试：剧情图可达性 / 时间线一致性 / 存档边界 / 静态契约 / 生命周期 / 服务端单元测试（125 项；无 Chromium 时 4 条旧档用例显式跳过）
npm run test:syntax         # 全部 JS 语法检查
npm run test:e2e            # 真实浏览器运行时回归（chromium；首次需 npx playwright install chromium）
npm run test:mobile         # 移动端触控回归（390×844 / hasTouch / isMobile，~5s）
npm run test:e2e:firefox    # 同上换 Firefox 内核（首次需 npx playwright install firefox + install-deps firefox）
npm run test:lazy:csp:firefox # 17 路由 SRI/CSP 换 Firefox（首次需 npx playwright install --with-deps firefox）
npm run test:title-prefetch:firefox # 首帧/剧情预取换 Firefox（同一套 5 条断言）
npm run test:account        # 账号 API 集成测试（36 项，临时 SQLite；含老库迁移、覆盖保护、历史版本、哈希不阻塞、地址取法、文件权限、孤儿审计清扫）
npm run test:account:e2e    # 账号 UI 浏览器 e2e（注册/上传/换设备恢复）
npm run test:cloud          # 云存档数据安全浏览器 e2e（7 项：空存档不覆盖云端、换账号不串号、历史版本、自动同步…）
npm run test:cloud:slots    # 云存档 9 槽全量（9 槽写入/上传/跨设备恢复/逐槽读回/单槽更新不影响其余 8 槽）
npm run test:cloud:large    # 云存档超大与请求体上限（6 MiB 精确边界 / 6 MiB+1 提示 / 约 9 MiB 请求体 413 / 本机配额回滚）
node qa-results/account-online-high-entropy-20261207/run-local.mjs  # 高熵 6 MiB：有本机数据时配额安全失败（本地 Node + 临时 SQLite）
SKIP_LOCAL_SEED=1 node qa-results/account-online-high-entropy-20261207/run-local.mjs  # 高熵 6 MiB：空设备恢复对照
npm run test:cloud:multiprocess # 云存档双进程原子性（两个 Node 进程共享 SQLite；第三个连接锁写事务，断言 1×200 + 1×409）
bash tools/test_box_cron_deploy.sh   # 盒子部署脚本的离线流程测试（25 个情形 0–24；不碰线上文件；需要 git / rsync / python3）
bash tools/test-auto-rollback.sh      # 自动回滚三负例回归（result / exit code / failed.sha；输出 ROLLBACK TEST n/3）
bash tools/test_cooldown_guard.sh      # 部署冷却守卫三例（409 跳过 / 正常部署 / 超时失败；输出 COOLDOWN GUARD 行）
bash tools/online-health.sh            # 线上健康巡检：/VERSION、/、主 JS、CSS、/api/health；输出 ONLINE HEALTH 行，任一 fail exit 1
bash tools/online-latency.sh           # 箱内拆延迟：5 项各 3 次，DNS/TCP/TLS/TTFB/total + localhost 对照；输出 ONLINE LATENCY 行
node tools/check_headers.mjs --warn-only  # 响应头门禁：HTML no-cache、静态 immutable、CSP/HSTS；平台缺失只告警
bash tools/test_heartbeat_stats.sh    # 心跳写入统计工具的离线测试（3 个情形；纯日志解析）
bash tools/test_nginx_patch.sh        # nginx 配置补丁工具的离线测试（9 个情形；不碰线上配置）
```

其余浏览器套件：`npm run test:settings`（界面设置与账号开关）、`test:perf`、`test:graph`、`test:defects`、
`test:persistence`、`test:overflow`、`test:offline`、`test:offline:sw`（4 条离线 + 3 条 SW 更新）、
`test:lazy:csp`（17 路由 + 2 条 CSP 负例）、`test:lazy:csp:firefox`（同套 Firefox 版）、
`test:title-prefetch`（首帧/剧情预取 5 条）、`test:title-prefetch:firefox`（同套 Firefox 版）、`test:play`。19 组一键：`bash tools/run_regression_19.sh`。
**完整回归前按清单全跑**（见 [技术测试计划](docs/20261129-1459-技术测试计划-Doubao.md)）。

**持续集成（v3.4.56 起）**：推到 GitHub 后流水线自动跑同一份清单（Node 22 与 24 各跑一遍账号相关套件，另加
Firefox 内核的引擎回归、17 路由 SRI/CSP 懒加载与标题预取），约 8 分钟。`package.json` 里每新增一个测试脚本都必须同时加进
`.github/workflows/test.yml`，否则静态契约会拦。部署不依赖流水线结果（盒子从 GitCode 拉取）。

改动完成门槛：`npm test` 全过 + `npm run test:syntax` + `npm run test:e2e` + 涉及账号时 `test:account`、
`test:account:e2e`、`test:cloud` + `git diff --check`。测试只在 InstaBox 盒子的测试目录跑（本机只改代码）。

## 远程仓库与云端测试

| 远程名 | 地址 | 作用 |
| --- | --- | --- |
| `gitcode` | gitcode.com/laotongtian/gayme | **部署主源**：盒子的 root 计划任务每 3 分钟从这里拉取并自动部署（2026-11-24 在盒子上实测确认）。**AtomGit（atomgit.com）与本仓库是同一份代码的两个域名，不是第三个远程——不要重复配置/核对** |
| `origin` | github.com/pixian5/gayme（代码托管） | 镜像；持续集成（GitHub Actions）在这里跑。gitee 远程已彻底移除 |

> **`origin` 永远是 GitHub，这是硬规约**（2026-11-01 定）。gitcode 不得占用 `origin` 这个名字。
> **部署主源是 `gitcode`**：盒子上的部署克隆 `/data/home/gayme-deploy` 只配了 GitCode 一个远端。
> 此前文档写的「GitHub 是部署主源」已过时——只推 GitHub 不会触发部署。
> 双远程 `main` 应指向同一提交，版本同步后用 `git ls-remote gitcode main` 与 `git ls-remote origin main` 核对。
> **atomgit.com/laotongtian/gayme 与 gitcode.com/laotongtian/gayme 是同一个仓库**（两个域名指向同一托管），
> 无需单独添加远程、也不要在同步核对里重复计数。
> **GitHub 推送踩坑**：`curl https://api.github.com` 能通不代表 `git push` 能过——本沙箱 git 走
> GnuTLS，上传大包会报 `GnuTLS recv error (-110)`，需
> `git config http.postBuffer 524288000`（必要时再加 `http.version HTTP/1.1`）。

GitHub 上的分支：`main`（开发主线）+ `gh-pages`（只放跳转页，旧 Pages 链接 301 到当前测试站）。
本地 `main` 跟踪 `origin/main`（= GitHub），所以裸 `git push` 只推 GitHub、**不会触发部署**。
同步部署时必须显式推部署主源：`git push gitcode main`（推完盒子计划任务 3 分钟内自动部署），再 `git push origin main` 同步镜像。

**部署重启门禁（2026-12-05 起）**：
- `tools/should-restart.sh` 按运行时 allowlist 判定：`server/`、`client/`、`js/`、`css/`、`assets/`、`audio/`、`fonts/`、`icons/` 与 `index.html`/`sw.js`/`manifest.webmanifest`/`VERSION` 等站点产物才 `restart`。
- `skip` 不代表「不用部署」，只代表「不用重启」；cron 仍会拉取并同步站点。
- `tools/` 与 `.github/` 改动不会再误报 `restart`，按非运行时变更 `skip`。
- cron 只做 `git fetch` + `reset --hard` + 按需重启，不构建、不测试。

盒子侧验证：`bash tools/box-log-check.sh <部署日志>`。
盒内探针：`bash tools/box-probe.sh`——INP 需真实浏览器、盒内不测，改用 TTFB（多次取中位）+ 静态资源 `content-encoding` + CDN 命中（`cf-cache-status`/`x-cache`）三项替代。
盒内探针门限：TTFB 中位 >1200ms 打印 `PROBE_WARN ttfb` 并 exit 1；`content-encoding` 非 gzip/br 打印 `PROBE_WARN encoding`；无告警打印 `PROBE OK`。
部署后自检：`tools/box_cron_deploy.sh` 在部署成功后自动执行 `bash tools/box-probe.sh`，把 `PROBE OK`/`PROBE_WARN` 原文写入部署日志；探针失败只告警，不阻止部署。
生效说明：3.5.18 起探针接入部署成功路径；首次由安装脚本自更新后的下一轮部署开始实际执行。

**12:12 之后待验（2026-12-05）结果**：
- 部署前 `14:01 CST`：`/VERSION` HTTP **200**、正文 **`3.5.14`**；`/api/health` HTTP **200**、`version=3.5.14`、`database=ok`、`ok=true`。
- 部署后 `14:03 CST`：`/VERSION` HTTP **200**、正文 **`3.5.15`**；`/api/health` HTTP **200**、`version=3.5.15`、`database=ok`、`ok=true`。
- 盒子 `06:03:03Z` 生成真实观测行：`2026-12-05 06:03:03 should-restart: restart (32b373e→40b1dee)`；`bash tools/box-log-check.sh` 判定：观测行有、最后判定 `restart`、短 SHA 合法。
- `06:03:04Z` 部署成功 `32b373e→40b1dee v3.5.15`；发版自检核心 **20/20**；INP/首样本/CDN 三项非核心因盒内无 `node` 未跑通（不阻断部署）。

云端（干净克隆）跑测试，一条链路可复现：

```bash
git clone https://github.com/pixian5/gayme.git && cd gayme
npm ci                              # 只装 playwright 包（不含浏览器内核）
npx playwright install chromium     # 首次约 150MB；只跑 npm test 可跳过这步
npx playwright install chromium-headless-shell  # e2e 用 headless shell，部分版本不随 chromium 安装
npx playwright install-deps chromium           # 精简镜像缺 libatk 等系统库时补装
npm test && npm run test:syntax     # Node 原生测试（79 项）+ 语法检查
npm run test:e2e                    # 运行时回归 ~8s
BROWSER=firefox npm run test:e2e    # Firefox 内核回归（需 npx playwright install firefox）
npm run test:mobile                 # 移动端触控回归 ~5s
npm run test:overflow               # 窄屏玩法溢出扫描 ~150s（390×844 扫全部 95 个玩法节点）
npm run test:defects                # 缺陷回归 11 项（线索/导入导出/XSS/音量/多标签/离线）~20s
npm run test:graph                  # 635 节点全图走查 ~28s
npm run test:play                   # 十画像真人试玩 ~863s（本机 2026-11-29 实测；careful/explore 各约 855s）
```

- 环境要求：Node ≥ 22（本机基线 v24.21）、npm ≥ 10；运行时无需构建，不需要 Python / 虚拟环境；只改首屏资源时跑 `python3 tools/build_bundles.py`（或 `tools/bump_version.py` 自动触发）
- pre-push 钩子（`.githooks/pre-push`，已装到 `.git/hooks`）只跑 `npm test` + `test:syntax` +
  `git diff --check`，**不下载浏览器**，云端可直接 push；需要 e2e 时设 `PREPUSH_E2E=1`
- 本地资源（5 首 Ogg、11 张 CG、字体子集）全部入库（226 个跟踪文件、仓库约 15MB），
  云端克隆即完整可跑，不依赖任何外部下载
- 2026-10-29 已用 GitHub 干净克隆实测：静态 46/46、e2e / graph / play 全过
  （详见 [docs/20261029-1318-GitHub云端测试基线-Doubao.md](docs/20261029-1318-GitHub云端测试基线-Doubao.md)）

## 历史静态镜像（Hugging Face，已停更）

- 状态：仅作历史技术存档，不作为测试入口
- Space：https://huggingface.co/spaces/xbzsb/sakura-letters （static SDK）
- 直连页面：https://xbzsb-sakura-letters.static.hf.space/index.html
- 同步：`HF_TOKEN=hf_xxx bash tools/deploy_hf.sh`（token 走环境变量，**不要写进仓库**）；
  脚本只同步运行文件（HTML / css / js / fonts / audio / assets / icons），
  Space 的 README 用 `tools/hf-space-readme.md`（带 `sdk: static` frontmatter）
- 坑：HF 拒绝裸二进制推送，webp / ogg / woff2 / png 必须走 Git LFS（落到 HF 的 Xet 存储），
  脚本会自动补 `.gitattributes` 规则；写死在首个提交里再改规则的话要 `git commit --amend`
  重写，否则旧 blob 仍在推送范围内被拒
- 直连域名是 `<user>-<space>.static.hf.space`（注意多一层 `.static`，
  `author-name.hf.space` 会 404）
- 详细记录 → [docs/20261029-1644-抱脸部署-Doubao.md](docs/20261029-1644-抱脸部署-Doubao.md)

## 【当前开发进度】

**v3.5.302**：玩法层吸底按钮压住状态行/末排控件——上一版把「吸底按钮 × 核心控件相交」定为判据，但普查脚本枚举口径错了（剧本不是用 `minigame` 字段声明玩法，而是把玩法类型名本身当字段，如 `d9_tuning` 的 `tuning:{}`），只枚举到 7 个旧迷你玩法且全部打不开层。改成「节点字段 ∩ `__GAME_LAZY__.modules` 的 types」后覆盖 **97 个玩法节点**，320×480@130% 一次量出 **7 处**：气味辨认 37px（「继续」压在「已细闻 0/3」与第三张卡上）、天平 33px（确认压第 5 枚筹码）、**折纸 5px——纸张被 flex 压成 2px 高、核心对象直接看不见**、镜像 13 / 拼图 16 / 围棋 16 / 旗帜 11px（状态行整行落在吸底按钮下）。矮屏（≤560 高）单独一档收口：气味提示 15px 单行 + 卡 96×104、天平画布 `min(150px,32vh)` + 筹码 44px、折纸纸张 `flex:0 0 auto` 220×120 且动作卡两列、镜像方阵**必须同时钉死 `height`**（`aspect-ratio:1` + 内联 `grid-template-rows` 时只收宽度高度仍顶到 280）、拼图/围棋 238px、旗帜卡 108px；横屏（≤420 高）方阵再收 164px、旗帜改 150×74 横条、折纸改左右两栏。实测 320×480@130% **97 个节点 over=0、按钮×控件交集 0**；844×390@130% 同批 mirror/jigsaw/chess/flag/fold/balance 归零（原溢出 254~354px），bad **20 → 15**，余下 15 处为既有横屏问题、已列待办。新增缺陷回归 **1be**。详见 [docs/20261223-1600-矮屏玩法层溢出收口-v3.5.302-Doubao.md](docs/20261223-1600-矮屏玩法层溢出收口-v3.5.302-Doubao.md)。

**v3.5.301**：横屏 844×390 下调音（`d9_tuning`）层内容 **396 > 390**，吸底的「确认」正好压在**滑杆左端**——滑杆是本关唯一的核心操作，被挡住等于没法玩。横屏把画布再收到 **130px**（只做可视化）、行距 14→8、并恢复居中，复测层溢出 **396 → 1**、滑杆整条露出、按钮与滑杆矩形**交集 0**。另新增 `tools/games-text-tail-audit.mjs`：逐节点量正文最后一行是否在框内被裁 / 只剩孤字 / 对话框越出视口（先清空 `#dialog-text` 再切节点，否则流程节点会读到残留文本），**844×390@130%、320×480@130%、320×480@100%、390×844@130% 四档 637 节点全部 clip=0 orphan=0 box=0**——「横屏正文末行从未系统扫描」到此结案。详见 [docs/20261223-1455-横屏调音滑杆遮挡与正文末行审计-v3.5.301-Doubao.md](docs/20261223-1455-横屏调音滑杆遮挡与正文末行审计-v3.5.301-Doubao.md)。

**v3.5.300**：马赛克拼图（`d13_mosaic`）在 320×480@130% 上整层溢出 185px、确认键被挤出首屏，而且弥散在 `@media (max-width:768px)` 里的竖排规则把「目标」和「当前」上下分开——拼的时候根本看不到目标。矮屏改回左右并排：目标缩成 **92px 参照缩略图**、当前盘保 **190px**（92+10+190=292 ≤ 296，单格 **42px**，原来两盘都缩到 117px 时单格只有 24 点不准），层内边距用 `#game > .mosaic-layer` 压过通用 `#game > .game-layer` 的 56px 顶距并恢复居中，去掉与「已填 x/y」重复的进度数字。四档实测层溢出 0、确认键在视口内。顺带确立判据：**层本身在滚=排版没排下（缺陷）／层内列表在滚+按钮可见=设计**——气味记忆材料库（余 514px）与后日谈信件列（余 610px）据此判定不动。详见 [docs/20261223-1350-马赛克拼图矮屏并排-v3.5.300-Doubao.md](docs/20261223-1350-马赛克拼图矮屏并排-v3.5.300-Doubao.md)。

**v3.5.299**：后日谈时间线层在 320×480@130% 完全读不出内容——事件卡的计算 `min-height` 被通用触控下限（`#game [class$="-layer"] button`，1-2-1）压成 **40px**，而内容要 65~95px，四张卡文字全被切；待整理池排两列后每列只有 **93px**，日期「樱花祭之夜」被挤成竖排逐字。修法：票面内容与已排卡统一包一层 `span`（不再是 flex 直接子项）、窄屏（≤560px 宽）改**单列 176px**、`.timeline-stage` 加 `grid-auto-rows:max-content`、`#game > #timeline-layer .timeline-event`（2-1-0）把 `min-height` 还原为内容高、空态先隐藏「已排顺序」分组、≤420 高再隐藏说明与分组标签。顺带把 timeline / triage / wall / proofread 四层按钮行的通用**吸底渐变**收掉（深色层上露出比卡片更黑的横带）。320 档字体审计 `btnIssue 4 → 0`、`hardClip 0`；844×390 两列两行零滚动。再按真实操作走一遍，发现排进第一张后「已排顺序」按整卡高度吃满可视区、剩下三张沉到折线以下，于是把已排卡收成「序号 + 日期」的 **32px 横条**（320 宽两条并排），复测下一条候选卡始终在可视区内。详见 [docs/20261223-1225-后日谈时间线层可读性-v3.5.299-Doubao.md](docs/20261223-1225-后日谈时间线层可读性-v3.5.299-Doubao.md)。

**v3.5.298**：明信片层收尾——按钮行原来是「粘在卡底 + 不透明底」，卡片本身半透明，横屏/桌面上露出一条比卡片更黑的横带；改成与另外四层同一套「卡片竖排 / 印章区滚动 / 按钮常态在卡底」结构，并用 `#game > #postcard-layer .postcard-actions`（2-1-0）压掉通用矮屏 sticky 规则。三档（320×480 / 844×390 / 667×375）`over=0`、4 枚印章 2 列、零滚动。详见 [docs/20261223-1130-明信片按钮条改常态-v3.5.298-Doubao.md](docs/20261223-1130-明信片按钮条改常态-v3.5.298-Doubao.md)。

**v3.5.297**：后日谈五层在 320×480@130% 全放不下——四层卡片不定高（`max-height:100%` 在 `height:auto` 的 flex 层里等同 none），实高 442 > 可用 416，「确认」被切；明信片印章被 ≤768 宽媒体查询排成 1 列，卡片 **662px**、超 **246px**。现在四层改「标题固定 / 中间滚动 / 按钮常驻」定高卡，明信片矮屏恢复 **2 列**印章（4 枚 2 行，零滚动），标题/说明压到 15px / 12px·scale 腾 40px 给操作区，滚动区底部加 14px 渐隐。五层层溢出 **全部 0**、按钮完整可见。详见 [docs/20261223-1115-后日谈五层矮屏收口-v3.5.297-Doubao.md](docs/20261223-1115-后日谈五层矮屏收口-v3.5.297-Doubao.md)。

**v3.5.296**：拨号玩法（`d4_dial`）在小屏把数字键盘压没了——320×480@130% 输入阶段整层超 **130px**，第 4 行「* 0 #」被吸底的「退格/清空/拨号」半透明按钮盖住，**「0」点不到、必须滚动**；横屏 667×375 超 68px、844×390 超 53px。矮屏把键 70→**52px**、行距 10→6、显示屏 30px 定量 220px、按钮组单行不折行；横屏（≤420 高、≥600 宽）改左右两栏（键盘左 / 显示屏·提示·按钮右）。四档实测全部 `over=0`、12 键完整可点、按钮同排。详见 [docs/20261223-1015-矮屏拨号键盘单屏可点-v3.5.296-Doubao.md](docs/20261223-1015-矮屏拨号键盘单屏可点-v3.5.296-Doubao.md)。

**v3.5.295**：QA 工具去假阳性——`hardClip` 320 档 34→0、390 档 10→0，`btnIssue` 14→0（只改判据，不改游戏）。

**v3.5.294**：设置「界面模糊」窄屏整块分区（标签一行 + 下拉满宽），并确认 390 档末行孤字已随之修复。

**v3.5.293**：星座名去「座」变单行 → 星盘 36vh→39vh（173→187px）；设置「▶ 试听」提到标签行 → 音效滑杆 88→175px。

**v3.5.292**：设置面板滑杆行错位——数值标签定宽 40px 装不下「130%」，整行被撑破成「标签+滑杆 / 数值」；改自适应宽 + 右对齐 + 弹性滑杆 + 滑杆行标签独占一行，五条滑杆行统一成两行结构。

**v3.5.291**：短屏星盘再大一圈——玩法说明两行占 52px，压成 17px 单行（25px）后把高度给盘：33vh → 36vh，**158 → 173px**；对齐态由「滚 7px、贴住确认键」变成 **scroll 0、重叠 0**；四视口盘径不变，缺陷回归加到 89 项。

**v3.5.290**：正文末行被切三分之一——正文框 198px 装 4.71 行，静止时末行只露 16.8px（四成），523 个节点里 269 个如此。现在按行高向下取整（打字结束 / 转屏 / 改字号后重算），末行完整：半截行 **269 → 0**，翻页提示与页码契约不变；缺陷回归加到 88 项。

**v3.5.289**：竖屏星象盘不再白占一行——`.as-clue` 无提示句时仍占 28px，`.as-clue:empty` 收掉后把余量给盘：320×480 下 144 → **158px**；164px 起会被吸底确认键压字，上限取 158。

**v3.5.288**：一屏余量不再报「1/2」——320×480@130% 有 132 个节点只比可视区多一点点（32 个不足一行，最少 12px），提示却写「▼ 下翻 1/2」，点一下其实已经到底。现在一屏余量只写「▼ 下翻」，三屏以上才报 `p/total`；缺陷回归加到 87 项。

**v3.5.287**：横屏星象盘小到看不清——844×390 / 667×375 上，星象玩法为「零遮挡」把星盘压到 24vh（≈93px），星位/指针/中央窗口在 93px 内叠死，玩家看不出盘指着哪个星座。现在宽 ≥600 且高 ≤420 改左右两栏：盘在左 `min(220px, 56vh)`（844 档 218px、667 档 210px，**2.3 倍**），滑杆 + 星座名 + 「当前：X」+ 对齐提示 + 确认键在右列且不再吸底；实测零滚动、0 元素出屏，竖屏与桌面不变。

**v3.5.286**：翻页末页只多露半行——固定 0.82 屏步长下，溢出量除不尽时最后一页只多露几十像素（320 档某节点只多 28px，不到一行 32px），玩家点了像没反应；320 档 350 个溢出节点里 **71 个**如此。改成把溢出量等分，每下新增量相同且必然 ≥ 半页上限；复测末页新增 < 24px 的 **0 个**，页码契约不变。

**v3.5.285**：对白末行孤字——`#dialog-text` 缺 `text-wrap`，中文长对白末行经常只剩两字（「路。」「校。」）。383 个长节点实测末行 ≤2 字：320 档 **50 → 0**、390 档 **22 → 1**、1280 档 **11 → 0**，变差 0；一行 `text-wrap: pretty` 收掉，并与结局正文（v3.5.283）口径统一。

**v3.5.284**：矮屏玩法层压掉最后一行——三条同症状不同根因的缺陷：①星象玩法 320×480@130% 层总高 546 > 480，星座名行被吸底「确认星象」压掉 1938px² → `.as-disk` 44vh 收到 30vh（≤420 高再收 24vh）；②茶道「相似度：90%」1600px²、钢琴「先听一遍旋律——」2814px²，根因是 37 个玩法层共写 `padding:24px;gap:16px` → 纵向改 `padding-block:10px;row-gap:8px`、横屏再收茶碗琴键；③设置面板「数据备份」行吸底压住「粒子特效」1472px²，裸 `[class$="-actions"]` 命中 `.config-data-actions` 等正文行，且 `#overlay` 就在 `#game` 内 → 收窄为玩法层直接子层。普查工具同步扩到 15 个剧情玩法 + 5 个后日谈玩法，五视口 **175 状态 0 重叠 0 未覆盖**。

**v3.5.283**：结局屏四处目视缺陷 + 面板底部渐隐——①真结局「★ 循环打破 ★」提示条正好压在结局大标题上（320×480@130% 盖住「花 信」两字，且与屏内「✦ 你打破了时间的循环 ✦」重复）→ 删除；②结局正文末行孤字（4 个结局只剩「去。」「着。」等 2 字）→ `text-wrap: pretty` 后变 3 字；③循环提示「…将被 / 保留」→ 拆段 + 窄屏隐藏「·」，第二行 10 字整行；④「樱 花 信 · 破 环」单字孤行 → 标题 `balance`。另：可滚面板正文被边框一刀切断 → `.is-scrollable:not(.at-bottom)` 加 30px 底部渐隐，滚到底撤掉，4× CPU 下仍 60fps。详见 [docs/20261223-0055-结局屏四处目视缺陷与面板渐隐-v3.5.283-Doubao.md](docs/20261223-0055-结局屏四处目视缺陷与面板渐隐-v3.5.283-Doubao.md)。

**v3.5.282**：顶部提示压住好感心条——`flashHint` 写死 `top:88px`，320×480@130% 下提示条 88~200 压住心条 92~117（4000px²），「新关键词」一弹就把诗雨/夏织/苏念三条 ♡ 整条盖掉（390×844 为 3939px²）。改为按心条底边 +10px 下移、并夹在对话框上沿之上，六种视口复测不重叠。同版新增 `tools/qa-overlap.mjs`（可见元素两两相交普查，`--selftest` 注入色块自检，防「0 重叠」假阴性），51 个状态复跑 0 重叠。详见 [docs/20261223-0015-提示条压心条与重叠普查-v3.5.282-Doubao.md](docs/20261223-0015-提示条压心条与重叠普查-v3.5.282-Doubao.md)。

**v3.5.281**：可滚提示不再压字——v3.5.280 的 sticky 圆形「↓」浮在正文之上，12 面板 × 2 视口普查抓到三处压字（320×480 统计页「0 / 11」、关于页一行正文、1280×800 设置页滑杆值「40%」）。改为 `.overlay-body` 之外的独立一行「↓ 往下还有」（26px，滚到底整行隐藏），正文永不遮挡；复查 24 组 0 压字。踩坑：`Range.getBoundingClientRect()` 不受 overflow 裁剪影响，探针必须先把文字矩形夹到滚动容器可见区再求交。详见 [docs/20261223-0005-可滚提示条移到滚动区外-v3.5.281-Doubao.md](docs/20261223-0005-可滚提示条移到滚动区外-v3.5.281-Doubao.md)。

**v3.5.280**：浮层观感两条——①`#overlay` 底色 `rgba(6,4,12,0.82)` 透光 18%，面板外的遮罩上能清楚读到标题页的「樱时信笺」大标题和底部「关于」按钮（320×480 下是「关键词收集」），像素采样文字 (38,35,44) / 底色 (13,8,20) 约 1.7:1；加深到 **0.92**（透光 8%）。②图鉴 13 张卡、关键词长列表滚到一半就被面板边框一刀切断，触屏又没有滚动条；新增 `watchOverlayScroll()`，溢出时右下角显示 sticky 圆形「↓」，滚到底淡出。实测图鉴 2002 / 1618 / 507（320/390/1280），箭头两态翻转正确，横向溢出 0。详见 [docs/20261222-2350-浮层遮罩透字与面板硬切-v3.5.280-Doubao.md](docs/20261222-2350-浮层遮罩透字与面板硬切-v3.5.280-Doubao.md)。

**v3.5.279**：解锁态标题页又放不下 + 可滚误报——打通三条线后菜单 11 项，1280×800 内容高 890 > 800，「关于」重新掉出视口；390×844 上 11 项全在视口内却误弹「↓」（判据用了 scrollHeight，把底部版本号算进去了）。修法：中等高度档按 11 项再收（按钮内边距 11→9、间距 10→8、标题 68→62、英文行 12→9、按钮字 17→16）→ 890 → **800**、11 项全可见；`watchTitleScroll()` 改判「最后一个可见按钮是否完整落在视口内」。详见 [docs/20261222-2350-解锁态标题页溢出与可滚误报-v3.5.279-Doubao.md](docs/20261222-2350-解锁态标题页溢出与可滚误报-v3.5.279-Doubao.md)。

**v3.5.278**：标题页一屏放不下——1280×800 桌面窗口里内容高 862 > 800，最末「关于」整项在屏外（`.title-version` 还是 absolute，会被滚上来的按钮压住）；320×480 @130% 首屏只露 5 个半按钮、没有任何「还能滚」的提示。修法：中等高度档收标题 84→68、外边距 50→28、按钮内边距 14→11、间距 12→10，实测 862 → **745**，9 项一屏放下；`engine-title.js` 新增 `watchTitleScroll()`，溢出挂 `.is-scrollable` 显示右下角 30px 圆形「↓」（sticky），滚到底挂 `.at-bottom` 收起；矮屏 `.title-version` 改流式，不再与箭头或滚动按钮重叠。详见 [docs/20261222-2255-标题页一屏放不下-v3.5.278-Doubao.md](docs/20261222-2255-标题页一屏放不下-v3.5.278-Doubao.md)。

**v3.5.277**：CG 图鉴锁定卡的占位区与卡片底部各写了一次角色名，320×480 @130% 下同一张卡上「林诗雨」上下各出现一次（像渲染重复）；去掉占位区那份，只留「？？？」+ 底部「未解锁 / 角色名」。

详见 [`docs/20261223-1600-当前开发进度-Doubao.md`](docs/20261223-1600-当前开发进度-Doubao.md) 与 [`docs/20261223-1600-下一步待实现-Doubao.md`](docs/20261223-1600-下一步待实现-Doubao.md)；全部文档见 [文档索引.md](文档索引.md) 与 [经验/](经验/)。

**v3.5.272 + v3.5.273 + v3.5.275**：CG 图鉴大图查看器的小屏排版两连修 + 遮罩加深——①320×480@130% 下翻页按钮被挤到 65px 宽，「‹ 上一张」四字逐字换行成细长竖条（根因：bar 不换行 + 按钮无 nowrap 又参与压缩），实测按钮回到 96×45 单行；②修好按钮后标题「（1 / 3）」被劈成「（1 /」+「3）」，改为计数单独包 `.cg-view-count` 加 nowrap。同轮补测横屏结局屏（844×390@130%/100%、667×375@130%）全部干净。详见 [docs/20261222-2111-图鉴大图查看器小屏排版-v3.5.272-273-Doubao.md](docs/20261222-2111-图鉴大图查看器小屏排版-v3.5.272-273-Doubao.md)。

**v3.5.269 + v3.5.270**：结局屏三处可见缺陷（按钮 130% 折成「返回标/题」、心动小结负 margin 压按钮 16px、进结局 toast 盖住标题）全部修复，实测 320×480@130% 内容 28~452、按钮单行 54px、重叠 0；另记录中文 `text-wrap: balance` 会劈词因此撤回。详见 [docs/20261222-2038-结局屏三处可见缺陷-v3.5.269-Doubao.md](docs/20261222-2038-结局屏三处可见缺陷-v3.5.269-Doubao.md)。

**v3.5.268**：320×480@130% 结局屏 `bottom` 恰好 = 480（零余量，行高稍差即 483 > 480 裁掉底部「⟲ 第 N 次循环」）。根因是矮屏档 `#ending-title` / `#ending-text` 的 margin 收窄规则与基础规则特异性相同（1,0,0）且写在前 → 一直被覆盖，v3.5.235 只生效了 padding。改用 `#ending-screen #ending-title`（1,1,0）后 margin 12px / 20px 生效，实测 bottom **464**、余量 16px。详见 [docs/20261222-2009-结局屏矮屏零余量与CSS特异性覆盖-v3.5.268-Doubao.md](docs/20261222-2009-结局屏矮屏零余量与CSS特异性覆盖-v3.5.268-Doubao.md)。

**v3.5.267**：320×480 气味记忆第三行卡片被吸底「确认」盖住（卡片∩吸底 5733px²，底部提示句 489~511 出屏）→ 卡片 3 列 2 行 + 去掉本档吸底补丁，四视口实测归零；同轮把「玩法内文字对比度」候选定量收口（采样口径修正后中位 10.38、无真实缺陷）。详见 [docs/20261222-1938-气味记忆窄竖屏第三行被吸底键盖住-v3.5.267-Doubao.md](docs/20261222-1938-气味记忆窄竖屏第三行被吸底键盖住-v3.5.267-Doubao.md) 与 [docs/20261222-1938-玩法文字对比度定量测量收口-Doubao.md](docs/20261222-1938-玩法文字对比度定量测量收口-Doubao.md)。

**字号线收口（归因，无产品改动）**：`tools/games-font-audit.mjs` 的 36 处 `clipV` 逐条判「是否在可滚容器内」，320×480 与 844×390 两视口真实缺陷 0，不再为它提字号；4× CPU 连续 120 次点击仅 2 次 >60ms 帧间隔、1 次 LongTask，不构成缺陷。详见 [docs/20261222-1347-字号线与外溢归因收口-Doubao.md](docs/20261222-1347-字号线与外溢归因收口-Doubao.md)。

**v3.5.264**：迷你玩法也要挂「玩法浮层打开」标记——`body.game-layer-open` 此前只有 GameKit 的 `.game-layer` 会挂，迷你玩法 `.mg-overlay`（z-index 100，97 个层）从不挂，于是 v3.5.224 顶栏让位与 v3.5.263 日期条/心跳条让位对**全部迷你玩法完全没生效**：320×480 @130% 进 `d3_xiazhi` 跑步，顶栏六个图标、日期条「第 3 日 · 上午」、心跳条「诗雨/夏树/桃花」三层穿在「跳过这个玩法」胶囊与玩法标题上（心跳条与 `.mg-stage` 重叠 4206px²；667×375 顶栏 2214px²/日期条 3611px²/心跳条 5542px²）。修法：`createOverlay` 建层 add 标记、`cleanup` 与 gamekit 同口径按「两类层都不在」撤标记，gamekit 侧同步扩成两类层判定。验证：进层三处 opacity 1→0、真实点跳过命中按钮、层移除后回 1 且节点推进 `d3_noon`；`npm test` **170/170**。详见 [docs/20261222-1832-迷你玩法也要挂HUD让位标记-v3.5.264-Doubao.md](docs/20261222-1832-迷你玩法也要挂HUD让位标记-v3.5.264-Doubao.md)。

**v3.5.263**：横屏/矮屏玩法层与 HUD 三处同族缺陷——① 844×390 下日期条（14~192 / 14~53）被说明栏收起胶囊（10~254 / 10~54）整条盖住，交集 6942px²，「第 N 日 · 上午」只剩残影，而日期是判断选项与结局的唯一依据；② 667×375 下心跳徽章落在气味卡片第一行正上方，半透明卡片把「辨雨 ♡♡♡ / 夏树 / 桃花」与卡片文字叠成两团；③ 同视口气味记忆第二行卡片底部到 460px、视口只有 375px 且页面不可滚，下半被裁 85px 点不到。修法：玩法层打开时 `#day-bar` / `#heart-bar` 与 v3.5.224 顶栏同规则淡出（`!important` 压内联 opacity，离层自然恢复，三视口实测进 0 出 1）；矮屏 `max-height: 420px` 分支改顶部对齐 + 可滚 + 卡片 3 列紧凑（带 `.scentmem-layer` 前缀提特异性，压过后文 `calc(50% - 5px)`）+ 去掉吸底渐隐遮罩；矮屏 `mg-skip` 触控高度 36→40px（余量实测 running 378/480、writing 435/480、painting 375/390）。验证：`npm test` **170/170**、`test:defects` **85/86 + 跳过 1**、667×375 越界元素 8→0。详见 [docs/20261222-1747-横屏HUD让位与矮屏气味记忆三列-v3.5.263-Doubao.md](docs/20261222-1747-横屏HUD让位与矮屏气味记忆三列-v3.5.263-Doubao.md)。

**v3.5.262**：新手教程层「开始故事」按钮不再压住正文——v3.5.236 为解决卡片超高把按钮做成 `position:sticky;bottom:0` 吸底，320×480 @130% 实测按钮浮在教程列表上，第 3 条（S 快存 / A 自动播放）与第 4 条（顶栏回看）被整块盖住，滚到底也读不全。卡片改纵向 flex（标题固定 + 列表自身滚动 + 按钮在滚动区外），列表可滚时加 `.is-scrollable/.is-scrolled` 做上沿渐隐；四档视口（320×480、390×844、844×390、1280×800）实测可视区内被盖条目 0、四条教程都滚得到。新增 defects 1bb。详见 [docs/20261222-1700-教程按钮不再压正文-v3.5.262-Doubao.md](docs/20261222-1700-教程按钮不再压正文-v3.5.262-Doubao.md)。

**v3.5.261**：矮屏横屏说明栏改模态——原判定只在宽 ≤480 时走「遮罩 + 居中卡片」，844×390 横屏走左上 340px 浮卡、高 208px，气味记忆 9 个卡片/可点元素被它拦住点击、笔迹选择两张卡点不到；收起后还是 132×106 两行卡。现在「宽 ≤480 或 高 ≤600」都走模态，读完收成 213×44 单行胶囊，模态卡居中定宽 560，玩法层顶距统一 56px。新增 defects 1ba。详见 [docs/20261222-1614-横屏说明栏改模态与单行胶囊-v3.5.261-Doubao.md](docs/20261222-1614-横屏说明栏改模态与单行胶囊-v3.5.261-Doubao.md)。

**v3.5.260**：矮屏玩法顶部给说明栏让位——`@media (max-height:600px)` 只给玩法层 14px 顶距，而收起的说明栏占 10~54px，320×480 下时光胶囊的提示句「给明天的自己写一句话——」整条被盖住、输入框上边框被切；窄屏矮屏改成 56px 顶距（层本来 flex-start + overflow-y:auto，下移只是多滚一点）。顺带改掉笔迹选择帮助里的「选好点「确定」」——这个玩法点卡片就直接提交，没有确定键。新增 defects 1az。详见 [docs/20261222-1543-矮屏玩法顶部给说明栏让位-v3.5.260-Doubao.md](docs/20261222-1543-矮屏玩法顶部给说明栏让位-v3.5.260-Doubao.md)。

**v3.5.259**：「怎么玩」收起胶囊并回一行——窄屏胶囊里 `.gh-head` 是 `flex:1 1 auto`，320 宽下吃满整行，「跳过这个玩法」被挤到第二行，胶囊 84px 高压住玩法首行卡片；`展开` 键又用负 margin 撑热区、与跳过键重叠 4px。窄屏去掉纯装饰的「?」、head 改 `flex:0 1 auto`、标题 nowrap、列间距 16px：胶囊 84→44px 一行，热区不再互压。新增 defects 1ay。详见 [docs/20261222-1522-玩法说明胶囊并回一行-v3.5.259-Doubao.md](docs/20261222-1522-玩法说明胶囊并回一行-v3.5.259-Doubao.md)。

**v3.5.258**：笔迹选择两列 + 触屏去空框——`letter_2_pre` 三张笔迹卡写死 200px，320 宽容器净宽只有 272px，一列排到底：第三张「迟疑」被切在视口下沿，右侧留大片空白；窄屏容器吃满、卡片 `calc(50% - 5px)` 排成 2+1 全部可见。同层 `.hw-preview` 只在桌面 hover 有内容，触屏上是左下角一个 50×70 空框（像坏控件），`hover:none` 时不再显示。新增 defects 1ax。详见 [docs/20261222-1458-笔迹选择两列与空预览框-v3.5.258-Doubao.md](docs/20261222-1458-笔迹选择两列与空预览框-v3.5.258-Doubao.md)。

**v3.5.257**：气味记忆卡窄屏两列——玩法层左右内边距各 24px，320 宽时 `.sm-stage` 只有 258px，两张 130px 卡 + 14px gap = 274 放不下，六张卡退化成一列：层高 1040px（视口的 2.2 倍）、每张只占 130px 宽而右侧全空、吸底「确认」还压在末张卡文字上。窄屏让 `.sm-stage` 吃满宽度（gap 10px）、卡片 `width: calc(50% - 5px)`，层高降到 596px；390 与横屏仍是两列以上。新增 defects 1aw。详见 [docs/20261222-1428-气味记忆卡窄屏两列-v3.5.257-Doubao.md](docs/20261222-1428-气味记忆卡窄屏两列-v3.5.257-Doubao.md)。

**v3.5.256**：关键词汇总条不再挤断标题——`space-between` 的两个可收缩 span 在 320×480 @130% 下把「✦ 收集进度」压成一两个字宽、断成「✦ 收」/「集进度」，计数还在「记/忆」中间断行；改 flex-wrap + 左标题 `flex:0 0 auto`+nowrap + 计数 `word-break:keep-all`。新增 defects 1av。详见 [docs/20261222-1345-关键词汇总条挤断标题-v3.5.256-Doubao.md](docs/20261222-1345-关键词汇总条挤断标题-v3.5.256-Doubao.md)。

**v3.5.255**：存档槽窄屏不再竖排——320×480 @130% 下槽号与两个按钮把信息区压到约 50px，21px 的中文标题被逼成一字一行（「快存档」竖成一列）；窄屏改 `flex-wrap`，按钮换到第二行右对齐，信息区独占 `calc(100% - 56px)`，标题恢复横排。新增 defects 1au。详见 [docs/20261222-1327-存档槽窄屏换行-v3.5.255-Doubao.md](docs/20261222-1327-存档槽窄屏换行-v3.5.255-Doubao.md)。

**v3.5.254**：矮屏标题页压缩——130% 界面字号下 320×480 首屏只露 4 个入口（CG 图鉴之后全在折叠外），矮屏收大标题字号 `clamp(48px,12vh,68px)` 与留白，首屏可见按钮 4→7、横屏 5→7，标题仍完整可见；390×844 不受影响。新增 defects 1at。详见 [docs/20261222-1306-矮屏标题页压缩-v3.5.254-Doubao.md](docs/20261222-1306-矮屏标题页压缩-v3.5.254-Doubao.md)。

**v3.5.253**：长稳门禁 listener 基线校正——10 分钟 soak（320×480、4× CPU、84 周期）四项里只有 listener 判红 `+0.024/周期`，查账发现 0s 样本早于游戏初始化：首帧绑定 UI 让持久 listener 一次性 21→23，此后 600 秒一步未涨（detached 平台 42、heap +0.026MB/min、observer 0）。把基线从 0s 改到稳态首样本（30s），初始化增量另记 `listenerInitGrowth` 只报告不判失败；旧数据复判 PASS，门禁回归 8/8。产品与界面零改动。详见 [docs/20261222-1226-长稳门禁listener基线校正-v3.5.253-Doubao.md](docs/20261222-1226-长稳门禁listener基线校正-v3.5.253-Doubao.md)。

**v3.5.252**：非玩法面板体检——10 个菜单 × 320×480 / 844×390 @130% 扫「文字被裁」，八个面板零问题，两处真读不清：流程图 `.flow-node` 41 处被省略号截断（原 `nowrap + ellipsis`，玩家认不出是哪一幕）改两行折行 `-webkit-line-clamp:2`；设置页账号副标题「账号只在需要跨设备同步时使用，本地存档不受影响」在 320 宽整行省略，窄屏改折行。两个视口 `clipN` 均归 0（线上复核同），新增 defects 1as。详见 [docs/20261222-1208-流程图与账号说明不再省略-v3.5.252-Doubao.md](docs/20261222-1208-流程图与账号说明不再省略-v3.5.252-Doubao.md)。

**v3.5.251**：横屏矮屏同口径清扫——844×390 @130% 扫 97 个玩法，25 个可交互元素在视口外（画布普遍 360~440 高，滑杆掉到 395~492；触碰立绘撑到 1000px 高、热区「手」527~618；涂鸦「完成」434~474）。上一版按名字枚举只覆盖九个，改为 `[class$="-canvas"] { max-height: min(200px, 46vh) }` 通配，另补涂鸦画布 46vh、立绘 56vh、星图盘 44vh（星图盘是 div 不是 canvas）。复扫 25→1/97，竖屏仍 1/97，字号越界未新增（320 53→36）。新增 1ar。详见 [docs/20261222-1120-横屏矮屏玩法画布封顶-v3.5.251-Doubao.md](docs/20261222-1120-横屏矮屏玩法画布封顶-v3.5.251-Doubao.md)。

**v3.5.250**：矮屏画布封顶 + iOS 输入框 ≥16px——320×480 @130% 把 97 个玩法全扫一遍，指南针画布 82~542（高 460）、摆锤 82~482、星盘滑杆 471~487、天平筹码 479~593 落在首屏外；画布本身就是要拖要点的操作区，滚一半看不到全貌。矮屏给九类 canvas 加 `max-height:200px`（引擎按 rect 重设分辨率不拉伸），BAD_NODES 5/97→2/97。另修 iOS 聚焦放大：自由书信 15px、收件箱回复 14px 提到 `max(16px, …)`。新增 1ap/1aq。详见 [docs/20261222-1028-矮屏画布封顶与iOS输入框-v3.5.250-Doubao.md](docs/20261222-1028-矮屏画布封顶与iOS输入框-v3.5.250-Doubao.md)。

**v3.5.249**：矮屏调音画布压到 180——`d9_tuning` 子元素 52/325/40/56/54 加内边距在 @130% 下层高 617，吸底只救最后一个容器，救不了中间的滑块（滑块落在 473~529，第一屏只露 7px），而滑块正是核心操作。矮屏把 `.tn-canvas` 压到 180 高（canvas 只做可视化，绘制按 rect 重设分辨率不拉伸），层高 617→480，滑块/弹一下/三根弦/确认全部首屏可见；1ao 用例扩到五个玩法。详见 [docs/20261222-0952-矮屏调音画布压缩-v3.5.249-Doubao.md](docs/20261222-0952-矮屏调音画布压缩-v3.5.249-Doubao.md)。

**v3.5.248**：矮屏玩法主操作吸附底部——玩法层本身是 `overflow-y:auto` 的滚动容器，但 320×480 上多数玩法内容比视口高 90~477px（气味记忆差 477、马赛克 179、指南针 157），而「确认/重置」统一排在层内最后一个子元素，天然落在首屏之外。技术上滚到底都能点到（实测滚到底 `outAfter=0`），但玩家正把手指按在画布上拖罗盘、拉滑杆，画面没有任何「下面还有东西」的提示，结果就是「这关不知道怎么结束」。沿用 `.touch-actions` 早就在矮屏贴底的做法，在 `@media (max-height:560px)` 里给 `[class$="-actions"]` 加 `position:sticky;bottom:0` 与半透明渐变底（挡画布文字穿过按钮）；内容不溢出时 sticky 即原位、不动排版，390×844 仍是 `static`。实测 320×480 @100% 与 @130%：指南针、日食、星盘、风车、马赛克、天体、水钟、气味记忆、调焦、投瓶、灯笼 **11 个玩法按钮全部首屏可见且可点**；`d9_tuning` 的「弹一下」在 `.tn-list`（非 `-actions` 容器），仍要滚动，记入待办。defects 新增 **1ao**（含 `elementFromPoint` 命中自身，防「看得见但被浮层挡住」）。详见 [docs/20261222-0933-矮屏玩法主操作吸附底部-v3.5.248-Doubao.md](docs/20261222-0933-矮屏玩法主操作吸附底部-v3.5.248-Doubao.md)。

**v3.5.247**：玩法层按钮与「解读文本」跟随「界面字号」——每个玩法都自带操作按钮（确认/重置/就这色/收光/拨号）和玩完后的解读结论，`games.css` 里是双线写死：桌面 14/15px，窄屏 `@media(max-width:768px)` 再降到 13px，而手机才是主场景。130% 下说明栏已 16.9px、对白 22.1px，按钮文字与解读结论仍停在 13px——前者决定玩家敢不敢按，后者是玩完之后唯一的收获。本批 167 处（含窄屏降级规则）改 `calc`，100% 档不变。验证加了按钮专项：层内每个可见 `button` 查 `scrollWidth > clientWidth`，两视口 `cut=true` 全为 0；抽测 `.bt-confirm`/`.la-confirm` 13→16.9px、`.ln-confirm` 14→18.2px，宽 70→78/84→92；逐玩法越界对照 390 10→10、320 53→53；defects 新增 **1an**。顺带发现 `d9_lens` 在 320×480 下确认键本就在视口外（@100% 同样，既有缺陷），已记入待办。详见 [docs/20261222-0910-玩法层按钮与解读文本-v3.5.247-Doubao.md](docs/20261222-0910-玩法层按钮与解读文本-v3.5.247-Doubao.md)。

**v3.5.246**：玩法层状态信息行跟随「界面字号」——97 个玩法节点里几乎每个都有一枚浮在画布上的读数胶囊：投瓶「剩余 3 次」、调焦「焦距 42」、回声定位「已定位 2/3」、星盘「三层刻度」、后日谈「已归位 4/7」，全部 13px 写死，而同一浮层说明栏已 16.9px、对白 22.1px——等于把「还差几步」留成最小字。本批 `.xx-info` / `.xx-hint` / `.xx-progress` 共 59 处改 `calc(Npx * var(--ui-scale,1))`，100% 档不变。验证方式改成「逐玩法越界对照」：同脚本同视口各跑改动前后，@390×844 @130% 越界 10→10、@320×480 @130% 53→53，节点与类名逐条一致，一条没新增；抽测四类胶囊 130% 下均 16.9px 且在屏内；defects 新增 **1am**。坑：`css/games.css` 按需加载、不在 `style.min.css` 里，本版 style 的 sha 与上版一模一样，只核五产物会漏判玩法层没上线——已把 games.css 加进核对脚本（六产物）。详见 [docs/20261222-0843-玩法层信息行字号-v3.5.246-Doubao.md](docs/20261222-0843-玩法层信息行字号-v3.5.246-Doubao.md)。

**v3.5.245**：结局屏小字与顶栏未读角标跟随「界面字号」——130% 下结局屏上「⟲ 第 N 次循环 · 关键词与记忆将被保留」仍 13px、心动小结仍 14px，这两行恰好是玩家判断「要不要重开一轮、重开会保留什么」的唯一提示；顶栏未读角标更极端，16px 高容器 + 10px 字号 + 16px 行高 + 8px 圆角全部写死，「几条没读」的信号在 130% 下仍是全屏最小字。现循环提示与心动小结改 `calc(13px/14px * var(--ui-scale,1))`，角标的容器高宽、内边距、圆角、字号、行高按同一比例放大（130% → 20.8px 高 / 13px 字 / 10.4px 圆角），100% 档数值不变；实测 390×844 与 320×480 下 16.9/18.2px、角标 25.2×20.8px 且顶栏上沿未裁切、结局屏横向 0 溢出；defects 新增 **1al**。坑：角标平时 `display:none`，不进游戏量到的 rect 全是 0；顶栏 `expanded` 会挡住转屏，必须先收起再去结局屏。详见 [docs/20261222-0753-结局屏小字与未读角标-v3.5.245-Doubao.md](docs/20261222-0753-结局屏小字与未读角标-v3.5.245-Doubao.md)。

**v3.5.244**：收件箱与朋友圈跟随「界面字号」——130% 下信件的发件人 14px、预览 12px、时间 11px、「未读 / 已回复 / 超时」标签 10px，回信倒计时 13px，朋友圈昵称 14px、时间 11px、正文 14px、点赞评论条 13px、评论 12px 全都不动；其中倒计时最要紧——到 0 就 `markInboxExpired`，玩家永久失去这条线的回复机会，而它是屏上最小的字之一；`.inbox-tag`「未读」10px 等于把「这条还没看」的信号藏起来。现 10 处统一 `calc(Npx * var(--ui-scale,1))`，100% 档数值不变；实测 390×844 与 320×480 @130% 收件箱 18.2/15.6/14.3/13、朋友圈 18.2/14.3/18.2/16.9，两面板 0 横向溢出；defects 新增 **1ak**。坑：收件箱/朋友圈内容取自 `Saves.getInbox()/getMoments()`，新开局为空，测试必须先注入一条信件与一条动态，否则只测到「收件箱是空的」占位、选择器全 null。详见 [docs/20261222-0730-收件箱朋友圈字号-v3.5.244-Doubao.md](docs/20261222-0730-收件箱朋友圈字号-v3.5.244-Doubao.md)。

**v3.5.243**：关键词卡片 / CG 查看器 / 关于页 / 设置账号区跟随「界面字号」——130% 下这几处仍是原值：关键词卡「关键词 · 诗雨」12px、卡名 16px、「尚未解锁」12px；CG 查看器标题 15px、切换按钮 14px；关于页「版本更新」折叠标题 12px、反馈说明 12px、「✉ 反馈建议 · 邮件直达」13px；设置里的账号区邮箱 11.5px、「已登录」徽章 10px、表单标签 12px、错误提示 12px、恢复码 20px——这些全是玩家要读的字（这张卡属于谁、CG 叫什么、账号是哪台设备、登录为什么失败）。现统一 `calc(Npx * var(--ui-scale,1))`：CSS 22 处 + `about-route.js` 内联 7 处，100% 档数值不变；实测 390×844 与 320×480 @130% 关于页 15.6/16.9px、关键词卡 15.6/20.8/15.6px 且两面板零横向溢出；defects 新增 **1aj**。同时纠正上一轮普查错误：设置面板真实入口是 `data-menu="config"` 而非 `settings`，账号区此前从未被扫到。详见 [docs/20261222-0705-关键词CG关于页账号区字号-v3.5.243-Doubao.md](docs/20261222-0705-关键词CG关于页账号区字号-v3.5.243-Doubao.md)。

**v3.5.242**：日期条 / 心跳条 / 历史筛选按钮跟随「界面字号」——界面字号 130% 时正文已 22.1px，而 `#day-bar`「第 1 日 · 上午」仍是 11px（≤480px 分支写死）、心跳条的女主名 10px / 心形 9px（v3.5.209 压成一排徽章时写死）、历史与回响两个筛选按钮还是浏览器默认 13.3px（内联 style 只写了 `font-family`）。日期与时段是剧本分支判断的唯一依据（大量节点按「第几日·上午/傍晚/深夜」走不同支线），心跳条要传达的就是「谁的好感」——等于把最该读的字留在最小号。现 CSS 7 处 + `panels.js` 3 处统一 `calc(Npx * var(--ui-scale,1))`；100% 档数值与旧版完全一致（11/10/9），130% 实测 14.3 / 13 / 11.7 / 16.9px，320×480 下日期条 140×29 两行、心跳条三列各 92 总宽 310 不溢出、日期条底 91 与心跳条顶 92 不重叠；defects 新增 **1ai**。装饰与符号（标题页版本号、英文副标题、`▼`、`✕`）按口径不跟随。详见 [docs/20261222-0650-HUD字号不跟随界面字号-v3.5.242-Doubao.md](docs/20261222-0650-HUD字号不跟随界面字号-v3.5.242-Doubao.md)。

**v3.5.241**：整局试玩的「兜底」也留证——`careful` 画像整局 413 步里 45 个玩法真完成、39 个兜底，兜底原本只 +1 计数，看不出是「脚本不会拖拽/滑动」还是「玩法真卡住」。现 `playMinigame` 失败时把当时的浮层名单记进 `stats.fbLayers`（上限 40，只记录不判红），汇总行后打印「兜底浮层（已收尾）」，原来只对快通画像打印的提示改为全画像生效。定性结果：39 条名单横跨 constellation / dreamweave / tarot / spectrum / puzzle / flag / dice 等**几乎所有玩法类型**，不是少数反复出现 → 脚本策略不足，不是玩法卡死，产品零改动。详见 [docs/20261222-0650-兜底39次定性为脚本策略不足-v3.5.241-Doubao.md](docs/20261222-0650-兜底39次定性为脚本策略不足-v3.5.241-Doubao.md)。

**v3.5.240**：修「桌面窗口不高不矮时玩法底部按钮点不到」——1366×768 笔记本去掉浏览器 UI 后视口约 620px、Windows 125% 缩放在同一区间，weave / mirror / flag 层内容 630 / 630 / 638px，而「浮层可滚」只写在 `@media (max-height:600px)` 里（v3.5.193/194/196 的窄高屏遗产）：`overflow-y` 仍是 `visible`，底部「确认」整块落在屏外、鼠标滚轮与触摸都滚不动，玩家只能「跳过这个玩法」，这个玩法等于永远做不完（jigsaw 视碎片配置有时溢 31px）。现由 `createShell` 实测 `scrollHeight - clientHeight`，溢出 >2px 且仍 `visible` 时补内联滚动与顶对齐（flex 居中在溢出时会把顶部一起切掉），溢出消失即撤掉，并随 resize / orientationchange / 层内子节点增删重测（60ms 节流 + rAF）。1440×900 与 1024×768 实测 0 个玩法层触发，320×480 仍走 CSS 窄高屏分支不被重复接管；defects 新增 **1ah**。详见 [docs/20261222-0625-桌面窗口高度盲区玩法按钮点不到-v3.5.240-Doubao.md](docs/20261222-0625-桌面窗口高度盲区玩法按钮点不到-v3.5.240-Doubao.md)。

**v3.5.239**：玩法说明栏接中文避头尾禁则——`v3.5.219` 的 `kinsokuText` 只覆盖对白（打字机 / 历史），说明栏仍是 `escapeHtml` 原样输出；320×480 @130% 实测 180 条说明里有 1 条破折号落行首（doodle 目标「随便画，画完点「完成」——它会读你的情绪。」）。现在 `engine.js` 把 `kinsokuText` 导出为 `window.__sakuraKinsokuText`，`gamekit` 渲染 `gh-row` 时取用（取不到退回原文），实测四档行首违规 0。详见 [docs/20261222-0536-发布记录-v3.5.239-说明栏禁则-Doubao.md](docs/20261222-0536-发布记录-v3.5.239-说明栏禁则-Doubao.md)。

**v3.5.238**：修「玩法浮层转屏后阅读位置被夹到底部」——320×480 把 wall 卡滚到 50%（389/778），切横屏后卡片可滚高度只剩 354，浏览器把 scrollTop 夹到 100%，玩家看到的是底部「确认张贴」、容易误提交；转回竖屏又停在 100%。`createShell` 现在捕获阶段按比例记录层内滚动容器，resize / orientationchange 后等两帧还原（尺寸变化 700ms 内屏蔽记录，否则浏览器夹紧补发的 scroll 会把比例覆盖成 100%）。实测 wall / proofread / postcard 三个玩法 50% → 横屏 → 回竖屏均保持 50%。同版合并 `GAME_CHANGELOG` 里重复的两条 3.5.237、清理 engine.js 头注释错乱片段；测试脚本新增 `PLAY_INSECURE=1`（自签证书环境跑线上冒烟用）。详见 [docs/20261222-0444-发布记录-v3.5.238-转屏阅读位置-Doubao.md](docs/20261222-0444-发布记录-v3.5.238-转屏阅读位置-Doubao.md)。

**v3.5.237**：修「数据统计分母恒 0、流程图整页空白」——`panels.js` 闭包里的 `SCRIPT` 是 main bundle 的空占位（`Object.create(null)`），剧本懒加载后换的是 main 作用域变量与 `window.SCRIPT`，面板层一直看空壳：统计显示「剧情进度 2 / 0」、流程图 8 组节点列表全空。改为每次渲染 `getScript()` 重取，实测 **2 / 637**、流程图 66 个节点。同版补齐 CG 图鉴 / 统计 / 流程图 / 结局图鉴内部字号跟随界面字号（`.cg-title` 14、`.cg-heroine` 11、锁定占位 28、`.flow-group-title` 15、`.flow-node` 12 + 34 处内联 font-size），130% 下五面板零横向溢出。**v3.5.236**：教程层在矮屏 + 大字号下不再卡死——首次欢迎层原 flex 普通 center、`overflow:visible`，320×480 @130% 教程卡高 612px > 视口 480px：顶部切 66px、「开始故事」按钮整块落到屏外且层不可滚，新玩家第一屏就点不动；现层改 `safe center` + `overflow-y:auto`，卡片 `max-height:calc(90vh - 8px)` 内部可滚，按钮 sticky 吸底。四档（320/390 × 100%/130%）实测卡片不越界、按钮在屏内可点、点击后层正常移除。**v3.5.235**：结局屏在矮屏 + 大字号下不再被裁——`.screen` 是 flex 居中，内容高于视口时普通 center 会把首尾同时切掉（320×480 @130% 实测内容 497px > 视口 480px、box top=-9px，「GOOD ENDING」顶部被削）；改 `justify/align: safe center` + 容器 `overflow-y:auto`，并给矮屏（高≤560）/窄屏（宽≤340）收窄留白与标题/正文间距。320×480 @130% 实测 box 7~473（修前 -9~489），390×844 不变，末按钮均可点。**v3.5.234**：历史 / 设置 / 面板默认正文跟随界面字号——历史说话人 13px 与正文 15px、设置行标签 16 / 下拉 14 / 音效试听 13、以及 `#overlay-body` 的默认正文（关键词条目、CG 与统计说明）在 130% 下全不动；现统一 `calc(Npx * var(--ui-scale, 1))`。坑：按钮不继承父级字号、走浏览器 UA 默认 13.3px，必须显式声明（`.config-data-actions button`）。320/390 两档 6 处全跟随、7 个面板 130% 下零横向溢出（defects 1ac）。**v3.5.233**：结局屏 / 教程层 / 存档槽跟随界面字号——结局类型 14px、标题 42px、正文 17px、按钮 15px，首次教程层 22/15/kbd 13/确定 16，存档槽标题 16 / 副信息 12 / 槽内按钮 12，共 9 处写死；130% 下对白 22.1px 而结局正文仍 17px，结局屏是每次通关都要读的长文、教程是新玩家第一屏。现统一 `calc(Npx * var(--ui-scale, 1))`，320/390 两档放大后无横向溢出，存档面板与教程卡片靠自身滚动/换行兜底（defects 1ab）。**v3.5.232**：玩法内「玩家必读」小字跟随界面字号——气味记忆卡描述（「焦糖似的，发苦」「尖锐，发凉」是选卡唯一依据）、灯笼「目标顺序：灯3 → 灯1 → 灯4 → 灯2」、折纸/香水/拼图动作说明、时光胶囊计数、后日谈 timeline/triage/wall/proofread 卡面 `<small>` 上下文，共 12 处原写死 11~12px；130% 下对白 22.1px、说明栏 16px 而线索仍 11px，等于把玩法线索藏起来。现统一 `calc(Npx * var(--ui-scale, 1))`；图形内标注（SVG 坐标轴、星图星名、光绘绝对定位标签）放大影响对齐，单列评估未动（defects 1aa）。**v3.5.231**：回声（回响）两条真缺陷——①没产出也弹：`d3_evening` 声明 echo 引用「敢」，产出点只有图书馆涂鸦「用力」分支，旧代码只判 `node.echo` 就无条件弹，没走过那条分支的玩家半夜也会看到「你曾经说过：敢」，被迫作答还写进回响记录；现在先查 `Saves.isEchoSaved`，没产出按普通节点推进（快进也当纯文本连跳）。②样式在按需表里：回声 / 气味闪回 / 时光胶囊投递三块**剧情浮层**的规则原在按需加载的 `css/games.css`，没进过玩法的会话（读档直达、刷新恢复）拿到的是 `position:static` 裸块，被 `.bg-scene` 整块压住、选项点不动、节点卡死；现迁入首屏 `css/style.css`（含窄屏覆盖），触屏选项补 `min-height:40px`（defects 1z）。**v3.5.230**：两个玩法整块点不动——①「你为什么不回信？」这一层没有层规则（static/无 z-index），被背景 `.bg-scene`(z-index:1) 整块压住，任何分辨率都点不动，只能等 8 秒走默认「沉默」；②触觉玩法整身立绘图比 60vh 阶段框高、上下溢出，热区跟着框漂出屏幕、「（你收回手。）」被图盖住或挤出视口。现补层规则 + 框随图走 + 退出键吸底，四档真实点击全通（defects 1x/1y）。**v3.5.229**：玩法说明模态卡片转屏后仍居中——`.gh-modal` 的定位整块写在 `@media(max-width:480px)` 内，320 首次弹出后转屏到 844×390 时媒体查询失效，卡片变成左上角 322px 小卡、而全屏遮罩仍在（灰幕上浮着一个小框）；定位提到媒体查询外后三次测量均居中、遮罩恒等于视口（defects 1w）。**v3.5.228**：选项与说话人名牌也跟随「界面字号」——原先 `.choice-btn` 19px（窄屏覆盖 17px）、`#speaker` 18px 写死，130% 下正文 22.1px 而选项仍 17px、名牌仍 18px（同一屏两套字号）；改后选项 22.1 / 名牌 23.4，单块裁字 0、四项仍全在屏内（defects 1v）。**v3.5.227**：玩法说明栏（88 个玩法共用）字号跟随「界面字号」——原先写死 12px（跳过键 11.5、媒体查询里还有一处 12.5 覆盖），130% 下只有对白变大、最需要放大的玩法说明一动不动；现在四处全部 `calc(Npx * var(--ui-scale,1))`，130% 实测 12.5→16.3px，卡片仍在屏内且跳过键可滚到（defects 1u）。**v3.5.226**：窄屏首次进入玩法时，说明栏改成显式模态——320×480 上原来是 250×230（占 37% 屏）的浮卡贴左上角，压住 spectrum 的横轴/纵轴标签，而且那片区域点上去是死区（拖动平面左上三分之一收不到触摸，像「点不动」）；现在首次 = 半透明遮罩 + 居中卡片 + 「知道了」，收起后只剩一行 44px 胶囊，容器 `pointer-events:none` 让触摸穿透、只有按钮吃（desktop 不变；defects 1t）。**v3.5.225**：展开「⋯」抽屉时连日期条一起收起（半透明面板底下不再透出「第 N 日」糊字），并修 `expanded` 状态残留——点过「⋯」再回标题开新档，一进游戏顶栏就是三行抽屉（160px vs 折叠 60px）；现在返回标题/结局屏/新局三处都清（defects 1s）。**v3.5.224**：玩法浮层打开时顶栏真的让位，含不支持 `:has()` 的旧引擎降级（Safari <15.4 / Firefox <121 实测 `CSS.supports('selector(:has(*))')` 为 false，原先顶栏 `opacity 1` 会压住玩法说明；现 body 挂 `game-layer-open` + CSS 两条独立规则，选择器列表里有一个无效不再连坐；defects 1r）。**v3.5.223**：窄屏展开顶栏不挤压（手机点「⋯」后 44×44 换行，收件箱不再跑出屏幕；defects 1q）。**v3.5.222**：转屏后阅读位置按比例还原（竖屏 63% → 横屏 → 回竖屏仍在 63%，不再被往回甩；defects 1p）。**v3.5.221**：转屏后下翻提示重算（竖屏 4/6 → 横屏 ▼ → 回竖屏仍显示 ▼ 的失真已修；defects 1o）。**v3.5.220**：没有存档时标题页的「继续游戏」弱化（半透明 + 虚线边 + 说明），新玩家不会先点进「没有可继续的存档」。**v3.5.219**：中文避头尾禁则——破折号「——」不再孤零零落到行首（320 档 29→0、390 档 15→0、844 档 9→0；CSS `line-break:strict` 对全角破折号无效，改渲染层插 U+2060）。**v3.5.218**：自由回信不再被手机键盘盖住。**v3.5.217**：班主任补上立绘。**v3.5.216**：637 节点全量渲染巡逻 + 负向自检。`npm test` 169/169、defects 61/62（1 项离线 SW 环境跳过）、render-sweep 637×2 全绿；v3.5.225 ~ v3.5.237 均已线上核对（五产物 sha256 MATCH、health 版本一致、线上实测 PASS、整局冒烟 1/1）。

- **下一步**：长会话（>20 分钟）内存/层泄漏收尾；`games.css` 670 处写死字号只按「玩家必读」逐屏评估，不做全量替换；剧情节点浮层样式归属自查（已扫 11 个类名归零，新增浮层需过一遍）。
- **长期挂起（等口径）**：双击翻到底、溢出时对话框临时加高、立绘头宽归一、free 回信默认回复提示。


## 历史版本流水（v3.5.237 之前，按时间倒序）

**v3.4.84（2026-12-02 19:45 上线）**：**首屏降并发 + 4/6/8 A/B**——
CSS 全量内联，JS 合成 `vendor.bundle.js` + `app.bundle.js`，首屏关键请求 **13 → 3**
（HTML + vendor + app；另有 1 个延后字体，总网络 **4**，≤5），`maxParallel=4` 已写进
`js/build-manifest.json` 与 `<meta name="gayme-max-parallel">`。
4/6/8 各 5 轮 A/B：4 的单请求 P95 **17708.6ms**、Max **23257.1ms**，为三种里最低；
6/8 的尾延迟更差，因此按单请求尾延迟锁 4。冷启 5 次（4G 1.6Mbps/RTT150）
`18174 / 32531 / 23431 / 23950 / 30380ms`，**P50 23950ms、P95 32101ms，未达到 4.5s/5.2s**。
同 URL 串行 5 次也出现 12.6–30.9s 单请求，并行 39–47s，说明并发不是唯一根因，
平台边缘/测试机出口的单响应体速率是主因；把多个大文件合并成 app 607KB（gzip 169KB）
反而把“大响应体”做成新尾延迟。
17 组回归 exit 0、`npm test` **77/77**、`verify_release.sh` **20/20**、live-check **6/6**；
`/VERSION=3.4.84`、`/api/health` 3.4.84/database ok、`sw.js=sakura-v3.4.84`。详见
[v3.4.84 专项](docs/20261202-2021-v3.4.84-首屏降并发AB-Doubao.md)、
[当前开发进度](docs/20261202-2021-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261202-2021-下一步待实现-Doubao.md)。


**v3.4.83（2026-12-02 19:06 上线）**：**首访冷启动定位 + 内容指纹**——
确认 `script.js 7461ms` 不是体积或 h2 复用缺失；原样本受 VM 出口代理污染，直连后失败轮在
DNS/TCP/TLS/TTFB 正常时仍出现整条连接被拖住（1KB 小文件也 5.98s）。
已加 22 个 js/css 内容指纹 `?v=3.4.83-68a86434`、关键三件 preload、SW 注册挪到 load 后；
4G 冷连接两组复测 P95 **9349ms / 9574ms**，**未达到 5.2s**，按约束不写成通过。
15 组硬约束回归全绿（含 2 组补充共 17 组 exit 0）、`npm test` **77/77**；线上 `verify_release.sh` **20/20**、
live-check **6/6**；`/VERSION=3.4.83`、`sw.js=sakura-v3.4.83`。详见
[v3.4.83 专项](docs/20261202-1838-v3.4.83-首访冷启动与内容指纹-Doubao.md)、
[当前开发进度](docs/20261202-1915-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261202-1915-下一步待实现-Doubao.md)。

**v3.4.82（2026-12-02 18:06 上线）**：**首屏玩法按需加载**——
`js/games/lazy-loader.js` 为 8 个模块 / 89 个类型注册占位 handler，进入玩法节点才 `import()`；
`index.html` 不再首屏加载 8 个 `js/games/*.js` 与 `css/games.css`，SW 仍预缓存全部按需 chunk，
断网连切三玩法 **3/3** 可玩（SW 接管 2152ms）。
同口径首屏 JS 传输 **344.2KB → 243.7KB**（-100.5KB，-29.2%），JS/CSS 请求 **21 → 13**；
线上实测 JS **245.1KB**、总传输 257.3KB、13 请求。
4G 稳定组 5 次 P50 **3840ms** / P95 **4442ms**、后台 30s **5ms**，达到 4.5s / 5.2s / 2s 目标；
部署后首组冷启动 P95 **8519ms**（run1 9537ms）已保留，最慢为 `script.js` / `game-help.js` / `gamekit.js`，
不把稳定组通过写成任何首访都稳定。15 组核心回归全绿、`npm test` **77/77**、441 节点 0 坏节点；
线上 `verify_release.sh` **20/20**、live-check **6/6**。详见
[v3.4.82 记录](docs/20261202-1809-v3.4.82-首屏按需加载与4G-P95-Doubao.md)、
[当前开发进度](docs/20261202-1809-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261202-1809-下一步待实现-Doubao.md)。

**v3.4.81（2026-12-02 17:12 上线）**：**旧档门禁 + SW 稍后 + 4G/后台联合复跑**——
四份历史旧档夹具接入 `npm test`，每个版本一个用例，`npm test` **72 → 76**；
任一版本断档、丢变量/flags/循环数、缺失 settings 未回落默认值都会红。
SW 更新条显示目标版本号并加「稍后」；连续两次发布 **12/12**，检测 **878ms / 865ms**，
点稍后不自动刷新、重新打开能进新版，旧核心缓存清理正确。
新增 `qa-results/4g-background-check.mjs`：固定 1.6Mbps/RTT150、后台 30s；
本地 4G P50 **2721ms**、线上 3 次 **4902ms**，后台恢复 **6ms**，阈值 5500/2000 均通过。
本地 15 组回归全部退出 0；线上 `verify_release.sh` **20/20**、live-check **6/6**。详见
[v3.4.81 记录](docs/20261202-1647-v3.4.81-旧档门禁与SW稍后-4G后台-Doubao.md)、
[当前开发进度](docs/20261202-1647-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261202-1647-下一步待实现-Doubao.md)。

**v3.4.80（2026-12-02 16:03 上线）**：**旧档兼容 + SW 更新提示 + 4G 首屏**——
用 v3.4.70/73/76/78 的真实历史代码各造一份旧档，在 3.4.80 下继续游戏与槽位读档
**4/4 版本、28/28 断言**通过，旧档不丢进度，未发现需要迁移的字段。
SW 更新改为常驻「有新版本，刷新后生效」+ 刷新按钮，`updatefound`/`controllerchange`
双通道，回前台补探；同 origin 连续两次发布 **8/8**，检测 **362ms / 366ms**，旧缓存清理正确。
4G 1.6Mbps / RTT150：线上 3.4.80 复测 **4.46s**（5 次 P50），未超过 8 秒，不启用额外内联；
部署前 3.4.79 为 4.69s，9.53s 是本地 Python 未压缩导致的假超。线上 `verify_release.sh`
**20/20**、live-check **6/6**。详见
[v3.4.80 记录](docs/20261202-1544-v3.4.80-存档兼容与SW更新-Doubao.md)、
[当前开发进度](docs/20261202-1544-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261202-1544-下一步待实现-Doubao.md)。

**v3.4.79（2026-12-02 15:04 上线）**：**弱网/后台近似验收 + Android dry-run + 解锁操作卡**——
新增 CDP 弱网/后台脚本，在 4G、离线、真实后台 5 分钟下验证存档、音频恢复与续玩；
`scripts/android-acceptance.sh` 支持不依赖 adb/设备的 `--dry-run`，非法参数统一退出 4；
iPhone 18 Pro 单页操作卡写入 docs 并由 README 指向。产品侧只补 `visibilitychange`
回前台音频恢复，不改玩法、剧情、数值。
**本地结果**：CDP 近似 **6/6 PASS**（4G 冷启动 4568ms、全流程 9678ms；后台前后存档均
`prologue_1`；强制暂停 BGM 后回前台 `play 1→2`；4G 续玩到 `prologue_1`；离线冷启动
到 `prologue_1`，SW 缓存 `sakura-v3.4.79`）；Android dry-run 退出 **0**，8 项 `NOT_RUN`；
`npm test` 72/72、settings 11/11、账号 36/36、云端 7/7，其余浏览器套件全绿。
**边界**：iPhone 仍锁屏，11 项 0/11；Android 真机 8 项 0/8（云主机无 KVM、adb offline），
不再耗模拟器。详见 [v3.4.79 记录](docs/20261202-1504-v3.4.79-弱网后台与Android-dry-run-Doubao.md)、
[当前开发进度](docs/20261202-1504-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261202-1504-下一步待实现-Doubao.md)、
[3 分钟必做](docs/20261202-1247-解锁后3分钟必做-Doubao.md)。

**v3.4.78（2026-11-30 上线；12-02 12:50 复核，不升版本）**：**GPU 降级回归固化**——
CI 固定用 SwiftShader 启动，断言 renderer 命中 `WEAK_GPU_PATTERNS`、判弱并自动加
`no-blur`；perf 回归新增 4× CPU 帧时间采样，记录 median/p95 并校验阈值契约。
**线上确认**：`/VERSION=3.4.78`、`/api/health` version 3.4.78 / database ok、
SW `sakura-v3.4.78`、标题页 `v3.4.78 · Demo`、headless SwiftShader 判弱且 `no-blur=true`；
上线时间 **2026-11-30 17:46:58 CST**，自检 20/20。
**12-02 不依赖解锁的收尾**：屏幕矩阵 **5/5 PASS**（375×667、390×844、430×932、
768×1024 竖屏 + 844×390 横屏，全部到 `prologue_1`，横向溢出 0px、控制台错误 0）；
Lighthouse 13.6.0 mobile **性能 0.79 / 可访问性 1.00 / 最佳实践 1.00**，PWA 分类用
11.7.1 补测 **1.00**（13 已移除 PWA，不混写）；PWA **可安装、离线可开局到
`prologue_1`**（离线音频/字体有 12 条 `ERR_INTERNET_DISCONNECTED` 噪声，不宣称音频全可用）。
iPhone 仍锁屏，iOS 11 项 **0/11**；`scripts/ios-acceptance.sh` 就绪但实测 BLOCKED。
Android SDK/AVD 已装，模拟器在无 KVM 的云主机上启动与 adb 状态见专项文档；报告会标
「Android 模拟器，非真机」，不冒充真机。无产品代码缺陷，未升 3.4.79。详见
[四项收尾](docs/20261202-1250-不依赖解锁的四项收尾-Doubao.md)、
[当前开发进度](docs/20261202-1250-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261202-1250-下一步待实现-Doubao.md)、
[3 分钟必做](docs/20261202-1247-解锁后3分钟必做-Doubao.md)。

**v3.4.77（2026-11-30）**：**8 核 + 弱 GPU 自适应降级**——低配判定新增 GPU 能力探测：
先看 WebGL renderer / unmasked renderer 黑名单（SwiftShader、llvmpipe、老 Mali/Adreno、
老 Intel 核显等），名称没命中再用 600ms 帧时间采样兜底（中位数 >22ms 判弱）。
命中后与低配一样自动关界面模糊；设置仍是三态，不加新开关，手动“始终开启”可覆盖。
`npm test` 72/72、settings 10/10、浏览器回归（双内核/五画像/双视口）全绿、账号 36/36、P1 15/15、安全 14/14、
兼容 4/4、PWA 更新通过。缓存换代 `sakura-v3.4.77`。
详见 [v3.4.77 记录](docs/20261130-1156-v3.4.77-弱GPU自适应降级-Doubao.md)、
[当前开发进度](docs/20261130-1156-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261130-1156-下一步待实现-Doubao.md)。

**v3.4.76（2026-11-30）**：**低配自动关模糊 + 设置三态**——`blurAuto` 默认开启，
4 核/4GB 及以下自动给 `<body>` 加 `no-blur`；「界面模糊」改为自动 / 始终开启 / 始终关闭，
手动选择即覆盖自动降级并持久化。`npm test` 72/72、settings 7/7、浏览器 14/14、
账号 36/36、安全 14/14、兼容 4/4、PWA 更新通过。缓存换代 `sakura-v3.4.76`。
详见 [v3.4.76 记录](docs/20261130-0926-v3.4.76-低配自动关模糊-Doubao.md)、
[当前开发进度](docs/20261130-0926-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261130-0926-下一步待实现-Doubao.md)。

**v3.4.75（2026-11-29）**：**键盘选项导航修复**——真实键盘焦点落在选项按钮上时，
全局 keydown 把 `<button>` 当输入控件直接 return，方向键移焦与 1-9 快选全部失效；
改为只对 `#choices` 内放行，菜单按钮仍走原生激活。新增 P1 实测脚本 15 项
（键盘/无障碍树/减少动效/存档导入导出/多标签）。`npm test` 72/72、语法 1/1、e2e 双内核、
mobile/defects/persistence/graph 全过。缓存换代 `sakura-v3.4.75`。
详见 [v3.4.75 修复记录](docs/20261129-1845-v3.4.75-键盘选项导航修复-Doubao.md)、
[P0 兼容安全与长时测试](docs/20261129-1604-P0兼容安全与长时测试-Doubao.md)、
[当前开发进度](docs/20261129-1845-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261129-1845-下一步待实现-Doubao.md)。

**v3.4.73（2026-11-29）**：**16 张美术全量重制**——11 张 CG（1600×960）+ 5 张立绘（高 1536，透明底）全部换新；
风格沿用旧版（CG 日系水彩 / 轻小说，立绘赛璐璐 + 柔和半厚涂），构图以旧版为基准，差分 0、不新增配套素材。
只用用户提供的智谱 Key（免费 `cogview-3-flash`；`glm-image` / `cogview-4` 余额不足不可用）；
LaMa ONNX 修掉右下角「AI生成」底板，`rembg` 抠立绘并把水印区 alpha 归零。
CG/立绘 URL 加 `?v=3.4.73`，页面媒体缓存仓升 v2；素材体积 CG 2.1 MB + 立绘 440 KB。
离线媒体缓存键统一去掉 `?v=`，预热 URL 与页面 URL 一致，避免断网命中不了。
`npm test` 71/71、语法 1/1、账号 36/36、部署流程 20 项、备份 6、降权 6、nginx 9、版本自检 6、心跳统计 3 全过；
浏览器 14 套均已通过：第二轮前 8 套通过，剩余 6 套补跑全过（persistence 1、offline 1、settings 6、perf 1、account:e2e 1、cloud 7）；分两段执行，不是单进程一次性跑完。
已知不足：`cg_sportsmeet` 仍全身短裙、`cg_meet_sunian` 画室近景、`cg_festival` 左侧诗雨头发偏长且少了蓝丝带，`cg_meet_xiazhi` 改为广角全身；
逐张说明见 [v3.4.73 美术重制记录](docs/20261129-1115-v3.4.73-16张美术重制-Doubao.md)。
详见 [当前开发进度](docs/20261129-1115-当前开发进度-Doubao.md)、
[下一步规划](docs/20261129-1332-下一步规划-Doubao.md)。

**v3.4.72（2026-11-29）**：**心跳文件长期开销可观测化**——`deploy.phase.beat` 增第三列「本轮写入次数」，
与心跳在同一次原子替换中写入，不新增心跳文件写；心跳启动后 `phase()` 不再并发刷新，避免覆盖计数。
每轮退出在部署日志写「本轮心跳写入 N 次（间隔 S 秒）；阶段 X」；新增 `tools/heartbeat_stats.sh`
汇总运行轮数、done 轮数、总写入、平均与单轮最大。默认心跳间隔仍 5 秒，未在数据不足时调整。
`npm test` 71/71、语法 1/1、账号 36/36、部署流程 19 个情形、备份 6、降权 6、nginx 9、版本自检 6、
心跳统计 3 全过；浏览器 14 个套件第六次全过（设置 6 项、云存档 7 项、五画像 5 个全部到结局，控制台错误 0）。
线上 `20:15:03`（盒内 UTC）`016e0e0→638ba11 v3.4.72`，`01:15:25` 文档提交 `afc7ac4` 自动部署成功；公网 `/VERSION` 与 `/api/health` 均为 3.4.72；
账号容器仍为 `10001:10001`，`--check` 全过；版本自检 20 项全过。新脚本截至 `2026-11-29 01:21:02`（盒内 UTC）98 轮（80 空闲 + 16 成功部署）
共写 158 次（平均 1.6 次、成功部署平均 4.2 次、最大 49 次）；98 行统计日志 7793 字节，约 36KB/天（按 303 分钟 98 轮折算约 466 轮/天，480 轮上限约 38KB/天）；
注意 `00:12–00:24` 因 `box_service_watchdog.sh` 占用 cron 缺少 3 个节拍，3 分钟是上限、不是保证；`01:03` 一次账号健康探测被客户端断开（代理 499，账号 200/3.2 秒）后恢复，未复发；
`01:10` 一次文档部署耗时约 4 分 21 秒、写入 49 次，已确认主要是站点同步约 187 秒，慢因未复现；`01:15` 下一次部署仅 5 次/23 秒；
根分区 76%、`/data` 36%，无告警/IO 错误。长期 1–2 天观察尚未满足，结论待继续积累。
详见 [v3.4.72 版本记录](docs/20261129-0455-v3.4.72-心跳文件长期开销-Doubao.md)、
[当前开发进度](docs/20261129-0455-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261129-0455-下一步待实现-Doubao.md)、
[16 张美术待拍板清单](docs/20261129-0637-16张美术待拍板清单-Doubao.md)。

**v3.4.71（2026-11-29）**：**账号容器降权**——`sakura-account` 从 root 改为专用
`10001:10001` 运行，数据库、WAL、备份目录一并交给该 UID；容器去掉全部 capability 并禁止提权。
新增 `tools/box_account_harden.sh`（`--check` / `--apply`，先备份、旧容器保留、健康失败自动回滚）
与 6 情形离线测试，已进 CI。`npm test` 71/71、语法 1/1、账号 36/36、nginx 9 情形、版本自检
6 情形、部署流程 18 情形、备份 6 情形、降权 6 情形全过。没有玩法与剧情改动。迁移前线上
`users=0`；详见
[v3.4.71 版本记录](docs/20261129-0258-v3.4.71-账号容器降权-Doubao.md)、
[当前开发进度](docs/20261129-0258-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261129-0258-下一步待实现-Doubao.md)。
线上已部署：`19:03:04 1106d22→b9e0fe6`、`19:06:04 b9e0fe6→2cae61f`、
`19:30:04 2cae61f→4bced22`（盒内 UTC），
迁移后容器 `10001:10001`、`CapDrop=[ALL]`、`no-new-privileges:true`；`--check` 返回 0，
公网 `/VERSION` 与 `/api/health` 均为 3.4.71，版本自检 20 项全过；迁移后备份与恢复演练也都成功。
浏览器 E2E 25/25 通过（含 Chromium/Firefox 双内核与五画像试玩）。

**v3.4.70（2026-11-29）**：**阶段心跳与命令级进度**——`deploy.phase` 扩为四列（锁开始时间、
命令开始时间、阶段、具体命令），细分到 `rsync 站点文件`、`docker restart sakura-account`、
`等待账号 /api/health 就绪` 等；拿锁后每 5 秒刷新 `deploy.phase.beat`。锁超时告警同时给出
「阶段 › 命令」与心跳状态（已停止 N 秒 / 未读到本轮心跳），能区分「命令慢」与「进程卡死」。
部署流程测试从 15 类扩到 18 类，新增慢备份、慢同步、慢健康与心跳停止断言。`npm test` 71/71、
语法、账号 36/36、nginx 9 情形、版本自检 6 情形、部署流程 18 情形、备份脚本 6 情形全过。
没有玩法与剧情改动。详见
[v3.4.70 版本记录](docs/20261129-0154-v3.4.70-阶段心跳与命令级进度-Doubao.md)、
[当前开发进度](docs/20261129-0154-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261129-0154-下一步待实现-Doubao.md)。

**v3.4.69（2026-11-29）**：**部署阶段进度**——部署进入拉取、备份、同步、重启、健康检查、
自检、回滚等阶段时写 `deploy.phase`；锁超时告警能直接指出停在哪个阶段、停留多久，并用锁开始
时间排除上一轮残留。测试情形 14 覆盖有效阶段，情形 15 覆盖残留不误读。`npm test` 71/71、语法、
账号 36/36、nginx 9 情形、版本自检 6 情形、部署流程 15 情形、备份脚本 6 情形全过。
没有玩法与剧情改动。详见
[v3.4.69 版本记录](docs/20261129-0051-v3.4.69-部署阶段进度-Doubao.md)、
[当前开发进度](docs/20261129-0051-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261129-0051-下一步待实现-Doubao.md)。

**v3.4.68（2026-11-29）**：**锁超时告警**——部署锁持有超过 10 分钟时，下一轮拿不到锁的运行
推一次「部署告警」，同一段持锁只推一次，恢复拿锁后清标记。阈值来自实测：17 轮部署从 cron
启动到成功最短 2 秒、中位 3 秒、最长 11 秒，端到端最长约 13 秒，10 分钟留足余量。
部署流程测试新增情形 14。`npm test` 71/71、语法、账号 36/36、nginx 9 情形、版本自检 6 情形、
部署流程 14 情形、备份脚本 6 情形全过。没有玩法与剧情改动。详见
[v3.4.68 版本记录](docs/20261129-0016-v3.4.68-锁超时告警-Doubao.md)、
[当前开发进度](docs/20261129-0016-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261129-0016-下一步待实现-Doubao.md)。

**v3.4.67（2026-11-28）**：**部署并发锁**——cron 每 3 分钟拉起一次，而一次部署（拉取、备份、
同步、重启、自检）可能超过 3 分钟；本版加 `flock`，同一时刻只允许一个实例，拿不到锁的那轮
直接跳过并记一行日志，不再出现两边同时 rsync、重复重启、争抢失败记录。部署流程测试新增情形 13；
备份测试改用假 `df`，不再受本机磁盘占用影响，并补 80% 阈值告警情形。`npm test` 71/71、语法、
账号 36/36、nginx 9 情形、版本自检 6 情形、部署流程 13 情形、备份脚本 6 情形全过。
没有玩法与剧情改动。详见
[v3.4.67 版本记录](docs/20261128-2351-v3.4.67-部署并发锁-Doubao.md)、
[当前开发进度](docs/20261128-2351-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-2351-下一步待实现-Doubao.md)。

**v3.4.66（2026-11-28）**：**公网探针**——空闲巡检每 30 分钟核对公网 `/VERSION` 与本机一致，
补上盒内检查看不到的 DNS、域名与边缘缓存问题；不一致推「运行告警」，恢复后推「运行恢复」。
修复「未到探测间隔时把已有公网告警误判为恢复」的边界。`npm test` 71/71、语法、账号 36/36、
nginx 9 情形、部署流程与备份测试全过。没有玩法与剧情改动。详见
[v3.4.66 版本记录](docs/20261128-2316-v3.4.66-公网探针-Doubao.md)、
[当前开发进度](docs/20261128-2316-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-2316-下一步待实现-Doubao.md)。

**v3.4.65（2026-11-28）**：**备份脚本离线测试**——新增 `tools/test_box_backup.sh`，用假
docker/curl/crontab 覆盖演练成功、没有备份、临时实例起不来、健康检查不过、计划任务安装与幂等；
缺备份与实例启动失败改为写告警日志，CI 增加对应步骤。`npm test` 71/71、语法、账号 36/36、
nginx 9 情形、部署流程测试全过。没有玩法与剧情改动。详见
[v3.4.65 版本记录](docs/20261128-2304-v3.4.65-备份脚本测试-Doubao.md)、
[当前开发进度](docs/20261128-2304-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-2304-下一步待实现-Doubao.md)。

**v3.4.64（2026-11-28）**：**每周自动恢复演练**——`box_backup.sh` 的 `--verify` 此前从未被调度；
本版新增 `--verify-only`，计划任务改成每日 03:30 备份、每周日 04:10 把最新备份恢复到临时实例，
校验健康检查与 `users` / `saves` 表可读，失败写告警日志。备份脚本告警文案只保留关键信息。
`npm test` 71/71、语法、账号 36/36、nginx 9 情形、部署流程测试全过。没有玩法与剧情改动。详见
[v3.4.64 版本记录](docs/20261128-2252-v3.4.64-每周恢复演练-Doubao.md)、
[当前开发进度](docs/20261128-2252-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-2252-下一步待实现-Doubao.md)。

**v3.4.63（2026-11-28）**：**空闲运行巡检**——盒子 cron 在没有新提交时也检查 8090 首页、账号
`/api/health` 的 database 与 2096 证书剩余天数；异常写「运行告警」日志，恢复后清标记并写「运行恢复」。
同一故障只写一次；没有账号容器或 2096 未开 TLS 时跳过对应项，避免误报。
`npm test` 71/71、语法、账号 36/36、nginx 9 情形、部署流程测试全过。没有玩法与剧情改动。详见
[v3.4.63 版本记录](docs/20261128-2210-v3.4.63-空闲运行巡检-Doubao.md)、
[当前开发进度](docs/20261128-2210-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-2210-下一步待实现-Doubao.md)。

**v3.4.62（2026-11-28）**：**部署失败也告警**——拉取失败、部署前备份失败、健康检查失败回滚、
脚本自更新失败，四类原先只写日志的故障统一写「部署告警」日志；`alert_once` 按故障键去重，
同一故障只写一次，拉取恢复后清标记。离线流程测试补回滚告警、备份告警与同提交不重复记录断言。
`npm test` 71/71、语法、账号 36/36、nginx 9 情形、部署流程测试全过。没有玩法与剧情改动。详见
[v3.4.62 版本记录](docs/20261128-2140-v3.4.62-部署失败告警-Doubao.md)、
[当前开发进度](docs/20261128-2140-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-2140-下一步待实现-Doubao.md)。

**v3.4.61（2026-11-28）**：**告警日志转义修复**——用盒子已安装的部署脚本把自检地址指到
`127.0.0.1:9` 制造一次真实失败：日志正常，但旧告警通道返回 400，原因是失败文本里的
`name="gayme-account-api"` 未转义、手拼 JSON 被截断。改为 JSON 序列化，
并只保留前 3 条失败；离线测试补「载荷必须是合法 JSON、引号保留、只 3 条」断言。
`npm test` 71/71、语法、账号 36/36、nginx 9 情形、部署流程测试全过。没有玩法与剧情改动。详见
[v3.4.61 版本记录](docs/20261128-2100-v3.4.61-告警载荷修复-Doubao.md)、
[当前开发进度](docs/20261128-2100-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-2100-下一步待实现-Doubao.md)。

**v3.4.60（2026-11-28）**：**部署后自动自检**——盒子部署脚本在站点与账号健康检查通过后，再跑一次
公网自检（版本、`/api/health`、两站点防嵌入头、缓存仓、敏感目录）；失败不回滚（这些配置不在仓库里），
写日志并记录告警，每个新提交只记录一次。离线流程测试补了「自检通过」「自检失败只告警」两条。
`npm test` 71/71、语法、账号 36/36、nginx 9 情形、部署流程测试全过。没有玩法与剧情改动。详见
[v3.4.60 版本记录](docs/20261128-2038-v3.4.60-部署后自动自检与告警-Doubao.md)、
[当前开发进度](docs/20261128-2038-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-2038-下一步待实现-Doubao.md)。

**v3.4.59（2026-11-28）**：**版本自检脚本**——`tools/verify_release.sh` 一条命令核对站点与账号版本、
`/api/health`、防嵌入响应头、缓存仓版本、敏感目录是否 404；任何一项不一致直接非零退出，
不再靠手工 curl 两条地址（v3.4.57 的账号版本滞后就是手查漏看导致的）。脚本带 6 个离线情形测试，
已接入 CI。`npm test` 71/71、语法、账号接口 36/36、nginx 9 情形、部署脚本与自检测试全过。
没有玩法与剧情改动。详见
[v3.4.59 版本记录](docs/20261128-1045-v3.4.59-版本自检脚本-Doubao.md)、
[当前开发进度](docs/20261128-1045-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-1045-下一步待实现-Doubao.md)。

**v3.4.58（2026-11-28）**：**账号健康检查版本号实时读取**——v3.4.57 部署后核对发现站点已是 3.4.57、
`/api/health` 仍报 3.4.56：账号服务在模块加载时缓存了 `VERSION`，而部署脚本只在 `server/` 有变化时
才重启容器，纯版本号更新不会重启。现改为每次请求读一次小文件，以后纯版本号更新也能立刻报对。
`npm test` 71/71、语法通过、账号接口 36/36、nginx 补丁 9 个情形与部署脚本流程测试全过。
没有玩法与剧情改动。详见
[v3.4.58 版本记录](docs/20261128-0944-v3.4.58-账号版本号实时读取-Doubao.md)、
[当前开发进度](docs/20261128-0944-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-0944-下一步待实现-Doubao.md)。

**v3.4.57（2026-11-28）**：**防嵌入加固**——8090 与 2096 两个 nginx 站点都下发
`X-Frame-Options: SAMEORIGIN` 与 `Content-Security-Policy: frame-ancestors 'self'`，
游戏页面不能再被第三方站点用 iframe 套住做点击劫持。每个站点各建一份 `security_headers.conf`，
server 级与每个 `location` 各引入一次（location 自己写了 `add_header` 就不继承 server 级）。
本轮同时修掉工作区里 v3.4.57 半成品的四条问题：`changed_has` 未定义、测试预期与新逻辑冲突、
「配置没变只补文件」的分支被反向限制、新建安全头文件在 `nginx -t` 失败时无法回滚。
补丁工具离线测试扩到 9 个情形；`npm test` 71/71、语法通过、部署脚本流程测试全过。
没有玩法与剧情改动。详见
[v3.4.57 版本记录](docs/20261128-0937-v3.4.57-防嵌入加固-Doubao.md)、
[当前开发进度](docs/20261128-0937-当前开发进度-Doubao.md)、
[下一步待实现](docs/20261128-0937-下一步待实现-Doubao.md)。

**v3.4.56（2026-11-24）**：**持续集成与账号服务加固**——测试流水线从「只跑静态契约与语法」扩成全量
（16 套加 Firefox 内核，约 8 分钟），并用一次性分支验证过「改坏会变红」（补上了引擎回归红了四天没人发现的漏洞）；
新增契约保证 `package.json` 里每个测试脚本都出现在流水线里。账号服务加固七项：密码哈希改异步（一次校验不再让
其他玩家排队）、客户端地址只取可信代理写入的最后一项、未处理异常后退出由容器重启、数据库与备份文件权限 600、
孤儿审计记录随定期清理清掉、网页服务器不再回显版本号、隐私说明补上自动同步与历史版本。另新增仓库根目录
条目分类契约，nginx 补丁工具重写并配离线测试。没有玩法与剧情改动。盒子全量 17 项通过，已于 2026-11-24
部署并通过线上核对（文件权限 600、响应头不再带版本号、伪造地址不生效、孤儿审计记录 4 行 → 0 行），
GitHub 流水线五个任务全绿。详见
[v3.4.56 版本记录](docs/20261124-1120-v3.4.56-持续集成与账号服务加固-GLM-5.4.md)、
[当前开发进度](docs/20261124-1120-当前开发进度-GLM-5.4.md)、
[下一步待实现](docs/20261124-1120-下一步待实现-GLM-5.4.md)。

**v3.4.55（2026-11-24）**：**云存档数据安全与部署加固**——审查坐实的四条缺陷全部修复，每条都有回归用例：
①新设备勾选自动同步、②清空本地后重新开局，都不再能覆盖云端（服务端两道保护：空存档、收集进度变少；
前端当场提示并暂停自动同步）；③共用设备换账号不串号（本机存档记归属）；④自动同步失败一律可见，
且只在存档真的变化时才上传、两次至少间隔 60 秒、页面转后台立即补传、限流按账号计数。新增云端历史版本
（每账号 10 版，可恢复到本机）与 v3.4.54 老库自动迁移。**账号功能改由部署决定**（仓库默认关闭），
引擎端到端回归自 v3.4.53 起首次转绿。盒子部署脚本入库并加固：部署前备份、站点逐文件完整性核对、
站点根只放运行文件、自愈、自更新。测试 **16 套全过**（静态契约 59、账号接口 31、云存档保护 7、
部署脚本流程 104 条断言等）。详见 [v3.4.55 版本记录](docs/20261124-0534-v3.4.55-云存档数据安全与部署加固-GLM-5.4.md)、
[当前开发进度](docs/20261124-0534-当前开发进度-GLM-5.4.md)、[下一步待实现](docs/20261124-0534-下一步待实现-GLM-5.4.md)。

**v3.4.54 审查（2026-11-24，历史记录）**：拉取最新代码后对账号与云存档（v3.4.53 新增的后端）做了整
体审查。测试 14 套里 13 套通过，引擎端到端回归失败（v3.4.53 起引入的一条 404）。**复现了 4 条
产品缺陷**，全部集中在云存档：新设备勾选自动同步会把云端存档清空；清空本地后重新开局会覆盖
云端；共用设备换账号会把上一个人的存档传进新账号的云端；自动同步撞到限流后界面没有任何
提示。另有线上数据库零备份、素材许可与 CG/立绘来源说明未决两项测试前必须解决的事项。审查当天未改游戏源码；
四条缺陷与零备份已在 v3.4.55 解决，审查用的复现脚本也已改写为固定回归用例
`tests/browser/cloud-guards.e2e.mjs`（`npm run test:cloud`）。审查原文见
[当前开发进度](docs/20261124-0309-当前开发进度-GLM-5.4.md) 与
[下一步待实现](docs/20261124-0309-下一步待实现-GLM-5.4.md)。下文「已知无产品缺陷」的旧结论已作废。

**v3.4.54（2026-11-20）**：**梦境碎片提示修复**——提示条从屏幕正中移到上方 88px，不再遮住梦境
场景正文；碎片提示改显玩家可读的碎片文本（删除 `dream_shard_*` 内部 ID 暴露），停留 2.6 秒；
同一时间只保留一张场景卡，连续点击不同场景不再叠卡。浏览器实测提示与正文矩形零重叠，
连点后场景卡数量为 1，控制台零错误；L0 56/56、语法 1/1、账号 API 24/24。详见
[梦境提示修复](docs/20261120-1354-v3.4.54-梦境提示修复-Doubao.md)。已提交 `78e37b7` 并推送
GitHub/GitCode；盒子 cron 已拉取，公网 `/VERSION` = 3.4.54。

**v3.4.53（2026-11-20）**：**可选账号与云存档**——新增同源 Node/SQLite 账号服务（`server/`）：
注册/登录/一次性找回码/改密/昵称/设备列表与单设备退出/导出/注销，云存档整包同步 + `revision`
冲突检测（409 后必须手动选择云端覆盖本机或本机覆盖云端）。设置页接入账号面板；不登录仍纯本地、
离线可玩，账号服务不可达只显示未连接。新增 `server/test_api.mjs`（24 项）、
`tests/browser/account.e2e.mjs`、`server/ctl.sh`、在线备份与 `tools/patch_nginx_account.py`。
线上 InstaBox 盒子已部署账号容器与 `/api/` 反代，`/api/health` = 3.4.53，
公网注册/上传/刷新保持登录实测通过。详见
[账号专题](docs/20261120-1321-v3.4.53-账号与云存档-Doubao.md)。

**v3.4.52（2026-11-20）**：**同节点空白兜底 + 部署期域名注入**——`gotoNode` 防重入分支补「界面已被清理则
重放渲染」兜底（气味闪回递归跳 `d4_silence` 二次进入会留空白，graph 走查实测 no-visual），并在节点切换时
清理残留玩法浮层；graph e2e 视觉等待由固定 60ms 改为 `waitForFunction`（≤1.2s），消掉高负载抢跑。新增
`tools/patch_site_origin.py`，`deploy_box.sh` rsync 后按 `SAKURA_URL` 改写 og:url / og:image / twitter:image /
robots Sitemap / sitemap loc——换盒子不再手改仓库。a11y 顶栏补 `role="navigation"`，nginx 补 `text/markdown`
（NOTICE/PRIVACY 不再被当二进制下载）。实测：L0 56/56、engine 7/7、graph 441/0（1.3s）。

**v3.4.51（2026-11-19）**：**字体补齐 + 元数据缓存**——按当前字符集（1909 字 / 汉字 1683）重建
Noto Serif SC 子集，字形 1722 → **1868**，此前缺失的 **127 个常用字**（曲/跨/纳/讲/绝/英/隙/迎/陷/蝉…，
正文出现 227 次）全部补回，不再回退系统字体；字体 URL `?v=` 3.2.4 → 3.4.51，CSS 与 SW 预缓存同步。
nginx 新增精确 location：`manifest.webmanifest` → `no-cache`，`robots.txt` / `sitemap.xml` →
`max-age=300`，不再被一年 immutable 规则锁死。实测：L0 56/56、graph 441/0、overflow 0 溢出（新字宽下）、
线上字体 368,944B / 1868 字形 / 0 控制台错误。

**v3.4.76（2026-11-30）**：上述「界面模糊」开关升级为三态（自动 / 始终开启 / 始终关闭），
`blurAuto` 默认开，4 核/4GB 及以下自动关闭；手动选择覆盖自动，不再需要用户自己去关。

**v3.4.50（2026-11-19）**：**低配可玩性 + 分享卡片修复**——设置面板新增「界面模糊」开关
（`blurEffects`，默认开启、视觉零变化）：关闭时 `<body class="no-blur">` 摘掉常驻对白框 / 选项层 /
心条 / 日程条与全部 `*-layer` 玩法浮层的 `backdrop-filter`，并压实底色维持对比度。软件渲染实测
选项层 48.1ms（p95 66.7ms）→ 16.7ms（p95 16.7ms），3 秒采样帧数 62 → 180；新增
`tests/browser/settings.e2e.mjs`（4 项：开关生效 / 刷新保持 / 旧档默认 / 导入白名单 / 与减少动效独立）
与 `tests/browser/perf.e2e.mjs`（computed style 硬断言 + 帧耗时 A/B 记录）。同时修正分享卡片：
`og:url` 改为唯一真源，`og:image` / `twitter:image` 与其同源（此前三条 meta 仍指向已失效的
`oh.sbbz.tech:8080`，实测 301→HTTPS→**525**），测试从「硬编码域名」改为同源自洽断言，
新增 `scripts/check-meta.mjs` 部署后校验；`playtest` 点击预算 2s→8s 并统计慢点击（>1s 只告警不判失败）；
部署补丁给 `/qa-results/` 返回 404，rsync 同步排除该目录。

**v3.4.49（2026-11-18）**：**loopText 收官**——第三批 13 节点，全剧 214 处，d 链玩法
节点 43/43 全覆盖（v3.4.11 搁置的既定缺口清零）；**CSP 首个真矩阵全绿**（round6 十套 10/10，
五画像 0 控制台错误）——过程中抓出并修复测试基建的 iframe.eval 问题（游戏本体零 eval），
更正了 round4 的版本标注误差。推送 gitcode 主 + GitHub 镜像。
**v3.4.44（2026-11-17）**：**全量技术测试通过**——12 套矩阵全绿（54 契约 + 六套 e2e +
Firefox 双内核 + 新增**持久化完整性 8 项**与**离线端到端不设跳过**两套），零产品缺陷，
过程修的 5 处全为测试侧编写问题（逐条对照源码核实）。版本规约：只部署 InstaBox 盒子
（GitHub 单源 cron），HF 停更留档。Cloudflare Tunnel 材料已备（cloudflared 已装盒 +
一键脚本），等面板令牌接线即复活 oh/play 域名。
**v3.4.43（2026-11-16 四连发）**：v3.4.40 版本更新流程固化 + GitHub Actions 纯测试 CI +
塔罗逆位修复；v3.4.41 **媒体离线缓存**（页面侧 Cache API + blob，离线也能听 BGM/看 CG/立绘，
不经 SW 拦截不影响 Firefox 稳定性）；v3.4.42 涂抹类玩法首次「手指划过」演示；
v3.4.43 loopText 首批 12 玩法节点（177→189）+ 记忆/关键词音效改配采样。
测试环境迁至 InstaBox 盒子（`/data/home/gayme-test`，每版六套全绿后部署）。
**v3.4.39（2026-11-16 合并）**：GitCode 并行线 4 提交并入主线——序章线索不可达修复、
备份导入两处 XSS 转义、跨标签存档加固、SW 运行时缓存白名单、离线立绘回退、
**新增第 6 套 e2e（11 项缺陷回归，`npm run test:defects`）**；三远程同步、HF 补部署 v3.4.39。
**v3.4.36**：视觉审计修复四连（首屏 FOUC 内联关键样式 / 旁白名牌残留 / 手机顶栏溢出 /
CG 查看器加载占位）——源自三轮真实浏览器截图审计。
剧情主线、后日谈、92 种互动实现与存档/图鉴系统全部完成（441 节点），
56 项静态测试 + 双内核 e2e（采样 8 项 + **全图走查 441 节点零错误**）全过。
**HF 线上试玩验收（2026-11-06）**：三画像（认真/懒人/探索）在 HF Space 上全部通关、
0 错误 0 卡点 0 缺文件；首进站约 2.83MB，回访 46/46 全 SW 缓存直供（出网≈0）。
注意 Space 版本停在 v3.4.25，建议尽快 `HF_TOKEN=... bash tools/deploy_hf.sh` 同步到 v3.4.35
（含真实音效）；自有服务器 2026-11-06 起两个入口均不可达（疑似临时实例又重建），HF 为唯一线上入口
→ [docs/20261106-2340-HF线上真人画像试玩-GLM.md](docs/20261106-2340-HF线上真人画像试玩-GLM.md)。
**云环境接管（2026-10-30，v3.4.26）**：Remote 沙箱（Linux / Node v24.1.0）实测六套全过——
`npm test` 47/47、`test:syntax`、`test:e2e` 11.4s、`test:graph` 29.1s、
`test:play` 五画像 332s（全部到达结局、0 错误）。内部预览＝沙箱静态服务（800 端口 + 内置浏览器），
Trae 预览代理只转发 IDE 注册端口，不转发 Agent 起的服务。**v3.4.26 首访去重**：SW 预缓存改用与
页面一致的 `?v=` 地址（顺带修掉 3 条裸 preload 与 panels.js 漏缓存），请求 25→19，
本地未压缩流量 2,341KB→1,750KB（-25%），二次访问仍 0KB。
**v3.4.27**：**移动端触控回归 + 动态视口**——`#game` 改用 `100dvh`（手机浏览器工具栏伸缩不再裁掉底部）；
新增 `tests/browser/mobile.e2e.mjs`（390×844 真触控：标题触控开始、8 个代表玩法挂载/说明栏折叠/
跳过收尾、存档浮层开关与边界、零横向溢出、零控制台错误，4.7s 全过）；Firefox 双内核实测全过
（e2e 14.1s、441 节点全图走查 32.2s，无引擎改动）——云端回归从六套扩到八套。
**v3.4.28**：**自动存档失败不再静默**——`Saves.autoSave` 写入失败（配额满 / 隐私模式 /
WebView 存储压力）此前只 `console.error`，玩家会误以为进度已存、刷新后回到旧位置；
现连续 2 次失败提示一次「自动存档不可用：请在设置 → 数据备份 导出 JSON」（同会话不重复），
新增静态契约（48 项）。
**v3.4.29**：**立绘位图全量接入**——5 名角色（诗雨 / 夏织 / 苏念 / 沈屿 / 学姐）AI 立绘接入，
替换 v3.4.0 的内联 SVG：纯白底生图 → 泛洪抠白 → 透明 webp（高 1536，单张 64~111KB，合计 475KB）；
`PORTRAIT_BITMAPS` 五项启用，SW 媒体层新增 `/assets/portraits/` 路由（跨版本复用、不随 bump 重下）；
新增「立绘清单与文件一致」「立绘走媒体缓存」两项静态契约（48→50）。游戏内 1440×900 与 390×844 实测
五张 `naturalWidth>0`、零控制台错误；桌面截图见 `docs/preview/portrait-*.webp`。
详见 [docs/20261030-0213-整体分析与下一步建议-DeepSeek-V4.1-Flash.md](docs/20261030-0213-整体分析与下一步建议-DeepSeek-V4.1-Flash.md)。
**v3.4.30**：**分享卡片与页面截图**——新增 5 张 1280×720 测试截图
（走廊 / 田径场 / 美术室 / 旧校舍 / 樱花祭夜景）；`og:image` 改为当前测试站同源绝对地址，补 `og:url` / `og:site_name` /
`twitter:image` / 尺寸声明，社媒分享不再丢图；新增分享卡片契约（50→51）。
**v3.4.31**：**真实音效落地**——8 个 CC0 录制采样进 `audio/sfx/`（点击 / 翻页 / 信纸 / 成功 / 失败 /
风铃 / 雨 / 蝉，约 187KB，ffmpeg 统一转 48kHz 单声道 Ogg）；`playSfx` 改为采样优先、未就绪或解码失败
回落程序化合成；雨 / 蝉作为短环境音随场景切换（rain / summer / field）播放，切场景时自动打断；
风铃接入 windchime 玩法；关于页补 Kenney 与 OpenGameArt 作者署名；新增采样清单一致性与回退路径
契约（51→53）。
**v3.4.32**：**音效可试听**——设置面板音效音量行新增「▶ 试听」按钮（播放信纸采样），滑杆松手也试听一次
（音量为 0 时不播），调音量后能立刻判断是否合适；窄屏下该行允许换行并收窄滑杆，避免横向溢出；
新增试听契约 + e2e 按钮点击断言（53→54）。
**v3.4.33**：**回归审计问题全修**——八套流程全量回归 + 24 张截图视觉审计后：
① **Firefox e2e 偶发失败根治**：SW 的 `respondWith` 改为全路径兜底（永不出 `undefined` / 不 reject），
并让媒体资源（BGM / CG / 立绘）改由浏览器原生加载——四组对照实验证明「Firefox 拦截媒体 + 刷新取消
请求」必报 `unexpected error`（不拦截 6/6 通过，拦截 0/6），代价是离线退化（无 BGM/CG、立绘回退 SVG）；
② **移动端三处溢出修复**：钢琴键宽自适应、倒影偏移按舞台宽度收敛、糖块格子收敛 + 位置 clamp；
③ 说明栏收起按钮触控热区 26×16 → 40px；④ 新增 `npm run test:overflow`（390×844 扫全部 95 个玩法节点，
横向溢出 0）；⑤ 文档计数对齐（loopText 176 节点 / 489 段）。
详见 [docs/20261101-0152-v3.4.33回归审计问题修复-Auto.md](docs/20261101-0152-v3.4.33回归审计问题修复-Auto.md)。
**v3.4.34**：**远程收口（无玩法改动）**——GitHub 备份源补齐到 `c0e35e8`（沙箱 git 走 GnuTLS，
push 大包报 `recv error -110`，`http.postBuffer=524288000` + `HTTP/1.1` 后成功）；
`origin`(当时=gitee) / `gitcode` / `github` 三远程 `main` 与线上 `/VERSION` 全部对齐，
gh-pages 分支保留未动；README 远程表按当时实际命名修正（v3.4.35 起 `origin` 已固定为 GitHub）。
详见 [docs/20261101-0850-GitHub远程补齐与三远程同步-Auto.md](docs/20261101-0850-GitHub远程补齐与三远程同步-Auto.md)。
**v3.4.35**：**远程命名定规（无玩法改动）**——`origin` 固定指向 GitHub（两次 `git remote rename`
互换 + `git branch -u origin/main main` 重置 upstream），gitee 作为部署主源、同步部署必须显式
`git push gitee main`；README 远程表与提交规约按此改写，经验档把「origin 硬约束」升级为不得改回。
详见 [docs/20261101-1015-origin固定指向GitHub-Auto.md](docs/20261101-1015-origin固定指向GitHub-Auto.md)。
**云端测试基线（2026-10-29，不改版本号）**：GitHub 补齐到 v3.4.25（原落后 2 个提交），
三远程 `main` 对齐；GitHub 干净克隆实测 `npm test` 46/46 + `test:syntax` + `test:e2e` +
`test:graph`（441 节点）+ `test:play`（五画像）全过；README 新增「远程仓库与云端测试」
章节（克隆命令、Node ≥ 22、首次需 `npx playwright install chromium` 约 150MB）。
**v3.4.26**：**首访去重**（SW 的 `PRECACHE` 的 js/css 条目改为与 `index.html` 相同的 `?v=<VERSION>`，
不再按裸路径重复下载；顺带把 3 条裸 `preload` 版本化、补上漏掉的 `js/ui/panels.js`）；
新增「预缓存与页面版本化资源一一对应」契约 + e2e 裸路径断言（契约 46→47）。
实测：首访请求 25→19、本地未压缩 2,341KB→1,750KB，二次访问 0KB；DCL 242ms。
**v3.4.25**：**学姐线入口门槛放宽**（方案 B：`playCount>=1 || loopCount>=2`——普通结局玩家不再
永久锁死这条线，新增门槛契约四项断言）；**五画像真人试玩器入库** `npm run test:play`
（tests/browser/playtest.e2e.mjs，懒人/认真/探索/快通/二周目全部到达结局，0 错误）。
修真 bug：setup 顺序——`newGame()` 会重置 skipMode，快通画像的预设曾被开局清掉导致覆盖是假的
（已加断言防回归）；二周目画像（loopCount=2）现覆盖学姐线隐藏入口。
**v3.4.24**：**五画像点击驱动试玩**（懒人/认真/探索/快通/二周目全部到达结局，0 错误）——
修真 bug：SW 注册 `reg` 未判空导致 `reg.update` 抛错、连带丢失新版本提示；
发现设计问题：学姐线入口门槛 `playCount>=1` 仅真结局可增，普通结局玩家永久锁死（本轮已按方案 B 修复）；
17 个「未走通」玩法经专项探针实证**均可通关**（此前是模拟器手势不到位）。详见试玩报告。
**v3.4.23**：苏念三个视角门槛原借用林诗雨记忆（逻辑错配），改互斥记忆数组任一解锁。
**v3.4.22**：视角从互动节点降级为可选补充，快进不再被视角节点卡住。
**v3.4.21**：确认按钮灰置时自动补「还没完成交互——XX 目前不可用」说明。
**v3.4.19~20**：71 玩法说明补「收尾」行 + 视角节点 1→13（诗雨/夏织/苏念/学姐内心独白）。
**v3.4.15**：d 链 loopText 轻量层（15 锚点既视感，162→177）——重玩氛围与快通闭环。
**v3.4.14**：全结局可达性契约（13/13 BFS）+ 移动视口全图走查（390×844，0 坏节点）+
BGM calm 组补漏（学姐夜戏 8 场景不再配日常曲）。
**v3.4.13**：**已读快通**——快进中已读玩法 300ms 自动中性收尾（点提示条可保留），
GameKit 统一层 88 玩法 + 3 基础小游戏受益；**二周目重玩约 40 分钟 → 10 分钟**。
**v3.4.12**：学姐线叙事级通读（35 节点全文走查：入口门槛/时间线/影子设定/知识顺序/分支流
全部自洽，0 修复项）——多模型协作下的内容质量验收方法定型。
**v3.4.11**：loopText 终批（132→**162**）：后日谈全部 21 + 路线入口 4 + 序章情感 5；
**计划完结**——剩余缺口（d 链玩法 prompt/转场短句）明确不做，理由入档。
**v3.4.10**：SW 新版本提示（5 分钟轮询 + 刷新 toast，PWA 更新通道）+ 关于页「版本更新」
折叠日志（changelog 契约锁首条=当前版本）。
**v3.4.9**：e2e 全图运行时走查（`npm run test:graph`，441 节点逐一执行，双内核 28s 零坏节点）；
走查揪出并修复真缺陷：迷你游戏浮层挂 body 逃出引擎清理/减动效作用域 → 改挂 #game。
**v3.4.8**：reduce-motion 三组合验证（系统/设置双通道独立生效）。
**v3.4.7**：引擎 UI 拆分（14 个浮层渲染器 → js/ui/panels.js，engine 2,439 行）。
**v3.4.5~6**：loopText 批次四（女主 good 链+共通关键对话）+「她说」密度抽检制。
**v3.4.3~4**：打包脚本修复（含 BGM 10MB）+ 测试加速前置 **https://play.sbbz.tech:2096/** +
回响 Tab 扩展（自由回信入列）+ e2e firefox。
（Phase 3 债务清偿 v3.3.18~v3.4.2 见文档索引；以下为 v3.3.x 历史记录）
**v3.3.17**：CG 位图全量接入——11 张 CG 全部换成 AI 位图（1600×960 JPEG，合计约 2.3MB，
水彩插画风 + 暖色黄昏基调，人物外观设定统一）；样张改名 `cg_meet_shiyu.jpg` 统一命名；
SW 预缓存补齐 11 张（离线图鉴可看），静态契约测试补资源存在性；内联 SVG 保留为兜底路径。
**v3.3.16**：CG 位图支持 + 首张样张——CGS 新增可选 `img`（优先于内联 SVG），
图鉴卡片与大图查看器统一走 `cgArt()`；「走廊的初次相遇」接入 AI 位图（1600×960，355KB）
用于确认美术风格，后续批量只需产图 + 加一行 `img`，未替换的 CG 继续用 SVG。
**v3.3.15**：真实 BGM 落地——5 个场景 mood 接入自托管免版权 Ogg 曲目
（daily / bright / sad / calm / active，Patrick de Arteaga，CC BY 4.0，合计约 8MB），
双曲交叉淡入淡出 1.2 秒、循环播放、自动播放被拦截时等用户手势重试；音频缺失时回退原程序化配乐；
SW 预缓存加入曲目（离线可听），「关于」页补音乐与字体署名，设置面板 BGM 音量滑杆同步作用于真实曲目；
e2e 新增 BGM 解码断言。
**v3.3.14**：学姐线多周目文本（Phase 2 · P2-1a）——学姐线 13 个高信号节点补 loopText
（senior_2/3/4a/4b/4c/5/6/7/8/10/11/14/ending，64→77 节点），按「加深不反转」书写。
**v3.3.13**：存档增强 + 新手引导（Phase 1 · P1-4 / P1-7）——存档槽支持重命名、单槽导出 / 导入
（本地 JSON）；新档首次弹出可跳过的新手引导（`tutorialSeen` 只出现一次）。
**v3.3.12**：设置扩展（Phase 1 · P1-3）——新增「减少动效」开关（停粒子 + 关动画过渡，与系统偏好
叠加）与「界面字号」缩放（`--ui-scale`，0.9–1.3，实时生效）；均纳入 `DEFAULT_SETTINGS` 与设置键契约。
**v3.3.11**：CG 大图查看器（Phase 1 · P1-2）——图鉴中点击已解锁 CG 弹出放大视图，
←/→ 切换、Esc 或点击空白关闭；浮层 class 以 `-layer` 结尾，自动纳入交互锁与返回标题清理。
**v3.3.10**：键盘无障碍 + 数据统计（按完整计划 Phase 1 推进，P1-1 / P1-5）——选项/信件按钮支持
方向键移动、Enter/Space 确认、数字键 1-9 快选，补 `role`/`aria` 与 `:focus-visible` 焦点环；
新增「数据统计」浮层（剧情进度/结局/CG/关键词/合成/记忆/周目/累计时长）；累计时长写入独立
`STATS_KEY`（不碰剧情 flags）。
**v3.3.9**：共通线与后日谈多周目文本——`d2_library_8 / d2_field_5 / d2_art_3 /
d2_senior_easter_3 / d2_senior_easter_4 / afterword_three / afterword_4 / afterword_stamp /
afterword_autumn / afterword_wall` 共 10 个高信号节点补 loopText（54→64 节点）；并产出
**下一步开发完整计划**（分阶段任务清单）。
**v3.3.8**：女主线多周目文本扩展——诗雨 `sy_9 / sy_13_good / sy_11_bad`、夏织
`xz_7 / xz_9 / xz_14_good`、苏念 `sn_6 / sn_9 / sn_13_good` 共 9 个高信号节点补 loopText
（45→54 节点），均按「加深不反转」原则书写；引擎运行时无逻辑改动。
**v3.3.7**：图鉴标题 + 多周目文本——inbox / 自由回信 / 视角三处字符串 memory 补 `memoryTitle`
（15 个，图鉴卡片不再显示 id）；d4_night_family×2、d10_senior_slip×2、afterword_entry 补
loopText（40→45 节点）；新增「字符串 memory 都配 memoryTitle」「loopText 结构规范」契约（42 项）。
**v3.3.6**：限时消息持久化 + 焦点陷阱 + 引擎瘦身——inbox 倒计时改为持久化首次打开时间戳
（反复开关不再无限重置）；浮层焦点陷阱（Tab 不再逃逸到背景）；快进模式「跳过已读」自动连跳；
localhost 也注册 Service Worker（e2e 可覆盖）；删除 engine.js 中与 `js/games/*.js` 重复的
66 块 `node.xxx` schema 注释（-904 行）；e2e 补 SW / 焦点 / 倒计时断言。
**v3.3.5**：交互 / 无障碍 / 设置面板修复——打字机对白区改用 `aria-busy`（避免屏幕阅读器逐字
播报）；修复 `settings.sfx` 不存在导致音效总开关恒假，改为按音效音量判定；设置面板新增
「背景音乐音量」滑杆；`perspective-layer` 补 class（视角浮层不再逃过交互锁/清理）；minigame
节点隐藏对话框；删除选项空回执死代码；新增 settings 键白名单契约（40 项）+ e2e 滑杆断言。
**v3.3.4**：记忆/图鉴数据契约再修复——inbox 免费回信记忆取 id 错误（字符串取 `.id` 回退成
匹配键，写入 `brave` 等英文 id）；inbox 2 组分支互斥记忆（诗雨·凌晨 / 夏织·教练）共用 id
→ 拆分独立；性格画像补齐 8 维度中文映射与默认结构（careful/patient/calm/creative 原显示
英文）；唯一性契约升级为对象 + 字符串全覆盖并修正 requires_memory 自证口径，新增 personality
白名单契约（39 项）。
**v3.3.3**：CG 解锁缺口修复——cg_festival「学园祭之夜」写了但从未有节点 cg_unlock 引用
（玩家永远拿不到），接入后日谈开篇；深度审计全数据引用（结局/CG/关键词/配方/requires_*
无断链，requires_memory 修正口径后全部有效）；consistency 新增 CG 解锁点与
requires_memory 契约（38 项）。
**v3.3.2**：分支记忆 id 独立化——修复 7 组分支互斥记忆共用 id（saveMemory 按 id 去重，
后解锁分支的记忆被吞、图鉴缺分支记忆），15 处拆分独立 id，二周目可补齐；consistency
新增 memory id 全局唯一契约（36 项）。
**v3.3.1**：图鉴收集率统计——结局图鉴 / CG 图鉴 / 关键词面板顶部新增收集进度条
（结局 x/13、CG x/11、关键词/合成/记忆计数），一眼看到收集缺口；记忆存档新增 title
字段，记忆卡片展示友好标题（旧存档无 title 回退 id）；e2e 补收集进度断言。
**v3.3.0**：学姐线形态 A——二周目（loopCount≥1 且解锁 true_unbroken）第 5 日出现隐藏
第 4 选项「⟲ 去旧校舍找学姐」；24 节点专属剧情（3 选择点 + 自由写信 4 分支 + 4 段记忆 +
CG「看见」+ SIDE 结局，图鉴 13 张）；引擎新增 requires_ending 过滤；修复 free letter
回信记忆对象格式既有 bug（4 组，改字符串 id + 引擎兼容旧数据）+ consistency memory 契约。
**v3.2.4**：字体子集重建——修正 noto-cjk 源地址并补齐 91 个缺失汉字（覆盖检查 0 缺失）；
语法测试改为扫描全部 `js/**/*.js` 与 `sw.js`。**v3.2.3**：部署链路去 GitHub CI/CD——移除全部 GitHub Actions
workflow（GitHub 仓库降级纯备份），服务器改 root cron 每 3 分钟自动拉取部署
（gitee 主源→github 备源，rsync + 版本校验）；本地测试为唯一门槛，push 后不阻塞等 CI；
新增根目录「经验」文件夹沉淀 4 类经验。**v3.2.2**：多周目内容纵深 + 游玩体验——P1-1
主线 39 节点新增多周目差异化文本（loopText 随循环次数变化）；P1-2 合成系统扩展
（回忆 6→11 段、配方 7→11 条）；P1-3 学姐线形态 B（后日谈学姐视角回忆 3 节点）；
P0-2 符号兜底（91 汉字缺字已于 v3.2.4 补齐）；P2-1 关于页反馈入口 + GAME_VERSION 常量；
P2-2 首屏性能（脚本 defer + gzip）；P3 存档审计（107 键安全）。此前 v3.2.1：e2e 浏览器
回归落地并接入 CI；v2.8.5 → v3.2.0：工程债务清偿、功能增强、剧情治理、表现升级。

详细内容见 → [docs/20261025-0733-整体分析与下一步建议-GLM.md](docs/20261025-0733-整体分析与下一步建议-GLM.md)
（学姐线通读 → [docs/20261025-1300-学姐线叙事通读报告-GLM.md](docs/20261025-1300-学姐线叙事通读报告-GLM.md)；
loopText 完结 → [docs/20261025-1240-loopText终批完结-GLM.md](docs/20261025-1240-loopText终批完结-GLM.md)）

## 【下一步待实现】

**当前状态（v3.5.191，2026-12-20 23:55）**：版本 3.5.191 / 指纹 `3.5.191-a143f966`，`npm test` **160/160**，637 节点 0 孤儿 0 断链；离线回归 12 条断言 / 56s；三个等待变量 `GAYME_RETRY_SLEEP`/`GAYME_VERIFY_SLEEP`/`GAYME_HEADERS_SLEEP` 默认与实测一致。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：部署 3.5.191 后跑线上自检，确认 known 明细并记录两条；随后 `fast` 冒烟；发版前全量 11 画像。
3. **P2**：剩余 30s 花在等超时，可选加 `GAYME_FETCH_TIMEOUT`（默认 12s 不变）再压。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-2350-离线回归压到56秒-v3.5.191-Doubao.md)、[下一步待实现](docs/20261220-2350-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-2350-当前开发进度-Doubao.md)。

**上一状态（v3.5.190，2026-12-20 23:05）**：版本 3.5.190 / 指纹 `3.5.190-9f166873`，`npm test` **160/160**，637 节点 0 孤儿 0 断链；`npm run test:verify-release` 12 条断言 / 约 78s，覆盖全绿、抖动 000、站点离线、产物空体、404 判读五类分支。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：部署 3.5.190 后跑线上自检，确认 known 明细并记录两条；随后 `fast` 冒烟；发版前全量 11 画像。
3. **P2**：抖动模式仍占 30s，可只对 2 条关键路径断连压到 40s 内。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-2300-空体护栏离线回归-v3.5.190-Doubao.md)、[下一步待实现](docs/20261220-2300-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-2300-当前开发进度-Doubao.md)。

**上一状态（v3.5.189，2026-12-20 21:40）**：版本 3.5.189 / 指纹 `3.5.189-a602a234`，`npm test` **160/160**，637 节点 0 孤儿 0 断链；自检脚本五类分支（全绿/4b/404/抖动 known/离线 fail）均可在本地 3s 内回归。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：部署 3.5.189 后跑线上自检，确认 known 明细并记录两条；随后 `fast` 冒烟；发版前全量 11 画像。
3. **P2**：假站点可再加「慢响应 sleep 3s」验 `--max-time` 超时分支。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-2140-假站点抖动与离线模式-v3.5.189-Doubao.md)、[下一步待实现](docs/20261220-2140-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-2140-当前开发进度-Doubao.md)。

**上一状态（v3.5.188，2026-12-20 20:40）**：版本 3.5.188 / 指纹 `3.5.188-0609013f`，`npm test` **160/160**，637 节点 0 孤儿 0 断链；自检脚本已能在本地离线整轮回归（`npm run test:verify-release`）。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：部署 3.5.188 后跑线上自检，确认 known 明细出现并记录两条；随后 `fast` 单画像冒烟；发版前全量 11 画像。
3. **P2**：假站点加「50% 丢连接 / 整站离线」模式，离线验 000→known 与离线→fail 的分流。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-2035-假站点harness入库-v3.5.188-Doubao.md)、[下一步待实现](docs/20261220-2035-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-2035-当前开发进度-Doubao.md)。

**上一状态（v3.5.187，2026-12-20 19:35）**：版本 3.5.187 / 指纹 `3.5.187-d8e7aab4`，`npm test` **160/160**，637 节点 0 孤儿 0 断链；自检工具能在汇总处打出 known 明细。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：部署 3.5.187 后跑线上自检，确认汇总处出 `K1/K2` 明细并记录本轮 known 两条；随后 `fast` 单画像冒烟；发版前跑全量 11 画像（约 15–25 分钟）。
3. **P2**：假站点 harness 收进 `tools/test-fixtures/`；`docs/analysis/` 是否纳入索引契约需先筛。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-1935-自检汇总打印已知告警明细-v3.5.187-Doubao.md)、[下一步待实现](docs/20261220-1935-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-1935-当前开发进度-Doubao.md)。

**上一状态（v3.5.186 线上核对后，2026-12-20 18:32）**：0 孤儿、0 断链（637 节点 / 979 条边）；`npm test` **160/160**，指纹 `3.5.186-b0105b0a`；线上 v3.5.186 自检连续两轮 0 失败，产物逐字节一致。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：`fast` 单画像线上冒烟（v3.5.186 只改自检脚本与头注，冒烟用于确认）；发版前跑一轮全量 11 画像（约 15–25 分钟）。
3. **P2**：汇总行打出本轮 known 条数便于跨轮比对；假站点 harness 可收进 `tools/test-fixtures/`；`docs/analysis/` 是否纳入索引契约需先筛。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮核对报告](docs/20261220-1832-线上3.5.186自检全绿-v3.5.186-Doubao.md)、[下一步待实现](docs/20261220-1832-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-1832-当前开发进度-Doubao.md)。

**上一状态（v3.5.186，2026-12-20 17:34，验证+工具轮后）**：0 孤儿、0 断链（637 节点 / 979 条边）；`npm test` **160/160**，指纹 `3.5.186-b0105b0a`；发版自检可在 5 分钟内跑完并给出「24 通过 / 0 失败 / 2 known」。线上 v3.5.185 已核对，本轮推送后自动部署 3.5.186。

1. **P0 待拍板**：是否对外发版（自检已稳定全绿，具备条件）；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：核对线上 v3.5.186（预期 0 失败，engine 产物因头注再长一点）。
3. **P2**：汇总行可加「本轮 known 条数」便于跨轮比对入口质量；假站点 harness 可考虑收进 `tools/test-fixtures/`；`docs/analysis/` 是否纳入索引契约需先筛。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-1734-线上3.5.185自检首绿与取数容错提到4次-v3.5.186-Doubao.md)、[下一步待实现](docs/20261220-1734-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-1734-当前开发进度-Doubao.md)。

**上一状态（v3.5.185，2026-12-20 16:37，工具+测试轮后）**：0 孤儿、0 断链（637 节点 / 979 条边）；`npm test` **160/160**，指纹 `3.5.185-0121c7f3`；自检脚本已能把「入口层 000」与「目录泄露」分开判。线上 v3.5.184，本轮推送后自动部署 3.5.185。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：核对线上 v3.5.185（1–4 段全绿、[4b] 五产物 5/5、第 5 段 7/7 或 known、整轮 <5 分钟）。
3. **P2**：假站点 harness 可考虑收进 `tools/test-fixtures/` 做成 `test:verify-release`（注意别拖慢 `npm test`）；`docs/analysis/` 是否纳入索引契约需先筛。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-1637-自检区分入口抖动与目录泄露-v3.5.185-Doubao.md)、[下一步待实现](docs/20261220-1637-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-1637-当前开发进度-Doubao.md)。

**上一状态（v3.5.184，2026-12-20 15:50，验证+工具轮后）**：0 孤儿、0 断链（637 节点 / 979 条边）；`npm test` **160/160**，指纹 `3.5.184-48e0ab60`；发版自检可在 5 分钟内跑完并给出汇总（23 通过 / 2 假失败）。线上 v3.5.183 已核对，本轮推送后自动部署 3.5.184。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：核对线上 v3.5.184（改动只碰自检脚本，目标 1–4 段 + 4b 全绿、整轮 <5 分钟）。
3. **P2**：404 检查的 000 口径——同一轮 `/VERSION` 为 200 时应记 `known` 而非 `fail`，否则每轮固定留 2 条假失败；`docs/analysis/` 是否纳入索引契约需先筛。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-1550-线上3.5.183自检与404检查时长收口-v3.5.184-Doubao.md)、[下一步待实现](docs/20261220-1550-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-1550-当前开发进度-Doubao.md)。

**上一状态（v3.5.183，2026-12-20 14:35，工具+测试轮后）**：0 孤儿、0 断链（637 节点 / 979 条边）；`npm test` **160/160**，指纹 `3.5.183-07ab9cdf`；发版自检已能逐字节核对五个产物，线上 v3.5.182 实测 5/5 一致。线上仍是 v3.5.182，本轮推送后盒子 cron 自动部署 3.5.183。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：用新 `verify_release.sh` 核对线上 v3.5.183（目标 4b 五条全绿 + 敏感路径 7/7）；两处观测项（`sunan` 2 浮层 / `constellation` 截选项）转「等触发」，靠全量回归取证。
3. **P2**：自检脚本时长优化（第 5 段 7 条串行 + 重试会拖到 290s，404 检查可只重试 1 次）；`docs/analysis/` 是否纳入索引契约需先筛。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-1435-发版自检补产物逐字节核对与入口重试-v3.5.183-Doubao.md)、[下一步待实现](docs/20261220-1435-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-1435-当前开发进度-Doubao.md)。

**上一状态（v3.5.182，2026-12-20 13:28）**：线上 v3.5.182 核对全绿（版本 / health / 首页 6 处指纹 / 三文件 `cmp`），`fast` 冒烟 202 步 / 63.5s / 0 报错；`npm test` **159/159**，指纹 `3.5.182-defb1b02`；`docs/` 919/919 + `经验/` 16/16 收录、0 断链。

1. **P0 待拍板**：是否对外发版（线上已具备条件）；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1**：发版前可跑一轮线上全量 11 画像作最后保险（首轮常有 1–2 个入口超时需补跑，约 15–25 分钟）；两处未定性改口径：`sunan` 2 浮层再取样 2 次仍未复现、`constellation` 截选项无法定向取样（不是画像名，是剧情节点），两条都转「等触发」，靠全量回归自动取证。
3. **P2**：`docs/analysis/`（17 篇外部分析）是否纳入索引契约需先筛；验证脚本统一「200 + 非空 + `cmp` 0 + size 对照」四件套；`WAIT_TIP.delay` 等常量收口暂缓。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮核对报告](docs/20261220-1234-线上部署核对与fast冒烟-v3.5.182-Doubao.md)、[下一步待实现](docs/20261220-1234-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-1234-当前开发进度-Doubao.md)。

**上一状态（v3.5.182，2026-12-20 11:26，测试+文档轮后）**：0 孤儿、0 断链（637 节点 / **979 条边**），三线 then/else 全覆盖；`npm test` **159/159**，指纹 `3.5.182-defb1b02`；`docs/` 顶层 919/919 + `经验/` 16/16 全部被索引收录、0 断链。本轮只动测试与文档，未部署、未跑 e2e。

1. **P0 待拍板**：是否对外发版（线上仍 v3.5.180）；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶。
2. **P1 下一轮首选**：v3.5.182 部署核对（`/VERSION`、health `database=ok`、首页 6 处指纹、`engine/post/sw` 三文件 `cmp`）+ 线上 `fast` 冒烟（验证轮不升版）。
3. **P2 工程存量**：`docs/analysis/`（17 篇外部分析）是否纳入索引契约需先筛；`WAIT_TIP.delay` 等看护常量收口暂缓；两条未定性（`sunan` 2 浮层 / `constellation` 截选项）继续取样。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-1126-索引契约扩到经验目录并补收3篇-v3.5.182-Doubao.md)、[下一步待实现](docs/20261220-1126-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-1126-当前开发进度-Doubao.md)。

**上一状态（v3.5.181，2026-12-20 02:46，测试+文档轮后）**：0 孤儿、0 断链（637 节点 / **979 条边**），三线 then/else 全覆盖，结局屏有心动小结；`npm test` **159/159**（consistency 60 条，新增第 60 条文档索引契约），指纹 `3.5.181-c58b7df1`；`docs/` 顶层 919 篇 **全部被索引收录、0 断链**。本轮只动测试与文档，未部署、未跑 e2e。

1. **P0 待拍板**：是否对外发版；`affection` 是否参与结局判定；支线好感是否在 `applyAdd` 按 10 封顶（三项涉及玩法变更，拍板前不碰）。
2. **P1 下一轮首选**：v3.5.181 部署核对（`/VERSION`、health `database=ok`、首页 6 处指纹、`engine/post/sw` 三文件 `cmp`）+ 线上 `fast` 冒烟（验证轮不升版）。
3. **P2 工程存量**：索引契约只覆盖 `docs/` 顶层，`docs/analysis/` 与 `经验/*.md` 尚未纳入（扩面前先确认存量是否都该收）；`WAIT_TIP.delay` 等看护常量收口暂不动；两条未定性（`sunan` 2 浮层 / `constellation` 截选项）继续取样。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [本轮报告](docs/20261220-0246-文档索引补齐漏收文档并加一致性契约-v3.5.181-Doubao.md)、[下一步待实现](docs/20261220-0246-下一步待实现-Doubao.md)、[当前开发进度](docs/20261220-0246-当前开发进度-Doubao.md)。

**上一状态（v3.5.180，2026-12-18 16:02，验证轮后）**：0 孤儿、0 断链（637 节点 / **979 条边**），三线 then/else 全覆盖，结局屏有心动小结；v3.5.180 线上 **全量 11 画像 11/11、0 控制台错误、3,969 步**（首轮 10/11 + `xiazhi` 单画像补跑 1/1，落点与 v3.5.179 一致；仅 `fast` 等加载 1 拍 0.2s；含补跑入口失败 5/16 约 31.3%，全部 `page.goto ERR_TIMED_OUT`，维持收窄到 Instabox 盒子 / 隧道入口层）；lazy-csp 已拆共享 harness + 4 分区 + 17 行入口，`npm test` **158/158**（consistency 59 条）、`lazy-csp` Chromium 22/22、audit 637/637 + 979 边，指纹 `3.5.180-546ce9ee`。

1. **P0 线上验证**：v3.5.180 部署核对 + `fast` 冒烟 + 全量 11 画像回归均已完成（16:02 CST，合并 11/11、3,969 步、0 报错；首轮 10/11，`fast`/`lazy` 重开 1 次通过、`xiazhi` 用尽后补跑 1/1 首跑即过）；入口层抖动只影响 `page.goto`（5/16 次失败），进页后 0 卡住 0 报错，产品代码暂不动，后续看盒子侧。
2. **P1 `affection` 定位（需拍板）**：现在能补满 10，但只显示，不参与判定；要不要让它影响结局分支是玩法变更，拍板前不碰。另：是否对外发版（待拍板，线上 v3.5.180 全量 11/11、连续多版本稳定）；Safari / iOS 真机覆盖空白。
3. **P2 工程存量**：`lazy-csp.e2e.mjs` 已拆（v3.5.180）；`WAIT_TIP.delay` 等看护常量收口暂不动；两条未定性（`sunan` 2 浮层 / `constellation` 截选项，本轮均未复现）；`PLAY_RETRIES` 默认 2 评估数据点已收（本轮救回 `fast`/`lazy` 2 个，`xiazhi` 补跑首跑即过；暂不改）。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [下一步待实现](docs/20261218-1604-下一步待实现-Doubao.md)、[当前开发进度](docs/20261218-1604-当前开发进度-Doubao.md)、[线上全量回归报告](docs/20261218-1604-线上全量11画像回归-v3.5.180-Doubao.md)。

**上一状态（v3.5.180 源码与部署，2026-12-18 15:13，P2 #13 后）**：0 孤儿、0 断链（637 节点 / **979 条边**），三线 then/else 全覆盖，结局屏有心动小结；`lazy-csp.e2e.mjs` 已拆成共享 harness + 4 个分区用例 + 17 行入口，22 条用例不丢；`npm test` **158/158**（consistency **59 条**）、`lazy-csp` Chromium **22/22**（171.5s）、`audit --strict` 637/637 + 979 边，指纹 `3.5.180-546ce9ee`；线上 **已部署 3.5.180**（15:16:10 CST `/VERSION=3.5.180`、15:16:51 CST health `version=3.5.180`/`database=ok`、首页指纹 6 处、engine/post/sw `cmp` 一致）+ `fast` 冒烟首跑通过 205 步/66.9s/0 报错 → `shiyu_normal`。

1. **P0 线上验证**：v3.5.179 全量 11 画像合并 11/11、3,820 步、0 报错（14:58 CST，首轮 9/11 + `sunan`/`xiazhi_rev` 补跑 1/1 + 1/1）；v3.5.180 仅测试脚本/头注/版本号变化，部署核对 + `fast` 冒烟通过，全量 11 画像未重跑；入口层抖动只影响 `page.goto`，产品代码暂不动，后续看盒子侧。
2. **P1 `affection` 定位（需拍板）**：现在能补满 10，但只显示，不参与判定；要不要让它影响结局分支是玩法变更，拍板前不碰。另：是否对外发版（待拍板，线上 v3.5.180、v3.5.179 全量 11/11）；Safari / iOS 真机覆盖空白。
3. **P2 工程存量**：~~`lazy-csp.e2e.mjs` 拆分~~ 已完成 v3.5.180（helper + load/gap/hedge/gamekit 四分区 + 17 行 runner；未加 npm 分区脚本，CI 全量清单契约会红且重复跑）；`WAIT_TIP.delay` 等看护常量收口暂不动；两条未定性（`sunan` 2 浮层 / `constellation` 截选项，均未复现）；`PLAY_RETRIES` 默认 2 评估数据点已收（v3.5.179 全量首轮救回 `sunan_web` 1 个、2 个补跑即过；暂不改）。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [下一步待实现](docs/20261218-1513-下一步待实现-Doubao.md)、[当前开发进度](docs/20261218-1513-当前开发进度-Doubao.md)、[lazy-csp 拆分报告](docs/20261218-1513-lazy-csp拆分共享harness与4个分区-v3.5.180-Doubao.md)。

**上一状态（v3.5.179 验证轮后，2026-12-18 14:59）**：0 孤儿、0 断链（637 节点 / **979 条边**），三线 then/else 全覆盖，结局屏有心动小结；v3.5.179 线上 **全量 11 画像 11/11、0 控制台错误、3,820 步**（首轮 9/11 + `sunan` / `xiazhi_rev` 单画像补跑各 1/1，落点与 v3.5.178 一致；仅 `fast` 等加载 2 拍 0.2s 级；入口失败 9/20 约 45%，`/VERSION` 探活 9 次仅 3 次 200、6 次 8–10s 超时，维持收窄到 Instabox 盒子 / 隧道入口层）；同一 kind 玩法浮层重复 `createShell` 先收旧层（P2 #12，v3.5.179）已上线；`npm test` 157/157、lazy-csp 22/22、audit 637/637 + 979 边，指纹 `3.5.179-7047c96c`。

1. **P0 线上验证**：v3.5.179 部署核对 + `fast` 冒烟 + 全量 11 画像回归已完成（14:58 CST，合并 11/11、3,820 步、0 报错；首轮 9/11 + `sunan` / `xiazhi_rev` 补跑 1/1 + 1/1）；入口层抖动只影响 `page.goto`（9/20 次失败），进页后 0 卡住 0 报错，产品代码暂不动，后续看盒子侧。
2. **P1 `affection` 定位（需拍板）**：现在能补满 10，但只显示，不参与判定；要不要让它影响结局分支是玩法变更，拍板前不碰。另：是否对外发版（待拍板，线上 v3.5.179 全量 11/11、连续多版本稳定）；Safari / iOS 真机覆盖空白。
3. **P2 工程存量**：`lazy-csp.e2e.mjs` 1,500+ 行 / 22 条待拆；`WAIT_TIP.delay` 等看护常量收口暂不动；两条未定性（`sunan` 2 浮层 / `constellation` 截选项，均未复现）；`PLAY_RETRIES` 默认 2 评估数据点已收（本轮救回 `sunan_web` 1 个，2 个用尽后单画像补跑即过；暂不改）。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [下一步待实现](docs/20261218-1459-下一步待实现-Doubao.md)、[当前开发进度](docs/20261218-1459-当前开发进度-Doubao.md)、[线上全量回归报告](docs/20261218-1459-线上全量11画像回归-v3.5.179-Doubao.md)。

**上一状态（v3.5.179 源码与部署，2026-12-18 13:13）**：0 孤儿、0 断链（637 节点 / **979 条边**），三线 then/else 全覆盖，结局屏有心动小结；v3.5.179 已部署核对 + 线上 `fast` 冒烟通过（同一 kind 玩法浮层重复 `createShell` 先收旧层，P2 #12 完成；`npm test` 157/157、lazy-csp 22/22、audit 637/637 + 979 边，指纹 `3.5.179-7047c96c`；`89473d9` 推双远端，13:15:10 CST `/VERSION=3.5.179`、health `version=3.5.179`/`database=ok`、首页指纹 6 处、post/engine/sw/gamekit 与本地一致，`fast` 重开 1 次后 206 步/62.9s/0 报错 → `shiyu_normal`）；最近线上全量 v3.5.178 为 **11/11、0 报错、3,891 步**（首轮 10/11 + `shiyu_bad` 单画像补跑 1/1）。

1. **P0 部署与线上验证**：v3.5.179 部署核对 + 线上 `fast` 冒烟已完成（13:15–13:16 CST，重开 1 次后 206 步/62.9s/0 报错 → `shiyu_normal`）；v3.5.179 线上全量 11 画像回归待跑。入口层抖动口径同 v3.5.178（P0 #3 维持收窄到 Instabox 盒子 / 隧道入口层，产品代码暂不动，验收侧重试封装已落地 v3.5.176）。
2. **P1 `affection` 定位（需拍板）**：现在能补满 10，但只显示，不参与判定；要不要让它影响结局分支是玩法变更，拍板前不碰。另：是否对外发版（待拍板）；Safari / iOS 真机覆盖空白。
3. **P2 工程存量**：`lazy-csp.e2e.mjs` 1,500+ 行 / 22 条待拆；`createShell` 同 kind 去重已完成（v3.5.179）；`WAIT_TIP.delay` 等看护常量收口暂不动；两条未定性（`sunan` 2 浮层 / `constellation` 截选项，均未复现）；`PLAY_RETRIES` 默认 2 评估数据点已收（暂不改）。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [下一步待实现](docs/20261218-1313-下一步待实现-Doubao.md)、[当前开发进度](docs/20261218-1313-当前开发进度-Doubao.md)、[同 kind 玩法浮层重复创建先收掉旧层](docs/20261218-1313-重复创建同种玩法浮层先收掉旧层-v3.5.179-Doubao.md)。

**上一状态（v3.5.178，2026-12-18 13:02，验证轮）**：0 孤儿、0 断链（637 节点 / **979 条边**），三线 then/else 全覆盖，结局屏有心动小结；线上 v3.5.178 **全量 11 画像 11/11、0 报错、3,891 步**（首轮 10/11 + `shiyu_bad` 单画像补跑 1/1，落点与 v3.5.175 基线一致；等加载仅 `fast` 3 拍 0.2s 级）；构建脚本单跑自动重算指纹（v3.5.178，P2 #14 完成）；玩法浮层退出后焦点已交还新节点（v3.5.177，P2 #17 完成）。

1. **P0 线上观察**：v3.5.178 全量回归入口失败 9 次 / 21 次导航尝试（约 43%），同期 `/VERSION` 探活 6 次 2 次 6s 超时、成功时 1.10–1.29s，单局耗时较基线偏慢但进页后 chunk/剧本/标题加载全为 1 次成功 0 超时——已收窄到 Instabox 盒子 / 隧道入口层，产品代码暂不动，验收侧重试封装已落地 v3.5.176，后续看盒子侧。
2. **P1 `affection` 定位（需拍板）**：现在能补满 10，但只显示，不参与判定；要不要让它影响结局分支是玩法变更，拍板前不碰。另：是否对外发版（待拍板）；Safari / iOS 真机覆盖空白。
3. **P2 工程存量**：`lazy-csp.e2e.mjs` 1,400+ 行待拆；`createShell` 同 kind 去重；`WAIT_TIP.delay` 等看护常量收口；两条未定性（`sunan` 2 浮层 / `constellation` 截选项，均未复现）；`PLAY_RETRIES` 默认 2 评估数据点已收（暂不改）。
4. **P3 内容余量**：诗雨 7,891（剩 109）、夏织 7,986（剩 14）、苏念 7,999（剩 1）；加字一律同线先减。

详见 [下一步待实现](docs/20261218-1302-下一步待实现-Doubao.md)、[当前开发进度](docs/20261218-1302-当前开发进度-Doubao.md)、[线上全量回归报告](docs/20261218-1302-线上全量11画像回归-v3.5.178-Doubao.md)。

**上一状态（v3.5.178，2026-12-18 11:18）**：0 孤儿、0 断链（637 节点 / 979 条边），三线 then/else 全覆盖，结局屏有心动小结；线上 v3.5.178 已部署核对（`/VERSION=3.5.178`、health `version=3.5.178`/`database=ok`、首页 `3.5.178-56f03748` 6 处、engine/sw 与本地逐字节一致），`fast` 冒烟第 1 次 goto 超时自动重开 1 次后通过 202 步/60.1s/0 报错 → `shiyu_normal`；构建脚本单跑自动重算指纹（v3.5.178，P2 #14 完成）；玩法浮层退出后焦点已交还新节点（v3.5.177，P2 #17 完成）；v3.5.176 线上全量合并 11/11、0 报错、3,730 步。

**上一状态（v3.5.177，2026-12-18 10:57）**：0 孤儿、0 断链（637 节点 / 979 条边），三线 then/else 全覆盖，结局屏有心动小结；线上 v3.5.177 已部署核对（`/VERSION=3.5.177`、health ok、首页 `?v=3.5.177-92490c7d`、post/engine 含 `focusNodeContent`），`fast` 冒烟 207 步/67.3s/0 报错 → `shiyu_normal`；v3.5.176 线上全量合并 11/11、0 报错、3,730 步（`explore` 补跑第 3/3 次过）；玩法浮层退出后焦点已交还新节点（v3.5.177，P2 #17 完成）。

**上一状态（内容路线，2026-12-09 起）**：三线按骨架 4 章 × 8 场景、每线 7,000–8,000 字扩写，每线 3 个中段选择 + 1 个最终三选一、各 3 结局；v3.5.107 后三线全部进入区间。

**v3.5.71 持久化环境修复（2026-12-08 13:54 CST，13:57 CST 已部署）**：`test:persistence` 已从“浏览器启动失败”修到 **8/8**；测试会自动在用户缓存/盒子预装目录找可用 Chromium，刷新后先加载 post 等完整 `Saves` 再断言关键词/槽位。顺带修掉 `window.__game.saveToSlot()` 在浮层关闭时的 `overlayBody` 空引用；正常存档浮层保存仍刷新槽位。**P0（已完成）**：线上 `/VERSION=3.5.71`、首页指纹 `3.5.71-f0b489d8`、health 3.5.71 均核对；390×844 实际开局后，浮层关闭直写槽位成功、打开浮层 9 槽位正常渲染、错误 0。**P1**：可把 `findChromiumExecutable()` 抽到共享 helper，减少其他浏览器测试同类环境坑；单独做、逐个回归。**P2**：持久化测试 48.5s，可只让第 4/5 节加载 post 缩短，但不能把关键词断言退回标题门面。详见 [持久化环境修复](docs/20261208-1354-持久化环境修复-v3.5.71-Doubao.md)、[下一步](docs/20261208-1354-下一步待实现-Doubao.md)。

**上一状态（v3.5.70 压缩库去重已上线，2026-12-08 13:37 CST）**：post 不再重复打包 `fflate`/`save-codec`，raw 省 34,495 B、Brotli 省 11,980 B；title 与首屏 4 请求不变。线上已核对 `/VERSION=3.5.70`、health 3.5.70、post 182,250 B 且 `fflate` 命中 0；线上压缩设置专项 `textSpeed=43`、`codecSame=true`、`fflateSame=true`、错误 0。**P1**：评估 fflate 按需 chunk（仅 localStorage 出现 `ZL1:` 才加载）或最小 ESM 构建；必须同时看压缩设置用户的 `titleReady`、首次点击与设置生效，不能只砍体积。**P2**：补 `test:persistence` 的 Playwright `chromium_headless_shell-1248`，或给测试加完整 Chromium `executablePath` 回退。详见 [压缩库去重](docs/20261208-1332-压缩库去重-v3.5.70-Doubao.md)、[下一步](docs/20261208-1332-下一步待实现-Doubao.md)。

**v3.5.69 弱网点击已测（2026-12-08 11:12 CST，只读，本地同代码）**：48/48 点击早于 `Engine.ready`；`title+200` 的 on 臂 Engine 被 story 在途拖慢 **+115.3ms（4G）/+268.2ms（Fast 3G）**，但 `click→story` 仍省 **510.0/1326.6ms**；`interactive+800` 4G story 6/6 已完成（25.5ms）、Fast 3G 6/6 在途（318.9ms）；story 48/48 仅 1 条请求。**下一步 P0**：主站 12:53:47 CST 冷却结束后，用同一脚本线上复跑 4G/Fast 3G，确认 edge TTFB 下早点击 Engine 延迟是否仍为百毫秒级；P1 才考虑“点击时取消/降速 story 预取”的 A/B（需同时看 `Engine.ready` 与首个剧情节点可见时间，不能只看 click→story）。详见 [弱网点击](docs/20261208-1112-弱网点击竞争-v3.5.69-Doubao.md)、[证据](qa-results/story-prefetch-weak-click-20261208/README.md)。

**v3.5.69 弱网首屏复核（2026-12-08 10:33 CST，只读）**：4G/Fast 3G 各 6×2 已完成，首屏无回归：titleReady 前 story **0B**、24/24 LCP 早于 story、总字节 281,510B 与 story 87,700B×1 两臂相同；4G titleReady +140.5ms/LCP -24ms、Fast 3G -199.1ms/-232ms，方向相反且 CI 含 0。**不调 rIC timeout**。下一步 P0 改为弱网点击与 `Engine.ready` 竞争：on 臂 12/12 在 post/engine 在途时发 story；建议在 Fast 3G 下 `interactive+800ms`/`titleReady+200ms` 点击，记录 engine 完成、click→story、story 是否仍 1 条。详见 [弱网首屏](docs/20261208-1033-弱网首屏测量-v3.5.69-Doubao.md)、[证据](qa-results/story-prefetch-weak-network-20261208/README.md)。

**v3.5.68 剧情包传输测量（2026-12-08 09:41 CST，只读）**：`story.bundle.js` gzip 87,700B / 解码 302,832B；真实点击 6 次 click→story 中位 **878ms**，其中 story 传输 **763ms（87%）**、TTFB **690ms**、下载仅 87ms；6/6 次点击时 story 请求尚未开始。只 preload 字节原型（不执行）baseline **1,077→172ms（-84%）**，story 仍 1 条请求、点击前 Engine.ready=false、CSS 仍 print；代价是标题页多 87.7KB，与 post/engine 并发。落地前需补 titleReady/LCP/弱网 A/B，待拍板。另发现 `sw.js` story 预缓存用指纹、运行时用 `?v=3.5.68`，缓存键不一致。详见 [剧情包传输](docs/20261208-0941-剧情包传输测量-Doubao.md)、[证据](qa-results/story-transfer-20261208/README.md)。

**v3.5.68 首帧预取（2026-12-08 09:22 CST，已上线）**：click→story 中位 **1021.4→899.2ms（-122.2ms，-11.96%）**，绝对 story-start 中位 **4039.1→3774.5ms（-264.6ms）**；`prefetch-game` 比 titleReady 早 **217.8ms**；post/engine 各 1 次请求。限制：6×2、两个网络尖刺保留、只测 Chromium、北京 VM、`interactive+800ms` 点击锚点；Safari/iOS、Firefox 未测。下一步优先**边缘/CDN**和 **post 67KB 传输**，不再继续提前触发点；title 合并/主包 A/B、首张 CG 单独拆仍待做。详见 [首帧预取](docs/20261208-0922-首帧预取-v3.5.68-Doubao.md)、[下一步](docs/20261208-0922-下一步待实现-Doubao.md)。

**上一状态（v3.5.67）标题可见后预取（2026-12-08 09:05 CST，已上线）**：click→story 中位 **1541.6→970.3ms（-571.3ms，-37.1%）**；post/engine 各 1 次请求，预取阶段不执行、不切 CSS。限制：3×2、只测 Chromium、北京 VM、`CLICK_DELAY_MS=800` cap 在自动预热前；Safari/iOS、Firefox 未测。下一步候选：预取 story 是否值得、title 合并/主包 A/B、首张 CG 单独拆。详见 [可见后预取](docs/20261208-0905-可见后预取-v3.5.67-Doubao.md)、[下一步](docs/20261208-0905-下一步待实现-Doubao.md)。

**边缘方案调研（2026-12-08 08:35 CST，只读）**：北京→Instabox 首字节 0.9–1.1s；腾讯云上海 TTFB 142ms（热）/224–418ms（冷），但 5MB HTTP 下载 10.32s（约 4.1Mbps），15.1MB 首访约 30s，**全量迁移前必须先升带宽**；香港路径参考 TTFB 0.2–0.3s。推荐先试 EdgeOne/ESA“全球（不含中国大陆）”CNAME + 静态缓存，`/api/` 回源 Instabox；Cloudflare 免费版实测 0.63s 不推荐，CloudFront 中国区已停止接新客户。详见 [边缘方案调研](docs/20261208-0835-边缘方案调研-Doubao.md)。

**首屏耗时拆分（2026-12-08 08:40 CST，只读）**：10 次中位 TTFB 1408ms、标题可见 1884ms、LCP 1900ms、`Engine._titleReady` 2129ms；2KB `main.bundle.js` 仍等首字节 354ms；点击“开始新游戏”到剧情 1665ms，打开到剧情约 3.8s。CSS/字体不在 LCP 关键路径；先动 edge、title、post/engine。详见 [首屏耗时拆分](docs/20261208-0840-首屏耗时拆分-v3.5.66-Doubao.md)。

**当前状态（v3.5.66，2026-12-08 07:55 CST）**：5 首 BGM 已压到 96kbps Vorbis，总 8,378,120→4,925,021B（-41.22%），版本化 `?v=` 绕过 immutable 并清理旧 BGM 缓存；`npm test 93/93`、`test:e2e 1/1`、`test:lazy:csp 3/3`、4G 预算 420ms/5.4MB、`test:account 36/36`、`test:cloud 7/7`；07:54:24 CST 部署 `result=OK`、`SELFCHECK 5/5`，线上 `/VERSION=3.5.66`。下一步主项：Safari/iOS 真机 BGM、人工听感/ABX 拍板、线上首播量化；q1/80k 与 Opus 48k 仅作备选，未拍板前不改。详见 [下一步待实现](docs/20261208-0755-下一步待实现-Doubao.md)。

**上一状态（v3.5.65，2026-12-08 07:35 CST）**：title preload 已上线，`fetchpriority="low"`；A/B title 就绪提前约 330ms、bootHidden 提前约 71ms；`npm test 92/92`、`test:e2e 1/1`、`test:lazy:csp 3/3`、4G 预算 PASS、`test:account 36/36`、`test:cloud 7/7`；07:33:23 CST 部署 `result=OK`、`SELFCHECK 5/5`，线上 `/VERSION=3.5.65`、health 3.5.65。下一步主项是跨太平洋边缘（香港/新加坡或 Cloudflare），需拍板；可选补 Safari/iOS 与带 SW 二次访问。详见 [下一步待实现](docs/20261208-0735-下一步待实现-Doubao.md)。

**上一状态（v3.5.63，2026-12-08 06:38 CST）**：前端已按 429 退避：标准 `Retry-After` 优先、JSON `retryAfter` 兜底；按 `login`/`login:<username>`/`register`/`recover`/`account`/`upload` 分作用域；倒计时、按钮禁用、访客输入保留、自动上传顺延；e2e 2/2、`npm test` 91/91、`test:account` 36/36；06:38:53 CST 已部署，线上 `/VERSION=3.5.63`、health 3.5.63，盒内 `result=OK`、`SELFCHECK 5/5`。剩余可选：退避常量统一来源、用户名级锁定精确化、退避持久化、跨源 expose。

**上一状态（v3.5.62，2026-12-08 05:57 CST）**：429 已补标准 `Retry-After`（秒），登录锁定与上传限流响应头均与 JSON `retryAfter` 同值；本地 900、线上 899；05:57 CST 已部署，线上 `/VERSION=3.5.62`、health 3.5.62、首页 200，盒内 `result=OK`、`SELFCHECK 5/5`。剩余可选：跨源 expose、`RateLimit-*` 配额头；限流持久化仍按原拍板不做。详见 [下一步待实现](docs/20261208-0554-下一步待实现-Doubao.md)。

**上一状态（v3.5.61，2026-12-08 05:15 CST）**：reset 失败负例已并入默认全量主流程，**254 通过 / 0 失败**；`test-auto-rollback` 4/4；05:15 CST 已部署，线上 `/VERSION=3.5.61`、health 3.5.61、首页无兜底标记，盒内 `result=OK`、`SELFCHECK 5/5`。剩余可选：共用 reset 断言函数、同步中断/磁盘满故障注入、备用站配置化。详见 [下一步待实现](docs/20261208-0512-下一步待实现-Doubao.md)。

**上一状态（v3.5.49，2026-12-07 18:34 CST 线上验收）**：`MULTI TAB | 本地 1/1 + 线上 1/1 | dirty=true | dirtyGen+ | 待同步 | cloud restore dirty=false | npm 91/91`。账号模块新增 `storage` 监听；另一标签写 `gayme_cloud_dirty=1` 后，本标签补 `dirty=true`、`dirtyGen` 前进、提示「本机存档已变化，待上传到云端」，面板已挂载时立即重绘；接收标签不重复排自动上传，避免两个标签并发 PUT。本地 e2e 同一浏览器上下文第二标签验证；18:34 CST 线上真实临时账号重跑：A 导入 `dirty=true`/`dirtyGen=2`，B `dirty=true`/`dirtyGen=1`/面板「待同步」，第二设备恢复 `dirty=false`，注销 200、旧会话 `user=null`、控制台错误 0，账号已清理。版本 `3.5.49`、指纹 `3.5.49-1ec98087`；下一步：跨标签上传锁、导入标签提前关闭时的自动补传。详见 [多标签待同步](docs/20261207-1821-多标签待同步-v3.5.49-Doubao.md)、[当前开发进度](docs/20261207-1821-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1821-下一步待实现-Doubao.md)、[证据](qa-results/local-import-dirty-20261207/README.md)。

**上一状态（v3.5.48，2026-12-07 18:06 CST）**：`IMPORT DIRTY | 1/1 | dirty=true | gayme_cloud_dirty=1 | dirtyGen+ | 待同步 | cloud restore dirty=false | npm 91/91`。`Saves.importData()` 成功后补发 `sakura:saved`（`detail.imported=true`），账号监听标脏并排定自动同步；账号面板已挂载时主动重绘并提示「备份已导入，待上传到云端」；云端恢复继续用 `state.suppressSync` 跳过标脏、成功后清 dirty。e2e 用真实 `#cfg-import-file` 导入修改过槽位的备份，断言面板「待同步」与 `gayme_cloud_dirty=1`，并反向断言第二设备云恢复 `dirty=false`。版本 `3.5.48`、指纹 `3.5.48-57e33fde`；本地同代码 1/1；已推送 `a69620e` 并部署（18:12 CST，`/VERSION=3.5.48`、`/api/health` 正常），线上真实账号导入待验（v3.5.49 线上验收已覆盖同一导入标脏路径）。下一步：线上临时账号导入标脏、自动同步开启时是否自动上传、多标签导入补标脏。详见 [修本地导入标脏](docs/20261207-1806-修本地导入标脏-v3.5.48-Doubao.md)、[当前开发进度](docs/20261207-1806-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1806-下一步待实现-Doubao.md)、[证据](qa-results/local-import-dirty-20261207/README.md)。

**上一状态（v3.5.47，2026-12-07 17:45 CST）**：`PERSIST UNCERTAIN | 5/5 | online refresh 20/20 | online 6MiB refresh 22/22 | 6291456B | 9 slots/1800 | put 1 | stale conflict rev5 | dirty false`。待核对上传改为按账号写入 `localStorage["gayme_upload_uncertain"]`：只存 `sha256 + baseRevision + gen + 稳定内容指纹`，不存整包；刷新/重开页面后启动阶段直接用 `/api/auth/me` 的云端 revision+sha256 比对，一致立即收尾，不额外 GET、不重复 PUT、不误弹冲突；本机换档则旧状态作废并进入冲突选择。稳定指纹排除 `exportedAt` 与页面加载/卸载会变的自动进度、统计记录。主站已于 16:48 CST 上线 v3.5.47；17:32 CST 真实主站临时账号验证刷新自动收尾 **20/20**（rev2、PUT 仍 1、无冲突、待核对键清除、注销 401）；17:45 CST 同版本真实主站 **6 MiB 刷新 22/22**（精确 6,291,456 B、9 槽/1800 条、PUT 仍 1、rev2、无冲突、注销 401）。下一步：真机、微信内置浏览器与 30s 默认超时；多标签待核对键作用域。详见 [待核跨刷新](docs/20261207-1613-待核跨刷新-v3.5.47-Doubao.md)、[线上 6 MiB 刷新](docs/20261207-1745-线上6兆刷新-v3.5.47-Doubao.md)、[当前开发进度](docs/20261207-1613-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1613-下一步待实现-Doubao.md)、[证据](qa-results/cloud-refresh-online-6mib-20261207/README.md)。

**上一状态（v3.5.46，2026-12-07 15:36 CST）**：`OFFLINE RECONCILE | 9/9×2 | 6MiB 9 slots/1800 | long-offline rev4 no second PUT | errors 0`。长断网恢复后自动比对 sha256：上传超时且核对 GET 也失败时只记 `sha256 + baseRevision + dirtyGen`；恢复网络重试前先 `GET /api/saves`，一致直接成功，不一致才冲突，仍连不上不 PUT。详见 [长断网自动核对](docs/20261207-1536-长断网自动核对-v3.5.46-Doubao.md)、[当前开发进度](docs/20261207-1536-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1536-下一步待实现-Doubao.md)、[证据](qa-results/cloud-offline-reconcile-20261207/README.md)。

**上一状态（v3.5.45，2026-12-07 14:58 CST）**：`HIGH ENTROPY | decision 按配额 | local-with-data 7/7 | empty-device 5/5 | compressed ~5.13M chars | deleted=true`。高熵 6 MiB 已按配额验收通过：只要求配额不足时安全失败、旧档不丢、提示正确，不要求任何 6 MiB 包必然失败，不引入 IndexedDB/分片。详见 [高熵验收口径拍板](docs/20261207-1458-高熵验收口径拍板-Doubao.md)、[当前开发进度](docs/20261207-1458-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1458-下一步待实现-Doubao.md)、[证据](qa-results/account-online-high-entropy-20261207/README.md)。

**上一状态（v3.5.44，2026-12-07 13:26 CST）**：`ONLINE LARGE | cases 4/4 | PUT 200/413 | exact 6291456B | rev1 | 9 slots/1800 history | deleted=true`。线上正式账号的 9 槽/6 MiB 大包上传、6 MiB+1 拒绝与注销清理已补；下一步补第二设备恢复 6 MiB、6 MiB 上传超时/长断网、真实 9 槽 localStorage 容量与真机，并继续拍板旧空槽语义。详见 [线上大包闭环](docs/20261207-1326-线上大包闭环-v3.5.44-Doubao.md)、[当前开发进度](docs/20261207-1326-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1326-下一步待实现-Doubao.md)、[证据](qa-results/account-online-large-20261207/README.md)。

**上一状态（v3.5.43，2026-12-07 13:02 CST）**：`ONLINE LOOP | cases 5/5 | rev1 → offline no-rev → rev2 | msg y=524-561 | deleted=true`。线上正式账号闭环已补：真实主站注册临时账号、上传 rev1、断网失败提示首屏可见、恢复网络 rev2、注销清云端；`pageErrors=0`、`consoleErrors=0`、`httpErrors=0`。临时账号 `loop19695430` 已删除。下一步补真机/微信内置浏览器、9 槽/6 MiB 大包与上传超时重试，并继续拍板旧空槽语义。详见 [线上正式账号闭环](docs/20261207-1305-线上正式账号闭环-v3.5.43-Doubao.md)、[当前开发进度](docs/20261207-1305-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1305-下一步待实现-Doubao.md)、[证据](qa-results/account-online-loop-20261207/README.md)。

**上一状态（v3.5.43，2026-12-07 12:55 CST）**：`MESSAGE MOVE | old y=1639.78 → new y=524-561 | viewport 844 | account e2e 1/1 | weaknet 4/4`。已登录账号面板的上传/恢复提示已紧贴云存档操作按钮，390×844 首屏无需滚动；登录/注册/找回码页提示仍在表单底部，是否统一上移待拍板。下一步补真机/微信内置浏览器复测、线上正式账号离线上传失败闭环，并继续拍板“全手动槽删光但自动进度仍在时上传清空云端手动槽”的旧语义。详见 [提示上移](docs/20261207-1255-提示上移到云存档操作区-v3.5.43-Doubao.md)、[当前开发进度](docs/20261207-1255-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1255-下一步待实现-Doubao.md)、[证据](qa-results/account-message-move-20261207/README.md)。

**上一状态（v3.5.41，2026-12-07 11:09 CST）**：`CONCURRENCY | cases 6/6 | api 1×200 + 5×409 | read 20/20 | ui 1 win 1 conflict | force rev5 | auto rev6 | pageErrors 0`。并发链路在单 Node 进程 + 临时 SQLite 下通过；下一步先拍板是否改事务内 revision 比对以支持多进程，再补双 force、9 槽/6 MiB 与弱网并发。详见 [并发验收](docs/20261207-1109-并发验收-v3.5.41-Doubao.md)、[当前开发进度](docs/20261207-1109-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1109-下一步待实现-Doubao.md)、[证据](qa-results/cloud-concurrent-20261207/README.md)。

**上一状态（v3.5.41，2026-12-07 10:54 CST）**：`EMPTY SLOT | cases 11/11 | holes 4/9 rev1 | restore 4/9 | delete rev2 3/9 | all-empty rev3 0/9 | pageErrors 0`。9 槽空槽链路已跑通；测试用临时 SQLite，未写线上账号库。下一步先拍板“全手动槽删光但自动进度仍在时是否允许清空云端手动槽”，再补无自动进度的空覆盖 UI、损坏导入、9 槽弱网与并发删除。详见 [空槽验收](docs/20261207-1054-空槽验收-v3.5.41-Doubao.md)、[当前开发进度](docs/20261207-1054-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1054-下一步待实现-Doubao.md)、[证据](qa-results/cloud-empty-slot-20261207/README.md)。

**上一状态（v3.5.41，2026-12-07 10:31 CST）**：`WEAKNET | main 4G/background/offline 6/6 | cloud 4/4 | slow 2557ms | offline no-rev | retry rev3 | pageErrors 0`。主站弱网/后台与云存档单槽弱网均通过；上传失败提示位置待拍板。详见 [弱网验收](docs/20261207-1031-弱网验收-v3.5.41-Doubao.md)、[当前开发进度](docs/20261207-1031-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1031-下一步待实现-Doubao.md)、[证据](qa-results/cloud-weaknet-20261207/README.md)。

**上一状态（v3.5.41，2026-12-07 10:09 CST）**：`FALLBACK LIVE | gh-pages 6888dea→eb77c60 | files 217 | bytes 22128544 | verify 5/5 | local play y | live play y`。备用站已增量到 3.5.41，线上 `/VERSION=3.5.41`、`js/account.js` 含 `request_too_large`，本地与线上均开局到 `prologue_2`；只改 7 个文件，根跳转页/`_headers`/`.nojekyll` 未动。下一步补主站正式账号超大存档闭环、fallback 完整整局与真实 409 SW 302。详见 [备用站 3.5.41 上线验证](docs/20261207-1009-FALLBACK-3.5.41上线验证-Doubao.md)、[当前开发进度](docs/20261207-1009-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-1009-下一步待实现-Doubao.md)、[证据](qa-results/fallback-3.5.41-20261207/README.md)。

**上一状态（v3.5.41，2026-12-07 09:45 CST）**：`LARGE SAVE UI | exact 6MiB 200 | 6MiB+1 413 | ~9MiB body 413 | uiBodyText true | health 200 | localQuota false | recovery rev3 | pageErrors 0`。9 MiB 请求体补齐 UI 文案，不再回落为网络错误；`test:cloud:large` 1/1，`test:cloud` 7/7、`test:account` 36/36、`test:account:e2e` 1/1。提交 `1d69f58`，三远端已推送；09:51 CST 自动部署后 `/VERSION=3.5.41`、health 3.5.41、线上 account.js 文案已核对。下一步补线上正式账号超大存档闭环、真实 9 槽 localStorage 容量、上传中断重试、弱网与并发冲突。详见 [补超大存档文案](docs/20261207-0945-补超大存档文案-v3.5.41-Doubao.md)、[当前开发进度](docs/20261207-0945-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0945-下一步待实现-Doubao.md)、[证据](qa-results/cloud-large-save-3.5.41-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 09:26 CST）**：`LARGE SAVE | exact 6MiB 200 | 6MiB+1 413 | ~9MiB body 413 | health 200 | localQuota false | recovery rev3 | pageErrors 0`。超大存档隔离库边界已跑通；测试用临时 SQLite，未写线上账号库。下一步补线上临时账号超大存档闭环、真实 9 槽 localStorage 容量、上传中断重试、弱网与并发冲突。详见 [超大存档测试](docs/20261207-0926-超大存档测试-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0926-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0926-下一步待实现-Doubao.md)、[证据](qa-results/cloud-large-save-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 09:10 CST）**：`NINE SLOTS | slots 9 | upload rev1 | restore 9/9 | load 9/9 | single-slot rev2 | pageErrors 0`。9 槽云存档闭环已跑通；测试用临时 SQLite，未写线上账号库。下一步补线上临时账号 9 槽闭环、9 槽多历史版本/删除空槽/超大存档/弱网/并发冲突。详见 [9 槽云存档测试](docs/20261207-0910-9槽云存档测试-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0910-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0910-下一步待实现-Doubao.md)、[证据](qa-results/cloud-nine-slots-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 08:58 CST）**：`CLOUD SAVE | test:cloud 7/7 | account 36/36 | health 200/3.5.40/db ok | unauth 401 | account flag on`。云存档 7 项浏览器回归与账号 API 36 项全部通过；测试用临时 SQLite，未写线上账号库。下一步补线上临时账号“注册→上传→第二设备恢复→注销”闭环，以及超大存档、弱网、并发冲突与 9 槽全量覆盖。详见 [云存档测试](docs/20261207-0858-云存档测试-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0858-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0858-下一步待实现-Doubao.md)、[证据](qa-results/cloud-save-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 08:47 CST）**：`FALLBACK RUN | verify 5/5 | version 3.5.40 | sw controller refresh2 | save/load pass | true_unbroken 11 | pageerror 0`。线上备用站已从只做冒烟提升到普通分支 + 槽位 0 存读档实跑；三线 GOOD 仍是夹具预置。下一步补自然三线同档 → 真结局 → 后日谈、普通分支另外两个文案、备用站 `true_end`/`afterword`/完整整局与 9 槽存读档。详见 [备用站实跑](docs/20261207-0847-备用站实跑-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0847-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0847-下一步待实现-Doubao.md)、[证据](qa-results/fallback-run-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 08:29 CST）**：`LOCAL BUILD | fingerprint 3.5.40-995b69b9 | tracked-diff 0 | true_unbroken 11 | pageerror 0`。隔离本地构建与入库 v3.5.40 逐字节一致，普通分支在本地到“未 破 环”；三线 GOOD 仍是夹具预置。下一步补自然三线同档 → 真结局、普通分支另外两个文案、后日谈其余选项/retry、fallback。详见 [本地构建验证](docs/20261207-0829-本地构建验证-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0829-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0829-下一步待实现-Doubao.md)、[证据](qa-results/local-build-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 08:20 CST）**：`TRUE_UNBROKEN | id true_unbroken | type LOOP ENDING | nodes 11 | pageerror 0`。主站已从“★ 真结局 ★”入口走普通选项到“未 破 环”；三线 GOOD 是夹具预置，且普通分支不会解锁 `true_end`/后日谈。下一步补自然三线同档 → 真结局、普通分支另外两个文案、后日谈其余选项/retry 分支、本地/fallback。详见 [普通分支实跑](docs/20261207-0820-普通分支实跑-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0820-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0820-下一步待实现-Doubao.md)、[证据](qa-results/normal-branch-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 08:10 CST）**：`AFTERWORD | id afterword | nodes 26 | games 5/5 | pageerror 0`。主站已从“樱海后日谈”入口实际走到结局页，但 `true_end` 是夹具预置。下一步补自然三线同档 → 真结局 → 后日谈、`true_unbroken` 普通分支、后日谈其余选项/retry 分支、本地/fallback 后日谈。详见 [后日谈实跑](docs/20261207-0810-后日谈实跑-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0810-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0810-下一步待实现-Doubao.md)、[证据](qa-results/afterword-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 08:00 CST）**：`TRUE END | id true_end | nodes 15 | pageerror 0`。主站已从标题“★ 真结局 ★”入口实际走到 `true_break_ending`，但前置三线 GOOD 与合成材料是测试夹具预置。下一步补“自然三线同档”、`true_unbroken` 普通分支、后日谈、本地/fallback 真结局，并评估把真结局夹具收敛为可重复测试。详见 [真结局实跑](docs/20261207-0800-真结局实跑-v3.5.40-Doubao.md)、[当前开发进度](docs/20261207-0800-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0800-下一步待实现-Doubao.md)、[证据](qa-results/true-end-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 07:19 CST）**：`FULL PLAY | local 5/5 PASS | main lazy PASS | main careful PASS | endings shiyu_good/sunian_good | console errors 0`。本地五画像全部到结局；主站 `lazy` 与 `careful` 均到 `shiyu_good`，`careful` 实际完成 45 个玩法。下一步补主站 `explore/loop/fast`、`true_end`/后日谈、fallback 整局与存档、真实 409 的 SW 302。详见 [五画像整局与主站通关](docs/20261207-0719-五画像整局与主站通关-Doubao.md)、[当前开发进度](docs/20261207-0719-当前开发进度-Doubao.md)、[下一步待实现](docs/20261207-0719-下一步待实现-Doubao.md)、[证据](qa-results/full-play-20261207/README.md)。

**上一状态（v3.5.40，2026-12-07 04:44 CST）**：`SW 409 AUTO | 302 y | fallback 3.5.40 y | play y | 503 fallback-unavailable y | harddown y | fallback verify 5/5`。主站与 fallback 均已到 3.5.40；下一步做真实 InstaBox 409、首访无 SW、fallback 整局通关/存档/音频与 60 秒自恢复验证。详见 [FALLBACK 3.5.40 上线验证](docs/20261207-0444-FALLBACK-3.5.40上线验证-Doubao.md)、[下一步待实现](docs/20261207-0405-下一步待实现-Doubao.md)。

**上一状态（v3.5.39，2026-12-07 01:16 CST）**：`FALLBACK LIVE | gh-pages 51733c1 | files 217 | bytes 22074007 | verify 5/5`。已真实推送 GitHub Pages，验证脚本首轮识别旧页/404、15 秒后 PASS；下一步做真实浏览器 SW 302 硬断复测与 fallback 可玩性冒烟。详见 [上线验证](docs/20261207-0116-FALLBACK-3.5.39上线验证-Doubao.md)、[下一步待实现](docs/20261207-0116-下一步待实现-Doubao.md)。

**上一状态（v3.5.38，2026-12-06 19:43 CST）**：`MIRROR C SW | line 179 | mode 302 | loop-guard y | local-ok y | cycles 3/0`。`fallbackDocument()` 改为 302 跳独立兜底页（先 HEAD 探活），COOLDOWN_PAGE 自身直通防环；真实 Pages 3 轮、同源模拟 3 轮、离线回归 7/7。未部署、未推 gh-pages；C staging 仍是 3.5.37 快照。详见 [MIRROR C SW](docs/20261206-1943-MIRROR-C-SW-302防环-v3.5.38-Doubao.md)。

**上一状态（v3.5.37，2026-12-06 16:11 CST）**：`RECOVER AUTO | probe y | auto-jump y | quiet-fail y | path /home/user/gayme-v3470/qa-results/recover-auto-20261206`。兜底页每 60 秒探 `/VERSION`，恢复后自动跳；503/断网/CORS/脏正文均静默；线上已实测自动回跳。详见 [兜底页自恢复](docs/20261206-1611-兜底页自恢复-v3.5.37-Doubao.md)。

**上一状态（v3.5.36，2026-12-06 15:44 CST）**：`OFFLINE UX | harddown text | online-ok y | nav-fallback y | path /home/user/gayme-v3470/qa-results/offline-ux-20261206`。主站硬断时 SW 优先返回独立兜底页正文，不再显示缓存标题页；兜底页不可达才回退缓存 index，真离线仍可玩。409 分支与缓存策略未改。详见 [主站硬断导航回落](docs/20261206-1544-硬断导航回落-v3.5.36-Doubao.md) 与 [下一步待实现](docs/20261206-1544-下一步待实现-Doubao.md)；线上已核对 `/VERSION=3.5.36`、SW active、页面 `v3.5.36 · Demo`。
**更早状态（v3.5.55，2026-12-06 15:16 CST）**：`FALLBACK PAGE | page-ok y | 409-ux text | url https://pixian5.github.io/gayme/fallback/ | path /home/user/gayme-v3470/fallback/index.html`。已安装 SW 的复访用户遇到 409 时看到站点兜底文案与预计恢复时间；首访没有 SW 仍会看到平台 409，平台若空白则首访仍可能空白。详见 [409 冷却兜底页](docs/20261206-1516-409冷却兜底页-v3.5.55-Doubao.md) 与 [下一步待实现](docs/20261206-1516-下一步待实现-Doubao.md)；外部 monitor 仍首选 UptimeRobot（账号待注册）。
iPhone 仍锁屏 **0/11**，Android 真机 **0/8**（无 KVM、adb offline），不冒充真机。
- **部署自检已知限制**：盒子只做部署核验，INP/首样本留在本地或 CI 测；补 node 仅为备选方案，详见 [部署待办（已知限制）](docs/部署待办-3.5.10到3.5.14.md)。
- 评估在盒子 cron 拉取后、部署前插入 `npm test` 门禁（当前任何提交含 docs-only 都会直接上线）；见 [部署待办（已知限制）](docs/部署待办-3.5.10到3.5.14.md)。

**当前阶段：内部技术测试。** 只验证稳定性、数据安全、离线/弱网、部署回滚、兼容性与异常输入；
不提供公开下载或对外入口。`LICENSE` / `NOTICE` 仅作为仓库文档。tag `v3.4.74` 只作版本快照，不代表发行。

**已完成 P0**：
- 账号数据破坏性 17 项、离线 1/1、弱网 390×844/400ms/800kbps 可开局。
- 安全冒烟 14/14：目录穿越、XSS、CSRF/Origin、畸形/超大 JSON、越权设备、导出泄露全拒绝。
- 兼容矩阵 4/4：Android Chrome、iOS Safari、macOS Safari、Firefox；开局/快存读档/设置/账号入口/音频均可用。
- 低配 4× CPU + 256MB：首屏 1.40s、441 节点 17s、JS 堆 +0.6MB；选项页模糊开 p95 50ms（20fps），关模糊后 16.8ms（60fps）。
- 五画像真人试玩 5/5 到结局、控制台错误 0。
- 长时加速：5×441 节点（2205 次切换）堆 +1.4MB；10 分钟挂机堆 -0.3MB；60 分钟完整挂机通过；2 小时三次尝试分别到 119/108/91 分钟被环境清理终止，堆恒定 3.9MB，已按拍板结案。
- 真实坏提交回滚：故障窗口约 4 秒，`failed.sha` 记住坏提交；恢复提交部署后自检 20/20。

已知限制：上传限流是进程内内存窗口，服务重启后配额清零（不丢数据、不串号）；
**2 小时墙钟挂机未取得完整结束行**：60 分钟完整轮通过，119/108/91 分钟旁证堆恒定；按拍板以“60 分钟完整 + 多段旁证”结案，不宣称 2 小时通过（见 [结案记录](docs/20261130-1105-长时挂机结案-Doubao.md)）。
执行记录见 [P0 账号与弱网测试](docs/20261129-1518-P0账号与弱网测试-Doubao.md) ·
[P0 兼容安全与长时测试](docs/20261129-1604-P0兼容安全与长时测试-Doubao.md)。

| 测试项 | 状态 |
|---|---|
| 账号数据破坏性 | 已完成 17/17 |
| 离线/弱网 | 已完成 |
| 真实部署回滚 | 已完成（4 秒回滚） |
| 安全冒烟 | 已完成 14/14 |
| 兼容矩阵 | 已完成 4/4 |
| 低配性能 | 已完成；4× CPU 模糊开 p95 50ms，关模糊 16.8ms |
| 长时游玩 | 已结案：五画像 + 2205 节点 + 60 分钟完整挂机通过；119/108/91 分钟旁证堆恒定，不宣称 2 小时通过 |

- **技术测试计划（以此为准）** → [docs/20261129-1459-技术测试计划-Doubao.md](docs/20261129-1459-技术测试计划-Doubao.md)
- **当前进度（首选）** → [docs/20261208-0735-当前开发进度-Doubao.md](docs/20261208-0735-当前开发进度-Doubao.md)
- **下一步待实现（首选）** → [docs/20261208-0735-下一步待实现-Doubao.md](docs/20261208-0735-下一步待实现-Doubao.md)
- **v3.5.65 标题预加载（本轮）** → [docs/20261208-0735-标题预加载-v3.5.65-Doubao.md](docs/20261208-0735-标题预加载-v3.5.65-Doubao.md)
- **v3.4.95 字体预算/首屏 4 请求** → [docs/20261203-1257-v3.4.95-字体预算与首屏四分请求-Doubao.md](docs/20261203-1257-v3.4.95-字体预算与首屏四分请求-Doubao.md)
- **v3.4.82 首屏按需加载/4G P95** → [docs/20261202-1809-v3.4.82-首屏按需加载与4G-P95-Doubao.md](docs/20261202-1809-v3.4.82-首屏按需加载与4G-P95-Doubao.md)
- **v3.4.81 旧档门禁/SW 稍后/4G 后台** → [docs/20261202-1647-v3.4.81-旧档门禁与SW稍后-4G后台-Doubao.md](docs/20261202-1647-v3.4.81-旧档门禁与SW稍后-4G后台-Doubao.md)
- **v3.4.80 旧档兼容/SW 更新/4G 首屏** → [docs/20261202-1544-v3.4.80-存档兼容与SW更新-Doubao.md](docs/20261202-1544-v3.4.80-存档兼容与SW更新-Doubao.md)
- **v3.4.79 弱网/后台近似与 Android dry-run** → [docs/20261202-1504-v3.4.79-弱网后台与Android-dry-run-Doubao.md](docs/20261202-1504-v3.4.79-弱网后台与Android-dry-run-Doubao.md)
- **四项收尾（矩阵/Lighthouse/PWA/Android）** → [docs/20261202-1250-不依赖解锁的四项收尾-Doubao.md](docs/20261202-1250-不依赖解锁的四项收尾-Doubao.md)
- **解锁后 3 分钟必做（一页）** → [docs/20261202-1247-解锁后3分钟必做-Doubao.md](docs/20261202-1247-解锁后3分钟必做-Doubao.md)
- **Android 验收脚本与模拟器（阻塞记录）** → [docs/20261202-1255-Android验收脚本与模拟器-Doubao.md](docs/20261202-1255-Android验收脚本与模拟器-Doubao.md)
- **iOS 自动化分类与脚本** → [docs/20261202-1205-iOS真机验收自动化分类-Doubao.md](docs/20261202-1205-iOS真机验收自动化分类-Doubao.md)
- **桌面引擎复核（历史）** → [docs/20261202-1205-桌面引擎兼容复核-Doubao.md](docs/20261202-1205-桌面引擎兼容复核-Doubao.md)
- **v3.4.78 GPU 降级回归固化** → [docs/20261130-1453-v3.4.78-降级回归固化-Doubao.md](docs/20261130-1453-v3.4.78-降级回归固化-Doubao.md)
- **v3.4.77 弱 GPU 自适应降级** → [docs/20261130-1156-v3.4.77-弱GPU自适应降级-Doubao.md](docs/20261130-1156-v3.4.77-弱GPU自适应降级-Doubao.md)
- **v3.4.76 低配自动关模糊** → [docs/20261130-0926-v3.4.76-低配自动关模糊-Doubao.md](docs/20261130-0926-v3.4.76-低配自动关模糊-Doubao.md)
- **v3.4.75 修复记录** → [docs/20261129-1845-v3.4.75-键盘选项导航修复-Doubao.md](docs/20261129-1845-v3.4.75-键盘选项导航修复-Doubao.md)
- **远端命名对齐** → [docs/20261129-1830-远端命名对齐与凭据-Doubao.md](docs/20261129-1830-远端命名对齐与凭据-Doubao.md)
- **v3.4.74 技术记录** → [docs/20261129-1431-v3.4.74-文档与许可整理-Doubao.md](docs/20261129-1431-v3.4.74-文档与许可整理-Doubao.md)
- **v3.4.73 美术重制记录** → [docs/20261129-1115-v3.4.73-16张美术重制-Doubao.md](docs/20261129-1115-v3.4.73-16张美术重制-Doubao.md)
- **旧版完整计划（历史参考）** → [docs/20261024-0934-下一步开发完整计划-DeepSeek.md](docs/20261024-0934-下一步开发完整计划-DeepSeek.md)
- 上一版分篇（v3.4.59 当天，历史快照） → [当前开发进度](docs/20261128-1045-当前开发进度-Doubao.md) ·
  [下一步待实现](docs/20261128-1045-下一步待实现-Doubao.md)
- 更早一版（v3.4.58 当天，历史快照） → [当前开发进度](docs/20261128-0944-当前开发进度-Doubao.md) ·
  [下一步待实现](docs/20261128-0944-下一步待实现-Doubao.md)
- 更早一版（v3.4.57 当天，历史快照） → [当前开发进度](docs/20261128-0937-当前开发进度-Doubao.md) ·
  [下一步待实现](docs/20261128-0937-下一步待实现-Doubao.md)
- 更早一版（v3.4.56 当天，历史快照） → [当前开发进度](docs/20261124-1120-当前开发进度-GLM-5.4.md) ·
  [下一步待实现](docs/20261124-1120-下一步待实现-GLM-5.4.md)
- 更早一版（v3.4.54 整体审查当天，历史快照） → [当前开发进度](docs/20261124-0309-当前开发进度-GLM-5.4.md) ·
  [下一步待实现](docs/20261124-0309-下一步待实现-GLM-5.4.md)
- 上一版分篇（v3.4.54 版本当天，历史快照） → [当前开发进度](docs/20261120-1354-当前开发进度-Doubao.md) ·
  [下一步待实现](docs/20261120-1354-下一步待实现-Doubao.md)
- **v3.4.44~51 补档** → [docs/20261120-0256-v3.4.44-51开发记录补档-Doubao.md](docs/20261120-0256-v3.4.44-51开发记录补档-Doubao.md)

## 文档索引与经验

- 全部文档（版本记录 / 规划 / 外部分析 / 工具说明）逐篇介绍 → [文档索引.md](文档索引.md)
- QA 证据（目录、文件族、当前优先证据与引用规则）→ [qa-results/README.md](qa-results/README.md)
- 分类经验（部署 / 版本规范 / 工程避坑 / 内容开发）→ [经验/](经验/)（docs 不一定都对，以实测为准）

## 合规与许可

- 第三方素材许可清单：`NOTICE.md`
- 自有代码/剧情/美术许可：`LICENSE`（保留所有权利，第三方素材按其原始许可）
- 隐私说明（本地存储、无上传/无遥测）：`PRIVACY.md`
- 字体许可全文：`fonts/OFL.txt`

## 目录结构

```
index.html          入口（样式 style.css + games.css；脚本 14 个按序加载，engine.js 最后）
css/style.css       基础与引擎 UI 样式（顶部为自托管 @font-face）
css/games.css       全部玩法浮层样式（94 套，v2.9.2 拆出）
fonts/              自托管 Noto Serif SC 子集（非 Mac 平台兜底；macOS 优先用本机 Songti SC，重建见 tools/rebuild_font_subset.sh）
audio/bgm/          5 首真实 BGM（Ogg，约 8MB；Patrick de Arteaga · CC BY 4.0，署名见游戏「关于」页）
audio/sfx/          8 个真实音效采样（Ogg，约 187KB；Kenney · OpenGameArt，CC0，署名见「关于」页）
assets/cg/          CG 位图 11 张（1600×960 WebP，约 2.1MB；由 js/script.js 的 CGS.img 引用）
assets/portraits/   角色立绘 5 张（高 1536、透明底 WebP，约 440KB）
js/saves.js         存档与图鉴数据层（localStorage，107 个键；记录型存取由 recordStore 工厂生成）
js/script.js        剧情数据（CHARACTERS / PORTRAITS / KEYWORDS / CGS / SCRIPT 417 节点 + 学姐线 24 节点）
js/lifecycle.js     浮层异步生命周期（读档/返回标题时安全取消）
js/minigames.js     3 个基础迷你游戏（writing / running / painting）
js/gamekit.js       玩法框架基座：统一浮层外壳 / 结果收尾 / 生命周期 / host 桥 / 通用分发 types()
js/games/           全部 89 个玩法模块：afterword 5 / senses 8 / craft 13 / nature 13 /
                    perception 14 / mechanism 14 / imagery 12 / direct 10（直跳型）
js/engine.js        纯引擎：节点分发（GameKit.types() 通用循环）/ UI 浮层 / 存读档 / 图鉴 / 粒子 / BGM
sw.js               Service Worker：预缓存 23 项核心资源（字体/图标后台预热）（BGM / CG 走 sakura-media 运行时缓存），缓存版本 sakura-vX.Y.Z 随版本更新同步
tools/              工程工具：玩法迁移转换器 / 等价性校验器 / 版本号同步 / 字体子集三件套 /
                    deploy_hf.sh（抱脸 static Space 同步）+ hf-space-readme.md（Space 首页文案）
tests/              Node 原生测试（93 项）+ tests/browser/ 浏览器 e2e 回归（engine.e2e.mjs、account.e2e.mjs 2 项）
docs/               版本记录与规划文档（多模型分析文档在 docs/analysis/）
```

## 约定

- 版本号：每次修改 +0.0.1，满十进一（当前 v3.5.73）
- 版本同步：`python3 tools/bump_version.py <新版本>` 一键同步 `VERSION` / `package.json` /
  `package-lock.json`（v3.3.4 起）/ `index.html`（`?v=` 与标题页）/ `sw.js`（PWA 缓存版本）/
  `js/engine.js`（GAME_VERSION 常量）；
  `js/engine.js` 头注释手工补一行变更说明（一致性测试兜底）
- 玩法开发：新玩法一律 `GameKit.register()` + `createShell()` / `shell.finish()`，
  经引擎的通用分发循环自动触发；样式写进 css/games.css；实现放 js/games/ 对应主题文件
- 新增玩法存储：使用 `js/saves.js` 的 `recordStore` / `unlockListStore` 工厂
- games 文件内**禁止引用引擎内部符号**（applyAdd / gotoNode / state 等）——用 GameKit 宿主桥，
  tools/equivalence_check.py 会扫描
- 字体：新增文案若出现子集未覆盖的汉字 → `bash tools/rebuild_font_subset.sh`
- BGM：`audio/bgm/{daily,bright,sad,calm,active}.ogg` 对应 5 个场景 mood，替换同名文件即可；
  素材为 CC BY 4.0，署名必须保留在游戏「关于」页
- 音效：`audio/sfx/{click,page,letter,success,fail,windchime,rain,cicada}.ogg` 由引擎 `SFX_SAMPLES`
  引用，采样优先、解码失败自动回落程序化合成；素材为 CC0，Kenney 与 OpenGameArt 作者署名保留在「关于」页
- CG 位图：11 张已全部接入（`CGS.img` → `assets/cg/<id>.jpg`，1600×960、5:3、JPEG q82，
  单张 115–355KB）；新增/替换 CG 只需产图 + 改 `img` 路径（或加字段），并把新文件补进
  `sw.js` 预缓存与 `tests/static.test.mjs` 资源清单；无 `img` 的条目仍用内联 SVG 兜底。
  生图后统一后处理：裁掉底部白色 letterbox → `scale=1600:960:flags=lanczos`（详见
  [docs/20261024-1614-CG位图批量-Doubao.md](docs/20261024-1614-CG位图批量-Doubao.md)）
- 字符集改动等价性：跨文件迁移/重构后跑 `tools/equivalence_check.py`（旧引擎快照 vs 新文件）
- 提交：中文 commit，完成后推送双远程（先 `git push gitcode main`（部署主源），再 `git push origin main`
  （GitHub 镜像））；推完 InstaBox 盒子的计划任务 3 分钟内自动部署（`tools/deploy_box.sh` 手动直推备用）
- 云端测试：`origin` = GitHub（Trae 关联仓库依赖该命名与域名，**不要改成 gitee**），
  流程见上文「远程仓库与云端测试」；云端提交后记得把 `main` 同步推到 `origin`，否则盒子不会部署到最新
- 部署链路：本地测试（npm test + test:syntax + test:e2e）是唯一门槛，不依赖任何 CI；
  盒子自动部署脚本 /root/sakura-deploy.sh（GitHub 单源→rsync→健康检查→失败回滚）
- 部署到 Hugging Face：`HF_TOKEN=hf_xxx bash tools/deploy_hf.sh`（static Space，只同步运行文件，
  二进制走 Git LFS；Space README 源文件是 `tools/hf-space-readme.md`）；版本更新后手动跑一次即可
- 开发测试版：允许重构，无需兼容旧数据，但重构前先备份
