/* ========================================
   樱时信笺 · 游戏引擎 (engine.js) v2
   新增：日程UI / 心条 / 关键词 / 信件 / CG图鉴
        / 流程图 / 回忆 / BGM / 多周目 / 迷你游戏

   v3.5.505：外部导入的超长/emoji 存档名在重命名时被切成孤立代理项。真实本地服务 + 320×480@130%
         + 真实 filechooser 导入 name="a"×19+"🌸"+"tail" 的备份：导入后槽位名原样 25 个码元
         （maxlength=20 的编辑框也被程序化塞入 25 字，随后输入被浏览器静默拦截）；点「命名」
         编辑后回车，renameSave 的 name.slice(0,20) 正好切在 🌸 高代理项 → 存档名/槽位标题
         isWellFormed=false，渲染出「a×19 + 残缺字符」。修 js/saves.js 新增 SAVE_NAME_MAX=20
         与 sliceSaveNameSafe（与 maxlength=20 的 UTF-16 码元口径一致，按 Intl.Segmenter 字素簇
         边界累加，回退按码点）：renameSave 与 importSlot 统一按 20 码元上限安全截断，放不下
         整个字素就停止；导入后 name 归一化为 19 个 a（well-formed），编辑框不再超长。
         新契约 tests/save-name-emoji-505.test.mjs 3 条。

   v3.5.504：注册后「登录设备」显示「暂无设备信息」，刷新页面才出现当前设备；补出设备行后暴露
         次信息对比度不足。① 真实本地账号服务 + 浏览器实测：注册成功点「我已保存，进入账号」后
         面板不再发 GET /api/account/sessions（apiBefore=[]）、设备 0 台、写着「暂无设备信息」；
         刷新页面才发出 1 次请求并渲染「Chrome 当前设备 | 最近活动 …」。根因 doRegister 设置
         state.me/state.session 后直接 render()，漏了登录路径 refreshAfterAuth() 里的
         await refreshSessions()，resetAuthState() 已把 state.sessions 清成 []。修：doRegister 在
         state.me 赋值后、render() 前 await refreshSessions()；修后真实注册 before 1 台设备 +
         1 次 /api/account/sessions，刷新前后一致。② 设备行出现后账号面板 41 条文本实测
         .acct-session-sub「最近活动 … · 登录于 …」rgba(255,220,235,0.5) 只有 4.41:1（11px
         门限 4.5），与 v3.5.482 .acct-note 同款，提到 0.60 后同探针 5.82:1 达标；新契约
         tests/account-register-sessions-504.test.mjs 4 条。

   v3.5.503：CSS 伪元素里的可见玩法提示文字对比度严重不足 —— 现有对比度工具只扫真实文本节点，漏掉
         ::before/::after 文案。真实像素探针 390×844 关闭首次说明遮罩后实测：织梦空画布提示
         「——按下方碎片，把它们放进梦境——」14px rgba(220,200,255,0.3) 仅 2.19:1；拼图空板提示
         「把碎片放进来——」14px rgba(255,255,255,0.3) 仅 2.61:1；风铃「目标」标签 10px 半透明棕
         rgba(180,100,80,0.6) 压在浅米底上仅 2.03:1，均低于 4.5:1 门限。修 css/games.css 三处
         伪元素颜色为高对比实色：织梦 #c8b8e0、拼图 #d8c8d0、风铃 #7a2e1e；修后同探针实测
         9.36:1 / 12.35:1 / 7.64:1 全部达标。新契约 tests/pseudo-label-contrast-503.test.mjs。

   v3.5.502：账号操作 429 退避作用域越界，改密码被限流后整页相关按钮全禁 —— 真实本地账号服务
         GAYME_RATE_ACCOUNT=1、390×844 实测：改密码第一次 401 耗掉服务端 password 桶 1/1，第二次
         429 后客户端把保存昵称、重新生成找回码、注销三个表单提交与云端恢复/刷新状态、退出确认
         按钮全部禁用 15 分钟；但直接 POST /api/account/profile 返回 200 且昵称已改，服务端
         profile/recovery/delete 桶并未受限。根因 FORM_SCOPES 把四个表单都映射到 "account"，
         ACTION_SCOPES 又把云端/设备/退出按钮全部映射到 "account"。修：四个表单分别映射到
         account:profile/password/recovery/delete（与服务端 rateLimit 后缀一致），云端操作用
         cloud、设备/导出用 sessions、退出确认用 logout，各自独立倒计时与解除禁用。
         新契约 tests/account-429-scope-502.test.mjs；修后实测改密 429 仅改密按钮禁用，改名/找回码/
         注销/云端恢复/刷新/退出确认均可用，真实点击保存昵称成功。

   v3.5.501：后台自动同步撞云端冲突/数据保护后，界面仍显示旧云端版本与旧收集进度 —— 真实本地账号服务
         320×480@130% 实测：外部设备抢在自动同步 PUT 前写入 rev2，后台撞 409 save_conflict 弹出冲突块，
         块内写「rev 2」但同屏「云端版本」仍为 rev 1、提示仍写「云端 1 项」（云端实际 2 项）；手动上传
         撞 409 时修订号虽更新到 rev 4，进度仍停在 rev 3 的 2 项，提示写「云端 2 项」（云端实际 6 项）。
         根因：v3.5.499 只给 doUpload 的 save_conflict catch 补了修订号/时间/大小，handleAutoFailure 的
         自动冲突/数据保护 catch 与 doUpload 的数据保护 catch 都没合并 e.data，且服务端 save_conflict
         响应未带云端进度。修：server/api.mjs 冲突 409 补 serverProgress；js/account.js 抽出
         applyServerSnapshot(data) 合并修订号/时间/大小/serverProgress（缺字段保留原值），手动/自动的
         冲突与数据保护四条 catch 统一调用。修后复测冲突块与「云端版本」均 rev 2，提示「云端 2 项」；
         手动冲突 rev 4 提示「云端 6 项」。新契约 tests/account-auto-snapshot-501.test.mjs。

   v3.5.500：关掉设置再点常规「从云端恢复」会误恢复旧历史版本 —— 真实本地账号服务 320×480@130% 实测：
         上传 rev1(k1)/rev2(k1,k2)/rev3(k1,k2,k3) 后打开历史版本，点 rev1「恢复到此设备」弹确认，
         不点取消直接用右上角 ✕ 关设置再重开：旧「将把历史版本 rev 1 恢复到本机…」确认块仍在；
         点常规「从云端恢复」确认框仍写 rev1 且 pendingRevision=1，点确认后本机真的被恢复成 rev1
         （k2/k3 丢失、restoredVersion=1、云端仍 rev3）。根因：设置页重开只重新 mount，模块级 state
         未清 confirmDownload/pendingRevision/confirmGuard/confirmLogout 及对应 revealKind，常规
         download 动作也不重置 pendingRevision。修 js/account.js：mount 重开清临时确认态（revealKind
         仅清 confirm-download/confirm-guard/confirm-logout，保留 conflict/guard/owner 待揭示）；常规
         download 清 pendingRevision 与其它确认；restore-version/guard-force/logout/dismiss-conflict
         互斥清理；afterUpload 成功收掉恢复确认。修后三档复测 0 缺陷 0 异常：重开无残留确认块，
         常规恢复确认框为「云端存档将覆盖本机全部 9 个存档槽和收集进度」，确认后保留 k1/k2/k3、
         restoredVersion=null、cloudRev=3；确认块三档入屏（320 235~411 / 390 603~750 / 844 236~323）。
         新契约 tests/account-stale-confirm-500.test.mjs。

   v3.5.499：冲突块「用本机覆盖云端」点后毫无反应、云端修订号不动 —— 真实本地账号服务三档实测（修前 320×480@130%）：
         本机改动后另一设备写云端 rev2，点上传弹冲突块；点「用本机覆盖云端」两次，冲突块原样 113~411、
         cloudRev 仍 2、localMetaRev 仍 1、autoPaused 仍 true，云端仍 revision=2/bytes=2065，无成功/失败提示。
         根因 doUpload(true) 拿锁后仍先 localAlreadySynced()（本机未改动而云端被别设备更新时会误报已是最新），
         再走不认 force 的 reconcileCloudAhead() 发现云端领先且内容不同又判冲突返回，根本到不了带 force 的 PUT。
         修 js/account.js：force=true 跳过这两道客户端拦截，把 force 交给服务端原子事务（服务端仍以 allowEmpty/
         allowShrink 校验空覆盖与进度变少）；PUT 409 save_conflict catch 同步 serverRevision/updatedAt/bytes 到
         state.cloud，避免云端版本区显示旧修订号。修后三档复测 0 缺陷 0 异常：本机改动场景点覆盖云端 rev2→rev3
         且内容含本机关键词；本机未改动、云端同进度不同内容 rev4 场景点覆盖 rev4→rev5 且 records 与本机完全一致，
         两场景冲突/guard/autoPaused 均清零、提示「已上传到云端」入屏。新契约 tests/account-force-overwrite-499.test.mjs。

   v3.5.498：后台自动同步命中数据保护/云端冲突后，重新打开设置页看不到确认块 —— 真实本地账号服务三档实测：
         设置页关闭时自动同步发现本机收集进度比云端少（autoUpload 的 localBlocked 分支）只设 guard 并走
         setMessage，没有登记 revealKind，隐藏容器里的 render 也不会滚入；重开设置 scrollTop=0，320×480@130%
         数据保护块在根坐标 1525~1789、按钮 563 起，即使手动滚到账号区顶部块顶 437 仍越过可视底 419，
         「从云端恢复 / 仍用本机覆盖云端」全部在屏外。同类根因：面板关闭时 state.root.isConnected 仍为 true，
         后台自动同步的冲突/保护 render 会调用 revealPendingBlock，但隐藏元素无法滚动却提前清掉 revealKind，
         重开设置后也不再有待揭示提示（真实外部设备把云端更新到 rev7 后，后台冲突块同样无法自动入屏）。
         修 js/account.js：① autoUpload 本地数据保护分支登记 state.revealKind="guard" 并改 setMessageQuiet；
         ② 新增 isAccountPanelVisible()，检查 isConnected、#overlay.hidden 与 getClientRects；revealPendingBlock
         在面板不可见时直接返回且保留 revealKind，等设置页重新挂载渲染后再滚入并校正。
         修后三档复测：后台保护块 320 155~419（可视 112~419）/ 390 562~757（137~758）/ 844 212~323（109~324）
         完整入屏，三按钮全部可见；继续点「仍用本机覆盖云端」确认块完整入屏且覆盖上传成功（云端 rev5→rev6、
         guard/confirmGuard/autoPaused 清零）；后台自动冲突块重开设置 320 224~419 / 390 584~757 /
         844 212~323 完整入屏，三按钮可见。新契约 tests/account-auto-guard-reveal-498.test.mjs。

   v3.5.497：历史版本恢复到本机后账号面板首屏看不到「自动同步已暂停」常驻提示 —— 真实本地账号服务 +
         真实点击三档实测（v3.5.496 同轮观测）：上传 rev1/rev2 后点历史版本「恢复到此设备」确认覆盖，
         Saves.importData 的引擎导入处理器会关闭设置层回标题并 flashAction「备份已导入，请点『继续游戏』恢复」，
         随后账号模块的历史恢复提示走排队 flashHint（约 1.5s 后才显示）；重新打开账号面板时 scrollTop=0、
         .acct-message 为空，pauseReasonText 的 .acct-note.warn 在 320×480@130% 根坐标 2215~2316、
         390×844@130% 2054~2155、844×390 1494~1533，均在首屏之外，玩家回到面板看不到「已把历史版本
         rev X 恢复到本机，自动同步已暂停」。修 js/account.js：renderAccount 在账号头部下方新增
         .acct-restored-banner 常驻横幅（restoredVersion != null 时显示 pauseReasonText，随上传成功/
         重新登录/退出等清除 restoredVersion 自动消失）；doDownload 历史恢复的 flashHint 改 preempt
         抢占并延长到 1800ms，立即替换通用「备份已导入」提示；css/style.css 补同配色横幅样式。
         同轮实测顺带揪出两个阻断恢复回传的缺陷：①点「上传到云端」被 localAlreadySynced 判成
         「本机存档已是最新，无需重复上传」（恢复后 localMeta 指纹按本机内容写入、dirty 已清），
         根本传不回云端；②restoredVersion 只在内存，刷新/重登后丢失，横幅与暂停状态消失且同样传不回。
         修：localAlreadySynced 在 state.restoredVersion 或 meta.restoredVersion 存在时返回 false；
         saveLocalMeta 写入 restoredVersion（历史恢复时），新增 syncRestoredVersionFromMeta 在 boot 与
         refreshAfterAuth 的 detectConflict 后恢复标记与 autoPaused=true；afterUpload/云端恢复/退出
         写 meta 时不带 restoredVersion 自动清除。真实服务三档（滚动到账号区）横幅 320 252~404
         （可视 113~412）、刷新后仍显示且可上传成功（云端 rev2→rev3、横幅消失、meta 标记清除）。
         新契约 tests/account-restored-banner-497.test.mjs。

   v3.5.496：注册后归属冲突块停在可视区外 —— 真实本地账号服务 + 真实点击三档：本机已有甲账号存档，
         退出仅退出（保留本机）→ 注册乙账号 → 保存找回码点「已完成」进入账号面板，ownerMismatch
         归属块未自动滚入视口：320×480@130% 块 451~723（可视 113~445，顶超 6px）、
         390×844@130% 块 812~1034（可视 138~784，顶超 28px）、844×390@130% 块 384~502
         （可视 117~350，顶超 34px），玩家看不到「上传到当前账号 / 留在本机，并关闭自动同步」。
         根因：doRegister 成功后先展示找回码页（view="registered"），applyOwnerPolicy 登记的
         revealKind="owner" 被那次 render 提前消费且页面上没有归属块；点「已完成」finish-register
         切到账号面板时 revealKind 已为空，不再滚入。修 js/account.js finish-register：进入账号页
         前若 state.ownerMismatch 重新登记 state.revealKind="owner" 再 render。修后三档归属块
         完整入屏、两按钮可点；新契约 tests/account-register-owner-reveal-496.test.mjs。
         同轮实测：owner-adopt「上传到当前账号」真实点击成功（乙账号云端 rev1、归属标记切到乙、
         成功提示可见）；历史版本恢复确认块三档完整入屏、恢复内容正确（rev1 覆盖 rev2 本机），
         恢复后仅靠排队 toast 与面板下方 note 提示暂停，暂记观测不本版改。

   v3.5.495：登录成功后面板仍停在登录表单不切换（真实可见回归） —— v3.5.491 为保留输入把
         setBusy() 改成只切 disabled 不重绘，登录成功路径漏了 render()；而登录/注册访客表单自带
         .acct-message，doLogin 里的 setMessage("登录成功") 只更新提示节点，不会切到账号视图。
         真实本地账号服务 + 真实点击实测：登录 201 后 AccountUI.state.me=true、view="account"，
         但 DOM 仍显示登录表单（loginFormStill=true、accountCardShown=false、已登录=false），
         只有一行「登录成功」，玩家必须手动刷新才能进入账号面板。修 js/account.js：doLogin
         在 refreshAfterAuth 后显式 render()，存在 conflict/ownerMismatch 时「登录成功」安静写入
         不抢滚动；applyOwnerPolicy 检出归属冲突登记 revealKind="owner"，detectConflict 在
         归属冲突同时存在时不覆盖为 conflict；revealPendingBlock 在 scrollIntoView 后按 .overlay-body
         实际 rect 再校正（同步一次 + requestAnimationFrame 下一帧一次）：滚动事件会让引擎给
         .overlay-footer「往下还有」提示条取消 hidden，滚动区缩短 33px，正是 320×480@130% 归属块
         173~445（可视底 412）、390×844@130% 562~784（可视底 750）底部按钮被裁 27~34px 的根因。
         换账号登录后归属块与两按钮全部可见并可点。新契约 tests/account-login-render-495.test.mjs。

   v3.5.494：云端冲突选择块在矮屏被全局提示顶出可视区（同类路径补齐揭示） —— 真实本地账号服务 +
         真实点击：本机改一条关键词、另一设备把云端更新为 rev2 后点「上传到云端」，命中
         reconcileCloudAhead 冲突分支未登记 revealKind，随后 setMessage 把视口滚到下方全局提示，
         320×480@130% 冲突块 top -83~233（可视区 113~412），最上面的「用云端覆盖本机」按钮
         86~126 被裁掉大半；844×390@130% 冲突块 109~227 顶部 8px 被裁。同源遗漏还有
         reconcileTimedOutUpload / resolveUncertainUpload 超时冲突、handleAutoFailure 自动同步
         冲突与数据保护、勾选自动同步时的数据保护块、detectConflict 登录后冲突。修 js/account.js：
         上述分支统一登记 state.revealKind，紧随的重复说明改走 setMessageQuiet 不抢滚动；doLogin
         在存在冲突时「登录成功」也安静写入。复测 320×480@130% 冲突块与三个按钮全部落在
         113~412，844×390@130% 冲突块与按钮全部落在 117~324；新契约
         tests/account-conflict-reveal-494.test.mjs。

   v3.5.493：账号面板确认块与云端提示在矮屏不可见 / 429 倒计时每秒把滚动位置拉回 ——
         真实本地账号服务 + 真实点击四档实测：① 点击「从云端恢复」后确认块只保留原 scrollTop，
         320×480@130% 确认块 242~433 超出 #overlay-body 可视底 412、「确认覆盖」按钮被裁，
         确认后空云端错误「云端还没有存档」top 531 完全在可视区外；844×390@130% 错误 top 340
         也超出可视底 324，用户以为按钮没反应；② 点击「退出登录」插入的确认块按钮 320 档
         431~471 > 412、844×390 档 310~343 > 324，确认操作不可见；③ 429 退避倒计时每秒
         paintMessage() 都调 scrollIntoView，玩家滚到顶部后 1 秒内被拉回表单提示处（四档全部
         scrollTop 被拉走，390×844@130% 实测 0 → 1533）。
         修 js/account.js：新增 state.revealKind + render 末尾 revealPendingBlock()，为 download/
         restore-version/guard-force/guard/confirm-guard/logout/conflict 确认块加 data-acct-reveal
         并在点击后滚入视口；paintMessage({reveal}) 只在首次新提示/全局 .acct-message 出现时滚入
         （含云端恢复/上传失败提示）；tickBackoff 每秒更新用 reveal:false 只改文案不滚动。四档复测
         确认块与按钮全可见、错误提示全进入可视区、滚到顶部 1.3 秒后仍停在顶部；新契约
         tests/account-scroll-reveal-493.test.mjs。

   v3.5.492：气味辨认/收集弹窗与织梦解读面板在窄屏被压成半宽并上下出屏 —— 两处都是
         position:absolute + left:50% + max-width 而没写明确 width，shrink-to-fit 可用宽度只有
         视口一半。① .scent-desc-popup 在 320×480@130% 实测仅 160px 宽（正文 94px）、高 513.5px，
         上下各被裁约 17px；② 织梦 .dw-reading 同档 160px 宽、高 569px，上下各裁 44.5px，
         「继续」按钮底 495.5 掉出 480 视口无法完整点击；390×844 两处也只有 195px 宽，正文被迫
         折成 5 行。修 css/games.css：两处都补 width:min(最大宽, calc(100vw - 20px)) +
         max-height:calc(100vh - 16px) + overflow-y:auto + box-sizing:border-box（与 v3.5.480
         塔罗结算同款），保留原最大宽与深色居中样式；五档复测弹窗与按钮全部落在视口内。
         新契约 tests/reading-popup-width-492.test.mjs。

   v3.5.491：已登录账号面板底部表单/设备操作失败时提示不可见、输入被清空 —— 提交昵称/改密码/
         重新生成找回码/注销账号出错时，错误只写到面板顶部云存档区的 .acct-message，390×844@130%
         实测在视口上方 277~648px 完全看不到；且 setBusy(true) 整块 render() 会在发请求前清空
         刚输入的昵称/密码。修 js/account.js + css/style.css：给四个表单与登录设备区新增就近
         .acct-form-msg（错误/成功同配色），setError/setMessage 带 formKind 路由到对应槽位；
         setBusy 登录后面板改为只 syncFormControls 切 disabled，不再重绘，保留输入/滚动/提示；
         doDownload 成功补显式 render()；ACTION_SCOPES 补 owner-keep / restore-version 保持忙碌禁用；
         回退无槽位时仍显示全局 .acct-message。新契约 tests/account-form-error-491.test.mjs。

   v3.5.490：琴键演奏（d5_piano）按下琴键时的激活态文字对比度不达标 —— .pi-key.active 的
         粉色渐变原为 #ffd8e4→#d8a0b8→#b87090，深紫键名 #4a3a4a 位于键面底部 80~90% 的较暗区域，
         实测 390×844@100%/130% 4.31~4.32、1280×800 4.14~4.19（门限 4.5），320×480@130% 也仅
         4.55 擦线。修 css/games.css：active 渐变压亮为 #ffd8e4→#f4c2d6→#ecb0c8，保留粉色按下态、
         translateY(2px) 与内阴影，六档实测全部达标。新契约 tests/piano-active-contrast-490.test.mjs。

   v3.5.489：每日塔罗（d3_tarot）抽牌后「正位」标签对比度不达标 —— .tarot-card-orient 原色
         rgba(220,200,255,0.5) 叠在 card 渐变 + 白 0.05 底上，实测 320×480@130% 3.64~3.70、
         390×844@100% 3.68、390×844@130% 3.67~3.71、844×390@100%/130% 3.68~3.71、
         1280×800@100% 3.64~3.65（门限 4.5），三张正位牌全部不达标；逆位是实色粉字 7.79~8.16
         不受影响。修 css/games.css：正位标签改实色淡紫 #d8ccf0（不再依赖底色透出），
         六档正位/逆位共 12 组复测全部 0 不达标（正位 9.73~10.51，逆位 7.79~8.16）。
         新契约 tests/tarot-orient-contrast-489.test.mjs。同轮 qa-contrast 补 --panels-locked
         新玩家锁态扫描、关键词滚到底扫描与后日谈明信片选中态扫描。

   v3.5.488：拼贴（d4_shiyu_collage）拖拽态文字对比度不达标 —— ① .collage-chip.dragging 的
         opacity 0.4 把拖拽中源词卡压到 320×480@130% 3.41、390×844 3.36、844×390 3.35、
         1280×800 3.60；② .collage-canvas.drag-over .collage-hint 的 opacity 0.3 把「— 把词语
         拖到这里 —」压到 2.11~2.14（门限 4.5）。修 css/games.css：取消整颗 opacity，源词卡改
         深色内凹底 rgba(18,12,24,0.62) + 虚线边 + scale(.96)，画布提示改高亮金色 #ffd88a +
         letter-spacing 5px；四档拖拽中/拖入画布/拖拽结束全部 0 不达标。新契约
         tests/collage-drag-contrast-488.test.mjs。

   v3.5.487：调香（d5_perfume）材料卡选中态与未选中态说明文字对比度不达标 —— 材料卡原本近乎透明
         （rgba(255,255,255,0.04)）直接压在美术室背景上，选中态又只有 30%/25% 浅金叠加，说明
         .pf-ing-desc（alpha 0.55）实测 320×480@130% 4.07~4.16、390×844 3.96、844×390 3.94~
         4.17、1280×800 3.75~3.97；844×390 未选中压在亮处的一卡也仅 3.45（均 <4.5）。修法：
         材料卡改深暖底 rgba(26,18,14,0.72)，悬停 rgba(64,46,26,0.82)，选中改高不透明暖棕
         渐变 rgba(104,76,36,0.96)→rgba(68,48,26,0.96)，说明字 alpha 提到 0.78；多档复测
         选中/未选中/悬停全部达标。新契约 tests/perfume-selected-contrast-487.test.mjs。

   v3.5.486：织梦（d2_dreamweave）与信物拼图（d4_puzzle）点击后仍留在池中的「已放/已拼」卡片
         （.dw-fragment.placed / .pz-piece.placed）被整颗 opacity 压暗 —— 320×480@130% 实测织梦已放标签
         「走廊」3.10；拼图已拼卡片标题「碎片·樱」2.78（悬停 2.76）、说明「写着半个「樱」字。」1.85
         （悬停 1.85，说明只在池中显示、棋盘格只重复标题），均 <4.5。改为不压透明度：织梦深底内凹
         + 删除线、标签 #d8c8e2；拼图暗底内凹、去 grayscale、标题 #e8cbd6、说明 alpha 0.72。
         复测织梦 11.92、拼图标题 12.91（悬停 12.94）/ 说明 10.18；320/844/1280 三档 placed 均 0 不达标。
         新契约 tests/placed-card-contrast-486.test.mjs。

   v3.5.485：折纸与折痕玩法「已选步骤」按钮被整体 opacity 压暗 —— 320×480@130% 实测点击一步后：
         .og-action.used（opacity 0.4）说明「上下对折」1.37 / 标题「对折」1.71；.fd-action.used
         （opacity 0.35 + grayscale(0.6)）说明「最简单——把信一分为二」1.99 / 标题「对折」2.68
         （均 <4.5），而按钮一直留在层内显示已选步骤。改为不压透明度：折纸用灰米色内凹底+深边，
         折痕用深色内凹底+略降金/白字；复测折纸 6.18/6.32、折痕 9.72/12.84，未点击/used/悬停
         均 0 不达标。新契约 tests/used-action-contrast-485.test.mjs。

   v3.5.484：标题页无存档时「继续游戏」整颗按钮 opacity:0.5 把文字压暗 —— 真实标题页实测
         320×480@130% 常态 3.00 / 悬停 3.19，1280×800 常态 2.55 / 悬停 2.89（均 <4.5），而它
         仍可点击并弹出提示。改为深色内凹底 + 虚线边 + 略降白字，不压透明度；同轮 844×390 矮屏
         实测副标题 .title-sub 4.24 < 4.5（底 118,85,114、旧 alpha 0.8），alpha 提到 0.88（复算 4.75，
         index.html 内联关键样式同步）。新契约 tests/title-empty-contrast-484.test.mjs。

   v3.5.483：收件箱列表的「超时」条目整行 opacity:0.5 把文字一起压暗 —— 320×480@130% 实测
         .inbox-msg.expired 内 5 条文字全部低于 4.5:1（头像「林」1.95、时间 2.44、预览 2.47、
         「超时」标签 3.20、发信人 4.29）。改为不压整行不透明度，只用更灰的底色/边框弱化，
         文字保持正常可读；新契约 tests/inbox-expired-contrast-483.test.mjs。

   v3.5.482：一次性找回码页提示文字对比度差 0.01 不达标 —— 真实账号服务 + 320×480@130% 下，
         注册后找回码页 .acct-recovery 的粉底 rgba(180,80,120,0.16) 上，.acct-note 旧色
         rgba(255,220,235,0.52) 叠底后为 (154,126,143) / 底 (44,25,43)，实测对比度 4.49:1，
         低于 11.5px×1.3=14.95px 正文需要的 4.5:1。把 .acct-note 的 alpha 提到 0.60，
         同底复算约 5.54:1；新契约 tests/account-note-contrast-482.test.mjs。

   v3.5.481：账号页「重新生成找回码」的 14 位找回码在窄屏被拆成 12+2 两行 —— 320×480@130% 下，
         .acct-recovery 嵌在 .acct-block（左右各 12px 内边距）内，内容宽仅 198.8px；22.1px 等宽字 +
         2px 字距的自然宽 214.2px，被 word-break:break-all 折成 12 个字符 + 2 个字符两行，像断码。
         窄屏媒体查询里把 .acct-code 的 letter-spacing 收到 0.5px（自然宽约 193.2px），找回码整串
         单行居中；新契约 tests/account-recovery-code-481.test.mjs。

   v3.5.480：塔罗结算卡在窄屏 130% 字号下被视口裁切 —— .tarot-reading 只写 left:50% + width:auto，
         绝对定位 shrink-to-fit 可用宽度只剩视口一半：320×480@130% 真实抽到「真相之牌」（46 字）时卡片
         仅 160px 宽（正文区 94px）、高 495.9 > 480，上下各被裁掉 8px，圆角边框出屏。改为明确宽度
         min(520px, 100vw - 20px) + border-box + max-height:calc(100vh - 16px) + overflow-y:auto；
         复测 300×282.6 居中、标题一行、正文 3 行、上下留白 98.7/98.7、继续按钮可点；新契约
         tests/tarot-reading-narrow-480.test.mjs。

   v3.5.479：账号归属提示被 20 位用户名撑出气泡 —— 本机存档属于其它账号时手动上传，.acct-message
         会拼入 ownerMismatch（服务端用户名上限 20 位字母/数字/下划线）。320×480@130% 真实账号服务实测
         20 个 w 的无空格串把消息撑到 scrollWidth 290 / clientWidth 223、#overlay-body 328/299，
         文字溢出红框并被面板裁掉。给 .acct-message 加 overflow-wrap:anywhere + word-break:break-word，
         与其他账号文本面一致；新契约 tests/acct-message-wrap-479.test.mjs。

   v3.5.478：记忆卡片描述截断切开 emoji —— 记忆片段保存玩家整段回复/自由信，卡片描述原按 UTF-16
         码元 m.text.slice(0,50)：前 49 字后接 emoji 时第 50 个码元正好是高代理项，末尾渲染出孤立
         代理项（「a×49 + \ud83c + …」）。新增 sliceByCodePoint() 按码点截前 50 字并返回截断标记，
         卡片描述改用该结果；真实浏览器探针复测描述末尾为完整「🌸…」、isWellFormed=true、0 残缺。
         新契约 tests/memory-emoji-slice-478.test.mjs。

   v3.5.477：账号面板键值行标签被压成折行 —— 320×480@130% 下 .acct-kv 的左侧标签未禁止收缩：
         「云端更新时间」被压到 93.2（整行字需 93.6）、「本机存档」58.7/62.4、「待同步」42.6/46.8，
         标签被拆成「云端更新时／间」「待同／步」。修：.acct-kv > span 固定不缩不折（flex:0 0 auto +
         white-space:nowrap），右侧 b 独立收缩并加 min-width:0 + overflow-wrap:anywhere 断词；
         真实账号服务复测三处标签均 1 行（93.6/62.4/46.8），右侧时间/进度值正常折两行，
         #overlay-body 299/299、文档 320/320、0 溢出、0 报错。新契约 tests/account-kv-label-nowrap-477.test.mjs。

   v3.5.476：玩法说明条收起胶囊「展开」压字 —— 窄屏媒体查询给 .gh-toggle 加 margin:-12px -10px 扩热区，
         在 320×480 收起态把按钮左沿拉到「怎么玩」末尾上：100% 实测 title.right 61 / toggle.left 57（重叠 4px），
         130% 同样 4px，键盘焦点描边（offset 3 + width 3）直接盖住「玩」字。取消收起态左负 margin、
         标题列间距加到 10px，并把胶囊 max-width 放宽到 100vw-20px 防 130% 折行；按钮热区仍 44×40 且握距不变。
         新契约 tests/helpbar-toggle-overlap-476.test.mjs。

   v3.5.475：账号头像把 emoji 昵称截成半个代理对 —— 服务端按码点允许 1–24 字符昵称，
         renderAccount 却用 (nickname || username).slice(0, 1) 按 UTF-16 截取，🌸 等 emoji 只剩高代理项，
         头像显示乱码/替换符。改 avatarChar(user) 用 Array.from(name)[0] 按码点取首字（空回退 ?）；
         修前头像首字符为孤立高代理项，修后为完整 U+1F338。新契约 tests/account-avatar-emoji-475.test.mjs。

   v3.5.474：账号「登录设备」列表被长未知 UA 撑出 —— shortUa() 对未识别 UA 兜底截前 32 字，
         .acct-session-main 把这段无空格串放进 <b> 却不折行；320×480@130% 实测 32 位 UA
         .acct-session-main 592/203、.acct-session 602/223、.acct-card 616/251、#overlay-body 640/299，
         整个账号面板可横滑。修：.acct-session-main 加 overflow-wrap:anywhere + word-break:break-word
         （<b> 继承）；复测 body 299/299、acct 251/251、设备行 223/223，0 溢出元素、pageerror 0。
         新契约 tests/account-session-ua-wrap-474.test.mjs。

   v3.5.473：账号归属冲突区与浮字提示条被长用户名／存档名撑出 —— 两处动态文本都无长串断点：
         ① 账号冲突块正文含另一账号或目标账号用户名（上限 20 位），320×480@130% 实测
         .acct-conflict 397/223、#overlay-body 435/299，整个设置面板可横滑；
         ② 存档重命名（上限 20 位）后点按标题查看全名的 #flash-hint，实测「20 个 W · 快存」
         scrollWidth 360 > clientWidth 286。修：.acct-conflict 与 #flash-hint 均加
         overflow-wrap:anywhere + word-break:break-word；复测冲突区 223/223、面板 299/299，
         提示条 286/286（折成两行）、登录/注册/找回三态无横溢。新契约 tests/conflict-flash-wrap-473.test.mjs。

   v3.5.472：时光胶囊投递层回显玩家留言时的横向溢出与实体被解码 —— 玩家在时光胶囊最多写 60 字，
         第 5 天投递层用 innerHTML 回显且只替换 `<`；320×480@130% 实测 60 字长 URL
         .tc-deliver-msg scrollWidth 600 > clientWidth 231、.tc-deliver-scroll 613/254 可横滑；
         写入含 `&copy;` 的文本还会被解码成 ©、长度 60→55。修：.tc-deliver-msg 加
         overflow-wrap:anywhere + word-break:break-word，引擎渲染改用 escapeHtml 全量转义
         （& < > " '）；复测 msg 231/231、scroll 254/254、文本原样 60 字。新契约 tests/timecapsule-msg-wrap-472.test.mjs。

   v3.5.471：账号面板头部副信息被长用户名撑出、压住「已登录」胶囊 —— ≤480 宽时 .acct-sub 取消单行
         省略号改折行，但 @用户名 是一整段无空格串；320×480@130% 实测 16 位普通用户名
         scrollWidth 142 > clientWidth 123，压到右侧胶囊；20 位（用户名上限）更把 #overlay-body
         撑到 345/299 可横滑。修：.acct-sub 加 overflow-wrap:anywhere + word-break:break-word
         （宽屏仍保持单行省略号）；复测 16/20 位用户名均 sw=cw=123、面板回到 299/299。
         新契约 tests/account-sub-wrap-471.test.mjs。

   v3.5.470：关键词面板「记忆片段」卡片的长无空格串撑破横向 —— 玩家回复命中关键词后整段文本
         会 saveMemory，卡片描述取前 50 字；含长 URL / 连续英文时，320×480@130% 实测
         .g-desc scrollWidth 419 > clientWidth 225、.gallery-card 431/249、#overlay-body 456/299，
         整块面板出现横向滚动。修：.gallery-card .g-desc 加 overflow-wrap:anywhere +
         word-break:break-word（只作用于描述，不动 .g-type 既有折行契约）；qa-clip 造数补一条长串记忆，
         以后漏折行会被整体横溢判据直接抓到。新契约 tests/gallery-desc-wrap-470.test.mjs。

   v3.5.469：回信卡里的长无空格串撑破横向滚动区 —— 收件箱打开已回复/超时消息时，
         玩家输入的「你的回复」与「你写了一半」草稿（以及来信正文）都可能含长 URL / 连续英文；
         320×480@130% 实测文本块 scrollWidth 1350 > clientWidth 255、.inbox-reply-scroll 1353/258，
         内容横向被裁/可横滑。修：.inbox-reply-card 设 overflow-wrap:anywhere + word-break:break-word
         （继承覆盖卡内正文/回复/草稿三处）；复测同一长串折行回 255 宽、scrollWidth 回到 258。
         同时把 qa-clip 原文探针固化：有内容态造数、844×390 视口、面板子态、整体横向溢出判据、排除有意省略号，
         新契约 tests/inbox-reply-wrap-469.test.mjs。

   v3.5.468：关于页「版本更新」展开后，长英文串把面板撑出横向滚动 ——
         320×480@130% 实测 #overlay-body scrollWidth 419 > clientWidth 299：更新日志里
         `GAYME_RETRY_SLEEP/GAYME_VERIFY_SLEEP`、多档视口串、`zlibSync/unzlibSync/...` 等无空格长串
         没有断点，整行文字越过面板右沿被切、面板还能左右横滑。修：给 #about-changelog-body 顶层规则加
         overflow-wrap:anywhere + word-break:break-word；复测四档 130% 面板有内容态裁切/越界 0，
         关于展开后 body scrollWidth 回到 299。新契约 tests/about-changelog-wrap-468.test.mjs。

   v3.5.467：补上对比度普查的三处盲区并修扫描器假红 ——
         ① qa-contrast 的 panels 清单原写着两个不存在的 overlay key（settings/memory），设置面板只量到
            2 个字，真正必看的 config/save/history/gallery/about 五个面板从未扫过；改为 12 个真实 key，
            并补历史「回响」「旧版本展开」、关于「版本更新展开」「滚到底」、朋友圈「滚到底」子态，
            结局图鉴造数改从顶层 const ENDINGS 取（不在 window 上）真实解锁 4 张、保留锁定卡；
         ② 新增 --scene=perspective 在 prologue_8 打开视角浮层量 .perspective-tag（旧 0.5 实测 3.83 → 0.92）；
         ③ 真缺陷：.h-old-tag 旧 0.42 实测 4.05/4.08 → 0.66；.history-limit-note 0.45 → 0.66；
            关于页 .about-credits 旧 0.35 实测 3.16 → 0.62；结局图鉴解锁卡 note 旧 0.55 复算 4.35 → 0.78；
         ④ scan() 的 rect 裁剪补上滚动/裁剪祖先交集，并跳过可见面积不足原块 60% 的残条（朋友圈第三张卡
            头像仅露 7/36px 被量成 1.05/1.04 假红）；
         ⑤ 新增 --ui-scale=1.3（--font-scale 同义）经 Saves fontScale + --ui-scale + clearAll 补丁实际缩放，
            390×844 标题页 14 条在 130% 下 0 不达标（字号 16→20.8px）。新契约 tests/panel-contrast-467.test.mjs。
         回归：新 5 面板默认态与 --states 悬停态均 0 不达标，perspective 0。

   v3.5.465：89 个 gamekit 玩法窄屏（320×480）布局体检（临时探针量 89 层初始态与结果态）揪出两处
         「初始玩法态」横向溢出：breath 的 .breath-layer scrollWidth 340/320（.br-stage 固定 280px，
         层 padding 30 → 内容宽仅 260，溢出 20px）；constellation 的 .constellation-layer 336/320
         （移动端 .cs-stage 90vmin=288 > 内容宽 272，溢出 16px；390×844 时 351 > 342 同样溢出）。
         修：.br-stage → width:min(280px,100%)；移动端 .cs-stage → width:min(90vmin,100%)，
         两处配 aspect-ratio:1/1 + height:auto 保正方形；320×480 / 390×844 / 844×390 / 1280×800 复测
         两玩法 0 问题，89 玩法 320×480 与 390×844 全量探针均 0 问题。另修 qa-contrast --gk-reading：
         direct.js 的 10 个玩法（doodle/collage/photo/rhythm/scent/silenceChoice/touch/temperature/
         handwriting/spectrum）自绘结算、从不共用 shell.finish/showReading，此前被注入假结果面板；
         现按源文件是否含 shell.finish 筛掉（89→79 个真实结果面板）。新契约
         tests/gk-reading-layout-465.test.mjs（3 条：br-stage / cs-stage 宽度 cap、工具只扫 79 个）。
   v3.5.466：悬停态（:hover）对比度普查落地 —— qa-contrast 新增 --states / --states-gamekit：
         静态抽 css/style.css 与 css/games.css 里所有改 color/background/filter 的 :hover 规则，
         在活动层内逐个真实鼠标悬停并量内部文字。顺手修两个扫描器自身 bug：
         ① 默认态 scan() 恢复时用 removeProperty("color") 会把元素原有内联色（收件箱头像
            style="color:#1a1020"）删掉，后续悬停变白字 1.77 假红 → 改为保存/恢复原内联值；
         ② 顶部图标按钮 📩/⚙️/▶▶ 等直接文本是纯 emoji/符号，不受 CSS color 控制，跳过不按 4.5 判。
         新场景：dialog 关掉新手引导后量真实选项页（day2_choice）、keywords 展开折叠段后再量、
         scent 真实收下 old_letter 后进 d4_scent_recall 量气味闪回层。真缺陷 4 处全修：
         ① 标题页/结局按钮 :hover 白字压粉紫 0.6 渐变 1280×800 实测 4.45 <4.5 → 深玫红/深紫 0.92
            （压纯白底仍 ≥5.6）；② 关键词面板 11px 折叠提示「· 点开」rgba(...,.45) 实测 3.43、
            紫色 .55 复算 3.52 → 提至 .68/.75，顺带提展开态低透明箭头/问号/说明；③ 气味闪回
            .scent-recall-btn:hover 浅绿 0.6 配近白字层底复算 3.25 → 深绿 .95（≥6.9）；
         ④ 折纸 .fd-action-desc 0.5 在悬停底实测 4.38/4.46 → 0.62（5.8+）。新契约
         tests/hover-contrast-466.test.mjs（5 条）。1280×800 主界面 + 18 个高风险玩法层复扫 0 不达标。
   v3.5.464：89 个 gamekit 玩法「结算结果面板」对比度补测（qa-contrast 新增 --gk-reading：在每个玩法层里
         用各自 prefix 调真实 GameKit.showReading 注入结果面板再扫）——89/89 起层并注入成功，揪出 5 族
         浅纸面结果面板的标题色不达标（15~17px 非粗体需 4.5）：kite .kt-reading-title 4.08（#b8608a）、
         origami .og-reading-title 4.22、windchime .wc-reading-title 4.08、bottle .bt-reading-title 4.11、
         balance .bl-reading-title 4.08（后四者 #b86050）。修：kt→#9a4d72、og/wc/bt/bl→#9a4d40（同色相加深，
         实测底色复算 5.3~6.0）；复扫 320×480 与 1280×800 这 5 族结果面板 0 不达标。新契约
         tests/reading-title-contrast-464.test.mjs（3 条：标题色≥4.5/旧色反例、浅纸面底与正文、工具开关）。
   v3.5.463：后日谈五层（postcard / timeline / triage / wall / proofread）的结算结果面板布局缺陷：
         这五层层容器是 flex 横排居中，GameKit.showReading 把 .xxx-reading append 成第二个子项 →
         结果面板与卡片并排把卡片挤窄：320×480 卡片只剩 110px 宽（印章文字竖排截断）、
         390×844 卡片 144×949（重选/寄出按钮掉到 y=813~940 超出 844 视口）、844×390 / 1280×800 也被挤掉约 1/3 宽。
         修：showReading 给层挂 gk-has-reading（关闭时摘掉），css/games.css 末尾对这五层的 .gk-has-reading
         改竖排（flex-direction:column）+ 整层可滚 + 卡片解除窄屏限高 + 结果面板 width:min(680px,100%)。
         实测 320×480：卡片恢复 133px 印章、scrollHeight 628→滚到底「继续」在 414~454 可见；
         390×844 一屏放下（0 溢出）；844×390 滚到底继续按钮 325~364 可见。另 qa-contrast：gamekit
         等层改轮询（修 postcard「起不来」），panels 加 --only= 与收件箱来信投递。

   v3.5.462：320×480 补跑 qa-contrast 的 title / minigame / gamekit 三个 scene 揪出 7 处对比度不达标：
         标题页英文副标题 .title-en（rgba(255,225,238,.75) → .9，4.10/4.33 → 5.11/5.45，同步 index.html 内联关键样式）；
         lightdraw .ld-target-label 4.29 → 6.07（alpha 0.5→0.62）；origami .og-reset 4.19 → 加深文字 #2a1608；
         kite/windchime/bottle/balance 的按钮是 v3.5.381 按错误底色估的深字（实测 1.76~2.99），
         改成近乎不透明的浅色渐变底（alpha 0.92）+ 深字 → 5.6~8.1。另修 qa-contrast 的 minigame 场景：
         单跑时没先进对话页，三次扫到的都是标题页（同 v3.5.381 gamekit 的坑），并加 .mg-overlay 存在校验。

   v3.5.461：后日谈「留言墙」「校刊校对」的 11px 提示行在点选后的态里对比度不达标 —— qa-contrast 新增
         --aw-states 真实点选后实测：留言墙选中态 4.26、已匹配态 4.38；校对选中态 4.24、已匹配态 4.17
         （静态态 5.1 / 5.06 都是过的，所以此前只量静态态没发现）。css/games.css 把
         .wall-note/.wall-bin small（rgba(255,224,176)）与 .proofread-quote/.proofread-bin small
         （rgba(220,228,255)）的 alpha 0.62 → 0.78：修后实测 5.72 / 5.92 / 5.68 / 5.58，六段扫描 0 不达标。

   v3.5.460：后日谈「收件箱分拣」11px 提示行对比度不达标 —— 320×480 跑 qa-contrast --scene=afterword
         实测 .triage-note small（「点击后选择回应」，rgba(216,241,220,0.6)）对比度 4.35 < 4.5；
         按 CSS 复算选中态 3.79、已匹配态（背景 rgba(118,176,128,.26) 更亮）3.67 更低。
         css/games.css 把该 alpha 提到 0.78：默认 6.14 / 已匹配 4.99 / 选中 5.18，三态都 ≥4.5；
         修后重跑 afterword 五层 0 不达标、0 pageerror（qa-results/contrast-460-afterword-320.log）。
   v3.5.459：导出文件名日期写成「昨天」—— 设置面板「导出存档」与账号「导出账号数据」的文件名
         用 toISOString 取日期（UTC），东八区 00:00–08:00 导出时本地已是今天、UTC 还是昨天
         （实测 2027-01-01 05:09 CST 导出得到 sakura-letters-backup-2026-12-31.json）。
         Saves 新增 localDateStamp()（本地年月日补零拼 YYYY-MM-DD），两处导出文件名改走它。
   v3.5.458：设置里补上「背景音乐试听」—— 音效行一直有「▶ 试听」且滑杆松手自动试听，音乐行什么都没有：
         玩家拖 BGM 音量滑杆时，音乐没在播/被拦/已关就完全没声，只能凭猜拖到哪一档。
         音乐音量行改成与音效行同款两段式（标签+试听 / 滑杆+数值），按钮点一下复用 457 的
         __game.retryBgm() 重起播并回报「已在播放（音量 N%）」或「被系统拦下」，滑杆松手静默试一次；
         音乐关着时按钮给一句「先打开再试听」，不做无效播放。
   v3.5.457：被拦态给出「立即重试」按钮 —— 455/456 的「点一下屏幕就能播放」是隐式重试（指针手势），
         玩家想主动救一次时只能点别处，可能正好推进一句对白。设置状态行新增按钮，仅在 blocked 态出现，
         点击调 __game.retryBgm()（引擎新增、可 await：重起播后 650ms 读 bgmAudioEl.paused 判定，
         起来则清 blocked/retryFailed 并 emitBgmState），面板按结果 flashAction「音乐已恢复播放」/
         「仍无法播放，请检查设备静音或音量」，随后重刷状态行。
   v3.5.456：v3.5.455 的提示只停留 1.8 秒 —— 玩家事后打开设置，仍然只看到「背景音乐 开启」，
         而音乐可能正被系统拦着（同一缺陷的另一半）。本版把真实状态常驻到设置面板：
         新增一行 #cfg-bgm-state（默认 hidden，正常态零占位）—— 被拦时「⚠ 音乐被系统拦下，
         点一下屏幕即可播放」，退化为合成音时「当前为合成音（音频文件不可用）」；
         引擎侧新增 emitBgmState() 在状态变化时派发 game:bgmstate，面板即时刷新。
         踩坑记录：.config-row 是 display:flex，会盖掉 UA 的 [hidden]{display:none}，
         探针实测 hidden 时仍占 48px，必须显式 .config-row[hidden]{display:none}。
   v3.5.455：配乐被浏览器拦下时，玩家侧此前完全没有感知——设置里音乐显示「开启」，
         实际一点声都没有，也没有任何提示（实测覆盖 HTMLMediaElement.play 成 reject
         NotAllowedError 后：el.paused=true、#flash-hint 根本不存在）。本版把这件事说出声：
         ①新增 noteBgmBlocked() 单点实现（真实曲目 play 被拒、回前台恢复失败两个入口共用）；
         ②被拦时 flashAction 提示一次「音乐被系统拦下，点一下屏幕就能播放」，同一次会话不重复打扰；
         ③用户手势重试后 700ms 判结果：成起播 → 「音乐已恢复播放」闭环，仍失败 → 
         「可在设置里关掉音乐」并停止无限重绑（bgmRetryFailed）；
         ④__game.bgmState() 增 blocked 位，供契约与 e2e 断言。
   v3.5.454：只发 pagehide 的内核下配乐照旧在响（v3.5.453 的漏网）。v3.5.453 把暂停挂在
         visibilitychange 的 hidden 分支，但 Safari 进 bfcache、以及 pagehide 先于 visibilitychange
         的情形可能只发 pagehide：实测只派发 pagehide(persisted=true) 后真实曲目 el.paused 仍 false、
         程序化 ctx 仍 running —— 页面已冻结、配乐还在响。本版三处收口：pagehide 分支也调
         suspendAudioForHidden()（pause 与 suspend 幂等，与 hidden 重复触发无害）；
         新增 pageshow(persisted) 恢复 —— bfcache 回来不重跑 init、也不一定发 visibilitychange，
         不接就是「静音且无提示」；同时把恢复逻辑抽成 resumeAudioForShown()，visible 与 pageshow
         共用一份（v3.5.453 的缺陷本质就是同一件事写两处、只改一处，不能再犯）。
   v3.5.453：切后台 / 锁屏时配乐不暂停。v3.4.79 只补了「回前台恢复音频」这一侧
         （AudioContext.resume + BGM 元素 play），hidden 分支却一直只有 autoSave(true)，
         手机锁屏、切到别的 App、切标签，配乐照旧在响：真实 ogg 与程序化 WebAudio 两条路径都没停，
         既扰人又耗电 —— 而「回前台专门 resume」恰好说明设计意图是「前台才播」，hidden 侧是漏掉的。
         本版在 hidden 分支补 suspendAudioForHidden()：真实曲目 pause()（回前台由已有逻辑 play 找回，
         从暂停点续播）、程序化配乐 audioCtx.suspend()（音效一并停，回前台 resume 即恢复）；
         顺序放在 autoSave(true) 之后，音频任何异常都不得影响落盘。另补 window.__game.bgmState
         只读诊断口（真实曲目是 new Audio() 且不插入 DOM，页面里查不到，e2e 只能从闭包读）。
   v3.5.452：回信卡卡头行的名字/标题被省略后**没有任何途径看全名**。v3.5.451 为防挤压把两行改成
         单行省略，代价是 320×480@130% 下 8 字名字只露 4 个字（「欧阳雨晴…」）、16 字标题被截 210px，
         触屏没有 hover、又不在 Tab 序列里，玩家分不清这封信是谁寄的、主题是什么。
         存档槽在 v3.5.307/3.5.320/3.5.349 早立过规矩「被截断的单行必须能点一下看全名」，这里补同一条：
         title 留给桌面 hover，点按/Enter/空格给顶部提示（flashHint preempt）；只有**真被截断**的
         元素才进 Tab 序列、才带 button 语义（口径同 v3.5.405 滚动区 tabIndex），且字体就绪
         （document.fonts.ready）后再判一次 —— 首帧字体未上时 scrollWidth 偏小会把「已截断」误判成「没截断」。
   v3.5.451：回信卡卡头行在长名字/长标题下会把读信区挤成可滚。倒计时挪进卡头行后（v3.5.450），
         中间那列（名字 + 标题）是不可收缩的自动宽度：实测 8 字名字 + 16 字标题时，320×480@130%
         整列只能换行，卡头行 51→162px，滚动区内容 233→322，一封短信变成「要滚着读」。
         现在中间列改成 flex:1 1 96px + min-width:0，名字与标题单行省略（text-overflow:ellipsis），
         卡头行高度恒 51px；倒计时文案同时收成「⏳ 限时 Ns」（原「⏳ 倒计时 Ns」在 320 档占 117px，
         收短后腾出 18px 给名字列，短名字与标题都不再被省略）。
   v3.5.450：限时回信卡的倒计时从卡内滚动区末尾挪到卡头行（与头像/发信人同行右侧）。
         v3.5.403 当初把它塞进滚动区末尾是为了在 130% 矮横屏挤出「寄出」的位置，代价是——
         320×480@130% 滚动区可视 233px、内容 268px，倒计时落在 229–264 的下沿，**进卡完全看不到**；
         844×390@130% 正文区只有 84px，它整条压在正文上。限时玩法唯一的时效信息成了最看不见的东西。
         挂进卡头行后高度零增长、进卡即见，顺带把滚动区内容从 268 降到 233（一手不用滚就看全信）。
         文案也收短成「⏳ 倒计时 Ns」（原来最后 5 秒追加的「写不完可先点下方『稍后回复』」
         与卡片底部按钮「稍后回复（保留倒计时）」完全重复，且撑爆卡头行宽度）。
   v3.5.449：后日谈三层（回信分拣 / 纸条墙 / 校刊校对）在「矮屏 + 界面字号放大」下，中间滚动区
             被挤到不可用 —— 三者同构（prompt / hint / progress / columns / info / actions），
             columns 是唯一的 flex:1 收缩项，字号放大后 header 与按钮变高全压在它身上：
             320×480@130% 校对层 columns 只剩 49px（内容 1432px、单张稿卡 146px），一张卡都看不全，
             要滑 30 次才做完 6 条；分拣与纸条墙同样只剩 70px。修法：矮屏档按 --ui-scale 反向补偿
             卡片内边距与 hint / progress / info 间距（100% 一分不动），columns 回到 149px（分拣 205、墙 182），
             滚到底最后一张完整可见且可点中，确认按钮始终在视口内。契约 tests/afterword-compact.test.mjs 3 条。
   v3.5.448：矮屏选项层在「界面字号放大」下又放不下了。v3.5.207 当年只按 100% 算过收紧
             （gap 18→10、按钮内边距 18/32→14/26），844×390 的 day2_choice 4 项落到 371px 刚好在屏内；
             130% 下按钮高 66px、4 项内容 415px > 视口 390，第 4 项「天台透气」bottom=405 又被切掉 15px。
             矮屏档按钮垂直内边距改按 --ui-scale 反向补偿 + 40px 触控底线；#choices 接公共 SakuraScrollFade
             （fade-start / fade-end，转屏重算），多周目 7 项溢出时终于有「还能往下」的提示。
   v3.5.447：新手引导卡教程列表只做了上沿渐隐（v3.5.262），静态停在顶部时下沿永远留一截半行 ——
             320×480 @130% 列表可视区 153–363px、第 3 条 li 占 348–465px，露出的半个 <kbd> 胶囊
             看着像列表底下多出来一个按钮。补 is-end 同步 + .is-scrollable:not(.is-scrolled) 底部 30px
             渐隐、滚到底撤掉（与 .overlay-body / #title-screen 同口径）。四档视口 ×2 缩放实测。
   v3.5.446：章节加载等待提示条「玩法准备中…」（js/games/lazy-loader.js）字号 15px / 字距 2px 写死，
             130% 下仍是 15px。改 calc 跟随（130% 实测 19.5px / 2.6px，宽 152→183，三档视口 0 出界）。
             同时把 tests/inline-fontscale 的扫描面从「两个 ui 文件」改成 js/ui + js/games 目录全量 ——
             它标题写着「ui 与 games」，games 却从来没扫过，才漏了这一处。
   v3.5.445：迷你玩法浮层（写作/跑步/涂色）的字号完全不跟 --ui-scale —— 玩家把界面字号设到
             130%（正文 20.8px）后，玩法标题/说明仍是 19px/11px。6 个说明性选择器 × 3 档媒体
             查询全部改 calc(Npx * var(--ui-scale, 1))；矮屏涂色色块按缩放反向补偿（100% 仍 62px，
             130% 50px），否则 844×390@130% 整块溢出视口 15px。新增契约 3 条。
   v3.5.444：界面字号 130% 下「运行时内联样式」还没跟随 —— 浮字提示条 16px、梦境场景卡 15px 实测不动。
             11 处文字类 cssText 字号改 calc(Npx * var(--ui-scale, 1))，layoutFlashHint 默认档的
             写死 16px 一并改掉（它每帧覆盖，是提示条不跟随的直接原因）。新增契约 3 条。
  v3.5.443：130% 字号下未解锁关键词的「？？？？」被「稀有」tag 挤成省略号（11 条里 7 条：
             chip 121px 放不下 mark 19 + name 66 + tag 28 + padding/gap，名字被压到 52px；
             1280×800@130% 更只剩 41px）。tag 改成 chip 右上角角标（absolute），名字拿回完整 66px；
             qa:locked-kw 补 1280@130% 档 + 「名字自身被裁」判据（回退验证：旧样式立刻报 7+7 处红）。
   v3.5.442：CG 图鉴面板打开后焦点掉到 body（qa-panel-open-scroll 的 390x844 cg 行 FAIL）。
             两处叠加：ensureOverlayFocus() 的候选选择器不排除 disabled —— 补批把「▼ 加载更多」
             置成 disabled 后浏览器把焦点踢回 body，而选择器仍挑中这颗按钮，focus() 静默失败；
             appendBatch 置 disabled 时也没接管焦点。修法是候选排除 disabled + 只认真有布局盒的节点，
             并在禁用按钮前记下焦点、禁用后交给第一张已解锁 CG 卡（没有则退回关闭按钮）。
             实测面板焦点普查 17 通过 / 1 失败 → 18 项通过 / 0 项失败。
   v3.5.441：门禁体检 —— 版本号没变、玩家可见行为没变，但把「瞎掉的一半门禁」点亮。
             八个浏览器检查工具把 process.env.GAYME_CHROMIUM（平时为空）直接当 executablePath，
             Playwright 于是退回自锁 revision 1248，而本机只有 chromium-1169，一跑就抛
             Executable doesn't exist。真结局三条线、后日谈五玩法、计时器抢面板、跨局进度、
             Esc 回标题、标题英文断行、10 分钟长稳 —— 这些检查长期跑不起来，等于没有。
             全部改走 tests/browser/browser-paths.mjs 的 chromiumLaunchOptions()；
             check-progress-counter 另修一处过期正则（页脚在 435/437 已从「已访问节点：N」改成两个口径）。
             soak 监听账本加 WeakRef + isConnected 过滤：CG 图鉴每次渲染新建的定位条 / 加载更多按钮 /
             卡片上的监听会随元素回收一起消失，旧账本只记字符串、不跟 GC，于是每打开一次 CG 面板 +2，
             10 分钟判成「每周期 +1.96 泄漏」，而同报告 detached 稳态 -0.01、heap 0.046 本就 PASS。
             改看仍连接的监听后同一次运行 24→30（每周期 0.00，PASS），证实无真实泄漏。
             新增契约 tests/tool-browser-launch.test.mjs（4 条）锁住「scripts 里的工具必须走统一路径」，
             一写就抓到另外两个失修工具（qa-esc-title 9/9、qa-title-en 6/6 修好通过）。
             四条检查接入 npm scripts：qa:trueend / qa:timers / qa:afterword / qa:progress / qa:soak10。
   v3.5.440：同一个统计面板在横屏矮屏（844×390，正文可视高只有 207px）要用 1.57 屏 ——
             2 列 4 行、卡高 66、正文 324px > 可视 207px，首屏只看得到 4 张。
             横屏矮屏（宽 ≥700 且 高 ≤480）改 3 列紧凑（与 320 档的 max-width:360px 互斥）：
             卡高 46、3 行 × 46 + 2 × 8 = 154px，八张一屏看完（首屏 4 → 8 张），130% 缩放同样 8 张。
             探针 qa:stat-grid 扩到 32 项（新增 844×390@100%/130% 两档，判据「8 张 + 无滚动」）。
   v3.5.439：数据统计面板在 320 档（320×480）八张卡排成 1 列 —— 首屏只看得到 3 张，
             「累计时长」要滚 2 屏。根因是卡片样式写在 panels.js 的内联 style 里，
             内联样式优先级高于普通选择器，媒体查询根本改不动，于是 v3.5.305 注释里
             「窄屏多列」的意图在 320 档从来没生效过（内容区 251px < minmax 的 280px 下限）。
             修法：样式搬进 CSS class（.stat-card/.stat-row/.stat-label/.stat-value/.stat-bar/
             .stat-bar-fill），窄档（≤360px）2 列紧凑（间距 8px、内边距 8/10px、标签 12px 无字距）。
             实测 320×480@100%：卡高 66→46、正文高 604→254、首屏 3→8 张全可见且无需滚动；
             320×480@130% 首屏 6 张（原 2 屏多）；390/844/1280 档外观不变。
             新增探针 tools/qa-stat-grid.mjs（五档 × 横向溢出/文字截断/首屏卡数，26 项）。
   v3.5.438：流程图点开节点看到详情，但详情可能整块落在面板视口之外 —— 玩家以为「点了没反应」。
             详情插在节点**后面**，而玩家最常见的动作正是在面板底边附近点开某组的最后几个节点。
             实测三档视口（v3.5.437 线上同版逻辑），节点底沿距面板视口底只剩 2px 时点开：
             320×480 详情上沿 315、视图高 308（100px 全在视口下）；390×844 上沿 628 / 621（118px）；
             844×390 上沿 215 / 207（100px）—— 屏幕上唯一变化是几乎看不出的节点态切换。
             修法：openDetail 插入详情后按矩形比较，底部不够就把面板滚到详情下沿 + 8px 余量可见，
             顶部不够则回滚到详情上沿 - 8px；键盘 Enter 走同一条路，天然一起修好。
             新增探针 tools/qa-flow-detail-visibility.mjs（三档 × 节点摆底边/顶边 × 点击/键盘，
             判据：详情可见比例 ≥ 60%、上下沿不越界）。

   v3.5.437：上一版把「/ 637」摆上流程图页脚之后，暴露出一个更扎眼的问题 —— 图上其实只有 66 个框。
             流程图是「主线骨架图」：8 组白名单共 66 个关键节点，而全剧本 637 个（逐日剧情、支线细节、
             玩法结果态都在里面）。玩家访问了 100 个节点、页脚写着「100 / 637」，可桌面上数一遍只有 66 个框、
             其中亮着 20 个，两个数无论如何都对不上，只会以为自己漏掉了一整个面板。现在页脚改成
             两个口径并列 + 一句对账说明：`主线节点 m / 66（p%）· 全剧本 N / 637（q%）`，第二行
             `另 X 个已访问的逐日 / 支线细节节点不在图上，完整节点数见统计面板。`（X=0 时换成静态文案）。
             X 取「已访问且不在主线白名单里、且节点仍存在」的个数（老档残留 id 不计），恒有 m + X = N，
             玩家第一次能把「我走过多少」和「图上看到多少」对上账。探针 qa:flow-progress 增加对账恒等式、
             「主线分母 = 图上框数」「主线已探 = 图上亮框」三项，34 → 46 断言。

   v3.5.436：浮层面板的委托监听每打开一次就多叠一层、永不回收 —— 流程图第二次打开后点节点「点了没反应」。
             `#overlay-body` 是全游戏复用的同一个元素，各面板渲染只是覆盖 innerHTML，可各面板的
             委托监听都写成「每次渲染 addEventListener」：打开 N 次就有 N 层 handler。实测 390×844：
             流程图第 1 次打开点节点正常展开；第 2 次打开点一下 detail 数仍为 0（两层 handler 各跑一次，
             第一层展开、第二层把同一节点当成「已展开」收起），第 3 次又能展开（奇偶交替）——
             玩家第二次、第四次看流程图就没法读节点正文。存档面的槽位名点击、CG 图鉴的 scroll 兜底同理。
             修法：panels.js 新增 onOverlayDelegated(type, key, handler) —— 按 type+key 只绑一次、
             每次渲染更新最新 handler，叠层消失且始终用最新闭包；流程图的 click/keydown、存档面
             click/keydown、CG scroll 兜底四处改为走它。新增探针 tools/qa-panel-rebind.mjs
             （流程图开关 4 轮 + 键盘 1 轮 + 存档 3 轮，每轮都要「点一下展开、再点收起」）。

   v3.5.435：流程图给玩家认路，但进度读不出来：页脚只写「已访问节点：N」这个绝对数，没有分母、
             没有百分比 —— 玩家看不出自己走了多少、还差多少；同一批数据在统计面板里写的是
             「剧情进度 N / 637」，两处口径不一致。另外 8 个分组标题只有组名，哪条线一步没走、
             哪条线走了大半，都得点开一层层数。修法：页脚改成与统计面板同一分母（脚本节点总数 637）
             并补百分比，每组标题右端补「本组已探 / 本组总数」；顺带把节点渲染里每节点一次的
             getScript() 提到循环外（66 次调用降为 1 次），跨局累计判据仍先读 exploredNodes 再回退
             visitedNodes。新增探针 tools/qa-flowchart-progress.mjs（390×844 / 320×480 两档：全空、
             部分探过、全探过三种状态，逐组比对标题计数与 DOM 里 .visited 个数、页脚百分比与
             visitedCount 自洽）。

   v3.5.434：CG 图鉴在主流手机竖屏（390×844）下永远看不到第 9 张以后的画。分页靠 IntersectionObserver
             在哨兵「相交状态翻转」时补批（每批 4 张），而 390 档内容不足两屏，哨兵长期落在
             rootMargin 240px 内、插入第二批之后不再翻转：全解锁也只渲染 8/11 张，滚到底同样停在 8 张，
             底部那行「向下滚动加载更多」还是一句纯文本（点不动、不可聚焦）—— 玩家把图鉴滚到底也拿不到
             剩下 3 张。修法两步：①每批插入后自查哨兵是否仍在可视范围（rootRect.bottom + 240），在就
             继续补批，直到填满视口或全部显示（fillViewport，guard 40 轮防死循环，CGS 只有 11 张）；
             ②底部提示改成真 button「▼ 加载更多（还剩 N 张）」，点击/回车直接补一批，全部显示后
             disabled 并改成「已显示全部 N 张」。新增探针 tools/qa-cg-more.mjs（三档：390×844 / 320×480 /
             1280×900），对线上 3.5.433 跑 7 项红（390 档卡片 8、提示是 DIV 点不动），本地 16 项全绿：
             390 打开即 11/11，320 首屏 8 → 滚到底 11 → 点按钮 8→11。

   v3.5.433：浮字提示条（#flash-hint）的位置只在「弹出那一刻」算一次 —— 玩家先看到
             「🌸 林诗雨 发了新动态」，1.2 秒窗口内点开关键词面板，提示条仍钉在 top:88，
             320×480@130% 与「收集进度 · 关键词 0/11 · 合成 0/11 · 记忆 0 段」那行重叠 13494px²
             （截图里两行字叠成一团）；390×844 压正文区 7577px²、844×390 压 8539px²。
             3.5.395~3.5.399 的「浮层打开时挪到面板下沿之外」只在面板已开、提示后弹时生效。
             修法：把那段尺寸 + 定位逻辑抽成可重入的 layoutFlashHint()，显示时算一次、
             openOverlay 渲染后与 closeOverlay 收起后各再算一次（关面板要归位，否则停在下沿之外压对话框）。
             新增探针 tools/qa-flash-hint.mjs（三档 × before/inside/after 三场景），对线上 3.5.432 跑
             before 场景三档全红（13494px²）、本地三档全绿。顺带修整局试玩探针的翻页误报
             （长段落点击是「先翻页、翻到底才推进」，此前把正常翻页当「点了没反应」）。

   v3.5.432：431 的「上一句」引用让自由写信界面高了 36px，软键盘弹出后「✉ 寄出」被顶出可见区
             （320×480 键盘吃掉 192px 后可用高度 288，按钮 bottom 从 263 推到 299，defects 1l inView=false）。
             键盘期收起引用行（#choices.kb-open .letter-lastline{display:none}）—— 输入时玩家在看输入框。
             复测 320×480 / 390×844 / 844×390 三档 inView 全 true（bottom 251 / 370 / 216）。

   v3.5.431：整局连贯试玩探针在信件节点报「对话框点不到」—— 查下去是真的：
             showLetter 打开 #choices（inset:0 全屏层，rgba(10,8,18,0.66) + blur(4px)）时没有收起 #dialog-box，
             本节点刚打完的对白整块留在暗层底下；320×480@130% 实测对话框 316~466 与三个选项按钮完全重叠，
             正文中心的 elementFromPoint 直接是 BUTTON#.choice-btn —— 玩家看到「按钮压着半透明灰字」，
             读不全还显脏。同时「你的回信——」被日期条与横排心条夹在中间。
             修法：①.showLetter 里收起 #dialog-box；②prompt 下补一行 .letter-lastline「上一句：…」（两行截断、
             pointer-events:none），对白不丢；③选项/信件层打开时淡出日期条与好感心条（:has 规则）。
             实测 letter_1 / letter_2 × 320@130% / 390@130% / 1280×800：对话框与选项重叠 150 → 0、
             引用行 36px 在屏内且不与选项重叠、pageerror 0。

   v3.5.430：合成台把已合成的配方也照列（结果名换真名 + 标「已合成」）—— 满收集 11 条里 10 条是死行，
             320×480@130% 合计 1485px（5.2 屏），而同一批信息下面「✦ 已合成概念」里已有一份。
             现在合成台只列未合成配方，全合完给一句「N 条配方已全部合成 · 点下面回看」。
             面板 sh：满收集 3190 → 1953，「已发现关键词」1910 → 673。

   v3.5.429：新玩家打开 🔑 看到的是两屏「你还没有」—— 11 张未解锁词卡是三行卡（关键词 / ？？？？ / 尚未发现），
             而 .gallery-grid 的 minmax(180px,1fr) 在 251px 内宽下只排一列，11 × 116px = 1280px。
             锁位本身有价值（看得见还差几个、稀有度分布），压成一行：🔒 + ？？？？ + 稀有度，两列网格 → 383px。

   v3.5.428：关键词面板最容易忽略的一段是「记忆片段（循环保留）」—— 满收集 8 段在 320×480@130% 是 1300px
             （≈4.3 屏），把「已发现关键词」压到第 10 屏（3094）。与缺料 / 已合同型折叠，
             头部写「N 段 · 最新『标题』」；合成回忆写入时先展开再重渲染，刚拿到的那段必须看得见。

   v3.5.427：上一版给「已合成概念」加的折叠，把 v3.5.365 的定位条弄哑了：目标卡在 hidden 容器里，
             rect 全 0，scrollIntoView 不报错也不生效 —— banner 写着「本页 3 项新解锁」，点下去屏幕不动。
             locateFirstNew 先按 aria-controls 反查折叠按钮点开（复用同一套 sync），再滚动、再描边。

   v3.5.426：关键词面板「已合成概念」默认全展开（卡片 + 标题 + 描述，11 条能铺几屏），而它下面是
             玩家真正要看的「已发现关键词」—— 合得越多，自己的词越往后压。改为与「尚缺材料」同一套折叠语言：
             头部自带「N 条 · 最新『X』」（不点开也知道合成了什么），默认收起，状态存模块级。
             合成成功时先置展开再重渲染 —— 折叠态下新卡在 hidden 容器里，v3.5.420 的 scrollIntoView 等于没发生。

   v3.5.425：CG 图鉴空态并入统一空态卡（v3.5.423 的「图标 + 主标题 + 指引」三要素）。
             此前那张是 v3.5.276 手写的独立一套（.cg-viewer-empty，字号与边框都和别处不同），
             同一款游戏里两套空态语言，玩家会以为是两个系统的页面；顺手删掉三条死样式。

   v3.5.424：关键词面板「收集进度」的计数串在 320×480@130% 右端溢出 24px（「0 段」的「段」压在卡片边上）。
             病根不是宽度不够，而是三段各自 nowrap 又彼此紧邻、没有断行机会 —— 浏览器不会在 inline 边界断行，
             上一版「三段 top 相同」的判据把这种「挤成一行 + 右边被切」判成了通过。
             修法：段与段之间留真实空格 + .kw-prog-seg 改 inline-block，放不下时在「·」处折行（320@130% 折两行、
             每段完整、段右溢出 0）；devtests 1av 判据同步改成「每段单行完整 + 不溢出容器」，
             qa:copy-fit 扩到 6 档（320/390@130%、320/390@90%、320@115%、1280@130%）并改查溢出。
             另：字号档真实范围是 0.9–1.3（saves.js 里 min/max），1.5 不存在，别按 1.5 设计判据。
   v3.5.423：收件箱 / 朋友圈的空态只有一行居中字，新玩家点开空面板不知道「等什么、内容从哪来」
             与 CG 图鉴的空态说明卡不是一套语言。两处统一成 emptyStateCard：
             图标（✉ / ✦）+ 主标题 + 一句「什么时候会有内容」（收件箱点名诗雨/夏织/苏念，
             朋友圈写「走完新的一天」），role=status、图标 aria-hidden、字号跟随 --ui-scale，
             max-width 420px 兜宽屏、max-width:480px 收内边距；新增 tests/empty-state-card.test.mjs 3 条。
   v3.5.422：130% 下关键词面板的来源说明占 4 行（137px），把「✦ 关键词合成台」标题压到视口底边 391，
             首屏只露 21px，新玩家看不出面板下半段是什么。文案收成 26 字一句（3 行 109px）：
             来源（剧情线索与选择）、门槛（集齐两个）、去处（下方合成台）都保留，标题上到 363。
             同时把「九类面板打开后不被自动滚动、焦点留在面板内」接进 test:defects 全量门
             （v3.5.420 那个坑的行为层门禁，160 项 → 161 项）。
   v3.5.421：320×480@130%（玩家最常用的一档）关键词面板「收集进度」把计数折成「… · 记忆」+「0 段」，
             「记忆」和它的数值被拆到两行、第二行还右对齐顶到卡片边，读起来像错位的两个字段。
             计数拆成三个 white-space:nowrap 片段，“关键词 N/M”“合成 N/M”“记忆 N 段”各自不再断开，
             换行只发生在「·」处；四档实测（320@100/130/150%、390@130%）三段始终同一行，无横溢出。
   v3.5.420：v3.5.419 的折叠按钮成了关键词面板里「第一个可聚焦元素」，打开 🔑 面板时 ensureOverlayFocus
             送焦点，浏览器 focus() 默认把目标滚进视野 —— 320×480@130% 面板一打开就被滚到 330，
             顶部「✦ 收集进度」与首次进入引导行被顶出视口（提示行 top -87），玩家看不到面板在说什么。
             本版把焦点注入统一改成 focus({ preventScroll: true })：焦点照样进面板（键鼠困焦不退化），
             滚动位置归零。九类面板实测 scrollTop 0、焦点都在面板内；入口 130% 提示行 top 243。
   v3.5.419：关键词面板首屏被「尚缺材料」占满 —— 11 条缺料在 320×480@130% 铺 2242px，「已发现关键词」
             被推到第 7 屏。本版缺料清单默认折叠成一行按钮（68px），点开才是完整清单，aria-expanded 与箭头
             同步、状态存模块级 composeLackOpen；说明「✕ 是还没集到的词」移进展开区。折叠 not 删信息：
             panel sh 3840 → 1694、已发现关键词 top 2451 → 467；展开后 sh 3728、条目 11 条、overX 0。
             坑：toggle 用 display:flex 时宽度只有 213（父块 fit-content），折三行 129px；改 block 后 68px。
   v3.5.418：发版自检的盒子名过期 —— verify_release / deploy_box 默认 sbjp，盒子 12-25 已改名 hqlak47，
             --with-box 三项 2096 检查（首页 200 / X-Frame-Options / CSP frame-ancestors）每轮全红，看着像
             线上安全头退回，实则连的是不存在的盒子。实测 GAYME_BOX=hqlak47 后同站点同配置 28/0 全绿。
             两脚本默认值同步为 hqlak47（仍可 GAYME_BOX / SAKURA_BOX 覆盖）。
   v3.5.417：未破环结局唯一的出路（合成樱花信）没有入口 —— 结局屏只有「返回标题 / 结局图鉴」，
             提示行是纯文本，照它去做得先回标题、再继续/新游戏拿到顶栏才能点 🔑，一个指引走三段路。
             本版把这一行变成 role=button + tabindex=0 + aria-label + 虚线下划线的入口，点击 / Enter /
             空格直达关键词面板。loopHint 是复用 DOM，所以 removeAttribute 写在分支链之前（否则上一局
             的 role 会带到真结局屏）；打开前先 focus()，否则关闭面板时「打开前焦点」记成 BODY。实测：
             点击 → 面板开、有樱花信按钮 → 合成提示「走到最后那屏会多出一条选择」 → 点真实关闭键 →
             结局屏仍在、overlay 关、焦点回 ending-loop-hint、pageErrors 为 null。新增契约 2 条。
   v3.5.416：合成台把缺料配方列出来了，但没说「缺的那个词本身还得合成」，也没说合成之后能干什么。
             ① `祭信` / `未寄信` 不在关键词池里（它们是配方产物），玩家看到「✕ 祭信」会去找一个不存在
             的词 —— 本版在「还差 N 个关键词」后追加「部分需先合成」（`resultSet` 判定该名字是否为
             某条配方的 result）。② 合成「樱花信」成功时原来只有「✦ 合成成功：樱花信」，玩家不知道它
             通向哪；引擎只在「当前正停在带 choice 的节点上」才重绘选项（refreshChoicesAfterCompose），
             所以按真实状态分两句：停在选项屏 →「这一屏已多出一条选择」；其它位置 →「走到最后那屏会
             多出一条选择」（不能对结局屏之后合成的玩家写「已经多了一条」，那是假承诺）。两句与
             「合成成功」合并成同一条抢占提示 —— 分开发会被队列吃掉（实测后发那条要等 1.2s+320ms）。
             实测：true_choice 上合成后关闭面板，选项从 3 条变 4 条、新增「★ 「樱花信」—— 把祭信与
             未寄信合在一起 ★」；提示在 320×480@130% 下 288×54、底边 476/480 仍在视口内（仅 4px 余量，
             所以文案刻意压短）。新增契约 2 条。
   v3.5.415：结局屏说了「还差合成樱花信」，合成台里却没有这一行。`renderKeywords()` 只用
             `recipes.filter(r => 两个原料都已拥有)`，而「樱花信」要「祭信」+「未寄信」——这两个本身
             还是合成产物（祭信=樱花祭+回信，未寄信=匿名信+学姐）。所以只要玩家缺其中任何一个，
             面板里就**完全没有关于樱花信的痕迹**，v3.5.414 刚补的指引在下一步直接断掉。
             本版把配方分两组：可合成的照旧在上；**尚缺材料的列在下面**，原料名照示（学姐台词本来就
             讲过要哪两个），缺的那个加「✕ 」前缀，行尾写「还差 N 个关键词」，且**不给合成按钮**；
             合成台渲染条件从「有可合成配方」改成「有配方」，零关键词的新玩家也能看到合成台存在。
             实测 320×480@130% / 844×390@130% / 390×844@130% 三档：缺料区 9~11 条、樱花信始终可见、
             横向溢出 0、面板照常可滚；390 档点「合成」仍能产出樱花信并移到「已合成概念」。新增契约 1 条。
   v3.5.414：LOOP ENDING（未破环）结局屏不给下一步。`true_ending` 的正文与真结局 `true_break_ending`
             几乎一字不差（只差最后一句「这一次，樱花不会再倒着飘了」），读完像已经通关；而结局屏
             底部的循环提示是通用 else 分支的「⟲ 第 N 次循环 · 关键词与记忆将被保留」——玩家不知道
             自己还差「合成樱花信」这一步，也不知道该回下一轮去做。本版给 showEnding 加 `true_unbroken`
             专属分支，把整句替换成「✦ 还差合成「樱花信」 · 才能打破循环」，用与通用分支完全相同的
             lh-sep 两段结构（窄屏隐藏分隔符后仍折两行），**不新增行**：320×480@130% 实测 contentBottom
             461/480 与改前一致、844×390@130% 382/390（仅 8px 余量）也一字未变。新增契约 1 条。
   v3.5.413：超时文案要与 v3.5.412 的「跨周目可重试」机制一致。v3.5.412 让超时未回复的限时来信在下一轮
             循环里重新可回，但卡片里仍写着「未在限时内回复。消息已过期。」，提示条也只说「写过的内容还在这条
             里，点开可复制」——玩家会以为这封信永久失效，不会再去下一轮碰它，5 段视角独白的可达性修复
             等于被文案抵消。本版把过期说明改成「这条这一轮错过了；下一轮循环里，它还会再来」，提示条改成
             「写过的字还在这条里，下一轮循环还会再来」（24→26 字，窄屏提示条不额外增高）。措辞严格限在
             「下一轮循环」：同一周目内不会重置，写成「随时能再回」就是假承诺。新增契约 1 条。
   v3.5.412：限时收件箱消息在**新一轮循环**里要重新可回复，此前是永久锁死。`Saves.saveInbox` 按
             id 去重后直接 return false —— 玩家只要在 30/45 秒限时里没写完（或关键词没匹配上），这条消息
             就永久停在「已超时」，之后玩多少轮都不再给机会。而剧本里有两个「视角」节点只认这些限时消息
             产出的记忆：`诗雨·敢` ← msg_shiyu_d2（30s）、`诗雨·凌晨·写下去` ← msg_shiyu_night（45s），
             等于一次限时失败就让两段内心独白永久不可见，且玩家完全无从得知（图鉴里也没提示）。
             本版给收件箱记录加 `loop`（所属周目），只在「已过期且未回复」且「记录周目 ≠ 当前周目」时
             重置为未读未过期：同周目内重访同一节点不重置（防回退/回放无限续命刷时限）、已回复的永不重置
             （回复不可撤销）、旧存档无 loop 字段按第 0 轮处理（跨周目同样救得回）。重置后走既有的
             flashHint「新消息」+ 收件箱红点，玩家在新周目能正常再试一次。新增 tests/inbox-loop-retry.test.mjs 6 条。
   v3.5.411：正文末行门禁在旧引擎上一直假红，根因不在产品而在「横向可滚」：矮屏/窄屏档正文框是
             max-height + overflow-y:auto，CSS 规定一个方向 auto、另一个 visible 时 visible 会被
             算成 auto —— 于是 overflow-x 实际也是 auto。320×480@1.3 实测 scrollWidth 262 >
             clientWidth 259，那 2.7px 全部落在含 U+2060（word joiner，剧本用来防断行的不可见字符）
             的长句上：Chromium 1169 按极小宽度参与排版、Chromium 1243 不计宽。本版给正文框显式
             overflow-x:hidden + overflow-wrap:break-word —— 正文是纯阅读区，横滚会顺手吃掉经典滚动条
             15px 宽、让长句换行点抖动，本版起一律不给横滚。量具同步校准：overflow-x:hidden 下
             scrollWidth 仍会大于 clientWidth，但那点余量既滚不动也看不见，故判据按「能不能滚」分档
             （hidden 允许 ≤8px 排版余量，auto/scroll 一点都算缺陷）。实测同一份代码：Chromium 1169
             下 320×480@1.3 由 clip=9 → clip=0、844×390@1.3 全程 clip=0，test:tail 两档 EXIT=0。
   v3.5.410：界面字号这块欠的账比前几版大得多。写完 v3.5.409 之后做了一次全 css 普查（按规则块扫
             font-size，排除 calc / var / em / % / rem），结果 css/games.css 88 个玩法层的基础档
             有 364 处字号是全写死的、跟随数为 0 —— 玩家把「界面字号」调到 130%，对白、选项、面板、
             存档槽都跟着放大，一进任何玩法就全部退回原尺寸。style.css 另有 23 处基础档写死
             （标题页 .title-cn/.title-en/.title-sub/.title-menu、顶栏、存档面板、收件箱头像文字等）。
             本版把两边共 368 处基础档字号改成 calc(Npx * var(--ui-scale, 1))（100% 档数值一字不变），
             并新建 tests/ui-scale.test.mjs 与基线快照 tests/fixtures/ui-scale-baseline.json 把
             「允许写死的字号」固化：以后新增任何写死字号（不在基线里）直接红灯，不必再靠人肉普查 ——
             这正是 v3.5.407 漏 8 处、v3.5.408 漏 21 处的根因。基线里保留 114 条并逐条写明理由：
             95 条是 @media 档位里的压缩值（矮屏/窄屏有意压小，跟随缩放会把「压扁」变成「放大」，
             破坏该档位设计意图，如 #click-hint 窄屏 12px 受 v3.5.213 契约锁定）、19 条是装饰尺寸
             （图标 emoji、伪元素图形、邮票印章文字）。负例实测：临时加一条 .zz-negative-probe{font-size:17px}
             契约立刻报红并打印出该选择器，删除后回到 3/3。抽样实测 390×844：标题 13→16.9、存档面板
             标题 22→28.6、对白 17→22.1、塔罗提示 20→26、玩法按钮 17→22.1，全部等比；320×480 部分条目
             被窄屏档写死值盖住（档位跟随留到下一版单独处理，需逐档验证不能盲改）。npm test 348/348、
             consistency 69/69、ui-scale 3/3。

   v3.5.409：回响（.echo-layer）与气味闪回（.scent-recall-layer）自上版补了 overflow-y:auto 之后
             能滚了，但滚起来没有任何「下面还有」提示 —— 内容在层边缘被硬切。全项目其它四个可滚区
             （收件箱回信卡、时光胶囊投递层、后日谈 postcard/timeline/triage/wall/proofread）都接了
             14px 两端渐隐，唯独这两层没有。本版新增内部工具 bindLayerScrollFade(el)，在回响的
             已确认态、回响的正常态、气味闪回三处 appendChild(layer) 之后各绑一次（必须在挂载之后：
             未进文档时 scrollHeight/clientHeight 都是 0，首帧判「不可滚」就再也不挂类，v3.5.406 踩过），
             CSS 给两层各补 fade-end / fade-start / fade-start.fade-end 三组合 14px mask。
             实测 320×480@130%：回响初态 fade-end（sh 516 / ch 480），滚到底只剩 fade-start；
             闪回常态内容不溢出（320×480@130% sh=ch=480）故不挂类、边缘不被白切，
             造溢出档 320×360@150% 与 320×400@130% 均正确挂 fade-end→fade-start。
             新增契约 1 条（三处绑定必须在函数体内 + 六组合规则），layer-overflow 15/15。

   v3.5.408：梦境 / 回响（echo）/ 气味闪回（scent-recall）三层同样不跟随「界面字号」，且 130% 下
             梦境层标题会压住场景圆、「✕ 醒来」按钮被标题压掉一半。只读普查确认：这三层共 21 处
             字号全写死（dream-scene 14/12、dream-title 20、dream-hint 13、echo-head 16、echo-quote
             22/18、echo-ctx 13、echo-acknowledged 14、echo-choice 16、echo-close 13、scent-label
             12/10、scent-text 20/15/17、scent-flashback 16/13、scent-btn 17/14/15），跟随数 0 ——
             与 v3.5.407 的投递层同一批漏网（都是 v3.5.227 字号线普查之后新增的剧情互动浮层）。
             本版 21 处全改 calc(Npx * var(--ui-scale, 1))（图标 .ds-icon 26px / .echo-icon 22px
             属刻意固定的装饰，白名单不动），100% 档数值不变。溢出兜底两层：.echo-layer 与
             .scent-recall-layer 基础档补 `align-items: safe center` + `overflow-y: auto`（原来是
             flex center 且无 overflow，放大量会把溢出量上下均分到屏外 —— v3.5.406 同款事故）。
             另修梦境层的两处连带缺陷：① `.dream-grid` 顶部留白改跟随缩放（标题是绝对定位、不占流，
             130% 时标题变高会压住首排场景圆）；② 窄屏（≤768px）标题收字号与字距并改左对齐让开
             右上「✕ 醒来」—— 居中时 130% 下标题右边缘 240 与按钮左边缘 210 重叠 30px，按钮被
             文字压掉一半、玩家找不到出口。实测：320×480@130% 标题 20–80 / 首排卡 117 / 醒来按钮
             210–300，三处零相交；130% 下三层字号 12→15.6、13→16.9、16→20.8、17→22.1、20→26、
             22→28.6，三层内容均未溢出（闪回 390×844 内容 102–558、按钮 586–672 仍在视口内），
             echo 320×480 层 sh 516 / ch 480 可滚且选项按钮 228–314 首屏可见。契约 +1（layer-overflow 14/14）。
   v3.5.407：时光胶囊投递层不跟随「界面字号」。这一层的四类文字全是写死 px ——
             标题 18、来源标签 12、正文 17、读完按钮 15（矮屏档 15/11/14/14）；设置里把界面字号
             调到 130% 时，对白 22.1px、玩法说明栏 16.9px 都放大了，投递层的信正文仍停在 17px ——
             而这一层正是玩家要逐字读完的 200 字长信（320×480 下 @100% 与 @130% 实测数值完全相同，
             层高都 676）。v3.5.227 起这条线一路补到对白 / 选项 / 面板 / 97 玩法按钮与状态行，投递层
             是漏网。本版 8 处全改 `calc(Npx * var(--ui-scale, 1))`，100% 档数值一字不动。实测七档
             （320×480@100 / @130、375×667@130、390×844@100 / @130、844×390@130、1280×800@130）：
             正文 14 / 18.2、17 / 22.1；标题与标签、按钮同步放大（19.5 / 23.4、14.3 / 15.6、
             18.2 / 19.5）；卡片顶仍 ≥50、底仍 ≤视口、「读完」仍首屏可见（390×844@130 733–783）、
             滚动区 sh 从 1374 长到 2093 且底部渐隐正确，三处文本 `scrollWidth > clientWidth` 全 false。
             契约 +1（layer-overflow 13/13）。
   v3.5.406：时光胶囊投递层在普通手机竖屏（390×844）上直接把玩家卡死。这一层是 flex + center +
              overflow:visible，只有矮屏档（≤560 高）修过「顶端对齐 + 层内可滚」；390×844 高 844
              不落在矮屏档，收 3 颗满字（200 字）胶囊时 wrap 高 1503、卡片顶 -315（「——过去的自己
              寄来了一封信——」整块在屏外）、「读完」1115–1158 在视口外，而层自身不可滚 —— 读完信
              也没有出口。375×667 同样（顶 -403、按钮 1026–1069）。改法照 v3.5.403 回信卡同一套结构：
              `.tc-deliver-wrap` 加 `max-height: calc(100vh - 90px)` + `overflow: hidden`，标题与胶囊
              收进 `.tc-deliver-scroll`（flex:1 1 auto + min-height:0 + overflow-y:auto）并接公共渐隐，
              「读完」留 wrap 内常驻卡底（flex:0 0 auto）；层基础档补 `align-items: safe center` +
              `overflow-y: auto` 兜底（内容仍高于视口时顶对齐，不再上下均分溢出）。七档实测
              （320×480@130 / 320×480 / 375×667 / 390×844 / 390×844@130 / 844×390@130 / 1280×800）
              卡片顶不再为负、「读完」全部首屏可见。踩坑：渐隐第一版绑在 appendChild 之前 —— 元素
              不在文档里时 scrollHeight/clientHeight 都是 0，首帧判「不可滚」就再也不挂类（静默失效），
              已改为挂载后绑定。契约 +1（layer-overflow 12/12）。
   v3.5.405：回信卡的卡内滚动区键盘到不了。v3.5.403 之后它是卡片里唯一的滚动容器，但一直是
              不可聚焦的普通 div（tabIndex -1）：844×390@130% 下正文 195px 只露 86px，键盘玩家
              按 Tab 只能落在「稍后回复 / 输入框 / ✉ 寄出」，焦点在输入框里按 PageDown 与方向键
              都被 textarea 吃掉 —— 正文下半段永远读不到（限时 30 秒回信，读不全就写不好）。
              改法：模板加 tabindex="0" role="region" aria-label="来信正文"（进 Tab 序列 + 读屏
              念得出可滚），可滚性由 refreshInboxFade 按 scrollHeight - clientHeight > 2 动态兜住
              —— 320×480 / 390×844 实测 ch = sh = 193，tabIndex 退回 -1，不占空 Tab 站。
              实测 Tab 序列（844×390@130）：稍后回复 → 来信正文 → 输入框 → ✉ 寄出 → 循环；
              焦点在滚动区按 PageDown：scrollTop 0 → 75；按空格 + Enter 不推进剧情、层不关。
              已回复 / 已过期两态复测：ch 202 / sh 244 与 213，tabIndex 0、fade-end 正确挂上。
              契约 +1（layer-overflow 11/11）。
   v3.5.404：收件箱回信卡的卡内滚动区（.inbox-reply-scroll）两端没有提示。v3.5.403 把卡片改成
              「正文滚、按钮常驻」之后，844×390@130% 这块只有 86px 高（内容 195px），滚到中段时
              上下都被硬切，玩家看不出上面还有来信、下面还有倒计时。本版把后日谈四层那套判据
              抽成公共工具 js/ui/scroll-fade.js（window.SakuraScrollFade.bind），玩法层与面板共用：
              只有真能滚（差 > 2px）、那个方向确实还有内容才挂 fade-start / fade-end，滚到边就撤，
              不可滚一律不淡（320×480 / 390×844 实测 ch = sh，mask 为 none，不白切边缘）。
              afterword.js 的本地 bindScrollFade 改为薄封装（公共模块缺失时退回本地实现）。
              实测 844×390@130：顶=false/true、中=true/true、底=true/false，mask 三组合都生效。
              契约 +1（layer-overflow 10/10）。
   v3.5.403：矮横屏收件箱回信卡的「✉ 寄出」不在视口里。844×390（iPhone 横屏）实测回信卡 472px 高、
              130% 字号 522px，而视口只有 390：「寄出」落在 366–422（130% 档整块在视口外）、
              「稍后回复」430–464，两个按钮都要盲滚才点得到 —— 限时消息只剩倒计时在跳，
              玩家找不到出口只能等着过期。改法：卡片 flex 竖排 + max-height 夹到视口内，
              来信正文与倒计时进 .inbox-reply-scroll（卡内唯一滚动区，min-height:0），
              回复区 .inbox-reply-form（textarea + 寄出 + 稍后回复）常驻卡底永不滚出视野；
              「稍后回复」由 card 挂到回复区，矮档文字输入框 100 → 56px 把高度让给正文
              （@130 实测滚动区 44 → 88px）。三态（可回复 / 已回复 / 已过期）七档按钮全部
              首屏可见且 elementFromPoint 命中自身。
   v3.5.402：后日谈四层（时间线 / 回信分拣 / 纸条墙 / 校刊校对）的「确认」不再要滚到底才出现。
              390×844 实测：中间内容 708 / 908 / 1043 高，玩家要把整张卡往下拖 200 / 400 / 558px
              才看得到「确认回应 / 确认张贴 / 确认稿件」，而卡片没有任何「下面还有」的提示 ——
              多数人会以为自己没做对，卡在这一屏。矮屏档（≤560 高）从 v3.5.297 起就是
              「卡片竖排 + 中间滚动 + 按钮留在卡底」，这次把同一套结构提到全部档位：
              四张卡片 display:flex / flex-direction:column / overflow:hidden，
              内容区（.timeline-stage / .triage-columns / .wall-columns / .proofread-columns）
              flex:1 1 auto + min-height:0 + overflow-y:auto；两端渐隐规则（fade-start/fade-end）
              从矮屏档提到全局，非矮屏滚动时也提示「下面还有」。实测六档 × 四层共 24 组：
              确认按钮全部首屏可见、elementFromPoint 命中按钮本身、滚到底渐隐正确撤销。
              顺带补齐一条巡检结论：顶栏 10 个面板 × 4 档（存档/读档/图鉴/朋友圈/关键词/收件箱/
               回顾历史/流程/统计/设置/流程图）文字零裁切、面板容器零越界，面板内部滚动属正常。
              契约 +2（layer-overflow 7/7）。

   v3.5.401：88 个 gamekit 玩法层 × 3 档视口逐层普查，只捞出一处真缺陷 ——
              触觉关怀层（.touch-layer）在竖屏手机（390×844）把人物立绘的头切掉了：
              ① @media (max-width:768px) 给 .touch-stage 写死 height:50vh（=422px），立绘按 60% 宽
                 撑到 664px，align-items:flex-end 让图从框顶向上溢出 75px；
              ② 更根本的一层：.touch-layer 是 flex column + justify-content:center，内容 941px > 视口
                 844px 时 center 把溢出量均分到滚动区之外（scrollTop 不能为负），头部滚也滚不回来。
              修法：层改 justify-content:safe center + .touch-stage/.touch-portrait 加 flex:0 0 auto
              + 窄屏幕档 height 交还 auto。另修点击后对白可读性：桌面 1280×800 立绘 1035px，
              默认滚动只把对话区「顶部」滚进视口，正文底部仍被视口底与吸底按钮裁 105px ——
              点完部位做一次底部对齐补齐滚动，可读底线取「吸底按钮实际顶沿 -12px」。
              实测五档立绘零裁切、三处热区全在视口内、对白完整且与按钮零相交；契约 2 条（5/5）。
              同批结论：CG 大图查看器 11 张 × 3 档零越界；后日谈五层均「卡片自身可滚、滚到底
              按钮完整可见」；perfume / timeline 的越界元素在可滚容器内，非缺陷。

   v3.5.400：全屏层溢出普查（本轮换了判据：不再只看提示条相交，而是逐层量「层内最上/最下元素
              是否跑出视口」）。查出两处真溢出：
              ① 时光胶囊投递层（.timecapsule-deliver-layer）—— 收 3 颗胶囊时 320×480@130% 实测
              内容顶 -190（标题「——过去的自己寄来了」整块在屏外）、底 670、「读完」按钮 596~639
              超出 480 完全点不到；横屏 844×390@130% 顶 -85 / 底 475、按钮 401~444 出底。
              根因与气味闪回层同型：flex + center + overflow:visible，内容一高就上下一起挤出去
              且层内不可滚。矮屏档（≤560 高）改为顶端对齐 + 层内可滚 + 收紧内边距/间距/字号。
              ② 视角浮层（.perspective-layer）—— 内联 cssText 也是 center + padding:40 + 不可滚，
              320×480@130% 实测卡片顶 -39（「❝ 内心独白 ❞」整行在屏外）、底 519、「合上」按钮
              440~482 被裁。本轮把该层内联样式整体收编进 css/style.css（.perspective-layer /
              .perspective-card / -tag / -who / -text / -close），基础档补 overflow-y:auto，
              矮屏档改顶端对齐 + 字号 14/11 + 按钮保底 40px。

   v3.5.399：回声层与气味闪回层同样是「顶栏可点」的层 —— 320×480@130% 实测提示条压回声大字
              「敢」4033px²、压气味正文 5745px²；横屏 844×390@130% 更重（回声标题 1178 + 大字 3029、
              气味正文 7740）。两层并入全屏层名单；气味层顶部就是「✦ 气味闪回」标签，与梦境层一样
              走 tightSlim。另外修掉气味层在矮屏整块溢出：320×480@130% 正文顶到 -33（第一行在屏幕外）、
              第二个选项 462~513 超出 480 点不到 —— 矮屏档改顶部对齐 + 层内可滚 + 收紧字号。

   v3.5.398：梦境层里提示条压住场景卡 —— 梦境层不挂 body.game-layer-open，顶栏一直可见可点，
              玩家点存档时提示条仍旧落在 88px；320×480@130% 实测正好压住「📚图书馆」「🏃操场」
              两张场景卡各 5148px²（连图标一起盖掉）。把 .dream-layer 并入全屏层名单，
              走同一档贴顶细条。

   v3.5.397：玩法层里提示条换个地方继续压 —— 320×480@130% 下，提示条（127~184）在调音玩法上
              盖住 tn-canvas 中段（交集 10388px²）、在旧跑步迷你玩法上盖住 .mg-stage 的
              「跳过这个玩法」与「跑步 ·」标题行（同 10388px²），玩法说明卡开着时还压掉右上
              「知道了」按钮边。上一版只把收件箱回复层认成全屏层，玩法层没进名单仍按 88px 摆；
              现在把 .game-layer / .mg-overlay 一并纳入，走同一档贴顶细条（2px 起、约 20px 高）。

   v3.5.396：全屏层（收件箱回复层）里提示条压在私信正文上 —— 320×480@130% 实测提示条
              127~184 盖住三行正文，而这一层是 30 秒倒计时回信，玩家连信都读不完整。
              该层占满视口、没有「面板下方」空白可放，改成贴视口顶部的细条（11px / 1.3 / 2px 内边距，
              高约 20px），落在卡片上沿之外；实测 2~22，与卡片/输入框/按钮零相交。

   v3.5.395：浮层打开时提示条压在面板内容上 —— 提示条固定在 top:88 且 z-index:9999，
              390×844 读档面板第一槽 127~184 被整条盖住，320×480 同理；玩家 1.2 秒内点
              「命名」时输入框上半截也被盖。改为：浮层可见时提示条收成紧凑单行（12px / 1.4 / 4px 内边距），
              定位到「面板底边 ↔ 视口底边」那条空白里，空间不足就贴视口底部，并在浮层关闭后回到默认尺寸。

   v3.5.394：存档槽副信息（.slot-meta）露出「第三行上半截」—— 320×480 实测九槽全满时长句被
              裁在第 2 行中间，紧贴按钮行上方像一行被切掉的字。行高是 line-height:normal（18px），
              硬裁高度 40px 正好 2.22 行。行高写死 1.5 让裁切落在行边界，再补 2 行定高兜底。
              另把标题/副信息行的 :focus-visible 从「粉色框 + 底色」改成行首 3px 竖条 ——
              原样式与命名输入框同款，Tab 走过去像变成可编辑框。

   v3.5.393：宽屏（1440×900）只有校刊校对那张卡会真滚 —— 931 / 826，要滚 105px 才看到「确认稿件」，
              而 macOS 的滚动条默认隐藏、卡片没任何提示，滚不滚全靠猜。把 v3.5.392 那套判据也绑到
              整张卡片上（窄屏卡片是 overflow:hidden、不滚，自动不打类，两档共用一份代码），
              宽屏给四张卡各补 fade-start / fade-end 与组合三条规则。

   v3.5.392：后日谈四个可滚层（纸条墙 / 时间线 / 分拣 / 校对）底部那道 14px 渐隐一直是静态挂着的，
              滚到底也不撤 —— 320×480 下滚到最后一张卡片时，它的底边和下沿字仍被压淡，
             「下面还有内容」成了假承诺；内容不足一屏时更会白切掉最后一行下沿。
              改成跟着滚动位置走：能滚且该方向还有内容才淡，滚到边就撤，两端都有内容则两端各淡 14px。
              顺带补上「滚离顶部后顶部淡出」——原来上滚之后第一项被硬切。

   v3.5.391：玩法标题与提示普遍以「——」结尾。这批文案是从剧本台词里直接摘的
              （「调出她裙摆的颜色——」「点击气味卡片辨认——」「按顺序点击琴键演奏——」），
              台词里破折号后面接着还有一句引语，单独当标题时后面什么都没有，读起来像
              话没说完。源头散在剧本 14 处 prompt 与各玩法代码的默认值、动态 info 里，
              逐处改必然漏，所以在玩法挂载后统一收口：只认「以 —— 结尾」这一形态，
              句中破折号不动；改完不再命中，观察者不会自触发。

   v3.5.390：把 88 个玩法层逐张看完之后，收三处「图案与状态画错位置」的毛病。
              ① 旗子玩法：模板给外层 .fl-flag 也加了 fl-pattern-N，而 fl-pattern-N 的
              ::after 是给旗面画图案的（○ / ✦），于是内外两层各画一遍；外层没有定位
              上下文，那个 ✦ 相对整层居中，直接跑到四面旗子的正中间。现在图案只由内层
              .fl-pattern 负责。② 所有玩法「确认」按钮禁用时贴底的 12px「未完成」条，
              与 13px 按钮文字只剩 0.5px 间隙，实机上是两行字糊成一团；底部留 24px 内边距，
              间隙 12px，盒子只长 7px。③ 棋子的目标格原来只有一个细线圈「◎」压在棕色
              棋盘上，而这一格的用途就是「走到这里」；改成整格底色提亮 + 内描边 + 主色更亮。

   v3.5.389：玩法层把「进度」显示了两遍 —— info 那一行写着「已对 0/4 · 点击碎片选择」，
              紧挨着下面还挂一个独立的「0 / 4」。这是两套历史写法拼在一起：早先只有 info
              一行文字（把操作提示和计数塞一句里），后来统一加了 -progress 计数行，旧句子
              没删干净。玩家看到的是同一个数字上下各出现一次，而说明栏那行真正的用途
              （这一步该点什么）被数字挤到后半句。本版十处一律：info 只说操作与状态
              （拼图/碑刻保留「点击碎片选择 / 点击另一碎片交换」的选中态，涟漪只留
              倒计时，天体只留「拖动中」），计数交给 -progress 一行。

   v3.5.388：88 个 gamekit 玩法层也第一次进截图巡检（shots --scene=gamekit，110 张、0 溢出、
              0 pageerror、0 越界）。抽看到茶道（d4_tea）的标题「泡一壶茶 —— 调整水温、茶量、
              浸泡时间」在 390 宽下断成「…茶量、浸泡」+「时间」，第二行只剩两个字。
              这批标题都是天花板式的长句，逐条改文案治不了根，统一给玩法层的 prompt/title
              加 text-wrap: balance。同轮还纠正了巡检工具自己两处判据错误（详见 docs）。

   v3.5.387：后日谈 37 个节点第一次进截图巡检（此前 22 张全在标题/面板/对话，后日谈是玩家
              只在真结局后才看得到的内容，一张没看过）。抓到两处：①玩法说明模态卡里的「知道了」
              沿用收起胶囊那套 margin:-12px -10px 撑热区，在卡里把按钮顶到右边缘外，再叠焦点环
              直接出界，五层全是；②说明正文没有禁孤字，时间线那条「…把它放进去。」在 390 宽下
              把「去。」甩到第二行。另把选项层底色从 0.4 压到 0.66（无模糊模式下 0.78）——
              三个人整身立绘的节点上，裙摆和鞋原本清清楚楚穿在三个选项按钮后面。
              同轮给截图工具的「元素在视口外」判据补了前置动作：先把层内所有可滚祖先滚到底，
              否则纸条墙那种「卡片 overflow:hidden + 内层 .wall-columns 滚动」的结构会整片假阳性。

   v3.5.386：结局屏从不清理立绘层 —— 13 个结局节点里有 6 个带 char（三线的 GOOD 与 NORMAL），
              角色立绘透过结局屏的半透明遮罩立在文字背后：头顶压住「GOOD ENDING」与结局大标题，
              裙摆压住「返回标题 / 结局图鉴」按钮和「NAME · 心动 N/10」。另外 7 个（BAD、真结局、
              后日谈、学姐线，char=null）是干净的 —— 同一块屏两种观感。showEnding 里统一清掉，
              连 dataset.sig 一起清（否则同角色再进结局会因签名相同跳过重绘）。
              同轮：标题页英文副标题整串要 443px，而 320~430 的手机可用宽只有 296~406px，
              所有手机宽度都断行、第二行只剩一个「Time」。在 in 前切开、两段各自 nowrap，
              窄屏整齐断成「Sakura · Letters」/「in · Cherry · Time」，≥768 仍是一行。

   v3.5.385：Esc 键此前是「回标题」的直通车道 —— 而工具栏 🏠 按钮同一个动作却有 confirm 确认。
              回标题不自动存档，所以在对话里误按 Esc（想关掉点什么）就整局进度清零，且无任何提示。
              v3.5.336/337/361 三次都只是给收件箱回信卡、写信框、梦境/胶囊/回响打补丁绕开它，
              普通对话框这一层始终是裸的。这轮抽出 confirmBackToTitle()，按钮与 Esc 共用。
              顺带统一焦点环颜色：设置面板里 range/select 拿的是暖黄 #ffd88a，旁边按钮却是粉 #ffb8c8，
              同一屏两种焦点色，黄框套粉滑条是全站最刺眼的组合，统一到粉白 #ffd8e4。

   v3.5.384：给对比度普查补上「收件箱回复层」场景（三条带 deadline 的消息逐条真实进入），
              顺带抓到剧情名牌 `#speaker` 的真缺陷 —— 它直接铺角色主题色渐变 + 18px 白字，
              夏织的橙（#f0b878→#d8905c）白字实测只有 2.19:1，夏织说话时玩家看不清是谁在说。
              修法：渐变的两个色各压到 55% 亮度（色相不变、仍按角色区分），白字回到 5 以上。
              探针同时多了 QA_DUMP_HTML 开关：猜不到是哪个元素时把最近两层祖先的 outerHTML 打出来。

   v3.5.383：结局屏此前是普查盲区 —— panels 场景只开 9 个面板，结局屏一次都没进去过。
              补上 ending 场景（按剧本里带 ending 键的节点逐个 gotoNode 真实进入，13 个全覆盖）后
              一次抓到 11 个结局屏的「⟲ 第 N 次循环 · 关键词与记忆将被保留」那行不达标：
              0.5 alpha 的粉字压在结局屏深底上实测 3.92~4.04，而它是 13px（要 4.5）。
              这行恰好是「进度会被保留」这个关键信息，玩家每次通关都看到。
              提到 0.62 → 约 5.5；自由写信面板同类 0.5 alpha 的字数提示一并提到 0.62。

   v3.5.382：对比度普查改成走**真实剧本路径**（先从全局 SCRIPT 为每个玩法找第一个使用它的节点，
              用 gotoNode 真实进入），覆盖率从 81/89 提到 **88/89**，并立刻抓到 15 处新问题 ——
              都是「浅底配浅色字」：折纸的「樱·时·信·笺」浅粉纸上 0.5 alpha 浅棕字只有 1.55；
              折纸四条操作说明 3.69~3.72；旗帜标签的浅绿字直接压旗面，白旗上 1.37、红旗上 3.87；
              拼句碎片的白字压在剧本彩色块上 1.4/1.74/2.05/3.16；触摸热区标签压立绘 2.87；
              时间胶囊字数计数 3.98。
              修法：能定底的改实色深字；底不可控的（旗面、剧本彩块、立绘）改「深色半透明胶囊 +
              白字」或叠一层压深。另外 JS 里给碎片赋色必须用 style.backgroundColor，
              用 background 简写会把压深那层 background-image 一起清掉。

   v3.5.381：89 个玩法包的单跑稳定性修好（此前必须先跑对话页场景才能量到元素），
              一修好就抓到 13 处**玩家天天点的按钮看不清**：暖色玩法（天平/投瓶/风铃/风筝/
              鼓点/香方）的按钮是浅米黄、浅粉、浅绿底配白字，合成后只有 2.07~2.33，
              「开始/重置/确认/投出/继续」这些字几乎糊在底色里；暗金底的「播放/开始」4.18~4.41
              差一点点；拼图最亮那块 4.16；雾天信息条 3.56；沉默提示 3.45；空立绘占位 2.24；
              投瓶力度数值的暗红压浅蓝尺 2.29。
              修法：浅底的按钮文字改深棕/深玫棕（2.2 → 6+），暗金/浅绿底把渐变整体压深
              （4.2 → 5.2+），其余逐个提亮或加深。工具同时补上 --scene 多选与「先进对话页」的
              前置步骤 —— 这才是单跑 gamekit 时 89 个玩法全收集到 0 个元素的真因。

   v3.5.380：对比度普查扩到 89 个 gamekit 玩法包，修掉玩法层 16 处真实低对比文字。
              先解决工具自己的三处误判：① 玩法层入场 animation 期间取 rect 与截图错位，
              浅金底天平砝码（真实 7.5:1）被判 1.19；② 窄屏首次说明模态 .gh-scrim
              （fixed 全屏 + 0.62 深色 + blur）把整层压在下面，量到的是「隔着灰幕」的读数；
              ③ 元素被 .gh-row 之类块盖住时截到的是上层的底色。
              现在：等动画结束 → 点掉 scrim → elementFromPoint 校验中心点归属 → 整屏只截一次
              再在内存里按矩形取中位色；并按 WCAG 1.4.3 豁免 disabled 控件。
              修的真问题：白键琴键名 8 处 3.4~3.5（rgba 带 0.7 alpha → 实色 #4a3a4a，7.7:1）、
              拼图碎片白字压亮彩块 2.16/2.33/3.59（四色统一压深一档，全部 ≥4.6）、
              写作拖词占位 2.68、时间线空态 4.07、折纸信纸 4.46、击鼓 4.25。
              gamekit 场景读数暂不计门禁（层内重叠复杂，留作观察）。

   v3.5.379：图鉴「新」角标与三个白字角标压 #ff5050 只有 3.22:1（9~10px 小字需 4.5）。
              同时补上普查工具的两处覆盖缺陷：① 原来 panels 场景只扫设置、只扫空面板，
              存档 / CG 图鉴 / 关键词 / 流程图 / 统计 / 记忆 / 朋友圈 / 收件箱 8 个面板
              （字最多、底最花）一律没测，图鉴还只测到「？？？」占位；② 原来扫全页，
              浮层打开时被遮罩盖住的标题页/对话页元素也被收进来，而 clip 截到的是上层内容，
              凭空算出 2.42 这种假失败（实测「关于」按钮的裁图是一张 CG 缩略图）。
              现在按活动层限定扫描范围、9 个面板逐个扫、先用剧本里的解锁点造出有内容态。
              结果：假失败清零，抓到真问题——.gal-new 8 处 3.22:1，四个白字角标
              （#inbox-badge / #moments-badge / .gal-new / .gal-badge / .moment-new）
              统一由 #ff5050 改深玫红 #d81e3c → 5.06:1。14 场景 0 不达标。
              工具新增 --dump（存不达标元素裁图，专门用来识破误判）。

   v3.5.378：玩法层的说明与标签读不清（首次做全站文字对比度普查，4 处不达标）。
              项目此前只有「重叠普查」和「字号普查」，没有任何对比度判据，而玩法层是半透明浮层
              压立绘 + 随机亮色块，最容易出「字压在自己差不多的底上」。新增 tools/qa-contrast.mjs
              （WCAG 口径：前景取 computed color，背景把文字设 -webkit-text-fill-color:transparent
              后逐元素截图中位色），扫 6 个场景 136 个元素，抓出四类：玩法说明句 .mg-hint 4.31
              （THEME.dim 0.55 太淡）、待打出诗句 .todo 2.71（alpha 0.35，34px 大字需 3.0）、
              涂色目标框「目标 N」1.04/1.12/2.06（浅粉字直接压在随机亮色框上，12px 需 4.5）。
              修法：dim 提到 0.68（实测 6.18）、todo 提到 0.5（实测 3.99）、目标框文字垫深色胶囊
              .mg-tag（实测 6+）。改完全 6 场景 0 不达标。契约测试 tests/mg-contrast-contract.test.mjs。

   v3.5.377：三处限时玩法切后台等于白送时间。收件箱倒计时在 v3.5.341 就改成了按墙钟反推，
              但玩法层一直按「每次 tick 减 1」数拍子：minigames.startTimer（写作 15s / 跑步 10s /
              配对 5s 三个限时迷你玩法）、perception 的 collect 集字（setTimeout 兜时限）、
              direct 的 silence 沉默（timeLeft--）。浏览器对后台标签的 setInterval / setTimeout
              会节流（常见 1 次/分钟），手机切去别的 App 一分钟再回来，15 秒限时还剩十几秒 ——
              限时形同虚设。红绿对照（把墙钟前拨，等于玩家切走很久）：
                startTimer  修复前 15s →(拨 17s)→ 仍 15s、玩法不结束；修复后 15s →(拨 8s)→ 07s、17s 时结束
                collect     修复前 12s →(拨 18s)→ 仍 12s、不结算；修复后 12→3 秒、18s 时出结果面板
                silence     修复前  8 →(拨 26s)→ 仍 8、卡片不关；修复后 8→2、26s 时卡片关闭
              修法与 v3.5.341 同款：记绝对截止时刻，每 tick 用 Date.now() 反推；切回前台先对一次表，
              两条路径共用同一段结算（stopClock / stop 幂等，不重复结算也不泄监听）。

   v3.5.376：限时消息「切回前台」只补了秒数，没有补结算。收件箱倒计时早已改成按墙钟算，
              切回前台时 onVisible 也算了 remaining，但只写 `if (remaining > 0) updateCountdown()` ——
              墙钟早已越过 deadline 的那一支什么都不做，只能干等 setInterval。桌面后台节流会恢复，
              移动端切后台定时器被冻结/延后时，卡片就停在切走时的秒数上，玩家还能回复一条早已
              过期的消息。红绿对照实测：清掉 interval（模拟冻结）+ 墙钟前移 35s + 派发
              visibilitychange，修复前 cardAfterRemove=false / expired=false / 无提示；
              修复后当场移除卡片、标记过期、提示「消息超时未回复」。修法：超时结算抽成幂等的
              expireNow()，interval tick 与 onVisible 两条路径共用。

   v3.5.375：结局淡入那 1 秒里切走，会把结局节点写成「继续游戏」的目标。gotoNode 遇到带 ending
              的节点先 return，1 秒后才由 setTimeout 调 showEnding，这 1 秒里 state.inGame 仍是 true；
              玩家正好在结局淡入时切后台/锁屏/关标签，pagehide 与 visibilitychange 的 autoSave(true)
              就把结局节点落进了自动存档。下次打开点「继续游戏」直接落回结局屏、再播一遍结局。
              实测修复前 afterNode = sy_ending_good，修复后仍是 prologue_1。修法：autoSave 里对
              带 ending 的节点直接 return（结局没有「继续」语义），普通节点存档不受影响（已复测）。

   v3.5.374：「离线可启动」这条缺陷回归十几轮一直在「跳过」，跳过理由写的是「本环境 SW 未接管」，
              实测却是 SW 早已 activated 并接管。根因在用例自身：page.evaluate("() => …") 把箭头函数
              写成**字符串**，Playwright 按表达式求值拿到的是函数对象、序列化成 undefined，于是
              controlled 恒为假、永远走跳过分支；第二处 playable 判定还用了固定 800ms 后的
              typeof SCRIPT 快照（此时 engine bundle 未必执行完，实测等 __game 要 ~300ms）。
              改法：判定换成真实函数，可玩性改成「等 engine 暴露 __game 且故事就绪」带超时；
              只有 SW 真的始终未接管才跳过。实测结论：离线启动本来就成立（标题页正常、29 项预缓存
              齐全、版本号正确），本条从此给出真结论。另加 tests/no-string-arrow-evaluate.test.mjs
              静态守卫，拦住这种写法复发（区分「字符串函数定义」与合法的 IIFE 表达式）。

   v3.5.373：导入备份会把「已探节点」这类跨局累计回退。importData 只把 localStorage 整份
              换成备份，引擎内存里的 exploredNodes / playCount / loopCount 还是本机的旧值，
              两个后果都是玩家能看见的：① 导入一份含 30 个已探节点的备份后，统计面板
              仍写「剧情进度 1 / 637」、流程图按本机旧值亮锁；② 更糟的是写回 ——
              再走 25 个新节点触发 flushExploredNodes 时，内存旧镜像 + 新节点被整份写回，
              备份里那 30 个节点全部消失（实测一个不剩），跨设备迁移等于白导且无任何提示。
              与 v3.5.370「清空所有数据被内存镜像写回」同一类错。修法：导入回调里先让内存
              镜像与存储对齐（exploredNodes / playCount / loopCount 重载、exploredDirty 清零、
              visitedNodes 交给 currentSession），**再**调 backToTitle（它开头就会 flush）。
              实测：导入后面板 30 / 637、结局 2 / 13、关键词 3 / 11；再走 26 个节点后
              备份的 30 个仍在（共 55）。契约 tests/import-reload.test.mjs 2 条。

   v3.5.372：图鉴「N 项新解锁，点此定位」这条定位条自己变成了新的遮挡物 —— 重叠普查
              （qa-overlap，320×480@130% / 844×390@130% / 390×844 三档）实测 12 处
              .gal-banner 压在卡片文字上（关键词页 6 处、结局图鉴 6 处，被压的是
              「？？？？」「真结局 · 林诗雨」这类卡名，最大一块 239px²），
              与 v3.5.280 修掉的「圆形 ↓ 浮标压字」同因：浮在内容之上的东西一定会压东西。
              改挂到 .overlay-header 标题行（关闭键左侧）：header 高度由关闭键决定，
              纵向内边距收到 2px 后胶囊 29px < 关闭键 32px，三档实测 header 高度与基线
              完全一致（77 / 69 / 77），首屏完整卡数不变（1 / 4 / 6），压卡 0 处，
              点击定位、描边高亮、aria-label 全部保留；窄屏文字收成「N 项新」，
              完整语义走 aria-label。契约 tests/gal-locate.test.mjs 同步改为「不许脱流」。

   v3.5.371：朋友圈有一半内容写了却进不了游戏 —— MOMENTS 里 6 条动态（每条都配好点赞、
              2~3 条评论、好感 / 性格加成），真正被节点 `moment` 字段推出去的只有 3 条
              （d2_noon / xz_6 推夏织，d4_noon_5 推诗雨与三人），另外 3 条
              （m_d1_shiyu / m_d2_sunian / m_d5_sunian）在 637 个节点里一次都没出现：
              玩家打开朋友圈永远只有 3 条，第 1、2、5 日的内容等于白写。
              修法：按文案语义挂到必经的主线节点 —— 第 1 日樱花瓣匿名信到达（prologue_32）、
              第 2 日食堂三人同桌（d2_noon_2）、第 5 日离开美术室（common_day5_afternoon）。
              原有 3 条的触发点与时序一字未动（不动 d2_noon / xz_6 / d4_noon_5）。
   v3.5.370：v3.5.369 的两处遗漏补齐 —— ① 设置里「清空所有数据」只清了 state.visitedNodes，
              没清 state.exploredNodes：Saves.clearAll() 清的是存储，内存这份不重置，玩家清空后
              随便走一个节点就 flush，把清空前的累计原样写回，「清空」被撤销；② 流程图节点的 🔒
              判据与底部「已访问节点 N」仍只读内存表，玩家玩过、刷新页面再打开流程图，
              所有走过的节点又变回锁 —— 流程图正是用来认路的，必须用跨局累计。
   v3.5.369：数据面板「剧情进度」跨局归零 —— 面板取 state.visitedNodes（本周目已读），
              而同屏的结局 / CG / 关键词 / 合成 / 记忆片段全是跨局累计，新开一局看到
              1 / 637 而 CG 还是 5 / 11，玩家会以为进度丢了。根因：初始化处读的是
              Saves.getFlag("visitedNodes", {})，但全仓库从来没有对应 setFlag 回写点
              （git log -S 查无痕迹），永远拿到空对象。
              修法：新增独立键 exploredNodes 做跨局累计，gotoNode 同一节点只记一次；
              setFlag 是全量写 localStorage，逐节点写会拖慢翻页，改为攒够 25 个新节点 /
              每次存档快照 / 回标题时各落一次盘；老存档读入用本周目已读节点补一次迁移。
              本周目 visitedNodes 语义（快进跳过已读）完全不动。
   v3.5.368：学姐线永久不可达 —— true_5 明确提示玩家「去合成台把祭信和未寄信合在一起」，
              照做的玩家直接走 true_break_loop 拿到 true_end，而 true_unbroken 从未解锁；
              可学姐线门槛写的是 minLoop 1 + requires_ending true_unbroken，真结局又把 loopCount 清零，
              于是 minLoop 与 requires_ending 同时不满足，走的是最标准路径的玩家反而永久丢掉
              SIDE ENDING「看 见」（实测 qa-results/tmp-senior-lock2.mjs：解锁 true_unbroken + loop 1 时
              选项出现，只解锁 true_end 时 1/1、0/1 两组建模都拿不到选项）。
              修法：新增 requires_ending_any（任一结局已解锁即可）与 loopChoice 的 orEnding
              （已解锁该结局时等同于 loopCount 达标）；学姐线改 minLoop 0 + requires_ending_any
              [true_unbroken, true_end]；d2 两条循环记忆（樱花树下 / 找学姐问个明白）加 orEnding true_end，
              同因 loopCount 清零而消失。节点 choice 与 letter 两条渲染通道口径同步。

   v3.5.367：浮层打开时把背景从无障碍树摘掉 —— trapFocusIn 只用 keydown 拦 Tab，键盘用户被关在面板里，
              读屏用户的虚拟光标却不受 keydown 约束：实测设置浮层打开期间可访问按钮名共 20 个，顶栏
              「朋友圈 / 存档 / 收件箱」一个不少，双击还能真触发。现在 openOverlay 给面板的兄弟节点
              （top-bar / title-screen / dialog-box / choices / ending-screen / day-bar / heart-bar /
              clue-layer / bg-layer / bg-overlay / char-layer）设 aria-hidden=true 并记原值，
              closeOverlay 原样还原；#flash-hint 与 #boot-screen 不动，播报不受影响。
              不能给 #game 加 aria-hidden —— #overlay 是它的子节点，会连面板自身一起摘掉。
              实测：浮层打开期间可访问按钮名 20 -> 2，背景三个按钮全不可见；关闭后恢复 20，pageerror 0。

   v3.5.366：朋友圈红点两段式 —— v3.5.351 是「进朋友圈即视为看过、红点清零」，和 363/364 在图鉴上修掉的是同一个
              错口径：朋友圈是长列表（844×390@130% 首屏只看到一条的卡头 + 正文前 2 行），玩家滚两屏退出，
              剩下没看的也算看过，顶栏樱花红点再也亮不起来。改成打开只置 pending（红点继续亮）、
              面板里给没看过的动态挂「新」、关闭面板才标记已看。

   v3.5.365：图鉴「新」定位条 —— 364 的角标有个致命前提没成立：CG 图鉴首批只渲染 4 张（滚动到哨兵才追加），
              新解锁的 CG 若排在列表后面，玩家打开面板时角标根本不在 DOM：红点亮着、面板里一个「新」都看不到
              （实测 844×390 解锁最后 3 张 → 打开后 banner「本页 3 项新解锁」而 .gal-new 数为 0）。
              三类面板顶部补「本页 N 项新解锁，点此定位」，点一下滚到第一条并短暂描边；CG 侧先把批次补渲染到位。

   v3.5.364：图鉴「新」角标 —— v3.5.363 的红点是「一进面板就整类清零」，13 张结局 / 数十张 CG 看不完，
              玩家滚两屏退出，剩下没看的也被算成看过，红点再也亮不起来。改成两段式：打开面板只记
              galleryPendingKind（panels 渲染时给「新」条目挂 .gal-new 角标、读屏 aria 带「（新）」），
              closeOverlay 才 markGallerySeen + updateGalleryBadges；清零时连角标数字一起抹掉。

   v3.5.363：图鉴「新解锁未查看」没有任何提示 —— 解锁结局 / CG / 关键词（含合成产物）后入口纹丝不动，
   玩家只能反复翻面板才发现。加 GALLERY_SEEN_KEY + 五入口红点（含 aria-label），进面板即清零，解锁/合成时即时刷新。
   v3.5.362：玩法层（涂鸦/拼贴/拍照/节奏，z-index 36）从没困焦 —— Tab 会落到 body 与顶栏按钮，而顶栏此时是 opacity:0，
   等于「焦点消失」。trapFocusIn 升级为困焦组（opts.extra 并入玩法说明栏，否则按不到「跳过这个玩法」），createShell 接入。
   v3.5.361：剧情互动浮层按 Esc 会掉回标题（梦境层实测最典型：明明有「✕ 醒来」，一按 Esc 整局回标题、进度丢失）。
   四层按语义兜住：梦境关卡/醒来、胶囊「读完」、回响与气味只提示不关闭；且兜底要放在 isEditableTarget 守卫之前
   （场景卡是 role=button，写在守卫之后实测毫无反应）。
   v3.5.354：提示条会把同一条 tick 里的多条提示互相吃掉 —— `flashHint` 直接改 textContent，
            第一条连一帧都看不到就被覆盖。玩家真会踩的两处：① 关键词合成时先「✦ 合成成功：X」
            再「✦ 合成回忆：Y」，永远只看到后者，不知道自己合成了什么（合成是真结局门票）；
            ② 一个节点同时带 keyword / cg / memory / inbox / moment 时，只剩最后一条。
            改成排队：正在显示就把新提示压队列（上限 4 条，防止一次涌进十几条时刷不完），
            当前这条到点淡出 320ms 后再显示下一条。单次提示行为完全不变（直接显示）。
            实测：合成一次，「合成成功」先显示完整 1.2 秒，随后「合成回忆」接着显示，
            两条都读得到；单触发场景（新动态、存到槽位）文案与时长不变。

   v3.5.360：教程层 / 梦境层 / 迷你玩法层也补上困焦。教程层是**所有新玩家看到的第一屏**，实测
            （390×844）打开时 activeElement 仍是 <body>，连按 5 次 Tab 全跑到背后顶栏按钮上 ——
            键盘用户第一屏摸不到「开始故事」。梦境层 4 个场景卡虽是 role=button，焦点出层后只剩
            「✕ 醒来」，场景卡与已打开的「合上」按钮再也找不到。迷你玩法层声明了 role=dialog +
            aria-modal=true，Tab 却能走出模态。三处都接 v3.5.359 的 trapFocusIn（初始焦点分别给
            「开始故事」/ 第一个场景卡 / 「跳过这个玩法」），并把工具挂到 window.__sakuraTrapFocus，
            因为 minigames.js 是独立脚本、拿不到引擎的依赖对象 C。

   v3.5.359：#overlay 之外的模态层统一困焦。引擎的 Tab 陷阱只装在 el.overlay 上，回信卡、
            回响、气味闪回、时光胶囊投递四层都是直接挂到 #game 的独立层 —— 实测（390×844）打开
            回信卡后焦点仍在 <body>，按一次 Tab 就穿到背后顶栏按钮上，键盘玩家以为卡里没按钮。
            抽出 trapFocusIn(layer, opts)：打开即把焦点送进层内第一颗可聚焦元素（可聚焦判据用
            getClientRects，不用 isConnected —— 后者判不出 display:none 祖先），层内 Tab/Shift+Tab
            循环，层被移除后监听自摘。同版：回信卡关闭后按可见性归还焦点 —— 窄屏顶栏把「消息」
            按钮折叠成 display:none，v3.5.342「送回 #btn-inbox」在那块屏上静默失败（activeElement
            仍是 body），改为一路上退到「更多」/第一颗可见顶栏按钮。

   v3.5.358：CG 大图查看器两条键盘尾巴。① 关闭后焦点落到 <body>（layer.remove() 之后没人接），
            键盘玩家每关一张就要从页面开头重新 Tab —— 关层统一走 close()，把焦点还给打开它的那张卡
            （目标已被重渲染掉时不硬塞）。② 查看器不在 #overlay 里，engine 的浮层 Tab 陷阱管不到，
            Tab 会穿到背后的顶栏上（焦点环跑出对话框、读屏走出 modal）→ 层内 Tab/Shift+Tab 循环。
            同版：教程层被 #overlay 盖住时不再吃 Enter/空格（它是 document capture + 无条件
            stopPropagation，看不见的教程曾吞掉面板里的所有按键）。

   v3.5.357：解锁的 CG 卡是纯 div + JS 里挂 onclick —— 键盘 Tab 永远停不到、读屏念不出它可打开，
            纯键盘玩家一张 CG 都看不了（CG 收集是收集玩法的一半）。补 role=button / tabindex=0 /
            aria-label「查看 CG：标题（女主）」，Enter 与空格等效点击（空格 preventDefault 防面板跳屏）；
            未解锁卡保持不可聚焦。实测：Tab 到第 1 张卡 → Enter 打开查看器 → Esc 关闭后焦点回卡片。

   v3.5.356：排队解决了「同 tick 互吃」，却没区分两类提示 —— 环境通知（新关键词/新 CG/新记忆/新消息/
            新动态/梦境碎片）可以等，**动作回执**不能等：玩家刚点完「存档 / 删除 / 复制 / 回复 / 点赞 /
            命名 / 导入」，回执排在别的提示后面要 1.2s + 320ms 才出现，体感就是「点了没反应」，
            于是再点一次 —— 存档会覆盖、删除要重复确认。新增 `flashAction()`（= 抢占通道），
            33 处动作回执全部改走它；环境通知仍走 `flashHint` 排队；关键词合成那两连保持
            「合成成功先到、合成回忆排队」。

   v3.5.355：① 点被截断的存档名 / 副信息「看全文」是直接回应用户这一次点按 —— 排队后要等上一条提示
            淡出才出现，玩家体感就是「点了没反应」。`flashHint` 加 `preempt`：清空队列、立刻显示，
            两处看全文的调用点传入。② 朋友圈点赞后「N 人赞」不跟着变（计数只在渲染时算
            `m.likes + (isLiked?1:0)`，onclick 只改按钮文字），这一行还挂着 `aria-hidden="true"`，
            读屏从头到尾听不到赞数。现在 span 加 `moment-likes`、去掉 aria-hidden、点赞/取消时同步数字。
            实测：12 → 点赞 13 → 取消回到 12；读屏念得出「13 人赞」。

   v3.5.353：发版自检里的「全新 profile 首样本」门一直是假红 —— tools/first_sample_budget.mjs
            默认「本机 8098 上已经有静态服务」，而 verify_release.sh 调用它时不带服务，
            浏览器一 goto 就 ERR_CONNECTION_REFUSED，于是核心 20 项全绿、自检却永远判「未通过」。
            ① 工具自举：本地地址且端口没人监听时自己起 `python3 -m http.server`，
               并且不管服务是自起还是本来就在，都先核对 /VERSION 等于本地版本（否则等于在量别人的站点）；
            ② 180ms 这个绝对门是在另一台机器上标定的：本机实测 HEAD 266.2ms、v3.5.345 263.1ms，
               两版一致 → 不是代码回归而是机器慢。判据改为「绝对门 180ms（CI 用） OR 同机基线×1.25 相对门」，
               基线只认 hostname + 核数 + 节流倍率完全一致（tools/first-sample-baseline.json）。
            ③ 分段不再是噪声：engine 是空闲预取才加载的，常晚于 first-screen-js，
               旧代码据此算出的「解析/编译 1393ms」「engine 顶层 -1033ms」纯属负数与千毫秒垃圾 →
               顺序不成立时整段置 null 并标 segmentsValid=false，另给 1200ms 有限等待尽量让分段落齐。
            实测：自检 20 项核心全绿、首样本显示「同机基线 265ms → 相对门上限 331ms」并通过，退出码 0。

   v3.5.352：上一版刚给朋友圈加了未读红点，可这个红点对读屏用户等于不存在 ——
            两个角标（收件箱 📩 / 朋友圈 🌸）都是「带 aria-label 的 button」的子节点，
            按可访问名计算规则，button 的 aria-label 会覆盖整棵子树，子节点被当作 purely
            presentational，角标里那个「3」根本不会成为独立节点、也不会被念出来。
            改法：未读数写到**按钮自己**的 aria-label（「收件箱，3 条未读消息」/「朋友圈，1 条未读动态」），
            清零时回落「收件箱」/「朋友圈」；角标元素反过来标 aria-hidden，避免将来去掉按钮标签时重复播报。
            实测 aria snapshot：清零时 button 名「朋友圈」、有 1 条未读时「朋友圈，1 条未读动态」，
            角标 span 不再单独出现在可访问树里。

   v3.5.351：朋友圈「新动态」这件事玩家根本不知道 —— 两个叠加的坑：
            ① 新动态到达时提示条直接念内部 id（实测「🌸 新动态：m_d1_shiyu」），读不懂那是谁；
            ② 朋友圈在顶栏没有未读红点（收件箱有），提示条 1.2 秒后消失，之后玩家既没任何标记、
               也不知道该去看第几条 —— 只能靠反复打开面板往下翻。
            修法：提示改成「🌸 夏织 发了新动态」（查不到人物时退到「朋友圈有新动态」，不再出现英文 id）；
            新增 MOMENT_SEEN_KEY 记「看过哪些动态」，顶栏 🌸 挂与收件箱同款红点（9+ 封顶、pulse 动画、
            aria-label「N 条未读动态」），进「朋友圈」面板即清零；红点与收件箱共用一套 CSS（改一处两边同步）。
            实测：新动态到达后红点显示 1 且带 aria-label，打开朋友圈后红点隐藏、seen 落盘，
            刷新后仍为 0（不会每次启动都弹）；存量玩家（有动态但从未看过）启动即显示未读数。

   v3.5.350：触控 40px 底线只覆盖了 #overlay，浮层之外四处可点目标漏网（390×844 粗指针实测）：
            CG 大图查看器「‹ 上一张 / 下一张 ›」39px 高、「✕ 关闭大图」38×43.7，
            回信卡底部「稍后回复（保留倒计时）」29px 高，关于页「版本更新」折叠标题 summary 24px 高、
            素材署名外链 17px 高。这些不是点不中就是滑到旁边，尤其 CG 翻页在手机上要连点。
            分档处理（都不能顶破 v3.5.348 那类一屏可读门禁）：
            ① CG 查看器按钮是真按钮、只差 1~2px → 补到 40px 盒子（bar 本就允许换行）；
            ② 回信卡底部一行、details 折叠标题撑高会顶动结构 → 盒子不动，透明 ::after 上下各扩一圈；
            ③ 署名外链相邻多行都是链接，扩太多会互相抢点击 → inline-block + 6px 内边距（命中约 29px）
               配行距 2.6（31.2px，行与行不重叠，排版高度不变）。
            实测修复后：CG 两枚翻页 40px、关闭 43.7×40；「稍后回复」盒子仍 29px 但命中区 40px
            且上方紧邻的「寄出」按钮命中区不重叠；summary 命中 40px 而 details 高度不变；
            署名链接 29px、行距 31.2px 互不重叠，关于页总高度不变（不影响一屏可读）。
            另附两项普查：全站可点目标尺寸（tap-targets-350.json / -layers-350.json）与
            可点目标互相重叠（tap-overlap-350.json，含遮挡判定，四视口 0 条真问题）。

   v3.5.349：存档槽里「点标题看全名」键盘够不着 —— 存档名被单行省略、副信息被两行 clamp，
            触屏只能靠点那两行看完整内容（v3.5.320/321 给的），但它们是裸 div：实测在存档面板
            连按 20 次 Tab，焦点 20/20 全在槽内按钮（覆盖/命名/导出/删除/导入）之间打转，
            .slot-title 一次都落不到，程序化 focus() 也无效（tabIndex=-1）；更讽刺的是那时按 Enter
            会再次执行当前按钮（实测弹出「已保存到槽位 2」）—— 玩家以为在看名字，其实又存了一次档。
            修法：有完整内容可看的两行补 role=button + tabindex=0 + aria-label（「查看完整存档名/信息：
            全文」），把看全名抽成 showSlotFull 供 click 与 Enter/空格共用（空格 preventDefault 防滚屏），
            :focus-visible 画焦点环；空槽标题不带 tabindex（只是提示文字，别白占键盘步数）。
            实测修复后 Tab 能落到标题与副信息、Enter/空格都弹出全名且 scrollTop 仍 0、
            短名按 Enter 不弹（沿用「没截断就不打扰」）、命名编辑态 Enter 仍正常保存不被抢。
            另修一处误导：整块 .save-slot 点了没有任何行为（动作都在里面的按钮上），却挂着
            cursor:pointer + hover 高亮 —— 指针手型改回 default，hover 高亮保留作视觉分区。
   v3.5.348：撤回 v3.5.347 里那步「顺手把胶囊抬到 40px 触控底线」—— 它把朋友圈卡片撑高，
            直接顶破既有验收门禁：矮屏 844×390@130% 单卡 210 → 223、桌面 1280×800 260 → 275，
            首屏能看到的动态数从 2 掉到 0/1（两条缺陷用例转红）。门禁代表「手机上一屏至少看到两条
            动态」的既定信息密度要求，把阈值 210 改成 230 等于改判据让自己过，更不能做。
            改法：视觉高度一点不变（27px），用 #overlay button.moment-action{min-height:0} 豁免
            40px 底线，再用 ::after 透明伪元素把命中区向上扩 6px、向下扩 2px（约 35px，手指照样
            点得准）；向下只扩 2px 是怕压到下面那排评论选项（间距 10px，它也上扩 6px）。
            实测四视口卡片几何与 HEAD 完全一致（390/320/768/1280 的 diffs 全空），
            上 5px、下 1px 处点击都能真的点赞，向上 12px 则不命中；Enter/空格/焦点恢复全部照旧。
   v3.5.347：朋友圈的点赞/评论键盘完全够不着 —— 二者都是裸 <span class="moment-action">（含互动选项
            同类），没有 role/tabindex，实测在朋友圈面板里连按 30 次 Tab，焦点 30/30 全部停在标题栏
            .overlay-close 上打转，程序化 focus() 也无效（tabIndex=-1），键盘/读屏玩家一条动态都赞不了、
            也评不了。修法：改成真 <button type="button">（点赞带 aria-pressed + aria-label「谁 的动态」，
            评论带 aria-label「评论：文案」），评论重渲染后按动态 id 把焦点送回该卡片的下一个待评论项
            （都评完就停在点赞上），并给 .moment-action:focus-visible 画焦点环。副产品：这两个胶囊原本
            只有 27px 高，手机上本来就难点，改成 button 后自动落进 v3.5.198 的 #overlay button 40px
            触控底线；为配合 40px 用 inline-flex 垂直居中。
            实测修复后 Tab 30 次里 27 次落在可操作按钮、Enter 点赞 → aria-pressed=true 且标签变「取消点赞
            夏织 的动态」、空格取消点赞且面板 scrollTop 仍 0、评论后焦点落到下一条待评论项。
            （40px 那一步已被 v3.5.348 撤回：它把卡片撑高，顶破「矮屏一屏可读」门禁。）
   v3.5.346：收件箱的消息列表项键盘打不开 —— 列表项是裸 <div class="inbox-msg"> + onclick，
            没有 role/tabindex，键盘玩家在面板里按 Tab 只能停在标题栏那颗「✕」上打转：
            实测从面板顶部连按 20 次 Tab，焦点 20/20 落在 .overlay-close，Enter 毫无反应，
            一条消息都打不开（收件箱是限时玩法，键盘/读屏用户等于完全用不了）。
            修法：列表项补 role="button" tabindex="0"（aria-label 带「谁 · 未读/已读/已回复/超时 ·
            标题」），把「打开这条消息」抽成 openMsg，click 与 Enter/空格共用（空格 preventDefault，
            否则整页跟着滚一屏），并给 .inbox-msg:focus-visible 画焦点环。
            实测修复后 Tab 能落到列表项（landedOnMessage 由 false → true）、Enter 与空格都能打开
            回信卡、ESC 仍只关卡片（inGame 保持 true）、空格不滚动面板。
   v3.5.345：连着看两条限时消息，先开的那条到点会把后开的那张卡一起删掉 —— 回信卡只有一张层
            （#inbox-reply-layer），第二次点开另一条消息时走的是「复用同一层」路径（layer.innerHTML = ""），
            而旧卡片的倒计时 setInterval 只在 layer.remove() 里被清，于是旧 timer 到点执行的
            layer.remove() 删掉的是**此刻这张新卡**：实测在 B 条（60 秒）里写字的当口，A 条（6 秒）
            到点，B 的卡片整张消失、玩家收到「消息超时未回复 · 写过的内容还在这条里，点开可复制」
            这句误导提示（过期的明明是 A），焦点还被送去收件箱按钮。修法：复用前先 layer.remove()
            （走包装过的 remove，顺带清 timer 与 visibilitychange 监听）再重建。
            实测修复后 B 卡片留在页面上、B 未过期、无提示；A 的过期改由「再次打开时按 openedAt 判定」
            （v3.3.6 既有口径）兜住。
   v3.5.344：提示条在窄屏被压成竖柱 —— v3.5.341/342 的提示文案变长到三十来字，而 #flash-hint
            是 fixed + left:50% + translateX(-50%) 且没有 width，shrink-to-fit 的可用宽度等于
            「视口宽 - left」，于是 320 宽的屏幕上提示条宽度被锁死在 160px：那句「消息超时未回复 ·
            写过的内容还在这条里，点开可复制」实测渲染成 160×166 的六行竖柱，字号只有 16px，
            读起来又窄又长，正好盖在对话框上方那一块。修法：加 width:max-content，宽度按内容
            伸到 max-width 再换行。实测 320×480@130% 由 160×166（6 行）→ 272×112（4 行）；
            390×844 由 342 宽压成 4 行 → 342×84；768/1280 单行 491 宽；短提示（154 宽）不变，
            四视口均不横向溢出、不压住对话框。
   v3.5.343：自动播放/快进会在浮层面板背后偷跑剧情 —— 玩家开自动播放，再打开设置或存档面板
            查点东西，面板背后的定时器照常到点 gotoNode：实测设置面板开着 9 秒，节点从
            prologue_3 跑到 prologue_5，关掉面板又跳一个。读的人还在看面板，剧情已经过去
            好几屏；若背后撞上选项，玩家回来只见一个已经弹好的选择，不知道它从哪来。
            修法：自动推进与快进连跳的回调都先看 isOverlayOpen()，面板开着就暂停；
            closeOverlay 末尾把排期接回来（否则按钮还亮着、剧情永远不动）。
            实测修复后：面板开 9 秒节点不变；关掉面板 9 秒内 prologue_3 → prologue_5，自动模式仍开。
            新增 tests/auto-behind-overlay.test.mjs 2 条。

   v3.5.342：限时消息自动超时关闭后，键盘焦点掉在 body 上 —— 玩家正在输入框里写，倒计时到点，
            卡片被自动 remove（不是玩家点的关闭），焦点随之落回 body：面板关着、屏幕上只剩一句
            一闪而过的提示，键盘/读屏玩家既不知道发生了什么，按 Tab 还得从背后工具栏重新找位置。
            修法：超时分支关掉卡片后把焦点送回「收件箱」那颗按钮（按 Enter 就能重新打开列表，
            看到这条已过期的消息与保留下来的草稿），提示也改成告知草稿仍在这条里。
            实测（qa-results/inbox-expire-focus-342.json，0 错误）：修复前 activeElement 为 BODY、
            Tab 后落到 #btn-inbox（越过了被关闭的卡片）；修复后 activeElement 直接是 #btn-inbox，
            草稿「我想说，那年春天」保留。新增 tests/inbox-expire-focus.test.mjs 2 条。

   v3.5.341：限时消息的倒计时可以被「切走」偷掉 —— 收件箱倒计时此前写的是 remaining -= 1000，
            靠 setInterval 每秒减一次；而浏览器对后台标签的定时器会节流（常见 1 次/分钟）。
            玩家开着这条限时消息切去别的标签、去接个电话，回来发现倒计时才走了几秒，
            等于白捡了远超限时的书写时间，「限时回复」形同虚设。现在改为按墙钟算：
            记下绝对截止时刻 deadlineAt，每次 tick 用 Date.now() 反推剩余；另监听
            visibilitychange，切回前台先对一次表，卡片关闭时把监听摘掉（不泄）。
            实测（qa-results/inbox-countdown-341.json）：把页面 Date.now 快进 6.5 秒越过后，
            立即判超时、卡片关闭、提示「消息超时未回复」；60 秒对照组不误判、正常显示 59s。
            旧逻辑同条件不超时、卡片还开着。新增 tests/inbox-countdown.test.mjs 2 条。

   v3.5.340：软键盘「发送」键是个假承诺 —— 自由写信的 textarea 早就标着 enterkeyhint="send"
            （手机软键盘右下角那颗键会显示「发送」），但代码里没有任何 Enter 处理：玩家按「发送」
            只换来一个换行，以为寄出去了、结果什么都没发生；收件箱自由回复连这个标注都没有。
            现在两处都补上 Enter 寄出 —— 并防住两类误伤：①拼音选词中的 Enter 是确认候选词，
            用 isComposing + keyCode 229 两道判断挡住（Safari 老版本只给后者）；
            ②Shift / Alt / Ctrl / Meta + Enter 一律让给换行与系统快捷键。
            复用各自「寄出」按钮的同一套流程，不另写一份判定。新增 tests/enter-send.test.mjs 2 条。

   v3.5.339：粘贴长文被 maxlength 静默截断 —— 玩家从笔记里复制一段心里话（实测 336 字）粘进
            自由写信框（200 上限），只有前 200 字进去，字数计数虽然显示「200 / 200」，
            但没有任何「后半截没进去」的提示，玩家以为自己整段都贴上去了。收件箱自由回复
            （160 上限）更隐蔽：那块输入框连字数计数都没有。现在：①两处输入框都在 paste 时
            先算「这次粘贴之后会有多少字」（扣掉被替换的选区），超出就明确告知被截了多少、
            并建议拆成两次寄出；②写信框字数计数到顶变色，长信写满一眼可见。
            正常粘贴（不超限）不打扰。新增 tests/paste-clamp.test.mjs 3 条，反向验证有效。

   v3.5.338：七类浮层面板的焦点陷阱形同虚设 —— bindOverlayKeys 的 Tab 陷阱绑在 #overlay 的
            keydown 上，只有焦点在面板内才收得到；而 openOverlay 里的 el.overlayBody.focus()
            发生在渲染之前，图鉴/关键词/CG/统计/收件箱/朋友圈/关于这七类面板渲染后焦点实际落在
            body 上（另五类面板各自渲染时会 focus 自己的元素，所以没暴露）。于是桌面键盘玩家
            一按 Tab，焦点被浏览器原生送去背后的工具栏（💾 ⚙️ 🏠 ▶▶ ⏩），之后 keydown 不再
            经过 #overlay，陷阱整段失效，甚至可能误触被盖住的按钮。现在：①新增 ensureOverlayFocus()
            在渲染与滚动测量之后把焦点送进面板（优先第一个可聚焦内容，其次关闭按钮）；②全局 keydown
            对 Tab 加兜底，焦点若在面板外先送回。实测 12 个面板 Tab×8 全部留在面板内（修复前 7 个
            面板 8/8 全逃逸）。新增 tests/overlay-focus.test.mjs 3 条，反向验证有效。

   v3.5.337：#choices 里的键盘放行范围收窄 —— 自由写信（textarea）在 #choices 内，
            v3.4.75 为了让选项按钮收键盘，写成「焦点在 #choices 内就整体放行」，
            于是写信框里的 ESC 也被当成游戏快捷键：在写信框里按 ESC（打断打字的直觉动作）
            直接退标题，实测 inGame→false、titleVisible→true，节点进度丢失（草稿只救文字）。
            现在真正的文本输入控件（input/textarea/select/contenteditable/role=textbox）
            无论挂在哪都先拦住；焦点离开输入框后按 ESC 也不再退标题，改为提示
            「正在写信：草稿已自动保存，寄出请点『寄出』」。选项按钮的方向键移焦与
            1-9 快选经实测未受影响。新增 tests/letter-esc.test.mjs 3 条，反向验证有效。

   v3.5.336：桌面按 ESC 写回信被踢回标题 —— 全局快捷键的规则是「有 overlay 就关 overlay，
            没有就回标题」，而收件箱回信卡（#inbox-reply-layer）挂在 #game、打开时还会主动
            closeOverlay()，因此被这条规则当成了空气：玩家正在写回信，焦点稍微离开输入框
            （点了卡片标题/头像）再按 ESC，桌面最常见的「关掉这个框」动作，被直接当成「回标题」，
            实测 inGame→false、titleVisible→true，回标题还不自动存档。现在：卡片存在时 ESC 只关卡片
            （走 showInboxReply 包装过的 remove，顺带清倒计时 timer），打字中（焦点在输入框）
            仍被输入框守卫拦住、不丢卡片。新增 tests/inbox-esc.test.mjs 3 条，反向验证有效。

   v3.5.335：过期草稿能看却难复制 —— v3.5.334 把超时前写的内容只读还给玩家，
            并且显式放开了 user-select，但在手机上长按选中 160 字再复制仍然难操作
            （选区手柄乱跑、`user-select:none` 的容器里更容易选飞）。现在给这块内容配一个
            「复制这段」按钮：优先 navigator.clipboard.writeText（安全上下文才可用），
            失败或不可用时退回临时 textarea + document.execCommand("copy")
            （与 account.js 找回码复制同一套兜底思路），两条路都失败才提示手动选中。

   v3.5.334：限时消息超时，玩家写过的内容一个痕迹都不留 —— 倒计时到点直接 layer.remove()，
            消息被标「未在限时内回复」，而 v3.5.333 加的草稿又在 isExpired 分支被清掉，
            所以最后几秒写的东西（实测 22 字）重开后完全看不到，也没法复制。限时失败是设计，
            「写过的字连看都看不到」不是。现在：①只有「已回复」才清草稿，过期保留；
            ②过期卡片把当时写的内容只读展示（可选中复制，注明「你写了一半（没能寄出）」）；
            ③倒计时最后 5 秒给出路提示「写不完可先点下方『稍后回复』」（草稿会留住），
            避免玩家在最后一秒被硬关卡片。

   v3.5.333：收件箱自由回复写一半退出，内容同样全丢 —— v3.5.332 修好的是「自由写信」输入框，
            但收件箱里 type:"free" 的消息（textarea 上限 160 字、还带倒计时）只有点「寄出」才落盘，
            而「稍后回复（保留倒计时）」正是玩家想不出怎么写时的常见操作：点它或直接关浮层，
            回来面对空框（修复前 panels.js 里没有任何草稿调用，静态可证）。现在复用同一张草稿表，
            键用 `inbox:<msg.id>` 与信件草稿（letter.id）前缀分开、互不串档：打字防抖 350ms 落盘、
            再次打开带出并提示「已带出上次没写完的回复」、寄出前先停防抖再清草稿；
            已回复 / 已过期的消息顺手清残留草稿，避免 localStorage 越攒越多。

   v3.5.332：写信写一半退出，草稿全丢 —— 自由信输入框里的内容只在「寄出」时才落盘，
            玩家回标题、切后台被回收、或刷新页面，回来面对的是空输入框（实测 34 字全丢），
            而这封信最长 200 字、重写成本很高。现在按 letter.id 存草稿（saves 新增 LETTER_DRAFT_KEY
            + getLetterDraft / saveLetterDraft / clearLetterDraft，已登记进 GAME_STORAGE_KEYS，
            清空所有数据与导出备份都会覆盖）：打字防抖 350ms 落盘，空内容即删；
            再次进入那封信时自动带出并提示「已带出上次没寄出的草稿」，光标落到末尾；
            寄出后立刻清草稿并停掉未触发的防抖（否则 350ms 后又写回来）。
            与「改回这一版」的优先级：玩家明确点了某一版 → 用它覆盖草稿（不当成上次没寄的内容）。
            实测：写 34 字 → 回标题再进 34/200 带出 → 刷新后仍带出 → 寄出后 letterSaved 且 draft 清空 →
            改回第一版时回填第一版（不是草稿）→ clearAll 后草稿键为 null；提示 1.6s 自行淡出。

   v3.5.331：旧版本只能看不能改 —— v3.5.330 让「展开此前 N 版」能回看，但想「还是第一版写得好」
            时只能自己照着重打一遍。现在每版下面加「改回这一版」：点开先出就地确认条
            （会离开当前进度，不用原生 confirm，窄屏上原生弹窗会顶掉键盘避让），
            确认后 restoreLetterDraft() 跳回那封信所在节点、把这一版正文填进输入框并同步字数计数，
            不自动寄出（寄出会改剧情走向，必须玩家自己按）；已停在那封信上时直接填、不重进节点。
            回填按 letter.id 记住，玩家中途跑去别的信不会被误填；读档/新游戏清空待回填，不串档。
            拿不到节点 key（旧存档节点已删）或正文为空时不渲染按钮，避免点了跳到空处。
            实测：写三版 → 展开 → 取消可回退 → 确认后 textarea 值=第 1 版、计数 0/200→17/200、
            焦点在输入框、浮层已关；改一处再寄 → 历史 3 条（第三/二/一版，各带时间）；
            就在该节点时再点改回 → 就地填、节点不变；非信件节点与空文本返回 false。

   v3.5.330：同一封信重写会静默吞掉上一封 —— 信件记录按 letter.id 唯一存放（recordStore 语义），
            玩家改口再寄一次，回看只剩最后一版，界面只有一行「同一封信只保留最近一次」小字。
            现在 saves.js 的 saveLetter 自己实现：内容变了就把旧内容推进 history（最多 5 版、最新在前、
            每条带 answers 与 ts），内容没变则保留已有 history（反复点寄出不会把历史刷空）；
            上限 LETTER_HISTORY_MAX=5 单一来源，面板通过 Saves.letterHistoryMax 取值。
            回响页「你写下的信」每条加「展开此前 N 版」（默认收起、aria-expanded 同步），
            展开后逐版标「第 N 版 · 时间」并用弱化色正文；旧存档没有 history 字段照常只显示当前版。
            实测：连写 7 版历史停在 5（保留第 2~6 版）、内容相同再寄历史不变 ts 更新、
            390×844 展开 5 版无横向溢出；真实写信 UI 写两封 → 历史 1 条且展开可见。新增 tests/letter-history.test.mjs。

   v3.5.329：正文之前一句都选不中 —— body 是全站 user-select:none（为了点击手感），
            结果玩家想复制台词、手机上长按查生词全都不行（实测拖选 0 字）。现在只放开纯阅读区：
            #dialog-text（对白）、.history-entry .h-text（历史与回响正文）、#choices .letter-prompt
            （来信正文），按钮/选项/图鉴卡一律保持不可选，避免拖选误触。
            配套守卫：正文可选之后，拖动选字松手仍会往 dialogBox 冒泡一次 click，顺着推进会
            「选一段话剧情自己翻页」；dialogSelectionJustMade() 用「选区非空 + 锚点在正文内 +
            500ms 内刚变化」三条拦下，点空白清选区（选区已 collapse）照常推进。
            实测 1280×800：拖选 16 字、节点不变；无选区点击照常推进；关掉守卫反向验证会推进。
            新增 tests/text-selectable.test.mjs。

   v3.5.328：「历史」只保留最近 200 条，界面上从没说过。state.history 到顶就从头部 shift，
            玩家玩到 200 段后回看早期剧情只发现「没了」，既不知道为什么，也不知道能回看多远。
            现在历史浮层写明实际条数与上限（未达顶「显示最近 N 条对话（最多保留 200 条）」、
            达顶「只保留最近 200 条对话——更早的已随剧情移出」），上限只从 engine 的 MAX_HISTORY
            一处取值（__game.maxHistory），面板里不硬编码数字。同轮修图鉴结局卡的类型行：
            390×844@130% 下卡片内容宽仅 115px，「AFTERWORD · 三人」首行实测 129px 撑出内容框，
            「LOOP ENDING · 真结局前章」被切成 4 行；窄屏把 type 行字距 3px→1px、字号 12px→11px
            （随界面字号缩放），四档实测全部 2 行且零溢出。新增 tests/history-limit.test.mjs。

   v3.5.327：玩家亲手写的换行在「回响」里被吃掉。自由写信的正文（content）是原样带 \n 存进
            sakura_letters_letters 的，但历史条目的 .h-text 是 white-space: normal——三行信回看
            时挤成「第一行 第二行 第三行」一大行，段落与分行全丢（同一条样式也管着对话页与选项
            式回信）。改为 pre-wrap + overflow-wrap: anywhere（保留换行与行首缩进，超长无空格串
            不撑破面板）。另补「对话 / 回响」两颗切换按钮的 tab 语义：此前只是普通 button，读屏
            念「对话 按钮 / 回响 按钮」，听不出当前停在哪一页；现在 tablist + role=tab +
            aria-selected（切换时随重渲染更新）+ aria-controls。新增 tests/history-linebreak.test.mjs。

   v3.5.326：自由写信寄出后屏幕上毫无反馈——「寄出」一点，选项区直接清空、剧情跳到下一段，
            玩家分不清是寄成功了还是点漏了（收件箱的自由回复一直有「✦ 回复触发：…」）。
            现在寄出后给一句浮字：命中分支念这次回信解锁的记忆标题（「✦ 已寄出 · 回信·写下
            去」，不露内部 id），没命中给「✦ 信件已寄出」。同时「回响」页此前只列 echo: 前缀的
            回声选择，玩家自己写的信（自由写信 / 选项式回信）一条都不显示、想回看找不到；现在
            额外列出「✦ 你写下的信」一段（数据不改，只扩展示）。新增 tests/letter-receipt.test.mjs。

   v3.5.325：玩家可见的浮字提示把内部 id 直接念给玩家。序章线索的记忆提示写作
            「✦ 记忆片段：诗雨·地图」——图鉴里同一条记忆叫「涂改的地图」（记忆列表一直用
            title || id 渲染），同一个东西两处两个名字；更明显的是收件箱自由回复命中匹配时
            「✦ 回复触发：${matched[0].id}」把英文内部 id（brave / calm / write_on / take_break /
            yes_run / rest_first）原样显示。三处统一改为可读标题（memory.title || memory.id、
            memoryTitle 兜底「有回应」），新增 tests/hint-ids.test.mjs 契约（全量扫描 flashHint
            模板禁止直出 .id，并逐项锁住三处写法）。只改文案取值，玩法与数值不变。

   v3.5.324：序章的线索热点、梦境的场景格、线索气泡的「✕ 收起」都是 div + onclick 的伪按钮，
             没有 role、没有 tabindex，键盘和读屏都到不了——纯键盘玩家在 prologue_8 永远找不出那
             3 个环境线索（连带拿不到线索解锁的关键词、记忆片段与性格点），进入梦境后也只能
             「✕ 醒来」，4 个场景的碎片和剧情文本全都拿不到。三处统一补 role="button" + tabIndex=0 +
             aria-label，并接 Enter / 空格触发；焦点描边沿用 css 已有的 [role="button"]:focus-visible，
             视觉不变。新增 tests/clickable-keys.test.mjs：三处逐个断言 + 全量扫描「div + onclick 却
             没有任何按钮语义」的元素（遮罩层点空白关闭除外）。

   v3.5.323：设置面板的 5 条滑杆在辅助技术里没有名字。renderConfig 每行是「左边 <label>、
             右边控件」的兄弟结构，label 没有 for、控件也没有 aria-label——读屏软件念到
             「文字速度」那一条时只有「滑杆，当前值 30」，玩家听不出这是文字速度还是背景音乐
             音量（全站在 214 个可见控件里筛，就这 5 条滑杆无名；4 个下拉同样只靠 option 文本
             兜着）。现在 5 条滑杆与 4 个下拉都带 aria-label，滑杆再带 aria-valuetext（「30毫秒」
             「1.5秒」「130%」），拖动时同步更新，读屏不再念裸数字；隐藏的文件选择器补 aria-hidden。
             新增 tests/a11y-config.test.mjs 契约（renderConfig 内每个 input/select 必须有
             aria-label、滑杆要有 aria-valuetext 且 oninput 里同步）。

   v3.5.322：「清空所有存档与图鉴」清不干净——玩法说明栏（`sakura_help_seen_v1`）与手势演示
             （`sakura_gesture_demo_v1`）这两把「已看过」标记由 js/gamekit.js 裸读写，从没登记进
             js/saves.js 的 GAME_STORAGE_KEYS 清单，clearAll 遍历清单自然漏掉它们：玩家点清空、
             CG/结局/存档/关键词全归零，可重新开局第一次进玩法时说明栏不再弹、也不再出手势示意，
             看着像「没清干净」。现在两键纳入统一清单（清空 / 整包导出 / 导入都带上），并新增
             tests/storage-keys.test.mjs 契约：源码里任何 sakura* 本地存储键都必须登记在册，
             清单里也不许留没人引用的死键——以后新玩法随手加键忘了登记会直接打红。

   v3.5.321：存档槽的副信息行（时间 · 对白预览）被两行 clamp 截断后也没处看全。`.slot-meta` 从
             v3.5.307 起是 `-webkit-line-clamp:2`（为控槽高），130% 字号下 844×390 / 390×844 /
             320×480 三档实测 scrollHeight 66~88 > clientHeight 44，第三行起被切掉，而它原来
             连 title 都没有——触屏和桌面都读不到那句话的后半截。v3.5.320 只补了标题那一行。
             现在副信息带 title + data-full-meta，点它时若 scrollHeight > clientHeight 就弹一句顶部
             提示显示全文（未截断不打扰，空槽的「点「存档」」提示也不弹）。四档实测。

   v3.5.320：存档槽名字被省略号截掉后没处看全名。`.slot-title` 从 v3.5.307 起是单行
             `text-overflow:ellipsis`（为控槽高），而自定义命名最长 20 字、场景名最长 8 字，
             窄屏信息区（844×390@130% 仅 248px、320×480@130% 仅 169px）里 15 字的名字必被截；
             截了就彻底看不到（连 title 属性都没有）。现在槽标题带 title（桌面 hover）+
             data-full-name，点标题若被截就给一句顶部提示显示全名（未截断不打扰）。

   v3.5.319：玩法里「确认/提交」按钮灰置时，玩家（尤其触屏）不知道「为什么点不了」——
             原因原来只写在 title 属性里，手机没有 hover 永远读不到，点了也没反应。现在灰按钮有
             可见外观（虚线边 + 半透明 + 右上「未完成」角标，CSS 在 style.css），点一下由 gamekit
             的 pointerdown 捕获（disabled 不派发 click，用 elementFromPoint 反查命中）弹一句顶部
             提示说明还差什么。四档实测虚线/角标/提示句全到位，no JS 错误。

   v3.5.318：流程图节点可点开看全文。节点原来只渲染前 16 字 +「…」，完整正文只在 title 属性里，
             触屏没有 hover → 手机上玩家永远读不到那段话，而流程图就是用来认路的。现在点节点在下面
             展开 .flow-detail（正文全文 / 选择节点列选项 / 结局节点补标题；再点收起、点别的切换，
             aria-expanded 同步），max-height 42vh 内滚。四档实测展开唯一、全文含末句、横溢 0。

   v3.5.317：竖屏手机（390×844）上 CG / 结局图鉴一屏只看得到一张卡。v3.5.308 只处理了矮屏
             （max-height:560px），竖屏落到默认 minmax(220px,1fr)：内容宽 317 只排 1 列、
             卡 317×263，首屏完整卡 1 张，11 张要滚十屏。现在「宽 ≤480 且高 ≥561」单独一档，
             CG 与结局图鉴都改 2 列（卡 153），信息区竖排让 5 字标题独占 133px（并排时 130%
             会被省略号截 26px）。实测 390×844@100% 首屏 6 张、@130% 6 张、标题零截断；
             320×480 走矮屏分支未受影响。新增缺陷用例 1bs。

   v3.5.316：存档空槽文案语义重写。原来空槽标题「快存槽 / 空槽位」+ 副文案「— 空 —」，
             标题与副文案说的是同一件事（空），「空槽位」还容易被读成「槽位号为空」，玩家也看不出
             下一步该点哪个按钮。现在标题 =「快存槽」/「未存过档」，副文案按模式给操作提示：
             save 档「点「存档」写入当前进度」、load 档「点「导入」读入外部存档」。四档（320/390/
             844/1280）× 两模式 × 槽 0/1/8 实测标题不被 text-overflow 截断、副文案无横向溢出。
             第一版写成「快存槽 · 未存过」，844×390@130% save 模式槽位只有 112px 宽、当场截成
             「快存槽 · 未存…」——所以标题必须短，状态信息交给副文案。新增缺陷用例 1br。

   v3.5.315：正文末行审计（CLIP 末行被裁 / ORPHAN 末行孤字 / BOX 框越界）从「有工具但没进门禁」
             变成真门禁：新增 tests/browser/text-tail-gate.e2e.mjs + npm run test:tail，自带静态
             服务跑 320×480@1.3 与 844×390@1.3 两档，接进 scripts/run-all-tests.sh。同版修掉工具
             自身两处判据错误：①原来 gotoNode 后固定等 90ms 就量，打字机（30ms/字）还在逐字输出，
             量到半截句会误报 ORPHAN（实测 prologue_1 tail="像有"，而该节点实际 46 字 4 行、末行
             「替我铺好了红毯。」完整）；改成「先见过 aria-busy 或见过文本，再等 busy 结束」。②矮屏档
             #dialog-text 是 max-height + overflow-y:auto（v3.5.200 还做了打出新行贴底跟随），
             可滚动被当成「被裁」——320×480@130% 一次报出 452 个假 CLIP；现在区分 scrollable，
             只记 needsScroll 不判红。修完两档均 clip=0 / orphan=0 / box=0，各约 2 分钟。

   v3.5.314：设置面板「清空所有存档与图鉴」与「数据备份」两行在窄屏没跟其它行对齐。窄屏
             （max-width:480px 的 flex 档）里这两行的控件放不下会换到第二行，而 .config-row 的
             justify-content:space-between 在「一行只剩一个 item」时退化成左对齐——实测
             320×480@130%「清空」按钮右端 110（右侧空 170px）、数据备份按钮组右端 275，
             与五条滑杆数值列右端 277 对不上。给这两处操作型控件 margin-left:auto 后四档
             （320/390/844/1280）右端分别统一到 277/345/749/967，与数值列同一条线。新增 1bq。

   v3.5.313：存档「命名」从原生 window.prompt 改成槽内就地编辑。prompt 会弹浏览器对话框盖住
             整个游戏、样式与面板完全不搭，而且是同步阻塞（对话框开着时主循环与音频都被卡住），
             部分移动端 WebView 直接返回 null。现在点「命名」→ 标题位变输入框（预填原名、全选、
             maxlength 20）→ 回车 / 点「确定」/ 失焦都保存，Esc / 点「取消」撤销；编辑态按钮组
             换成「确定 / 取消」。取消要还原**节点**而不是 innerHTML，否则按钮上的 onclick 会丢、
             「覆盖/命名/导出/删除」变死按钮（第一版踩过）。新增缺陷用例 1bp（320/390/1280 三档全链路）。

   v3.5.312：设置面板五条滑杆右端对齐。「自动模式基础延迟」的数值原显示「4000ms」，比其它行
             （「80ms」「130%」）宽 20px，数值列被撑宽、这一行滑杆被压短：320×480@130% 实测
             滑杆右端 217/197/217/217/217、长度 175/154/175/175/175。改成按秒显示（step 100ms = 0.1s，
             无损）后五条数值都在 4 字符内，四档视口（320/390/844/1280）右端与长度全部一致。

   v3.5.311：读档的二次确认。load 模式「读取」此前点了就整局替换当前进度
             （restoreSnapshot 直接换 sessionId），局内点错槽位即丢掉未保存的这一局；
             现在只有「局内」才问（标题页 / 结局屏没有可丢的进度，弹确认是噪音）。
             与 v3.5.310 的覆盖 / 删除确认合起来，存档面板的四个不可撤销动作全部先问。

   v3.5.310：存档槽破坏性操作二次确认。覆盖 / 删除 / 导入到有存档的槽此前点了就生效
             （只有「清空全部」有 confirm），手滑一下即丢档且无法恢复；三处统一 confirm，
             文案带槽号 + 存档名 + 时间。游戏内快存（槽 0）不弹确认，快存语义即覆盖。

   v3.5.309：矮屏（max-height:560px）收件箱 / 朋友圈的单卡纵向预算（v3.5.308 图鉴同源）。
             收件箱单条 .inbox-msg 原 padding 14/16 + 40px 头像 + 三行（from 18.2 / 预览 15.6 /
             时间 14.3）= 106 高，844×390@130% 首屏完整 1 条；朋友圈 .moment-card 原 padding 16 +
             头 46 + 正文 3 行×34.6 + 操作 40 + 评论选项 46 = 283，首屏 0 条。
             矮屏把 .inbox-body 改 flex-wrap（from 与时间并一行、预览独占一行，靠 order 排序）、
             头像 28、padding 6/10 → 单条 56、首屏 2 条；朋友圈压头像 28、正文行高 1.9→1.4、
             各间距 -4 → 卡 283→176/201，首屏能看到卡头 + 正文前 2 行。
             两处内容一字未删（不做 line-clamp）。

   v3.5.308：矮屏（max-height:560px）下两个「收集图鉴」首屏连一张完整卡都看不到——v3.5.307 存档槽
             同族的第三处。overlay-body 在 844×390@130% 只有 179px 内容可视高，CG 图鉴 .cg-grid 是
             minmax(220px,1fr) 两列 → 卡 327 宽、5:3 缩略图 196 + .cg-info 73 = 卡高 269，首屏完整卡
             0 张；结局图鉴 .gallery-card 18px padding + 三行字 122 高，13 张同样一张都露不全。
             矮屏把 CG 网格下限降到 150（4 列、卡 160）、.cg-info 压成「标题 12px + 女主名 10px」
             单行、收集进度条外框从内联样式挪进 .cg-progress 并压到 padding 4/10、margin 4、track 5；
             结局图鉴只收 padding 与行距、列下限保持 180（压到 160 时 type 行折两行、卡高反涨）。
             实测 844：CG 327×269→160×126、首屏 0→4 张，结局 122→102/124、首屏 0→3 张；
             320 档 CG 223→180；1280×800 与 390×844 零改动；四档横向溢出 0。

   v3.5.307：有数据的存档槽在宽屏两列里文字被压成一字一行竖排（v3.5.306 的回归）。
             非空槽有四个按钮（覆盖/命名/导出/删除，实测 247px）+ 槽号 40px，330px 的两列槽里
             只给 .slot-info 剩 40px，中文标题与时间戳竖成一条线，槽高从 82 涨到 596（844×390@130%
             一屏连一个完整槽都放不下）。旧换行规则只在 @media(max-width:480px) 触发，判据是
             「视口窄」，而 306 把槽改成宽屏两列后槽宽 330 落在断点外，于是 320 的老病在宽屏复发。
             改为按槽自身可用宽度判（.slot-info flex-basis 120px）、槽内顶部对齐，标题限一行、
             预览限两行：844 槽高 596→160、1280 467→143、信息区 40→248、320 236→170。

   v3.5.306：存档 / 读档九个槽原来是九条单列长条（670px 宽），内容只占两端（槽号与标题靠左、
             「存档/导入」靠右），中间 300+px 空白；1280×800 首屏 6 条、844×390 只 2 条。
             外层包 .save-grid 自动网格（auto-fill + min(100%,300px)），槽去掉自带 margin-bottom
             改吃 gap：1280×800 两列 9 条一屏排完、844×390 两列首屏 4 条、320 宽仍单列满宽。

   v3.5.305：宽屏面板用上宽度。数据统计八张卡原来是八条单列大卡（各自内联 margin-bottom），
             844×390@130% 正文区宽 718 却只排一列、首屏只容得下 2 张（第 3 张被面板底切掉），
             看「累计时长」要滚 6 屏；而同批面板里流程图/图鉴本来就是多列。改为外层 .stat-grid
             自动网格（auto-fill + min(100%,280px)：320 宽仍是 1 列，844 宽 2 列，首屏 4 张）。
             设置四行滑杆原来靠 flex space-between 分配：标签右沿到滑杆左沿空 96~138px，
             音效行滑杆被拉成 448 而其余 200，右端数值却都贴同一列右沿。宽屏（≥700px）改三列
             网格（标签 220 / 滑杆弹性 / 数值 5.5em 右对齐），音效行拆 wrapper 走四列，
             四条滑杆左端与数值右端都对齐成一列。四档复测（320×480@130/390×844@130/
             844×390@130/1280×800@100）统计与设置零横向溢出，窄屏规则未动。

   v3.5.304：沙画（d10_sandpaint）390×844 上画布被底部按钮盖住——类名撞车：`.sp-*` 同时被情绪光谱
             与沙画使用，光谱那份 `.sp-stage` 是 60vmin 的正圆 + overflow:hidden，沙画舞台没写 height
             就吃到 60vmin（390 宽下 234），而画布 320，溢出 86px 钻进按钮下面。用
             `#game > .sandpaint-layer .sp-stage` 复位成纯包装盒，画布 height 走 min(320px,46vh)。

   v3.5.303：横屏 844×390@130% 玩法层收口收尾（余下 15 处）。共同结构是层内可用高只有 326，
             舞台/画布/器物却 184~514，吸底按钮行停在 328~382 正压住 302~367 的读数行。
             首版「统一压 canvas max-height」被否两次：风向标 aspect-ratio:1 的正圆被压成椭圆，
             水钟按 ch 比例重绘后器物变扁盒、水位刻度读不出。正解是横屏改左右两栏：
             画布类八层（星盘/齿轮/风车/水钟/涟漪/天体/风/风向标）舞台占左列 226 高画布、
             读数/滑杆/按钮竖排右列；调色两栏；织布方阵收 164 并居中；聚焦近景 260→148；
             鼓面 200→132；灯笼架 180→118；染料色样 100→78；沉默选择提示单行 + 计时环 0.72。
             两个坑：画布在 *-stage 里面，选择器必须写后代（写 > 会静默不生效、被 46vh 顶回）；
             两栏收口后 canvas 会被 flex-shrink 压矮，必须 flex:0 0 auto。
             顺带修水钟水位漫出瓶身（改为按瓶身路径裁剪填充）。97 节点 over=0、交集 0。

   v3.5.302：玩法节点级普查（枚举口径改为「节点字段 ∩ GameKit 类型」，覆盖 97 个节点）在
             320×480@130% 量出 7 个层溢出 5~37px，共同表现是吸底的「确认/继续」压住状态行、
             末张卡片或筹码；折纸（d4_fold）更狠——纸张被 flex 压成 2px 高，核心对象直接看不见。
             矮屏单独一档收口：气味两行卡、天平衡码、折纸纸张不再被压缩且动作卡两列、镜像/
             拼图/围棋方阵钉高、旗帜卡改横条。320 档 7 处归零，横屏同批 5 处一并归零。

   v3.5.301：横屏 844×390 调音（d9_tuning）层内容 396 > 390，吸底的「确认」正好压在
             滑杆左端——滑杆就是核心操作。横屏把画布再收到 130、行距 14→8，并恢复居中。
             另加正文末行审计工具（tools/games-text-tail-audit.mjs），四档 637 节点全绿。

   v3.5.300：马赛克拼图（d13_mosaic）在矮屏被媒体查询排成「目标在上、当前在下」的竖排，
             两张 200px 方阵叠成 460px，整层 665px > 480，确认键被挤出首屏 185px，
             而且没法边看目标边拼。矮屏改回左右并排：目标缩成 92px 参照图、当前盘保到 190px
             （320 宽下 92+10+190=292 ≤ 296，单格 42px），去掉与「已填 x/y」重复的进度数字。

   v3.5.299：后日谈时间线层在 320×480@130% 完全读不出内容——事件卡被通用触控下限
             压成 40px 高、文字纵向裁切；两张卡挤在 196px 宽里排两列，日期逐字竖排。
             改：卡内容包一层 span（与已排卡一致）、窄屏单列、网格行改 max-content、
             2-1-0 还原卡片内容高、空态先隐藏「已排顺序」分组、横屏 390 高隐藏说明与分组标签；
             顺带把四层按钮行的通用吸底渐变收掉（深色层上露出更黑的横带）。

   v3.5.298：明信片层收尾——按钮条改常态（原 sticky + 不透明底在横屏/桌面露出比卡片更黑的一条横带），
             并用 #game > #postcard-layer .postcard-actions（2-1-0）压掉通用矮屏 sticky 规则。

   v3.5.297：后日谈五层在 320×480@130% 都放不下——四层卡片不定高（max-height:100% 在 height:auto
             的 flex 层里解析不出值）实高 442 > 可用 416，「确认」被切；明信片印章在 ≤768 宽被排成 1 列，
             卡片 662px、超 246px。四层改「标题固定 / 中间滚动 / 按钮常驻」定高卡；明信片矮屏恢复 2 列
             印章后零滚动；标题/说明压 15px/12px·scale 腾 40px 给操作区；滚动区底部 14px 渐隐。

   v3.5.296：拨号玩法（d4_dial）在小屏把键盘压没了——320×480@130% 输入阶段整层超 130px，
             键盘第 4 行「* 0 #」被吸底的「退格/清空/拨号」半透明按钮盖住，「0」点不到还得滚动；
             横屏 667×375 超 68、844×390 超 53。矮屏把键 70→52px、行距 10→6、显示屏 30px 定量 220px、
             按钮组单行不折行；横屏（≤420 高、≥600 宽）改左右两栏（键盘左 / 显示屏·提示·按钮右）。
             坑：矮屏规则必须写在 [class$="-layer"] 通用块之后（媒体查询不加特异性），
             横屏盖掉通用吸底要用 #game > #dial-layer .dl-actions（1-2-0 才压得住）。

   v3.5.295：QA 工具去假阳性（不改游戏行为）——`tools/games-font-audit.mjs` 的越界判据原来把
             「元素在可滚容器里、当前只是滚出视口」也算坏（320 档 34 条里绝大多数是这种），还把
             锚点标签（星星名/热点名，本来就比它挂的点宽）与「@130% 下按钮换行导致高度 >64px」算坏。
             改为视口 ∩ overflow:hidden/clip 祖先求硬裁剪矩形 + 可滚祖先另计 + 父容器过小视为锚点 +
             按钮只在真的被裁（内容高 > 可视高 / 横向超宽）才算。320 档基线 hardClip 34 → 0、btnIssue 14 → 0。
   v3.5.294：设置里「界面模糊」那一行在 320@130% 下是「标签一行、下拉缩进在左」——三个选项最长
             「自动（低配关闭）」需要 192px，而标签后只剩 146px，缩短文案到「自动（低配）」仍差 2px；
             干脆窄屏把这一行按整块分区：标签独占一行、下拉满宽（不再缩进），语义一字未改。
   v3.5.293：两处小屏观感——① 星象里 8 个星座名写全「白羊座」在 31px 列宽里折成两行（32px），
             既像掉字又白吃 16px；改成只写「白羊/金牛…」（「当前：X座」仍给全名），一行 16px，
             省下的高度再给盘：36vh → 39vh（173 → 187px）；② 设置里「音效音量」的「▶ 试听」
             原来与滑杆同排，320@130% 滑杆只剩 88px，提到标签行右侧后滑杆回到 175px。
   v3.5.292：设置面板滑杆行错位——数值标签写死 width:40/50/70px，@130% 字号下「130%」本身要 52px，
             溢出后把行撑破：320×480 上「界面字号」被挤成「标签+滑杆」一行、「130%」掉到第二行左侧，
             与其它行「标签 / 滑杆+数值」的两行结构不一致。改为数值 min-width + 右对齐按内容自适应，
             窄屏滑杆改弹性宽度、滑杆行的标签独占一行——四档滑杆行就都稳定成「标签 / 滑杆+数值」。
   v3.5.291：短屏星盘再大一圈——320×480@130% 的玩法提示「旋转星图盘——对齐今夜最亮的星座」
             （18px + 3px 字距）折成两行白吃 27px。压成 17px/字距 0 后正好单行（52 → 25px），
             省下的高度全给盘：33vh → 36vh（158 → 172px）；对齐成功、提示句出现后层也不再溢出
             （旧版对齐态要滚 7px，现在 0）。390×844 / 667×375 / 844×390 / 1280×800 复测零重叠零滚动。
   v3.5.290：正文最后一行不再被切三分之一——320×480@130% 正文框 CSS 上限 197.6px、行高 41.99px，
             198/41.99 = 4.7 行，静止时最下面那行只露 16.8px（约四成），270 个溢出节点里 **269 个**
             都这样。现在打字结束/转屏后把可视高度按行高向下取整（≥3 行才动，无溢出即交回 CSS），
             最后一行永远完整；实测 523 节点 0 个半截行（改前 269 个），提示与翻页契约照旧。
   v3.5.289：竖屏星盘再放大一点——320×480@130% 下星盘只有 30vh（144px），而层里那条
             「对齐后才能读到」的 .as-clue 即使一个字都没有也占着 20px + 8px 行距。
             现在 .as-clue:empty 直接不占位，省下的 14px 全给盘（33vh = 158px，+10%）；
             对齐后提示句照旧出现（那一屏允许滚动 7px，确认键吸底且不压「当前：X」）。
   v3.5.288：一屏余量不再报页码——320×480@130% 的 270 个溢出节点里 132 个「一屏就能看完」
             （其中 32 个余量不足一行，最少的只多出 12px），提示却写「▼ 下翻 1/2」，玩家以为
             还要翻两屏、点一下其实已经到底。现在 total === 2（只有一屏余量）只写「▼ 下翻」，
             total ≥ 3 才报 p/total；翻到底仍回「▼」，节点推进逻辑不变。
   v3.5.287：横屏星象盘回归可辨——横屏手机（844×390 / 667×375）此前只把 .as-disk 压到 24vh
             （≈93px）换「零遮挡」，盘小到星位、指针、窗口都分不出，等于玩法核心看不清。现在
             宽 ≥600 且高 ≤420 时改左右两栏：盘在左可放大到 min(220px, 56vh)（844 档 218px，
             比原来大 2.3 倍），滑杆 + 星座名 + 「当前：X」+ 对齐提示 + 确认键在右列，纵向只占
             ~260px，层高 390=390 零滚动、无元素出屏，吸底栏也不再压字。
   v3.5.286：翻页末页只多露半行——固定 0.82 屏步长下，某节点溢出 190px（正文 198px、步长 162px）时
             第二下只多出 28px（不到一行 32px），第三屏与上一屏几乎一样，玩家点了像没反应；320×480
             350 个溢出节点里 71 个如此（390 档 47 个、844×390 2 个）。改为把溢出量等分：
             steps = ceil(over / 0.82 屏)、size = over / steps，每下新增量相同且必然 ≥ cap/2
             （最差约 81px ≈ 2.5 行）；最后一步直接贴底，避免浮点误差又算出「还有下翻」。
   v3.5.285：对白末行孤字——#dialog-text 没设 text-wrap，中文长对白末行经常只剩两字（「毯。」「校。」
             「处。」），读起来像句尾被截。383 个长节点实测：320×480@130%（正文宽 259px）有 50 个末行
             ≤2 字、390×844（325px）22 个、1280×800（1070px）11 个；开 text-wrap: pretty 后分别降到
             0、1、0，反向变差 0 个（中文单字宽度均匀、不存在劈词风险）。截图对比 sy4_good_2c、
             d5_rewind 两节点。
   v3.5.284：矮屏玩法层压最后一行的三处根源——①星象盘固定 min(280px,44vh)，320×480@130% 总高 546
             > 480，星名行与「当前：白羊座」被吸底的「确认星象」压掉 1938px²；改成 30vh（≤420 高再收
             到 24vh），三个视口 scrollH 归零。②茶道/钢琴矮屏内容高出 60~70px（相似度 1600px²、曲谱提
             示 2814px²），37 个玩法层共写 padding 24/gap 16 → 层内纵向收到 10/8，横屏再收茶碗琴键。
             ③设置面板「数据备份」行被吸底：裸选择器 [class$="-actions"] 把 .config-data-actions /
             .slot-actions / .moment-actions 这些正文行也算进去（压住「粒子特效」1472px²）；且 #overlay
             就挂在 #game 里面，只加 #game 前缀照样命中，必须限定为玩法层直接子层。
             工具：qa-overlap.mjs 加 --gk=1 覆盖 15 个剧情玩法节点 + 5 个后日谈玩法（懒加载要等层），
             并把「层没起」与「滚到底仍被压」分开记，175 个状态 0 重叠 0 未覆盖。
   v3.5.283：结局屏四处目视缺陷——①真结局「★ 循环打破 ★」提示条压在结局大标题上（320×480@130%
             把「花 信」整块盖住；结局屏下方「✦ 你打破了时间的循环 ✦」已说同一句话，删提示）；
             ②正文末行孤字「去。」「着。」等（text-wrap: pretty 让断行点前移，4 个结局 2 字→3 字）；
             ③循环提示「…将被 / 保留」孤字（拆 span + 窄屏隐藏「·」，320 下第二行 10 字整行）；
             ④「樱 花 信 · 破 环」折成「…破 / 环」（标题字间有空格，可安全 balance）。
             另：可滚面板正文被边框一刀切断 → .is-scrollable:not(.at-bottom) 时底部 30px 渐隐。
   v3.5.282：顶部提示压好感心条——flashHint 固定 top:88px，320×480@130% 下心条在 92~117、
             提示条 88~200，重叠 4000px²，「新关键词」一弹就把诗雨/夏织/苏念的 ♡ 整条盖掉；
             390 同理。改成按心条底边 +10px 下移，并夹在对话框上沿之上。
   v3.5.281：可滚提示条改到滚动区外——v3.5.280 的 sticky 角标普查 12 面板抓到 3 处压字
             （统计页「0 / 11」、关于页一行正文、设置页「40%」），改成面板底部独立一行
             「↓ 往下还有」，不参与滚动，滚到底由 JS 挂 .hidden 收起。
   v3.5.280：浮层遮罩太透 + 面板内容硬切——#overlay 底 rgba(6,4,12,0.82) 透光 18%，标题页的
             「樱时信笺」大标题与「关于」按钮连边框都清楚透上来；加深到 0.92。另给 .overlay-body
             加可滚提示（图鉴 13 张卡 / 关键词长列表滚到一半就断在面板边框上），
             判据 scrollHeight-clientHeight>8，滚到底淡出。
   v3.5.279：解锁态标题页再溢出 + 可滚误报——玩家打通三条线后标题页多出「★ 真结局 ★」「樱海
             后日谈」两个按钮，11 项在 1280×800 上涨到 890，「关于」重新掉出视口（v3.5.278 只按
             9 项压到 745）。中等高度档再收一档：按钮内边距 11→9（高 49→45）、间距 10→8、
             标题 68→62、标题外边距 28→22、英文行 12→9，实测 11 项 ≤800、11 项全可见。
             另修可滚判定误报：原来看 scrollHeight-clientHeight，390×844 解锁后 11 个按钮全在
             视口内（差的只是底部版本号）却照样弹「↓」；改为「最后一个可见按钮是否完整落在视口里」。
   v3.5.278：标题页一屏放不下——1280×800 桌面窗口内容高 862px（.title-cn 84px + 50px 外边距 +
             9 个 55px 按钮 + 12px 间距），「关于」整项在视口外，而 .title-version 是 absolute，
             会被滚上来的按钮压住；320×480 @130% 首屏只露 5 个半按钮、无任何「还能滚」提示。
             中等高度（561~900）收标题 84→68、外边距 50→28、按钮内边距 14→11、间距 12→10，
             实测 862 → 745，9 项一屏放下；矮屏保留原压缩档。engine-title.js 新增 watchTitleScroll()
             量 scrollHeight/clientHeight，溢出挂 .is-scrollable 显示 sticky 的「↓ 还有更多」，
             滚到底挂 .at-bottom 收起，并给按钮 scroll-snap-align:center，不再停在半截按钮上。
   v3.5.277：CG 图鉴锁定卡角色名重复——未解锁卡占位区写了 «？？？ + 角色名»，卡片底部又写
             «未解锁 + 角色名»，窄屏上同一个名字出现两次。去掉占位区那份，只保留底部一处。
   v3.5.276：图鉴空态零反馈——openCgViewer() 首行 `if (!unlocked.length) return;`，新玩家在
             结局屏点「结局图鉴」不开层也不提示，看起来像按钮坏了。改为走 openCgViewerEmpty()
             开一层说明卡（「还没有解锁的画」+ 总张数 + 下一步该做什么），可点 ✕ / 点遮罩 /
             Esc 关闭。
   v3.5.275：图鉴查看器遮罩透字——.cg-viewer-layer 底色 rgba(8,4,16,0.92)+blur，背后对白
             正文仍透上来约 8%，320×480 @130% 下「（1 / 3）」正好压在「校门口一路」上，
             浅粉标题与红字交叠。0.92→0.96 仍能读到残字，最终 0.985（透光 1.5%，仅剩极淡
             痕迹）；低配模式 body.no-blur 摘掉 blur 后没有模糊兜底，用 0.99。
   v3.5.273：CG 图鉴大图查看器小屏下计数被拆行——标题整串按字折行，320×480 @130% 实测
             「走廊的初次相遇 · 林诗雨（1 /」+「3）」，括号里的页码被劈成两半读不出来。
             修法：名称与计数分开放，「（N / M）」包一层 .cg-view-count 加 white-space:nowrap，
             名称仍可正常折行，计数整块换行。
   v3.5.272：CG 图鉴大图查看器的翻页按钮在小屏被挤成竖条——.cg-viewer-bar 是不换行的
             flex 行，.cg-view-btn 没有 nowrap 且可被压缩，320×480 @130% 实测每个按钮只剩
             65px，「‹ 上一张」四个字逐字换行变成细长竖条。修法：按钮 flex:0 0 auto +
             white-space:nowrap；bar 允许换行并居中；窄档（≤560px 宽或高）让标题独占一行
             （order:-1）压在两个按钮上方，实测按钮回到 96×45 单行、居中不溢出。
   v3.5.271：390×844 结局屏横向溢出 18px——v3.5.269 给按钮加 nowrap 后，130% 下两个按钮的
             min-content（156×2 + gap16 = 328）加 padding 80 把 .ending-content 撑到 408，
             比 390 视口宽 18（defects 1al `ovX 18` 抓到）。修法：.ending-content 加
             width:100% + border-box 钉在父宽内，并把窄档 media 的上限从 max-width:340px
             提到 480px（390 也走 padding 18 / 字距 2 → 按钮 124×2+16=264 < 310）。
   v3.5.270：结局屏折行均衡的尝试与撤回——320×480 @130% 下结局正文排成「…那只 / 手。」，
             末行两个字；试给 #ending-text / #ending-loop-hint 加 text-wrap: balance，
             实测中文没有空格、浏览器只按宽度均分，把「按住」劈成「按 / 住自己的」、
             循环提示里的「关键词」劈成「关 / 键词」——比孤字更糟，已撤回，保持默认断行。
   v3.5.269：结局屏三处可见缺陷（v3.5.268 线上截图时发现，发版后转真实缺陷的第一批）——
             ①「返回标题」「结局图鉴」在 130% 下各只剩 136px，文字 90px + padding 64 装不下，
             被折成「返回标/题」两行；②「♥ 苏念 · 心动 0 / 10」用了 margin-top:-16px，
             与上面按钮下缘重叠 16px（100% 也重叠）；③进结局时弹的 toast「⟲ 时间回溯 ·
             第 N 次循环」浮在屏幕中上，压住刚出现的结局标题，且与底部循环提示重复。
             修法：按钮禁止折行 + 矮屏档 padding 18px / 字距 2px；心动小结负 margin 归零；
             结局不再弹这条 toast。
   v3.5.268：320×480 @130% 结局屏内容底部顶到 480（零余量）——矮屏档给 #ending-title /
             #ending-text 收窄 margin 的两条规则与基础规则**特异性相同**（都是 1,0,0）
             且写在更前面，一直被后面的基础规则覆盖，实际仍是 24px / 40px；字体行高稍有
             差异（defects 1ab 那次）内容就变成 483 > 480，底部「⟲ 第 N 次循环」被裁。
             现在两条规则改用 #ending-screen #ending-title / #ending-screen #ending-text
             （1,1,0），margin 真正收到 12px / 20px，实测 bottom 464，留出 16px 余量。
   v3.5.267：320×480 气味记忆第三行卡片被吸底确认键盖住、底部提示句掉出首屏——窄竖屏下
             6 张气味卡按基础规则排 2 列 3 行，层内容 584px > 视口 480px；矮屏通用
             [class$="-actions"] 吸底又把「确认」压在第三行卡片的名称/描述上，
             「点击气味卡片辨认——」整条落在 489~511 屏外。改为 3 列 2 行（同 667×375 口径）
             并收紧提示/信息句字号，实测层内容回到首屏内、确认键不再压卡片。
   v3.5.266：横屏飞入的玩法说明被切成「孤字行」+ 塔罗横屏牌堆被裁——844×390 下
             迷你玩法说明句（.mg-hint）铺满 stage 760px，一句 80 余字排成一行，末尾
             「快更重要」四个字单独折到第二行；同时塔罗层 543px > 390 视口，牌堆
             .tarot-deck 落在 340~470（130 高）底部被裁 80px。现在 .mg-hint 收窄到
             42em（≈546px）居中并 text-wrap:balance；@media (max-height:420px) 给塔罗
             单独一档（槽 76×108、牌堆 66×92、标题单行、按钮收紧），844×390 实测
             整层 390=390 免滚、说明两行均衡、牌堆与解读按钮全在屏内。
   v3.5.265：塔罗玩法窄屏三张牌槽排成 2+1、第三张「未来」整张在屏外——320×480 @130% 下
             #tarot-layer scrollHeight 832 / clientHeight 480（要先滚 352px 才看见第三张），
             标题「学姐翻开牌阵——抽三张」占三行 109px、三张 92 宽牌槽 3*92+2*10=296 恰好等于
             可用宽而挤出换行。现在 (max-height:600px) and (max-width:480px) 单独一档：标题 14px/
             字距 1px 压两行、三槽 nowrap 卡宽 86 间隙 8，实测需滚 0px、三张牌与「解读」同屏；
             牌名同时降到 14px/字距 1px，「紫色画」这类四字名不再折行。390×844 与桌面维持 2+1。
   v3.5.264：迷你玩法（.mg-overlay）也挂 body.game-layer-open——此前只有 gamekit 的 .game-layer 挂，
             320×480 @130% 进 d3_xiazhi 时顶栏六个图标、日期条、心跳条整排压在「跳过这个玩法」胶囊与
             玩法标题上（心跳条与 .mg-stage 重叠 4206px²）；现在两类层都参与「是否有玩法层」判定，
             HUD 让位规则对迷你玩法同样生效。
   v3.5.263：玩法期间日期条让位——横屏 844×390 下日期条在左上 14~192/14~53，说明栏收起胶囊在
             10~254/10~54，两者重叠 6942px²，「第 N 日 · 上午」被整条盖住只剩模糊残影。现在
             body.game-layer-open 时 #day-bar 与顶栏一起淡出（内联 opacity 由引擎管，规则用 !important），
             离开玩法层自动恢复。
   v3.5.262：新手教程层「开始故事」按钮盖住正文——v3.5.236 给卡片 max-height+内部滚动后，把按钮做成
             position:sticky;bottom:0 吸底，结果 320×480 @130% 实测按钮浮在教程列表上，第 3 条（S 快存 / A 自动播放）
             与第 4 条（顶栏回看）被整块盖住，滚到底也读不全。现在卡片改纵向 flex（标题固定 + 列表自身滚动 + 按钮
             在滚动区外），按钮不再压字，列表滚到底能看到全部四条。
   v3.5.261：矮屏横屏的说明栏改成模态——原来只有宽度 ≤480 才走遮罩 + 居中卡片，844×390 宽度够，
             说明栏是左上 340px 浮卡、高 208~228px，实测气味记忆有 9 个卡片/可点元素被它拦住点击、
             笔迹选择两张卡点不到；收起后还是 132×106 两行卡压住提示句左半。现在「矮屏」也按窄屏处理
             （首次模态、读完收成 44px 单行胶囊），模态阅读卡居中定宽最多 560px，玩法层顶距 56px。
   v3.5.260：矮屏玩法层给说明栏让位——@media (max-height:600px) 里玩法层只留 14px 顶距，而收起的说明栏
             占 10~54px，320×480 下时光胶囊的提示句被整条盖住、输入框上边框被切。窄屏矮屏改成 56px 顶距
             （层本来 flex-start + overflow-y:auto，下移不会裁切）。顺带改掉 handwriting 帮助里「选好点
             「确定」」——这个玩法点卡片就直接跳，根本没有确定键。
   v3.5.259：「怎么玩」收起胶囊并回一行——窄屏胶囊的 .gh-head 是 flex:1 1 auto，会把整行吃满，
             320 下 232px + 跳过键 118px 放不进 250px，跳过被挤到第二行，胶囊 84px 高、压住首行卡片；
             .gh-toggle 又用 padding+负 margin 撑 40px 热区，与跳过键重叠 4px。现在去掉纯装饰的「?」，
             head 不再抢空间、列间距 16px，胶囊 44px 一行，热区不再互压。
   v3.5.258：笔迹选择两列——`letter_2_pre` 的三张笔迹卡写死 200px，320 宽下容器净宽只有 272px，
             只能一列排到底：第三张「迟疑」被切在视口下沿要滚才看得到，右侧留大片空白；同时
             `.hw-preview` 空框只在桌面 hover 才有内容，触屏上就是左下角一个 50×70 的空框。
             窄屏容器吃满、卡片 `calc(50% - 5px)`（2+1 三张全见），触屏（hover:none）隐藏空预览框。
   v3.5.257：气味记忆两列——玩法层左右内边距各 24px，320 宽时 .sm-stage 只有 258px，
             两张 130px 卡片 + 14px gap = 274 放不下，六张卡退化成单列（层高 1040px，
             每张只 130px 宽、右侧大片空白，吸底「确认」压住末张卡文字）。窄屏让 .sm-stage
             占满宽度、卡片按 calc(50% - 5px) 分两列，层高降到 596px；390 及以上仍两列或更多。
   v3.5.256：关键词面板「✦ 收集进度」不再被挤断——头部是 space-between 的两个 span，
             两侧都可收缩，320 宽 @130% 时左标题被压到一两个字宽，断成「✦ 收」/「集进度」两行。
             左标题改为不收缩不换行，右侧计数整体换行右对齐。
   v3.5.255：存档槽窄屏换行——320 宽 @130% 时槽号 28px + 两个按钮把 .slot-info 压到约 50px，
             16px×1.3 的中文标题被逼成一字一行（「快存档 — 空 —」竖成一列）。窄屏让按钮换到第二行、
             信息区独占整行（calc(100% - 56px)），标题恢复横排；桌面与大屏不受影响（媒体查询 max-width:480px）。
   v3.5.254：矮屏标题页压缩——130% 界面字号下 320×480 首屏原来只露 4 个按钮（CG 图鉴之后
             全在折叠外），矮屏收大标题字号与留白（.title-cn 84px → clamp(48,12vh,68)），
             首屏可见按钮 4→7；标题仍完整可见（top=16），「关于」靠 #title-screen 的 overflow-y 滚动兜底。
   v3.5.253：长稳门禁的 listener 基线改到稳态窗口——3.5.252 的 10 分钟 soak 四项里只有
             listener 红（+0.024/周期），查账是 0s 样本早于游戏初始化：首帧绑 UI 一次性 21→23，
             之后 600 秒一步没涨，diff 平台 42、heap +0.026MB/min、observer 0。
             门禁把初始化增量算成泄漏属于口径错误，改为「基线取 30s 样本、初始化增量单列报告」。
   v3.5.252：流程图节点与账号副标题不再省略——流程图 `.flow-node` 原 nowrap+ellipsis，
             130% 下每个节点只剩十几个字加「…」，玩家认不出是哪一段（流程图就是用来认路的）；
             改两行折行（-webkit-line-clamp:2）。设置页账号副标题「账号只在需要跨设备同步时
             使用，本地存档不受影响」在 320 宽整行省略，而这句是决定敢不敢登录的说明；窄屏折行。
   v3.5.251：横屏矮屏（844×390）同口径清扫——按名字枚举画布漏太多，25/97 玩法越界
             （雨声/茶叶/影子/烛火/雾/风铃/沙漏/风筝/轨道/萤火/投瓶/涟漪/天体/风向标/水钟画布 360~440 高，
             滑杆被挤到 395~492）；改 `[class$="-canvas"] { max-height: min(200px, 46vh) }` 通配，
             再补涂鸦画布、立绘（热区「手」在 527~618）、星图盘（div 非 canvas）。25 → 1/97。
   v3.5.250：矮屏画布封顶 + iOS 输入框 ≥16px——320×480 @130% 普查 97 个玩法，
             指南针画布 82~542、摆锤 82~482、星盘滑杆 471~487、天平筹码 479~593 落在首屏外；
             矮屏把「画布即操作区」的九类画布 max-height 封 200（引擎按 rect 重设分辨率，不拉伸）。
             另：自由书信 15px、收件箱自由回复 14px 触发 iOS 聚焦自动放大整页，改 max(16px, …)。
   v3.5.249：矮屏调音画布压到 180——d9_tuning 的画布固定 320 高，@130% 层总高 617，
            滑块与「弹一下」落在 473~529，第一屏只露 7px；滑块是核心操作，吸底救不了中间。
            矮屏缩画布后总高 480，滑块/弹一下/确认全部首屏可见（canvas 按 rect 重设分辨率，无拉伸）。
            1ao 用例同时扩到 tuning/lens。
   v3.5.248：矮屏玩法主操作吸附底部——320×480 下多数玩法内容比视口高 90~470px，
             `确认/重置` 落在首屏之外，玩家正在拖画面不会想到滚动，「找不到确认键」。
             沿用 .touch-actions 既有做法，在 `@media (max-height:560px)` 里给
             `[class$="-actions"]` 加 position:sticky;bottom:0 + 半透明渐变背景。
             实测 12 个代表玩法 11 个首屏可见可点；tuning 的「弹一下/确认」仍在滚动区（记入待办）。
   v3.5.247：玩法层按钮与「解读文本」跟随界面字号——167 处 `-actions button` / `-confirm` /
             `-reading-close` / `-reading-text`（13/14/15px，含 @media 窄屏降级）改 calc。
             实测抽测 .bt-confirm/.la-confirm 13→16.9px、.ln-confirm 14→18.2px、无裁切；
             逐玩法越界对照 390 为 10→10、320 为 53→53，按钮 cut=true 为 0。
   v3.5.246：玩法层状态信息行跟随界面字号——浮在玩法画布上的胶囊标签（`.bt-info`「剩余 3 次」、
             `.ln-info`「焦距 42」、`.ec-info`「已定位 2/3」、`.triage-progress` 等）是玩家判断
             「还差几步」的唯一读数，130% 下仍是 13px。本批 59 处 -info / -hint / -progress 改 calc，
             100% 档不变；越界元素数量与改动前完全一致（390 为 10、320 为 53，均为既有问题）。
   v3.5.245：结局屏小字与顶栏未读角标——结局屏「⟲ 第 N 次循环 · 关键词与记忆将被保留」13px 与
             心动小结 14px 是玩家判断「要不要重开」的唯一提示，130% 下仍写死；未读角标的 16px 容器
             与 10px 字号也绑死，数字在 130% 下格外小。现循环提示 / 心动小结改 calc，
             角标容器、圆角、内边距与字号按同一比例放大。
   v3.5.244：收件箱与朋友圈跟随「界面字号」——130% 下信件的发件人 14px、预览 12px、时间与状态
             11px / 10px、「未读/已回/已过期」标签 10px，朋友圈昵称 14px、时间 11px、正文 14px、
             点赞/评论条 13px、评论 12px 全不动；回信倒计时 13px 也不动（那是判断「还剩几秒」的唯一提示）。
             现统一 calc(Npx * var(--ui-scale,1))，共 10 处。
   v3.5.243：关键词卡片 / CG 查看器 / 关于页 / 设置里的账号区也跟随「界面字号」——
             130% 下这几处仍是 9~16px 原值（关键词卡标题 12px「关键词 · 诗雨」、CG 查看器标题 15px、
             关于页「版本更新」折叠标题 12px 与反馈说明 12px、账号区的邮箱 11.5px 与「已登录」徽章 10px）。
             现统一 calc(Npx * var(--ui-scale,1))，共 CSS 22 处 + 关于页内联 7 处。
   v3.5.242：日期条与心跳条跟随「界面字号」——130% 下 `#day-bar`（≤480px 的 11px）与心跳条的
             女主名 10px / 心形 9px 一动不动，玩家读不清「第几日·早中晚」与「谁的好感」；
             历史/回响筛选按钮与设置「清空」按钮也还是浏览器的 13.3px 默认值。
             现全部改 `calc(Npx * var(--ui-scale,1))`；实测 320×480@130% 日期条 14.3px（两行、宽 149）、
             心跳条 13px/11.7px（三列各 92、总 310 不溢出），日期条底 91 与心跳条顶 92 不重叠。
   v3.5.241：整局试玩的「兜底」也留证——careful 画像整局 45 个玩法真完成、39 个兜底，但兜底原本只 +1 计数，
             看不出是「脚本不会拖拽/滑动」还是「玩法真卡住」。现兜底时把当时的浮层名单记进 `fbLayers`（最多 40 个，
             只记录不判红），`[play]` 行后打印一行「兜底浮层（已收尾）」。纯测试设施，产品行为不变。
   v3.5.240：桌面窗口「不高不矮」时玩法底部按钮点不到——「浮层可滚」只写在 @media (max-height:600px)
             里（窄高屏遗产）。1366×768 笔记本去掉浏览器 UI 后视口约 620、Windows 125% 缩放同理：
             jigsaw 内容 651px（视口 620）、flag 638、weave/mirror 630，而 overflow 仍是 visible，
             底部「确认」整块在屏外、滚轮也滚不动，玩家只能「跳过这个玩法」，这个玩法等于做不完。
             现由 createShell 实测层内容高度，溢出 >2px 且 overflow-y 仍 visible 时补内联滚动与顶对齐，
             溢出消失即撤掉（1440×900 / 1024×768 实测 0 个玩法层触发）。
   v3.5.239：玩法说明栏接中文避头尾禁则——v3.5.219 只覆盖对白（打字机 / 历史），说明栏仍是
             escapeHtml 原样输出；实测 320×480 @130% 下 180 条说明文案里有 1 条破折号落行首
             （doodle 目标「随便画，画完点「完成」——它会读你的情绪。」）。engine 现在把 kinsokuText
             导出到 window.__sakuraKinsokuText，gamekit 渲染说明栏时取用（取不到退回原文）。
   v3.5.238：玩法浮层转屏后保留阅读位置——createShell 在捕获阶段按比例记录层内每个滚动容器的
             scrollTop（scroll 事件不冒泡，只能用 capture），resize / orientationchange 后等两帧
             按比例还原（偏差 ≤2% 或 ≤4px 不动）。来历：320×480 把 wall 卡滚到 50%，切横屏后
             可滚高度 778 → 354，scrollTop 被夹到 100%，玩家看到的是底部「确认张贴」，容易误提交。
   v3.5.237：①CG 图鉴 / 数据统计 / 流程图 / 结局图鉴四块内部字号跟随「界面字号」（.cg-title 14、.cg-heroine 11、
             锁定占位 28、.flow-group-title 15、.flow-node 12 + panels.js 内 34 处内联 font-size）。
             ②修「统计分母恒 0 / 流程图全空」：panels.js 闭包里的 SCRIPT 是 main bundle 的空占位
             （Object.create(null)），story 注入后 window.SCRIPT 换成 637 节点真对象但 C.SCRIPT 没更新——
             统计显示「剧情进度 2 / 0」、流程图 8 个分组节点列表全渲染成空串。改为每次渲染 getScript() 重取。
   v3.5.236：教程层在矮屏 + 大字号下不再卡死——#tutorial-layer 原为 flex 普通 center 且 overflow:visible，
             320×480 @130% 实测 .tutorial-card 高 612px > 视口 480px：顶部被切 66px、「开始故事」按钮整块
             落到屏外且无法滚动，新玩家第一屏就点不动。现层改 safe center + overflow-y:auto，
             卡片加 max-height:calc(90vh - 8px) + 内部滚动，「开始故事」sticky 吸底（滚动内容时按钮始终可见）。
   v3.5.235：结局屏在矮屏 + 大字号下不再被裁——.screen 用 flex 居中，内容高于视口时普通 center 会把首尾
             同时切掉（320×480 @130% 实测 .ending-content 高 497px > 视口 480px，box top=-9px，
             「GOOD ENDING」类型标签顶部被裁）。改 justify/align 为 safe center + 容器 overflow-y:auto，
             并给矮屏（≤560px 高）/ 窄屏（≤340px 宽）收窄结局屏留白与标题/正文间距。
   v3.5.234：历史 / 设置 / 面板默认正文跟随「界面字号」——历史条目说话人 13px 与正文 15px、设置行标签 16px、
             下拉 14px、音效试听 13px，以及 #overlay-body 的「本应继承」正文（关键词条目、CG 说明、统计说明）；
             130% 下这些面板一动不动。现全部 calc(Npx * var(--ui-scale, 1))，面板本身可滚作兜底。
   v3.5.233：全局必读界面跟随「界面字号」——结局屏（#ending-type 14 / #ending-title 42 / #ending-text 17 /
             按钮 15）、首次教程层（标题 22 / 列表 15 / kbd 13 / 「知道了」16）、存档槽（标题 16 / 副信息 12 /
             槽内按钮 12）此前全部写死，130% 下对白 22px 而结局正文仍 17px——结局屏是通关必读长文，
             教程是新玩家第一屏；现全部 calc(Npx * var(--ui-scale, 1))，放大后靠容器滚动兜底。
   v3.5.232：玩法内「玩家必读」小字跟随「界面字号」——气味记忆卡描述（「焦糖似的，发苦」）、
             灯笼「目标顺序」、折纸/拼图/香水动作说明、后日谈卡面上下文小字等 12 处原写死 11~12px，
             130% 下对白 22px、说明栏 16px，这些判断依据仍 11px；现改 calc(Npx * var(--ui-scale, 1))。
             图形内标注（SVG 坐标轴、星图星名、光绘绝对定位标签）放大影响对齐，单列评估未动。
   v3.5.231：回声（echo）两块真问题——①没产出也弹：d3_evening 的 echo 无条件触发，没走过
             图书馆涂鸦分支的玩家也会看到「你曾经说过：敢」，被迫作答还写进回响记录；现在先查
             Saves.isEchoSaved，没产出就当普通节点推进。②样式在按需表里：回声/气味闪回/时光胶囊
             三块剧情浮层的规则原本在按需加载的 css/games.css，没进过玩法的会话（读档、刷新）
             拿到 static 裸块，被 .bg-scene 压住、选项点不动、节点卡死；现已迁入首屏 style.css。
   v3.5.228：选项与名牌也跟随「界面字号」——.choice-btn（19/17px）与 #speaker（18px）原来写死，
             130% 下正文 22.1px、四个选项仍是 17px、说话人名字仍是 18px，读起来像两套字号。
             现在两处都改 calc(Npx * var(--ui-scale, 1))，选项容器照旧可滚、单块不裁字。
   v3.5.227：玩法说明栏字号跟随「界面字号」——原来 .game-help-bar 写死 12px（跳过键 11.5px），
             设置里把界面字号调到 130% 时只有对白变大，最需要放大的「怎么玩 / 操作 / 目标」一动不动。
             现在全部改成 calc(Npx * var(--ui-scale, 1))，模态卡片同样跟随（max-height 仍是 74vh，超出内部滚动）。
   v3.5.230：两个玩法整块点不动——①「你为什么不回信？」这一层没有层规则（static/无 z-index），
             背景 .bg-scene（absolute + z-index:1）把两个选项整块压住，任何分辨率都点不动，
             只能等 8 秒倒计时走默认「沉默」；②触觉玩法的整身立绘图比 60vh 的阶段框高，图片上下溢出，
             热区跟着框漂到屏外、「（你收回手。）」被图盖住或挤出视口。现补层规则 + 框随图走 + 退出键吸底。
   v3.5.229：模态卡片转屏不掉回角落——.gh-modal 的定位原先写在 @media(max-width:480px) 里，
             手机首次弹出后转屏到 844×390，媒体查询失效、卡片回到左上角而遮罩仍在（小卡浮在灰幕上）。
             现在定位对所有宽度生效，是否走模态仍由 JS 建栏时按窄屏决定。
   v3.5.226：窄屏（≤480px）首次进入玩法时，说明栏改成显式模态——320×480 上原本是一张
             250×230（占 37% 屏）的浮卡贴在左上角，压住横轴/纵轴标签，点在这片区域等于点空，
             玩家以为玩法「点不动」。现在首次进入 = 半透明遮罩 + 居中卡片 + 「知道了」，
             收起后只剩一行胶囊，容器 pointer-events:none 让触摸穿透，只有按钮吃触摸。
   v3.5.225：展开顶栏不再透出日期条，展开态也不带到下一局——320 档点「⋯」后抽屉三行 160px，
             半透明面板底下压着「第 N 日 · 上午」（心条早已收掉、日期条漏了）；另外
             返回标题/开新局没清 expanded，下一局一开局顶栏就是展开的多行抽屉。
   v3.5.224：玩法浮层打开时顶栏真的让位——原先只靠 `#game:has(> .game-layer)`，实测不支持
             `:has()` 的引擎（Safari <15.4 / Firefox <121）里顶栏 opacity 1、pointer-events auto，
             会压住玩法说明与「跳过这个玩法」。gamekit 建层时挂 body.game-layer-open、离场撤掉，
             CSS 拆成两条独立规则（选择器列表里有一个无效会作废整条）。defects 增 1r。
   v3.5.223：窄屏展开顶栏不再挤压按钮（纯 CSS）——320px 下展开 14 颗按钮被压到 21×21，
             最左「收件箱」跑到屏幕外（left -42）。展开态改为允许换行 + 按钮固定 44×44。
   v3.5.222：转屏后阅读位置按比例还原——上一版修好了翻页提示，但正文仍按像素停在原处：
             竖屏读到 63% → 横屏内容变短被夹到底 → 转回竖屏只剩 32%，玩家被往回甩半屏。
             现按 scrollTop / 可滚动高度 记比例，宽度变化后按比例还原（贴底仍贴底），
             键盘弹出只改高度不干预；布局重排引起的 scroll 夹取不计入阅读进度。
   v3.5.221：转屏后下翻提示重算——原先 hint 只在正文 scroll 事件更新，旋转只改布局不触发 scroll，
             竖屏 4/6 页 → 横屏「▼」→ 转回竖屏仍显示裸「▼」，实际还有 3 屏未读。
   v3.5.220：标题页「继续游戏」空档弱化——没有自动存档/快存时它和「开始新游戏」一样亮，新玩家先点它
             只得到「没有可继续的存档」。改为半透明+虚线边并挂说明，点击行为不变。
   v3.5.219：中文避头尾禁则——窄屏下「——」「……」等标点会孤零零落到行首（320px 下 383 个长节点中 29 个），
             玩家读到「这两样\n——一样要你」这种断行很出戏。Chromium 的 line-break:strict 对全角破折号不做禁则
             （实测三种 CSS 变体违规数完全一致），改为渲染层在这些字符前插 U+2060 零宽不可断行符，实测 29→0。
   v3.5.218：自由回信的手机键盘避让——四个 free 信件节点（senior_12 / true_break_4 / afterword_reply /
             afterword_mailbox_reply）键盘弹起会盖住输入框与「✉ 寄出」；按 visualViewport 算键盘高，
             给 #choices 留底部空间并压缩副标题与输入框高度，寄出/关闭浮层即清理。
   v3.5.217：班主任立绘补齐——prologue_10 / common_day3_morning / common_day4_morning 三处她开口说话，
             但 PORTRAITS 与 PORTRAIT_BITMAPS 都没有她，立绘位是空的。补 cogview 生成 + rembg 抠图 +
             膝上重构图（原始远景全身的头只占 9%，其余五张约 14.5%，同框会小一圈），并加内联 SVG 回退。
   v3.5.216：全量白屏巡逻（tests/browser/render-sweep.e2e.mjs）——637 个节点逐个 gotoNode 渲染，
             两档视口查正文空白 / 立绘缺失 / 对话框越界 / JS 报错 / 资源 404，纳入 test:render-sweep
             与本地全量入口。配负向自检（隐藏立绘、撑爆对话框、注入报错必须都被抓到），自检当场抓出
             原立绘断言只看 DOM 是否存在、立绘被样式隐藏也算通过，已改为按实际占位判定。
   v3.5.215：写作玩法打错字毫无反馈——.mg-poem .err（红字+抖动）样式早就写了却从未产出过带 err 的
             span，玩家打错一个字界面一点变化都没有，看起来像「输入没生效」。现在正确前缀之后的那一个
             字标红加粗并抖动，分数行直接写「第 4 字打错了」；输入框聚焦后滚到可视区中间，
             避免手机软键盘把输入框顶出屏幕。
   v3.5.214：迷你玩法「跑步·节奏」手机上根本没法玩——只监听 keydown 方向键，箭头没有点击/触摸监听，
             三视口实测点按钮 combo 恒为 0，手机玩家只能跳过或等 10s 超时（3 个节点）。现在补左右两个
             大按钮（min-height 96px，当前应按的一侧高亮，错按立刻归零并闪红），键盘照旧可用；
             同时修 skip 压标题（改 stage 顶部一行，min-height 40px）、combo 折行、涂色横屏溢出 29px、
             「隐藏目标 2」撑出 62px 框、错按后 180ms 内不显示连击归零。
   v3.5.213：翻页提示带页码且不再压字——320×480 上 145 个长节点要翻页、25 个要 4 页以上（最深 6 页），
             底部只显示「▼ 下翻」，玩家不知道还要点几次；同时该提示条（bottom:12 / 14px）在 320 下压住正文
             最后一行 18×20px（「▼ 下翻」盖掉两个汉字）。现在溢出显示「▼ 下翻 2/6」，提示压扁下移到
             各档 padding 安全区内（底部 10/13px，窄屏 4/12px，矮屏 6/12px + padding-bottom 30）。
   v3.5.212：三人同框互相盖脸——320×480 下三个立绘各占 60% 宽（192px），右角色从 x115 起把中间角色
             整张脸盖住（重叠 176px，实测中间角色只剩一条头发）。引擎把人数写进 char-layer[data-count]，
             窄屏三人场景改为 50% 宽、左右贴边、中间 27%，三人脸心间距 320 下 86/74、390 下 105/90。
   v3.5.211：滚动与键盘补齐——玩家自己滑到文末时底部「▼ 下翻」不跟着变（滚到底还提示下翻）；桌面端没有翻页键。
             现在正文滚动即同步提示，新增 dialogScrollBack() 与 PageDown/↓ 翻页、PageUp/↑ 回翻（不影响空格/回车推进）。
   v3.5.210：长对白先翻页再推进——移动端正文上限 42vh，最长节点 417 字溢出 767px；打字时「贴底跟随」把开头
             滚出视野，打完停在文末，原来点一下就跳到下一句，前面大段永远读不到。现在打字结束先回文首，
             点击/空格/回车/自动播放都改成「还有没看的先翻一页，翻到底才推进」，底部提示在溢出时显示「▼ 下翻」。
   v3.5.209：窄屏心条压脸——320×480 心条是 160×80 竖卡（min-width 160 + 三行），整块盖住右侧立绘的五官。
             横屏/窄屏把心条压成一排小徽章（去进度条、字号 10/9）、窄屏下移到日期条下方，并把窄屏立绘 88%→70%、
             横屏 88%→76%；三视口（320×480 / 390×844 / 844×390）实测心条与立绘头部交集 0px²。
   v3.5.126：夏织第 5 日两拍旧草稿并入主链、8 个孤儿清零。磨穿的钉鞋与「它要是先退役，我就得光脚跑」
            并进 xz_6——BAD 结局最后「把那双钉鞋放到最上层」终于有前身；肌贴（第 6 日 xz2_3b／市赛
            xz4_1 已出现）、11.8 的来历与照片（xz_9_pre 已讲）、旧钉鞋问答删掉不重复。同线三处收束
            （xz_11_good 冰袋铺陈、xz_11_good_3 收尾回望、xz2_2 诊室静场）共 −93 字，夏织线
            7,989→7,986 字保持 8,000 软上限内。全图 632 节点全部可达 / 0 孤儿，KNOWN_ORPHANS 清空，
            tests 第 22 条从「不可达只能是这 8 个」改成「不可达必须为 0」。
   v3.5.208：自动播放固定等 autoDelay（1200ms）就跳句，与句子长短无关——320×480 最长节点
            417 字、正文可视 100px 溢出 767px，打字 12.9s 后只停 1.2s 就跳走。改为
            autoDelay + 字数×55ms（约 18 字/秒）；实测 417 字停留 22.9s，短句仍约 2s。
   v3.5.207：横屏 844×390 的 day2_choice 4 个选项撑到 441px，第 4 项「天台透气」bottom=425 只露 35px；
            矮屏下 gap 18→10、按钮内边距 18/32→14/26、提示语 20→18px，四项 bottom=371 全进屏且可点。
            defects e2e 增 1c（844×390 / 320×480 两档）。
   v3.5.206：线索气泡的「✕ 收起」只有 22px 高（正文 12px 单行撑开），手机上是个难点的小目标——
    裁切/出屏已由 v3.5.205 修好，但触点尺寸没人量。改为 .clue-close 类 + 窄屏/触控下 min-height:40px，
    并把 showClueTip 暴露到 window.__game 供 e2e 直接量；三档实测 40px 且中心命中。
  v3.5.205：环境线索气泡/.clue-tip 翻边后未夹紧，320 宽下 left=-130/-270 整块出屏 → max-width min(320px,86vw) + 左边界夹紧；e2e 补第 6 条。
  v3.5.204：收件箱回信被 #overlay(z=50) 盖住点不到 → 先 closeOverlay；回信层可滚 + 窄屏留白；e2e 补第 5 条并修测试进程挂死。
  v3.5.203：梦境层场景圆改 .dream-grid 网格自适应——写死百分比在 320 宽下重叠 130×130、844×390 掉出视口 36px；场景卡 max-height 86vh 内滚；醒来/合上 37→40px。
  v3.5.202：信件/自由回信面板改用正常流排版——绝对定位的标题(14%)/副标题(20%)/输入块(26%) 在 844×390 副标题压标题落款、标题被顶栏遮 23px；矮屏 #choices 顶部留 64px 避让顶栏，输入框 clamp(96px,26vh,140px)。
  v3.5.201：标题画面 flex 居中在矮屏把大标题顶到视口外（320×480 top=-121、844×390 -220，且滚不回来）→ `justify-content: safe center` + `overflow-y:auto`；e2e 增第 3 条「标题可见 + 按钮滚到底可点」。
   v3.5.200：手机长对白读不全——正文 30vh→42vh（框 52vh），被迫滚动的节点 27→6；矮屏横屏单独上限（框 56vh/正文 42vh/18px）此前对话框无上限长到 78vh、正文压到心条下面；打字机贴底自动跟随。
   v3.5.199：窄屏日期条被顶栏按钮压住 → ≤480px 下移；选项提示语绝对定位压住首个选项（320×480 点不动）→ 改正常流首项、选项层可滚；玩法浮层期间收起顶栏。
   v3.5.198：菜单浮层（存档/读档/设置/图鉴/关键词/CG/流程图/统计/历史）触控放大——关闭键 32×32→40×40、存档槽与历史按钮≥40 高、设置滑杆 16→40 高；e2e 新增「菜单浮层 ≥40×40 + 滚到底可点」断言。
   v3.5.197：窄高屏浮层规则改按 .game-layer 一族统一处理（横屏 844×390 此前漏 27 个层）；触控最小 40px 改 pointer:coarse 判定，gh-toggle 26x16→40x40。
   v3.5.196：窄屏触控目标统一 ≥40×40（锁盘 38x28→44x34，mg-skip 44 高），day-bar 允许两行不再截断“第 N 日 · 夜晚”；e2e 把「触点过小/文本被裁」也变成断言，并改用系统分配端口避免 41794 占用。
   v3.5.195：overflow e2e 增加纵向可点性判据；scentmem + 后日谈 postcard/timeline/triage/wall/proofread 六层在 320×480 不可点（1472/1214/1090/814/549/697px），卡片结构改为层顶对齐+卡片自滚。
   v3.5.194：窄高屏（max-height:600px）下 19 个玩法浮层（touch/astronomy/wind/rain/tealeaf/shadow/candle/foggy/chime/hourglass/compass/balance/pendulum/metronome/starchart/lens/tuning/astrolabe/mosaic）内容高 484~558px 溢出且 overflow visible，底部按钮在屏外；统一改顶对齐+overflow-y:auto。
   v3.5.193：修窄高屏（320×480）占卜浮层不可点——内容高 798px 溢出视口且不可滚动，抽牌堆/「解读」按钮在屏外；小高度时顶对齐+overflow-y:auto+压缩牌位（768 长边以下不动作）。
   v3.5.192：修一处真实可见的断句——学姐线 route_senior_1 的 loopText 第二行停在「这次，你没有去，
            半句台词没收尾、引号也不闭合，二周目读者会看到断掉的一句话。补全为「…她们那边。」，
            并加第 61 条契约：剧本每一行的「」必须成对（负例实测能抓）。剧情判定/节点数不变。
   v3.5.191：抖动模式可只挑关键路径——全路径首请求断连时，每次断连 curl 要等一轮超时，
            离线回归被拖到 78s；改为只断 /VERSION 与 engine 两条，仍能证明 000 被重试吸收，
            整轮降到 56s（响应头段的重试等待也并入 GAYME_HEADERS_SLEEP，默认 4s）。玩法零改动。
   v3.5.190：4b 的「200 但 0 字节」护栏终于有离线回归——假站点加 FAKE_EMPTY_ALWAYS（永不恢复的
            空体）与 FAKE_DROP_FIRST（每条路径首次断连），断言扩到 12 条：空体必须判失败、
            每条 000 必须被重试吸收。同时把重试间隔做成 GAYME_RETRY_SLEEP / GAYME_VERIFY_SLEEP
            （默认 3s / 5s 不变），离线回归设 0，整轮 181s 降到 78s。玩法零改动。
   v3.5.189：假站点补两种模式——FAKE_DROP_EVERY=N（每 N 个请求直接断连，curl 得 000，
            复现线上入口丢连接）、以及「端口无人监听」的离线模式；离线回归从 6 条断言扩到 10 条，
            抖动下必须仍 0 失败、离线时必须退出码 1。负例：GAYME_FETCH_ATTEMPTS=1 跑抖动
            得 5 条失败、退出码 1，证明这两条断言真能抓「重试被删」。玩法零改动。
   v3.5.188：假站点 harness 入库（tools/test-fixtures/fake_site.py + run_verify_offline.sh，
            npm run test:verify-release）——改自检脚本的 4b / 000 重试 / known 明细 / 404 判读，
            本地 2 秒跑完一整轮并断言，不必再等线上入口不抖。负例实测：把明细标题改回旧文案，
            harness 直接 FAIL 且退出码 1。玩法零改动。
   v3.5.187：自检汇总行加「已知告警明细」——known 的落点每轮都在换（v3.5.185 是 /文档索引.md，
            v3.5.186 是 /.github/workflows/test.yml），只打条数看不出「哪条在抖」，现在逐条
            K1/K2… 列出，跨轮比对入口质量有据可依。玩法零改动。
   v3.5.186：发版自检终于能在抖动的盒子上跑完一整轮——实测入口层会丢约一半连接
            （连发 /VERSION 得到 200,200,000,000,200，间隔 3s 也一样），3 次尝试在
            20 条请求下每轮固定留 1–2 条假失败。`get` 改为默认 4 次尝试（可用
            GAYME_FETCH_ATTEMPTS 覆盖）、单次 12s；首轮 24 通过 / 0 失败 / 2 known。
   v3.5.185：发版自检第 5 段区分「入口抖动」与「目录泄露」——站点在线（/VERSION 200）
            时，敏感路径拿不到状态码（000）改记 WARN(known)，不再算失败；站点离线时仍判失败，
            其它状态码（能被访问）照样判泄露。此前每轮固定留 2 条假失败，久了会麻痹。
   v3.5.184：发版自检的 404 检查不再拖死整轮——第 5 段 7 条敏感路径串行，原来每条最多
            3 次 × 15s 重试，入口抖一下总时长就冲到 300s+（v3.5.183 两次实测被 timeout 截断）。
            head_code 改为「2 次尝试 + 单次 8s、间隔 2s」：仍吸收一次瞬时 000，又能整轮跑完。
   v3.5.183：发版自检（tools/verify_release.sh）新增「产物逐字节核对」与入口层重试——
            手工核对的坑：远端落盘路径拼错、curl 拿 000 不落盘时 `cmp -s` 报非 0，而同一行
            `wc -c` 输出空串，容易被读成「一致」。现在 4b 段落对 main/engine/post/style/sw
            五个产物统一「200 + 非空 + cmp 0 + 两侧字节数」，取数函数对 000/空重试 3 次。
   v3.5.182：索引契约扩到「经验/」——上一轮把 docs/ 顶层纳入契约后，根目录 16 篇经验文件里还有
            3 篇（内存泄漏与 IntersectionObserver / 账号与云存档 / Fallback 镜像）从未被索引收录；
            本轮补齐并在同一条契约里加经验段：`经验/` 每个 .md 都要以真实链接进索引、索引里的经验
            链接不得断链。仅测试与文档，玩法零改动。
   v3.5.181：docs/ 下的文档必须进 文档索引.md——2026-12-11 前后几轮写完「当前开发进度 /
            下一步待实现 / 测试」后没回填索引，409 验证与 `部署待办-3.5.10到3.5.14.md` 也一直
            漏收；本轮补齐这 10 篇并新增第 60 条契约：docs/ 顶层每个 .md 都要以真实链接出现在
            索引里，索引与 README 的 docs 链接必须能在磁盘找到（断链/漏收直接红）。仅测试与文档。
   v3.5.180：把 1,639 行 / 22 条用例的 lazy-csp.e2e.mjs 拆成共享 harness（lazy-csp-helpers.mjs）
            + 4 个分区用例文件（load / gap / hedge / gamekit）+ 17 行入口 runner；旧命令
            `node tests/browser/lazy-csp.e2e.mjs` 与 `--test-name-pattern` 单跑方式保持不变，
            也可直接单跑各分区文件；新增第 59 条契约（合并读源码并锁 22 条用例不丢）。仅测试脚本、
            头注与版本号，玩法规则、剧本、判定与样式零改动。
   v3.5.179：同一 kind 的玩法浮层还挂着时，重复调用 createShell 不再叠出两层。旧层原本要等
            自己的 cleanup 才会停 60s 停留提醒 / 180s 自动跳过 / 快通计时器、移走说明栏并注销
            生命周期；上游若重复调用（或旧层没走清理）会出现两个同 id 的 .game-layer 叠在一起、
            生命周期计数多一份。现 createShell 开头先找同 kind 的旧层，调它挂载的 cleanup
            （__gkCleanup，幂等）收掉再建新层，并留一条 console.warn 便于排查；旧层之后迟到的
            finish()/cleanup() 因 cleaned 守卫全部无效。正常路径上游不会重复调用，行为不变。
            新增 lazy-csp 第 22 条回归用例与第 58 条契约；玩法规则、剧本、判定与样式不变。
   v3.5.178：构建脚本单独运行也保留资源指纹。单独跑 tools/build_bundles.py（不改版本号、只重建）
            时会把 index.html / sw.js 的 ?v=<版本>-<8位指纹> 重置成裸版本号，发布后可能命中
            immutable 旧缓存（反证重建已踩过两次，只能手工补跑 bump_version 恢复指纹）。现
            asset_fingerprint.py 拆出 apply_fingerprint() 与 --apply-only（只重算指纹不重建），
            build_bundles.py 结尾默认自动调用它；bump_version.py 发起的构建带
            GAYME_SKIP_FINGERPRINT=1，由 bump 结尾统一算一次，指纹口径与顺序不变。
            仅构建工具与头注，玩法与剧情不变。
   v3.5.177：玩法浮层退出后把焦点交还给新节点。结果面板点「继续」/未结算点「跳过这个玩法」/Esc
            时，按着的按钮与浮层一起被 cleanup 移除，activeElement 落回 body：读屏用户听不到下个
            节点正文，键盘焦点也从页面消失。现 gamekit 的 exitNode 跳完新节点后经宿主
            focusNodeContent 补位（仅在焦点悬空时接管，不抢顶栏等其它控件）：对话框可见立即交给
            #dialog-text（tabindex=0、aria-live，打字机结束撤 aria-busy 后随焦点朗读，空格/回车
            照旧推进）；对话框隐藏（选项/玩法层）先等节点自己的 rAF 落焦点，仍悬空再在选项区、
            玩法层、小游戏层找首个可见可操作元素兜底。新增 lazy-csp 第 21 条回归用例与第 56 条
            契约；玩法规则、剧本与判定不变。
   v3.5.176：试玩全量验收按画像自动重开入口类失败。线上盒子 / 隧道入口层间歇不可用时，
            playtest 的 page.goto 常 60s 超时，一轮 11 画像有一半没进页面、只能人工逐画像复跑。
            现把 goto 与引擎就绪两步的失败标成 navFailure，外层 runOne 对 navFailure 整画像
            重开（默认最多 2 次，PLAY_RETRIES 可调，0 关闭），每次重开打印 [play] 重试行、
            跑完汇总逐画像重开次数；进页后的卡住 / 控制台报错 / 断言失败不重试、照旧判红。
            整条用例上限统一放到 m30 给重开留时间；新增第 55 条契约；玩法与剧情不变。
   v3.5.175：玩法结果面板补读屏语义。结算后焦点落在「继续」按钮上，原来读屏只念「继续 按钮」，
            刚结算出的标题与说明听不到（结果面板原是无语义 div）。现 gamekit.js 的 showReading
            给面板 role="group"（外层玩法层已是 role="dialog"，不嵌套）、标题/正文各挂唯一 id
            并由面板 aria-labelledby / aria-describedby 关联，「继续」按钮再用 aria-describedby
            指向标题与正文；刻意不挂实时状态语义（动态插入的实时区初始内容常不播报，还会与
            焦点朗读重复）。新增 lazy-csp 第 20 条断言与第 54 条契约；玩法与剧情不变。
   v3.5.174：试玩的页面导航与引擎就绪等待上限收进 tests/browser/test-timeouts.mjs 的 PAGE_TIMEOUT
            （goto 60_000 / engineReady 30_000，数值不变），原来 60000 / 30000 直接写在 playtest
            调用处，线上盒子抖动要调 goto 时得翻调用处、也容易与 TEST_TIMEOUT 用例上限混改；
            新增第 53 条契约锁导入与引用，第 50 条（v3.5.164）同步改走常量。仅测试脚本与头注，
            玩法与剧情不变。
   v3.5.173：试玩回归的「等加载」诊断按节点记账。v3.5.172 线上验收受盒子抖动影响时日志只报
            「等加载 792 拍」，看不出卡在哪个节点、是几段等待、真实等了多久。现 playtest 记录
            loadingByNode / loadingOrder / loadingMsByNode / loadingRuns：[play] 行展开为
            「等加载 N 拍（M 段：node A 拍/Xs，…）」，卡住取证补「卡住时的等加载」一行
            （node / waited ms / ticks / pending）。仅改测试脚本与日志，玩法与剧情不变。
   v3.5.172：玩法结算后别再把「跳过这个玩法」和自动跳过留着。finish() 结果面板出现后，
            说明栏（含跳过按钮）原样挂在 DOM 上、60 秒停留提醒与 180 秒自动跳过计时器也没停：
            读结果时 60 秒后还会提示「点跳过可以继续」、3 分钟后弹出「已自动跳过这个玩法」并把
            结果面板直接关掉跳走（此时还带着 v3.5.168 的 resultNext，玩家没读完就被送出）。
            现 finish() 立即停掉 nudge / autoSkip / 快通计时器、收走说明栏，并把焦点移到结果面板
            「继续」按钮；Esc 仍按 resultNext 退出。新增 __GAME_KIT_TIMEOUTS__ 仅供 e2e 缩短
            60s/180s 验证，新增 lazy-csp 回归用例 + 第 51 条契约；玩法与剧情不变。
   v3.5.171：修 v3.5.170 线上首跑暴露的「过期对冲卡死」。3.5.170 的对冲成功只喊自己那个占位，
            可上一节点超时作废后发出的旧对冲常在新节点占位（如 d3_tarot）就位后才成功：
            旧占位已 settle 不再理，新占位等在旧 loadModule Promise 上永不 settle——模块明明
            已 loaded + 注册，界面却被收住（对话框 hidden）、浮层不开，lazy 与 sunan 两个画像
            在线上全量双双卡在 d3_tarot。现 loadModule 每轮载入建一道闸门 token.releaseGate，
            对冲成功时兑现当前令牌的闸门（任何等待者都放行），占位回到直接等 loadModule；
            新增 lazy-csp 第 19 条（过期对冲迟到成功 → 当前占位 50ms 内开层）+ 第 49 条契约更新；
            反证撤修复即挂；玩法与剧情不变。
   v3.5.170：慢到慢提示那一刻（默认 8 秒）还没回来，别干等 45 秒再跳过整段玩法。
            v3.5.168 线上全量首次跑时 sunan_web 的 nature.js 挂住 >45s，看护链只能跳过
            constellation——那段玩法对玩家就是丢了。现 lazy-loader 在慢提示回调里同时
            并行发一条换 URL（retry=N）的「对冲请求」，与原请求赛跑：对冲先回来就照常开层
            （__GAME_LAZY__.hedged 记发出 / 成功 / 按模块）；对冲失败不报错不记失败，
            原请求与 45 秒看护链照旧；对冲序号 = 作废基数 + 重试档数 + 对冲序号，不与正常
            重试的 retry=1/2 撞键。新增 lazy-csp 回归用例 + 第 49 条契约；玩法与剧情不变。
   v3.5.169：一个玩法包挂死一次，整个模块不能跟着报废一整局。v3.5.168 线上全量首次跑时
            sunan_web 的 nature.js 挂住 >45s，看护链按设计跳过 constellation 让玩家继续；但那条
            import 既不 resolve 也不 reject，loadPromises 里永远留着它——之后再进同模块玩法节点
            （星图 / 风筝 / 萤火……）拿到的仍是这条永挂 Promise，只能再等 45 秒再被跳过。
            现 lazy-loader 超时跳过时作废这次载入：旧循环令牌 cancelled 不再后台重试；摘掉缓存项
            （只清自己那一条，旧请求晚到 reject 不误删新一轮）；hungRetries[name]+1，下次 import
            从 retry=N 号 URL 起跳（同 URL 再 import 只会并回那条挂住的旧请求，必须换 URL）。
            新增 lazy-csp 回归用例 + 第 48 条契约；正常首次载入 URL 与此前一致，玩法与剧情不变。
   v3.5.168：结果面板还开着时的退出出口不再丢分支。finish() 传进来的 matched.next 有时与
            节点默认 next 不同（剧本里有 18 处，玩法侧如 d4_puzzle / d5_perfume / d7_echoloc /
            d15_flag / afterword_proofread 的成功失败分支）；可结果面板上按 Esc、点到还挂着的
            「跳过这个玩法」、或停留过久自动收尾，原来一律 jumpNext(nodeId, undefined) 走默认
            next，刚匹配到的分支被丢掉。现 gamekit.js 的 createShell 统一走 exitNode()：
            结算过（resultSettled）就按 resultNext 跳，没结算才按默认 next；五处出口同一口径。
            新增 lazy-csp 回归用例 + 第 47 条契约；玩法与剧情不变。
   v3.5.167：玩法包慢时，加载间隙别只给一片空屏。v3.5.162 占位期把对话框藏了之后，包没回来
            那几秒屏幕上没有对白也没有浮层（弱网 / 连接半死时能持续数秒），直到 8 秒慢提示才有
            一句话，玩家分不清在等还是卡住。现 lazy-loader 占位超过 300ms 就挂一条「玩法准备中…」
            提示条（role=status、不挡点击、不算互动层）：包回来 / 超时 / 失败收尾即收，
            返回标题 / 读档换节点 / 重开则由看门狗按 nodeChangedSince 收走。新增第 46 条契约
            与 lazy-csp 回归用例；玩法与剧情不变。
   v3.5.166：8 秒看护提示只该给「还在等这个节点」的人看。旧 slowTimer 只看 settled：
            玩家进了玩法节点后等得不耐烦，返回标题（currentNode=null）或读档换到别的节点，
            8 秒一到标题页 / 新节点上照样弹出「玩法资源正在加载，网络慢时会多等一会儿」
            （探针实测标题页 inGame=false 时仍收到）。现 slowTimer 也走 nodeChangedSince
            （currentNode + nodeEnterSeq 两道判定），节点已换走就闭嘴；超时兜底原本就有同样守卫。
            新增第 45 条契约与回归用例；玩法与剧情不变。
   v3.5.165：玩法包没回来时读档到同一节点，会叠出两个浮层。只比 state.currentNode 不够——
            读档 restoring 回同一节点时 currentNode 当然还是它，上一次占位以为「没换走」
            照样开层，新一次进入也开一次（实测两个 dreamweave-layer）。现引擎每真进一次节点
            把 state.nodeEnterSeq +1，占位进入时记下序号，序号变了也算已换走（记 staleOpens）。
            新增第 44 条契约与回归用例；玩法与剧情不变。
   v3.5.164：试玩回归里一条画像失败不能把后面整批吞掉，也不能把 browser 留在那儿。
            3.5.163 线上全量：careful 在 page.goto 等「load」上偶发 30 秒超时 → Promise.all 立刻
            reject → 测试抛错跳过 browser.close() → node 进程吊到外层 timeout 才被杀，后面的
            sunan / sunan_web / xiazhi_rev 根本没跑。现每批 allSettled 收集失败（batchFailures）
            让其余批次照跑，browser.close() 进 finally，结尾统一断言；goto 改为只等
            domcontentloaded（60 秒），引擎就绪等待放宽到 30 秒。新增第 43 条契约。
            只改测试脚本，产品代码与游戏行为零改动。
   v3.5.163：补上「节点已换走」判定漏掉的返回标题：返回标题时 currentNode 是 null，
            3.5.162 的 `!!current && current !== nodeId` 把 null 当成「没变」，包回来后会在
            标题页上开出一个 dreamweave-layer。现只要引擎状态在就严格比对 currentNode；
            节点已换走时不再动对话框（新节点/标题页已自己设好显隐），只记 staleOpens。
   v3.5.162：玩法包没回来时，点对白会把玩法节点点过去。通用玩法分发不隐藏对话框
            （隐藏本来是 createShell 干的），占位 handler 接管的那几秒对话框还停在上一节点的
            文字上；玩家再点一下就走 advance() → gotoNode(node.next)，整个玩法被静默跳过
            （实测 d2_dreamweave 点成 d3_tarot），包回来后又照旧 nodeId 开浮层，
            dreamweave-layer 叠在 tarot-layer 上。现占位期先藏对话框并挂 pendingInteraction，
            包回来时若节点已换走则放弃开层并记进 staleOpens；新增第 41 条契约与 lazy-csp 回归用例。
   v3.5.161：卡在玩法节点先分清「在加载」还是「真卡死」。3.5.160 线上全量回归里 sunan
            卡在 d3_rubbing：26 秒、浮层 0、对白 0、控制台 0 错误；同批 sunan_web 同一节点
            正常开浮层 85 次。玩法节点既不建浮层也不出对白，玩法包没回来时屏幕本来就是空的，
            被「连续 11 步无进展」判成死循环。lazy-loader 现暴露 __GAME_LAZY__.pending()，
            试玩 pending 非空即按「等加载」计（上限 50 秒），卡住时另打加载与界面两条取证行。
            新增第 40 条契约。只改加载观测与试玩判定，游戏行为与剧情不变。
   v3.5.160：试玩回归失败要自己收尾并留证。2026-12-15 线上全量回归里，careful/explore
            批次有一个选项被 constellation 浮层截住，报错只有 locator 超时，查不出是哪一层；
            且失败后 context 没关，node 进程吊住不退出。现 runOne 在 finally 里走 close-guard
            （只关上下文，browser 共用），选项点击失败先取证（当前节点 / elementFromPoint 命中
            元素 / 仍挂着的 .game-layer 列表）再抛。新增第 39 条契约。只改测试，游戏行为不变。
   v3.5.159：标题包加载指标进试玩日志。[play] 行新增「标题加载 N 次（失败 F 超时 T）」，
            读 __BOOT_LOAD__（v3.5.157 引入）；此前它挂住时玩家连标题页都进不去，而整局
            试玩照跑，事后完全看不出这一局重试过。只记录不判红，正常局面恒为 1/0/0。
            新增第 38 条契约。只改测试与日志，游戏行为与剧情不变。
   v3.5.158：测试基建收尾护栏（tests/browser/close-guard.mjs）。v3.5.157 用 Firefox 跑
            title-prefetch 时，「503」用例断言失败 → context.close() 没执行 → 下一条「挂住」
            用例里那条永不 fulfill 的 route 一直悬着，Playwright 让进程吊了 20 多分钟。现统一：
            收尾先 unrouteAll({ behavior: "ignoreErrors" }) 摘路由、再给 close 加 5 秒死线；
            title-prefetch 九条用例改走 withPage、lazy-csp 的 withApp 同口径，都挂在 finally 里；
            新增第 37 条契约禁止用例自己 launch/close。只改测试，游戏行为与剧情不变。
   v3.5.157：标题包（title.bundle）补退避重试与看护（boot-title.js）。它是加载链第一包：
            原来一次失败只 flash 一句「请刷新后重试」，挂住时点击后永远停在「正在展开
            信笺…」。现 300/900ms 退避 + retry=N，8 秒提示、单次 20 秒、整体 45 秒收手，
            失败清单例让再点能重来；__BOOT_LOAD__ 记 attempts/failures/timeouts。
   v3.5.156：试玩日志补剧本/脚本指标。三轮容错改动后，线上是否触发过超时不该再靠
            「感觉没卡」判断——每画像结束时读 __STORY_LOAD__（attempts/failures/timeouts）
            与 __SCRIPT_LOAD__.timeouts，一并打进 [play] 行。只改测试与日志，产品未动。
   v3.5.155：标题壳脚本也补看护（engine-title.js）。这一版 engine.js 只同步 changelog：
            engine/post/fflate 挂住时标题页原来停在「正在展开信笺…」不动，现在 8 秒提示、
            单次 20 秒、整体 45 秒收手，失败文案改成「点一次重试」。
   v3.5.154：剧本包补看护。重试只接得住 reject——请求挂着不返回时 script 既不 onload
            也不 onerror，loadStory 停在第一次 await：玩家点「开始新游戏」什么都不发生，
            没提示也没第二次尝试。现与玩法 chunk 同一口径：8 秒先提示「剧本资源正在加载」，
            单次最多 20 秒、整体 45 秒收手；超时按失败处理并摘掉 script（迟到的模块不
            再算成功），仍走 300/900ms 重试，`__STORY_LOAD__.timeouts` 记次数。
            三个值可用 window.__STORY_TIMEOUTS__ 覆盖（测试压到毫秒级）。
   v3.5.153：开局脚本加载全线补退避重试。剧本包（95KB，整局最要紧的一包）原来一次 503
            就只弹「剧本加载失败，请检查网络后重试」，玩家得自己再点一次按钮；标题壳的
            engine/post/fflate 三个脚本更是一次失败就 reject。现在统一 300/900ms 退避两次、
            重试带 retry=N 绕开失败缓存条目，剧本全部失败后清掉 promise 让「再点一次」能重来，
            提示改成「请检查网络后点一次继续」；__STORY_LOAD__/__SCRIPT_LOAD__ 暴露 attempts
            与 failures，线上偶发失败可核对。剧情、判定、节点数不变。
   v3.5.152：玩法 chunk「挂着不返回」也要有出路。v3.5.150 的重试只处理“请求失败”，
            遇到连接半死/代理吞包时 Promise 既不 resolve 也不 reject，占位 handler
            什么都不做——浮层不开、无提示、节点不推进，玩家面对空屏，与之前那个
            卡死点表现一致。现加两个看护：8 秒未回来先提示「正在加载」，
            45 秒仍无音讯按失败处理、走同一条跳过路径并记 timeout；
            超时后再回来的模块不再开浮层（玩家已在下一节点）。
   v3.5.151：玩法 chunk 的失败与重试变成可读数据。v3.5.150 加了重试与跳过，
            但线上是否真的发生过 503 只能靠“试玩卡住”倒推——这次把每次最终失败
            记进 __GAME_LAZY__.failures（模块、节点、原因、是否跳过、重试次数），
            重试次数记进 retried；playtest 每个画像结尾输出「chunk失败 N 重试 M」，
            线上偶发失败第一次有了可核对的数字。不判红，只记录。
   v3.5.150：玩法 chunk 加载失败不再把玩家卡死。线上静态托管偶发 503（实测
            /js/games/imagery.js 一次 503、随即 200），而 lazy-loader 原来一次失败
            只 flashHint 一句、不重试也不推进：浮层没打开、节点推不动，玩家会永远
            停在那个玩法节点（线上整局试玩实测卡在 d3_spectrum）。
            现在退避重试两次（retry=N 绕开失败缓存条目），CSP 拦截不重试；
            仍失败则按节点 next 跳过这一小段并提示「已跳过这一小段」。
            GameKit 外露 jumpNext，和「跳过这个玩法」走同一条推进；lazy-csp 补
            偶发 503 与持续失败两条 e2e。剧情、判定、节点数不变。
   v3.5.149：跨内核启动参数收口。Firefox 可执行文件回退顺序（GAYME_FIREFOX → Playwright
            期望路径 → 两个缓存根 → 任意 firefox-*）原本在 engine/graph/lazy-csp/title-prefetch
            各抄一份，playtest 一直没抄，还把 Chromium 的 --no-sandbox 传给 Firefox——
            `BROWSER=firefox npm run test:play` 这条写进用法注释的入口实际跑不起来。
            现统一收进 tests/browser/browser-paths.mjs 的 browserLaunchOptions()，五处共用；
            consistency 第 28 条禁止再抄副本/再传 Chromium 参数。只改测试基建，不涉产品。
   v3.5.148：跨内核回归并硬化全图走查门禁。Firefox 三套件全过：graph 637 节点 0 坏节点、
            lazy-csp 3/3、title-prefetch 5/5。graph 标题原写死「441 节点」、断言只要求
            >400，删 200 个节点也能过；标题去掉数字，MIN_NODES=637 锁当前基线，
            consistency 第 27 条防退回。只改测试/文档，不涉产品、剧情、判定。
   v3.5.147：结局浮层观察项核清。全量回归里 fast 的 echo/dream「未自动收尾」只是
            快通兜底的触发记录，skipMinigame 当时已收掉；用旧版补断言实测 fast 结局
            时 layerNames 为空，不存在残留。本轮不新增 showEnding 清理，只把日志改为
            「快通兜底浮层（已收尾）」并在每画像断言结局无残留浮层；consistency 第 26
            条锁住断言与日志语义。剧情/判定/节点数不变。
   v3.5.146：持久化 e2e 推进等待事件化。advance() 原来每个节点固定等 260ms，95 个推进节点
            约 25s；改成第一次点击跳过打字后等 isTyping=false、第二次点击推进后等 currentNode
            真正变化，仍保留两次真实 DOM 点击。test:persistence 55s→24.8s（8/8），新增
            consistency 第 25 条契约禁止退回固定 260ms 盲等；剧情/判定/节点数不变。
   v3.5.145：诗雨 BAD 结局补完。原链 sy_11_bad（空课桌）→ sy_12_bad（抽屉稿纸）→ sy_ending_bad
            只有三十五字总结，最终选择之后情绪落得太快。补两拍实地痕迹：旧书摊主记得她、
            说她买走外婆集子时讲过「以后还来」；图书馆靠窗空桌留着指甲划痕，抽屉里那页
            仍没有署名。结局收在她带走的那本集子上。不加分支、不改落点；诗雨 7,656→7,891 字，
            仍 101 节点 / 8,000 内，全图 637 节点 / 979 边，新增第 30 条契约。
   v3.5.144：浏览器用例上限收口。41 处 test() 的 timeout 原本直接写 60s/90s/120s/150s/180s/
            240s/300s/600s/900s，改一次全局上限要逐个找；抽 tests/browser/test-timeouts.mjs，
            按分钟命名九档，26 个 e2e 统一引用。只改用例上限，页面内 waitForFunction 的毫秒
            等待不动；新增 consistency 契约，禁止 test() 再写死数字（测试 121→122）。不涉
            剧情、判定、节点数。
   v3.5.143：浏览器测试路径收口。26 个 e2e 各自硬编码 chromium-1169 / 只读 CHROME_PATH，Playwright
            revision 一换就整批报 “Executable not found”；抽 tests/browser/browser-paths.mjs，按
            PLAYWRIGHT_BROWSERS_PATH 下 chromium-<数字> 从新到旧找真实 chrome，坏路径不采、找不到
            不伪造。PWA 安装性改用持久化 user-data 目录，避免匿名上下文稳定返回 in-incognito。
            新增路径契约 1 条（120→121）；不涉剧情、判定、节点数。
   v3.5.142：试玩补诗雨 BAD 画像。shiyu_bad 此前只有 story-graph 的静态可达断言，lazy 走
            NORMAL、reverse 走 GOOD，没有一条画像把「也许她真的该消失一次」真点下去；
            新画像走诗雨线、最终三选一取消失，整局真实点击 sy_10_bad → sy4_bad_gate →
            sy_11_bad → shiyu_bad（372 步 / 54.0s / 0 报错）。consistency 新契约锁画像清单、
            选消失标记、两个必经节点与结局落点。剧情、判定、节点数均未变；测试 119→120。
   v3.5.141：断链审计补三条非 next 命名的结果边——`scentRecall.acknowledgedNext` /
            `skipNext`、`timecapsule.deliverAt`。旧白名单只查 next/then/else，这三条若
            拼错会被静默丢掉；现在审计从 974 条扫到 977 条。thresholds/interpretations/
            recipes 里的 next 由通用递归覆盖，不再单列。story-graph 新增第 29 条契约，
            合成样本先红、真实扫描边数不得低于 977。原 v3.5.140 编号被远端文档轮占用，
            本轮顺延为 v3.5.141；剧情、判定、节点数均未变。
   v3.5.140：文档与门禁回填，不改剧情与判定。README/HANDOFF 修正「未部署」与实际
            3.5.139 已上线的偏差，测试计数 95→118、画像 5→10、节点 441→635 同步；
            save-compat 在无 Chromium 的环境显式跳过 4 条旧档用例（此前假红），
            CI/盒子仍真实执行；备用站 fallback 的版本核对写进发版流程。
   v3.5.139：锁真结局入口口径。v3.3.22 changelog 的「仅 loopCount≥3 可达」是当时的
            历史路径；现在标题按钮 updateTrueEndAccess 与 trueend 动作都只认三线 GOOD，
            不读 loopCount。新增契约：两段代码只认 hasAllGoodEndings、不出现 loopCount；
            旧 changelog 原文保留作历史说明，不再当入口条件。
   v3.5.138：苏念 web 支第 8 日补「截止了」。第 6 日选「先别交」时，省展截止是当天
            下午五点半；第 8 日天台原只写「报名表还在桌上」，玩家不懂她为什么还在问
            「交原件」和「系办几点下班」。补四个字（顿号+截止了），苏念 7,995→7,999 字，
            仍 90 节点、落点不变。story-graph 新契约锁 web 支正文与门 else。
   v3.5.137：补苏念第 11 日开场的松手/按住物证。原句「不管前面怎么走，她今天都把它带来了」
            把两支抹平：松手支的画一直在画架上，按住支从第 8 日封筒后没再打开。改为「松手
            那回她今早卷进去；按住那回，那天起就没再打开」，整句仍 89 字；苏念仍 90 节点 /
            7,995 字，落点与节点数不变。story-graph 新契约锁两句物证与 sn4_gate_a 的 sn_loose。
   v3.5.136：补苏念第 3 章的提交回响。sn_track 直到第 4 章才被读——选「先别交」的玩家，
            第 8 日天台仍听到同一段「复审要交原件」，像她从没做过那个选择。在 sn3_open_0 与
            sn3_open_0b 之间加纯判定门 sn3_open_0_track：expo 给「回执折成小方块躺在铁盒里」，
            web 给「报名表还在桌上」，两句都接回原反应；为守 8,000 上沿，同章收掉公告栏海报
            一句（−33），苏念 87→90 节点 / 8,000→7,995 字，全图 632→635 节点、边 970→974。
            条件门 21→22，story-graph 与 conditional.e2e 同步到 44 条分支。
   v3.5.135：修 v3.5.134 的一处路径漏洞。诗雨的 GOOD 路径不能选「我替你交」（+2，会走 NORMAL），
            只能选「你自己签」，而它原来只有 +1——GOOD 结局最多 9 / 10。把「自己签」补到 +2，
            两条分支同分，正确选择不再被好感惩罚；新增第 113 条契约按推荐路径逐项求和，
            并锁住「替交 / 自己签」同为 2。
   v3.5.134：把好感经济补满 10 分。三线关键选择原先最多只给诗雨 7 / 夏织 3 / 苏念 2，
            结局屏出现「♥ 夏织 · 心动 3 / 10」，等于 GOOD 结局还在说「你没走对」。
            按「每一步都在意她」重排：诗雨 A read +3 / B write 2 / C me 2 / GOOD 3；
            夏织 A treat +3 / B 自己签 +2 / C 替补 +2 / GOOD 3；苏念 A read +3 / B 交件 +3 / C 松手 +4。
            每条线关键选择的最大值正好 10，不动结局判定；结局屏与心跳条同时截断溢出值。
            consistency 第 112 条锁三线关键选择上限 = 10 与两处 Math.min。
   v3.5.133：清掉 9 笔只写不读的死 flag。flag_shiyu_secret / flag_shiyu_grandma / flag_xiazhi_family /
            flag_sunian_block / flag_sunian_brother / flag_parents_reopened / flag_xiazhi_injury（两处写） /
            flag_loop_note / flag_loop_signature，全库既没有 if.flag，也没有 engine/panels 读取。
            删掉 8 个 set 块；consistency 第 111 条改为「每个 set 键的出现次数必须大于写入次数」，
            以后新写的键没有读取方会直接红。
   v3.5.132：结局屏补一条心动小结。三线普通结局按 ending.id 前缀取对应女主的 affection，
            显示「♥ 诗雨 · 心动 N / 10」；真结局、后日谈、学姐线不显示。只读既有数值，不改判定。
   v3.5.131：断链审计再扩两类边。moodJump / scoreJump 是「结果 → 节点」直接映射，
            值本身就是节点 id，没有 next 包一层；不扫就会漏掉心情与分数分流的拼错。
            扫描从 954 条增到 970 条，仍 0 断链；测试合成样本断言四类断链都能抓到。
   v3.5.130：补断链审计。edgesOf 只把「目标存在的字符串」算边，拼错的 next 会被静默丢掉——
            节点仍可达、审计仍 0 孤儿，运行时却推不动。story-graph-lib 新增 danglingEdges，
            只扫结构上确定是边的 next / then / else（选项、信件、玩法结果里的同名键都算），
            audit --strict 有断链即 exit 1；测试先造合成剧本确认探测器会红，再扫真实 954 条边（0 断链）。
   v3.5.129：把 add 的守卫落到运行时的 applyAdd。静态契约只能扫剧本，旧存档或外部脚本
            仍可能把字符串塞进来；现在逐项校验增量，非数字跳过并告警（同一路径只告一次），
            旧值不是数字时按 0 起算，顺手把 "0good" 一类坏值救回可继续累加。
   v3.5.128：给 add 上类型守卫。add 只做数值累加（affection 等），分支判定一律 set / next；
            v3.5.127 删掉的 flag 就是因为 add 写字符串拼出 "0good"。consistency 第 109 条
            用花括号配对抽出全部 226 个 add 块，断言里面没有引号值、也没有空 add。
   v3.5.127：清掉两笔死变量。诗雨最终三选一与夏织最终三选一原先还往 state 里写
            flag_sy_route / flag_xz_route，值用 add 写字符串（undefined + "good" 会拼成 "0good"），
            而全库没有任何读取方——结局完全由 next 与 xz_final 决定。删掉 6 处写入，
            consistency 第 108 条锁死键名不得回来。
   v3.5.125：试玩补「夏织逆选」画像（xiazhi_rev）：三处两选项取后一项（练完这组 train / 自己签 her /
            报替补 bench），最终三选一取 GOOD。一次整局覆盖 xz2_open、xz3_if、xz4_if、xz11_care 四门的
            else 支，并经 xz_minigame、xz_11_good_train 落 xiazhi_good（362 步 / 84 跳过 / 0 报错）。
            三条线（诗雨 / 夏织 / 苏念）的 then 与 else 至此全部有真人整局覆盖。
   v3.5.124：试玩再补两条苏念画像。sunan 走「只看画 leave / 不交材料 web / 先按住 hold」并落 BAD
            （sn4_gate_a 的 then 支 → sn4_hold_end）；sunan_web 同前两项但 C 取「松手」（loose），
            经 sn4_gate_b 的 web 支 → sn4_wall 落 NORMAL。苏念三条 else 支与挂墙 NORMAL 首次被真人整局走到。
            九画像 5+4 分批全过（快通 41、0 报错、约 4.5 分钟），`npm test` 106/106。
   v3.5.123：试玩再加「逆选」画像（reverse）：走诗雨线，中段两选项一律取后一项（不翻稿纸 / 先填表 /
            自己签名），最终三选一取第一项 GOOD。一次整局把 sy2_if、sy3_1_gate、sy3_2_gate、sy3_3_gate、
            sy4_gate 五个门的 else 支全走一遍（此前默认画像只走 then 支），落点 shiyu_good
            （375 步 / 85 个玩法跳过 / 12 个选择 / 0 报错），并断言 syWait / syStudy / syHer 三条标记。
   v3.5.122：试玩画像补夏织线（PERSONA=xiazhi）。此前五画像没有一条走夏织线，第 5 日「先停下，去医务室」
            （xz_care=treat）这条 else 支从 v3.5.78 写出来到 v3.5.121 修好，从没被真人点过一次；新画像整局
            真实点击到 xiazhi_good（360 步 / 84 个玩法跳过 / 12 个选择 / 0 控制台错误），并断言必须进夏织线
            且走 treat 支。并行策略改为最多 5 条一批：六条同跑会把 fast 的 80ms 快通定时器饿死
            （fastAuto 39→0、兜底 85），分批后恢复 37。
   v3.5.121：修 21 个条件门的 else 支全部失效。v3.5.78 起，剧本把 then/else 写在 `node.if` 里面，
            引擎却只读 `node.else`（恒为 undefined）——玩家一走到「另一条分支」就卡死在门节点：对话框空白、
            点击无反应、控制台也不报错。改为从 if 内读取并保留节点级回退，缺分支时打 warning。静态可达性
            审计里两条边都在，看不出来；是夏织线结局 e2e 第一次点 GOOD 时暴露（卡在 xz4_if）。同轮补条件门
            运行时 e2e（21 门 × then/else = 42 条分支逐条真实走）与夏织三结局 e2e（GOOD/NORMAL/BAD 各点到
            结局屏与 Saves 登记）；五画像试玩五条全部到达结局、0 控制台错误。
   v3.5.120：剧情图可达性审计器（tools/audit-story-graph.mjs + tools/story-graph-lib.mjs）。口径改成
            「任意层级里字符串值等于节点 id 即算边」，覆盖 next/then/else、选项、信件、scoreJump/moodJump、
            thresholds/interpretations/recipes。此前两版审计器漏边，把 common 第 3–5 日（527 节点）与 13 个
            玩法结果态节点误报成孤儿，还据此写进 README「引擎不按结果分流」——结论是错的，本版纠正并
            补 tests 第 22 条守卫：不可达节点必须正好是已知的 8 个夏织第 5 日节点（315 字）。
   v3.5.119：夏织 BAD 结局链接回医院两访。第 28 日消息之后原本直接进结局，`xz_13_bad_b`（两次探视、转院签字、
            没拆封的护踝、旧钉鞋、最后那条消息）整段没人看得到，结尾「把那双钉鞋放到最上层」因此没有前身。
            现在 `xz_13_bad → xz_13_bad_b → xz_ending_bad`：两访落在第 31 日傍晚、结局同夜，不再出现同日探视两次。
            夏织线 90→91 节点、7,890→7,989 字（同线未加新写，只接回已写内容并压到 112 字）；另删 `xz4_1`
            「缠得比第 5 日那天整齐」——第 5 日正文没有肌贴，这句在回指玩家没见过的场景。
   v3.5.118：自由回信的否定作用域从「关键词前 1–2 字」扩到「整个子句」，按否定词个数奇偶判定。
            旧写法只看 2 字：「不想现在就走」（「不」距「走」5 字）被判成想走，「我没说不想留下」
            （两个否定词跨 5 字）被判成不想留。现在同一子句内（标点/空白止步、最长回看 8 字，
            转折并列词与「了 / 过」截断）否定词奇数算否定、偶数算双重否定；「并非 / 绝非」单计一次，
            「不管 / 不仅 / 不但」里的「不」不算否定，关键词紧跟「不了 / 不动 / 不开 / 不下去」
            按后缀否定跳过。`senior_12.留下` 补「别走」「不要走」两个正面落点（改写见
            docs/20261212-0059-否定词作用域边界表-v3.5.118-Doubao.md，14 句边界表先定语义再改代码）。
   v3.5.117：自由回信判定补两道口（`Saves.rankReplies`，7 封自由信 + 3 封收件箱共用）。① 双重否定：
            「不是不想走」里的「走」被「不想」挡住、整体却是肯定；否定词前紧接「不是 / 并非 /
            绝非 / 未尝」时翻回肯定计命中（「要不是」是条件句，不翻）。② 屏蔽词 `avoid`：关键词
            落在短语内部不算命中——「这些年我一直站在走廊上等你」里的「走」不再把信判成「自由」；
            只跳过那一次出现、不排除整个分支，「想走但还在走廊上」仍能命中。配置只加在四条带单字
            「走」的分支（d2_noon brave、true_break_4 勇敢、senior_12 自由、afterword_reply release）。
   v3.5.116：学姐线 e2e 补最后两条没点过的路径。① 不写信支——最后一夜选「什么都不做，陪你坐到
            天亮」走 senior_11c，跳过 senior_12 自由信直接进 senior_14 → senior_ending；断言
            `Saves.getLetter("senior_letter_free")` 为空、cg_senior_shadow 与 senior_shadow 照常
            落地、loopCount 1→2 且不解锁 true_end。② 四个普通分支 senior_4b（陪她坐）/ senior_4c
            （来看你）/ senior_9a（画窗）/ senior_9b（画路）各直接落一次，确认都汇回 senior_5 或
            senior_10——它们没有独立结局，价值全在 next 不能写断。只改测试，产品代码零改动。
   v3.5.115：学姐线补上运行时 e2e（`npm run test:senior`）。senior_* 是最后一条只有 story-graph 静态可达
            断言、没有任何真实 DOM 交互的内容链（24 节点）。三条用例：① 入口契约——`d5_route_check` 的
            隐藏项要求 loopCount≥1 且 true_unbroken 已解锁，缺一条不出现；模拟 true_end 清零 loopCount 后，
            即使 true_unbroken 仍在结局表里隐藏项也必须消失（这正是打完真结局回第 5 日看不到旧校舍灯的原因）；
            ② 全链路——真实点击隐藏项进旧校舍 → 替她走完 / 留白 / 去合成那封信三轮选择 → 自由信「看见」
            → cg_senior_shadow 与 senior_shadow 结局屏，并核对 SIDE ENDING 收尾时 loopCount 会 +1；
            ③ 自由信三条 matchings（留下 / 自由 / 看见）+ defaultReply 各走一遍。真实点击下入口门槛与
            循环计数均成立，未改判定逻辑。
   v3.5.114：后日谈补上全链路 e2e（`npm run test:afterword`）。此前 afterword 只有 story-graph 的静态
            可达断言：入口按钮、5 个玩法（明信片 / 时间线 / 回信分拣 / 留言墙 / 校刊校对）、2 封自由信、
            afterword 结局都没有真实 DOM 交互跑过。新增两条用例：① 未解锁 true_end 时入口隐藏且动作被拒 →
            解锁后回标题按钮出现 → 真实点击进入 → 按正确配置点完 5 个玩法 → 两封自由信各回一句 → 结局屏，
            并核对 4 份玩法记录（timeline / triage / wall / proofread）与 cg_festival 真的写入；② 两封自由信
            的三条 matchings + defaultReply 各回一次，锁住关键词表与 free 信路由（含命中数排序）。
            走查时撞出一处内容缺口：postcard / timeline 此前走通用分发，玩法层直接盖住对话框，两段引导文字
            从未显示；改为与 triage 一致，先读完节点文本再开玩法。
   v3.5.113：收件箱自由回复与 letter 节点统一走 `Saves.rankReplies`。v3.5.112 只改了 `showLetter`，
            收件箱三封自由回复（`d2_noon` / `sy_5` / `xz_6` 的 `inbox.matchings`，在 `ui/panels.js`）
            仍是「谁先配到谁赢」——同一句话在两处会判成不同分支。共用函数同时加否定词护栏：
            「不能跑」「写不下去」「没有戏」里的关键词不算命中，避免受伤 / 退缩的信被判成「继续跑」；
            关键词自身以否定词开头（不用 / 别停 / 没关系 / 不走）仍按原语义计数。关键词也做了收口：
            `xz_6` 歇养支补「不能跑」「没戏」，`sy_5` 写下去支去掉泛词「下去」、休息支补「写不下去」
            /「写不动」/「睡一觉」，`d2_noon` 冷静支补「别走」，后日谈回信写作支补「写下去」，回信角
            留下支去掉泛词「可以」、补「慢慢」。新增 defects e2e 两条真实回复（别急着走 → 停；不能跑 →
            歇养）与 story-graph 第 18 条契约。
   v3.5.112：真结局自由回信不再「谁先配到谁赢」。旧逻辑 `matchings.filter(...)[0]` 按配置顺序取第一个
            命中的分支，玩家写「我想写下那年春天」先撞上「写下」就被判成「勇敢」，回信却说「你写的第一个字
            是敢」；`defaultReply` 也几乎碰不到。现在按命中关键词个数排序、同分才按配置顺序。同时把
            `true_break_5a` / `true_break_5c` 的开头改成不假定玩家具体写了哪个字（「我把你的信读成了这个字」
            /「你的信里有想念」）。新增真结局全程 e2e：`true_end_entry → true_break_ending` 四条回信分支
            各走一遍，并验空输入拦截、200 字上限、true_end 后 loopCount 归零。
   v3.5.111：修真结局隐藏选项「樱花信」的解锁链。一是 `loopChoice` 的循环门槛写成
            `state.loopCount >= (extra.minLoop || 1)`，`minLoop: 0` 会被 `||` 吞成 1；改用 `??`。
            二是 `true_choice` 的隐藏项要求 `loopCount≥1`，可 `showEnding()` 在 `true_end` 时把
            `loopCount` 清零——打完真结局再进真结局，钥匙明明在手里却永远看不到那一项；改为只看
            `requires_compose: "樱花信"`（合成本身才是钥匙，`minLoop: 0`）。三是选择项只在节点渲染时
            生成一次，玩家在 `true_choice` 现场打开关键词面板合成樱花信，关掉浮层也看不到新选项、只能
            退出重进；现在合成成功后 `panels` 广播 `gayme:compose`，`closeOverlay` 里重绘当前选择。
            新增 `tests/browser/true-end.e2e.mjs`（真实点击合成链 → 关闭浮层 → 4 个选项 → 进
            `true_break_loop`）；标题页「真结局」按钮仍只校验三线 GOOD（不合成即走设计好的
            LOOP 结局「未 破 环」，不是漏判）。
   v3.5.110：修夏织第 5 日「冲一组」小游戏在 treat 支的成立性——A 选择「先停下，去医务室」后，校医刚按出
            骨膜水肿、她左脚还泡在冰桶里，紧接着 `xz_minigame` 却照旧让她冲一组，等于当场违背自己刚拿到的诊断。
            新增 `xz_mg_gate`（读 `xz_care`，train→原小游戏，treat→`xz_minigame_treat`）：她把手里的秒表收走
            「一下都没按」，让「我」跑一组、她坐在看台最下面一级按表，「不用跑快，让我听听落地——我的脚现在发不出
            那个声」；`xz_after_minigame_treat` 收尾「第三步塌了」「节奏还在——不在我脚上，在我耳朵里」。train 支
            一字未动。夏织 87→90 节点、7,644→7,890 字；GOOD8/NORMAL8/BAD8 落点不变。
   v3.5.109：夏织 NORMAL 支静养期补一个守承诺的夜晚。`xz_11_normal`（第 21 日老陈又给两周）到 `xz_12_normal`
            （第 35 日全国赛第三）中间原本只有一句「那两周她真的没偷偷加练」，整段两周压在一行里。新增
            `xz_11_normal_2`（第 28 日傍晚 · field）：队里跑六组四百，她坐在看台最下面一级，钉鞋放脚边，
            鞋带抽出来重新穿、穿完没系；老陈把秒表递给她，她一组一组掐，报数很平；最后一组她抬头看了一眼
            跑道才按下去；学妹喊「来一圈」，她说「两周」，学妹说「就一圈」，她说「一圈也是跑」；人散了她
            才站起来，钉鞋袋口卷两圈，康复单背面自己抄的训练计划今天那格空着，她用指甲划了一道；走出去
            她说「我今天差点就下去了」，我问她怎么知道我晓得，她说你鞋带穿了四遍，她低头看鞋说「……三遍」。
            夏织 86→87 节点、7,303→7,644 字；GOOD8/NORMAL8/BAD8 落点不变。
   v3.5.108：诗雨 GOOD 尾声（第 35 日校刊印出来那天）补一拍。此前 `sy_13_good` 只有两句「她把样书塞进
            我手里」，紧接着就是她妈说「再写一本」——全线的最后一下落在三个单句上。新增 `sy_13_good_2`：
            书比想象中沉，纸是新的，翻起来发涩；封面上笔名是哑光油墨，要斜过去对着光才看得见；她翻到目录
            第三行，拇指压上去压了一会儿才拿开，纸面留下一小块潮，「我以为印出来会不一样。跟走廊上那张
            一样」；从第一页翻到尾，每翻一页拇指在页眉那三个字上点一下，到版权页停两秒——整本没有一处
            印着她的真名，「挺好。这本书里没有我。」顿了顿，「有我写的东西」；目录页右下角折一下又展平，
            「留个记号，以后我知道它在这儿」；她妈在校门口隔一段路等着没过来，她把书塞进书包最里层，拉链
            一直拉到底（第 1 章她总拉到一半又拉开）。`sy_15_good` 补一句「说这句话的时候她没有翻书」。
            诗雨 98→99 节点、7,216→7,656 字；GOOD4/NORMAL12/BAD8 落点不变。
   v3.5.107：苏念第 3 章补她走回来的那一路（`sn3_open_1b`，第 8 日午后）。`sn3_open_1` 问完画框规矩到 `sn3_open`
            回画室翻画布之间原本是空的，她带着「超规格要拆框重绷」这条消息回画室，情绪没有落脚处。新增：通知单
            折了四折，背面那行小字正压在折缝上，她用大拇指指甲顺着字蹭，蹭到「逾期算放弃」的「弃」，纸面起毛；
            一层大厅玻璃门反光，她停下来看一眼里面那个人（抱着折过四折的纸、头发被穿堂风吹得一边高一边低），抬手
            压了压没压住，就算了；楼梯口垃圾桶前把通知单举到桶口上方，手没松，又拿回来展平折好；公告栏上省展往年
            的海报还在，合影边角卷起来，她没看。走到三楼拐角忽然说「他十年没进过这栋楼了」——「我哥。毕业以后就
            没上来过」，正好接住下一节点背板那行「哥，我今年画不出来了」。第 3 章 1,382→1,580 字；苏念 86→87
            节点、7,673→8,000 字（压在上沿内）；24 组落点不变。
   v3.5.106：苏念第 3 章（第 8 日）补一场试卷戏，接在「背板三行」之后、C 选择之前。原章是三线里最薄
            的一章（约 1,500 / 预算 2,000），且 C 选择的 prompt 写「画框在她手里」而 hold 支却把整幅画连框
            塞进画筒——画筒装的是卷起的画布，带框进不去。新节点 `sn3_2`：她把画从画架取下来扣在长桌上，
            用一字螺丝刀起内框背面的钉枪钉，只起左边一整条边六颗（一颗比一颗短，排成一行）；捏住松开的布
            角往里卷，卷到一半卷不动——右边那排钉子还咬着，布被拽出一道斜的褶，「不是卷不起来，是那边我
            还不敢起」；画筒盖子对回螺纹拧，吃到一半卡住，拧回来搁在桌上没再拧。`sn3_1` 开头补「卷过的
            斜褶抹不平」；两支收尾同步重写：loose 蹲下去把六颗钉子按回原孔、用螺丝刀柄一颗一颗敲紧（第一颗
            敲歪拔出来重敲），画布重新绷平只剩浅印，再刮开那一道；hold 把剩下的钉子起完、画布从框上脱下来
            软了一下，正面朝里卷紧装筒，空内框立在墙角四个角各剩一枚钉子。选择 prompt 改「画布摊在桌上，
            六颗钉子排成一行，框还立在墙角」。第 3 章 927→1,490 字，苏念 85→86 节点、7,111→7,673 字；
            24 组落点不变。
   v3.5.105：苏念线三条结局尾段补厚。骨架构图里要求「结局分支 ≥600 字 / ≥8 节点」，三线里只有
            苏念是三条都不够：NORMAL 527 字（第 14 日早上两个节点，一条留言一句「原来不是我一个人」
            就进结局）、BAD 615 字但第 12 日一天写完休学、GOOD 672 字却把 11→35 日整段压成一句
            「每天画到深夜」。本轮按「一个动作 + 一件物证」补：NORMAL 把第一条留言写成现场（凌晨两点
            到，她截图、删掉、又截一遍——第 2 章 web 支的旧动作；「我也是」打三遍都删了，最后发出去
            的是「贴出来吧。第一张贴出来最难」），中午把留言抄进速写本第一页、蹭开一道浅紫，小站用户
            名试了三个都被占用，最后用一串字母数字，「用了名字，就等于承认这是我画的」；BAD 补第 12 日
            下午收东西（颜料干成壳一片一片铲、那管没用过的钛白放进我手里「给你，我用不上了」——和她哥
            箱里那半管干裂的是同一个牌子；走的时候只带走一个画筒），第 13 日交钥匙（登记本院系栏空着，
            说不写了就写名字；钥匙圈上摘到美术室那把停一下，用袖口擦钥匙齿）；GOOD 在第 22 日加一场，
            她用砂纸把背板那行「哥，我今年画不出来了」磨掉，在原来的位置写「我今年画出来了」——「擦
            只会把它抹开，磨掉一层，它就只在底下」。另修两处连续性：BAD 第 11 日她把画从画筒里抽出来
            才翻面（原写「把画布翻过来」，可画已在筒里）；第 12 日 C-7 不是空墙——第 10 日已挂旧作占位，
            改成「只剩那张旧作，路过的人以为那就是全部」。苏念 83→85 节点 / 6,325→7,111 字，三条
            结局分支 717／613／615 字全部过 600；落点与 24 组分支不变。
   v3.5.104：诗雨第 4 章三线中段补拍（三线里最大的字数缺口）。此前 GOOD 15/20/28、NORMAL 19/22/25、
            BAD 12/13/15/17 全是单拍 30–100 字的蒙太奇，一条结局线只占三四个短节点。本轮按「一个动作
            + 一件物证」重写：GOOD 补出 20 日（她妈把校刊目录折两折，夹进冰箱便签本「缴电费」和
            「外婆的忌日」中间，说「写得还行」；当晚诗雨翻那本便签，把那页往「外婆的忌日」挪一格，
            「第一次有一样东西，不是欠谁的」）、24 日（同桌从走廊回来说这个笔名念着像她的名字；课桌里
            多一张没署名的纸条「第三段很好」，她夹进新本子第一页）、28 日（旧书摊摊主认出自己，说
            「下回这书我标五十」，又用五张一块买下那一页，她数了两遍夹进稿子）、32 日（付印前最后一张
            校样，她填笔名，「真名留着，等我出书的时候再印」）；NORMAL 补 23 日（复印志愿表，涂改带
            那块在复印件上成了一块白，她多印一张夹进目录）；BAD 补 16 日（他还是去了旧书摊，摊主说
            「等人的话，别站风口」，他买了一本旧杂志，一个字没看进去）。另修口径：诗雨是高二学生，
            sy3_1_study／sy3_3_study 的「转专业」改为「志愿表」。
            诗雨 93→98 节点、5,890→7,216 字（+1,326），进入 7,000–8,000 区间；落点 GOOD4/NORMAL12/BAD8
            不变、0 死链 0 倒退；夏织 86 / 7,303、苏念 83 / 6,325 未动。
   v3.5.102：修诗雨 B 选择的死支。sy_draft 全库从来没有写入方——sy2_choice_b 两个选项只 add 好感，
            sy2_if 因此永远走 else，sy2_5a（「让她们一起看着我写」）是死节点，玩家选「写给她看」和
            「先把表填了」看到的是同一段：退稿单永远被夹进志愿表。本轮给两个选项补 set（write/study），
            并把这一选择推进到第 9、10 日两处：sy3_1 分成 sy3_1_write（两千七、长尾夹夹齐的稿纸，
            「把差一点说成一件可以量的事」）／sy3_1_study（那一星期她没写过整块时间，字都写在等的时候：
            志愿表复印件背面、缴费单背面、拆开的信封，碎纸排在桌上数三遍三个数，「两千七，大概」）；
            sy3_3 分成 sy3_3_write（纸袋里一叠誊清的稿，只有签名栏空）／sy3_3_study（两张纸并排摊在窗台：
            拼起来誊清的稿、只差第一栏的志愿表，「一张我签不下去，一张我填不下去」）。
            两处都不碰结局闸门，未定义默认走 else（study），老存档安全。
   v3.5.101：苏念线补上第 1 个中段选择。三条线的选择点清点下来，只有夏织是 A/B/C + 最终三选一；
            诗雨上一版补了 A，苏念第 5 日美术室仍全程只能旁听——她撕了四十七张草稿，纸团就摊在
            我脚边，谁都没碰。新增 sn_choice_a：蹲下去展开一个（sn_drafts=read）／绕过去只看画
            （leave）。read 支一路展开：同一个人走到画框边上，一只脚已经跨出去，后面一只手拽着
            衣角；第四个只有那只手，背面铅笔写着「别走」，擦过没擦净。她抽走纸：「别摊平，摊平就
            回不去了。」leave 支我说「画都撕了，看纸团做什么」，她把最近两个拨到脚边，自己说
            「差的那一点，在这儿」，抬手按了按胸口偏左，后来自己弯腰捡起一个，没展开。
            三处回响（只改文本不改落点）：第 5 日收尾她问「它该出来吗」，read 我知道那只手在
            拽着谁／leave 我只见过正面这一面；第 6 日说明栏擦掉的两个字，read 我认得出「别走」、
            橡皮在那两个字的形上来回／leave 我只看见两个字很小；第 35 日 GOOD 交件，read 说明
            末句「画里拽着衣角的那只手，是我的。我松开了」／leave「这一次，没有人拉她」。
            sn_drafts 未定义走 else（leave），老存档安全。
   v3.5.100：诗雨线补上第 1 个中段选择。骨架要求每线「3 个中段选择 + 1 个最终三选一」，
            夏织有 A/B/C 三个，诗雨此前只有 B（第 6 日志愿表）和 C（第 10 日签名），第 5 日
            一整章读者只是旁听——那叠稿纸摊在桌上，谁都没碰。新增 sy_choice_a：伸手翻到第一页
            （sy_read=read）／把手收回来等她递（wait）。read 支她按在纸上说「后面没有」，
            「你是第一个翻到这儿的人」；wait 支她说「上一个说等的人，没等到」，把稿纸放进书包
            又拿出来放回桌上。两处回响：第 9 日誊第二稿（read 她不挡那一段，「反正你看过最难看
            的那一版」／wait 她用手挡住，说等念完再看）、第 15 日校刊样张（read 她指着最后一页
            「第 5 日那叠稿纸，后面没有。现在有了」／wait 她把样张推过来又收回再推过来，「这一版
            你还没看过」）。未定义默认走 wait，老存档安全。顺带修夏织口径：xz_4 与当晚私信里的
            「教练上周辞退我了」不成立——第 2 日教练还在带她、第 3 日她还说「别告诉教练」、第 4 日
            她还在张罗田径社的展，改为「昨天」。
   v3.5.98 之后，v3.5.99 补夏织线 21→35 日的训练期：此前市赛一结束就跳进一句「接下来两个星期」
            的概述，十四个字概括十四天，然后是 11.8。新增两个可看见的拍子：xz_11_good_2（第 30 日
            起跑器——前踏板一脚半、后踏板再往后半寸、粉笔划线、蹬三次「背线从头到腰是一条」）、
            xz_11_good_3（第 33 日交棒——学妹总回头、掉棒两次、把她的手按在自己腰侧「我数三步」、
            十次掉一次「留着，比赛前再练一次」）。两支（treat/train）都走这两场。
            顺带修两处口径：xz3_4_train 的「三周」改为「从受伤那天算起，不是从今天」（否则从第 15 日
            起算三周会超过第 35 日的全国赛）；全国赛她报两项——一百米与接力第一棒，决赛八个跑道，
            原「十一个对手」改「七个对手」。
   v3.5.98：夏织线的第一个选择终于有了代价。xz_care（第 5 日「先治脚 / 练完这组」）此前只
            在第 2 章入口响一次，之后第 3、4 章完全无差别——带旧伤跑到市赛和先治脚成绩一样。
            新增三道闸门：xz3_4_gate（第 15 日复查，train 走 xz3_4_train：积液没消、两周改三周）、
            xz4_run_care（第 21 日市赛跑第一棒，train 走 xz4_2_run_train：交棒掉到第三、队里第四、
            脚肿得更快、第一次接冰袋没推）、xz11_care（GOOD 训练期，train 走 xz_11_good_train：
            先骑一周固定单车、试跑 13.2/12.6/12.2、量脚踝围度记在康复单背面）。
            顺带修时间口径：「一个月后」在这三条线里全是错的——市赛第 21 日到全国赛第 35 日只有
            十四天（夏织）、第 28 日到第 35 日七天（诗雨）、第 11 日到第 35 日二十四天（苏念），
            统一改为两个星期 / 一个星期 / 三个多星期。
   v3.5.97：诗雨线第 1 章从「一场对话」补出三个动作。原章 9 个节点全在图书馆、全是台词，
            她妈翻书包这件事只有一句转述。新增 sy_4b：她说完就把书包提上桌，一件一件往外
            掏再重新排，「她翻过了，我就得重新排一遍。排一遍，就当没被翻过」；sy_6b：冰箱上
            只贴满分那篇作文，考八十五那次她自己撕了，「晚上回家它又贴回去了——用透明胶，
            贴得比原来还平」；sy_8b：她合上稿纸在桌沿磕两下磕齐，「你别答得太快。上一个说
            『你想写就写』的人，是我外婆」——第一次提外婆，给第 2 章旧书摊埋线。诗雨线
            76→79 节点、4,589→4,877 字。
   v3.5.96：诗雨线 BAD 支补上「签名是谁的」。此前 sy_submit 只有 sy4_gate 一处读取，
            BAD 路径完全不知道签名是谁的——第 4 章标题写着「签名是谁的」，BAD 支却是空的。
            新增 sy4_bad_gate（12 日晨读 sy_submit 分岔）：代签支 sy4_bad_me_1，她妈在走廊
            堵住「我」，「表上那个名字，是你写的」不是问句，「你替她签了名，怎么不替她上去」；
            自签支 sy4_bad_her_1，她在楼道口打电话，「念了。挺好的」，挂了靠墙站很久，
            把手机翻过来又翻过去。两拍都不写她哭，代签支给她妈一句追责，自签支给她一次
            撒谎。诗雨线 73→76 节点、4,366→4,589 字。
   v3.5.95：苏念线第 2 章收尾到第 3 章入口接上。7 日深夜新增 sn2_end_night：她把那张
            入选通知拍给「我」——名字被黑笔涂了三层，对着灯看底下还有笔画，「涂了三年，
            我以为涂掉就没了」；问明天还去不去画室，隔很久回「不知道」。8 日天台新增
            sn3_open_0b：她翻出那张照片对着太阳看，「涂了三年。我以为涂掉就没了」，起身
            问「系办几点下班」——把「你说得倒轻」到中午去问规矩之间的态度转变坐实，
            并让被涂掉的名字成为她改主意的那个理由。苏念线 67→69 节点、5,175→5,424 字。
   v3.5.94：苏念线第 3 章两条支线各补一拍夜里。松手支：她画到天黑，夜里十一点画室
            还亮着一盏（走廊灯管坏了两根），第二天指甲缝里沾着紫洗不掉，说「那道刮开的，
            我想顺着它往下走」；按住支：夜里她发来画筒的影子拉得很长，「它现在倒着」，
            第二天画室里没有那个画筒了。同时把第 2 章「初审要等三天」改为「这个礼拜出
            结果」——6 日下午交件、9 日晨公示，原文三天口径对不上。苏念线 65→67 节点、
            4,962→5,175 字。
   v3.5.93：苏念线第 3 章补一拍 + 修交件期限矛盾。新增 8 日中午系办（复审只认原件、
            翻拍不算；画框超规格要拆了重装），她回画室用卷尺量框，宽出两公分——
            「拆了框就得重新绷，重新绷等于重画」，给下午「翻画布」一个物理理由。
            同时把第 9 日公示那行「一周之内」改为「装框尺寸按须知，交件日期另行通知」，
            与第 8 日通知单及 GOOD 第 35 日交件对齐（原文自相矛盾）。苏念线 64→65 节点、
            4,803→4,962 字。
   v3.5.92：苏念线第 4 章展场加厚。补 9 日下午量墙（隔壁集体作品四张粉樱花先
            把小稿摆出来、抬画框的男生「别挂那种看不懂的」）、10 日上午集体作品上墙
            钉第一下就歪、10 日傍晚空白展签（作品名先写「紫」划掉、写「无题」又划掉，
            空着）；GOOD 结局回收——挂完她借黑笔，在展签两栏写上「紫」与「苏念」。
            苏念线 61→64 节点、4,402→4,803 字。
   v3.5.91：苏念线第 3/4 章补拍。第 8 日早晨天台——通知单背面那行「复审须交作品
            原件，交件日期另行通知」，她问「交原件算是让它出去吗」；第 9 日按 B 选择
            分岔出省展初审结果（`sn_track`=expo 名字在公示第十四行 / web 名单上没有、
            「塑封的东西不会变黄，只会越来越旧」）。回收两处旧账：GOOD 交件时说明栏
            一百字写到第八十七个（第一次写满，此前只有「未完成」三个字）；NORMAL 与
            BAD 的「省展」表述改为两支都成立（表不见了只剩压痕 / C-7 那面墙空到撤展）。
            苏念线 57→61 节点、3,883→4,402 字。
   v3.5.90：苏念线第 2 章加厚。补第 6 日早晨省展通知单（截止今天五点半、
            须本人签字）、她妈电话后她去水池洗笔并说出哥哥也报过省展、说明栏
            「未完成」旁边写了又擦的两个字；第 7 日两支汇合到材料间——她哥的
            木画箱（苏行 高三、磨秃的猪鬃笔、名字被涂掉的入选通知），夜里她说
            名字是她十四岁涂的。苏念线 53→57 节点、3,196→3,883 字。
   v3.5.89：苏念线重构。三选一从第 5 日下午（初次见面当天）推迟到第 11 日
            樱花祭 C-7 展墙；补第 1 章收尾、第 2 章省展材料与家里压力（B 选择
            `sn_track`）、第 3 章画布背面（C 选择 `sn_loose`）、第 4 章展场；
            代签式闸门 `sn4_gate_a/b` 决定 GOOD / NORMAL / BAD。
   v3.5.87：林诗雨线 NORMAL 中段。`sy_10_normal` 的四字回应加厚（数页数、
            「半章也是章」），第 19/22/25 日三拍补志愿表涂改带改填法学、
            只抄目录不抄正文、她妈搬旧书箱晒纸；NORMAL 结局由第 13 日推到第 26 日。
   v3.5.86：林诗雨线 BAD 中段。第 12/13/15/17 日四拍补上「没去追」的那几天
            （樱花好看、推回椅子、纸条折四折、校门口没走过去），第 11 夜空椅子
            到第 18 日雨天之间不再是空白。
   v3.5.85：林诗雨线第 4 章收尾。GOOD 补第 15/20/28 日三拍（样张排版、
            她妈把目录页夹进便签本、旧书摊摊主认出「五块钱」），填掉第 12→35 日；
            NORMAL 结局改为「未 署 名」，同时容纳「只写半章」与「代签上台」两支。
   v3.5.84：林诗雨线第 4 章前段。C 选择真正写入 sy_submit（上一轮漏写），
            最终三选一前加 sy4_gate：代签 + 写下去 → 走 sy4_me_1/2/3（她妈被叫来、
            台上报的是本名、下台说「念的是别人的东西」）→ NORMAL；
            自签 + 写下去才进 GOOD。被看见必须是自己签的名。
   v3.5.83：林诗雨线第 3 章。第 9–10 日樱花祭朗读会征稿（三千字以内、第 11 夜
            樱花树下念），C 选择「我替你去交笔名 / 你自己签」写 sy_submit；
            朗读会三种下场（念完 / 只念两页 / 念名字没人上台），最终三选一移到第 11 日。
   v3.5.82：林诗雨线第 2 章。第 6 日退稿信（她妈拆的）+ 法律系志愿表，
            B 选择「写给她看 / 先填表」写 sy_draft；第 8 日旧书摊外婆绝版集子；
            最终三选一由第 5 日移到第 8 日夜，正向分支顺延到 9–16 日。
   v3.5.81：夏织线三结局扩写。GOOD 加领奖台分花与第二年 11.5 收束（343 字）、
            NORMAL 加复读打工与考体院（317 字）、BAD 加转院与柜子最上层钉鞋
            （314 字）；结局节点由「一句结果」补成「最后一拍 + 第二年回收」。
   v3.5.80：夏织线第 4 章（第 21 日市赛）。新增 9 节点 715 字；按 xz_race
            分「跑第一棒 / 坐替补席」，市赛名次决定队伍整体报名全国赛，补上
            bench 线的资格来源；bad 线单独走「她一个人去市赛」两拍。最终选择
            选项新增 set xz_final，供市赛后回流 GOOD/NORMAL 分支。
   v3.5.79：夏织线第 3 章（第 7–20 日康复期）。新增 14 节点 1,375 字；按
            xz_signup 分「被代签 / 自签」两条夜间支线，C 选择「让她上 / 报替补」
            写 xz_race；最终三选一由第 6 日末后移到第 20 日赛前，normal 分支
            口径由「去治脚」改为「先让老陈点头」。
   v3.5.78：夏织线第 2 章（第 6 日）。用 xz_care 标记分流开场（已就医 /
            仍在跑），医务室确诊骨膜水肿与韧带旧伤；新增 B 选择「替她报名 /
            让她自己签」写入 xz_signup，两分支各两拍后汇入第 6 日傍晚；
            结局链 10/11 号节点时间由 morning/evening 校正到 night。
   v3.5.77：夏织线第 1 章补到预算。A 分支各延两拍（医务室冰敷 / 12.1 与
            肿脚踝），新增她承认「怕终点没人」的共用一拍，冲线后加一拍；
            第 1 章 21 节点 1,398 字（预算 1,400）。
   v3.5.76：夏织线第 1 章第一遍扩写。第 5 日跑道新增肌贴、11.8 秒来历、
            旧钉鞋、起跑踩空等细节，并插入 A 选择（先治脚 / 先练完）写入
            xz_care 标记；第 1 章 15 节点 678 字（预算 1,400，尚差 722）。
   v3.5.75：fflate 拆懒加载。压缩库独立为 js/fflate.bundle.js，title 在
            boot 后 idle 预取；save-codec 保持同步 API，未就绪按原值回退，
            sakura:fflate-ready 后 Saves 清缓存重读。title 不再解析 10.9KB 压缩库。
   v3.5.74：fflate 树摇。vendor 只保留存档压缩用到的 zlibSync/unzlibSync/
            strToU8/strFromU8，32.7KB 降到 10.9KB，接口与 ZL1: 格式不变。
   v3.5.73：移除外部推送通知。部署、备份、账号加固脚本只写日志；
             alert_once 仅按故障键去重，不再读取推送凭据或发起告警请求。
   v3.5.72：持久化 e2e 显式设置 120s 用例超时。测试实测约 48.9s，补足等待与
             清理余量，避免 Node 默认不设上限导致挂死；只改测试预算，不改存档行为。
   v3.5.71：持久化测试环境与直存入口修复。persistence e2e 在 Playwright
             期望内核缺失时回退到用户缓存/盒子预装 Chromium；saveToSlot()
             只在存档浮层实际打开时刷新槽位，window.__game 直写不再空引用。
   v3.5.70：压缩库去重。fflate 与 save-codec 只由 title.bundle 持有一份；
            post.bundle 在 title 之后加载并复用 window.SavesCodec/fflate，
            不再在进游戏时重复下载、解析同一套压缩库。
   v3.5.69：剧情包预取。titleReady 后 idle preload story.bundle 字节，只下载不执行；
            与 loadStory() 共用同一个 URL，点击时复用缓存；?storyprefetch=off 可关闭。
            不切完整 CSS、不提前解析剧本，避免和 post/engine 首帧预取抢带宽。
   v3.5.68：首帧预取。标题页第一帧可见后双 rAF + idle preload post/engine，
            不再等 title.bundle 的 titleReady；title 包只做兜底。预取仍只下载不执行、
            不切完整 CSS；?prefetch=title/off 保留 A/B 与排障入口。
   v3.5.67：标题可见后预取。title bundle 就绪后 idle preload post/engine，
            只下载不执行、不切完整 CSS；点击复用缓存，未完成的预取在正式加载前取消。
   v3.5.66：BGM 压到 96kbps Vorbis。5 首总 8.38MB → 4.93MB（-41.2%），
            格式、路径、播放与切歌逻辑不变；BGM 地址带 ?v= 版本串绕过 immutable
            缓存，页面媒体缓存保留该查询串并清理旧音轨，避免继续播放旧的大文件。
   v3.5.65：标题预加载降为 low 优先级。A/B 实测默认 auto 会让 bootHidden 中位数
            晚约 66ms；low 把标题包继续提前到 main/CSS 旁边下载，又不抢主包带宽，
            bootHidden 与无预加载持平，titleReady 提前约 300ms。
   v3.5.64：标题包预加载。title.bundle.js 的 16KB 传输提前到首屏 preload，
            与 main/CSS 并行下载，仍由 main 在 boot 后动态插入执行；crossorigin
            与动态脚本一致，不改玩法、接口和主包优先级。
   v3.5.63：前端按 Retry-After 退避。429 优先读标准头、JSON retryAfter 兜底；
            登录锁定按用户名、上传/账号操作按作用域分别退避，倒计时期间禁用按钮，
            自动上传顺延到退避结束。无玩法改动。
   v3.5.62：429 补标准 Retry-After。限流与登录锁定响应除 JSON retryAfter 外，
            同时返回秒级 HTTP 退避头；前端、网关和监控无需解析业务包即可退避。
            只改账号服务响应头，无玩法改动。
   v3.5.61：reset 失败负例并入全量主流程。默认部署流程测试也模拟
            git reset --hard PREV 失败，断言坏 HEAD、failed.sha、兜底页，
            以及同一失败提交再跑跳过自愈；test-auto-rollback 4/4 保留。
            只改测试，无玩法改动。
   v3.5.60：自动回滚 reset 失败负例。模拟 git reset --hard PREV 失败，断言 HEAD
            留在坏提交、failed.sha 记录坏提交、写兜底页；同一失败提交再跑直接退出，
            验证 FAILED_SHA == HEAD 守卫不会被自愈同步覆盖。只改测试，无玩法改动。
   v3.5.59：部署兜底页。自动回滚也失败时，部署脚本把站点根 index.html 换成
            自包含的静态页，提供备用站与重试入口；不依赖主站 JS/接口，坏 bundle
            或主 JS 404 时仍能显示。只改部署脚本，无玩法改动。
   v3.5.58：跨标签缓存失效补全。其它标签写设置/图鉴/旗标等云端记录键时，
            本标签也失效 payload/指纹缓存；只失效、不标脏，避免跨标签改设置后
            本标签拿旧包上传丢掉设置。清空本机的逐键删除同样覆盖。
   v3.5.57：本机云端包缓存。6 MiB 包一次上传会多次 buildCloudPayload()/localFingerprint()；
            按本机数据代缓存基础 payload 与 FNV 指纹，sakura:saved、其它标签写 dirty、
            云端恢复/导入、清空本机都会失效；上传/冲突/保守语义不变。
   v3.5.56：锁后校验保守模式。云端 GET 失败时本次不 PUT，返回 unverified；
            本机没有同步锚点但云端已有存档时也先比对，内容不同进入冲突，
            不再直接拿云端修订号覆盖。宁可晚传，不用旧锚点赌。
   v3.5.55：自动路径冲突重绘。`reconcileCloudAhead()` 返回已同步或冲突时，
            自动上传也要重绘账号面板；只 `setMessage()` 只更新提示节点，冲突按钮和
            被暂停的自动同步开关不会出现。
   v3.5.54：跨标签锁后云端领先自愈。注入测试证明 localStorage 传播窗口可超过 50ms：
            后拿锁标签仍可能读到旧 revision。现在拿锁后若云端修订号高于本机锚点，先拉云端
            元信息并用对齐 exportedAt 的 sha256 比对；内容一致直接按已同步收尾，不再发第二次
            PUT，内容不同则进入冲突选择，不静默覆盖。
   v3.5.53：跨标签上传锁稳定性。拿到锁后先等 50ms 再读共享同步锚点，避开 localStorage
            跨渲染进程传播延迟导致的旧 revision → 第二次并发 PUT → 409；跳过上传时补刷
            云端元信息，面板不再显示旧云端版本。e2e 等待改为固定间隔轮询并保留超时现场。
   v3.5.52：跨标签自动补传的接收文案收尾。源标签先上传成功、接收标签等锁后重读发现
            已同步时，把残留的「本机存档已变化，待上传到云端」改为「另一标签已上传到云端」，
            不再等 storage 事件或停在待上传。
   v3.5.51：同账号跨标签自动补传。另一标签导入存档或写入存档后，接收标签通过 storage
            事件标记待同步，并在源标签 5 秒防抖上传窗口过后自动接手；源标签在防抖内被
            关闭时也能补传，成功后提示“已自动补传另一标签的存档”，仍尊重自动同步开关。
   v3.5.50：同账号跨标签上传锁。上传前用 Web Locks 申请账号级互斥锁，没有 Web Locks
            的老浏览器退化为 localStorage 租约锁；拿到锁后重读共享同步锚点，另一个标签
            已传完则直接跳过，避免两个标签同时 PUT、一个成功另一个 409。
   v3.5.49：多标签页共享待同步状态。另一标签导入本地备份或写入普通存档后，账号模块
            通过 storage 事件补标脏并重绘；接收标签只同步状态，不重复排定自动上传，
            避免两个标签同时 PUT、一个成功另一个 409。
   v3.5.48：本地备份导入成功后补发一次存档事件，账号模块立即标脏并进入自动同步候选；
            云端恢复仍通过 suppressSync 跳过，成功后清掉待同步，不把云恢复误标成本地改动。
   v3.5.47：待核对上传跨刷新保留。超时且核对失败时把 sha256、修订号和稳定内容指纹
            按账号写入 localStorage；刷新/重开页面后重试仍先比对，避免被云端新修订号抢先判成冲突。
   v3.5.46：长断网恢复后自动核对。上传超时且超时后的 GET 核对也失败时，记住本次 payload 的
            sha256；恢复网络重试前先拉云端元信息，一致则直接按成功收尾，不再撞 409 冲突。
   v3.5.45：云存档大包恢复落地。6 MiB 云端包在 localStorage 约 5 MiB 配额下会被 QuotaExceededError
            拒绝；新增 fflate zlib 压缩层（ZL1: 前缀），大存档压缩后写入、读取透明解压，
            标题页/账号进度/导出导入统一解码；恢复失败按配额与格式分别提示，且本机存档不变。
   v3.5.44：云存档上传超时单独识别。超时后拉取云端元信息并用 sha256 核对：
            服务端已写入、只是响应丢了 → 按成功收尾，不再误报失败后撞 revision 冲突；
            未写入 → 明确提示“云端状态未确认”，恢复网络可直接重试。
   v3.5.43：账号面板的上传/恢复结果提示从卡片最底部上移到「云存档」操作按钮下方，
            390×844 手机首屏直接可见；补齐 role=status / aria-live，成功失败都能被读屏播报。
   v3.5.42：云存档上传改为事务内原子 CAS：重读 revision、覆盖保护、归档旧版与写入新版
            同一 BEGIN IMMEDIATE 完成；多进程/多 worker 共享 SQLite 时后写请求返回 409，
            不再静默覆盖先写；新增双进程共享库回归测试。
   v3.5.37：兜底页每 60 秒轻探测 /VERSION，主站恢复后自动回跳；
            /VERSION 增加跨源只读头；失败静默重试，手动重试保留。
   v3.5.38：Service Worker 导航硬断改为 302 跳独立兜底页（先 HEAD 探活），
            兜底页自身直通网络防 302 重定向环；整机离线仍回退缓存 index。
   v3.5.39：媒体预热改为首屏可交互 + 至少 8 秒 + 用户已交互后才开始；
            saveData/2G 永不预热，避免兜底站首访被后台流量拖慢。
   v3.5.41：账号云存档补充 request_too_large 文案，上传内容过大时明确提示，
            不再回落成“账号服务连接失败”。
   v3.5.40：409 冷却优先 302 跳独立兜底页；HEAD 探活失败才回退 503 冷却页；
            与硬断共用 fallbackDocument，保留手动“重新打开/打开备用页”。
   v3.5.36：主站硬断导航优先返回独立兜底页，避免缓存标题页；
            兜底页不可达时仍回退缓存 index，保留离线可玩。
   v3.5.35：Service Worker 导航遇到 InstaBox 409 冷却时返回
            “信笺暂时合上了”兜底页，附预计恢复时间与独立静态备用页，
            不再把平台错误页原样交给玩家；首访无 SW 仍受平台层限制。
   v3.5.34：selfcheck 非 OK 时自动回滚上一提交（git reset → 同步 →
            重启账号 → 复检），输出 AUTO ROLLBACK START/OK/FAIL；
            成功 result=ROLLED_BACK，失败 result=FAIL 并保留现场。
   v3.5.33：selfcheck 扩为 5 项：HTTP/版本/应用根节点/主 JS 200 且
            >2KB/主 JS 与 CSS content-type；成功输出 SELFCHECK 5/5 OK，
            失败输出 SELFCHECK FAIL at <item> 并置 result=FAIL。
   v3.5.32：部署前/后探针改为预热 2 次丢弃 + 连测 3 次取中位，
            SUMMARY 附 3 个样本；新增绝对门槛 after>800ms 的
            WARN: TTFB 过高，与相对门槛并存。
   v3.5.31：部署前后各跑一次 box-probe.sh --once（首页 TTFB 与 /VERSION），
            在 DEPLOY SUMMARY 追加 PROBE 字段；after > before×1.5 时打印
            WARN: TTFB 劣化，失败只记录不阻断部署。
   v3.5.30：DEPLOY STATS 末尾输出 LASTFAIL，连续失败 ALERT 后
            追加同一 LASTFAIL 行；无失败现场时输出 none。
   v3.5.29：部署 FAIL/TIMEOUT 时抓本次日志尾部 40 行到
            logs/deploy-fail-<分钟>.log，同分钟单份、最多保留 20 份。
   v3.5.28：新增 --deploy-history [N]：输出最近 N 条部署历史（默认 10）与
            DEPLOY STATS 统计；文件缺失按 0 条处理。
   v3.5.27：部署汇总写入 logs/deploy-history.tsv（时间、版本、selfcheck、elapsed、result），
            连续 3 次 FAIL/TIMEOUT 额外打印 ALERT；SKIP 不计入失败。
   v3.5.26：部署结束统一打印 DEPLOY SUMMARY（version / selfcheck / elapsed / result），
            正常、失败、超时、跳过都只留一行汇总。
   v3.5.25：部署网络步骤防卡死：curl 连接/总超时、git fetch 超时、Git SSH 保活；
            超时打印 DEPLOY TIMEOUT: <步骤> 并 exit 1。
   v3.5.24：部署 selfcheck 每次写入 logs/selfcheck-history.tsv（时间、HTTP、页面版本、
            期望版本、结果），--selfcheck-history 输出最近 10 条摘要。
   v3.5.23：盒内探针历史轮转：数据超过 1000 条只保留最近 1000 条（表头保留），
            轮转时打印 ROTATED old=... new=...。
   v3.5.22：verify_release 增加已知告警白名单：node/Playwright 缺失、assetBase 空值时打印
            WARN(known)，不计失败；非白名单告警仍按原逻辑失败。
   v3.5.21：部署末尾增加公网首页 selfcheck：一次请求校验 HTTP 200 且页面版本
            等于线上 VERSION；失败打印 SELFCHECK FAIL 并 exit 1，通过打印 SELFCHECK OK。
   v3.5.20：盒内探针增加趋势告警：含本次样本≥5 且本次 TTFB 中位 > 最近 20 次中位×1.5
            时打印 PROBE_WARN trend；只告警，不改变探针退出码。
   v3.5.19：盒内探针增加 logs/probe-history.tsv 趋势记录（时间/TTFB/编码/结果）；
            --history 读取最近 20 条，输出中位/最小/最大，历史缺失明确报错。
   v3.5.18：部署成功后自动跑盒内探针，PROBE OK / PROBE_WARN 写入部署日志；
            探针失败只告警，不阻断部署。
   v3.5.17：盒内探针加门限——TTFB 中位 >1200ms 打印 PROBE_WARN ttfb 并 exit 1；
            content-encoding 非 gzip/br 打印 PROBE_WARN encoding；CDN 头仅记录不阻断。
   v3.5.16：盒内非核心测法改用 tools/box-probe.sh——TTFB 多次取中位、静态资源
            content-encoding、CDN 命中三项；不再依赖盒内 node，INP 仍由真实浏览器测。
   v3.5.15：部署重启门禁线上实测——冷却结束后只读核验 /VERSION 与 /api/health；
            确认盒子安装脚本已自更新含 should-restart 观测行，日志检查正则收紧为真实时间戳前缀。
   v3.5.14：标题页在 boot-title DOM 执行后立即显示（body.booting 解除），
            title.bundle 改用 requestIdleCallback 预热；engine.bundle 仍由标题壳
            load+900ms 或首次点击加载，首屏不再解析完整引擎。
   v3.5.12：#2 启动脚本拆分——完整存档系统移入 post.bundle，主包只留标题门面；
            生命周期/媒体缓存同样后置；标题首帧不再同步解析 58KB 存档实现。
   v3.5.11：首屏压缩点 #1——critical CSS 补 .hidden/基础布局并隐藏未显示顶栏；标题页
            不渲染游戏态背景/装饰层；通用浮层移出首帧 DOM，首次打开时再克隆；粒子延后到
            标题可交互后启动。只压布局/样式，不改启动脚本解析与其他压缩点。
   v3.5.10：stopBgm 不再无条件 ensureBgmTracks()——只在 bgmTracks 已存在时遍历释放；
            BGM 关闭时不再创建 5 个 audio 元素，播放/切歌行为不变。
   v3.5.9：关于页 toggle 委托改挂浮层生命周期——SakuraAbout.dispose() 在关闭/切走时
            显式 removeEventListener，连开 5 次「关于」后 listener 回到基线，不再留常驻委托。
   v3.5.8：关于页 changelog 改为 #overlay-body 捕获委托，每个 body 只注册一次；details
            随 innerHTML 重建时不再累加 toggle listener。
   v3.5.7：CG 图鉴 IntersectionObserver 泄漏修复——panels.js 增加 activeCgObserver 单例，
            重开/关闭/网格脱离文档时 disconnect；bindChangelog 的 toggle 重复注册本轮不动。
   v3.5.6：标题首帧后 idle 只预载 core 字体，slices 仍等首次 pointerdown；把 core 的布局
            从第一次点击路径挪走，不扩大首屏字体请求。
   v3.5.5：标题页粒子降载——cherry_full 60→24；pointerdown 暂停粒子帧、pointerup 后延迟恢复；
            樱花每帧只 save/restore 一次，逐粒子改用 setTransform 绝对变换。字体加载未动。
   v3.5.4：教程层首绘再让一帧，等 gotoNode 首屏布局落地后再挂层；避免布局欠账计入教程交互。
   v3.5.3：教程层 INP 修复——移除全屏浮层 focus（4× CPU 单次 100~200ms 主热点），
            改 document 捕获键盘，Esc/Enter/空格/点击关闭不变；其余逻辑未动。
   v3.5.2：云端守卫修复 + 长稳可观测负例；INP 全量计数（不再只统计 >16ms），
             3.5.2 部署后 4× CPU 复测；运行时玩法与 3.5.1 一致。
   v3.5.1：门禁收口——CI checkout 全历史（CDN commit 祖先校验）、缺陷回归教程竞态修复、
             30 分钟长稳硬阈值（heap≤6MB/增长≤1MB/INP≤100ms）+2MB 泄漏负例；
             workflow_dispatch/nightly 运行，不进每次 push；运行时与 3.5.0 一致。
   v3.5.0：工程门禁版本——CI 首样本硬门（runner 220ms 放宽）、30 分钟长稳脚本、
             verify 离线测试跳过性能门；运行时行为与 3.4.99 一致。
   v3.4.99：首样本 JS 编译专攻——浮层 UI/SW/小游戏拆到 post.bundle.js，first-screen 后加载；
            首屏关键路径只留标题页必需；新增全新 profile 首样本 ≤180ms 门禁。
  v3.4.98：INP 余量专攻——关于页/CG 首批双 rAF 后渲染；标题与场景 BGM 延到首帧后；
            GPU 探测移出首屏标记；账号模块移出 main 按需加载；INP 4× 门禁 180ms。
   v3.4.97：SCRIPT 剧本数据拆到 story.bundle.js 懒加载（标题页/关于/图鉴不解析剧本）；
            关于页路由模块 + idle 预取；CG 图鉴首批 6 张滚动追加；去掉整屏 backdrop-filter。
   v2.7.9：接入玩法框架基座 GameKit（js/gamekit.js），
           后日谈 5 个玩法迁至 js/games/afterword.js
   v2.8.0：身心感知 8 个玩法迁至 js/games/senses.js；
           已迁移玩法统一经 window.GameKit.run(type, config, nodeId) 触发
   v2.8.1：内容纵深——沈屿家庭线铺垫与三人旧交回忆（节点数据见 js/script.js）
   v2.8.2：长链分章呼吸点与学姐中段线索（节点数据见 js/script.js）
   v2.8.3：工程瘦身——saves.js 引入 recordStore/unlockListStore 工厂（1918→1208 行）；
           自托管 Noto Serif SC 子集字体（fonts/，约 320KB/字重）
   v2.8.4：玩法模板减量（第 1 批 / 共 6 批）——手作与器物 13 个玩法迁至
           js/games/craft.js（engine.js 16172→14612 行）
   v2.8.5：通用玩法分发——gotoNode 以 GameKit.types() 循环统一分发已注册玩法，
           删除 23 个逐类型手写分支（triage/wall/proofread 特殊分支保留）
   v2.8.6：玩法模板减量（第 2 批 / 共 6 批）——自然天象 13 个玩法迁至
           js/games/nature.js（astronomy/wind/rain/constellation/foggy/kite/orbit/
           firefly/windchime/starchart/eclipse/celestial/vane）
   v2.8.7：玩法模板减量（第 3 批 / 共 6 批）——知觉与心绪 14 个玩法迁至
           js/games/perception.js（tarot/dreamweave/stethoscope/puzzle/perfume/tea/
           dice/decode/rubbing/collect/focus/scentmem/tealeaf/sugar）
   v2.8.8：玩法模板减量（第 4 批 / 共 6 批）——机械与律动 14 个玩法迁至
           js/games/mechanism.js（dial/chime/hourglass/lock/compass/telegraph/balance/
           pendulum/metronome/tuning/abacus/gear/sundial/clepsydra）
   v2.8.9：玩法模板减量（第 5 批 / 共 6 批）——图像与光影 12 个玩法迁至
           js/games/imagery.js（shadow/candle/stamp/astrolabe/sandpaint/kaleido/topo/
           windmill/ripple/bottle/echoloc/lens）
   v2.9.0：修复 v2.8.7 迁移回归——matchTarotCombo / matchDreamweave 辅助函数移至
           perception.js；tarot / dreamweave / compass 三处效果块补入 finish
           （applyAdd 等引擎内部符号在 games 文件不可达，原样遗留会 ReferenceError）
   v2.9.1：玩法模板减量（第 6 批 / 共 6 批，全部完成）——直跳型 10 个玩法迁至
           js/games/direct.js（doodle/collage/photo/rhythm/scent/silenceChoice/touch/
           temperature/handwriting/spectrum）；matchConstellation/matchPuzzle/matchPerfume
           辅助函数同步移入对应 games 文件；engine.js 降为纯引擎（约 3.4k 行）
   v2.9.2：CSS 拆分——玩法浮层样式（v0.6.0 起全部分节）拆至 css/games.css（约 7.3k 行），
           style.css 保留基础与引擎 UI（约 1.2k 行）；加载顺序保持级联不变
   v2.9.3：字体子集治理——tools/collect_font_charset.py（字符集收集）、
           tools/check_font_coverage.py（cmap 覆盖检查）、tools/rebuild_font_subset.sh
           （一键重建，含 WiFi 提示）；当前基线缺 30 字符（13 汉字 + 符号），待重建
   v2.9.4：发布链路——GitHub Actions CI（推送/PR 跑全部测试）+ GitHub Pages 自动部署
           （测试通过后发布仓库根目录，configure-pages 自动开启 Pages，附 .nojekyll）
   v2.9.5：仓库整理——7 份多模型分析文档归档 docs/analysis/；根目录截图与临时产物清理；
           新增「文档索引.md」（逐篇介绍 docs/）；README 全面刷新（进度 / 路线 / 约定 / 工具链）
   v2.9.6：玩法结果影响叙事——d15 旗阵 / d4 拼图 / d5 调香的结果分流到 5 个新叙事节点；
           关键词合成解锁时写入「合成回忆」（6 段，进记忆图鉴，COMPOSED_MEMORIES 数据驱动）
   v2.9.7：音频升级——BGM 重写为三层程序化配乐（和弦垫 / 低音 / 五声随机游走旋律，
           look-ahead 调度器按音频时钟排程）；新增 5 种程序化音效（信件 / 关键词 /
           记忆 / 成功 / 失败），经 window.GameSfx 暴露；设置面板加音效音量滑杆
   v2.9.8：自动存档——推进节点即静默记录最后位置（3 秒节流，pagehide/切后台强制落盘），
           「继续游戏」自动取自动存档与快存槽中更新的一份；刷新 / 关页不再丢进度
   v2.9.9：字体本机优先——font-family 改为 Songti SC / STSong 在前（本机全字库统一，
           不再有缺字回退混排），Noto 子集降级为无宋体平台的按需兜底；移除两条字体
           preload（本机优先后不再常需下载）；待 Noto 源下载后再评估是否切回
   v3.0.0：移动端打磨 v1——viewport-fit=cover + 安全区（顶栏/日程条/心条/对话框）；
           触控目标 ≥40px（顶栏按钮 32→40px，窄屏换行右对齐防溢出）；选项按钮小屏
           86% 宽 / 最小高 48px；全局 touch-action: manipulation 禁双击缩放
   v3.0.1：剧情合理性修补（全量走查 12 项）——学园祭时间锚与三人约定回响；
           学姐身份「信之影子」自洽解释；真结局/后日谈 57 节点补日期（流程图不再第?日）；
           破环引导（true_5 学姐提示合成）；bad 结局日期对齐（13/28）；时段修正；
           文本去重与长链中段句式改写
   v3.1.0：立绘全面重绘——5 张角色 SVG 从「字符画」升级为精细插画
           （渐变发色/发丝/眼睛层次/腮红/轮廓光/服装褶皱，每角色独立配色与表情设计：
            诗雨·眼镜安静 / 夏织·高马尾开朗 / 苏念·淡紫忧郁+耳后画笔 /
            沈屿·碎发平静 / 学姐·闭眼温笑+低马尾），script.js +17KB
   v3.1.1：10 张 CG 同步重绘——场景纵深（窗光/看台/摊位/聚光灯）、人物穿校服、
           学园祭灯笼去表情化加棱线穗子、真结局樱花树冠重建（+17KB）
   v3.1.2：移动端顶栏折叠——窄屏默认只留 8 个高频按钮，低频 5 个（朋友圈/历史/
           关键词/CG/流程图）收进「⋯」展开，不再换行占两行
   （v3.1.2 同步：README 进度/路线刷新至当前状态）
   v3.1.3：部署扩展——自有服务器 oh.sbbz.tech 上线（nginx · HTTPS 8080 · 通配符证书），
           tools/deploy.sh 一键部署（tar over ssh :2424）；与 GitHub Pages 双源并行
   v3.2.0：发布与体验基建——PWA 离线化（manifest + Service Worker 预缓存，bump 工具
           同步缓存版本）；OG 分享卡片（assets/og-cover.jpg + meta）；CI 自动部署
           自有服务器（专用密钥 + deploy-server.yml）；证书续期 reloadcmd 闭环；
           prefers-reduced-motion 减动效（CSS 动画 + 粒子）
   v3.2.1：e2e 收尾——新增 tests/browser/engine.e2e.mjs 浏览器运行时回归并接入 CI
           （e2e.yml）；__game 导出补齐 closeOverlay（与 openOverlay 对称，供测试/调试）
   v3.2.2：多周目内容纵深 + 发行体验（详见 docs）——①P1-1 主线 39 节点新增 loopText
           多周目差异化文本（序章/共通线/循环点/女主线重走，随 loopCount 变化）；
           ②P1-2 合成系统扩展（樱花信补专属回忆 + 新增 4 组双关键词组合，回忆 6→11 段、
           配方 7→11 条）；③P1-3 学姐线形态 B（后日谈插入学姐视角回忆 3 节点，不动结局结构）；
           ④P0-2 符号兜底（btn-more ⋯→☰；check_font_coverage 符号回退区扩展，91 汉字缺字
           待 P0-1 字体重建，需 WiFi 排队）；⑤P2-1 关于页反馈入口（mailto）+ 版本号统一为
           GAME_VERSION 常量（bump 脚本同步，修复 renderAbout 写死 v2.7.8）；⑥P2-2 首屏性能
           （index.html 14 脚本 defer 化；服务器 nginx gzip 已开启覆盖主要类型）；
           ⑦P3 存档审计（107 键无重复无容量风险，README 同步）；⑧e2e 保持 chromium 单浏览器
   v3.2.3：部署链路去 GitHub CI/CD——移除 .github/workflows 全部 4 个 workflow（ci/e2e/
           deploy-pages/deploy-server），GitHub 仓库降级纯备份；服务器改为 root cron 每 3 分钟
           自动拉取部署（/usr/local/bin/sakura-deploy.sh：gitee 主源→github 备源，rsync 到
           /var/www/sakura，版本校验，日志 /var/log/sakura-deploy.log）；本地测试为唯一门槛，
           push 后不阻塞等 CI；新增根目录「经验」文件夹（部署/规范/避坑/内容 4 篇经验）
   v3.2.4：字体子集重建——修正 noto-cjk 源地址（SubsetOTF/SC），补齐 91 个缺失汉字
           （覆盖检查 0 缺失）；字体栈改为本机优先（两处玩法样式去掉硬编码 Noto），
           @font-face 限定 unicode-range，本机有宋体时不再下载 woff2；
           语法测试改为扫描 js 目录全部脚本与 sw.js；README 计数、死链与版本约定修正
   v3.3.0：学姐线形态 A——二周目（loopCount≥1 且解锁 true_unbroken）第 5 日路线出现隐藏
           第 4 选项「⟲ 去旧校舍找学姐」；24 节点专属剧情（3 选择点 + 1 次自由写信 4 分支 +
           4 段记忆 + CG「看见」+ SIDE 结局 senior_shadow，图鉴 13 张）；引擎新增
           requires_ending 选项过滤；free letter 回信记忆统一字符串 id（修 4 组对象格式
           既有 bug，引擎兼容旧数据）；consistency 新增 memory 契约测试（共 35 项）
   v3.3.1：图鉴收集率统计——结局图鉴 / CG 图鉴 / 关键词面板顶部新增收集进度条
           （结局 x/13、CG x/11、关键词/合成/记忆计数）；saveMemory 增加 title 字段，
           记忆卡片展示友好标题（旧存档无 title 时回退 id）；e2e 补收集进度断言
   v3.3.2：分支记忆 id 独立化——7 组分支互斥记忆共用 id（saveMemory 按 id 去重）导致
           后解锁分支的记忆被吞、图鉴永远缺分支记忆；15 处拆分独立 id
           （诗雨·开场·鼓励/安静、回声·敢·承认/否认/沉默、诗雨·题记·丰沛/省略、
           夏织·同步·跟上/乱了、苏念·海报·取景/未取、沉默·回信·承认/沉默、
           苏念·一笔·用力/安静）；consistency 新增 memory id 全局唯一契约（共 36 项）
   v3.3.3：CG 解锁缺口修复 + 引用契约——cg_festival「学园祭之夜」写了但从未有节点
           cg_unlock 引用（玩家永远拿不到），接入后日谈开篇 afterword_entry；
           深度审计全数据引用（结局/CG/关键词/配方/requires_* 无断链，
           requires_memory 修正口径后全部有效）；consistency 新增 CG 解锁点契约与
           requires_memory 契约（共 38 项）
   v3.3.4：记忆/图鉴数据契约再修复——inbox 免费回信记忆取 id 错误（字符串取 .id 得
           undefined 回退成匹配键，写入 "brave" 等英文 id）；inbox 2 组分支互斥记忆
           （诗雨·凌晨 / 夏织·教练）共用 id → 拆分独立；性格画像补齐 8 维度中文映射与
           默认结构（careful/patient/calm/creative 原以英文键名显示）；consistency 唯一性
           契约升级为对象 + 字符串全覆盖，新增 personality 白名单契约（共 39 项）
   v3.3.5：交互 / 无障碍 / 设置面板修复——打字机对白区改用 aria-busy（避免屏幕阅读器逐字
           播报）；修复 settings.sfx 不存在导致音效总开关恒假，改为按音效音量判定；设置面板
           新增「背景音乐音量」滑杆；perspective-layer 补 class（视角浮层不再逃过交互锁/清理）；
           minigame 节点隐藏对话框；删除选项空回执死代码；新增 settings 键白名单契约（共 40 项）
   v3.3.6：inbox 限时消息倒计时持久化（首次打开时间戳，反复开关不再无限重置）；浮层焦点
           陷阱（Tab 不再逃逸到背后顶栏/标题）；快进模式「跳过已读」自动连跳；localhost 也注册
           Service Worker（e2e 可覆盖）；删除 engine.js 中与 js/games 重复的 66 块 node schema
           注释（-904 行，纯体积）；e2e 补 SW/焦点/倒计时断言
   v3.3.7：图鉴记忆标题补全 + 多周目文本扩展——inbox / 自由回信 / 视角三处字符串 memory
           写入补传 title（15 个 memoryTitle），图鉴卡片不再显示 id；d4_night_family×2、
           d10_senior_slip×2、afterword_entry 补 loopText（40→45 节点）；consistency 新增
           memoryTitle 覆盖与 loopText 结构契约（共 42 项）
   v3.3.8：多周目文本继续扩散——三条女主线高信号节点补 loopText（sy_9 / sy_13_good /
           sy_11_bad / xz_7 / xz_9 / xz_14_good / sn_6 / sn_9 / sn_13_good，共 45→54
           节点），均按「加深不反转」原则书写；引擎运行时无逻辑改动
   v3.3.9：多周目文本再扩散——共通线 day2 与后日谈高信号节点补 loopText（d2_library_8 /
           d2_field_5 / d2_art_3 / d2_senior_easter_3 / d2_senior_easter_4 / afterword_three /
           afterword_4 / afterword_stamp / afterword_autumn / afterword_wall，共 54→64 节点）
   v3.3.10：键盘无障碍 + 数据统计——选项/信件按钮支持方向键移动、Enter/Space 确认、数字键
            1-9 快选，并补 role/aria-label/aria-keyshortcuts 与 :focus-visible 焦点环；
            新增「数据统计」浮层（剧情进度/结局/CG/关键词/合成/记忆/周目/累计时长）；
            累计时长写入独立 STATS_KEY（不碰剧情 flags）
   v3.3.11：CG 大图查看器——图鉴中点击已解锁 CG 弹出放大视图（上一张/下一张、Esc/点击空白
            关闭；浮层 class 以 -layer 结尾，纳入交互锁与返回标题清理）
   v3.3.12：设置扩展——新增「减少动效」开关（关粒子 + 停动画过渡，与系统 prefers-reduced-motion
            叠加）与「界面字号」缩放（--ui-scale 应用到对白，0.9–1.3）；均纳入 DEFAULT_SETTINGS
            与设置键白名单契约
   v3.3.13：存档增强 + 新手引导——存档槽支持重命名（name 字段）/ 单槽导出 / 导入（本地 JSON）；
            新档首次进入弹出可跳过的新手引导（tutorialSeen 标记，只出现一次）
   v3.3.14：多周目文本 Phase 2 起步——学姐线 13 个高信号节点补 loopText（senior_2/3/4a/4b/4c/
            5/6/7/8/10/11/14/ending，64→77 节点），按「加深不反转」原则书写；纯数据改动
   v3.3.15：真实 BGM 落地——5 个场景 mood 接入自托管免版权 Ogg 曲目
            （audio/bgm/daily|bright|sad|calm|active.ogg，Patrick de Arteaga，CC BY 4.0）；
            双 audio 元素交叉淡入淡出 1.2 秒，循环播放；自动播放被拦截时等用户手势重试；
            音频缺失/解码失败回退原程序化配乐；SW 预缓存加入 5 首曲目（离线可听）
   v3.3.16：CG 位图支持——CGS 条目新增可选 img 字段（优先于内联 SVG），图鉴卡片与大图
            查看器统一走 cgArt()；首张样张「走廊的初次相遇」接入 AI 位图，用于确认美术风格
   v3.3.17：CG 位图全量接入——11 张 CG 全部换成 AI 位图（1600×960 JPEG），
   v3.3.18：Pages 失同步止血——gh-pages 分支改为纯重定向页跳转唯一正式源
   v3.3.22：loopText 批次一——真结局线 15 节点补三周目文本（true_* / true_break_*，该线仅 loopCount≥3 可达，写成 [原文, 三周目版] 两段式，主题：三个春天各走一段）；77→92
   v3.3.23：loopText 批次一补齐——真结局线前 6 节点（true_end_entry~true_6）补三周目文本，批次一合计 15 节点（71→92）
   v3.3.24：loopText 批次二——后日谈 10 节点三段式（初周/又一年/更深的平静，86→92→102）
   v3.3.25：loopText 批次三——女主线 bad/normal 18 节点三段式（102→120，达成 ≥120 目标）；bad 分支变体含「话一旦出口就只属于听的人」级反思，outcome-neutral 不强迫重选
   v3.3.26：双「她说」句式清零——长链 34 处双排比节点改写为多形态转述（动作比划/纸条/引语化/神态补句，每篇至多一次「她说」），外加 10 处失败安慰文案引语化；累计 44 处
   v3.3.27：选择回响落地——带 value 的选项落盘 saveLetter（echo:节点 id），历史面板改双 Tab（对话 / 回响），回响按时间倒序显示选择所在节点与内容
   v3.3.28：结局注释 + 关键词/记忆审计——12 结局补 note（图鉴卡片显示分支点/达成条件），关键词加稀有度分层（普通/稀有/隐藏，卡片带标签），记忆图鉴按获得时间倒序
   v3.3.29：CG 全量转 webp（2.5MB→1.3MB，-48%；jpg 源删除，script.img 路径与契约同步）
   v3.4.0：立绘位图管线——PORTRAIT_BITMAPS 清单（webp 存在即用 <img>，缺失回退内联 SVG），engine 与 direct.js touch 立绘双接入；素材到位后在清单加 id 即上线
   v3.4.6：「她说」密度抽检——连续节点开场句式微调（d7 三连），双「她说」保持 0；结论：抽检制替代全局改写（单「她说」为正常叙述密度）
   v3.4.1：发行准备——tools/pack-itch.sh 一键打分发 zip（2.3MB），关于页加 gitee issues 反馈入口
   v3.4.5：loopText 批次四（筛选制）——女主线 good 链 6 + 共通线关键对话 6（120→132）；序章情感节点已被其他模型覆盖（跳过）
   v3.4.2：性能 B1/B2——saves/script/engine 三脚本 preload（首屏解析提速）；立绘阵容签名预合成（同阵容节点跳过重建，消除入场重放与闪动），backToTitle 清签名
   v3.4.7：引擎 UI 拆分——14 个浮层渲染器迁至 js/ui/panels.js（工厂 + ctx 注入），engine.js 3,208→2,414 行；交互层（选项/信件/回声/视角）与状态机耦合深保留引擎
   v3.4.8：reduce-motion 三组合验证（系统/设置双通道独立生效无冲突）；版本号补同步（上轮提交遗漏 bump，一致性测试未覆盖 docs 先行的情况）
   v3.4.9：e2e 全图运行时走查——tests/browser/graph.e2e.mjs（441 节点逐一执行，chromium 28.1s / firefox 28.5s 双绿，坏节点 0）；走查发现并修复真缺陷：迷你游戏浮层挂 body 逃出引擎清理/减动效作用域 → 改挂 #game
   v3.4.10：SW 每 5 分钟探新版本、controllerchange 时 flashHint 提示刷新（PWA 更新通道）；关于页折叠「版本更新」（GAME_CHANGELOG，首条=当前版本由契约锁定）
   v3.4.11：loopText 终批——afterword 全部 21 + 路线入口 4 + 序章情感 5（132→162），loopText 计划完结：剩余缺口（d 链玩法 prompt 195 / 转场短句）明确不做，理由入档
   v3.4.12：学姐线叙事级通读报告（24+11 节点全文走查：入口门槛/时间线/影子设定/知识顺序/分支流全部自洽，无修复项；两处设计观察留档）——纯文档版本
   v3.4.13：已读快通——快进中已读玩法 300ms 自动中性收尾（无加成不写记录直达 next，点提示条可保留重玩），GameKit 统一层 88 玩法受益 + 3 基础小游戏按 50 分收尾；二周目重玩 40 分钟→约 10 分钟（选项/信件仍必停）
   v3.4.14：全结局可达性契约（13 结局 BFS 全绿，运行时门控入口特设根）+ 移动视口走查（VIEWPORT=390x844，441 节点 0 坏）+ BGM calm 组补漏（学姐夜戏 8 场景不再配日常曲）
   v3.4.15：d 链 loopText 轻量层——15 锚点（循环仪式 2 + 旧物/节奏/归位章关键道具 13），2 段式一句既视感（162→177）；配合 v3.4.13 快通，重玩路径的「这一轮我又来了」氛围闭环
   v3.4.16：玩法可读性——89 个玩法统一说明栏（操作/目标/提示三行，首次展开可折叠，js/game-help.js 数据驱动）+ 全部玩法「跳过这个玩法」按钮（中性收尾不写记录）；3 个基础小游戏提示补全；新增「每个玩法必有三行说明」契约
   v3.4.17：试玩发现修复——①快通条被玩法 innerHTML 覆盖（改挂 #game 兄弟节点，v3.4.16 修说明栏时同坑漏改）；②direct.js 10 个玩法 createShell 漏传 nodeId（快通/跳转收尾失效）；③同节点重复 gotoNode 叠浮层（记录，引擎防重入设计）
   v3.4.18：同节点 gotoNode 防重入收口——条件修正为「游戏内 + 非读档 + 同节点」（原条件引用不存在的 el.game 从未生效）；读档 restoring 例外保留
   v3.4.19：玩法说明补「收尾」行——71 个带确认按钮的玩法 last 字段（按钮文案从代码实测提取，如「成型解读」「敲击试音」「就这色」；rhythm/collect 等自动收尾型注明无需点按钮）+ 绿色收尾行渲染 + 契约
   v3.4.20：视角切换名副其实——补 12 个高信号视角节点（诗雨 4/夏织 3/苏念 3/学姐 2，合计 13 个，此前全剧本仅序章 1 个）；门槛字段改名 requiresMemoryId/gateTitle（与记忆定义语义分离）；新增「门槛记忆必存在」契约
   v3.4.21：确认按钮可读性——灰置时自动补 title「还没完成交互——XX 目前不可用」+ aria-disabled + 虚线边框（MutationObserver 随按钮 disabled 变化同步，cleanup 断开）；玩家不再面对一个不知为何灰的按钮
   v3.4.22：快进不再被视角节点阻断——perspective 从「互动节点」降级为「可选补充内容」：快进中已读节点照常连跳（👁 按钮共存，想看可主动点）；视角节点从 1 增至 13 后此项影响面放大
   v3.4.36：视觉审计修复四连——P1 首屏 FOUC（boot 屏移除后到 style.css 生效前标题页裸奔，index.html 内联标题页关键样式封住间隙）；P2 旁白时说话人名牌空置残留（无 speaker 隐藏名牌，主对话+信件两路径）；P6 手机竖屏顶栏溢出（≤480px 再折叠收件箱/统计进 ⋯ 抽屉、单行不再换行压住心条，⋯ 展开时收起心条）；P7 CG 查看器无加载占位（大图拉取数秒全黑像坏掉，加 spinner onload 移除）。来源：两轮真实浏览器截图审计（docs/20261107-0040）
   v3.4.47：合规与安全基线——新增 NOTICE（第三方素材许可）、PRIVACY（本地存储/无上传）、
           字体 OFL 全文；nginx 安全头（HSTS / Permissions-Policy / COOP / CORP）纳入部署补丁
   v3.4.46：商业级验收修复——移动端顶栏触控恢复 44px；SW 首装只预缓存 23 项核心资源，
           字体/图标 activate 后后台预热；robots.txt/sitemap.xml 上线；nginx 静态资源与未知路径
           404 语义、gzip 与长缓存写入部署脚本，避免发版回退
   v3.4.56：持续集成与账号服务加固——测试流水线扩成全量（16 套加 Firefox 内核；此前只跑静态契约
           与语法，引擎回归红了四天没人发现）；密码哈希改异步，一次校验不再阻塞整个服务；
           客户端地址只取可信代理写入的最后一项；未处理异常后退出、由容器重启；数据库与备份
           文件权限收紧为 600；定期清理孤儿审计记录；网页服务器关闭版本号回显；
           隐私说明补上自动同步与历史版本。游戏本体没有玩法与剧情改动
   v3.4.57：防嵌入加固——8090 与 2096 两个 nginx 站点都下发 X-Frame-Options: SAMEORIGIN
           与 Content-Security-Policy: frame-ancestors 'self'，页面不能再被别的站点用 iframe 套住；
           每个站点各建一份 security_headers.conf，server 级与每个 location 都引入
           （location 自己写了 add_header 就不继承 server 级）；补丁脚本离线测试扩到 9 个情形
   v3.4.58：账号版本号实时读取——/api/health 不再缓存启动时的 VERSION。部署脚本只在 server/
           有变化时重启容器，纯版本号发版会让健康检查一直报旧版本；改为每次请求读一次小文件
   v3.4.59：发版自检脚本——tools/verify_release.sh 一次核对站点与账号版本、健康检查、防嵌入
           响应头、缓存仓版本、敏感目录是否 404；任何一项不一致直接非零退出，不再靠手工
           curl 两条地址。脚本自带 6 个离线情形测试，并接入持续集成。无玩法与剧情改动
   v3.4.60：部署后自动自检——盒子部署脚本在站点与账号健康检查通过后，再跑一次公网自检；
           失败不自动回滚（nginx 头、DNS、缓存不在仓库里，回滚解决不了），写日志并记录告警，
           每个新提交只记录一次。离线流程测试补了「自检通过」「自检失败只告警」两条
   v3.4.61：告警日志转义修复（演练发现）——线上制造一次自检失败后，旧告警通道返回 400：
           失败原因里带英文双引号（如 name="gayme-account-api"），手工拼的 JSON 被截断；
           改用 JSON 序列化，并只保留前 3 条失败，避免日志过长。离线测试增加「载荷必须是合法 JSON」断言
   v3.4.62：部署失败也告警——此前只有公网自检会记录外部告警，拉取、备份、健康检查失败只写日志。
           现在这四类失败都会写「部署告警」日志，同一故障只写一次（拉取失败恢复后清标记）；
           告警文案按类型区分，正文继续走 JSON 序列化。离线流程测试补备份失败、回滚告警与去重断言
   v3.4.63：空闲运行巡检——部署脚本在「没有新提交」时也检查 8090 首页、账号 /api/health
           的 database 与 2096 证书剩余天数；异常写「运行告警」日志，恢复后清标记并写「运行恢复」。
           同一故障只写一次，避免每 3 分钟刷屏；没有账号容器或 2096 未开 TLS 时对应项跳过
   v3.4.64：备份恢复演练排期——每周日 04:10 自动把最新备份恢复到临时实例，校验健康检查与
           users/saves 表可读；原来只有手工 --verify 才会演练，备份是否可用长期没人验证。
           备份脚本的告警文案只保留关键信息，与部署脚本保持一致
   v3.4.65：备份脚本离线测试——用假 docker/curl/crontab 覆盖恢复演练成功、无备份、临时实例
           起不来、健康检查失败，以及计划任务两条的安装与幂等；缺备份/实例失败也会写告警日志。
           测试接入 CI，备份链路不再只靠手工验证
   v3.4.66：公网探针——空闲巡检每 30 分钟核对公网 /VERSION 与本机一致，补上盒内检查看不到的
           DNS、域名与边缘缓存问题；不一致推「运行告警」，恢复后推「运行恢复」。没到探测间隔时
           不会把已有公网告警误判为恢复
   v3.4.67：部署并发锁——cron 每 3 分钟一次，而一次部署可能超过 3 分钟；加 flock 后同一时刻
           只允许一个实例同步/重启/写失败记录，拿不到锁的那轮直接跳过。备份测试补假 df，
           不再受本机磁盘使用率影响
   v3.4.68：锁超时告警——部署锁持有超过 10 分钟时，拿不到锁的那一轮推一次「部署告警」；
           正常部署实测 2–13 秒，阈值留足余量。恢复拿锁后清标记，以后真再卡死还能再提醒
   v3.4.69：阶段进度——部署进行到拉取、备份、同步、重启、健康检查、自检、回滚等阶段时写
           deploy.phase；锁超时告警能指出停在哪个阶段，并用锁开始时间排除上一轮残留
   v3.4.70：阶段心跳与命令级进度——deploy.phase 增到四列，细分到 rsync、docker restart、
           健康检查具体请求等命令；后台每 5 秒刷新 deploy.phase.beat。锁超时告警同时给出
           当前命令与心跳是否停止，能区分「命令慢」与「进程卡死」。离线测试补慢备份观察
   v3.4.71：账号容器降权——sakura-account 从 root 改为专用 UID 10001 运行，数据库、WAL、
           备份目录一并交给该 UID；容器去全部 capability 并禁止提权。新增可重复的
           box_account_harden.sh（备份、旧容器保留、健康失败回滚）与 6 情形离线测试
   v3.4.72：心跳开销可观测——deploy.phase.beat 增第三列「本轮写入次数」，部署退出时把
           次数与收尾阶段写入日志；新增 heartbeat_stats.sh 汇总运行轮数、成功部署轮数、
           平均与单轮最大写入，供长期判断是否需要调大心跳间隔。心跳本身不额外写文件
   v3.4.73：16 张美术全量重制——11 张 CG（1600×960）+ 5 张立绘（高 1536，RGBA）统一换新；
           仅用智谱 CogView 生成、LaMa 修掉右下角「AI生成」水印、rembg 抠立绘；
           CG/立绘 URL 增加 ?v=3.4.73 绕过 immutable 缓存，页面媒体缓存仓升到 v2
   v3.4.81：旧档兼容进常规门禁——四份历史旧档接入 npm test，断档即红；
           SW 更新条显示目标版本并加「稍后」；4G/后台 30s 联合复跑脚本（无玩法改动）
   v3.4.82：首屏传输拆分——8 个 js/games/* 与 games.css 移出首屏，进入玩法节点时按需 import；
            GameKit 先注册占位 handler，engine 的通用分发与 triage/wall/proofread 分支零改动；
            SW 核心层保留全部玩法 chunk，离线仍可切任一玩法（无玩法/剧情/数值改动）
   v3.4.91：缓存头可控性收口——Pages 加 _headers 并实测（GitHub Pages 不读取，声明文件 200
            但响应头不变）；jsDelivr 查询参数/端点逐项测试均不能改 cache-control/CSP；
            新增 check_headers 门禁（可控头缺失 fail、平台限制只 warn，verify_release 只告警）；
            7 项缺失全部归平台限制，不假装修复（无玩法改动）
   v3.4.93：离线与 SW 更新链路——新 SW 安装后停在 waiting，页面提示后再 skipWaiting，
           控制器切换完成才刷新；旧核心缓存与旧 chunk 随 activate 清理；静态资源 404/5xx
           按路径回退缓存，导航断网无缓存时返回可见离线页；懒加载器记录 CSP 拦截的具体指令
   v3.4.96：首屏预算与流畅度——critical CSS 只保留 boot/标题页内联（≤14KB），完整
           style.min.css 以 media=print 非阻塞加载；vendor+app 合并为单 main.bundle.js，
           首屏目标 3 请求/≤200KB；核心字体移出首屏（首次交互或 8 秒后加载）；
           CG/立绘新增 AVIF + 480/800/1600（立绘 384/768/1536）响应式变体，按视口选档。
   v3.4.95：首屏字体预算——Regular 拆为 110KB 核心片 + 6 个正文分片（每个 ≤120KB，
           首次交互后才插入分片 CSS 并按 unicode-range 取用）；Bold 移出 SW 预热、保持
           font-display: swap；app 三 chunk 合并为单 app.bundle.js，首屏目标 4 请求。
   v3.4.94：PWA 安装与可访问性——manifest 补 192/512 maskable 与三条启动快捷方式；
            iOS 180 图标 + 24 张启动图；安装性 CDP 0 错误、离线快捷方式可开首屏；
            17 条玩法路由补可聚焦顺序/角色标签，Esc 关闭浮层，正文对比度提升，
            系统减动效全页关闭动画；4G 首屏预算与 Lighthouse PWA/a11y 门禁（无剧情改动）
   v3.4.92：页面内安全兜底——meta CSP 补注释并固定六条核心指令；外链 JS 全部加 sha384
            SRI 与 crossorigin，integrity.json 由 gen_sri 落盘；check_headers 增 SRI/CSP
            校验，负例补到 18 项（不改默认源、无玩法改动）
   v3.4.90：跨浏览器同条件对照——cold-connection 接 Chromium/Firefox/WebKit，记录 pageerror
            与失败资源；新增 cross-browser 汇总（缺一家即失败）与缓存头审计（缺头只告警）。
   v3.4.89：story 首图与趋势做实——cold-connection 加 --flow=story，点新游戏后推进到
            首张 CG/立绘并单独记 story-first-image（标题页 first-image 仍为 null，无图即失败）；
            探测趋势只用真实归档、缺日期写“无归档”；门禁负例补到 11 项（无玩法改动）
   v3.4.88：首屏可复现分布——cold-connection 工具入库并参数化（--url/--runs/--label），
            记录 remoteIP、最慢资源、age/x-cache 与分段 TTFB；app 内加 dcl/首屏 JS/首图/可交互
            performance mark；探测按日归档并出 7 天趋势；门禁负例补到 9 项（含连续 3 次失败告警
            干跑）；历史结果保留 7 天（不改默认源、无玩法改动）
   v3.4.87：冷启回退归因——边缘缓存已 HIT（age 3209s）而 VM 出口 P95 4721ms，
            本机直连 P95 3039ms，判定为本地出口/链路波动而非边缘冷缓存；发布门禁补
            tag/只改 chunk/commit 不存在等 7 个负例，probe 改 8s 并支持 HEAD 失败降级 GET，
            结果保留 7 天（不改默认源、无玩法改动）
   v3.4.86：CDN 切换可验证/可回滚——部署后校验 app.chunk0 的 URL commit 与 manifest 一致；
            新增 chunk 变更必须换 commit 的发布门禁、jsDelivr 三 chunk 可达性探测（警告不阻断）；
            完成 GitHub Pages 手动切换与回滚演练（不改默认，无玩法/剧情/数值改动）
   v3.4.85：静态源 A/B 与包体拆分——同一份 v3.4.84 app 包在 Instabox / GitHub Pages /
            jsDelivr 各拉 5 次，jsDelivr 中位 69.4KB/s（Instabox 14.2KB/s 的 4.9 倍），
            静态 JS 切 jsDelivr；app 拆成 3 个 ≤60KB（br）chunk，vendor 独立，首屏 5 个关键请求
   v3.4.84：首访降并发——CSS 内联、JS 合成 vendor + app 两包、字体/图标延后；
            首屏关键请求 13→3，并保留 v3.4.83 的指纹与 SW 延后（无玩法/剧情/数值改动）
   v3.4.83：首访冷启动定位——确认 7461ms 不是 script.js 体积或 h2 复用缺失，而是首连接/平台
            边缘 TTFB 抖动；静态资源加构建内容指纹、关键三件 preload、SW 注册移到 load 后
            （无玩法/剧情/数值改动）
   v3.4.80：存档兼容与更新提示——v3.4.70/73/76/78 四份旧档在 3.4.80 继续游戏与槽位读档
           均不丢进度（4/4、28 项断言）；SW 更新改为常驻「有新版本，刷新后生效」刷新条，
           回前台也探一次；4G 1.6Mbps/RTT150 线上首屏 4.69s，未触发 8s 内联阈值
   v3.4.79：弱网/后台近似验收收口——切回前台时恢复被挂起的 AudioContext 与 BGM
           媒体元素（仅生命周期恢复，不改玩法）；补 Android --dry-run 与参数校验
   v3.4.78：GPU 降级回归固化——CI 固定 SwiftShader 断言黑名单命中 + no-blur；
           perf 增 4× CPU 帧时间采样，记录 median/p95 并校验阈值契约（无玩法改动）
   v3.4.77：弱 GPU 自适应降级——8 核但 GPU 名称命中黑名单（SwiftShader/llvmpipe/老 Mali 等），
           或 600ms 帧时间采样中位数 >22ms 时，同样自动加 no-blur；三态设置不变
   v3.4.76：低配自动关模糊——blurAuto 默认开，4 核/4GB 及以下自动给 body 加 no-blur；
           设置改三态（自动/始终开启/始终关闭），手动选“始终开启”即覆盖自动降级
   v3.4.75：键盘选项导航修复（P1 实测缺陷）——焦点落在选项按钮上时，全局 keydown 的
           isEditableTarget 把 <button> 当输入控件直接 return，方向键移焦与 1-9 快选全部失效；
           改为「焦点在 #choices 内」放行，菜单按钮仍走原生激活，不抢 Space/Enter
   v3.4.74：发布前文档与许可收口——新增 LICENSE；NOTICE 更新 16 张 AI 素材来源与使用范围；
           关于页补充 AI 辅助生成说明；版本号与缓存随版本同步（无玩法改动）
   v3.4.55：云存档数据安全——修复四条实测可复现的存档丢失 / 串号路径：空存档与收集进度变少
           不得覆盖云端（服务端 + 前端两道保护）；本机存档记归属，换账号不串号；清空本机后
           自动同步暂停；自动同步失败一律可见。新增云端历史版本（每账号保留 10 版）；
           账号功能改由部署决定（仓库默认关闭，纯静态部署不再探测接口）；盒子部署脚本入库，
           带部署前备份、站点完整性检查与自愈
   v3.4.54：梦境碎片提示修复——提示条移到屏幕上方，不再遮住场景正文；碎片提示改显
           玩家可读的碎片文本（不再暴露 dream_shard_* 内部 ID），停留时间延长到 2.6 秒；
           同一时间只保留一张梦境场景卡，连点不再叠卡
   v3.4.53：可选账号与云存档——新增同源 Node/SQLite 账号服务（注册/登录/一次性找回码/
           设备管理/云存档 revision 冲突检测），设置页接入账号 UI；游戏本体仍可纯静态离线运行，
           服务不可用时本地存档不受影响；新增账号 API 24 项集成测试与浏览器 e2e
   v3.4.52：稳定性收尾——gotoNode 入口统一清理残留玩法浮层（此前仅 newGame/读档/后日谈清），
           程序化跳转与极端时序不再叠加旧层；顶栏补 role="navigation"；部署期注入站点 origin
           （og/robots/sitemap 随盒子域名自动改写）；nginx 补 text/markdown，NOTICE/PRIVACY 不再被下载
   v3.4.51：字体与缓存修正——按当前 1909 字符集重建 Noto Serif SC 子集（1722→1868 字形，
           丢失的 127 个常用字归零：曲/跨/纳/讲/绝/英…）；字体 URL ?v= 3.2.4→3.4.51 强刷；
           nginx 为 manifest/robots/sitemap 增加精确 location，不再吃 immutable 一年缓存
   v3.4.50：低配可玩性——新增「设置 → 界面模糊」开关（blurEffects，默认开）：关闭时给 body 加 no-blur，
           摘掉常驻对白框/选项层/心条/日程条与全部 *-layer 玩法浮层的 backdrop-filter 并压实底色；
           软件渲染实测 48.1ms/66.7ms(p95) → 16.7ms/16.7ms；分享卡片改为以 og:url 为单一真源
           （域名迁移后曾指向 525 的旧域名），新增 scripts/check-meta.mjs 部署后校验；
           playtest 点击预算 2s→8s 并统计慢点击；部署补丁给 /qa-results/ 返回 404
   v3.4.49：loopText 第三批（收官）13 节点——学声/脉搏/雾窗/摆糖/调钟/夏织冲刺/苏念两幕/风铃/回声定位/电报/钟摆/星图；201→214 处，d 链玩法节点 loopText 缺口自 v3.4.11 搁置至今正式清零（37→0）
   v3.4.48：内容安全策略（CSP）基线——index.html 末尾的 inline SW 注册外置为 js/sw-register.js（逻辑一字未改），页面从此零内联脚本；新增 CSP meta：script-src 'self'（严格）、style-src 保留 'unsafe-inline'（首屏关键 CSS 与浮层内联样式）、img/media/connect 含 blob:（页面侧媒体缓存的 blob 直供与导出下载）、object-src 'none'、base-uri/form-action 'self'；frame-ancestors 不能走 meta，由 nginx COOP/CORP 承担；sw-register.js 纳入预缓存（一一对应契约）
   v3.4.45：loopText 第二批 12 节点——第 4 日玩法节点全收（倒影/茶/星图/骰子/纸船/碎字/雨鼓/拨号/诗雨开场/拼诗/苏念配色）+ 调香；189→201 处，d 链玩法节点缺口 25→13
   v3.4.44：商业级测试基建——新增持久化完整性 e2e（npm run test:persistence：自动进度防刷新/存读档往返/多槽位/旗标跨刷新/导出导入 roundtrip/损坏存档防御/跨标签写冲突/快存快捷键，8 项）与离线端到端 e2e（npm run test:offline：SW 接管启动+媒体缓存离线供图，不设跳过分支）；window.__game 补暴露 snapshot/quickSave/saveToSlot/loadFromSlot/openCgViewer（纯暴露供测试与调试）
   v3.4.43：内容与音效——d 链玩法节点 loopText 首批 12 个（拼图/气味/触碰/温度/呼吸/折信/时间胶囊/光绘/茶渍/光影/调色/口风琴，各 2 段既视感变体，177→189）；音效调优：记忆解锁改配风铃采样、关键词解锁改配翻页采样（原先只能听程序化合成，采样缺失仍回落）
   v3.4.42：手势玩法首次演示——涂抹/拖动类玩法（拓印/茶渍/光影）首次进入时在画布上放 2.6s「手指划过」动画示意 + 一句提示，玩家一动手立即消失；每种玩法只演示一次（localStorage 记忆）；GameKit 层统一实现，玩法零改动；减少动效模式下静止显示
   v3.4.41：媒体离线缓存——新增 js/media-cache.js（页面侧 Cache API + blob URL，不经过 SW 拦截、不影响 Firefox 稳定性）：在线空闲预热 BGM×5 + CG×11 + 立绘×5（约 15MB，并发 2，省流模式跳过）；BGM 曲目失败先换缓存 blob 再回程序化兜底；立绘失败先试缓存再回 SVG；cgArt 的 img 统一挂 data-mc 由 document 级 error 委托兜底（CG 查看器/图鉴缩略图零改动受益）。此前离线时 BGM 沉默、CG 空白、立绘降级
   v3.4.40：流程与打磨——发版 checklist 固化（docs/发版流程.md + pre-push 提醒，根因：并行线漏发 HF 落后 3 版）；GitHub Actions 纯测试 CI；塔罗逆位 P9（整卡旋转改仅牌名倒转，消除牌名与标签重叠）；CG 卡片加载态（aspect-ratio 占位防跳动）；导出按钮 currentSession 双写去重（provider 已统一注入）；缺陷回归跳过单列计数
   v3.4.37：深度审查修复——线索热点补挂载、合成词/收件箱导入 XSS 转义、备份导出补当前会话、
           导入后统一切回标题、音量滑杆即时生效、温度跳过恢复背景、玩法确认幂等与 BGM 全轨清理
   v3.4.39：跨标签与离线加固——槽位写入前重读并按 storage 事件重载聚合对象，避免旧标签覆盖新存档；
           导航不再运行时缓存 HTML，离线只回安装成功的预缓存；运行时缓存限制在 js/css/fonts/icons 白名单
   v3.4.38：数据与离线加固——导入前校验槽位/自动存档/收件箱/合成词结构，非法备份整体拒绝；
           导出标记无法读取的键；离线立绘回退内联 SVG；后台不再补排过期 BGM 音符；部署脚本兼容暂存目录差异
   v3.4.25：学姐线入口门槛放宽——day2_choice「★ 旧校舍后面（？）★」由 playCount >= 1 改为 playCount >= 1 || loopCount >= 2（playCount 只在真结局 +1，走普通结局的玩家原本永久看不到入口）；新增门槛契约四项断言；新增 tests/browser/playtest.e2e.mjs 五画像点击驱动试玩（npm run test:play）
   v3.4.24：PWA 注册健壮性 + 真人试玩工具——index.html 的 SW 注册补 reg 判空（register 返回 undefined 时原代码 reg.update() 抛 TypeError，连带跳过 controllerchange 监听）；新增 .playtest.mjs 三画像真人模拟器（懒人全跳过/认真操作/探索），发现剧情浮层被误判为玩法、玩法确认按钮定位错误等测试侧问题
   v3.4.23：视角门槛支持互斥记忆数组——苏念三个视角原借用林诗雨记忆作门槛（逻辑错配），改为 [苏念·海报·取景, 苏念·一笔·用力, 苏念·一笔·安静] 任一解锁即可；契约同步支持数组写法
   v3.4.26：SW 首装去重——PRECACHE 的 js/css 条目改为与 index.html 相同的 ?v=<VERSION>（原先裸路径导致首访同批代码下载两次，实测 2,341KB→约 1.3MB）；bump 工具同步预缓存条目；新增「预缓存与页面版本化资源一一对应」契约 + e2e 裸路径断言
   v3.4.27：移动端触控与动态视口——#game 改用 100dvh（移动浏览器工具栏伸缩时不再裁掉底部）；新增 tests/browser/mobile.e2e.mjs（390×844 真触控：8 个代表玩法挂载/说明栏折叠/跳过收尾、存档浮层开关与边界、零横向溢出、零控制台错误）；Firefox 双内核 e2e 与 441 节点全图走查实测通过（无引擎改动）
   v3.4.28：自动存档失败不再静默——连续 2 次写入失败（配额满/隐私模式/WebView 存储压力）提示一次「自动存档不可用：请在设置 → 数据备份 导出 JSON」，同会话不重复；新增静态契约（契约 47→48）
   v3.4.29：立绘位图全量上线——5 名角色 AI 立绘（纯白底生成 → 泛洪抠图 → 透明 webp，高 1536），PORTRAIT_BITMAPS 清单五项启用；SW 媒体层新增 /assets/portraits/ 路由（跨版本复用）；新增立绘清单与文件一致性契约（契约 48→50）
   v3.4.30：发行物料与分享卡片——生成 itch 封面 630×500 与 5 张 1280×720 截图、copy.md 文案（tools/make-itch-assets.mjs 可复现）；og:image 改绝对地址并补 og:url/og:site_name/twitter:image，社媒分享不再丢图；新增分享卡片契约（契约 50→51）
   v3.4.31：真实音效落地——8 个 CC0 录制采样（点击 / 翻页 / 信纸 / 成功 / 失败 / 风铃 / 环境雨蝉，
           约 187KB）进 audio/sfx；playSfx 采样优先、解码失败回落程序化合成；雨/蝉随场景切换播放，
           风铃接入 windchime 玩法；关于页补 Kenney 与 OpenGameArt 作者署名；新增两条静态契约（契约 51→53）
   v3.4.32：音量可试听——设置面板音效行新增「▶ 试听」按钮（播放信纸采样），滑杆松手也试听一次
           （音量为 0 不播）；窄屏允许换行并收窄滑杆，避免横向溢出；新增试听契约 + e2e 断言（契约 53→54）
   v3.4.33：回归审计修复——① SW：respondWith 全路径兜底（永不出 undefined / 不 reject），
           媒体资源改由浏览器原生加载（Firefox 拦截媒体 + 刷新取消请求会报 unexpected error，
           四组实验 6/6 vs 0/6），离线退化为「无 BGM/CG、立绘回退 SVG」；
           ② 移动端 3 玩法溢出修复（钢琴键宽自适应 / 倒影偏移按舞台宽度收敛 /
           糖块格子收敛 + 位置 clamp）；③ 说明栏收起按钮触控热区 26×16 → 40px；④ 文档计数对齐
   v3.4.34：远程收口——GitHub 备份源补齐到 c0e35e8（沙箱 git 走 GnuTLS，push 大包报
           recv error -110，改 http.postBuffer=524288000 + http.version=HTTP/1.1 后成功），
           gitee / gitcode / github 三远程 main 与线上 /VERSION 全部对齐 v3.4.34（无玩法改动）
   v3.4.35：远程命名定规——`origin` 固定指向 GitHub（Trae 关联仓库与云端克隆都认这个名字），
           gitee 改名后作为部署主源（发版需显式 git push gitee main），upstream 重置为 origin/main
   v3.4.3：发行闭环——pack-itch 补 audio（分发版含真实 BGM，10MB）+ .DS_Store 排除；CF 加速前置 play.sbbz.tech:2096（proxied → 源站 2096，nginx 同证书双监听）
   v3.4.4：回响扩展——自由回信（answers.content）与选择回响同列入回响 Tab；e2e 双内核（chromium + firefox，过滤 Navigated away 良性噪音），pre-push PREPUSH_E2E 同步
   v3.3.19：SW 三层缓存——核心层（html/css/js/字体/图标）install 预装 ≤1.5MB；BGM 与 CG 位图改运行时缓存（sakura-media 跨版本沿用），首装下载 11MB→1.3MB
   v3.3.20：本地质量门禁——.githooks/pre-push（push 前自动 npm test/syntax/diff，PREPUSH_E2E=1 加 e2e）+ tools/setup-hooks.sh 一键启用；bump 工具校验头注释行
   v3.3.21：服务器部署 v2——staging 预检 → symlink 原子切换 → 健康检查失败自动回滚
           （实跑验证：migrated 迁移 / prev 记录 / 线上 v3.3.21 ✓），sakura-rollback.sh 一键回退（服务器侧脚本，仓库无代码改动）
           oh.sbbz.tech:8080，Pages 源切换至 gh-pages；README 单源化
            样张改名 cg_meet_shiyu.jpg 统一命名；SW 预缓存补齐 11 张（离线图鉴可用）；
            内联 SVG 保留为无位图时的兜底渲染路径
   ======================================== */

(function () {
  "use strict";
  // v3.4.99 诊断：main 解析完、engine 顶层开始执行；与 main-start 的差值即解析/编译。
  window.__gaymeMark?.("engine-start");
  // v3.5.12：#2 启动脚本拆分——标题门面由 saves-title.js 先挂到 window；
  // 完整存档系统在 post.bundle 里增强同一个对象，引擎闭包始终读它。
  const Saves = window.Saves || {};

  /* 运行时版本号（renderAbout 等展示用；由 tools/bump_version.py 同步） */
  const GAME_VERSION = "3.5.505";
  /* v3.4.10 更新日志（关于页展示）：首条必须为当前版本（tests/consistency 契约），
     bump 版本后在此追加一行 */
  const GAME_CHANGELOG = [
    { ver: "3.5.505", note: "外部导入的超长/emoji 存档名重命名时切成孤立代理项：真实本地服务 + 320×480@130% + 真实 filechooser 导入 name=\"a\"×19+\"🌸\"+\"tail\"，槽位名原样 25 个码元进入存档（编辑框被程序化塞入超 maxlength 的值，随后输入被静默拦截），点「命名」编辑后回车，renameSave 的 name.slice(0,20) 正好切在 🌸 高代理项，存档名与槽位标题 isWellFormed=false（残缺字符）。修 js/saves.js 新增 SAVE_NAME_MAX=20 和 sliceSaveNameSafe（与 maxlength=20 的 UTF-16 码元口径一致，按 Intl.Segmenter 字素簇边界截断、放不下整个字素就停止），renameSave 与 importSlot 统一使用，导入名归一化为 19 个 a、well-formed 且编辑框不再超长，不切代理对/不拆 ZWJ 家庭 emoji。新契约 tests/save-name-emoji-505.test.mjs 3 条。" },
    { ver: "3.5.504", note: "注册后「登录设备」显示「暂无设备信息」直到刷新：真实本地账号服务 + 浏览器实测注册完成进账号面板不发 GET /api/account/sessions、设备 0 台；根因 doRegister 设 state.me/state.session 后直接 render()，漏了 refreshAfterAuth() 里的 await refreshSessions()，resetAuthState() 已把 state.sessions 清成 []。修 doRegister 在 state.me 赋值后 render() 前 await refreshSessions()（真实注册后 before 1 台设备 / 1 次请求，刷新前后一致）。设备行出现后账号面板 41 条文本实测 .acct-session-sub 的 rgba(255,220,235,0.5) 仅 4.41:1（11px 门限 4.5），按 v3.5.482 同款提到 0.60 后 5.82:1 达标。新契约 tests/account-register-sessions-504.test.mjs 4 条。" },
    { ver: "3.5.503", note: "CSS 伪元素可见玩法提示文字对比度不足：对比度工具只扫真实文本节点，漏掉 ::before/::after。真实像素探针 390×844 关首次说明遮罩实测：织梦空画布「——按下方碎片，把它们放进梦境——」14px rgba(220,200,255,0.3) 仅 2.19:1、拼图空板「把碎片放进来——」14px rgba(255,255,255,0.3) 仅 2.61:1、风铃「目标」10px rgba(180,100,80,0.6) 浅米底仅 2.03:1，均低于 4.5:1。修 css/games.css 改为实色 #c8b8e0 / #d8c8d0 / #7a2e1e，修后实测 9.36:1 / 12.35:1 / 7.64:1 全达标。新契约 tests/pseudo-label-contrast-503.test.mjs。" },
    { ver: "3.5.502", note: "账号操作 429 退避作用域越界：真实本地账号服务 GAYME_RATE_ACCOUNT=1、390×844 实测改密码第一次 401 耗掉 password 桶 1/1，第二次 429 后客户端把保存昵称/重新生成找回码/注销三个表单与云端恢复/刷新状态/退出确认按钮全禁用 15 分钟；直接 POST /api/account/profile 却返回 200 且昵称已改。根因 FORM_SCOPES 四表单共用 account 作用域、ACTION_SCOPES 把云端/设备/退出全挂 account。修 js/account.js：四个表单分别映射 account:profile/password/recovery/delete（对齐服务端 rateLimit 后缀），云端操作挂 cloud、设备退出/导出挂 sessions、退出确认挂 logout，互不连带禁用。修后同场景仅改密按钮禁用，真实点击保存昵称成功，找回码/注销/云端恢复/刷新/退出确认可用。新契约 tests/account-429-scope-502.test.mjs。" },
    { ver: "3.5.501", note: "后台自动同步撞云端冲突/数据保护后界面仍显示旧云端版本与旧收集进度：真实本地账号服务 320×480@130% 实测外部设备抢在自动同步 PUT 前写 rev2，自动撞 409 save_conflict 弹出冲突块写「rev 2」但「云端版本」仍 rev 1、提示「云端 1 项」（实际 2 项）；手动上传撞 409 修订号到 rev 4 但进度仍是 rev 3 的 2 项、提示「云端 2 项」（实际 6 项）。根因 v3.5.499 只给 doUpload 的 save_conflict catch 补了 rev/时间/大小，自动同步冲突/数据保护与手动数据保护 catch 未合并 e.data，且服务端冲突 409 未带 serverProgress。修 server/api.mjs 冲突响应补 serverProgress；js/account.js 抽出 applyServerSnapshot(data) 合并 rev/时间/大小/serverProgress（缺字段保留原值），doUpload 与 handleAutoFailure 共四条 catch 统一调用。修后复测自动冲突 rev 2 且「云端版本 rev 2」「云端 2 项」，手动冲突 rev 4「云端 6 项」。新契约 tests/account-auto-snapshot-501.test.mjs。" },
    { ver: "3.5.500", note: "关掉设置再点常规「从云端恢复」会误恢复旧历史版本：真实本地账号服务 320×480@130% 实测上传 rev1(k1)/rev2(k1,k2)/rev3(k1,k2,k3)，点历史 rev1「恢复到此设备」后直接用 ✕ 关设置（不点取消），重开旧确认块仍在；点常规「从云端恢复」确认框仍写 rev1、pendingRevision=1，确认后本机真被恢复成 rev1（k2/k3 丢失、restoredVersion=1、云端 rev3 未动）。根因设置页重开只重新 mount，模块级 state 未清 confirmDownload/pendingRevision/confirmGuard/confirmLogout 及对应 revealKind，常规 download 动作也不重置 pendingRevision。修 js/account.js：mount 重开清临时确认态（只清 confirm-* 的 revealKind，保留 conflict/guard/owner 待揭示）；常规 download 清 pendingRevision 与其它确认；restore-version/guard-force/logout/dismiss-conflict 互斥清理；afterUpload 成功收掉恢复确认。修后三档 0 缺陷 0 异常：重开无残留，常规恢复确认文案正确，确认后保留 k1/k2/k3、restoredVersion=null、cloudRev=3，确认块三档入屏（320 235~411 / 390 603~750 / 844 236~323）。新契约 tests/account-stale-confirm-500.test.mjs。" },
    { ver: "3.5.499", note: "冲突块「用本机覆盖云端」点后无效：真实服务 320×480@130% 实测点两次冲突块原样、cloudRev 仍 2、云端 revision=2/bytes=2065 无提示。根因 doUpload(true) 先被 localAlreadySynced() 误判已是最新（本机未改动场景），又不认 force 的 reconcileCloudAhead() 再次判冲突返回，到不了 force PUT。修 js/account.js：force=true 跳过这两道，force 交服务端事务（empty_overwrite/progress_shrink 仍由 allowEmpty/allowShrink 把守）；409 save_conflict catch 同步 state.cloud 修订号/时间/大小。三档实测本机改动场景 rev2→rev3 含本机关键词、本机未改动场景 rev4→rev5 且 records 与本机一致，冲突清零提示「已上传到云端」。新契约 tests/account-force-overwrite-499.test.mjs。" },
    { ver: "3.5.498", note: "设置页关闭时后台自动同步命中数据保护/云端冲突，重新打开设置看不到确认块：autoUpload 本机进度比云端少的分支未登记 revealKind 且 setMessage 抢滚到下方提示，重开设置 scrollTop=0，320×480@130% 数据保护块 1525~1789、按钮 563 起全部在屏外；且隐藏容器 isConnected 仍为 true，后台冲突/保护 render 会提前消费 revealKind，重开设置也不揭示。修：autoUpload 本地数据保护登记 revealKind=guard 并 setMessageQuiet；新增 isAccountPanelVisible 判 isConnected/#overlay.hidden/getClientRects，revealPendingBlock 隐藏时保留 revealKind，重开设置再滚入。三档实测后台保护块 320 155~419 / 390 562~757 / 844 212~323、后台冲突块 320 224~419 / 390 584~757 / 844 212~323 全入屏且按钮全可见，确认覆盖上传 rev5→rev6 成功。新契约 tests/account-auto-guard-reveal-498.test.mjs。" },
    { ver: "3.5.497", note: "历史版本恢复到本机后账号面板首屏看不到「自动同步已暂停」常驻提示，且恢复后点上传会被判已是最新、刷新丢状态：恢复时引擎导入处理器关闭设置层并先弹通用「备份已导入」，账号历史恢复提示走排队 flashHint，重开面板 .acct-message 为空、底部 pauseReasonText note 在 320 根坐标 2215~2316 / 390@130% 2054~2155 / 844×390 1494~1533；且恢复后 localMeta 指纹按本机写入+dirty 清空，点「上传到云端」被 localAlreadySynced 拦截提示「本机存档已是最新，无需重复上传」（云端仍是 rev2 未回传），restoredVersion 仅内存刷新/重登即丢。修：renderAccount 头部下新增 .acct-restored-banner 常驻横幅显示 pauseReasonText；历史恢复 flashHint 改 preempt 抢占 1800ms 立即替换通用导入提示；同步锚点写入 meta.restoredVersion 并在 boot/refreshAfterAuth 的 detectConflict 后由 syncRestoredVersionFromMeta 恢复标记与 autoPaused；localAlreadySynced 对 restoredVersion/meta.restoredVersion 返回 false；上传成功/云端恢复/退出写 meta 不带该字段自动清除。真实服务三档横幅入屏（320 252~404 可视 113~412）、刷新后仍显示且上传成功 rev2→rev3。新契约 tests/account-restored-banner-497.test.mjs。" },
    { ver: "3.5.496", note: "注册后归属冲突块停在可视区外：本机已有甲账号存档，退出保留本机并注册乙账号，保存找回码进入账号面板后 ownerMismatch 归属块需玩家自己滚动才看得到——320×480@130% 块 451~723（可视底 445）、390×844@130% 812~1034（可视底 784）、844×390@130% 384~502（可视底 350）。根因 doRegister 先渲染找回码页（view=registered），applyOwnerPolicy 登记的 revealKind=owner 被那次 render 提前消费；finish-register 切账号页时重新登记 owner 再 render。三档归属块完整入屏、两按钮可点；同时真实点击验证 owner-adopt 上传到当前账号成功、历史版本恢复确认块三档完整。新契约 tests/account-register-owner-reveal-496.test.mjs。" },
    { ver: "3.5.495", note: "登录成功后面板仍停在登录表单：v3.5.491 setBusy 改不重绘后 doLogin 成功路径漏 render()，访客表单自带 .acct-message，setMessage 只改提示不切账号视图；真实点击实测 state.me=true/view=account 但 loginForm 仍在、accountCard 未显示。修 js/account.js：doLogin 在 refreshAfterAuth 后显式 render，conflict/ownerMismatch 时安静写入登录成功；applyOwnerPolicy 登记 revealKind=owner，detectConflict 不覆盖归属冲突揭示；revealPendingBlock 校正函数同步 + rAF 各跑一次，等 scroll 事件触发 .overlay-footer 出现、滚动区缩短 33px 后再按 .overlay-body rect 补齐（归属块 320 档 173~445→完整入 299px 可视区）。" },
    { ver: "3.5.494", note: "云端冲突选择块矮屏被全局提示顶出可视区+同类路径补齐揭示：本机改动后另一设备更新云端为 rev2，点上传命中 reconcileCloudAhead 冲突分支未登记 revealKind，setMessage 又滚到下方全局提示——320×480@130% 冲突块 -83~233（可视区 113~412），「用云端覆盖本机」按钮 86~126 被裁大半；844×390@130% 冲突块顶部 8px 被裁。修 js/account.js：reconcileCloudAhead、超时核对 reconcileTimedOutUpload、resolveUncertainUpload、handleAutoFailure 冲突/数据保护、勾选自动同步保护、detectConflict 统一登记 state.revealKind，紧随说明用 setMessageQuiet，doLogin 冲突时登录成功安静写入。复测 320 档冲突块与三个按钮全部在 113~412，844 档全部在 117~324。" },
    { ver: "3.5.493", note: "账号面板确认块与提示在矮屏不可见+429倒计时每秒把滚动拉回：①320×480@130%点「从云端恢复」确认块242~433超可视底412、按钮被裁，空云端错误top531完全出屏；844×390@130%错误top340也超324；②「退出登录」确认块按钮320档431~471>412、844×390档310~343>324；③429倒计时每秒paintMessage().scrollIntoView把滚到顶部的玩家拉回（四档jumped，390档0→1533）。修：render末尾revealPendingBlock按state.revealKind滚入download/restore-version/guard-force/guard/confirm-guard/logout/conflict确认块；paintMessage({reveal})仅新提示/全局.acct-message出现时滚入；tickBackoff用reveal:false只刷文案" },
    { ver: "3.5.492", note: "气味描述弹窗与织梦解读面板窄屏半宽/出屏：两者都是 absolute+left:50%+max-width 无明确宽度，320×480@130% 仅 160px 宽、正文 94px，气味弹窗高 513.5 上下各裁约 17px，织梦解读高 569 上下各裁 44.5px 且「继续」按钮底 495.5 掉出 480 视口；补 width:min(最大宽,100vw-20px)+max-height:calc(100vh-16px)+overflow-y:auto+box-sizing:border-box 后五档全部完整落在视口内" },
    { ver: "3.5.491", note: "已登录账号面板底部表单错误提示不可见+输入被清空：提交昵称/改密码/重新生成找回码/注销账号出错只写面板顶部 .acct-message（390×844@130% 实测在视口上方 277~648px 不可见），且 setBusy(true) 整块重绘清空表单。改为各表单/设备区就近 .acct-form-msg 提示；setBusy 只切 disabled 不重绘（保留输入/滚动）；doDownload 成功补显式 render；ACTION_SCOPES 补 owner-keep/restore-version；无槽位回退全局提示" },
    { ver: "3.5.490", note: "钢琴玩法按下琴键激活态对比度：.pi-key.active 旧粉色渐变底部偏暗，深紫键名 #4a3a4a 实测 390×844 4.31~4.32、1280×800 4.14~4.19、320×480@130% 4.55 擦线（门限 4.5）——激活态渐变压亮为 #ffd8e4→#f4c2d6→#ecb0c8，保留按下位移与内阴影，六档全部达标" },
    { ver: "3.5.489", note: "每日塔罗抽牌后「正位」标签对比度：.tarot-card-orient 旧色 rgba(220,200,255,0.5) 实测 3.64~3.71（门限 4.5），三张正位牌全部不达标；改实色淡紫 #d8ccf0 后六档正位/逆位 12 组全部达标（正位 9.73~10.51）" },
    { ver: "3.5.488", note: "拼贴拖拽态对比度：①.collage-chip.dragging opacity 0.4 把源词卡压到 3.35~3.60；②.collage-canvas.drag-over .collage-hint opacity 0.3 把「— 把词语拖到这里 —」压到 2.11~2.14（门限 4.5）——均取消 opacity，源词卡改深色内凹底+虚线边+scale(.96)，画布提示改高亮金色 #ffd88a，四档复测全部达标" },
    { ver: "3.5.487", note: "调香材料卡文字对比度：材料卡近乎透明+选中态 30%/25% 浅金叠加，说明字 alpha 0.55 实测选中 3.75~4.17、844×390 未选中 3.45（门限 4.5）——改深暖底卡片、选中态高不透明暖棕渐变、说明字 alpha 0.78，多档全部达标" },
    { ver: "3.5.486", note: "织梦/拼图已放卡片对比度：①织梦 .dw-fragment.placed opacity 0.4 压到 3.10；②拼图 .pz-piece.placed opacity 0.35+grayscale(0.6) 压到标题 2.78 / 说明 1.85——均改深色内凹底不压透明度，复测 11.92 与 12.91/10.18" },
    { ver: "3.5.485", note: "折纸/折痕「已选步骤」对比度：①折纸 .og-action.used opacity 0.4 压到 1.37/1.71；②折痕 .fd-action.used opacity 0.35+grayscale(0.6) 压到 1.99/2.68——均改内凹底不压透明度，复测 6.18/6.32 与 9.72/12.84" },
    { ver: "3.5.484", note: "标题页两处对比度：①无存档「继续游戏」整颗 opacity:0.5 把白字压到 3.00/悬停 3.19（1280×800 2.55/2.89）——改深色内凹底+虚线边+略降白字；②844×390 副标题 .title-sub 4.24——alpha 0.8→0.88（index 内联同步）" },
    { ver: "3.5.483", note: "收件箱「超时」条目整行 opacity:0.5 把文字压暗：320×480@130% 实测 5 条文字全不达标（1.95~4.29 < 4.5）——改为灰底/灰边框弱化，不再压文字，超时条目清晰可读" },
    { ver: "3.5.482", note: "一次性找回码页提示文字对比度不达标：320×480@130% 下 .acct-recovery 粉底上 .acct-note 旧色 alpha 0.52 实测仅 4.49:1（门限 4.5:1）——alpha 提到 0.60，同底复算约 5.54:1，账号面板全部提示文字更清晰" },
    { ver: "3.5.481", note: "账号页重新生成找回码在窄屏被拆成 12+2 两行：320×480@130% 下 .acct-recovery 位于 .acct-block 内，内容宽仅 198.8px，14 位找回码按 22.1px 等宽字 + 2px 字距自然宽 214.2px，被 break-all 折成「12 字符 + 2 字符」像断码——窄屏 .acct-code 字距收到 0.5px（自然宽约 193.2px），找回码单行居中" },
    { ver: "3.5.480", note: "塔罗结算卡窄屏被裁切：.tarot-reading 只有 left:50% + width:auto，绝对定位 shrink-to-fit 宽只剩 160px，320×480@130% 抽到 46 字「真相之牌」时卡片高 495.9 > 480、上下各裁 8px——改为 width:min(520px, calc(100vw - 20px)) + border-box + max-height:calc(100vh - 16px) + overflow-y:auto，复测 300×282.6 居中、四档不裁" },
    { ver: "3.5.479", note: "账号归属冲突提示条被 20 位用户名撑出气泡：.acct-message 加 overflow-wrap:anywhere + word-break:break-word，320×480@130% 下长无空格用户名在气泡内折行、面板不再横向溢出" },
    { ver: "3.5.478", note: "记忆卡片描述截断切开 emoji：原 m.text.slice(0,50) 会切在 emoji 代理对中间，改为按码点截取前 50 字（sliceByCodePoint），末尾保留完整字符再补省略号" },
    { ver: "3.5.477", note: "账号面板键值行标签被压折行：320×480@130% 下「云端更新时间」「本机存档」「待同步」被 flex 压窄 0.4~4px 拆成两行——标签固定不缩不折（flex:0 0 auto + nowrap），右侧值独立收缩并允许任意断词" },
    { ver: "3.5.476", note: "玩法说明条收起胶囊「展开」压住「怎么玩」：窄屏给 .gh-toggle 的 margin:-12px -10px 左负边距把按钮拉进标题 4px，焦点描边盖住「玩」字（320 宽 100%/130% 实测 title.right 61 / toggle.left 57）——收起态 margin-left:0、标题列间距 10px、胶囊 max-width 放宽到 100vw-20px 防 130% 折行，按钮仍保 44×40 热区" },
    { ver: "3.5.475", note: "账号头像 emoji 昵称变乱码：服务端按码点允许 1–24 字符昵称，旧头像却用 (nickname || username).slice(0,1) 按 UTF-16 截取，🌸 等 emoji 只剩孤立的半个代理对——新增 avatarChar(user) 用 Array.from(name)[0] 按码点取首字，空值回退 ?" },
    { ver: "3.5.474", note: "账号登录设备列表横向溢出：未识别 UA 兜底截前 32 字，无空格串在 320×480@130% 把 .acct-session-main 撑到 592/203、#overlay-body 640/299——.acct-session-main 加 overflow-wrap:anywhere + word-break:break-word" },
    { ver: "3.5.473", note: "账号冲突区与浮字提示条横向溢出：20 位用户名在归属冲突块里把 320×480@130% 账号面板撑到 435/299；保存名（≤20 字）点按查看全名的 #flash-hint 实测 360/286——.acct-conflict 与 #flash-hint 均加 overflow-wrap:anywhere + word-break:break-word" },
    { ver: "3.5.472", note: "时光胶囊投递层横向溢出与文本变样：玩家 60 字留言在 320×480@130% 投递卡片里不折行（.tc-deliver-msg 600/231、滚动区 613/254 横滑），含 &copy; 等实体还会被 innerHTML 解码——.tc-deliver-msg 加 overflow-wrap:anywhere + word-break:break-word，渲染改用 escapeHtml 全量转义" },
    { ver: "3.5.471", note: "账号面板横向溢出：≤480 宽时副信息「@用户名 · 注册于…」改折行但 @用户名 无空格断点，320×480@130% 下 16 位用户名就压到「已登录」胶囊、20 位把面板撑到 345/299——.acct-sub 加 overflow-wrap:anywhere + word-break:break-word（宽屏仍单行省略号）" },
    { ver: "3.5.470", note: "关键词面板横向溢出：玩家回复存成的记忆片段含长 URL/连续英文时，卡片描述不折行，320×480@130% 描述宽 419px、面板 456/299——.gallery-card .g-desc 加 overflow-wrap:anywhere + word-break:break-word；qa-clip 造数补长串记忆防漏。" },
    { ver: "3.5.469", note: "回信卡横向溢出：收件箱「你的回复」与超时后「你写了一半」草稿里的长 URL/连续英文不折行，320×480@130% 文本宽 1350px 撑破 258px 滚动区——.inbox-reply-card 加 overflow-wrap:anywhere + word-break:break-word；qa-clip 固化有内容态造数、844×390 档、面板子态与整体横溢判据。" },
    { ver: "3.5.468", note: "关于页版本更新横滑：展开后长英文串（GAYME_RETRY_SLEEP/GAYME_VERIFY_SLEEP、多档视口串等）不折行，320×480@130% 面板内容被撑到 419/299、右侧文字被切——#about-changelog-body 加 overflow-wrap:anywhere 后复测 299/299 正常折行" },
    { ver: "3.5.467", note: "对比度盲区补齐：qa-contrast 面板清单改成 12 个真实 key（原 settings/memory 无效，设置/存档/历史/图鉴/关于从未扫过），新增视角浮层场景与历史回响/关于滚到底等子态、130% 字号缩放扫描；修视角标签 3.83、历史旧版本标记 4.05、关于鸣谢 3.16、图鉴解锁说明 4.35 四处低对比；扫描器按滚动祖先裁剪并跳过残条，消除朋友圈头像 1.05 假红" },
    { ver: "3.5.466", note: "悬停态对比度：qa-contrast 新增 --states（真实鼠标悬停逐元素量 :hover）；揪出并修标题页/结局按钮悬停白字 4.45、关键词面板 11px「· 点开」3.43、气味闪回按钮悬停浅绿底 3.25、折纸选项悬停说明 4.38/4.46；另修扫描器内联样式恢复与 emoji 假红，新增对话选项/关键词展开/气味闪回场景" },
    { ver: "3.5.465", note: "窄屏布局：breath / constellation 玩法层横向溢出 20px / 16px——stage 宽度 cap 到 100% 并保持正方形；qa-contrast --gk-reading 跳过 10 个不共用 showReading 的直绘玩法" },
    { ver: "3.5.464", note: "结果面板标题对比度：kite 4.08 / origami 4.22 / windchime 4.08 / bottle 4.11 / balance 4.08 不达标——标题色加深（kt #9a4d72、其余 #9a4d40）；qa-contrast 新增 --gk-reading 扫 89 个玩法的结算结果面板" },
    { ver: "3.5.463", note: "后日谈五层结算结果面板被排到卡片右边把卡片挤窄（320×480 卡片 110px、390×844 按钮掉出视口）——showReading 挂 gk-has-reading，五层结果态改竖排整层可滚" },
    { ver: "3.5.462", note: "320×480 的 title/minigame/gamekit 补测：标题页英文副标题 4.10/4.33→5.11/5.45；6 个玩法按钮/标签 1.76~4.29→5.6~8.1（半透明底改不透明浅色）" },
    { ver: "3.5.461", note: "后日谈留言墙/校对 11px 提示行在选中/已匹配态对比度 4.26/4.38/4.24/4.17 不达标 —— alpha 0.62→0.78" },
    { ver: "3.5.460", note: "后日谈收件箱分拣的 11px 提示行对比度 4.35 不达标（已匹配态 3.67）—— alpha 0.6→0.78" },
    { ver: "3.5.459", note: "导出文件名日期写成 UTC（东八区凌晨导出会写成昨天）—— 改按本地日期" },
    { ver: "3.5.458", note: "设置里补上背景音乐试听（音效行有、音乐行没有）" },
    { ver: "3.5.457", note: "被拦态给「立即重试」按钮" },
    { ver: "3.5.456", note: "设置里看不到音乐的真实状态（v3.5.455 的另一半）：455 给被自动播放策略拦下的情形补了一次 flashAction，但那只停 1.8 秒——玩家事后回到设置，仍然只看到「背景音乐 开启」这两个字，而音乐可能正被系统拦着或已退化为合成音，于是只能以为「音乐坏了/我关过」。本版把状态常驻到设置面板：音乐开关下面新增一行 #cfg-bgm-state（role=status、aria-live），默认 hidden（正常播放/正常关闭时零占位，四档设置面板的对齐断言不受影响），只在两种玩家看不懂的非正常态出现——「⚠ 音乐被系统拦下，点一下屏幕即可播放」「当前为合成音（音频文件不可用）」；数据来自 __game.bgmState()（453 的只读口 + 455 的 blocked 位），引擎侧新增 emitBgmState() 在 play 被拒/恢复/起播/停播/退化时派发 game:bgmstate，面板开着就即时刷新（面板未挂载时自动解绑监听）。踩到一个真坑：.config-row 是 display:flex，会盖掉 UA 的 [hidden]{display:none}——探针实测 hidden 时这一行仍占 48px，正常态平白多出一块空白，必须显式 .config-row[hidden]{display:none}；修后 hidden h=0、异常态 48px（320×480@130% 66px 两行，无横向溢出）。实测 tools/tmp-bgmstatus456.mjs 两档：被拦时行出现且文案正确、解除并点屏后 hidden 复原。契约 tests/bgm-status-hint.test.mjs 4 条，defects 新增 1cb。" },
    { ver: "3.5.455", note: "配乐被浏览器自动播放策略拦下时玩家侧完全无感知：设置里音乐显示「开启」，实际一点声音都没有，也没有任何提示——实测把 HTMLMediaElement.play 覆盖为 reject(NotAllowedError) 后 el.paused=true、#flash-hint 根本不存在，玩家只会以为音乐坏了或以为自己关过。本版把静音状态说出来：①新增 noteBgmBlocked() 作为唯一实现（真实曲目 play 被拒、回前台恢复失败两个入口共用，口径同 v3.5.454「同一件事只留一份实现」）；②被拦时 flashAction 提示一次「音乐被系统拦下，点一下屏幕就能播放」（同一次会话只提示一次，不反复打扰）；③已有的手势解锁重试现在也给闭环：700ms 后判定，起播成功提示「音乐已恢复播放」，仍失败提示「可在设置里关掉音乐」并置 bgmRetryFailed 停止无限重绑（原来每次点击都会重试转圈）；④window.__game.bgmState() 增 blocked 只读位，契约与 e2e 可断言。探针 tools/tmp-bgmblock455.mjs 实测：拦截时 el.paused=true 且提示出现，点屏后 paused=false、blocked 回 false、提示切到已恢复。契约 tests/bgm-blocked-feedback.test.mjs 新增，defects 新增 1ca。门禁 npm test 见发版回填。" },
    { ver: "3.5.454", note: "只发 pagehide 的内核下配乐照旧在响（v3.5.453 的漏网）：v3.5.453 把暂停挂在 visibilitychange 的 hidden 分支，但 Safari 进 bfcache、以及 pagehide 先于 visibilitychange 的情形可能只发 pagehide —— 实测只派发 pagehide(persisted=true) 后真实曲目 el.paused 仍 false、程序化 ctx 仍 running，等于「页面已冻结、配乐还在响」。本版三处收口：①pagehide 分支也调 suspendAudioForHidden()（pause/suspend 幂等，与 hidden 重复触发无害）；②新增 pageshow(persisted) 恢复 —— bfcache 回来不重跑 init、也不一定发 visibilitychange，不接就是「静音且无提示」；③把恢复逻辑抽成 resumeAudioForShown()，visible 与 pageshow 共用一份（v3.5.453 的缺陷本质就是同一件事写两处、只改一处）。探针 tools/tmp-pagehide454.mjs 两路实测：pagehide 后 el.paused false→true、ctx running→suspended，pageshow 后各自恢复；pageshow 非 persisted（正常加载）不重复起播。契约 tests/bgm-hidden-pause.test.mjs 4→7 条（新增 pagehide 暂停、pageshow 恢复、恢复逻辑只有一份实现），defects 1bz 扩为「hidden / pagehide 两个入口」。门禁 npm test 496/496。" },
    { ver: "3.5.453", note: "切后台/锁屏时配乐不暂停：v3.4.79 只补了「回前台恢复音频」（AudioContext.resume + BGM 元素 play），hidden 分支却一直只有 autoSave(true)——手机锁屏、切到别的 App、切标签，配乐照旧在响（真实 ogg 与程序化 WebAudio 两条路径都没停），既扰人又耗电；而「回前台专门 resume」恰好说明设计意图是「前台才播」，hidden 侧是漏掉的。本版在 hidden 分支补 suspendAudioForHidden()：真实曲目 pause()（回前台由已有逻辑 play 找回、从暂停点续播）、程序化配乐 audioCtx.suspend()（音效一并停，回前台 resume 即恢复），顺序放在 autoSave(true) 之后，音频任何异常都不得影响落盘；程序化调度器本来就有「后台节流不补排全部过期音符」保护（bgmNextTime < now-1 时重置），resume 后不会爆音。另补 window.__game.bgmState 只读诊断口（真实曲目是 new Audio() 且不插入 DOM，页面里查不到，e2e 只能从闭包读）。契约 tests/bgm-hidden-pause.test.mjs 4 条；探针 tools/tmp-bgmpause.mjs 实测 hidden 后 el.paused=true / ctx=suspended、visible 后恢复。" },
    { ver: "3.5.452", note: "回信卡卡头行的名字/标题被省略后没有途径看全名。v3.5.451 为防「长名字把读信区挤成可滚」把两行改成单行省略，代价是截断后彻底看不到全文：320×480@130% 下 8 字名字只露 4 个字（「欧阳雨晴…」）、16 字标题被截 210px；触屏没有 hover、这两行又不在 Tab 序列里，玩家分不清这封信是谁寄的、主题是什么。存档槽在 v3.5.307/3.5.320/3.5.349 早已立过规矩「被截断的单行必须能点一下看全名」，本版把同一条补到卡头行：名字/标题带 title（桌面 hover）+ data-full-name（触屏点按），点按与 Enter/空格都给顶部提示（flashHint preempt，点按立刻回显不排队）；并且只有**真被截断**（scrollWidth 超过 clientWidth）的元素才进 Tab 序列、才保留 button 语义，没截断时点它应当没反应而不是复述已经显示的字（口径同 v3.5.405 滚动区 tabIndex）。另加一层字体兜底：首帧字体未就位时 scrollWidth 偏小，会把「其实已截断」误判成「没截断」，所以下一帧判一次、document.fonts.ready 之后再判一次（幂等）。实测 tools/tmp-headfull452.mjs + tools/tmp-headtab452.mjs：真实数据（林诗雨 / 关于小说）四档均 tabIndex=-1、无 role、点按不打扰；把剧本标题改成 16 字后 320×480@130% 标题被截 210px → tabIndex=0 + role=button 并进入 Tab 序列（focusables 含 inbox-head-title），点按与 Enter 都弹出完整标题；卡头行仍 51px、滚动区 233=233 零回归；844×390@130% 名字列 343px 放得下 16 字标题时不进 Tab 也不打扰。契约 tests/inbox-head-fullname.test.mjs 4 条。" },
    { ver: "3.5.451", note: "回信卡卡头行防挤压。v3.5.450 把倒计时挪进卡头行后，中间那一列（发信人名字 + 标题）是不可收缩的自动宽度：130% 档遇到长名字（压力测试用 8 字名 + 16 字标题）时整列只能换行，320×480@130% 卡头行 51→162px、滚动区内容 233→322，一封短信变成要滚着读；极端 11 字名字会更糟。本版把中间列改成 flex:1 1 96px + min-width:0（换行判断按 96px 基准，而不是按名字的自然宽度），名字行与标题行加 white-space:nowrap + overflow:hidden + text-overflow:ellipsis，长名字截断成「欧阳雨晴晴…」而不是把正文挤走。同时把倒计时文案收成「⏳ 限时 Ns」：原「⏳ 倒计时 Ns」在 320×480@130% 占 117px，收短后 99px，腾出的 18px 直接给名字列，真实数据下的短名字与标题都不会被省略。实测（tools/tmp-headwide450.mjs 压力档 + tools/tmp-reply450.mjs 真实档）：320×480@130% 长名字场景卡头行恒 51px、滚动区 233=233（正文不再变可滚），真实场景四档卡头行 51/42/51/51 不变、名字与标题完整；844×390@130% 名字列 343px 更宽。契约 tests/inbox-head-ellipsis.test.mjs 3 条 + defects e2e 新增「回信卡卡头行长名字不换行」两档。" },
    { ver: "3.5.450", note: "限时回信卡的倒计时挪到卡头行。v3.5.403 为在 130% 矮横屏挤出「寄出」的位置，把它塞进了卡内滚动区末尾，代价是玩家一进来根本看不到还剩几秒：320×480@130% 滚动区可视 233px、内容 268px，倒计时落在 229–264 的下沿（初始完全不可见）；844×390@130% 正文区只有 84px，倒计时 35px 整条压在正文上。限时玩法唯一的时效信息，成了整张卡上最看不见的东西。本版把它挂进卡头那一行（与头像、发信人同行右侧，flex:0 0 auto + margin-left:auto），高度零增长、进卡即见，且不占正文区任何高度——sticky 贴底虽然也能「初始可见」，但在 844×390@130% 会整条盖住正文，等于用正文换倒计时，已否决。滚动区内容随之从 268 降到 233，320×480@130% 一手不用滚就能看全整封信（320×480@100% 191→162、390×844@130% 231→196、1280×800@130% 195→160）。倒计时文案收短成「⏳ 倒计时 Ns」：原来最后 5 秒会追加「写不完可先点下方『稍后回复』」，而卡片底部按钮本就写着「稍后回复（保留倒计时）」，重复且撑爆卡头行宽度。契约 tests/inbox-countdown-head.test.mjs 3 条 + defects e2e 1bs 四档（320×480@100%/130%、844×390@130%、390×844@130%：倒计时 rect 必须完整落在卡内与滚动区可视范围内、卡头行存在、初始 scrollTop=0）。" },
    { ver: "3.5.449", note: "后日谈三层在矮屏 + 大字号下滚动区被挤到不可用：回信分拣 / 纸条墙 / 校刊校对是同一个双列匹配工厂产出的同构卡（prompt / hint / progress / columns / info / actions），v3.5.402 刻意把滚动交给 columns、确认按钮常驻卡底；但 columns 是唯一的 flex:1 可收缩项，字号放大后 header 与按钮全变高、收缩全落到它身上 —— 320×480@130% 实测校对层 columns 只剩 49px 高（内容 1432px、单张稿卡 146px），一张卡连顶边都看不全，要滑 30 次才能做完 6 条校对；分拣与纸条墙同样只剩 70px。矮屏档新增按 --ui-scale 的反向补偿（卡片内边距 28px、hint 上下间距与行高、progress 与 info 间距），100% 档一分不动，130% 把高度还给滚动区：校对 149px、分拣 205px、墙 182px，首屏能完整看到一张稿卡，滚到底最后一张在滚动区内且可点中，确认按钮始终在视口内可点（844×390 两档 / 390×844 两档 / 320×480 两档全部实测，宽敞布局 0 变化）。契约 tests/afterword-compact.test.mjs 3 条。" },
    { ver: "3.5.448", note: "矮屏 + 大字号下选项层又溢出：v3.5.207 只按 100% 算过矮屏收紧（gap 18→10、按钮内边距 18/32→14/26），844×390 的 day2_choice 4 项落到 371px 刚好进屏；130% 下按钮 66px 高、4 项内容 415px > 视口 390，第 4 项「天台透气」bottom=405 下半 15px 落在屏外，而 #choices 虽能滚却没有任何「还能往下」的提示，玩家看到的是半截按钮。矮屏档按钮垂直内边距改为按 --ui-scale 反向补偿（100% 仍 14px、130% 收成约 10px）+ 40px 触控底线，4 项 bottom=377、5 项也放得下；#choices 接公共 SakuraScrollFade 双向渐隐（12px，与其它可滚区一致，转屏/改窗口重算），多周目 7 项（sh 461 / ch 390）溢出时挂 fade-end、滚到底只剩 fade-start、最后一项可点中，390×844 放得下时一律不挂类。实测 844×390、320×480、390×844 × 100%/130% 与 637 节点全量复扫（两档各 0 命中）。契约 tests/choice-fit.test.mjs 3 条 + defects e2e 1c 补 130% 档、新增「多周目选项层滚动提示」两档。" },
    { ver: "3.5.447", note: "新手引导卡教程列表补下沿渐隐：v3.5.262 只在上沿做了渐隐（is-scrolled 时淡化列表顶），静态停在顶部时列表底永远留一截半行 —— 320×480 @130% 实测列表可视区 153–363px、第 3 条 li 占 348–465px，露出的半个 <kbd> 淡色胶囊看着像列表底下多出来一个按钮。现在 engine 的 syncScrolled 同时维护 is-end（scrollTop + clientHeight ≥ scrollHeight - 4），CSS 按项目既有口径给 .tutorial-list.is-scrollable:not(.is-scrolled) 底部 30px 渐隐、滚动中上下都渐隐、滚到底立刻撤掉下沿（避免最后一条被渐隐吃掉），并沿用 body.reduce-motion 撤 mask。320×480 / 390×844 / 844×390 / 1280×800 × 100%/130% 八档实测：只有 320×480 与 844×390 的 130% 需要渐隐，滚到底后 mask 只剩上沿。契约 tests/tutorial-scroll-fade.test.mjs 3 条。" },
    { ver: "3.5.446", note: "章节切换要懒加载玩法包（js/games/perception.js 这类），包没回来时屏幕先挂一条「玩法准备中…」提示条让玩家知道是在等、不是卡死。这条提示的字号和字距是运行时 cssText 写死的 15px / 2px，玩家把界面字号调到 130% 后（正文 20.8px）它仍是 15px —— 与 v3.5.444 修的 11 处是同一类漏网。本版改 calc(15px * var(--ui-scale, 1)) 与 calc(2px * var(--ui-scale, 1))，130% 实测 19.5px / 字距 2.6px，宽度 152 → 183px，320×480 / 390×844 / 844×390 三档均 0 出界、0 自裁（100% 档数值不变）。更要紧的是门禁本身漏了口径：tests/inline-fontscale.test.mjs 那条测试标题写着「js/ui 与 games 下的内联字号也已跟随缩放」，实际只列了 panels.js 与 about-route.js 两个文件，js/games/*.js 从来没被扫过 —— 所以这一处从 v3.5.444 起就一直是绿的假象。现在改成读 js/ui 与 js/games 两个目录全量（共 10+ 个文件，自动纳入以后新增的模块），并补一条专门锁住这条提示条写法的契约；反向验证：改回 15px，契约立刻点名 lazy-loader.js L159。" },
    { ver: "3.5.445", note: "玩家把界面字号调到 130% 是为了看清文字，可迷你玩法浮层完全不理会这个设置：写作/跑步/涂色三个玩法进入后，标题仍是 19px（矮屏）/26px（竖屏）、说明仍是 11px/13px，与已放大到 20.8px 的剧情正文并排看就是断层，而玩法文案恰恰是玩家最需要读清楚的（要打什么字、按哪边）。本版把 6 个说明性选择器（跳过键、标题、说明、计时、得分、涂色提示）在 3 档媒体查询里全部改成 calc(Npx * var(--ui-scale, 1))：130% 实测矮屏标题 24.7px、说明 14.3px、计时 18.2px，竖屏标题 33.8px、说明 15.6px，100% 档数值一个不变。放大的连带问题是版面：844×390@130% 涂色层整块 349px，顶部要让 HUD 56px，底部溢出视口 15px —— 矮屏涂色色块改为按缩放反向补偿 calc(62px - (var(--ui-scale,1) - 1) * 40px)（100% 仍是 62px，130% 50px，仍高于 40px 触控底线），整块压回 322px。18 档采样（3 玩法 × 3 视口 × 100%/130%）全部 0 出界、0 自裁、跳过键恒 40px。新增契约 tests/minigame-fontscale.test.mjs 3 条（说明性选择器必须 calc、白名单外不许写死 px、锁住色块补偿公式）；反向验证：把矮屏标题改回 19px，契约立刻红并点名。装饰性大字（箭头 120px、待打字句 34px、combo 单行）与固定方块内文字保持字面量，放大就会撑破布局。" },
    { ver: "3.5.444", note: "130% 字号下还有一批文字没跟着放大：它们不是 CSS 类，而是运行时创建元素时写死的 style.cssText。实测 --ui-scale=1.3 时浮字提示条 #flash-hint 仍是 16px（应 20.8px）、梦境场景卡正文仍是 15px（应 19.5px）。共 11 处漏网：梦境卡 15/13、「合上」13、「✕ 醒来」13、选项提示 20、输入层标题 22、副提示 14、输入框提示 12、回信「✉ 寄出」15；另有 layoutFlashHint() 的默认档写死 \"16px\" —— 它每帧都会重新赋值，把创建时 cssText 里的 calc 覆盖掉，于是三档紧凑档跟着缩放、普通档不跟。本版 11 处全改 calc(Npx * var(--ui-scale, 1))，默认档同步改 calc。100% 档数值一个不变（16→16、15→15、13→13、20→20、22→22、14→14、12→12）。实测 130%：提示条 20.8px、梦境卡 19.5px；新增契约 tests/inline-fontscale.test.mjs 3 条（扫内联样式里写死的 px 字号、白名单只放 👁 的 18px emoji、锁住 layoutFlashHint 默认档不许再写字面量 16px）。反向验证：把梦境卡改回 15px，契约立刻红并点名 L6280。" },
    { ver: "3.5.443", note: "把界面字号调到 130% 的新玩家打开关键词面板，未解锁的 11 个锁位里有 7 个显示「？？？？被截断」——那一行其实是「🔒 ？？？？」加一枚「稀有」稀有度小标，130% 字号下问号需要 66px，而 chip 只有 121px 宽（扣掉锁图标 19px 与小标 28px），名字被压到 52px，浏览器按省略号裁掉半个问号；1280×800 桌面档 chip 更窄（105px），名字只剩 41px，看起来更像没排好。根因是小标与问号抢同一行的宽度，而小标只是「这一条有几个稀有位」的提示，不该占正文的宽度。现在「稀有」改成 chip 右上角的角标（绝对定位），不再参与横向布局，320×480@130% 与 1280×800@130% 的 11 条锁位全部完整显示四个问号，chip 高度仍是 57px、锁位区总高 383px 与改前一致。验收探针 qa:locked-kw 从两档扩到三档（补 1280×800@130% 这个缺陷档），并新增两条判据：名字自身被裁（scrollWidth 超过 clientWidth）判红、稀有度小标不是角标判红；回退到旧样式跑一次立刻报出 320 档 7 处与 1280 档 7 处，证明判据不是空的。契约 tests/locked-kw.test.mjs 加两条锁住角标与探针判据。" },
    { ver: "3.5.442", note: "CG 图鉴面板打开后焦点会掉到页面外：390×844 一点「CG 收集」进入，document.activeElement 是 body，第一次按 Tab 也换不动焦点，键盘玩家等于被锁在原地。根因两处叠加：打开面板时 ensureOverlayFocus() 要往面板里送焦点，可它挑候选的选择器不排除 disabled，而 CG 面板补批到底后把「▼ 加载更多」按钮置成 disabled —— 浏览器会把焦点从被禁用的按钮上踢回 body，选择器却仍然挑中这颗按钮，focus() 静默失败；同时 appendBatch 禁用按钮时也没接管焦点，等于把玩家的焦点直接丢掉。现在候选排除 disabled 且只认真正有布局盒的节点（CG 面板因此落到第一张已解锁 CG 卡，没有可聚焦卡片时退回关闭按钮），appendBatch 在禁用按钮前先记下焦点是否在它身上、禁用后立刻转移到面板内。面板打开位置普查从 17 项通过 1 项失败变成 18 项通过 0 项失败，新增契约 tests/cg-panel-focus.test.mjs 三条锁住两处修法，qa:panel-open 命令补上默认端口 41799（原来不传端口默认连 42099，本地没服务就报连接被拒，等于探针白挂）。" },
    { ver: "3.5.441", note: "本轮不动玩家可见行为，补的是门禁。八个浏览器检查工具把环境变量 GAYME_CHROMIUM（平时为空）直接当 executablePath，Playwright 于是回退到自锁的 revision 1248，而本机只装了 chromium-1169，一跑就报 Executable doesn't exist —— 真结局三条线与后日谈入口、后日谈五个玩法、结算后计时器不抢结果面板、剧情进度跨局累计、Esc 返回标题确认、标题英文副标题断行、10 分钟长稳，这些检查长期跑不起来，门禁等于瞎掉一半。现在统一改走 tests/browser/browser-paths.mjs 的 chromiumLaunchOptions()：四条路径 PASS、后日谈五玩法各结算一次、计时器三条路径 PASS、进度 A 到 F 全 PASS、Esc 9/9、副标题 6/6。check-progress-counter 另修一处过期正则：页脚在 3.5.435 与 3.5.437 已从「已访问节点：N」改成「主线节点 m / 66 · 全剧本 N / 637」，探针还在找旧文案，foot 恒为 -1，F 项长期假红。长稳门禁的监听账本也改了口径：CG 图鉴每次渲染新建的定位条、加载更多按钮和卡片上的监听会随元素被回收一起消失，旧账本只按 key 记字符串、不跟踪 GC，于是每打开一次 CG 面板就 +2，10 分钟判成每周期 +1.96 泄漏，而同一份报告里 detached 稳态斜率是 -0.01、heap 是 0.046，两项都 PASS —— 自相矛盾。账本改存 WeakRef 并按 isConnected 过滤，门禁只看仍连接在文档上的监听：第一次运行 24 到 33（每周期 0.039）、第二次 24 到 30（0.00）—— 差的那 3 个是采样瞬间模态层还开着、困焦给 document 绑的 keydown 还算 connected，属采样噪声。判据因此从「必须 0」改为「每周期不超过 0.05 且绝对增量不超过 3」，并加双向契约：偶发 +3 判 PASS、真泄漏形态（每周期 +1.9、增量 149）仍判 FAIL。新增契约 tests/tool-browser-launch.test.mjs 四条，规定 scripts 引用的工具只要调 chromium.launch 就必须走统一路径、不许把 GAYME_CHROMIUM 直接当 executablePath，一写就抓到另外两个失修工具并修好。四条检查接入 npm scripts：qa:trueend、qa:timers、qa:afterword、qa:progress、qa:soak10。README 删掉已过期的持续集成描述，补发版前必跑清单十二项。" },
    { ver: "3.5.440", note: "统计面板在横屏矮屏（844×390 这类手机横屏）仍要滚 1.57 屏：2 列 4 行、卡高 66、正文 324px 而面板可视高只有 207px，首屏只看得到 4 张。横屏矮屏（宽 ≥700 且高 ≤480）改 3 列紧凑——列宽 218px 足够放下一行「标签 + 数值」，卡高 66→46、3 行 × 46 + 2 × 8 = 154px，八张一屏看完（首屏 4→8 张，130% 缩放同为 8 张）；该媒体查询与 320 档的 max-width:360px 互斥。探针 qa:stat-grid 从 26 项扩到 32 项（新增 844×390@100%/130% 两档，判据「首屏 8 张且无滚动」），defects 里「宽屏面板用上宽度」的统计判据同步从 2 列改为 3 列、首屏 ≥4 改为 ≥6。" },
    { ver: "3.5.439", note: "数据统计面板在 320 档手机（320×480）只能排 1 列 —— 八张卡各占一行、正文高 604px 而视口只有 308px，首屏只看得到 3 张，玩家想看累计时长要滚 2 屏。根因是卡片样式写在 panels.js 的内联 style 里，内联样式优先级高于普通选择器，媒体查询改不动它，于是 v3.5.305 注释里写的窄屏多列意图在 320 档从未生效（网格内容区 251px 小于 minmax 的 280px 下限）。现在样式搬进 CSS class，窄档（≤360px）改 2 列紧凑：间距 8px、内边距 8/10px、标签与数值 12px 且去掉 3px 字距。实测 320×480 100% 缩放卡高 66→46、正文高 604→254、首屏 3→8 张全可见且无需滚动；130% 缩放首屏 6 张；390×844、844×390、1280×800 档位外观与首屏卡数不变。新增探针 tools/qa-stat-grid.mjs（五档视口 × 横向溢出 / 文字出框截断 / 首屏完整卡数，26 项全绿）。" },
    { ver: "3.5.438", note: "流程图点开节点能看详情（v3.5.318 起），但详情插在节点后面，而玩家最常见的动作正是在面板底边附近点开某组最后几个节点——实测三档视口，节点底沿距面板视口底只剩 2px 时点开，320×480 详情上沿 315 / 视图 308（100px 全在视口下方）、390×844 上沿 628 / 621（118px）、844×390 上沿 215 / 207（100px），屏幕上唯一变化是几乎看不出的节点态切换，玩家只会认为点了没反应。现在 openDetail 插入详情后按矩形比较，底部不够就滚到详情下沿 + 8px 余量可见、顶部不够则回滚到上沿 - 8px，键盘 Enter 走同一条路一起修好。新增探针 tools/qa-flow-detail-visibility.mjs（三档视口 × 节点摆底边 / 顶边 × 点击 / 键盘，判据：详情可见比例 ≥ 60% 且上下沿不越界）。" },
    { ver: "3.5.437", note: "流程图页脚把「/ 637」摆出来之后，反而暴露了更扎眼的问题：图上其实只有 66 个框。流程图是主线骨架图，8 组白名单共 66 个关键节点，而全剧本 637 个（逐日剧情、支线细节、玩法结果态都在里面）——玩家访问了 100 个节点、页脚写着 100 / 637，可面板里数一遍只有 66 个框、其中亮着 20 个，两个数无论如何都对不上，只会以为自己漏掉了一整个面板。现在页脚改成两个口径并列：主线节点 m / 66（p%）· 全剧本 N / 637（q%），下面补一句对账说明「另 X 个已访问的逐日 / 支线细节节点不在图上，完整节点数见统计面板」（X=0 时换成不画在图上、全剧本节点数见统计面板）。X 取已访问且不在主线白名单里、且节点仍存在的个数（老档残留 id 不计），恒有 m + X = N。探针 qa:flow-progress 增加对账恒等式、主线分母等于图上框数、主线已探等于图上亮框三项，34 → 46 断言。" },
    { ver: "3.5.436", note: "浮层面板的委托监听每打开一次就叠一层、永不回收：`#overlay-body` 是全游戏复用的同一个元素，各面板渲染只覆盖 innerHTML，可委托监听都写成「每次渲染 addEventListener」——打开 N 次就有 N 层 handler。实测流程图第 1 次打开点节点正常展开，第 2 次打开点一下「没反应」（两层 handler 各跑一次，第一层展开、第二层又把同一节点当「已展开」收起），第 3 次又能展开（奇偶交替）；存档面槽位名点击、CG 图鉴 scroll 兜底同理。修法：panels.js 新增 onOverlayDelegated(type, key, handler)，按 type+key 只绑一次、每次渲染更新最新 handler，流程图 click/keydown、存档面 click/keydown、CG scroll 兜底四处改走它；新增探针 tools/qa-panel-rebind.mjs（流程图开关 4 轮 + 键盘 1 轮 + 存档 3 轮，每轮都验「点一下展开、再点收起」）。" },
    { ver: "3.5.435", note: "流程图进度读不出来：页脚只写「已访问节点：N」这个绝对数，没有分母、没有百分比，玩家看不出自己走了多少、还差多少——同一批数据在统计面板里写的是「剧情进度 N / 637」，两处口径不一致；8 个分组标题也只有组名，哪条线一步没走、哪条线走了大半都得点开数。现在页脚改成与统计面板同一分母并补百分比（例：已访问节点：3 / 637（0%）），每组标题右端补「本组已探 / 本组总数」；顺带把节点渲染里每节点一次的 getScript() 提到循环外（66 次调用降为 1 次）。跨局累计判据不变：先读 exploredNodes 再回退 visitedNodes。新增探针 tools/qa-flowchart-progress.mjs（390×844 / 320×480 两档 × 全空 / 部分探过 / 全探过三种状态，逐组比对标题计数与 DOM 里 .visited 个数、页脚百分比与已访问数自洽）。" },
    { ver: "3.5.434", note: "CG 图鉴在主流手机竖屏（390×844）下有 3 张画永远看不到：分页靠 IntersectionObserver 在哨兵「相交状态翻转」时补批（每批 4 张），而 390 档内容不足两屏，哨兵长期落在 rootMargin 240px 内、插入第二批之后不再翻转 —— 全部 11 张解锁也只渲染 8 张，滚到底还是 8 张，底部那行「向下滚动加载更多」是纯文本（点不动、Tab 也停不到），玩家把一个图鉴滚到底都拿不到剩下的画。修法两步：①每批插入后自查哨兵是否仍在可视范围（rootRect.bottom + 240），仍在就继续补批，直到填满视口或全部显示（fillViewport，guard 40 轮防御，CGS 只有 11 张、正常 2~3 轮停）；②底部提示改成真按钮「▼ 加载更多（还剩 N 张）」，点击或回车直接补一批，作为 observer 失效时的兜底，全部显示后置 disabled 并改文案「已显示全部 N 张」。新增探针 tools/qa-cg-more.mjs（390×844 / 320×480 / 1280×900 三档，断言：390 打开即全量、滚到底全量、底部是可点按钮、320 点按钮能补批、pageerror 0），对线上 3.5.433 跑 7 项红、本地 16 项全绿（390 打开即 11/11；320 首屏 8 张 → 滚到底 11 张 → 点按钮 8→11；1280 同样 11 张）。" },
    { ver: "3.5.433", note: "浮字提示条压面板：玩家先看到「🌸 林诗雨 发了新动态」、1.2 秒窗口内点开关键词面板，提示条还钉在 top:88——320×480@130% 与「收集进度 · 关键词 0/11 · 合成 0/11 · 记忆 0 段」那行重叠 13494px²，两行字叠成一团；390×844 压正文区 7577px²、844×390 压 8539px²。3.5.395~3.5.399 做的「浮层打开时挪到面板下沿之外」只在面板已开、提示后弹时生效，缺的是「提示先弹、面板后开」这一半。现在把那套尺寸与定位逻辑抽成可重入的 layoutFlashHint()：显示时算一次，openOverlay 渲染完与 closeOverlay 收起后各再算一次（关面板要归位，否则停在面板下沿之外、压到刚露出来的对话框）。新增探针 tools/qa-flash-hint.mjs（320×480 / 390×844 / 844×390 × 提示先弹 / 面板先开 / 关面板归位），对线上 3.5.432 跑三道 before 全红 13494px²、本地三档全 0 重叠。另修整局试玩探针的翻页误报：320×480@130% 有 270 个溢出节点，点击是「先翻页、翻到最后一屏才推进」，原来判据只看节点与文本长度，把正常翻页记成「点了没反应」（picks=0 一条路线在 sy4_normal_1/2/3 三个 181/171/207 字节点连报 3 条假红），现在把正文 scrollTop 纳入判据。" },
    { ver: "3.5.432", note: "修 3.5.431 自己引入的回归：信件层新加的「上一句」引用（.letter-lastline）让自由写信界面高了 36px，软键盘弹出后「✉ 寄出」被顶出可见区 —— 320×480 下键盘吃掉 192px、可用高度只剩 288，按钮 bottom 从 263 推到 299（defects 1l 实测 inView=false，844×390 同样 253 > 234）。修法：#choices.kb-open .letter-lastline { display: none } —— 键盘期与 .letter-sub 一样让位，玩家此刻在看输入框。复测 320×480 / 390×844 / 844×390 三档：paddingBottom 192/338/156 与键盘高度一致，寄出键 bottom 251 / 370 / 216 全部落在键盘上方（inView true），键盘处理器正常解除、寄出后进入 senior_13_stay。契约 tests/letter-layer.test.mjs 补一条（kb-open 必须收起引用行）。" },
    { ver: "3.5.431", note: "信件节点（node.letter）弹出信纸层时没有收起对话框：#choices 是 inset:0 的全屏层（rgba(10,8,18,0.66) 暗底 + blur(4px)），而 showLetter 只往里追加内容，于是本节点刚打完的对白整块留在暗层底下。320×480@130% 实测对话框矩形 316~466 与三个选项按钮完全重叠，正文中心的 elementFromPoint 直接是 BUTTON#.choice-btn —— 玩家看到的是「按钮压着半透明灰字」，既读不全又显脏（qa-results/click-fail-431diag2-155.png 是改前截图）；240×480 等更矮的档更糟。同时信纸标题「你的回信——」被日期条（top 14 + 约 44px）与横排心条（top 58 + 约 30px）夹在中间，三者叠在一起。本版三处修改：①showLetter 里把 #dialog-box 收起（el.dialogBox.classList.add hidden）；②对白不丢——在 prompt 下补一行『上一句：…』引用（.letter-lastline，两行 -webkit-line-clamp 截断、pointer-events:none 不挡点击、12px 跟随界面字号）；③选项/信件层打开期间（#game:has(#choices:not(.hidden))）把日期条与好感心条淡出，这一屏只留信纸。实测 letter_1 / letter_2 × 320×480@130% / 390×844@130% / 1280×800 三档共 6 例：对话框与选项重叠 150 → 0、.letter-lastline 36px 在屏内且不与选项/输入框重叠、pageerror 0。顺带修整局试玩探针（tools/qa-playthrough.mjs）三处误报：信件层收起对话框后被当成「对话框连续隐藏」空转、snap 与点击之间界面切走算「点不到」（现在 display:none 直接放行并留现场截图）、点不到时补一份几何诊断（rect / 遮挡链 / pointer-events）。新增契约 tests/letter-layer.test.mjs 4 条与探针 npm run qa:letter-layer（三档 × 信件节点），defects 全量门加第 168 项。" },
    { ver: "3.5.430", note: "关键词面板最肥的一段不是折叠区，是合成台：recipes（原料已齐）把已合成的配方也照列——结果名换成真名、后面标「已合成」，于是满收集（11 条合了 10 条）时 10 条是死行，320×480@130% 每条约 135px、合计 1485px（5.2 屏），把真正的「还没合的 1 条」和下面的「已合成概念 / 记忆片段 / 已发现关键词」全挤到后面；而这批死行提供的信息（合成了什么、叫什么）在「✦ 已合成概念」折叠段里已经完整有一份（含名字与一段说明）。本版合成台只列「还没合成」的配方（pendingRecipes = recipes 去掉 composed），已合成的交给下面那段；若一条不剩（pendingRecipes 与 lockedRecipes 都空）就给一句『✦ N 条配方已全部合成 —— 点下面「已合成概念」回看』，不留一个空列表让玩家以为坏了。实测（tools/qa-compose-list.mjs 三场景 × 两档；tools/qa-panel-density.mjs 前后对比）：10/11 场景合成台段 320 档 1563 → 239px、列表 1 条 1 个合成按钮；11/11 场景列表空 + 提示 + 段 88px；满收集面板 scrollHeight 3190 → 1953、「已发现关键词」1910 → 673（390×844 2271 → 1322 / 1483 → 534）；中后期 2512 → 2129；「已合成概念」段卡数不减（10/11/3 场景分别 10/11/3 张）。3/11 场景（集齐 11 词只合了 3 条）仍有 8 条真实待合配方、段 1384px，属内容不属冗余，已在待实现里记下列表折叠的取舍。新增契约 tests/compose-list.test.mjs 4 条与探针 npm run qa:compose-list，defects 全量门加第 167 项。" },
    { ver: "3.5.429", note: "新玩家第一次打开 🔑 看到的几乎全是「你还没有」：11 张未解锁关键词卡是三行卡（关键词 / ？？？？ / 尚未发现），而 .gallery-grid 的 minmax(180px,1fr) 在 320×480@130% 的 251px 内宽下只能排一列 —— 11 张 × 116px = 1280px，占新玩家面板（1821）的 70%。锁位本身有价值（看得见还差几个、稀有度分布，也是收集感），所以不删，压成一行：🔒 + ？？？？ + 稀有度 tag，放进独立的 .kw-locked-grid（minmax 104px，320 档两列），稀有度 tag 在锁位里收到 9px、名字可收缩省略。解锁卡完全不动，仍是三行卡（描述要读）。实测 320×480@130%：锁位区 1280 → 383px（每个 57px 高），面板 scrollHeight 1821 → 994；390×844：304 / 639；11 个锁位零自身溢出、面板零横向溢出、两档 pageerror 0；解锁 3 词后锁位剩 8、解锁卡描述可见 3/3。连带修复 1aj 字号用例：它取第一张 .gallery-card 的 .g-desc，而新玩家第一张现在是锁位（无 desc）→ 改为从 .gallery-card.unlocked 取，并先解锁 1 词。新增契约 tests/locked-kw.test.mjs 4 条与探针 npm run qa:locked-kw，defects 全量门加第 166 项。" },
    { ver: "3.5.428", note: "关键词面板的「记忆片段（循环保留）」此前是整段展开：满收集 8 段在 320×480@130% 铺 1300px（≈4.3 屏），「✦ 已发现关键词」被压到 3094（第 10 屏）；390×844 段高 714、关键词 2117。记忆是收藏回看性质，而玩家打开 🔑 主要想知道「我有哪些词、下一步合什么」——本版与「尚缺材料」「已合成概念」用同一套折叠语言：头部写「✦ 记忆片段（循环保留）N 段 · 最新「标题」· 点开」，默认收起，aria-expanded / hidden / 箭头同源，状态存模块级 composeMemOpen。一条关键联动：合成回忆写入后先置 composeMemOpen=true 再重渲染——否则玩家被告知「✦ 合成回忆：X」，打开面板却找不到那段（折叠态下它在 hidden 容器里）。折叠不删内容：点开后 8 张记忆卡全在。实测（tools/qa-mem-fold.mjs，注入 8 段记忆）：320×480@130% 面板 scrollHeight 3185 → 1937、「已发现关键词」1905 → 657；390×844 1926 → 1258 / 1194 → 526；横向溢出 0、两档 pageerror 0。新增契约 tests/mem-fold.test.mjs 4 条与探针（npm run qa:mem-fold），量化探针 tools/qa-panel-density.mjs（npm run qa:panel-density）留作下次改折叠前先量收益，defects 全量门加第 165 项。" },
    { ver: "3.5.427", note: "上一版（426）给关键词面板「已合成概念」加的折叠，把 365 的定位条弄哑了：定位条写「本页 N 项新解锁，点此定位」，点击后 locateFirstNew 对第一条 .gal-new 直接 scrollIntoView —— 而新合成的产物卡就在 default 收起的 hidden 容器里，元素 rect 全 0，scrollIntoView 既不报错也不生效：玩家点了按钮，屏幕上什么都没动，只会当成坏了。实测（修复前，刷新后打开面板、3 条合成产物未查看）：320×480@130% 与 390×844 都是 afterClickFolded=true、目标卡 top 0、inView=false；修复后 afterClickFolded=false（先展开）、aria-expanded=true、目标卡 top 200 落在面板 113~412（390 档 377 / 137~758），pageerror 0。修法：locateFirstNew 先取 card.closest('[hidden]')，按容器 id 反查 aria-controls 指向它的折叠按钮并 click（复用同一套 sync，aria 与箭头一起更新，不重建 DOM），再 scrollIntoView。这类缺陷的共性是「折叠改动了别人的前提」——今后任何折叠改动都要 grep 一遍 scrollIntoView / focus 的调用点。新增契约 tests/gal-locate-fold.test.mjs 3 条与探针 tools/qa-gal-locate-fold.mjs（npm run qa:gal-locate-fold），defects 全量门加第 164 项。" },
    { ver: "3.5.426", note: "关键词面板『已合成概念』默认整段展开，合得越多把自己真正的『已发现关键词』压得越深：11 条合成产物在 320×480@130% 铺约 2.4 屏（每张卡三行），而『已发现关键词』正好排在它后面——玩家打开 🔑 想确认自己有哪些词，得先滚过一屏多自己早已知道的东西。本版与 v3.5.419 的『尚缺材料』用同一套折叠语言：头部一行按钮写『✦ 已合成概念 N 条 · 最新「X」· 点开』（不点开也知道合成了几件、最近一件是什么），默认收起，aria-expanded 与箭头同步，状态存模块级 composeDoneOpen（同一会话内重渲染保持）。关键联动：合成成功时先把 composeDoneOpen 置 true 再 renderKeywords()——折叠态下新卡在 hidden 容器里，v3.5.420 加的 scrollIntoView 会滚到一片空白，浮字说『合成成功』而屏幕上什么都不变。折叠不删内容：卡片与说明仍在 DOM，展开后张数与改前一致。实测（注满 10 条合成产物、留最后一条配方待合成）：320×480@130% 面板 scrollHeight 3210 → 1891，「✦ 已发现关键词」距面板顶 1930 → 611；390×844 1967 → 1251 与 1235 → 519；点「合成」后新卡自动展开且落在面板视野内（320 档 top 200 / 面板 113~412），两档 pageerror 0。新增契约 tests/compose-done-fold.test.mjs 5 条（默认收起 / 头部信息完整 / aria 与 hidden 同步 / 合成后先展开再渲染 / 折叠不删内容）与探针 tools/qa-compose-done.mjs（两档断言：默认收起、点开见全部卡、合成后自动展开且新卡在面板视野内）。" },
    { ver: "3.5.425", note: "CG 图鉴在一张 CG 都没解锁时走的是 v3.5.276 手写的一块（.cg-viewer-empty：17px 标题、13px 正文、独立虚框），而同款游戏里收件箱 / 朋友圈的空态是 v3.5.423 的统一卡（图标 + 主标题 + 指引、字号乘 --ui-scale）——玩家在一次会话里会见到两套空态语言，手写那块还没有图标，读起来更像「出错了」而不是「还没解锁」。本版把手写卡并入统一构造器：panels.js 把 emptyStateCard 挂到 window.SakuraEmptyCard，engine.js 新增 cgEmptyCardHtml() 优先取用、取不到时输出同构 HTML 兜底（post.bundle 若尚未加载，空态不许退化成一行字）；保留「还没有解锁的画」与画面总张数，标题栏「结局图鉴 · 0 / N」不动；顺手删掉 .cg-viewer-empty* 三条死样式。实测 320×480@130% 卡片 294×202（top 121 / 底 323，层内元素越界 0、横向溢出 0、✕ 47×44 命中自身、Esc 可关），390×844 卡片 342×145；两档 pageerror 0。另加探针 tools/qa-cg-empty.mjs 把「三要素 / role=status / 图标 aria-hidden / 无横向溢出 / 层内不越界 / ✕ 可点 / Esc 可关」做成两档断言；tests/empty-state-card.test.mjs 由 3 条扩到 4 条（必须优先取统一构造器 / 兜底同构 / engine 与 css 两侧都不许再留手写结构）。" },
    { ver: "3.5.424", note: "关键词面板「收集进度」的计数串在 320×480@130% 右端溢出 24px（整串 253px 塞进 229px，「0 段」的「段」压在卡片边上）。病根不是宽度不够，而是三段各自 white-space:nowrap 又彼此紧邻、中间没有文本节点 —— 浏览器在 inline 边界找不到断行机会，于是硬挤成一行被裁；而 v3.5.421 加的「三段 top 相同」判据恰好把这种状态判成通过（同一行正是溢出时的样子），假绿了一版。本版段间留真实空格并把三段改 .kw-prog-seg（inline-block + nowrap）：放不下时在「·」处折行，320@130% 折两行、每段完整、段右溢出 0、容器 scrollWidth==clientWidth；devtests 1av 同步改成「每段单行完整 + 不溢出容器」的行为层判据，qa:copy-fit 扩到 6 档（320/390@130%、320/390@90%、320@115%、1280@130%）并改查溢出而非同行。顺带纠正认知：字号档真实范围是 0.9–1.3（saves.js 的 min/max，滑杆 step 0.05），1.5/2.0 并不存在，不该按它们设计判据。" },
    { ver: "3.5.423", note: "收件箱与朋友圈的空态只有一行居中字（「收件箱是空的」「还没有动态」），玩家点开空面板不知道该等什么、也不知道内容从哪来 —— 与 CG 图鉴的空态说明卡（图标 + 主标题 + 指引）不是一套语言。本版把两处改成同一个 emptyStateCard：图标（✉ / ✦）+ 主标题 + 一句「什么时候会有内容」（收件箱写清来信人是诗雨、夏织、苏念；朋友圈写清「走完新的一天」），卡片 role=status、图标 aria-hidden，字号全部跟随 --ui-scale，max-width 420px 兜宽屏，max-width:480px 下内边距收到 18/14。新增 tests/empty-state-card.test.mjs 三条（三要素/两处都走同一构造器/CSS 缩放与窄屏收紧）。" },
    { ver: "3.5.422", note: "130% 字号下关键词面板那句「关键词来自剧情…」占 4 行（137px），把「✦ 关键词合成台」标题压到视口底边 391（面板体 113–412），首屏只剩 21px，新玩家看不出面板下半段还有合成台。本版把说明收成 26 字一句「关键词来自剧情线索与选择；集齐两个可在下方合成台合成新概念。」：320×480@130%/150% 稳定 3 行 109px，合成台标题上到 363；390×844@130% 与 320@100% 各 2 行（81/69px），标题 393/310。三要素（来源、门槛、去处）一字未丢。同版把「九类面板打开后 scrollTop 必须为 0、焦点必须留在面板内」接进 test:defects 全量门（160 → 161 项），让 v3.5.420 修的那个坑今后每轮都被守。" },
    { ver: "3.5.421", note: "关键词面板的「收集进度」在 320×480@130% 这一档把计数折成两行：「关键词 0/11 · 合成 0/11 · 记忆」一行、「0 段」另起一行并右对齐顶到卡片边，看起来像两个错位字段，玩家会把「记忆」当成没有数值的孤立标签。本版把计数拆成三个 white-space:nowrap 片段，每段（关键词 N/M、合成 N/M、记忆 N 段）整体不拆开，换行只可能发生在段与段之间的「·」处。四档实测（320×480@100%/130%/150%、390×844@130%）三段始终同行、面板无横向溢出；并给截图巡检补上 --scale 参数，130% 这一档今后进巡检视野。" },
    { ver: "3.5.420", note: "上一版给关键词面板加的折叠按钮，顺手把面板的打开位置弄坏了：它成了面板里第一个可聚焦元素，ensureOverlayFocus 送焦点时浏览器默认滚动目标进视野 —— 320×480@130% 折叠按钮在内容 330px 处，于是每次点 🔑 面板一打开就停在中部，顶部「✦ 收集进度」与首次进入的引导行被顶出视口（实测提示行 top -87、面板 scrollTop 330），零关键词的新玩家根本看不到面板自己那句「点这两个关键词可以试合成」。本版把焦点注入统一改成 focus({ preventScroll: true })：焦点照样进面板（v3.5.338 的键盘困焦不退化），滚动位置保持 0。九类面板（关键词/图鉴/CG/流程图/统计/收件箱/朋友圈/设置/存档）在 320×480 实测 scrollTop 全 0、焦点全在面板内（或在其上的玩法说明层里），关键词面板入口提示行 top 回到 243 可见。新增契约 tests/overlay-focus-no-scroll.test.mjs，并把 v3.5.338 那条「必须真的 focus」对齐成允许 preventScroll。" },
    { ver: "3.5.419", note: "关键词面板的首屏被「尚缺材料」占满：v3.5.415 为了让玩家知道合成存在，把缺料的配方也列出来（方向对），但零关键词的新玩家打开 🔑 时 11 条缺料在 320×480@130% 下铺成 2242px（每条 ≈204px，五个 chip 换三行），「✦ 已发现关键词」被推到第 7 屏 —— 面板首屏全是「你还差这个、还差那个」，玩家自己有什么反而看不见。本版把缺料清单**默认折叠**成一行按钮（`▸ 🔒 尚缺材料 11 条 · 含「樱花信」 · 点开`，高 68px，min-height 40 触控底线），点开才是完整清单，`aria-expanded` 与箭头同步，状态存在模块级 `composeLackOpen`（同一会话内重渲染也保持）；进入折叠区顶部补一行规则「✕ 是还没集到的词；两个都集齐才会出现「合成」」，把原来挤在标题里的说明挪过去。折叠不是删信息：默认态 panel sh 3840 → **1694**，「已发现关键词」从第 7 屏（top 2451）提到 **467**（滚 1 屏多就到），展开后 sh 3728 与改前同量、条目仍是 11 条、overX 0。踩到的坑：第一版把 toggle 写成 `display:flex` + `width:100%`，实测宽只有 213（父块是 fit-content 的 inline 上下文），标题折三行高 129；改 `display:block` + inline span 后落到 68。新增契约 tests/compose-lack-fold.test.mjs 2 条（默认折叠/信息不丢/状态在函数外/三处同步）。" },
    { ver: "3.5.418", note: "发版自检的盒子名过期了：verify_release.sh / deploy_box.sh 默认 sbjp，而盒子 2026-12-25 已改名 hqlak47 —— --with-box 的三项 2096 检查每次全红（「首页不可用 / 缺 X-Frame-Options / 缺 CSP frame-ancestors」），看起来像线上安全头退回，实则 instabox exec 连的是不存在的盒子、out 为空，三条判据一起 fail。实测：换 GAYME_BOX=hqlak47 后同样的站点与同样的 nginx 配置一次 28/0 全绿，证明线上从未出问题。本版把两个脚本的默认值都改成 hqlak47（仍可被 GAYME_BOX / SAKURA_BOX 覆盖，换盒子不必改脚本）。这类「工具指针漂移」最危险的地方是它长得像产品回归 —— 以后见到一组检查同时全红且彼此不相干，先核工具指到哪，再核产品。" },
    { ver: "3.5.417", note: "未破环结局唯一的出路（合成樱花信）没有入口：结局屏只有「返回标题 / 结局图鉴」，提示行「⟲ 还差合成「樱花信」」是纯文本，要照它去做得先返回标题、再继续/新游戏拿到顶栏，才能点 🔑 开面板 —— 一个指引要走三段路，多数玩家会当成「就这样了」。本版把这一行变成入口：role=button + tabindex=0 + aria-label + 虚线下划线（≤360px 隐藏分隔符，下划线直接写在两段文字上），点击/Enter/空格 → 打开关键词面板（合成台就在里面）。关键在复位：loopHint 是复用的 DOM，上一局加过的 role/tabindex/onclick 会带到真结局屏，所以把 removeAttribute 写在分支链之前，其余结局一律恢复纯文本。另外打开前先 loopHint.focus()，否则关闭面板时「打开前的焦点」记的是 BODY，键盘玩家要从文档开头 Tab 回来（实测修前关闭后 activeElement=BODY，修后回到 ending-loop-hint）。验收：结局屏点提示行 → 面板开、有樱花信按钮 → 合成提示「走到最后那屏会多出一条选择」 → 点真实关闭键 → 结局屏仍在、overlay 关、焦点回提示行、pageErrors 为 null。新增契约 tests/ending-unbroken-entry.test.mjs 2 条（其中一条反向验证过：用 ending.id === \"true_end\" 定位分支会让断言假绿，改按 loopHint.textContent 定位）。" },
    { ver: "3.5.416", note: "上一版把缺料配方列出来了，但缺的那一环仍没交代：①「祭信」「未寄信」不在关键词池里（它们是配方产物），玩家看到「✕ 祭信」会去游戏里找一个根本不存在的词 —— 本版用 resultSet 判定缺料名字是否本身是某条配方的 result，是的话在「还差 N 个关键词」后补一句「部分需先合成」。②合成「樱花信」成功时原来只有一句「✦ 合成成功：樱花信」，而它是唯一有下游的产物（解锁真结局最后那屏的隐藏选项），玩家不知道这算什么。引擎的 refreshChoicesAfterCompose 只在「当前正停在带 choice 的节点上」时重绘，所以这里必须按真实状态分两句：停在选项屏 →「这一屏已多出一条选择」；其它位置（含结局屏之后）→「走到最后那屏会多出一条选择」。分两句而不是一句「选项已解锁」，是因为结局屏之后合成的玩家根本回不到那一屏，写「已经多了一条」就是假承诺。两句与「合成成功」合并成同一条 flashAction 抢占提示：实测分两条发时，后发的那条被队列挡住，要等 1.2s+320ms 才出现，玩家早已关掉面板。验收：true_choice 上合成后关闭浮层，选项 3 → 4 条、新增「★ 「樱花信」—— 把祭信与未寄信合在一起 ★」；提示在 320×480@130% 实测 288×54、底边 476/480 在视口内（4px 余量，因此文案压到 22 字）；320×480@130% 缺料条目横向溢出 0。新增契约 tests/compose-chain-hint.test.mjs 2 条。" },
    { ver: "3.5.415", note: "结局屏刚补的「还差合成樱花信」在下一步直接断掉：renderKeywords 的合成台只筛「两个原料都已拥有」的配方，而樱花信要「祭信」+「未寄信」，这两个本身还是合成产物（祭信=樱花祭+回信，未寄信=匿名信+学姐）——只要缺其中任何一个，关键词面板里就完全没有樱花信的痕迹，玩家照着提示打开面板，得到的反馈是「没有这东西」。本版把配方分成两组：可合成的照旧在上（带「合成」按钮）；尚缺材料的列在下面，原料名照示（学姐在 d2_loop 台词里本来就讲过要先有哪两个），缺的那个加「✕ 」前缀、行尾写「还差 N 个关键词」，并且明确不给合成按钮（缺料时点了也不该给出口）；合成台的渲染条件从「有可合成配方」改成「有配方」，零关键词的新玩家也能看到合成台存在（原来开局整块不渲染，等于告诉玩家本作没有合成）。实测 320×480@130% 缺料 9 条 / 全新 11 条、844×390@130% 缺料 9 条、390×844@130% 两料齐时缺料 10 条；樱花信那一行三档都在、横向溢出 0（overX 与 scrollWidth-clientWidth 全 0）、面板 body 照常可滚（sh 1410~3390 / ch 207~612）；390 档点「合成」后 composed 增加「樱花信」并出现在「已合成概念」、不再出现在缺料区，pageerror 0。新增契约 tests/compose-locked.test.mjs 1 条（必须有 lockedRecipes 分组 / 缺料条目不得含 compose-btn / 渲染条件必须是配方总数）。" },
    { ver: "3.5.414", note: "LOOP ENDING（未破环）结局屏不给下一步。true_ending 的正文与真结局 true_break_ending 几乎一字不差（只差最后一句「这一次，樱花不会再倒着飘了」），玩家读完很容易以为已经通关；而结局屏底部那行走的是通用 else 分支「⟲ 第 N 次循环 · 关键词与记忆将被保留」，没有任何字告诉玩家还差「合成樱花信」，也没说该回下一轮去做。本版给 showEnding 加 true_unbroken 专属分支，把这句整段替换为「✦ 还差合成「樱花信」 · 才能打破循环」（金色高亮），结构与通用分支完全同构（两段 + .lh-sep 分隔，窄屏隐藏分隔符后仍折两行），因此不新增行高：320×480@130% 实测 contentBottom 461/480、hintBottom 437 与改前逐像素一致；320×480@100% 398/480；844×390@130% 382/390（这一档只有 8px 余量）也一字未变，ending 区 scrollHeight-clientHeight 三档均为 0。新增契约 tests/ending-unbroken-hint.test.mjs 1 条（必须有该分支、点名樱花信、排在通用 else 之前、沿用 lh-sep 结构）。" },
    { ver: "3.5.413", note: "超时文案要跟 v3.5.412 的机制对齐。上一版让超时未回复的限时来信在下一轮循环里重新可回（存档层 saveInbox 按周目重置），但卡片里的过期说明仍写着「未在限时内回复。消息已过期。」，提示条也只说「写过的内容还在这条里，点开可复制」——玩家会以为这封信永久失效，根本不会再去下一轮碰它，五段视角独白的可达性修复就被文案抵消了。本版把过期说明改成「未在限时内回复。这条这一轮错过了；下一轮循环里，它还会再来」，提示条改成「消息超时未回复 · 写过的字还在这条里，下一轮循环还会再来」（24→26 字，按内容伸展的提示条在窄屏不额外增高）。措辞严格限在「下一轮循环」：存档层只在周目变化时重置，同一周目内不会回来，写成「随时能再回」就是假承诺。过期态说明与残留草稿都在卡内滚动区，多一行不影响「关闭」按钮常驻。新增契约 1 条（inbox-timeout-draft 4/4）。" },
    { ver: "3.5.412", note: "限时收件箱消息在「新一轮循环」里要重新可回复——此前一次超时就永久锁死。收件箱有三条带 deadline 的来信（诗雨 D2 小说建议 30 秒、诗雨凌晨三点 45 秒、还有一条 30 秒），超时后 Saves.saveInbox 按 id 去重直接 return false，这条消息就永久停在「已超时」，再玩多少轮都不会重新给机会。而剧本里有两个视角节点只认这些限时消息产出的记忆：诗雨·敢（只来自 msg_shiyu_d2 的 brave 匹配）、诗雨·凌晨·写下去（只来自 msg_shiyu_night），也就是说一次限时失败 = 两段内心独白永久不可见，且玩家完全无从得知。本版给收件箱记录加 loop（所属周目），只在「已过期且未回复」且「记录周目 ≠ 当前周目」时重置为未读未过期：同周目内重访同一节点不重置（防止用回退/回放无限续命刷时限）、已回复的永不重置（回复是不可撤销的事实）、旧存档没有 loop 字段按第 0 轮处理（跨周目同样救得回）。重置后照常走 flashHint「新消息」与收件箱红点，玩家在新周目能再试一次，与时间循环「重来一次」的设定一致。新增 tests/inbox-loop-retry.test.mjs 6 条（首轮入队、同周目不续命、跨周目重置、已回复不重置、老存档兼容、三条 deadline 消息全覆盖）。" },
    { ver: "3.5.411", note: "正文末行门禁（test:tail）在旧引擎上一直 9 个节点假红，根因不在文案也不在换行，而在「正文框其实能横向滚」：矮屏/窄屏档 #dialog-text 是 max-height + overflow-y:auto，而 CSS 规定一个方向 auto、另一个 visible 时 visible 会被算成 auto，于是 overflow-x 实际也是 auto。320×480@1.3 实测 scrollWidth 262 > clientWidth 259，那 2.7px 全部落在含 U+2060（word joiner，剧本用来防断行的不可见字符）的长句上——Chromium 1169 把这类字符按极小宽度参与排版，Chromium 1243 不计宽，两种引擎的差值就表现为「经典滚动条占 15px 宽 + 长句右溢 3px」。本版给正文框显式 overflow-x:hidden + overflow-wrap:break-word：正文是纯阅读区，横滚既不该出现（会吃掉 15px 宽、让长句换行点随滚动条出现与否抖动），长串也允许在框内折断，纵向滚动行为一字未改。量具同步校准：overflow-x:hidden 下 scrollWidth 仍会大于 clientWidth，但那点余量既滚不动也看不见，故判据按「能不能滚」分档——hidden 允许 ≤8px 排版余量，auto/scroll 一个像素都算缺陷，明细行会打印 ovx 便于复核。实测同一份代码、同一批节点：Chromium 1169 下 320×480@1.3 由 clip=9 → clip=0、844×390@1.3 全程 clip=0，npm run test:tail 两档 EXIT=0；Chromium 1243 下数值一字未变（原本就是 0）。" },
    { ver: "3.5.410", note: "界面字号这件事欠的账比前几版大得多：对白、选项、面板、存档槽都跟随缩放，但一进玩法就全部退回原尺寸。全 css 普查（按规则块扫 font-size，排除 calc / var / em / % / rem）发现 css/games.css 里 88 个玩法层的基础档共 364 处字号全写死、跟随数为 0，style.css 另有 23 处基础档写死（标题页主标题与副标题、菜单按钮、顶栏、存档面板标题、收件箱头像文字等）。本版把两边共 368 处基础档字号改成 calc(Npx * var(--ui-scale, 1))，100% 档数值一字不变。同时新建 tests/ui-scale.test.mjs + 基线快照 tests/fixtures/ui-scale-baseline.json，把「允许写死的字号」固化成清单：以后新增任何写死字号直接红灯并打印出选择器，不必再靠人肉普查发现 —— 这正是前两版分别漏 8 处和 21 处的根因。基线保留 114 条、逐条写明理由：95 条是 @media 档位里的压缩值（矮屏/窄屏有意压小，跟随缩放会把「压扁」变成「放大」，如 #click-hint 窄屏 12px 还被 v3.5.213 契约锁着）、19 条是装饰尺寸（图标 emoji、伪元素图形、邮票印章文字）。负例验证：临时加一条 font-size:17px 契约立刻报红并点名该选择器。抽样实测 390×844 下标题 13→16.9、存档面板标题 22→28.6、对白 17→22.1、塔罗提示 20→26、玩法按钮 17→22.1 一律等比；320×480 有部分条目被窄屏档写死值盖住（档位跟随下一版单独处理，需逐档实测不能盲改）。npm test 348/348、consistency 69/69、ui-scale 3/3。" },
    { ver: "3.5.409", note: "回响与气味闪回层能滚了却没有「下面还有」的提示，内容在层的上下边缘被硬切。这两层自上版补 overflow-y: auto 后已可滚动，但全项目另外四个可滚区（收件箱回信卡、时光胶囊投递层、后日谈四层）都接了 14px 两端渐隐，唯独这两层漏了。本版新增内部工具 bindLayerScrollFade(el)，在回响的已确认态、回响的正常态、气味闪回三处 appendChild(layer) 之后各绑一次公共判据（必须挂载后再绑：未进文档时 scrollHeight 与 clientHeight 都是 0，首帧就会判「不可滚」而永不挂类）；CSS 给两层补 fade-end / fade-start / fade-start.fade-end 三组合 14px mask。实测 320×480@130%：回响初态挂 fade-end（层 sh 516 / ch 480），滚到底只剩 fade-start；气味闪回在 320×480@130% 内容本来不溢出（sh=ch=480）故不挂类、边缘不被白切，另造两个溢出档（320×360@150%、320×400@130%）验证 fade-end → fade-start 切换正常。新增契约 1 条（三处绑定必须落在两个触发器函数体内 + 六条渐隐规则），layer-overflow 15/15。" },
    { ver: "3.5.408", note: "梦境 / 回响 / 气味闪回三层也没跟随「界面字号」，130% 下梦境层还会把「✕ 醒来」压掉一半。只读普查确认这三层共 21 处字号全写死（梦境：场景圆 14/12px、标题 20px、提示 13px；回响：抬头 16px、引文 22/18px、来源 13px、已确认 14px、选项 16px、关闭 13px；闪回：标签 12/10px、正文 20/15/17px、闪回 16/13px、按钮 17/14/15px），跟随数 0 —— 与上一版投递层是同一批漏网（都是 v3.5.227 字号线普查之后新增的剧情互动浮层）。本版 21 处全改 calc(Npx * var(--ui-scale, 1))，图标（场景圆里的 emoji 26px、回响引号 22px）属刻意固定的装饰，白名单不动；100% 档数值不变。溢出兜底两层：回响与闪回原来都是 flex center 且没有 overflow，一旦内容因放大高于视口，就会像 v3.5.406 的投递层那样把溢出量上下均分到屏幕外（读完信没有出口），本版给两层基础档补 align-items: safe center + overflow-y: auto。另修梦境层两处连带缺陷：① .dream-grid 顶部留白 56px 写死不跟随缩放，而标题是绝对定位、不占流 —— 130% 下标题折成三行高 111、压住首排场景圆 22px，本版留白改跟随缩放；② 窄屏（≤768px）标题居中时 130% 右边缘 240 与右上「✕ 醒来」左边缘 210 重叠 30px，按钮被文字压掉一半，本版窄屏标题收字号到 16px、字距 6→2、改左对齐并留 128px 右侧空位。实测 320×480@130%：标题 20–80、首排卡 117、醒来按钮 210–300，三处零相交；130% 下三层字号 12→15.6、13→16.9、16→20.8、17→22.1、20→26、22→28.6；三层内容均未溢出（闪回 390×844 内容 102–558、按钮 586–672），回响 320×480 层 sh 516 / ch 480 可滚且选项按钮 228–314 首屏可见。新增契约 1 条（21 处字号 + 两层可滚兜底 + 网格留白 + 窄屏标题让位），layer-overflow 14/14。" },
    { ver: "3.5.407", note: "时光胶囊投递层不跟随「界面字号」，130% 下整层文字一动不动。这一层的四类文字全是写死 px：标题 18px、来源标签「XX 写于 …」12px、信正文 17px、「读完」15px（矮屏档另降到 15/11/14/14）。设置里把界面字号调到 130% 时，对白到 22.1px、玩法说明栏到 16.9px，而投递层的 200 字长信正文仍是 17px —— 这一层偏偏是玩家要逐字读完再写回信的地方（320×480 下 @100% 与 @130% 实测数值完全相同，连层高都是 676，说明缩放一点没进来）。从 v3.5.227 起「字号跟随界面字号」这条线一路补到对白、选项、面板、教程、97 个玩法按钮与状态行，投递层是一路漏下的一个。本版把 8 处（基础档 4 + 矮屏档 4）全改成 calc(Npx * var(--ui-scale, 1))，100% 档数值一字不动。实测七档：320×480@100% 正文 14px（矮屏档基线）、@130% 18.2px；390×844@100% 17px、@130% 22.1px；标题与来源标签、读完按钮同步放大（矮屏 19.5 / 14.3 / 18.2，常规档 23.4 / 15.6 / 19.5）。放大后卡片顶仍 ≥50、卡片底仍 ≤视口、「读完」仍首屏可见（390×844@130% 733–783），滚动区 scrollHeight 从 1374 长到 2093、底部渐隐照常挂上，标题 / 标签 / 正文三处 scrollWidth > clientWidth 全为 false（无文字被裁）。顺手把 .tc-deliver-close 上一条重复的 `flex: 0 0 auto` 小规则合并进主规则块，避免同选择器分块写、后续契约与维护都只看到第一块。新增契约 1 条（基础档 4 处 + 矮屏档 4 处必须 calc + var(--ui-scale)），layer-overflow 13/13；npm test 346/346。" },
    { ver: "3.5.406", note: "时光胶囊投递层在普通手机竖屏上会把玩家硬卡死在那一层。这一层是 flex + center + overflow:visible，此前只有矮屏档（高度 ≤560）修过「顶端对齐 + 层内可滚」；390×844（最常见的手机竖屏）高 844 不落在矮屏档，收 3 颗满字（200 字）胶囊时整张卡 1503 高 —— 卡片顶 -315（标题「——过去的自己寄来了一封信——」整块在屏幕上方之外）、「读完」1115–1158 在视口外，而层自身不可滚：玩家把信读完也点不到唯一的出口，只能刷新页面。375×667 同样（顶 -403 / 按钮 1026–1069），1280×800 也差 1px（-2 / 801）。改法照 v3.5.403 回信卡同一套结构：卡片改竖排分区 —— 标题与全部胶囊收进 .tc-deliver-scroll（flex:1 1 auto + min-height:0 + overflow-y:auto，卡内唯一滚动区）并接上公共两端渐隐，「读完」留在卡片里 flex:0 0 auto 常驻卡底、任何档位都不用滚就点得到；卡片加 max-height:calc(100vh - 90px) + overflow:hidden（90 = 层内边距 60 顶 + 30 底），矮屏档另有 calc(100vh - 66px) 覆盖。层本体基础档补 align-items:safe center（装得下仍居中、装不下退化成顶对齐，不再把溢出量上下均分）与 overflow-y:auto 兜底。实测七档（320×480@130% / 320×480 / 375×667 / 390×844 / 390×844@130% / 844×390@130% / 1280×800）：卡片顶全部 ≥50、卡片底全部 ≤视口、「读完」全部首屏可见（390×844 下 740–783），滚动区 ch/sh 分别为 334/719、448/1374、625/1374、244/404，首屏渐隐只剩底部。踩到一个静默坑：第一版把渐隐绑在 appendChild 之前，元素不在文档里时 scrollHeight 与 clientHeight 都是 0，首帧判「不可滚」之后再没人 refresh —— 永远不挂类且没有任何报错；改到挂载之后绑定即正常。新增契约 1 条（结构分区 + appendChild 顺序 + 层安全对齐 + 卡片高度上限 + 滚动区三件套 + 渐隐三组合，layer-overflow 12/12 通过）。" },
    { ver: "3.5.405", note: "回信卡的卡内滚动区，键盘根本到不了。v3.5.403 把卡片改成「正文滚、按钮常驻」之后，.inbox-reply-scroll 是卡里唯一的滚动容器，但它一直是个不可聚焦的普通 div（tabIndex -1、没有 role）：844×390@130% 下正文 195px 只露 86px，纯键盘玩家按 Tab 只能落在「稍后回复（保留倒计时）/ 输入框 / ✉ 寄出」三处来回，焦点一旦进了输入框，PageDown 与方向键都被 textarea 吃掉、滚不动外面那层 —— 正文下半段永远读不到。而这一层是限时 30 秒回信，读不全信就写不好回信，等于把一部分玩家关在门外。这一版给滚动区补 tabindex=\"0\" + role=\"region\" + aria-label=\"来信正文\"：能进 Tab 序列、方向键与 PageDown 原生可滚，读屏也会念出这是「来信正文」区域（否则只念内容、听不出可滚）；焦点环直接吃全局 [tabindex]:focus-visible（粉白 2px），视觉零改动。同时按真实可滚性兜住：320×480 与 390×844 实测 ch = sh = 193，tabIndex 退回 -1 —— 不可滚的档位不该白占一个 Tab 站：键盘玩家 Tab 到那儿什么也滚不动，只会以为游戏卡了。实测 844×390@130% Tab 序列为「稍后回复 → 来信正文 → 输入框 → ✉ 寄出」循环，焦点在滚动区按 PageDown 得 scrollTop 0 → 75，按空格 + Enter 不推进剧情也不关层；已回复 / 已过期两态（ch 202 / sh 244 与 213）tabIndex 同样为 0、底部渐隐正确挂上。新增契约 1 条（滚动区必须 tabindex=0 + role=region + aria-label，且不许退回 -1，layer-overflow 11/11 通过）。" },
    { ver: "3.5.404", note: "上一版把收件箱回信卡改成「来信正文滚动、按钮常驻」之后，卡内那块滚动区在 130% 矮横屏只有 86px 高（内容 195px），滚到中段时上下都被硬切 —— 玩家看不出上面还有来信、下面还有倒计时，滚到最下面也看不出可以往回翻。后日谈四层（时间线 / 回信分拣 / 纸条墙 / 校刊校对）从 v3.5.392 起就有跟着滚动位置走的两端渐隐，但判据写在 js/games/afterword.js 里、只服务那四块；这一版把判据抽成公共工具 js/ui/scroll-fade.js（window.SakuraScrollFade.bind），收件箱回信卡与后日谈四层共用一份：只有真能滚（scrollHeight - clientHeight > 2）、那个方向确实还有内容才挂 fade-start / fade-end，滚到边就撤，内容不足一屏时一律不淡 —— 不做假承诺。同时给倒计时文案变化（最后 10 秒会变长、能改 scrollHeight）和「切到已回复 / 已过期」两种收尾内容各补一次重算。实测 844×390@130%（滚动区 86 / 195）：初始只有底部渐隐，中段两端都淡，滚到底只剩顶部渐隐，computed mask-image 三组合都对；320×480 与 390×844 下滚动区 ch = sh = 193，不挂类、mask 为 none，不会白切边缘。另修一处顺手债：afterword.js 的本地 bindScrollFade 改为薄封装调公共实现，公共模块没加载（老缓存）时退回本地实现，后日谈四层不会失去渐隐。新增契约 1 条（公共实现判据 4 条 + 构建顺序 scroll-fade 必须在 panels 之前 + 面板接线 + CSS 三组合 14px，layer-overflow 10/10 通过）。" },
    { ver: "3.5.403", note: "矮横屏收件箱回信卡点了没反应、只能等消息过期：844×390（iPhone 横屏就是这一档）实测回信卡 472px 高、130% 字号 522px，而视口只有 390 ——「✉ 寄出」落在 366–422（130% 档整块在视口外）、「稍后回复」430–464，两个按钮都要盲滚才点得到，卡上没有任何「下面还有按钮」的提示；限时消息倒计时照跳，玩家找不到出口，只能看着它过期。改法照 v3.5.402 后日谈四层同一套结构：卡片 display:flex + flex-direction:column + max-height:calc(100vh - 2*padding) + overflow:hidden，来信正文与倒计时收进 .inbox-reply-scroll（flex:1 1 auto + min-height:0 + overflow-y:auto，min-height:0 是关键），回复区 .inbox-reply-form（textarea + 寄出 + 稍后回复）flex:0 0 auto 常驻卡底；「稍后回复」原来 append 到 card 末尾，改挂进回复区（margin-top 8 → 4px 抵消 gap），并 align-self:flex-start 保持原来的左对齐小字；已回复 / 已过期两种收尾内容也进滚动区，关闭、复制按钮留在常驻区。矮档（≤480 高）输入框 100 → 56px，把高度让给正文（@130 实测滚动区 44 → 88px，否则只有两行信可读）。实测三态（可回复 / 已回复 / 已过期）× 320×480 / 375×667 / 390×844 / 390×844@130 / 844×390 / 844×390@130 / 1280×800 七档：按钮全部首屏可见且 elementFromPoint 命中自身，最紧的 844×390@130 下「寄出」226–285、「稍后回复」298–332，卡片 25–365 全在视口内。顺带交一条全量普查结论：88 个玩法 kind × 89 个节点 × 4 档（320×480 / 390×844 / 844×390 / 1280×800），294 个可点元素逐个 scrollIntoView 后做 3×3/5×5 网格 elementFromPoint 采样 —— 零遮挡、零越界、零「命中区 < 28px」，往后不必重复扫；另做一次全剧本文本体检（783 条文本，占位符残留 / 标点混用 / 叠字 / 空括号 / 连续空行 / 单句 > 90 字）仅 1 条「改不了了」属正常口语。" },
    { ver: "3.5.402", note: "后日谈四层（时间线 / 回信分拣 / 纸条墙 / 校刊校对）的「确认」不再要滚到底才出现。390×844 实测：这三层中间内容分别是 708 / 908 / 1043 高，而卡片是整卡滚动 —— 玩家要把整张卡往下拖 200 / 400 / 558px 才看得到「确认回应 / 确认张贴 / 确认稿件」，卡片上除了底部那道渐隐再没有任何「下面还有内容」的提示，多数人会以为自己没做对、卡在这一屏出不去。矮屏档（≤560 高）从 v3.5.297 起就是「卡片竖排 + 中间滚动 + 按钮留在卡底」，这次把同一套结构提到全部档位：四张卡片改 display:flex / flex-direction:column / overflow:hidden（不再整卡滚），内容区 .timeline-stage / .triage-columns / .wall-columns / .proofread-columns 收成 flex:1 1 auto + min-height:0 + overflow-y:auto（min-height:0 是关键，否则 flex item 默认 min-height:auto 顶住不缩，等于没滚）；两端渐隐规则（fade-start / fade-end）从矮屏档提到全局 —— 非矮屏滚动时同样提示「下面还有」，滚到边就撤。实测 320×480 / 667×375 / 390×844 / 390×844@130 / 844×390@130 / 1280×800 六档 × 四层共 24 组：确认按钮全部首屏可见（390 下 741~781，与修前位置相同但不再需要滚），elementFromPoint 命中按钮本身、无一被遮挡；1280 宽屏的校刊校对内滚 197px 但按钮同样常驻。顺带交一条巡检结论：顶栏 10 个面板（存档 / 读档 / 图鉴 / 朋友圈 / 关键词 / 收件箱 / 回顾历史 / 统计 / 设置 / 流程图）× 4 档，文字零裁切（scrollWidth > clientWidth 为 0）、面板容器零越界，面板内部滚动属正常，往后不必重复扫。新增契约 2 条：后日谈四层必须「卡片竖排 + 中间独立滚动」、两端渐隐必须写在全局而非只在矮屏档（layer-overflow 7/7）。" },
    { ver: "3.5.401", note: "88 个玩法层 × 3 档逐层普查，捞出一处玩家「看到无头立绘」的真缺陷：触觉关怀层（.touch-layer）在竖屏手机（390×844）把人物头部切掉了 75px，且滚也滚不回来。两条根因叠加：① @media (max-width:768px) 给 .touch-stage 写死 height:50vh（=422px），而立绘按 60% 宽撑到 664px，stage 是 align-items:flex-end，图片就从框顶向上溢出；② 更根本的是 .touch-layer 用 flex column + justify-content:center，内容 941px > 视口 844px 时 center 把溢出量均分到上下两端，上端那 75px 落在可滚区之外（scrollTop 不能为负），无论怎么滚都看不到头。修法三件：层改 justify-content:safe center（装得下仍居中、装不下退化成顶对齐）、.touch-stage 与 .touch-portrait 加 flex:0 0 auto（禁止被 flex 压扁，热区百分比才对得上图）、窄屏幕档 height 从 50vh 交还 auto。顺带修点击后的对白可读性：桌面 1280×800 立绘 1035px，浏览器默认滚动只把对话区「顶部」送进视口，正文底部仍被视口底和吸底按钮裁掉 105px；现在点完部位做一次底部对齐的补齐滚动，可读底线取「吸底按钮实际顶沿 -12px」（先前只减按钮高度，实测仍重叠 8~14px）。实测 320@130 / 390 / 390@130 / 844×390@130 / 1280×800 五档：立绘零裁切、头/肩/手三处热区全在视口内、对白完整且与按钮零相交。同批普查结论（都写进非缺陷清单）：① CG 大图查看器 11 张 × 3 档零越界、翻页与关闭按钮全在视口内；② 后日谈 postcard/timeline/triage/wall/proofread 五层都是「卡片自身可滚、滚到底按钮完整可见」，竖屏 triage 需滚 200 / wall 401 / proofread 559px，均有 fade 提示；③ perfume 的原料、timeline 的事件池越界元素位于 .pf-ingredients / .timeline-stage 这类可滚容器内部，滚到底最后一个可点元素完整可见且点击生效，非缺陷。新增契约 2 条：触觉层不得被 flex 压扁切头、点后必须按吸底按钮顶沿补齐滚动（layer-overflow 5/5 通过）。" },
    { ver: "3.5.400", note: "全屏层溢出普查换了个判据：不再只看「提示条压在谁身上」，而是逐层量「层内最上 / 最下元素是否跑出视口」，这次抓到两处玩家真的点不到的溢出。① 时光胶囊投递层（.timecapsule-deliver-layer）：收 3 颗胶囊时 320×480@130% 内容顶 -190（标题「——过去的自己寄来了」整块在屏外）、底 670、「读完」按钮 596~639 超出 480 完全点不到；横屏 844×390@130% 顶 -85 / 底 475、按钮 401~444 出底。根因与 v3.5.399 的气味闪回层同型 —— flex + center + overflow:visible，内容一高就上下一起挤出去且层内不可滚。矮屏档（≤560 高）改为顶端对齐 + 层内可滚 + 内边距 16/12 + 字号 15/14/11 + 按钮保底 40px；修后 320@130 顶 10、滚动 22px 即可看到按钮（413~453），横屏 844×390@130 顶 10 / 底 336 全部在屏内、不需要滚。② 视角浮层（.perspective-layer）：内联 cssText 也是 center + padding:40px + 不可滚，320×480@130% 卡片顶 -39（「❝ 内心独白 ❞」整行在屏外）、底 519、「合上」按钮 440~482 被裁 2px。本轮把该层内联样式整体收编进 css/style.css（.perspective-layer / .perspective-card / -tag / -who / -text / -close），基础档补 overflow-y:auto 兜底，矮屏档改顶端对齐 + 字号 14/11 + 按钮保底 40px。" },
    { ver: "3.5.399", note: "回声层与气味闪回层也没让位 —— 这两层同样不挂 body.game-layer-open，顶栏在层内一直可点，玩家一存档提示条就落在 88px。320×480@130% 实测：回声层压住那个大字「敢」4033px²，气味闪回层压住正文 5745px² 与「她那时候在图书馆里这么说」1338px²；横屏 844×390@130% 更重（回声标题 1178 + 大字 3029、气味正文 7740）。两层并入全屏层名单走贴顶细条；气味层顶部就是「✦ 气味闪回」标签、与梦境层一样从 20px 起，一并走 tightSlim（贴 0、约 17px 高）。同一轮还修掉一个更硬的缺陷：气味闪回层在矮屏整块溢出 —— 320×480@130% 实测正文顶 -33（第一行被切在屏幕外）、第二个选项 462~513 超出 480 完全点不到，横屏 844×390@130% 正文顶 -8、选项 343~398 超 8px；根因是 flex column + justify-content:center + padding:40px + gap:28px，内容比视口高时居中会把上下一起挤出去且层内不可滚。矮屏档（≤560 高）改成顶部对齐 + 层内可滚 + 内边距 20/16 + 字号 15/13 + 按钮保底 40px，实测 320@130 正文 20~221、两选项 245~333 全部在屏内，横屏 844×390@130 正文 20~118、选项 142~230。" },
    { ver: "3.5.398", note: "梦境层里提示条压住场景卡 —— 梦境层不挂 body.game-layer-open（顶栏在层内一直可见、可点），所以玩家在梦境里点「存到槽位」时提示条照旧落在 top:88；320×480@130% 实测提示条 127~184 正好压住 .dream-grid 里的「📚图书馆」「🏃操场」两张场景卡各 5148px²，圆环里的图标（📚/🏃）几乎被整块盖掉，玩家会以为这两个场景不能点。这一版把 .dream-layer 并入全屏层名单，走 v3.5.396 起的贴顶细条（2px 起、约 20px 高）—— 实测提示条落在 2~22，与 .dream-title「❉ 樱花倒着飘的夜晚 ❉」、右上「✕ 醒来」、四张场景卡全部零相交，320×480@130% 与 390×844 两档都确认。" },
    { ver: "3.5.397", note: "玩法层里同一个提示条换了个地方压 —— 320×480@130% 下，提示条（127~184）在调音玩法上正好盖住 tn-canvas 的中段（交集 10388px²）、在旧跑步迷你玩法上盖住 .mg-stage 的「跳过这个玩法」与「跑步 ·」标题行（同 10388px²），玩法说明卡开着时还压掉右上「知道了」的按钮边。上一版（3.5.396）只把收件箱回复层认成「全屏层」，玩法层没进名单就仍按 88px 的默认位摆；现在把 gamekit 的 .game-layer 与旧迷你玩法的 .mg-overlay 一起纳入，走同一档贴顶细条（2px 起、高约 20px，落在层顶标题条之上）。" },
    { ver: "3.5.396", note: "收件箱回复层里，顶部那句提示会压在私信正文上 —— 320×480@130% 实测提示条 127~184 正好盖住「如果她推开门后什么都没有呢」那三行的中间，而这一层是限时 30 秒回信，玩家连信都读不完整。上一版（3.5.395）只处理了有「面板下方空白」可用的顶栏浮层族，而回复层整块占满视口、无处可放；这一版把这类全屏层改成贴视口顶部的细条（11px 字号 / 1.3 行高 / 2px 内边距，高约 20px），完整落在卡片上沿之外 —— 实测落在 2~22，卡片从 26 起，与卡片、输入框、寄出按钮、倒计时行全部零相交，正文六行完整可读；卡片自己的内边距（≥18px）保证即便窄档差几像素也只压到卡片空白区。" },
    { ver: "3.5.395", note: "浮层打开时，顶部那句浮字提示（「已保存到槽位 N」等）会整条压在面板内容上 —— 提示条固定在 top:88、z-index 9999，390×844 下读档面板的第一槽正好被盖在 127~184 这段高度里，320×480 也一样；玩家如果在提示还在的 1.2 秒里点了「命名」，输入框上半截被盖住，看不清自己在改什么。现在浮层可见时提示条收成紧凑单行（12px 字号 / 1.4 行高 / 4px 内边距，高度约 27px），并重新定位到「面板底边到视口底边」那条空白里：320×480 面板占到 446 时提示条落在 449~476、390×844 落在 791~818、横屏 844×390 落在 357~384，三档都与面板矩形零重叠（几何上就不可能再盖住面板里的任何元素，含输入框与「↓ 往下还有」提示）；空间不足时贴视口底部并夹在 4px 以内，浮层关闭后下一次提示自动回到 16px 默认字号。" },
    { ver: "3.5.394", note: "存档槽的副信息（时间 · 说话人 · 对白摘要）会露出「第三行上半截」—— 320×480 下九槽写满、名字与摘要都长的时候，硬裁高度是 40px 而行高 18px，等于 2.2 行，第 3 行的 4px 压在按钮行上面，看起来像一行字被刀切了。这轮把行高写死 1.5（裁切点落在行边界）并给副信息区补 2 行定高兜底，即使某档视口下 -webkit-line-clamp 又失效也不会露半行。顺带修掉同一排的视觉语义冲突：标题 / 副信息行的 :focus-visible 原来是「粉色框 + 半透白底」，与下面的命名输入框几乎同款，Keyboard Tab 走过去像激活了编辑态 —— 改成行首 3px 竖条（外阴影实现，不占布局、不压字、不触发换行），焦点目标仍清晰，与输入框明确区分。" },
    { ver: "3.5.393", note: "宽屏（1440×900）上后日谈五层里只有校刊校对那张卡会真滚 —— 931 / 826，要滚 105px 才看得到「确认稿件」，而 macOS 的滚动条默认隐藏、卡片本身又没有任何提示，能不能滚全靠玩家猜。这轮把 v3.5.392 的判据（bindScrollFade 打 fade-start / fade-end）也绑到整张卡片上：窄屏的卡是 overflow:hidden、内容交给内层滚，max ≤ 2 判不出可滚，所以自动不打类，两档共用一份代码；宽屏给四张卡各补三条规则（只淡、顶部淡、两端淡）。顺带把纸条墙 / 时间线 / 分拣三张卡也绑上 —— 宽屏目前不滚，绑上是为了内容变多时自动生效。验证：1440×900 逐层读 computed maskImage，校对卡首屏底淡顶不淡、滚到底反转，其余三张全程不淡（不可滚不该白切边缘）；320×480 四层复验仍为滚到底只剩顶部淡。" },
    { ver: "3.5.392", note: "后日谈四个可滚层（纸条墙 / 时间线 / 回信分拣 / 校刊校对）底部那道 14px 渐隐原来是静态挂着的，滚到底也不撤 —— 320×480@130% 下滚到最后一张卡片时，它的底边与下沿文字仍被渐隐压淡，「下面还有内容」变成假承诺；内容不足一屏时还会白切掉最后一行下沿。这轮改成跟着滚动位置走：能滚、且那个方向确实还有内容，才挂对应的类（fade-start / fade-end），滚到边就撤，两端都有内容则上下各淡 14px，不可滚一律不淡；滚动用 rAF 节流，摆放后卡片增减会刷新一次判据。同时补上「滚离顶部后顶部淡出」——原来上滚之后第一项被硬切。验证：320×480 逐层滚到底读 computed mask，四个层底部均不再透明（改前四个全中），首屏也无顶部渐隐；截图 320×480 纸条墙滚到底「暂不张贴」底边完整。" },
    { ver: "3.5.391", note: "玩法标题与提示普遍以破折号结尾。这批文案是从剧本台词里直接摘的 —— 「调出她裙摆的颜色——」「点击气味卡片辨认——」「按顺序点击琴键演奏——」，台词里破折号后面接着还有一句引语，单独当标题时后面什么都没有，读起来像话没说完。源头散在剧本 14 处 prompt、各玩法代码的默认值和动态 info 里（「弹奏旋律——」「细闻——」），逐处改必然漏，所以在玩法挂载后统一收口：只认「以破折号结尾」这一形态，句中的破折号不动，其余仍保留剧本原样。"},
    { ver: "3.5.390", note: "把 88 个玩法层逐张看完，收三处画错位置的毛病。① 旗子玩法里，模板给外层容器也加了一次图案类名，而图案类名的装饰符号是给旗面用的，于是同一个星标被画了两遍；外层没有定位上下文，那个 ✦ 相对整个玩法层居中，正好落在四面旗子的正中间，旗面本身反而没有星。② 所有玩法「确认」按钮在还不能点的时候，底边会贴一条「未完成」，而 13px 的按钮文字刚好占到那条边上，间隙只剩半个像素 —— 实机上就是两行字糊成一团，旗子、击鼓两屏最明显。底部留出角标的高度后间隙回到 12px。③ 棋子的目标格原来只有一个细线圈压在棕色棋盘上，而这一格的用途就是「走到这里」，现在整格底色提亮加内描边，四格之外一眼能认出终点。"},
    { ver: "3.5.389", note: "玩法层把进度显示了两遍：说明栏那行写着「已对 0/4 · 点击碎片选择」，紧挨着的下方又有一个独立的「0 / 4」。这是两套历史写法拼在一起 —— 早先只有说明栏一行文字，把操作提示和计数塞在同一句里，后来统一加了计数行，旧句子没删干净。同一个数字上下各出现一次，而说明栏本该说「这一步该点什么」，却被数字挤到后半句去。本版十处一起收：拼图、碑刻、马赛克、织布、灯笼、镜像、沙画、地形、涟漪、天体 —— 说明栏只留操作提示与状态（拼图和碑刻保留「点击碎片选择 / 点击另一碎片交换」的选中态，涟漪只留倒计时，天体只留「拖动中」），计数交给下面那一行。"},
    { ver: "3.5.388", note: "88 个 gamekit 玩法层终于全都被看过了 —— 此前它们跟后日谈一样，一张截图都没进过巡检。110 张跑下来 0 横向溢出、0 脚本错误，抽看时抓到茶道那一屏的标题断得很难看：整句「泡一壶茶 —— 调整水温、茶量、浸泡时间」在手机宽度下把「时间」单独甩到第二行。玩法层的标题都是这种长句，逐条改文案治不了根，所以统一让浏览器把两行拉匀。另外修了巡检工具自己两处判据：把卡片里的标题行（20px 高的 strong）误当成按钮报「点击区过小」，以及长列表滚到底后把已经滚出上方的第一项报成「在视口外」。" },
    { ver: "3.5.387", note: "后日谈是玩家只在真结局之后才看得到的一段，37 个节点、五类自绘玩法层（明信片盖章、时间线、纸条墙、校刊校对、分流），此前从来没进过截图巡检 —— 22 张截图全在标题页和面板上。补上这一块之后立刻看到两件事：第一，玩法说明卡右上角的「知道了」是浮在卡片外面的，卡片右沿 382、按钮右沿 377，再叠上焦点环就直接出界，五类层都一样，因为模态卡沿用了收起胶囊那套负外边距撑触控热区的写法；第二，说明正文没有禁孤字，时间线那条「点击左侧事件，再点右侧时间槽，把它放进去」在手机宽度下把「去。」单独甩到第二行。顺带把选项层的底色压深 —— 后日谈那一屏三个人各有整身立绘，原来的遮罩只够压暗风景，裙摆和鞋清清楚楚穿在三个选项按钮后面，标题还压在角色脸上。" },
    { ver: "3.5.386", note: "通关那一屏背后一直站着一个角色：13 个结局里有 6 个（诗雨、夏织、苏念的 GOOD 与 NORMAL）带着立绘，而结局屏的遮罩是半透明的，于是角色头顶压在「GOOD ENDING」和结局大标题上，裙摆压在「返回标题 / 结局图鉴」两个按钮和心动小结上。另外 7 个结局是干净的，同一块屏两种观感。现在结局一出现就把立绘收掉。顺带修标题页那句英文副标题：整串排出来要 443px，手机宽度放不下，于是所有手机上都断成两行、第二行孤零零只剩一个「Time」；改成在 in 前断，窄屏是「Sakura · Letters」和「in · Cherry · Time」两行完整的话，平板和桌面仍是一行。" },
    { ver: "3.5.385", note: "在对话里按 Esc 会直接回到标题，而且不问你一句 —— 回标题不自动存档，所以那一按就是整局进度清零。同一个动作，工具栏的房子按钮是会弹确认的，Esc 却不会，而 Esc 恰恰是玩家想「关掉点什么」时最容易误按的键。这块之前修过三次，但每次都是给收件箱回信卡、写信框、梦境这些具体浮层单独绕开，真正的对话层一直裸着。这轮让两条路共用同一句确认。顺带统一焦点环：设置面板里的滑条和下拉拿到的是暖黄色框，旁边按钮却是粉色框，一屏两种焦点色，黄框套粉滑条尤其刺眼。" },
    { ver: "3.5.384", note: "剧情里谁在说话，全靠对话框左上那块名牌 —— 它是直接铺角色主题色的渐变配白字。夏织的橙色（#f0b878→#d8905c）配 18px 白字实测对比只有 2.19，也就是夏织说话的时候，玩家几乎看不清这几个字是谁。这轮把她（以及其他浅色角色色）的渐变整体压深到 55% 亮度：色相不变、仍然一眼能分出是谁在说，但白字能到 5 以上。顺带把对比度普查又补了一块盲区 —— 收件箱点进去后的回复层（三条限时消息逐条真实进入），之前只测了收件箱列表。" },
    { ver: "3.5.383", note: "结局屏底下那行「⟲ 第 N 次循环 · 关键词与记忆将被保留」一直偏淡，13 个结局里有 11 个会显示它，实测对比只有 3.92~4.04，而它是 13px、按标准要 4.5 —— 也就是说每次通关最关键的那句「进度会保留」一直是勉强能看见。这轮把它从 0.5 提到 0.62，约 5.5，观感仍然很淡但读得清了；顺带把自由写信面板里同样淡的字数提示一并调深。另外结局屏以前根本没进过对比度普查（只测 9 个面板），现在 13 个结局逐个真实进入都要过一遍。" },
    { ver: "3.5.382", note: "有几处字是「浅色写在浅底上」，几乎看不见：折纸那张浅粉信纸上的「樱·时·信·笺」对比只有 1.55，四条折叠说明也都卡在 3.7 左右；旗帜玩法里那行「上蓝下白」的浅绿字直接写在旗面上，白旗上只有 1.37 —— 这轮把旗面标签改成深色半透明底配白字，不管旗面什么颜色都看得清；拼句玩法的碎片字是白的，碎片本身是浅绿、浅蓝、浅紫、浅粉，最差只有 1.4，现在统一压深一层（碎片颜色不变，仍分得清哪块是哪块）；另外摸立绘上的「肩」「头」标签、时间胶囊的字数计数也一并调到 4.5 以上。顺带把玩法普查改成按剧本节点真实进入，89 个玩法现在能测到 88 个。" },
    { ver: "3.5.381", note: "玩法里那些「开始/重置/确认/投出/继续」的按钮，字是白的，底是浅米黄、浅粉、浅绿的 —— 合成下来对比只有 2.07 到 2.33，白字基本糊进底色里，尤其在天平、投瓶、风铃、风筝这几处。这轮把浅底按钮的字换成深棕或深玫棕（对比提到 6 以上），暗金底和浅绿底的按钮把底色整体压深一档（4.2 提到 5.2 以上），另外拼图最亮那块、雾天的信息条、沉默提示、空立绘占位、投瓶的力度数值也一并调到 4.5 以上。顺带修掉普查工具的一个前置步骤缺失：之前单独跑玩法普查时，89 个玩法一个元素都量不到（页面还停在标题页、玩法层被盖着），现在先进对话页再测，88 个玩法逐个体检。" },
    { ver: "3.5.380", note: "玩法里有一批字自己看不清自己：钢琴的白键上写着 Do/Re/Mi，字是半透明的深紫，压在白键上只有 3.4 比 1，八个小字全糊；拼图碎片上的「片1/片2/片3」是白字落在亮橙、亮绿、亮黄上，最差的只有 2.16 比 1，等于看不见；还有写作玩法那句「把词语拖到这里」、时间线的空态提示、折纸信纸上的「樱·时·信·笺」、击鼓鼓面上的「击鼓」，都是刚好卡在及格线上下。这轮把这六处全部调到 4.5 比 1 以上（碎片底色统一压深一档，色相不变、仍分得出哪块是哪块）。另外把对比度普查从 14 个场景扩到 89 个玩法包，过程中修掉普查工具自己的三处误判——它一度把白键上的深字判成 1.38、把天平砝码判成 1.19，查下来是入场动画没跑完就截图、以及窄屏说明遮罩盖在上面导致的假失败。" },
    { ver: "3.5.379", note: "图鉴卡右上角那个「新」小红标看不清——白字压在 #ff5050 上只有 3.22:1，而它是 9 号字，比正文更该清楚。顺手把同族的几个白字角标一起加深成深玫红（收件箱、朋友圈、结局/关键词「新」标），全部提到 5:1 以上。另外这轮把对比度普查的覆盖面补齐了：之前只量了设置面板、而且量的都是空面板的「？？？」，存档、CG 图鉴、关键词、流程图、统计、记忆、朋友圈、收件箱这 8 个真正字多的面板一个没量；现在 9 个面板逐个量，还先把图鉴里的 CG 和关键词解锁出来，让卡片带着真实名称和描述参与测量。顺带修掉普查工具自己的一个误判：浮层打开时它会把遮罩背后标题页的按钮也算进来，而截图截到的是上层内容，凭空得出「对比度 2.42」这种不存在的失败。" },
    { ver: "3.5.378", note: "玩法的说明句和标签读不清。项目之前只查过「元素会不会互相重叠」「字号够不够」，没查过文字和它的底够不够分得开，于是一直有字压在自己差不多的底色上：玩法说明那句 12 号小字压在浮层底上只有 4.31:1，写作玩法里「待打出」的整句 34 号大字只有 2.71:1，涂色的「目标 1/2/3」浅粉字直接压在随机生成的亮绿/亮红色块上，只有 1.04:1 —— 肉眼就是糊成一片。现在说明句和待打诗句都提亮了，目标框的文字垫了一层深色小胶囊，全部提到 6:1 以上。同时补了全站文字对比度普查工具，以后调色能当场查出哪句掉到线下。" },
    { ver: "3.5.377", note: "三个限时迷你玩法（写作 15 秒 / 跑步 10 秒 / 配对 5 秒）、第 3 日的集字、第 4 日的沉默，切后台等于白送时间：它们一直按「每秒减 1」数拍子，而浏览器对后台标签的定时器会节流（常见 1 次/分钟），手机上切走一分钟回来，15 秒的限时还剩十几秒。实测把时间前拨 17 秒，写作玩法倒计时仍停在 15 秒、玩法也不结束。现在三处都改成记「截止时刻」、每次刷新用真实时间反推，切回前台先对一次表；归零当场结算，不再多给你时间。" },
    { ver: "3.5.376", note: "限时消息切回前台只补了秒数、没补结算：倒计时虽然按真实时间算，但切回来时只有「还来得及」那一支会刷新，墙钟早就越过截止时间的那一支什么都不做，只能干等后台定时器恢复。手机上切后台定时器会被冻结，卡片就卡在切走时的秒数上，玩家还能回复一条早已过期的消息。现在两条路径共用同一段结算逻辑，切回来当场关闭卡片、标记过期，并提示写过的内容还在。" },
    { ver: "3.5.375", note: "结局淡入的那一秒里切走，结局节点会被写成「继续游戏」的存档位：下次打开点继续，直接又落回结局屏、再播一遍结局。原因是走到结局节点时先返回、一秒后才显示结局屏，这一秒里游戏仍算「进行中」，切后台就会触发一次强制存档。现在结局节点不再进自动存档，玩家之后再点继续，回到的是结局之前那个正常存档点。" },
    { ver: "3.5.374", note: "「离线可启动」这条回归一直显示跳过，理由写「SW 未接管」，其实是用例自己测不准：把箭头函数写成字符串传给 page.evaluate，Playwright 当表达式求值只拿到函数对象、返回 undefined，判定恒假；另一处又用固定 800ms 后的快照当可玩证据。改成真实函数 + 等引擎就绪后，实测离线启动正常（标题页可读、预缓存 29 项齐全），从此这条给出真结论而不是跳过。新增一条静态守卫，防止同类写法再混进测试。" },
    { ver: "3.5.373", note: "导入备份后「已探节点」这类跨局累计会回退：importData 只把 localStorage 整份换成备份，引擎内存里的 exploredNodes / playCount / loopCount 还是本机旧值 —— ① 实测导入一份含 30 个已探节点的备份后，统计面板仍写「剧情进度 1 / 637」、流程图按本机旧值亮锁；② 更糟的是写回：再走 25 个新节点触发 flushExploredNodes 时，内存旧镜像 + 新节点被整份写回存储，备份里那 30 个节点全部消失（实测一个不剩），跨设备迁移等于白导、还没有任何提示。与 v3.5.370「清空所有数据被内存镜像写回」同一类错：落盘前内存必须与存储对齐。修法：导入回调里先重载 exploredNodes / playCount / loopCount、清 exploredDirty、清空 visitedNodes（本周目交给 currentSession 恢复），**再**调 backToTitle（它开头就会 flushExploredNodes(true)，顺序反了等于白改）。实测导入后面板「剧情进度 30 / 637」「结局 2 / 13」「关键词 3 / 11」，再走 26 个节点后备份的 30 个仍在（共 55）。契约 tests/import-reload.test.mjs 2 条（镜像重载 + 顺序）。" },
    { ver: "3.5.372", note: "图鉴「本页 N 项新解锁，点此定位」这条定位条自己成了新的遮挡物：它被做成浮在面板底部中央的胶囊（v3.5.365 为守住「零占正文高度」而脱流），重叠普查（tools/qa-overlap.mjs，320×480@130% / 844×390@130% / 390×844 三档）实测 12 处压在卡片文字上 —— 关键词页 6 处、结局图鉴 6 处，被压的是「？？？？」「真结局 · 林诗雨」这类卡名，最大一块 239px²；与 v3.5.280 修掉的「圆形 ↓ 浮标压字」是同一个错。改挂到 .overlay-header 的标题行（关闭键左侧）：header 高度本来就由关闭键决定，纵向内边距收到 2px 后胶囊 29px < 关闭键 32px，三档实测 header 高度与无 banner 时完全一致（77 / 69 / 77），首屏完整 CG 卡数不变（1 / 4 / 6，1bk 口径），压卡 0 处，点击定位 + 描边高亮 + aria-label 全部保留；窄屏文字收成「N 项新」（标题行在 320 宽只留约 118px），完整语义走 aria-label。契约 tests/gal-locate.test.mjs 改为「position: static、不许脱流、min-height:0 不撑高标题行」，并新增「不许 position: absolute」的反向断言。" },
    { ver: "3.5.371", note: "朋友圈 6 条动态里有 3 条从来进不了游戏：MOMENTS 每条都写好了点赞、2~3 条评论、好感 / 性格加成，但真正被节点 moment 字段推出去的只有 3 条（d2_noon 与 xz_6 推夏织「今天又被训了」，d4_noon_5 推诗雨「今天他来帮我排剧本」与三人「林诗雨和苏念跑到场边来接我」）；m_d1_shiyu / m_d2_sunian / m_d5_sunian 翻遍 637 个节点一次都没出现 —— 玩家打开朋友圈永远只有 3 条，第 1、2、5 日的内容等于白写，而朋友圈这块从矮屏排版、键盘可达、未读红点到「新」徽标都做完了。修法：按文案语义挂到玩家必经的主线节点，不动任何正文 —— 第 1 日傍晚樱花瓣匿名信落进书包（prologue_32，诗雨「今天的樱花，从教室看出去像一片云」）、第 2 日中午食堂三人同桌（d2_noon_2，苏念「紫色。又是紫色。我什么都没画出来」）、第 5 日离开美术室（common_day5_afternoon，苏念「画坏了。但好像，画坏的那一刻我才知道我想画什么」）。原有 3 条的触发点与时序一字未动（不提前到第 3 日）。契约 tests/moments-wired.test.mjs 5 条（双向对齐 + 同节点不许重复推 + 补接落点 + 原时序不变）。" },
    { ver: "3.5.370", note: "v3.5.369 的两处遗漏：① 设置里「清空所有数据」只重置了 state.visitedNodes，没重置 state.exploredNodes —— Saves.clearAll() 清的是存储，内存这份还在，玩家清空后随便走一个节点就触发 flush，把清空前的累计原样写回，「清空」等于被撤销；现在清空时一并置空。② 流程图节点的 🔒 判据与底部「已访问节点 N」仍只读内存里的 state.visitedNodes，玩家玩过、刷新页面再打开流程图，走过的节点全变回锁 —— 而流程图正是给玩家认路用的；改为读跨局累计 exploredNodes（保留旧字段回退），与统计面板同一口径。" },
    { ver: "3.5.369", note: "数据面板「剧情进度」每开新局就归零：面板取的是 state.visitedNodes（本周目已读），可同一屏的结局 / CG / 关键词 / 合成回忆 / 记忆片段全是跨局累计，玩家新开一局看到「剧情进度 1 / 637」而 CG 还是 5 / 11，会以为进度丢了。根因在初始化处：旧版写 Saves.getFlag(\"visitedNodes\", {})，但全仓库从来没有对应的 setFlag 回写点（git log -S 查无痕迹），等于永远读到空对象。修法：新增独立键 exploredNodes 做跨局累计，gotoNode 里同一节点只记一次；Saves.setFlag 是全量序列化写 localStorage，逐节点写会拖慢翻页，所以攒够 25 个新节点、每次存档快照、回标题时各落一次盘；老存档读入时用本周目已读节点做一次性迁移，避免老玩家看到 0。本周目 visitedNodes 的语义（快进跳过已读）完全不动。" },
    { ver: "3.5.368", note: "学姐线永久不可达：true_5 明确写「去合成台看看吧——把祭信和未寄信放在一起，合成那封只有你合得成的信」，而 true_choice 的隐藏项一选就进 true_break_loop 拿 true_end，true_unbroken 从头到尾没解锁过；可学姐线门槛是 minLoop 1 + requires_ending true_unbroken，真结局又把 loopCount 清零，两个条件同时不满足 —— 越是照着提示玩，越会永久丢掉 SIDE ENDING「看 见」。实测两组建模（解锁 true_unbroken + loop 1 出现选项；只解锁 true_end 时 loop 1 与 loop 0 都拿不到）确认。修法：新增 requires_ending_any（任一结局已解锁即可放行）与 loopChoice 的 orEnding（已解锁该结局时等同 loopCount 达标）；学姐线改 minLoop 0 + requires_ending_any [true_unbroken, true_end]，d2 两条循环记忆选项加 orEnding true_end（同因 loopCount 清零而消失）。节点 choice 与 letter 两条渲染通道口径同步。契约 tests/senior-route-unlock.test.mjs。" },
    { ver: "3.5.367", note: "浮层打开时把背景从无障碍树摘掉：原来只有 trapFocusIn 用 keydown 拦 Tab，键盘用户被关在面板里，读屏用户的虚拟光标不受 keydown 约束 —— 实测设置浮层打开期间可访问按钮名共 20 个，顶栏「朋友圈 / 存档 / 收件箱」一个不少，读屏双击还能真触发。现在 openOverlay 给面板的兄弟节点（top-bar / title-screen / dialog-box / choices / ending-screen / day-bar / heart-bar / clue-layer / bg-layer / bg-overlay / char-layer）设 aria-hidden=true 并先记原值，closeOverlay 原样还原；#flash-hint 浮字与 #boot-screen 不动，播报不受影响。不能给 #game 加 aria-hidden —— #overlay 是它的子节点，会连面板自身一起摘掉。实测：浮层打开期间可访问按钮名 20 -> 2，背景三个按钮全不可见；关闭后恢复 20，pageerror 0。契约 tests/overlay-bg-a11y.test.mjs 4 条（隐藏名单含顶栏 / 禁把 #game 塞进名单 / 开关成对调用 / 真页面 aria-hidden 实测）。" },
    { ver: "3.5.366", note: "朋友圈红点改两段式：v3.5.351 的口径是「进朋友圈即视为看过、红点清零」，但朋友圈是长列表（844x390@130% 首屏只看到一条的卡头 + 正文前 2 行），玩家滚两屏退出，剩下没看的也被算成看过，顶栏樱花红点再也亮不起来 —— 与 363/364 在图鉴上修掉的是同一个错。现在 openOverlay 只置 momentPending（红点继续亮、aria 仍念 N 条未读），renderMoments 用 getSeenMoments 给没看过的动态在作者名后挂「新」徽标（行内，不压右上角时间），closeOverlay 才 markMomentsSeen + 刷新红点。实测：解锁 3 条动态 -> aria「朋友圈，3 条未读动态」；打开面板红点仍显示 3、3 张卡全带「新」；关闭后 seen 落盘 3 个 id、unread 0、红点隐藏；再开 0 个「新」，pageerror 0。契约 tests/moment-badge.test.mjs 4 条（打开只 pending / 关闭才标记 / 徽标行内 / 图鉴口径不许被破坏）。" },
    
    { ver: "3.5.365", note: "图鉴「新」定位条：v3.5.364 给未看条目挂了红色「新」角标，但 CG 图鉴首批只渲染 4 张（BATCH=4，滚到哨兵才追加），新解锁的 CG 若排在 CGS 列表后面，玩家打开面板时角标根本还没进 DOM —— 红点亮着、面板里一个「新」都看不到，只能一路滚到末尾自己找。结局图鉴 13 张、关键词一本十几条同理。现在三类面板顶部都加一条「本页 N 项新解锁，点此定位」：点击滚到第一条并给卡片短暂描边（.gal-flash）；CG 侧先把批次补渲染到出现第一个「新」再滚过去。N 取真实未看数、为 0 时整条不占位。实测 844x390 解锁 CGS 最后 3 张：打开时 banner「本页 3 项新解锁」而 .gal-new 数为 0（缺陷现场），点定位后卡片 8→11、.gal-new 3、scrollTop 0→312、目标卡标题完整落视口、flash=true；390x844 结局 3 项与关键词 3 项定位均 flash=true；关闭面板后红点清零、再开定位条消失，pageerror 0。契约 tests/gal-locate.test.mjs 4 条（banner 三处接入 + 定位实现 + CG 补渲染 + 364 关闭清零语义不许被改）。" },
    
    { ver: "3.5.364", note: "图鉴改成「看得见的新」：v3.5.363 的红点是「一进面板就整类标记已看」，可结局图鉴 13 张卡、CG 图鉴数十张（且分批渲染），玩家滚两屏就退出，剩下没看的条目也被算成看过，入口红点再也亮不起来 —— 等于给了提示又立刻收回。改成两段式：打开面板只记 galleryPendingKind，panels 渲染时把「没看过」的条目挂红色「新」角标（结局卡类型行、CG 卡标题、关键词卡与合成概念卡），CG 卡的可访问名同时带「（新）」；真正 markGallerySeen 放到 closeOverlay，退出面板红点才清零。另修：红点清零时把角标里的旧数字一起抹掉（原来只加 hidden，DOM 里还留着「2」，无障碍树与自动化抓 textContent 会读到过期值）。实测：预置 2 结局 + 2 CG + 2 关键词 + 1 合成 → 红点 2/2/3；打开结局图鉴看到 2 个「新」且红点仍在，关闭后清零、数字被抹掉、aria 回「结局图鉴」，再开无「新」；关键词页 3 个「新」（含合成概念）、CG 页 2 个「新」且 aria 带「（新）」，关闭即清，pageerror 0。契约 tests/gallery-badge.test.mjs 由 6 条扩到 7 条。" },
    { ver: "3.5.363", note: "图鉴「新解锁未查看」完全没有提示：解锁了结局 / CG / 关键词（含合成产物）之后，标题页与顶栏的入口一直是原样，玩家只能靠自己反复翻面板才能发现新内容 —— 与 v3.5.351 修的朋友圈同构。修：新增 GALLERY_SEEN_KEY 记三类已看清单，Saves 增 getGallerySeen / markGallerySeen / galleryUnread（关键词一类把 compose 产物也算进去，合成是真结局门票、最容易被漏）；五个入口挂红点（标题页「结局图鉴/CG 图鉴/关键词收集」+ 顶栏 🔑/🖼️），9+ 封顶、pulse、aria-label 写「N 项新解锁未查看」；进对应面板即整类标记已看并清零；结局解锁 / CG 解锁 / 关键词解锁（节点与线索两处）/ 关键词合成成功后都即时刷新；启动时刷一次，存量玩家一进游戏就看到红点。实测：预置 3 关键词 + 1 合成 + 2 CG + 1 结局 → 红点 4 / 2 / 1，进关键词面板后 🔑 清零、进 CG 面板后 🖼️ 清零、刷新仍是 0（落盘），5 个入口 aria 全部正确，pageerror 0。" },
        { ver: "3.5.362", note: "玩法层（涂鸦/拼贴/拍照/节奏等所有 gamekit 玩法，z-index 36）从来没有困焦：实测 d2_library_doodle 打开后连按 8 次 Tab，焦点序列 body→body→顶栏 BUTTON×5→btn-auto，全在层外；而顶栏此刻被 body.game-layer-open 设成 opacity:0 + pointer-events:none，玩家看到的是「焦点消失」，读屏用户则在 5 个不可见按钮间跳。修法：trapFocusIn 升级为「困焦组」——新增 opts.extra 把层外兄弟节点并进来（玩法说明栏 .game-help-bar 就在 #game 下与层同级，内含「知道了/展开/跳过这个玩法」，只困层会让键盘用户按不到跳过），判据从 !layer.contains(act) 改为 !inGroup(act)；gamekit 的 createShell 接入，窄屏首次进入（.gh-modal 显式模态）初始焦点给「知道了」，并让迟到的 rAF 容器聚焦不再抢焦点。实测：首次进入 focus=gh-toggle、Tab×6 全在组内循环（gh-skip→doodle-submit→gh-toggle）、点「知道了」正常收起、pageerror 0。契约 tests/modal-focus-trap.test.mjs 增 1 条、改 2 条。" },
        { ver: "3.5.361", note: "剧情互动浮层（梦境 / 时光胶囊投递 / 回响 / 气味闪回）按 Esc 会整局掉回标题，当前进度丢失。这四层挂在 #game 不在 #overlay，全局那条「Esc = 回标题」把它们当空气；实测梦境层有「✕ 醒来」却按 Esc 直接 backToTitle()（回标题不自动存档）。改为按层语义兜住、一律不回标题：梦境有打开的场景卡先关卡、否则等同「醒来」；胶囊等同「读完」（要标记已投递，否则下次还弹）；回响 / 气味闪回是必选互动，只提示不关闭（关掉会让玩家卡在节点无路可走）。坑：兜底必须写在 isEditableTarget 守卫之前——场景卡是 role=button，第一版写在守卫之后实测按 Esc 毫无反应。四层各实测通过：梦境 打开卡→Esc 关卡/再 Esc 醒来且 node 前进、胶囊 Esc 后层消失且 node 前进、回响与气味层仍在且不回标题、pageerror 0。" },
        { ver: "3.5.360", note: "① 教程层（新玩家第一屏）没有困焦：实测打开时焦点仍在 body，Tab 5/5 跑到背后顶栏，摸不到「开始故事」→ 初始焦点给按钮 + 层内循环。② 梦境层 4 个场景卡可 Tab 但焦点会出层，出层后只剩「醒来」→ 初始焦点给第一个场景卡 + 层内循环。③ 迷你玩法层声明 aria-modal=true 却允许 Tab 走出模态 → 同一个工具（window.__sakuraTrapFocus 暴露给独立脚本 minigames.js）。契约 tests/modal-focus-trap.test.mjs 扩到 7 条。" },
        { ver: "3.5.359", note: "① #overlay 之外的四个模态层（回信卡 / 回响 / 气味闪回 / 时光胶囊投递）没有困焦：实测打开回信卡焦点仍在 body，按一次 Tab 就穿到背后顶栏 → 抽 trapFocusIn() 统一处理（初始焦点进层、层内 Tab 循环、移除自摘）。② 回信卡关闭后焦点落到 body：窄屏顶栏的「消息」是 display:none，v3.5.342 的「送回 #btn-inbox」静默失败 → 按可见性回退到「更多」/第一颗可见顶栏按钮。新增 tests/modal-focus-trap.test.mjs 4 条。" },
        { ver: "3.5.358", note: "① CG 大图查看器关闭后焦点丢到 <body>：键盘玩家每关一张都要从头 Tab → 关层统一 close()，焦点还给打开它的卡。② 查看器不在 #overlay 内，浮层 Tab 陷阱覆盖不到，Tab 会穿到背后顶栏 → 层内 Tab/Shift+Tab 循环。③ 教程层被 #overlay 盖住时仍吞 Enter/空格（document capture + stopPropagation）→ 被盖住就让路。" },
        { ver: "3.5.357", note: "CG 图鉴里解锁的卡是纯 div + JS onclick，键盘 Tab 停不到、读屏念不出可打开 → 补 role=button/tabindex/aria-label，Enter 与空格等效点击；未解锁卡保持不可聚焦。" },
        { ver: "3.5.356", note: "排队没区分两类提示：环境通知可等，动作回执（已保存到槽位/已删除/已复制/已回复/已点赞/已命名/导入结果/开关切换）等 1.5 秒就是点了没反应，玩家会重点一次。新增 flashAction() 抢占通道，33 处回执改走它；通知与关键词合成那两连继续排队。" },
        { ver: "3.5.355", note: "① 点被截断的存档名/副信息看全文属直接回应用户这一次点按，排队后变成「点了没反应」→ flashHint 加 preempt 抢占（清队列立即显示）。② 朋友圈点赞后「N 人赞」不更新（计数只在渲染时算），且该行 aria-hidden 让读屏听不到赞数 → 加 moment-likes、去 aria-hidden、点赞/取消时同步数字。" },
        { ver: "3.5.354", note: "提示条把同一 tick 的多条提示互相吃掉：flashHint 直接改 textContent，第一条连一帧都看不到。必踩两处：关键词合成先「✦ 合成成功：X」再「✦ 合成回忆：Y」，玩家永远只看到后者、不知道合成了什么；一个节点同时带 keyword/cg/memory/inbox/moment 时只剩最后一条。改为排队（当前显示中则压队列，上限 4 条，淡出 320ms 后显示下一条），单次提示行为不变。" },
        { ver: "3.5.353", note: "发版自检的首样本门一直假红：工具默认本机 8098 已有静态服务，而 verify_release.sh 调用时没有服务，goto 直接 ERR_CONNECTION_REFUSED。① 工具自举本地静态服务（端口没人监听才起），且无论自起与否都先核对 /VERSION 等于本地版本；② 180ms 绝对门是另一台机器的标定值（本机实测 3.5.352 与 3.5.345 都是 263~273ms，非回归），判据改为「绝对门 OR 同机基线×1.25 相对门」，基线按 hostname+核数+节流倍率匹配；③ 分段打点顺序不成立时置 null 并标 segmentsValid，不再输出 -1033ms 这类噪声。实测核心 20 项全绿、首样本按相对门通过、退出码 0。" },
        { ver: "3.5.352", note: "上一版加的朋友圈红点对读屏用户等于不存在：两个角标都是「带 aria-label 的 button」的子节点，button 的 aria-label 覆盖整棵子树，子节点被当作 purely presentational，角标里的数字不会被念出来。改：未读数写进按钮自身的 aria-label（「收件箱，3 条未读消息」/「朋友圈，1 条未读动态」），清零回落「收件箱」/「朋友圈」，角标 span 标 aria-hidden 防重复播报。实测 aria snapshot：清零时按钮名「朋友圈」，1 条未读时「朋友圈，1 条未读动态」，角标 span 不再单独出现在可访问树。" },
        { ver: "3.5.351", note: "朋友圈「新动态」玩家根本不知道：① 提示条直接念内部 id（实测「🌸 新动态：m_d1_shiyu」）；② 顶栏 🌸 没有未读红点（收件箱有），提示 1.2 秒后消失后再无任何标记，只能反复翻面板。修：提示改「🌸 夏织 发了新动态」（查不到人物退「朋友圈有新动态」，不再出现英文 id）；新增 MOMENT_SEEN_KEY 记已看动态，顶栏 🌸 挂与收件箱同款红点（9+ 封顶 / pulse / aria-label「N 条未读动态」），进朋友圈面板即清零，红点与收件箱共用一套 CSS。实测新动态后红点=1 且 aria-label 正确，打开面板后隐藏、seen 落盘、刷新仍为 0；存量玩家（有动态未看过）启动即显示未读数。" },
        { ver: "3.5.350", note: "触控 40px 底线只覆盖 #overlay，浮层外四处可点目标漏网：CG 大图查看器「上一张/下一张」39px、「✕ 关闭大图」38px，回信卡「稍后回复（保留倒计时）」29px，关于页「版本更新」折叠标题 24px、素材署名外链 17px。分档修：① CG 查看器真按钮补到 40px 盒子；② 回信卡底部按钮与 details 标题不能撑高（会顶破 v3.5.348 的一屏可读门禁），改用透明 ::after 把命中区扩到 40px、盒子零变化；③ 署名外链相邻多行互抢点击，改 inline-block + 6px 内边距把命中区提到 29px、行距 2.6（31.2px）保证行间不重叠且关于页总高不变。实测：CG 翻页 40px / 关闭 43.7×40、「稍后回复」命中 40px、summary 命中 40px 而 details 高度不变、署名链接 29px 互不重叠。另做两项普查（可点目标尺寸、可点目标互相重叠含遮挡判定）：四视口下除本版修的四处外，其余界面 0 个过小目标、0 处真重叠（28 条重叠初报经 elementFromPoint 与逐槽实点验证全是浮层压住对白文字的假阳性，8 个存档槽按钮中心全命中自身且点击真的写入存档）。" },
        { ver: "3.5.349", note: "存档槽「点标题看全名」键盘够不着：存档名单行省略、副信息两行 clamp（v3.5.320/321 为触屏加了点按看全名），但这两行是裸 div —— 实测存档面板连按 20 次 Tab，焦点 20/20 全在槽内按钮间打转、.slot-title 落不到、focus() 无效；那时按 Enter 还会再次执行当前按钮（又存一次档）。修法：两行补 role=button + tabindex=0 + aria-label（含全文），看全名抽成 showSlotFull 供 click 与 Enter/空格共用（空格 preventDefault），:focus-visible 焦点环；空槽标题不占焦点。实测 Tab 能落到两行、Enter/空格弹出全名且 scrollTop 仍 0、短名不弹、命名态 Enter 仍保存。另修误导：整块 .save-slot 点了无行为却挂 cursor:pointer → 改 default（hover 高亮保留）。新增 tests/slot-title-keyboard.test.mjs 2 条，反向验证有效。" },
        { ver: "3.5.348", note: "撤回 v3.5.347 里「顺手把胶囊抬到 40px 触控底线」那一步：它把朋友圈卡片撑高，顶破既有验收门禁 —— 矮屏 844×390@130% 单卡 210→223、桌面 1280×800 260→275，首屏可见动态数掉到 0/1，两条缺陷用例转红。门禁代表「手机上一屏至少两条动态」的既定信息密度要求，改阈值让自己过更不可取 → 改回视觉 27px：#overlay button.moment-action{min-height:0} 豁免底线，::after 透明伪元素把命中区上扩 6px、下扩 2px（约 35px，向下只扩 2px 以免压到下面那排评论选项），手指照样点得准。实测四视口卡片几何与 HEAD 完全一致、上 5px 与下 1px 处点击都能真的点赞、向上 12px 不命中；契约补 min-height:0 与 ::after 两条断言。" },
{ ver: "3.5.347", note: "朋友圈点赞/评论键盘完全够不着：二者都是裸 <span class=\"moment-action\">，没有 role/tabindex —— 实测在朋友圈面板里连按 30 次 Tab，焦点 30/30 停在标题栏 .overlay-close 上打转，focus() 也无效，键盘/读屏玩家赞不了也评不了 → 改成真 button（点赞 aria-pressed + aria-label「谁 的动态」，评论 aria-label「评论：文案」），评论重渲染后按动态 id 把焦点送回该卡片下一个待评论项（都评完停点赞），加 .moment-action:focus-visible 焦点环。副产品：这两个胶囊原本 27px 高，手机上本来就难点，改 button 后落进 v3.5.198 的 40px 触控底线，用 inline-flex 居中，桌面端尺寸与卡片高度零变化。实测 Tab 30 次里 27 次落在可操作按钮、Enter 点赞 aria-pressed=true 且标签变「取消点赞 夏织 的动态」、空格取消点赞且 scrollTop 仍 0、评论后焦点落到下一条待评论项。新增 tests/moment-keyboard.test.mjs 2 条，反向验证有效（其中「胶囊抬到 40px」那一步已被 3.5.348 撤回）。" },
    { ver: "3.5.346", note: "收件箱消息列表项键盘打不开：列表项是裸 div + onclick，没有 role/tabindex —— 实测面板里连按 20 次 Tab，焦点 20/20 停在标题栏 .overlay-close，Enter 无反应，键盘/读屏玩家一条消息都打不开（收件箱还是限时玩法）→ 补 role=button + tabindex=0 + aria-label（谁·未读/已读/已回复/超时·标题），打开动作抽成 openMsg 供 click 与 Enter/空格共用（空格 preventDefault 防滚屏），加 .inbox-msg:focus-visible 焦点环。实测修复后 Tab 落到列表项、Enter 与空格都能打开回信卡、ESC 仍只关卡片、空格不滚动面板。新增 tests/inbox-keyboard.test.mjs 2 条，反向验证有效。" },
    { ver: "3.5.345", note: "连着看两条限时消息，先开的那条到点会把后开的那张卡一起删掉：回信卡只有一层（#inbox-reply-layer），第二次打开走「复用同一层」（layer.innerHTML = \"\"），旧倒计时的 setInterval 只在 layer.remove() 里被清 —— 旧 timer 到点执行的 remove 删的是此刻这张新卡，玩家正在写的内容连卡消失，还弹一句「消息超时未回复」误导提示（过期的其实是上一条）。实测 B（60s）里写字时 A（6s）到点 → B 卡片消失、B 未过期、提示误报；修复（复用前先 layer.remove() 再重建）后 B 卡片在、无提示、A 的过期交由再次打开时按 openedAt 判定。新增 tests/inbox-switch.test.mjs 2 条，反向验证有效。" },
    { ver: "3.5.344", note: "提示条在窄屏被压成竖柱：v3.5.341/342 的提示文案变长到三十来字，而 #flash-hint 用 fixed + left:50% + translateX(-50%) 且未设宽度，shrink-to-fit 的可用宽度只有「视口宽 - left」，320 宽屏幕上被锁死在 160px —— 实测「消息超时未回复 · 写过的内容还在这条里，点开可复制」渲染成 160×166 的六行竖柱，正压在对话框上方 → 加 width:max-content，按内容伸到 max-width 才换行。实测 320×480@130% 160×166（6 行）→ 272×112（4 行），390×844 → 342×84，768/1280 单行 491，短提示与不溢出、不压对话框均保持。新增 tests/flash-hint-width.test.mjs 2 条。" },
    { ver: "3.5.343", note: "自动播放/快进在浮层面板背后偷跑剧情：玩家开自动播放后打开设置或存档面板，背后定时器照常到点 gotoNode（实测面板开 9 秒 prologue_3→prologue_5），关面板再跳一个；若背后撞上选项，玩家回来只见已弹好的选择 → 自动推进与快进连跳的回调都先看 isOverlayOpen() 暂停，closeOverlay 末尾接回排期（onTextComplete）。实测面板开 9 秒节点不变、关掉后 9 秒内继续推进。新增 tests/auto-behind-overlay.test.mjs 2 条。" },
    { ver: "3.5.342", note: "限时消息自动超时关闭后键盘焦点掉在 body：玩家在输入框里写、倒计时到点、卡片被自动 remove（不是玩家点关闭），焦点落回 body，键盘/读屏玩家丢失位置，Tab 从背后工具栏重来 → 关卡片后把焦点送回「收件箱」按钮，提示改为告知草稿仍保留在这条里。实测修复前 activeElement=BODY、Tab 后落到 #btn-inbox；修复后 activeElement 直接是 #btn-inbox，草稿保留。新增 tests/inbox-expire-focus.test.mjs 2 条。" },
    { ver: "3.5.341", note: "限时消息倒计时能被「切走」偷时间：此前按 remaining -= 1000 靠 setInterval 递减，后台标签的定时器被浏览器节流（常见 1 次/分钟），玩家开着限时消息切去别的标签回来发现才走了几秒，限时形同虚设 → 改为记录绝对截止时刻 deadlineAt、每 tick 用 Date.now() 反推剩余，并监听 visibilitychange 切回前台先对表、卡片关闭时摘掉监听。实测把页面 Date.now 快进 6.5 秒（越过 5 秒时限）后立即判超时、卡片关闭、提示「消息超时未回复」，60 秒对照组不误判；旧逻辑同条件不超时。新增 tests/inbox-countdown.test.mjs 2 条。" },
    { ver: "3.5.340", note: "软键盘「发送」是假承诺：写信框标了 enterkeyhint=send 却没有任何 Enter 处理，手机玩家按「发送」只换来换行（收件箱连标注都没有）→ 两处都补 Enter 寄出，并防住拼音选词中的 Enter（isComposing + keyCode 229）与 Shift/Alt/Ctrl/Meta+Enter（让给换行），复用各自寄出按钮流程。实测写信框 Enter 推进到 true_break_5c 且提示已寄出、Shift+Enter 换行不寄出、组合态不寄出；收件箱 Enter 后 replied 内容正确。新增 tests/enter-send.test.mjs 2 条。" },
    { ver: "3.5.339", note: "粘贴长文被 maxlength 静默截断：实测 336 字粘进 200 上限的写信框只进 200 字、零提示；收件箱 160 上限那块连字数计数都没有 → 两处输入框 paste 时先算「粘贴后总字数」（扣掉被替换的选区），超限就告知被截多少并建议拆成两封；写信框计数到顶变色。正常粘贴不打扰。新增 tests/paste-clamp.test.mjs 3 条，反向验证有效。" },
    { ver: "3.5.338", note: "七类浮层面板的焦点陷阱形同虚设：陷阱绑在 #overlay 的 keydown 上，而 openOverlay 的 focus() 发生在渲染之前，图鉴/关键词/CG/统计/收件箱/朋友圈/关于渲染后焦点落在 body，第一次 Tab 就被送去背后工具栏（💾 ⚙️ 🏠 ▶▶ ⏩），陷阱整段失效 → 新增 ensureOverlayFocus() 在渲染后送焦点 + 全局 Tab 兜底；实测 12 面板 Tab×8 全留在面板内（修复前 7 个面板 8/8 逃逸）。新增 tests/overlay-focus.test.mjs 3 条，反向验证有效。" },
    { ver: "3.5.337", note: "#choices 里的键盘放行范围收窄：自由写信的 textarea 也在 #choices 内，v3.4.75 的「焦点在 #choices 内就放行」让写信框里的 ESC 直接退标题（实测 inGame→false、titleVisible→true，节点进度丢失，草稿只救文字）→ 真正的文本输入控件无论挂在哪都先拦住；焦点离开输入框后按 ESC 也不再退标题，改为提示「正在写信：草稿已自动保存，寄出请点『寄出』」；选项按钮方向键移焦 + Enter 确认实测未受影响（d3_evening 三项）。新增 tests/letter-esc.test.mjs 3 条，反向验证有效。" },
    { ver: "3.5.336", note: "桌面按 ESC 写回信被踢回标题：回信卡挂在 #game 不在 #overlay，打开时又主动 closeOverlay()，于是被「没有浮层就回标题」的规则当空气，焦点离开输入框后按 ESC 直接回标题（实测 inGame→false、titleVisible→true，且回标题不自动存档）→ 卡片存在时 ESC 只关卡片（走包装过的 remove 顺带清倒计时），输入框内的 ESC 仍被守卫拦住。新增 tests/inbox-esc.test.mjs 3 条，反向验证有效。" },
    { ver: "3.5.335", note: "过期草稿能看却难复制：3.5.334 已把超时前写的内容只读还给玩家并放开 user-select，但手机上长按选 160 字仍难操作 → 加「复制这段」按钮，优先 navigator.clipboard.writeText，失败退回 textarea + execCommand，成功/失败都给一句反馈。新增 tests/inbox-draft-copy.test.mjs 2 条，反向验证有效。" },
    { ver: "3.5.334", note: "限时消息超时后玩家写的内容无痕：倒计时到点 layer.remove() + 标「未在限时内回复」，而 3.5.333 的草稿又在 isExpired 分支被清，最后几秒写的字（实测 22 字）重开完全看不到也无从复制。现在只有「已回复」才清草稿，过期保留并在过期卡片只读展示「你写了一半（没能寄出）：…」（可选中复制）；倒计时最后 5 秒提示「写不完可先点下方『稍后回复』」。新增 tests/inbox-timeout-draft.test.mjs 3 条，反向验证有效。" },
    { ver: "3.5.333", note: "收件箱自由回复写一半也丢：v3.5.332 只修了自由写信，收件箱 type:free 的消息（160 字、带倒计时）仍只有「寄出」才落盘，而「稍后回复」正是想不出怎么写时的常见操作，点它或关浮层回来是空框。现在复用同一张草稿表、键用 inbox:<msg.id> 与信件草稿前缀分开：防抖 350ms 落盘、再打开带出并提示「已带出上次没写完的回复」、寄出先停防抖再清、已回复/已过期顺手清残留。新增 tests/inbox-draft.test.mjs 2 条，反向验证有效。" },
    { ver: "3.5.332", note: "写信写一半退出，草稿全丢：自由信内容只在寄出时落盘，回标题/刷新回来就是空输入框（实测 34 字全丢），而信最长 200 字。现在按 letter.id 存草稿（LETTER_DRAFT_KEY + get/save/clearLetterDraft，已进 GAME_STORAGE_KEYS，清空与导出都覆盖）：打字防抖 350ms 落盘、空内容即删、再进那封信自动带出并提示「已带出上次没寄出的草稿」且光标到末尾；寄出即清并停掉防抖。「改回这一版」优先于草稿。实测回标题/刷新都带出、寄出后草稿 null、改回时回填那一版、clearAll 后键为 null、提示 1.6s 淡出、超长截断 200。新增 tests/letter-draft.test.mjs 2 条。" },
    { ver: "3.5.331", note: "旧版本只能看不能改：v3.5.330 的回响页能展开此前 N 版，但玩家想「还是第一版写得好」时只能自己重打。现在每版加「改回这一版」→ 就地确认条（会离开当前进度，不用原生 confirm）→ restoreLetterDraft() 跳回那封信并把这一版正文填进输入框、同步字数计数，不自动寄出；已在该信上时直接填不重进节点。回填按 letter.id 匹配，读档/新游戏清空不串档；拿不到节点 key 或正文为空不渲染按钮。实测写三版→取消可回退→确认后 textarea=第 1 版、计数 0/200→17/200、焦点在框内；改一处再寄历史 3 条；非信件节点/空文本返回 false。新增 tests/letter-restore.test.mjs。" },
    { ver: "3.5.330", note: "同一封信重写静默吞上一封：信件按 letter.id 唯一存放，改口重寄后回看只剩最后一版（界面只有一行「同一封信只保留最近一次」）。saveLetter 改为自己实现：内容变了把旧内容推进 history（最多 5 版、最新在前、带 answers+ts），内容没变保留已有 history；上限 LETTER_HISTORY_MAX=5 单一来源，面板经 Saves.letterHistoryMax 取值。回响页每条「你写下的信」加「展开此前 N 版」（默认收起、aria-expanded 同步、第 N 版+时间、弱化色正文）；旧存档无 history 字段照常显示。实测连写 7 版历史停在 5、同内容再寄不刷历史、390×844 无横向溢出、真实 UI 写两封后展开可见第一封。新增 tests/letter-history.test.mjs。" },
    { ver: "3.5.329", note: "正文一句都选不中：body 是全站 user-select:none（保点击手感），连对白、历史、来信正文都选不了，玩家没法复制台词，手机也没法长按查生词（1280×800 实测拖选 0 字）。只放开纯阅读区——#dialog-text、.history-entry .h-text、#choices .letter-prompt——按钮/选项/图鉴卡保持不可选。开着选择会带来第二个问题：拖选松手浏览器仍冒泡一次 click，会顺手推进剧情（反向验证：关掉守卫拖选 prologue_4→prologue_5）。故新增 dialogSelectionJustMade()：选区非空 + 锚点在 #dialog-text 内 + 500ms 内刚变化才吞掉这次点击，点空白清选区照常推进。实测拖选 16 字节点不变、无选区点击推进、清选区后点击推进。新增 tests/text-selectable.test.mjs。" },
    { ver: "3.5.328", note: "「历史」只能回看最近 200 条，界面上从没说过：state.history 到顶就从头 shift，玩家玩到 200 段之后回看早期剧情只发现「没了」，没有任何解释。现在历史浮层写明实际条数与上限，达上限时改成「只保留最近 N 条，更早的已随剧情移出」（上限仍取 engine 的 MAX_HISTORY 单一来源，不再散落数字）。同轮修图鉴结局卡的类型行：390×844@130% 下「AFTERWORD · 三人」这类 type 行首行 129px 撑出 115px 内容框（letter-spacing 3px 不随字号缩放 + 英文长词不可断），窄屏收字距到 1px 并允许词内断行。新增 tests/history-limit.test.mjs。" },
    { ver: "3.5.327", note: "玩家亲手写的换行在「回响」里被吃掉：自由写信的正文带 \\n 原样存进记录，但历史条目的 .h-text 是 white-space: normal —— 三行信回看时挤成一大行，段落与分行全丢（同一条样式也管着对话页与选项式回信）。改为 pre-wrap + overflow-wrap: anywhere，保留换行与行首缩进、超长无空格串不撑破面板。另补「对话 / 回响」切换按钮的 tab 语义：此前只是普通 button，读屏念「对话 按钮」听不出停在哪页；现在 tablist + role=tab + aria-selected（切换随重渲染更新）+ aria-controls。新增 tests/history-linebreak.test.mjs（2 条：h-text 必须 pre-wrap + anywhere、「对话/回响」必须带 tab 语义与动态选中态）。实测 1280×800 与 390×844@130%：同一封三行信改前 1 行 26px、改后 3 行 77px，横向溢出 0，切换 tab 选中态正确，0 JS 错误" },
    { ver: "3.5.326", note: "自由写信寄出后没有任何反馈：「寄出」一点，选项区直接清空、剧情跳到下一段，玩家分不清寄成功还是点漏了（收件箱的自由回复一直有「✦ 回复触发：…」）。现在寄出后给浮字——命中分支念这次回信解锁的记忆标题（✦ 已寄出 · 回信·写下去），没命中给「✦ 信件已寄出」，均不露内部 id。另修「回响」页只列 echo: 前缀回声选择、玩家自己写的信一条都不显示（自由写信与选项式回信都存在 sakura_letters_letters 里）的问题：回响页新增「✦ 你写下的信」一段，按时间倒序列出信件正文与所在场景摘要，旧存档里已不存在的节点显示「一封信」而不暴露内部 id；数据与存储键未改动。新增 tests/letter-receipt.test.mjs（3 条：寄出必给反馈且不含裸 id、回响页必须渲染非 echo 信件、空态判据同时看回声与信件）" },
    { ver: "3.5.325", note: "玩家可见的浮字提示直出内部 id：序章线索与回声选项的「✦ 记忆片段」念的是记忆 id（诗雨·地图 / 诗雨·开场·鼓励），而图鉴里同一条记忆叫「涂改的地图」/「推门一笔」；收件箱自由回复命中匹配时更直接显示「✦ 回复触发：brave」（calm / write_on / take_break / yes_run / rest_first 同理，全是英文内部 id）。三处改为可读标题（memory.title || memory.id、memoryTitle 兜底「有回应」）。新增 tests/hint-ids.test.mjs（全量扫描 flashHint 模板禁止直出 .id + 三处逐项断言 + 收件箱 matchings 的 id 确实是英文不可读，反向验证把任一处改回 .id 即打红）。只改文案取值，玩法与数值不变" },
    { ver: "3.5.324", note: "序章线索热点 / 梦境场景 / 气泡「✕ 收起」是 div + onclick 的伪按钮，没有 role 也没有 tabindex——键盘和读屏都到不了：纯键盘玩家在 prologue_8 永远找不出那 3 个环境线索（关键词、记忆片段、性格点一并拿不到），进梦境后只能「✕ 醒来」，4 个场景的碎片与剧情文本全丢。三处统一补 role=button + tabIndex=0 + aria-label 并接 Enter/空格触发，已发现/已看过时同步朗读状态；焦点描边沿用 css 已有的 [role=button]:focus-visible，视觉零改动。新增 tests/clickable-keys.test.mjs（三处逐项断言 + 全量扫描新的 div+onclick 伪按钮，遮罩层点空白关闭除外）" },
    { ver: "3.5.323", note: "设置面板的 5 条滑杆读屏没有名字：每行是「左 label、右控件」的兄弟结构，label 没有 for、控件也没有 aria-label，读屏念到「文字速度（越小越快）」那一条只有「滑杆，当前值 30」——玩家听不出在调文字速度还是 BGM 音量（214 个可见控件里就这 5 条无名）。现在 5 条滑杆与 4 个下拉都带 aria-label（文字速度（越小越快）/自动模式基础延迟/界面字号/音效音量/背景音乐音量/粒子特效/减少动效/界面模糊/背景音乐），滑杆再带 aria-valuetext（30毫秒 / 1.5秒 / 130%）并在 oninput 里同步，读屏不再念裸数字；隐藏的导入文件选择器补 aria-hidden。新增 tests/a11y-config.test.mjs 契约，反向验证删一条 aria-label 即打红。仅改可访问性标注，视觉与交互不变" },
    { ver: "3.5.322", note: "「清空所有存档与图鉴」清不干净：玩法说明栏的「已看过」标记（sakura_help_seen_v1）与手势演示标记（sakura_gesture_demo_v1）由 js/gamekit.js 直接读写，从没登记进 js/saves.js 的 GAME_STORAGE_KEYS，clearAll 按清单清自然漏掉。实测：解锁 CG / 结局 / 存档并存好这两个标记后点「清空」，CG 与结局确实归零，两把标记仍留在 localStorage——玩家重新开局第一次进玩法不再弹「怎么玩」说明、也不再出手势示意。现在两键纳入统一清单，清空 / 导出 / 导入都覆盖；同时新增 tests/storage-keys.test.mjs 契约（源码里任何 sakura* 存储键必须在清单内、清单内不许有死键），反向验证：把两键移出清单后该用例立刻打红。仅改存储清理范围，玩法与剧情不变" },
    { ver: "3.5.321", note: "存档槽副信息行（时间 · 对白预览）被两行 clamp 截断后同样没处看全：.slot-meta 从 3.5.307 起是 -webkit-line-clamp:2（为控槽高），130% 下 844×390 / 390×844 / 320×480 三档 scrollHeight 66~88 > clientHeight 44，第三行起被切掉，且连 title 都没有。3.5.320 只补了标题那一行。现在副信息带 title + data-full-meta，复用同一条点按委托：命中 .slot-meta 时按 scrollHeight > clientHeight 判截断并弹顶部提示显示全文（未截断不打扰，空槽的「点「存档」」提示不带 data-full-meta 天然不弹）。四档实测：三档 130% 点弹全文、1280×800@100% 不截不弹、320 档标题通路仍正常、无 JS 错误" },
    { ver: "3.5.320", note: "存档槽名字被截断后没处看全名：.slot-title 从 3.5.307 起单行省略（为控槽高），自定义命名最长 20 字、场景名最长 8 字，窄屏信息区 169~248px 下必被截，而且连 title 属性都没有。现在槽标题带 title（桌面悬停）+ data-full-name，点标题若被截就给顶部提示显示完整名字，未截断时不打扰；命名编辑态与读取/覆盖按钮不受影响。四档实测：844×390@130%（248px）与 320×480@130%（169px）点标题弹全名，390×844 与 1280×800 未截断不弹" },
    { ver: "3.5.319", note: "玩法里「确认/提交/完成」按钮灰置时只有 title 说明「还没完成交互」——触屏没有 hover，玩家点了没反应、也不知道还差什么。现在灰按钮有可见外观（虚线边 + 半透明 + 右上「未完成」角标），点一下由 gamekit 在 pointerdown 捕获（disabled 不派发 click，用 elementFromPoint 反查命中按钮）弹顶部提示「「完成拓印」还不能点：先把这一步做完」，1.2 秒内不重复刷；四档 844×390@130%/320×480@130%/390×844/1280×800 实测视觉与提示全到位。仅改提示与样式，玩法规则与剧情不变" },
    { ver: "3.5.318", note: "流程图节点在手机上看不到完整句子 —— 节点只渲染 node.text 的前 16 字 +「…」，完整正文只放在 title 属性里，而触屏设备没有 hover：玩家用「流程图」认路时永远读不到那段话（v3.5.252 已把节点从单行省略改成两行折行，但两行装不下 40~400 字的对白）。现在节点可点击：在它下面展开 .flow-detail（独占整行，显示「正文」全文；选择节点列出各选项文字，结局节点补一行结局标题；无正文的流程节点给出说明），再点收起、点另一个切换，同一时间只有一个展开（aria-expanded 同步）；详情 max-height 42vh（矮屏 32vh）内滚，长段落不会把整组推到几屏外；键盘 Enter/Space 等效。实测四档（844×390@130% / 320×480@130% / 390×844@100% / 1280×800@100%）：展开唯一详情、prologue_1 全文含结尾「替我铺好了红毯」、再点收起为 0、点第二个切到 prologue_8、详情横向溢出 0、无 JS 报错。新增缺陷用例 1bt。" },
    { ver: "3.5.317", note: "竖屏手机上 CG / 结局图鉴一屏只看得到一张卡 —— v3.5.308 只修了矮屏（max-height:560px），最常见的竖屏手机（390×844）落到默认分支：.cg-grid 是 minmax(220px,1fr)、内容宽 317 只排 1 列，卡 317×263，首屏完整卡 **1 张**，11 张要滚十屏；而 844 的高度足够放两行。现在「宽 ≤480 且高 ≥561」单独一档：CG 与结局图鉴都改 2 列（卡 153），信息区竖排（标题独占 133px、女主名下一行）——矮屏那套「标题 + 女主名并成一行」是给 160 宽卡用的，竖屏 2 列 153 宽下 130% 字号会让 5 字标题被省略号截掉 26px（实测 maxTOver=26），竖排后归零。实测 390×844@100%：CG 2 列 153×137、首屏完整 6 张、标题零截断；@130%：2 列 153×146、首屏 6 张、零截断；结局图鉴 2 列、首屏 8 与 6 张。320×480 走矮屏分支（高 480 < 561）一分未动，844×390 与 1280×800 不变。新增缺陷用例 1bs（竖屏两档：2 列、卡宽 140~175、卡高、首屏 ≥5、标题不截断、无横溢）。" },
    { ver: "3.5.316", note: "存档空槽文案语义重写：原来空槽是「快存槽 / 空槽位」+「— 空 —」，标题和副文案都在说「空」，「空槽位」还容易被读成「槽位号为空」，玩家也看不出下一步该点哪个按钮（save 档该点「存档」、load 档该点「导入」）。现在标题改为「快存槽」/「未存过档」，副文案按模式给操作引导：save「点「存档」写入当前进度」、load「点「导入」读入外部存档」。四档（320×480@130% / 390×844@130% / 844×390@130% / 1280×800@100%）× save/load 两模式 × 槽 0/1/8 实测：标题 scrollWidth 不超过 clientWidth（不被省略号截断）、副文案横向溢出 0。教训：844×390@130% 的 save 档槽位信息区只有 112px 宽（四个按钮挤占），第一版写「快存槽 · 未存过」当场被截成「快存槽 · 未存…」——标题要短、状态交给副文案。新增缺陷用例 1br。" },
    { ver: "3.5.315", note: "正文末行审计接入本地全量回归：原来 tools/games-text-tail-audit.mjs 跨 12 版一直是个「有工具、全靠人记得跑」的孤岛。新增 npm run test:tail（tests/browser/text-tail-gate.e2e.mjs，自带静态服务）跑 320×480@1.3 与 844×390@1.3 两档，断言 clip / orphan / box 全为 0 且至少审计到 500 个有正文的节点，并接进 run-all-tests.sh。同版修工具两处判据错误：①固定 90ms 等待会在打字中途测量（30ms/字），把完整句读成半截、误报 ORPHAN——改为先见到 aria-busy 或见到文本，再等 busy 结束；②矮屏档正文框是 max-height + overflow-y:auto，可滚动本属设计（v3.5.200 打出新行贴底跟随），旧判据把 scrollHeight>clientHeight 一律当裁切，320 档一次报出 452 个假 CLIP——现在按 scrollable 分流，可滚只记 needsScroll。修完两档实测 clip=0 orphan=0 box=0，覆盖 517/637 节点（其余 120 个是 if/choice/letter/玩法等纯流程节点，本就不写正文）。" },
    { ver: "3.5.314", note: "设置面板「清空所有存档与图鉴」与「数据备份」两行在窄屏没跟其它行对齐 —— 窄屏（max-width:480px 的 flex 档）里这两行控件放不下会换到第二行，而 .config-row 的 justify-content:space-between 在「一行只剩一个 item」时退化成左对齐：320×480@130% 实测「清空」按钮右端 110（右侧空出 170px）、数据备份按钮组右端 275，而五条滑杆的数值列右端是 277，右边界参差。给这两处操作型控件 margin-left:auto（排除音效行的「▶ 试听」，那是刻意贴左）后，四档右端统一到 277 / 345 / 749 / 967，与数值列落在同一条线。新增缺陷用例 1bq（四档断言：数值列右端唯一、数据备份按钮组与「清空」按钮右端都等于它 ±2、无横向溢出）。" },
    { ver: "3.5.313", note: "存档「命名」改为槽内就地编辑 —— 原来用原生 window.prompt：浏览器对话框盖住整个游戏、样式与存档面板完全不搭、同步阻塞主循环与音频，部分移动端 WebView 还会直接返回 null。现在点「命名」后标题位置变成输入框（预填原名、自动全选、maxlength 20），回车 / 点「确定」/ 失焦都提交，Esc / 点「取消」撤销；编辑态按钮组换成「确定 / 取消」，因为移动端软键盘不一定有回车键，光靠「回车或点别处」玩家发现不了怎么落地。实现上两个坑：①取消必须还原**节点引用**而不是 innerHTML 字符串，否则「覆盖 / 命名 / 导出 / 删除」上的 onclick 全丢、变成死按钮（第一版就踩了，探针第二次进入编辑时直接红）；②「取消」按钮要在 pointerdown 阶段 preventDefault，否则点它时先触发 input 的 blur、已按「失焦 = 保存」提交了，取消等于没生效。新增缺陷用例 1bp（320×480@130% / 390×844 / 1280×800 三档：无原生 dialog、编辑态聚焦与满宽、回车保存、Esc 取消且按钮组可复用、点取消不保存、点确定保存、失焦保存、留空清除命名）。" },
    { ver: "3.5.312", note: "设置面板五条滑杆右端参差 20px —— 只有「自动模式基础延迟」那一行不齐：它显示「3000ms / 4000ms」，比其它行的「80ms」「130%」宽 **20px**，而数值列是 `min-width:2.6em` 自适应，于是这一行的数值列更宽、滑杆被压短。320×480@130% 实测滑杆右端 **217/197/217/217/217**、长度 **175/154/175/175/175**、数值左沿 223/203/223/223/223；390×844@130% 同样 285/265/285/285/285。宽屏（844/1280）一直是对齐的，因为 v3.5.305 的网格用固定 `5.5em` 数值列——**只有窄屏的 flex 布局暴露了这个洞**。两种修法权衡：①窄屏把 `min-width` 提到 4.4em（74px，够放「4000ms」）能对齐，但五条滑杆一起从 175 压到 137px，音效那条跌破既有用例的「≥160px」门槛，等于用可用性换整齐；②把延迟改按秒显示（`4000ms → 4.0s`，`step 100ms = 0.1s` 无损），五条数值都落在 4 个字符内，`min-width:2.6em` 天然够用——滑杆长度不变、右端与数值左沿全部对齐。选②。实测四档视口：320 档 217/175/223、390 档 285/241/291、844 档 623/296/695、1280 档 867/322/925，**五条完全一致，横向溢出 0**。新增缺陷回归 1bo（四档断言滑杆右端、长度、数值左沿三者各自唯一，且延迟行文本以 s 结尾）。" },
    { ver: "3.5.311", note: "读档补二次确认 —— v3.5.310 给「覆盖 / 删除 / 导入」加了确认，但同一个面板里的「读取」还是点了就生效：`loadFromSlot` 直接 `restoreSnapshot(data)`，而 `restoreSnapshot` 第一件事就是 `state.sessionId += 1` 并重建整局，**当前这一局（未保存的部分）立刻消失，没有撤销**。局内点错槽位 = 白玩一段，这是与 310 同一类缺陷的镜像（310 丢的是「槽里的旧存档」，这里丢的是「屏幕上的这一局」）。改法：面板层在 `load` 前调 `confirmLoadOverCurrent(slot)`，**只在局内问**（`state.inGame && state.currentNode`）——标题页与结局屏没有可丢的进度，弹确认纯属噪音；文案同样带槽号 + 存档名 + 时间，并明说「当前这一局的进度会被替换，未保存的内容会丢失」。引擎侧新增导出 `isInGame`，`confirmLoadOverCurrent` 放在 `loadFromSlot` 旁边而不是塞进它内部：`loadFromSlot` 还被标题页「继续游戏」路径复用，在那里问确认会变成每次进游戏都被拦一次。至此存档面板的四个不可撤销动作（覆盖 / 删除 / 导入 / 读取）全部先确认。新增缺陷回归 1bn（两条路径：局内读取选取消 → `sessionId` 与 `currentNode` 不变；选确定 → 换到存档节点；标题页读取不弹确认）。" },
    { ver: "3.5.310", note: "存档槽的破坏性操作补二次确认 —— 面板里「覆盖」「删除」和「导入到有存档的槽」三处此前都是**点了就生效**：全项目只有「清空全部存档」有 `confirm`（v3.4.55），单个槽没有。风险是真实的：`覆盖` 按钮就在 `读取/命名/导出/删除` 一排里，拇指在手机上很容易点到相邻的「删除」，而存档是**不可撤销**的（`Saves.deleteSave` 直接清槽，没有回收站、没有撤销栈）。三处统一加 `confirm`，文案带 **槽号 + 存档名 + 时间**（`槽位 3「第三章 · 雨中的走廊」（2026-12-23 21:40）`），让玩家能确认「我动的是哪一份」，而不是只看一个「确定要删除吗」。导入的确认放在 **JSON 解析成功之后**——无效文件不该先弹一个确认再告诉玩家「不是有效存档」。**游戏内快存（`quickSave`，槽 0）不弹确认**：快存的语义就是覆盖，加确认等于每存一次被打断，那才是缺陷。同轮把「删除失败：浏览器存储不可用」的提示保留（取消与失败是两条不同路径）。新增缺陷回归 1bm（拦截 dialog，断言三处都会先问、选「取消」时存档内容与槽位数不变、选「确定」时才生效）。" },
    { ver: "3.5.309", note: "矮屏（≤560 高）下收件箱 / 朋友圈的单卡纵向预算 —— 与 v3.5.308 的两个收集图鉴同源（844×390@130% 的 `#overlay-body` 内容可视只有 **159px**），但这两块**不能靠加列**解决，只能压单卡。①收件箱：单条 `.inbox-msg` 原 `padding:14px 16px` + 40px 头像 + 三行（from 18.2px / 预览 15.6 / 时间 14.3）= **106 高**，首屏完整 **1** 条（1280×800 是 91 高 / 5 条）。矮屏把 `.inbox-body` 改成 `flex-wrap` —— **`from` 与时间并成一行、预览独占一行**，靠 `order` 排序（不调 order 时预览的 `flex-basis:100%` 会把自己排在第二行、把时间顶到第三行，实测仍是三行 61px），头像 28、`padding:6px 10px`、字号 12/11/10：单条 **106 → 56**、首屏完整 **1 → 2**。②朋友圈：`.moment-card` 原 `padding:16px` + 头 46（头像 36 + 间距 10）+ 正文 3 行 × 34.6 + 操作区 40 + 评论选项 46 = **283 高**，首屏完整 **0** 条（1280 是 247 / 2 条）。矮屏压头像 28、正文 `line-height:1.9→1.4`、头/正文/操作/评论各收 2~4px、头像与操作按钮 padding 4/10→2/8：卡 **283 → 176/201**，首屏能看到「卡头 + 正文前 2 行」。**两处内容一字未删**（不做 `-webkit-line-clamp`）——正文只有 3 行，裁行会丢内容；首屏仍放不下整张动态卡是信息量决定的，断言按「头 + 正文前 2 行可见」写而不是硬凑「一屏一条」。320×480@130% 收件箱单条 75（窄屏 from+时间 换行）、首屏 3 条，与改前持平；1280×800 与 390×844 零改动。新增缺陷回归 1bl（三档注入 6 条消息 + 5 条动态）。" },
    { ver: "3.5.308", note: "矮屏（≤560 高）下两个「收集图鉴」首屏连一张完整卡都看不到 —— v3.5.307 存档槽同族的第三处。①CG 图鉴：`.cg-grid` 是 `minmax(220px,1fr)`，844×390@130% 内容宽 670 排 2 列 → 卡片 327 宽，5:3 缩略图 196px + `.cg-info` 73px = **卡高 269**，而 overlay-body 内容可视高只有 **179**，首屏完整卡 **0 张**（截图上一张 CG 的缩略图都只能看到上半截）；320×480@130% 卡 251×223、可视 279，同样压线。②结局图鉴：`.gallery-card` 18px padding + 三行字 = 122 高，13 张一张都露不全。改法都在矮屏一档：CG 网格下限 220→**150**（670 宽排 4 列、卡 160）、`.cg-info` 改「标题 12px + 女主名 10px」**单行**（竖排会让女主名落到首屏边界外只露半截字，比不显示更难看）、收集进度条外框从内联样式整体挪到 `.cg-progress` 并压到 `padding:4px 10px` / `margin-bottom:4px` / track 5px；结局图鉴只收 `padding:18px→10px 12px` 与两处行距，**列下限保持 180** —— 压到 160 时四列卡内只剩 136 宽，「真结局 · 林诗雨」这类 `.g-type` 行被折成两行，卡高反而 122→**124**（实测后回退）。结果：844×390@130% CG 卡 **327×269 → 160×126**、首屏完整卡 **0 → 4 张**、8 张标题全部单行（最长 7 字「走廊的初次相遇」走省略号 15px，其余 7 张 0 截断）；结局卡 122→102/124、首屏完整 **0 → 3 张**；320×480@130% CG 223→180、结局 122→102/124；1280×800@100% 与 390×844@130% 一分未动（327×259 / 317×263）；四档横向溢出 0。新增缺陷回归 1bk（三档、8 张 CG + 13 张结局，断言卡高/列宽/首屏完整数/标题截断）。" },
    { ver: "3.5.307", note: "有数据的存档槽在宽屏两列里文字被压成一字一行竖排——v3.5.306 把九个槽改成两列网格后的回归。空槽只有「存档/导入」两个按钮（120px），330px 的槽够用；一旦槽里真有存档，右侧多出「覆盖/命名/导出/删除」四个按钮（实测 247px），加槽号 40px 与两处 16px 间距后，330px 的槽只给 `.slot-info` 剩 **40px**（1280 档 31px），16px×1.3≈21px 的中文标题逐字折行，时间戳与预览同理：844×390@130% 实测槽高从 82 涨到 **596**（一屏 316px 连一个完整槽都放不下）、`.slot-meta` 高 506、截图上是「走 / 廊」竖着两个字加竖排日期。根因不是 306 的网格本身，而是换行判据写的是**视口宽**——v3.5.255 为 320 宽加过 `.save-slot{flex-wrap:wrap}` + `.slot-info{flex:1 1 calc(100% - 56px)}`，但整块套在 `@media (max-width:480px)` 里；306 让槽宽变成 330 而视口是 844/1280，断点不命中，320 的老病就在宽屏复发。改法是把判据换成「槽自身可用宽度」：`.save-slot` 默认 `flex-wrap:wrap`、`.slot-info` 的 `flex-basis` 取 `min(120px, 100%)`（约三个中文标题宽，仍横排可读），与按钮组宽度相加超过可用宽度时按钮组整组换到第二行，与视口无关；同时 `align-items:flex-start`（两行时槽号不再垂到中间）、标题单行省略（长场景名不再折行撑高）、预览 `-webkit-line-clamp:2`（时间戳 + 对话框预览原本折到 3 行）。实测 **844 槽高 596→160、信息区 40→248、`.slot-meta` 506→44，首屏由 0 个完整槽变 4 槽**；1280 非空槽 467→143、9 槽仍全在一屏；320×480@130% 236→170；四档横向溢出 0、`.slot-info`/`.slot-title`/`.slot-meta` 全部无截断（scrollWidth=clientWidth）。新增缺陷回归 1bj（真实写入 2 个存档后量信息区宽、按钮行数、槽高、预览行数，三档）。" },
    { ver: "3.5.306", note: "存档 / 读档面板宽屏没用上宽度（v3.5.305 统计卡同族缺陷的下一处）。九个槽原为九条单列长条 `.save-slot`（670px 宽、自带 `margin-bottom:10px`），内容只占两端——槽号 28px 与标题靠左、「存档/导入」按钮靠右，中间留 300+px 空白；实测 1280×800@100% 首屏 **6 条**、844×390@130% 首屏只 **2 条**，找第 9 个槽要滚。改法同 v3.5.305：外层 `.save-grid` 走自动网格 `repeat(auto-fill, minmax(min(100%, 300px), 1fr))` + `gap:10px`，槽自身 `margin-bottom` 改 0（否则网格行距翻倍）。实测 **1280×800 两列、9 条全在一屏（原先要滚 3 格）**；844×390 两列（槽宽 330）、首屏完整槽 **2 → 4**；320×480@130% 仍单列、槽宽 251 = 正文区内容宽；390×844 单列首屏 4 条。触摸态（hasTouch）复测 844 档按钮全部 ≥40×40（桌面指针下 UA 默认即 <40，非本轮引入）。四档并存横向溢出 0。新增缺陷回归 1bi。" },
    { ver: "3.5.305", note: "宽屏面板没用上宽度，两处一次收。①数据统计：八张卡原来是八条单列大卡（panels.js 里各自内联 `margin-bottom:12px`），844×390@130% 下面板正文区宽 **718px** 却只排一列、首屏只容得下 **2 张**（第 3 张被面板底边切掉半个标题），玩家想看「累计时长」要滚 6 屏；而同一批面板里流程图（`.flow-*`）与图鉴（`.gallery-grid`）本来就是多列，统计是漏网的一处。改为外层 `.stat-grid` 自动网格 `grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr))` + `gap:12px`，卡内去掉内联 margin-bottom：320×480@130% 仍是 1 列（250px 内容区不会被挤成两列半）、844×390 变 2 列（卡宽 329）、首屏完整可见卡 2→**4**，1280×800@100% 也是 2 列且 8 张全在一屏。②设置四行滑杆：原来靠 `.config-row` 的 `flex space-between` 各自分配——实测「文字速度」标签右沿到滑杆左沿空 **96px**、「背景音乐音量」空 **138px**，音效行滑杆被拉成 **448px** 而其余仍是 200px，右端数值却都贴在同一列右沿，整块像随手摆的。宽屏（≥700px）改三列网格 `minmax(0,220px) minmax(0,1fr) 5.5em`（标签 / 滑杆弹性 / 数值右对齐），音效行 `display:contents` 拆 wrapper 走四列 `220px auto 1fr 5.5em`；数值列给固定 5.5em 是因为先试 auto 列时「30ms」与「1200ms」宽度差 21px，四条滑杆右端跟着参差（356/335/356…）。复测四条滑杆左端同列（327）、宽度同为 296、数值右端同为 749、标签到滑杆间距 12px；窄屏（≤480px）规则一行未动。四档视口（320×480@130% / 390×844@130% / 844×390@130% / 1280×800@100%）统计与设置面板横向溢出 0。新增缺陷回归 1bh（宽屏两列 + 四行对齐 + 窄屏仍单列）。" },
    { ver: "3.5.304", note: "沙画（d10_sandpaint）在 390×844@130% 上画布被底部按钮盖住 —— 根因是**类名撞车**：`.sp-*` 前缀同时被「情绪光谱」（spectrum-layer）与「沙画」（sandpaint-layer）使用，光谱那份 `.sp-stage{width/height:min(60vmin,360px); border-radius:50%; overflow:hidden}` 在文件更早的位置生效，而沙画舞台只写了 `width:min(95%,560px)` 没写 height，于是吃到 60vmin——390 宽下 60vmin=**234**，画布却是 **320**：画布溢出舞台 86px，正好钻到底部「重置/确认」按钮下面（900+ 全量普查里唯一一处 HIT，且此前被误记为「既有问题、暂不动」）。改法是用 `#game > .sandpaint-layer .sp-stage`（2-1-0）把舞台复位成纯包装盒——`height:auto`、去圆角/边框/背景、`overflow:visible`，并给 `#game > .sandpaint-layer .sp-canvas` 加 `height:min(320px,46vh)` 兜底（844 档 320、480 档 220、390 档 179）。实测四档玩法普查（320×480@130% / 390×844@130% / 320×480@100% / 844×390@130%）**97 节点全部 bad=0**，沙画舞台 234→325、画布完整可见、按钮与画布交集 0。新增缺陷回归 1bg。" },
    { ver: "3.5.303", note: "横屏 844×390@130% 玩法层「收口」一次做完（v3.5.302 遗留待办 P0 第 1 条的余下 15 处）：用 `qa-results/tmp-302land.mjs` 逐层量层高/行距/每个直接子节点矩形后，确认共性——层 `padding:56px 24px 8px`、可用高只有 326，而舞台/画布/器物普遍 184~514 高，吸底按钮行停在 328~382 正好盖住 302~367 的读数行；6 处属「按钮压核心控件」：聚焦（d3_focus，确认压焦距滑杆）、织布（d12_weave，312px，按钮压 480 方阵）、风车（62）、调色（47，压最后一行滑杆）、齿轮（35）、星盘（31），另 9 处整层溢出 9~69px（鼓/灯笼/风向标/水钟/染料/沉默选择/涟漪/天体/风）。首版修法「统一压 canvas 的 max-height」被截图否掉两次：风向标 `.va-canvas` 是 `aspect-ratio:1` + 正圆边框，只压高度把罗盘压成椭圆；水钟/涟漪按 `ch` 比例重绘，压到 120 后器物被压成扁盒、水位刻度读不出（「零遮挡≠可辨识」）。正解是横屏改「左右两栏」：画布类八层（星盘/齿轮/风车/水钟/涟漪/天体/风/风向标）用 `#game > :is(…八层)` 网格——prompt 跨两栏、舞台占左列 226 高画布、读数/滑杆/按钮竖排右列；调色同样两栏（色块左、滑杆+读数+按钮右）；织布方阵收 164 并居中收口；聚焦近景框 260→148；鼓面 200→132；灯笼架 180→118；染料色样 100→78（试过改横向排被否：右侧读数被挤成 4 行竖排）；沉默选择提示压到 15px 单行、计时环 scale(.72)、选项宽到 460。两处必须记住的坑：①画布在 `*-stage` **里面**，选择器要写后代不能写 `>`，否则 `[class$=\"-canvas\"]{max-height:min(200px,46vh)}` 静默生效、高度按回 46vh；②舞台是 flex 竖排，两栏收口后 canvas 会被 flex-shrink 压矮（实测风向标 272→190 又变椭圆），必须 `flex:0 0 auto`。顺带修一个真画错：水钟水位原来直接 `fillRect` 满宽，水位一高就从收窄的瓶身两侧漫出（截图上「水从瓶壁外面流出来」），改为按瓶身路径裁剪后再填。实测 844×390@130% 97 个玩法节点 over=0、按钮×控件交集 0（改前 15 处 bad）；320×480@130% 与 390×844 不受影响（规则只在 ≤420 高触发）。新增缺陷回归 1bf：15 层逐层断言 over≤4、按钮×控件交集 0、canvas 高≥180、风向标宽高差≤3、滑杆宽≥100 且完整在视口内。" },
    { ver: "3.5.302", note: "玩法层吸底按钮压状态行/末排控件，一次收 12 处（v3.5.301 遗留的待办 P0 第 1 条）。先用探针 `qa-results/tmp-301cover.mjs` 做「层内每个按钮 × 核心控件（滑杆/画布/方阵/输入框）」交集普查，同时报了层溢出；关键修正是枚举口径——剧本节点不是用 `minigame` 字段声明玩法（那只有 7 个旧迷你玩法），而是把玩法类型名本身当节点字段（`d9_tuning` 的 `tuning:{}`、`d9_lens` 的 `lens:{}`），改成「节点字段 ∩ GameKit 已注册类型」后覆盖到 97 个节点，320×480@130% 量出 7 处：气味辨认（d4_evening_scent）溢出 37px、「继续」压在「已细闻 0/3」与第三张卡上；天平（d8_balance）33px、「确认」压住第 5 枚筹码；折纸（d4_fold）纸张被 flex 压成 2px 高（核心对象看不见）、四个动作卡竖排 300px；镜像 13 / 拼图 16 / 围棋 16 / 旗帜 11px 的状态行整行落在吸底按钮下面 5~20px。改法全部走矮屏（≤560 高）单独一档：气味提示 15px 单行 + 卡 96×104 + 网格 gap 8（层 480=480）；天平画布 min(150px,32vh) + 筹码 44px；折纸纸张 `flex:0 0 auto` 且 220×120、动作卡两列、横屏（≤420 高且 ≥600 宽）改左右两栏（纸在左、动作卡与控制键在右）；镜像方阵必须同时钉死 `height`（它是 `aspect-ratio:1` + 内联 `grid-template-rows: repeat(n,1fr)`，只收宽度时高度仍按行内容顶到 280）、拼图/围棋方阵 238px、旗帜卡 108px；横屏（≤420 高）方阵再收 164px、旗帜卡改 150×74 横条（74px 见方时「红底白圆居中」折四行、字溢出卡外）。实测 320×480@130% 97 个玩法节点 over=0 / 按钮×控件交集 0（改前 7 处 bad）；844×390@130% 同批 mirror/jigsaw/chess/flag/fold/balance 六层归零，bad 20→15（余下 15 处都是本轮未动的既有横屏问题，已记入待办）；390×844 仅 d10_sandpaint 一处既有问题。新增缺陷回归 1be。" },
    { ver: "3.5.301", note: "横屏 844×390@130% 下 `d9_tuning` 的层内容 396 > 390（画布 180 + 选弦 40 + 滑杆 40 + 按钮 54 + 行距 56 + 顶距 56），吸底的「确认」正压在滑杆左端——而滑杆是本关核心操作，截图里按钮盖住滑杆起始段。改法：`@media (max-height:420px)` 把 `.tn-canvas` 收到 130、`#game > .tuning-layer` 行距 14→8 并恢复居中（通用 `#game > .game-layer` 是顶左对齐），实测层溢出 396→1(取整)、滑杆整条露出、按钮与滑杆矩形交集 0。另新增 `tools/games-text-tail-audit.mjs`：逐节点量正文最后一行是否被框内裁切/只剩孤字/对话框越出视口，844×390@130%、320×480@130%、320×480@100%、390×844@130% 四档 637 节点全部 clip=0 orphan=0 box=0。" },
    { ver: "3.5.300", note: "马赛克拼图（d13_mosaic）在 320×480@130% 上整层溢出 185px：`@media (max-width:768px)` 把 `.mo-stage` 排成竖排，两张 200px 方阵 + 标签叠成 460px，加标题/说明/按钮共 665px，确认键被挤到首屏之外；更根本的问题是「目标」在上「当前」在下，玩家拼的时候看不到目标。改成矮屏（≤560 高）左右并排：目标缩成 92px 参照缩略图、当前盘保 190px（320 宽下 92+10+190=292 ≤ 296，单格 42px，原来两盘都缩到 117px 时单格只有 24 点不准），层内边距用 `#game > .mosaic-layer`（1-1-0，压过 `#game > .game-layer` 的 56px 顶距）压到 8/12/6 并恢复居中，去掉与「已填 x/y」重复的 `0 / 16` 进度。实测 320×480 / 390×844 / 844×390 / 667×375 四档层溢出 0、确认键全在视口内、当前盘单格 42/44/42/36。顺带确认另外两条长滚动是设计：气味记忆 `#pf-ingredients` 是材料库列表（层 itself over=0、按钮在视口内）、后日谈分类 `.triage-column` 是信件列。" },
    { ver: "3.5.299", note: "后日谈时间线（afterword_timeline）在 320×480@130% 上是「看不见内容」级别的问题：①事件卡的计算 min-height 被 `@media (pointer:coarse),(max-width:480px)` 的 `#game [class$=\"-layer\"] button { min-height:40px }`（1-2-1）压成 40px，而内容要 65~95px，四张卡的文字全被切；②`.timeline-pool` 排两列、每列只有 93px，日期被挤成「樱/花/祭」竖排；③`.timeline-stage` 是定高 grid，自动行被压到 29px。改法：池子卡片内容与已排卡统一包一层 span（原来 date/label/desc 是按钮 flex 的三个直接子项，各自压到 min-content）、窄屏（≤560px 宽）改单列 176px、`.timeline-stage` 加 `grid-auto-rows:max-content` + `align-content:start`、`#game > #timeline-layer .timeline-event`（2-1-0）把 min-height 还原为内容高、空态（还没排一张时）先隐藏「已排顺序」分组、≤420 高再隐藏说明与分组标签并把卡内边距收到 4px。顺带用 2-1-0 把 timeline/triage/wall/proofread 四层按钮行的通用吸底渐变收掉——深色层上会露出比卡片更黑的横带（明信片在 298 已改）。实测 320×480 池子 201px 可滚、四卡 104px 全内容高不裁切；844×390 两列两行全在 166px 内零滚动；667×375 / 390×844 按钮都在卡内、over=0。真实操作复核又补一刀：点第一张后「已排顺序」原来按整卡高度占满 199px 可视区，剩下三张待排卡整块沉到折线以下——已排卡收成「序号 + 日期」的 32px 横向窄条（`em.timeline-ordered-label` 与说明一起隐藏），320 宽两条并排、四条才横滚，复测下一条候选卡始终在可视区内。" },
    { ver: "3.5.298", note: "接着 297 收尾明信片层的两处残留：①吸底按钮条原本是粘在卡片底部 + 不透明底，卡片本身是 0.9 透明，所以在 844×390 横屏与桌面上一眼能看出「按钮区域比卡片更黑」的一条横带——改成和另外四层同一套结构（卡片竖排、印章区滚动、按钮留在卡底常态），不滚动时看不出分层；②通用矮屏规则 `#game > .game-layer [class$=\"-actions\"]`（1-2-0）仍会给这一行加 `position:sticky` 与半透明渐变，必须用 `#game > #postcard-layer .postcard-actions`（2-1-0）显式还原成 static。实测 320×480 / 844×390 / 667×375 三档明信片层 `over=0`、4 枚印章 2 列全在卡内、卡片内部 `scroll=0`，按钮区与卡片同色。" },
    { ver: "3.5.297", note: "后日谈五层在 320×480@130% 都放不下：`timeline / triage / wall / proofread` 的卡片是不定高的 `max-height:100%`（在 `height:auto` 的 flex 层里解析不出确定值，等同 none），卡片实高 **442** 而层可用只有 **416**，卡底 26px 落到视口外、「确认」被切一半；`postcard` 更糟——印章被 `@media (max-width:768px)` 排成 1 列，4 枚就是 4 行，卡片 **662px**、超出 **246px**，往下两块全在屏外。现在四点：①四层卡片定高 `calc(100vh - 64px)` 并改成「标题固定 / 中间滚动 / 按钮常驻」的竖排容器（原来整卡滚动 + 按钮 sticky 吸底，实测按钮停在卡底上方 40px、半透明渐变让下面的事件卡透出来叠字）；②明信片矮屏恢复 **2 列**印章（同 v3.5.257 做法），4 枚排 2 行，卡片 380 左右，**零滚动**；③标题/说明在矮屏压到 15px / 12px·scale，腾回约 40px 给操作区（triage 首屏原来一张纸条都看不到）；④滚动区底部加 14px 渐隐提示「下面还有」。实测五层层溢出全部 **0**、按钮完整可见、印章 4 枚 2 列全在卡内。新增缺陷回归 1az。" },
    { ver: "3.5.296", note: "拨号玩法（d4_dial）在小屏上把数字键盘压没了：320×480@130% 的输入阶段整层比视口高 **130px**——键盘 4 行 ×70px＝310px，加显示屏 71、按钮组 112（三个按钮挤成两行），第 4 行「* 0 #」被吸底的「退格/清空/拨号」半透明按钮直接盖住，**「0」点不到、必须滚动**；横屏 667×375 超 68px、844×390 超 53px。现在矮屏把按键收成 52px、行距 6、显示屏 30px 且定量 220px、按钮组单行不折行；横屏（高 ≤420 且宽 ≥600）改左右两栏——键盘在左、显示屏/提示/按钮竖排在右。实测四档 320×480 / 390×844 / 667×375 / 844×390 全部 `over = 0`、按钮同排、12 键完整可点。注意两处特异性坑：矮屏规则必须写在 `[class$=\"-layer\"]` 通用块之后（媒体查询不加特异性，基础 `.dl-actions button` 会把内边距盖回去），横屏要盖掉通用吸底须用 `#game > #dial-layer .dl-actions`（1-2-0）。新增缺陷回归 1ay。" },
    { ver: "3.5.295", note: "内部 QA 工具去假阳性，不改游戏行为。`tools/games-font-audit.mjs` 原来把三类正常情况算成缺陷：① 元素在可滚容器里、当前只是滚出视口（判据直接拿 rect 比视口）；② 锚点标签——星星名 / 触摸热点名 / 描光靶点名本来就比它挂的那个点宽（父容器只有十几像素）；③ @130% 下按钮文字换行导致高度 > 64px。现在改为逐级向上求「视口 ∩ overflow:hidden/clip 祖先」的硬裁剪矩形，可滚祖先另计为 `scrollable`，父容器任一边 < 40px 视为锚点标签，按钮只看真的被裁（内容高 > 可视高或横向超宽）。320×480@130% 基线：`hardClip 34 → 0`、`btnIssue 14 → 0`，`scrollable 25`、`anchorLabel 9` 作为信息项保留。这样以后改字号/间距时，`hardClip` 一条不增才算安全这条判据才真的可用。" },
    { ver: "3.5.294", note: "设置里「界面模糊」在 320×480@130% 是错位的：三个选项里最长的「自动（低配关闭）」要 192px，而标签后面只剩 146px——缩到「自动（低配）」仍差 2px，落成「标签一行、下拉缩进在左」，和上下几行「标签 … 下拉」右对齐的节奏不一样。窄屏把这一行整块分区：标签独占一行、下拉满宽（`config-row--wide-select`），语义一字未改。另附核查结论：待办里记的「390×844 剩 1 个长节点末行 2 字」在全量重扫（63 个溢出节点、逐个翻到底逐字量行）后**不再复现**，判定为 v3.5.286 等分翻页 + v3.5.290 整行对齐后的连带修复，已从待办移除。新增缺陷回归 1ax。" },
    { ver: "3.5.293", note: "两处小屏观感：① 星象的 8 个星座名原来写全「白羊座」，在 31px 列宽里 3 个字必然折成两行（32px 高），第二行只剩一个「座」，看着像掉字还白吃 16px；改成只写「白羊 / 金牛 / 双子…」（「当前：天秤座」仍给全名，不影响辨认），标签变一行 16px，省下的高度再给盘：36vh → 39vh（**173 → 187px**），320×480@130% 空白态与对齐态仍 `scroll=0`、`当前：X` 与确认键 0 重叠。② 设置里「音效音量」的「▶ 试听」原本和滑杆同排，320@130% 下滑杆被挤到 88px，提到标签行右侧后滑杆回到 **175px**，与其它滑杆行同宽。新增缺陷回归 1aw，并给 1av 补「音效滑杆 ≥160px」断言。" },
    { ver: "3.5.292", note: "设置面板里「界面字号」那一行是错位的：数值标签写死了 `width:40px`，而 @130% 字号下「130%」本身就要 52px，溢出把整行宽度撑破——320×480 上变成「标签+滑杆」挤在一行、「130%」掉到第二行最左，和「文字速度」等行的「标签 / 滑杆+数值」不对齐，一眼就是排版坏了。改为数值标签 `min-width: 2.6em` + 右对齐（按内容自适应），窄屏滑杆改弹性宽度（不再固定 140px）、滑杆行的标签独占一行：四档滑杆行（文字速度/自动延迟/界面字号/音效音量/音乐音量）全部稳定成「标签 / 滑杆+数值」，130% 完整右对齐。新增缺陷回归 1av。" },
    { ver: "3.5.291", note: "短屏星图盘还是偏小：320×480@130% 的玩法说明「旋转星图盘——对齐今夜最亮的星座」因为 18px 字号 + 3px 字距折成两行（52px），白吃掉 27px，盘只能停在 33vh（158px）。现在矮屏把说明压成 **17px / 字距 0**（正好单行，52 → 25px），省下的高度全给盘：33vh → **36vh（158 → 173px，+9.5%）**；连带修好一个老毛病——对齐成功、提示句出现后整层原本要滚 7px（「当前：X」差点被吸底确认键压住），现在 **scroll = 0、重叠 0px²**。390×844（285）、667×375（211）、844×390（219）、1280×800（285）四视口盘径与零滚动均不变。新增缺陷回归 1au。" },
    { ver: "3.5.290", note: "正文最后一行被切掉三分之一：320×480@130% 的 `#dialog-text` CSS 上限是 56vh−52px＝197.6px，而行高 41.99px，198px 只装得下 4.7 行——静止画面最下面那行只露 **16.8px（四成）**，读起来像「这行被裁了一刀」；全量 523 个 ≥20 字节点里 270 个溢出，其中 **269 个**都有这道半截行。现在打字结束、转屏、改字号之后把正文可视高度按行高向下取整（`snapDialogLineBox`，少于 3 行不动、没有溢出就把高度交回 CSS），末行永远完整，藏起来的是「整行以下」——点一下翻页照旧读得到。实测 320×480@130% 半截行 **269 → 0**（523 节点全扫），翻页提示、阅读比例还原、「▼ 下翻」契约都不变。新增缺陷回归 1at。" },
    { ver: "3.5.289", note: "竖屏星盘白占一行：320×480@130% 的星象玩法里，`.as-clue`（对齐成功后才写入提示句的元素）平时一个字都没有，却带着 `min-height:20px` 常驻，加上 8px 行距白占 28px，盘只能停在 30vh（144px）。现在 `.as-clue:empty { display: none }` 撤掉空行，实测能安全挪出的余量 14px 全给盘：33vh = **158px（+10%）**；对齐后提示句照常出现（层多滚 7px，确认键吸底、与「当前：X」重叠 0px²）。四视口复测：320 档盘 144 → 158、390×844 仍 280、667×375 仍 210、844×390 仍 218。" },
    { ver: "3.5.288", note: "一屏余量不该报页码：320×480@130%（正文 198px、步长上限 162px）的 270 个溢出节点里 **132 个**「一屏就能看完」——提示却写「▼ 下翻 1/2」，玩家以为还有两屏，点一下已经到底；其中 32 个余量不足一行（最少 `prologue_26` 只多 12px），读起来更像「翻了半行就没了」。现在只有一屏余量（`total === 2`）时提示只写「▼ 下翻」，`total ≥ 3` 才报 `p/total`（`sy_13_good_2` 130% 下仍 `1/10`）；翻到底回「▼」、节点推进与阅读比例还原都不变。新增缺陷回归 1as（一屏余量只说「▼ 下翻」、多页仍报页码、翻到底节点不动）。" },
    { ver: "3.5.287", note: "横屏星象盘小到看不清：844×390 / 667×375 上，星象玩法为了「零遮挡」把星盘压到 24vh≈93px（v3.5.284 的收法），星位、指针、中央窗口全糊成一团小圆，等于把玩法核心藏了。现在宽 ≥600 且高 ≤420 时改左右两栏——盘在左可放到 **min(220px, 56vh)**（844 档 218px、667 档 210px，比原来大 2.3 倍），滑杆 + 星座名 + 「当前：X」+ 对齐后的提示句 + 「确认星象」在右列；实测层高 390=390 / 375=375 零滚动、0 个可交互元素出屏、确认键与信息行底 359/348 均留 30px 余量。竖屏 320×480 与桌面不变（星盘仍 30vh / 280px）。" },
    { ver: "3.5.286", note: "翻页末页只多露半行：翻页步长原先固定 0.82 屏（320×480 正文 198px → 162px），溢出量除不尽时最后一页只比上一页多露几十像素——某节点溢出 190px 时第二下只多 28px（不到一行 32px），第三屏几乎与上一屏相同，玩家点了像没反应；实测 320×480 的 350 个溢出节点里 **71 个**末页新增 < 0.6 行（390×844 47 个、844×390 2 个）。改为把溢出量等分（`dialogPageMetrics`：`steps = ceil(over / 0.82屏)`、`size = over / steps`），每下新增量相同且必然 ≥ cap/2（最差约 81px ≈ 2.5 行）；最后一步直接贴底，避免浮点累计误差又算出「还有下翻」。抽样 20 个长节点复测：320 档每下新增 95/111/127/149/157px 均等，末页新增 < 24px 的 0 个；页码契约（首屏 1/N、翻一页 2/N、翻到底回「▼」、节点不推进）不变。" },
    { ver: "3.5.285", note: "对白末行孤字：`#dialog-text` 缺 `text-wrap`，中文长对白末行常常只剩两字（「毯。」「校。」「处。」），读着像句尾被截。383 个 ≥40 字节点实测末行 ≤2 字的数量：320×480@130%（正文宽 259px）**50 → 0**、390×844（325px）**22 → 1**、1280×800（1070px）**11 → 0**，反向变差 0 个（中文单字等宽、无劈词风险）→ `#dialog-text { text-wrap: pretty }`。截图对比 `qa-results/s285-d5_rewind-off|pretty.png`、`s285-sy4_good_2c-off|pretty.png`。" },
    { ver: "3.5.284", note: "矮屏玩法层压最后一行的三处根源：①星象（d4_astronomy）@320×480@130% 总高 546 > 480，吸底的「确认星象」把星座名行与「当前：白羊座」压掉 1938px²，且胶囊半透明看得见字被糊 → .as-disk 由 min(280px,44vh) 收到 30vh，另加 (max-height:420px) 下 24vh（844×390/667×375 归零），复测 scrollH=clientH；②茶道（d4_tea）「相似度：90%」1600px²、钢琴（d5_piano）「先听一遍旋律——」2814px² 同属吸底压末行，根因是 37 个玩法层共写 padding:24px/gap:16px，矮屏内容普遍高出 60~70px → [class$=\"-layer\"]:not(.touch-layer) 纵向收到 padding-block 10px/row-gap 8px，≤420 高再收茶碗 96px、琴键 96px、钢琴内边距 8/gap 3，≤400 高茶碗 80px；③设置面板「数据备份」行在 215px 高滚动区里吸底，把上一行「粒子特效」压住 1472px²（另一处 608px² 与自身标签叠字）——裸选择器 [class$=\"-actions\"] 命中了 .config-data-actions/.slot-actions/.moment-actions/.acct-actions 这些正文内容，而 #overlay 就挂在 #game 内（加 #game 前缀仍命中）→ 选择器限定为 #game > .game-layer / #game > .mg-overlay 的直接子层，改后该行 position=static。工具侧：qa-overlap.mjs 新增 --gk=1（15 个剧情玩法节点 + 5 个后日谈玩法节点），root 找不到返回 __ROOT_MISSING__ 并单列「未覆盖」（旧版退回 document.body 会扫出整页假阳性）、结局屏开着时先回标题再跳节点（否则后续节点全空转）、进入前点掉 .gh-modal 的「知道了」、把层内可滚容器滚到底再量（吸底栏盖住滚动中的内容属设计，真缺陷是滚到底也看不到）；五视口 175 个状态 0 重叠 0 未覆盖。" },
    { ver: "3.5.283", note: "结局屏四处目视缺陷 + 面板底部渐隐：①真结局「★ 循环打破 ★」toast 压在结局大标题上（320×480@130% 实测把「花 信」两字整块盖住，而屏幕下方「✦ 你打破了时间的循环 ✦」本就说了同一句话）→ 删掉，与 v3.5.269 撤「⟲ 时间回溯」同口径；②结局正文末行孤字：13 个结局在 320 下 4 个末行只有 2 字（「去。」「着。」「生。」「环。」「走。」）→ text-wrap: pretty，断行点前移后变 3 字，已够长的末行与单行结局零变化；③循环提示「⟲ 第 N 次循环 · 关键词与记忆将被保留」22 字必然折两行、末行只剩「保留」→ 拆成两段 flex，窄屏（≤360px）隐藏「·」让第二段「关键词与记忆将被保留」整行（10 字）；④「樱 花 信 · 破 环」折成「樱 花 信 · 破 / 环」单字孤行 → 标题 text-wrap: balance（标题是字间空格排版，无劈词风险；正文仍不敢用）。另：可滚面板正文被面板边框一刀切断 → .overlay-body.is-scrollable:not(.at-bottom) 加底部 30px mask 渐隐，滚到底撤掉；4× CPU 降速下 320 滚动仍 60fps。" },
    { ver: "3.5.282", note: "顶部提示条压住好感心条：flashHint 写死 position:fixed;top:88px，320×480@130% 下心条占 92~117、提示条占 88~200（「新关键词：学姐、樱花祭、回信」这类两行提示更高），重叠 4000px²——关键词/回忆提示一弹，诗雨/夏织/苏念 的心条被整条盖住；390×844 同样（3939px²）。改为每次弹出时按心条底边 +10px 定位，并夹在对话框上沿之上（避免矮屏把提示推到对白里）；桌面 1280×800 从 88 下移到 167，横屏 844×390 仍 88（心条在右侧不重叠）。同版新增 tools/qa-overlap.mjs：可见元素两两相交普查（带 --selftest 自检），51 个状态 0 重叠。" },
    { ver: "3.5.281", note: "浮层可滚提示条压字：v3.5.280 的 sticky 圆形「↓」浮在 .overlay-body 内容之上，12 个面板普查到 3 处压字——320×480 数据统计页盖住「0 / 11」、关于页盖住一行正文（498px²），1280×800 设置页盖住「40%」滑杆值（320px²）。浮动角标只要在内容之上就一定会压东西，改为滚动区外的独立一行「↓ 往下还有」（面板底部 26px，不参与滚动），滚到底或本来不用滚时整行隐藏，正文永不遮挡。三视口复测：gallery 2002/1618/507 提示条两态正确、压字 0、ovX 0。" },
    { ver: "3.5.280", note: "浮层遮罩太透 + 面板内容硬切：①#overlay 底色 rgba(6,4,12,0.82) 透光 18%，1280×800 结局图鉴满解锁态下，标题页的「樱时信笺」大标题和底部「关于」按钮连边框都清楚地透在面板外的遮罩上，320×480 下则是「关键词收集」，密集卡片读数时很干扰；加深到 0.92（透光 8%，与 CG 查看器的 0.985 拉开层次）。②图鉴 13 张卡、关键词长列表这类面板，.overlay-body 可滚但触屏不画滚动条，第三行卡片的「分支点」正好被裁在面板下沿，看起来像内容溢出；新增 watchOverlayScroll()，溢出时右下角显示 sticky 的圆形「↓」（与标题页同形态），滚到底淡出，不占位也不跳动。三视口复测。" },
    { ver: "3.5.279", note: "解锁态标题页又放不下 + 可滚提示误报：打通三条线后标题页是 11 项（多「★ 真结局 ★」「樱海后日谈」），1280×800 上内容高从 800 涨到 890，「关于」重新掉出视口——v3.5.278 的中等高度档只按 9 项定参数。按 11 项再收一档（按钮内边距 11→9、间距 10→8、标题 68→62、标题外边距 28→22、英文行 12→9），实测 11 项 scrollH 800 / clientH 800、11 项全可见。另修可滚提示误报：原来判据是 scrollHeight-clientHeight>4，390×844 解锁后 11 个按钮全在视口内（多出来的只是底部版本号）却照样显示「↓」，玩家往下滑什么也看不到；改为「最后一个可见按钮的 bottom 是否超出视口」，视觉线一致。" },
    { ver: "3.5.278", note: "标题页一屏放不下：1280×800 桌面窗口里内容高 862px（.title-cn 84px + 标题外边距 50px + 9 个 55px 按钮 + 12px 间距），最末「关于」整项在视口外，而 .title-version 是 absolute 定位，会被滚上来的按钮压住；320×480 @130% 首屏只露 5 个半按钮，也没有任何「还能往下滚」的提示，玩家会以为菜单只有这些。修法：①中等高度档（宽>768 且 561≤高≤900）收标题 84→68、外边距 50→28、按钮内边距 14→11、间距 12→10，实测内容高 862→745，9 项一屏放下；②engine-title.js 新增 watchTitleScroll()，量 scrollHeight/clientHeight，溢出挂 .is-scrollable 让 CSS 显示 sticky 的「↓ 还有更多」，滚到底挂 .at-bottom 收起，并给按钮 scroll-snap-align:center，不再停在半截按钮上。复测 320×480 / 390×844 / 844×390 / 667×375 / 1280×800 五视口。" },
    { ver: "3.5.277", note: "CG 图鉴锁定卡的「角色名」写了两遍：占位区是「？？？+ 角色名」，卡片底部是「未解锁 + 角色名」，320×480 @130% 下同一张锁定卡上「林诗雨」上下各出现一次，看起来像渲染重复。去掉占位区那份，占位区只留「？？？」，底部保留「未解锁 / 角色名」。三视口复测卡片无越界、锁定态与解锁态布局不变。" },
    { ver: "3.5.276", note: "图鉴空态零反馈：新存档在结局屏点「结局图鉴」，openCgViewer() 首行 if (!unlocked.length) return; 直接返回，不开层、不提示、不报错，玩家看到的是按钮没反应。改为走 openCgViewerEmpty()：开一层说明卡（「还没有解锁的画」+ 本作画面总张数 + 先走一条结局的指引），点 ✕ / 点遮罩 / Esc 都能关。320×480@130%、390×844@130%、1280×800 复测：层内元素越界 0，说明卡 294×163 居中，关闭后无残留层。" },
    { ver: "3.5.275", note: "CG 图鉴大图查看器遮罩透字：.cg-viewer-layer 底色 rgba(8,4,16,0.92) 配 backdrop blur，背后对白正文仍透上来约 8%，320×480 @130% 下标题的「（1 / 3）」正好压在「校门口一路」上，浅粉字与红字交叠读起来脏。先试 0.96 仍能读到残字，最终定 0.985（透光 1.5%，只留极淡痕迹）；低配模式 body.no-blur 会摘掉 backdrop-filter、没有模糊兜底，单独用 0.99。三视口复测图层与按钮尺寸不变、无越界。" },
    { ver: "3.5.273", note: "CG 图鉴大图查看器小屏计数被拆行：标题整串「走廊的初次相遇 · 林诗雨（1 / 3）」按字折行，320×480 @130% 实测断成「…（1 /」+「3）」，括号里的页码被劈成两半，玩家看不出这是第几张。修法：名称与计数分开渲染，「（N / M）」包一层 .cg-view-count 加 white-space:nowrap，名称仍可正常折行、计数整块换行；三个视口（320×480 / 390×844 / 844×390 @130%）复测计数完整成块、无横向溢出。" },
    { ver: "3.5.272", note: "CG 图鉴大图查看器的翻页按钮在小屏被挤成竖条：.cg-viewer-bar 是不换行的 flex 行，.cg-view-btn 没有 nowrap 又参与压缩，320×480 @130% 实测每个按钮只剩 65px 宽，「‹ 上一张」四个字逐字换行，变成两根细长竖条，中间的标题也被挤成三行。修法：按钮 flex:0 0 auto + white-space:nowrap（不再被压缩、不再逐字折行）；bar 允许换行并居中；窄档（宽或高 ≤560px）让标题独占一行压在按钮上方。实测按钮回到 96×45 单行、居中不溢出，390×844 与 844×390 同样整洁。" },
    { ver: "3.5.271", note: "390×844 结局屏横向溢出 18px：v3.5.269 给结局按钮加 white-space:nowrap 后，130% 下两个按钮的 min-content 宽（四字 90 + padding 64 + 边框 2 = 156，两个 + gap16 = 328）加上 .ending-content 的 padding 80 把容器撑到 408，比 390 视口宽 18px，结局屏出现横向滚动（defects 1al 的 ovX 18 抓到）。修法：.ending-content 加 width:100% + box-sizing:border-box 钉在父宽内；窄档 media 的宽度上限从 max-width:340px 提到 480px，390 也走 padding 12/18、字距 2 → 按钮 124×2+16 = 264 < 310。" },
    { ver: "3.5.270", note: "结局屏折行均衡的尝试与撤回：320×480 @130% 下结局正文排成「…那只 / 手。」，末行只有两个字。试给 #ending-text / #ending-loop-hint / #ending-affection 加 text-wrap: balance，实测中文没有词间空格，浏览器只按宽度均分，把「按住」劈成「按 / 住自己的」、「关键词」劈成「关 / 键词」，比孤字更糟，已撤回并记录。中文均衡断行需要词边界信息，浏览器给不了；控制行数只能靠字号与可用宽度。" },
    { ver: "3.5.269", note: "结局屏三处可见缺陷：①「返回标题」「结局图鉴」在 130% 下各只剩 136px，四字文字 90px + padding 64 + 边框装不下，被折成「返回标/题」两行（两个按钮一起变 82px 方块）；②「♥ 苏念 · 心动 0 / 10」内联 margin-top:-16px，与上面按钮下缘重叠 16px（100% 与 130% 都重叠）；③进普通结局时弹的 toast「⟲ 时间回溯 · 第 N 次循环」浮在屏幕中上，正好压住刚出现的结局标题，而底部循环提示已经把同样信息说了一遍。修法：按钮 white-space:nowrap + 矮屏档 padding 12px 18px / 字距 2px（四字 86 + 36 + 2 = 124 < 136 单行）；心动小结 margin 归零 0 0 10px、循环提示 18→10，整体高度持平；结局不再弹这条 toast。" },
    { ver: "3.5.268", note: "320×480 @130% 结局屏内容零余量：矮屏档给 #ending-title / #ending-text 收窄 margin 的两条规则与基础规则特异性相同（1,0,0）且写在前面，被后面的基础规则整条覆盖，实际仍是 24px / 40px，内容底部正好等于 480；字体行高稍有差异就变 483 > 480，底部「⟲ 第 N 次循环」被裁（defects 1ab 偶发翻红）。改用 #ending-screen #ending-title / #ending-screen #ending-text（1,1,0）让 margin 真正生效（12px / 20px），实测 bottom 464、余量 16px。" },
    { ver: "3.5.267", note: "320×480 气味记忆第三行卡片读不全：6 张气味卡按基础规则排 2 列 3 行，层内容 584px > 视口 480px，「点击气味卡片辨认——」提示句被推到 489~511 整条掉出首屏；矮屏通用吸底规则 [class$=\"-actions\"] 又把「确认」贴在 423~472，正好压住第三行卡片的名称（415~436）与描述（444~462）——玩家既看不清第三行是什么气味，也点不到卡片下半。现在 (max-height:520px) and (max-width:480px) 单独一档：卡片改 3 列 2 行（同 667×375 矮屏口径，净宽 86px 仍容得下四字名称与两行描述）、图标 18px、名称 13px、描述 10px/1.3、提示句 15px、信息句 13px，实测层内容回到首屏内、提示句可见、吸底确认键不再与卡片重叠。" },
    { ver: "3.5.266", note: "横屏两处排版：①迷你玩法说明句被切成孤字行——844×390 下 .mg-hint 铺满 stage（760px），跑步「操作：…提示：错一次 combo 清零，稳住比抢快更重要」一行 80 余字，末尾「快更重要」四个字单独折到第二行，读起来像半句；现在说明收窄到 42em（≈546px）居中 + text-wrap:balance，三玩法（跑步/写作/涂色）实测两行均衡 191~653、整层仍 390=390 免滚。②塔罗横屏牌堆被裁——层高 543 > 390，牌堆 .tarot-deck 落在 340~470（130 高），底部 80px 在屏外，露在屏外的正是「点它抽牌」的入口本体下半截；新增 @media (max-height:420px)：槽 76×108、牌堆 66×92、标题 14px 单行、按钮与间距收紧，实测 844×390 免滚、牌堆 227~319 全在屏内、点 3 次 filled 3 且解读按钮 elementFromPoint 命中本体；667×375 仅剩 5px padding 溢出、无元素越界。" },
    { ver: "3.5.265", note: "塔罗「抽三张」在窄屏要滚才看得见第三张牌：三张牌槽是 flex-wrap:wrap，320 宽下 3×92 + 2×间隙刚好溢出可用宽，于是排成 2+1，第三张「未来」落在 408~617，480 高的视口里整张在屏外；同时标题「学姐翻开牌阵——抽三张：过去 / 现在 / 未来」占三行 109px，把这个滚动的必要性放大。#tarot-layer 实测 scrollHeight 832 / clientHeight 480，玩家会以为牌阵只有两张。现在窄屏（高≤600 且宽≤480）单独一档：标题 14px/字距 1px 压成两行、三槽 nowrap、卡宽 86 间隙 8（3×86+2×8=274 < 296 可用宽），实测需滚 0px，三张牌与「解读」按钮同屏；牌名同时降到 14px/字距 1px，「紫色画」这类名字不再折成「紫色/画」，抽完后点「解读」拿到判词全程无需滚动。390×844 与桌面维持 2+1。" },
    { ver: "3.5.264", note: "迷你玩法也挂「玩法浮层打开」标记，顶栏/日期条/心跳条对它同样让位。此前只有 gamekit 的 .game-layer 挂 body.game-layer-open，迷你玩法（.mg-overlay，z-index 100）不挂，于是 v3.5.224/263 的 HUD 隐藏规则对它完全没生效：320×480 @130% 进 d3_xiazhi 跑步，顶栏六个图标、日期条「第 3 日 · 上午」、心跳条「诗雨/夏树/桃花」整排穿在「跳过这个玩法」胶囊与玩法标题上（心跳条与 .mg-stage 重叠 4206px²，字压字），667×375 同样。现在 minigames 建层时也 add 标记、cleanup 时与 gamekit 同口径（两类层都不在才撤），离开玩法立即恢复。" },
    { ver: "3.5.263", note: "玩法期间日期条让位：横屏 844×390 实测 #day-bar（14~192 / 14~53）与说明栏收起胶囊（10~254 / 10~54）重叠 6942px²，「第 N 日 · 上午」被整条盖住，只剩一团模糊残影，玩家在横屏玩任何玩法时都看不到今天是第几日。现在 body.game-layer-open 时 #day-bar 与顶栏同规则淡出（引擎写内联 opacity，所以规则用 !important），离开玩法层立即恢复；竖屏 390×844 与桌面同样适用（桌面说明栏浮卡 340px 也在同一位置）。" },
    { ver: "3.5.262", note: "新手教程层的「开始故事」按钮盖住教程正文：v3.5.236 为解决卡片超高把按钮做成 position:sticky;bottom:0 吸底，320×480 @130% 实测按钮浮在列表上，第 3 条（S 快存 / A 自动播放）与第 4 条（顶栏回看）被整块盖住，滚到底也读不全——新玩家第一屏永远看不到一半操作说明。现在卡片改纵向 flex：标题固定、教程列表自身滚动（min-height:0 + overflow-y:auto）、按钮在滚动区外普通流内排布，按钮不再压字；四档视口实测四条教程都能滚到、按钮始终完整可见可点。" },
    { ver: "3.5.261", note: "矮屏横屏说明栏压住玩法：原判定只在宽度 ≤480 时才走「遮罩 + 居中卡片」，844×390 横屏宽度够、走的是左上 340px 浮卡，高 208~228px，把玩法左上整片盖住——气味记忆实测 9 个卡片/可点元素 elementFromPoint 命中说明栏（点不动），笔迹选择两张卡同样点不到；收起后还是 132×106 两行卡压住提示句左半与首张卡。现在判定改成「宽 ≤480 或 高 ≤600」，矮屏横屏也首次模态、读完收成 44px 单行胶囊；模态阅读卡居中定宽最多 560px（原 left/right:8 在 844 宽下拉成 828px 一行长文），玩法层顶部统一让出 56px。" },
    { ver: "3.5.260", note: "矮屏玩法层顶部被说明栏压住：@media (max-height:600px) 只给玩法层 14px 顶距，收起状态的说明栏却占 10~54px，320×480 下时光胶囊的提示句「给明天的自己写一句话——」整条看不见、输入框上边框也被切掉。窄屏 + 矮屏时统一改成 56px 顶距（10 顶距 + 44 胶囊 + 2 间隙），这些层本来就是 flex-start + overflow-y:auto，下移只是多滚一点不会裁切。同时修掉 handwriting 说明最后一步「选好点「确定」」——这个玩法点卡片就直接提交，没有确定键，文案改成「点哪张卡片就算选哪一种」。" },
    { ver: "3.5.259", note: "「怎么玩」收起胶囊占两行：窄屏胶囊容器 flex-wrap，其中 .gh-head 是 flex:1 1 auto，会把整行吃满——320 下 head 232px + 「跳过这个玩法」118px > 容器 250px，跳过键被挤到第二行，胶囊高 84px，正好压住玩法首行卡片的上半截。另外 .gh-toggle 用 padding+负 margin 撑 40px 热区，6px 列间距下与跳过键热区重叠 4px。现在窄屏胶囊里去掉纯装饰的「?」图标、head 改 flex:0 1 auto（标题 nowrap）、列间距 16px：胶囊 44px 一行，标题/展开/跳过在同一行，热区互不重叠。" },
    { ver: "3.5.258", note: "笔迹选择卡窄屏两列：letter_2_pre 的三张笔迹卡（工整/潦草/迟疑）写死 200px，320 宽时 .hw-styles 净宽 272px，只能一列到底——第三张被切在视口下沿、必须滚动才看得到，卡片右侧还留大片空白。窄屏改容器 width:100%、gap 10px，卡片 calc(50% - 5px)，排成 2+1 三张全见。另修同层触屏出现的空框：.hw-preview 只有桌面 mouseenter 才填字，触屏上是一个 50×70 的空框（看着像坏控件），改 hover:none 时不显示，桌面 hover 预览不变。" },
    { ver: "3.5.257", note: "气味记忆卡单列拉长：玩法层左右各 24px 内边距，320 宽时 .sm-stage 只剩 258px，两张 130px 卡加 14px gap 是 274，放不下就退化成单列——六张卡把层撑到 1040px（视口 3.2 倍），每张只占 130px 宽、右侧大片空白，吸底的「确认」还压在末张卡文字上。窄屏下让 .sm-stage 占满宽度（gap 10px）、卡片 width:calc(50% - 5px) padding 10px，排成两列，层高 596px。" },
    { ver: "3.5.256", note: "关键词面板标题被挤断：汇总条原来用 space-between 排两个可收缩的 span，320×480 @130% 下左侧「✦ 收集进度」被右侧「关键词 0/11 · 合成 0/11 · 记忆 0 段」挤到只剩一两个字宽，断成「✦ 收」换行「集进度」，读起来像乱码。改为 flex-wrap：左标题 flex:0 0 auto + nowrap，右侧计数 flex:1 1 auto 可整体换到第二行并右对齐。桌面布局不变。" },
    { ver: "3.5.255", note: "存档槽窄屏不再竖排：320×480 @130% 下「1 快存档 — 空 — 存档 导入」一行塞不下，槽号 40px + 两个按钮把 .slot-info 挤到约 50px，21px 的中文标题只能一字一行，「快存档」竖成一列，「空槽位」同理，玩家认不出这是哪个槽。窄屏（max-width:480px）改 flex-wrap：操作按钮整行换到下方右对齐，信息区 flex-basis calc(100% - 56px) 独占其余宽度，标题恢复横排、槽号仍在左侧。桌面与大屏不变。" },
    { ver: "3.5.254", note: "矮屏标题页压缩：320×480 @130% 下原来首屏只露 4 个按钮（新游戏/读取存档/继续/设置？之后 CG 图鉴、关键词、流程图、统计、关于全在折叠外），玩家要找的入口要滚才知道有。矮屏（max-height:560px）收标题字号 84px→clamp(48,12vh,68)、留白 50px→18px、按钮内距与字号同步收；首屏可见按钮 4→7，横屏 844×390 同为 7，标题完整可见（top=16）。大屏 390×844 不受影响（媒体查询不命中）。" },
    { ver: "3.5.253", note: "长稳门禁 listener 基线校正：10 分钟 soak（3.5.252，320×480 4× CPU）四项里 listener 判红 +0.024/周期，查账发现是 0s 样本早于游戏初始化——首帧绑定 UI 让持久 listener 一次性 21→23，此后 600 秒一步未涨（diff 平台 42、heap +0.026MB/min、active observer 0）。把基线从 0s 改到稳态首样本（30s），与 heap/detached 同口径；初始化增量另记 `listenerInitGrowth` 只报告不判失败。门禁回归 8/8，旧数据复判转为 PASS。玩法与界面无改动。" },
    { ver: "3.5.252", note: "流程图与账号说明不再省略：非玩法面板扫描（320×480、844×390 @130%）发现两处真实读不清——①流程图 `.flow-node` 是 `nowrap + text-overflow:ellipsis`，130% 下每个节点只剩十几个字加「…」，41 个节点全部如此，而流程图的功能就是认出「这段是哪一幕」，截断等于失效；改为两行折行（`-webkit-line-clamp:2`，卡片尺寸不变，超出仍收在框内）。②设置页账号副标题「账号只在需要跨设备同步时使用，本地存档不受影响」在 320 宽被整行省略，而这句正是决定玩家敢不敢登录的说明；窄屏 `white-space:normal` 折行。其余八个面板（存档/读档/收件箱/朋友圈/关键词/CG/统计/历史）两视口零裁切。" },
    { ver: "3.5.251", note: "横屏矮屏同口径清扫：844×390 @130% 扫 97 个玩法，25 个有可交互元素在视口外——画布普遍 360~440 高（雨声/茶叶/影子/烛火/雾/风铃/沙漏/风筝/轨道/萤火/投瓶/涟漪/天体/风向标/水钟），滑杆因此掉到 395~492。上一版按名字枚举只覆盖了九个，改为 `[class$=\"-canvas\"] { max-height: min(200px, 46vh) }` 通配；另补三处：涂鸦画布（560×320 原尺寸铺开，`完成` 落 434~474）、触碰立绘（原比例撑到 1000px 高，热区「手」527~618，封顶 56vh）、星图盘（是 div 不是 canvas，280×280，改 44vh）。复扫 25 → 1/97，余下只有后日谈时间轴散文列表（可滚属正常）；320×480 同步复扫 1/97、字号越界 53→36 未新增。新增 1ar。" },
    { ver: "3.5.250", note: "矮屏画布封顶 + iOS 输入框 ≥16px：320×480 @130% 下把 97 个玩法全扫一遍，四个玩法的可操作元素落在首屏之外——指南针画布 82~542（高 460）、摆锤 82~482、星盘滑杆 471~487、天平筹码 479~593，画布本身就是要拖要点的操作区，滚一半反而看不到全貌。矮屏把「画布即操作区」的九类 canvas 加 `max-height:200px`（引擎按 `getBoundingClientRect` 重设分辨率，封顶后绘制自适应不拉伸），天平筹码、星盘滑杆、指南针全部进首屏。另修 iOS 老问题：自由书写信件 15px、收件箱自由回复 14px，iOS 聚焦会自动放大整页且不缩回，改 `calc(max(16px, … * var(--ui-scale,1)))`。新增 1ap/1aq。" },
    { ver: "3.5.249", note: "矮屏调音画布压到 180：`d9_tuning` 的画布固定 320 高，加上选弦栏/滑杆/确认，@130% 下整层 617px，滑块和「弹一下」落在 473~529——第一屏只露出 7px。吸底只能救最后一个容器，救不了中间的滑块，而滑块正是这个玩法的核心操作（选弦→拖张力→弹一下听音）。在 `@media (max-height:560px)` 里把 `.tn-canvas` 压到 180 高：canvas 只做可视化，交互全在选弦栏/滑块/按钮上；绘制按 `getBoundingClientRect` 重设分辨率，压矮不会拉伸变形。实测 320×480 @100% 与 @130%：层高 617→480 正好等于视口，滑块、弹一下、三根弦、确认全部首屏可见。1ao 用例同时扩到 tuning 与 lens 五个玩法。" },
    { ver: "3.5.248", note: "矮屏玩法主操作吸附底部：玩法层是 `overflow-y:auto` 的滚动容器，但 320×480 上多数玩法的内容比视口高 90~470px——指南针差 157px、马赛克差 179px、气味记忆差 477px——`确认/重置` 全落在首屏之外。玩家正在拖画面/滑滑杆，根本不会想到要往下滚，结果就是「这关不知道怎么结束」。本版沿用 `.touch-actions` 早就在用的做法（矮屏把主操作贴底），在 `@media (max-height:560px)` 里给 `[class$=\"-actions\"]` 加 `position:sticky; bottom:0`，配一条半透明渐变背景遮住从按钮下方穿过的画布。内容不溢出时 sticky 就是原位、不动排版。实测 320×480 @100% 与 @130%：指南针、日食、星盘、风车、马赛克、天体、水钟、气味记忆、调焦、投瓶、灯笼 11 个玩法按钮全部首屏可见且可点；tuning 的「弹一下」在 `.tn-list` 里（不是 -actions 容器），仍要滚动，单独记入待办。" },
    { ver: "3.5.247", note: "玩法层按钮与「解读文本」跟随界面字号：97 个玩法里每个都有自己的操作按钮（`确认`「重置」「就这色」「收光」「拨号」）和玩完后的解读文本，这两类在 `css/games.css` 里分两条线写死——桌面 14/15px，`@media (max-width:768px)` 再降到 13px，而手机才是主场景。界面字号 130% 时，说明栏已 16.9px、对白 22.1px，按钮文字与解读结论却还停在 13px：前者决定玩家敢不敢按，后者是玩完之后唯一要读的东西。本批把 `-actions button` / `-confirm` / `-reading-close` / `-reading-text` 共 167 处（含窄屏降级规则）改成 `calc(Npx * var(--ui-scale,1))`，100% 档数值不变。验证：抽测 `.bt-confirm`/`.la-confirm` 13→16.9px、`.ln-confirm` 14→18.2px，宽度 70→78/84→92，`scrollWidth > clientWidth` 为 0（无文字被裁）；逐玩法越界对照 @390×844 @130% 10→10、@320×480 @130% 53→53，与改动前逐条一致；全部玩法按钮 `cut=true` 计数为 0。另发现 `d9_lens` 在 320×480 下按钮本就在视口外（@100% 同样如此，属既有问题，本批未引入）。" },
    { ver: "3.5.246", note: "玩法层状态信息行跟随界面字号：97 个玩法节点里有一整类浮在画布上的胶囊标签——`.bt-info`「剩余 3 次」、`.ln-info`「焦距 42」、`.ec-info`「已定位 2/3」、`.ab-info`「三层刻度」、`.triage-progress`「已归位 4/7」——它们全是 13px 写死，而同一个浮层里的说明栏已经是 16.9px、对白 22.1px，等于把「还差几步」的读数留成最小字。本批把 `.xx-info` / `.xx-hint` / `.xx-progress` 共 59 处改成 `calc(Npx * var(--ui-scale,1))`，100% 档数值不变。为了避免「放大即错位」，用 `qa-results/tmp-gamesfont.mjs` 遍历全部 97 个玩法节点逐元素比对越界情况：@390×844 @130% 越界 10 处、@320×480 @130% 越界 53 处，与改动前逐条完全一致（都是既有的图形标签类问题，不是本批引入）；抽测 `.bt-info/.ln-info/.ab-info/.wm-info` 四类在 130% 下均 16.9px、最宽 313px 仍在视口内。" },
    { ver: "3.5.245", note: "结局屏小字与顶栏未读角标跟随界面字号：结局屏上「⟲ 第 N 次循环 · 关键词与记忆将被保留」13px、心动小结 14px 都是写死的内联样式——这两行是玩家决定「要不要重开一轮」的唯一提示（重开会保留什么），130% 下却比正文 22.1px 小一大截。顶栏未读角标 `#inbox-badge` 更极端：16px 高容器 + 10px 字号 + 16px 行高 + 8px 圆角全部写死，数字在 130% 下仍是 10px。现循环提示与心动小结改 calc(13px/14px * var(--ui-scale,1))；角标把容器高宽、内边距、圆角、字号、行高按同一比例放大（130% → 20.8px 高、13px 字、10.4px 圆角），避免只放大字号被容器切掉或只放大容器让数字显小。实测 390×844 与 320×480 @130%：循环提示 16.9px、心动小结 18.2px（100% 仍 13/14px）；390 宽结局屏 0 溢出，320×480 @130% 垂直溢出 3px（沿用 v3.5.235 的 safe center + overflow-y，可滚动看全，不裁首行）；角标 130% 下 25.2×20.8px、圆角 10.4px（100% 19.4×16px），相对按钮右上角偏移与 100% 一致。" },
    { ver: "3.5.244", note: "收件箱与朋友圈跟随界面字号：这两块是剧情文本的直接载体（信件的发件人/预览/时限、朋友圈正文与评论），130% 下却全部保持原值——发件人 14px、预览 12px、`.inbox-meta` 11px、`.inbox-tag` 10px（未读/已回/已过期）、朋友圈昵称 14px、时间 11px、正文 14px、操作条 13px、评论 12px；回信卡上的倒计时 13px 尤其要紧，它是玩家判断「还剩几秒」的唯一提示。现 10 处统一 calc(Npx * var(--ui-scale,1))，100% 档数值不变。实测 390×844 与 320×480 @130%：收件箱与朋友圈面板 0 横向溢出，字号按比例放大（14→18.2px、12→15.6px、11→14.3px、10→13px），`word-break` 与 `white-space:pre-wrap` 保持原有换行行为。" },
    { ver: "3.5.243", note: "关键词卡片、CG 查看器、关于页与设置里的账号区跟随界面字号：130% 下关键词卡「关键词 · 诗雨」/「尚未发现」仍是 12px、卡名 16px，CG 查看器标题 15px 与「上一张/下一张/关闭」14px，关于页「版本更新」折叠标题 12px、反馈说明 12px、「✉ 反馈建议 · 邮件直达」13px，设置里的账号区邮箱 11.5px、「已登录」徽章 10px、表单标签 12px、错误提示 12px 全部不动——这些全是玩家要读的字（关键词卡是什么、CG 叫什么、账号是谁的、出错了什么原因）。现统一 calc(Npx * var(--ui-scale,1))：CSS 22 处（关键词三类 + CG 三类 + 账号区 16 类）+ 关于页内联 7 处；100% 档数值不变。实测 390×844 与 320×480 @130%：关键词面板、CG 图鉴、设置账号区、关于页四处零横向溢出，字号按比例放大（如关键词卡标题 12→15.6px、账号邮箱 11.5→15px）。" },
    { ver: "3.5.242", note: "日期条与心跳条跟随界面字号：130% 下 #day-bar（≤480px 分支写死 11px）仍是 11px，心跳条压成一排徽章后的女主名 10px、心形 9px 也不动——而正文此时 22px；日期/时段是玩家判断「第几日·早中晚」（影响选项与结局）的唯一依据，「谁的好感」也是心跳条要传达的核心信息，等于把最该读的字留在最小号。现 .heart-row 13px、.heart-name 11/10px、.heart-hearts 11/9px 与 #day-bar 11px 全部改 calc(Npx * var(--ui-scale,1))；历史/回响筛选按钮与设置「清空」按钮（内联 style 未声明字号，走浏览器默认 13.3px）补 calc(13px * var(--ui-scale,1))。实测 320×480@130%：日期条 14.3px / 高 29 宽 149（两行、0 横向溢出），心跳条 13px + 心形 11.7px，三列各 92、总宽 310 不越界，日期条底 91 与心跳条顶 92 不重叠；100% 时数值与旧版一致（11/10/9）。" },
    { ver: "3.5.241", note: "整局试玩的「兜底」也留证：careful 画像整局 413 步里 45 个玩法真完成、39 个兜底（脚本没能在超时内完成该玩法），而兜底原本只 +1 计数，看不出是「脚本不会拖拽/滑动」还是「玩法真卡住」。现 playMinigame 返回失败时把当时的浮层名单（s.layerNames 拼接）记进 stats.fbLayers（最多 40 条，只记录不判红），[play] 汇总行后打印「兜底浮层（已收尾，最多列 40 个）」，原来只对快通画像打印的提示改为对全部画像生效。纯测试设施改动，产品玩法、剧本、判定与样式零改动。" },
    { ver: "3.5.240", note: "桌面窗口「不高不矮」时玩法底部按钮点不到：「浮层可滚」只写在 @media (max-height:600px) 里（v3.5.193/194/196 的窄高屏遗产）。1366×768 笔记本去掉浏览器 UI 后视口约 620、Windows 125% 缩放同理——jigsaw 层内容 651px（确认 t=653/b=695 整块在屏外）、flag 638、weave/mirror 630，而 overflow-y 仍是 visible，鼠标滚轮与触摸都滚不动，玩家只能点「跳过这个玩法」，等于这个玩法永远做不完。现由 gamekit createShell 实测层内容高度，溢出 >2px 且 overflow-y 仍 visible 时补内联滚动与顶对齐（flex 居中在溢出时会把顶部一起切掉），溢出消失即撤掉；并随 resize/orientationchange 与层内子节点增删重测（节流 60ms + rAF）。1440×900 / 1024×768 实测 0 个玩法层触发，窄高屏 CSS 分支不受影响。" },
    { ver: "3.5.239", note: "玩法说明栏接中文避头尾禁则：v3.5.219 的 kinsokuText 只用在对白（打字机/历史），说明栏还是 escapeHtml 原样输出——320×480 @130% 下 180 条说明里有 1 条破折号落行首（doodle 目标「随便画，画完点「完成」——它会读你的情绪。」）。现在 engine 把 kinsokuText 导出到 window.__sakuraKinsokuText，gamekit 渲染 gh-row 时取用，取不到退回原文；实测四档（320/390 × 100%/130%）行首违规 0。" },
    { ver: "3.5.238", note: "玩法浮层转屏后保留阅读位置：320×480 下把 wall 卡滚到 50%，切到 844×390 后卡片可滚高度从 778 掉到 354，scrollTop 被夹到 354 = 100%，玩家在横屏看到的是卡片底部「确认张贴」，容易误点提交；转回竖屏又停在 46%。现在 createShell 在捕获阶段按比例记录层内每个滚动容器的位置，resize / orientationchange 后等两帧按比例还原（偏差 ≤2% 或 ≤4px 不动，不和浏览器原生滚动锚定打架）。实测 wall 卡 50% → 横屏 50% → 回竖屏 50%。" },
    { ver: "3.5.237", note: "两块：①CG 图鉴 / 数据统计 / 流程图 / 结局图鉴内部字号跟随「界面字号」——.cg-title 14 / .cg-heroine 11 / 锁定占位 28 / .flow-group-title 15 / .flow-node 12，以及 panels.js 34 处内联 font-size（统计八行标签与数值、图鉴进度条、收集率），130% 下原来一动不动；②修「数据统计分母恒 0、流程图整页空白」——panels.js 闭包里的 SCRIPT 是 main bundle 里 `Object.create(null)` 的空占位，剧本由 story.bundle.js 懒加载后经 window.__setSakuraScript() 换的是 main 里的变量与 window.SCRIPT，C.SCRIPT 仍指空壳：统计显示「剧情进度 2 / 0」、流程图 8 个分组节点全渲染成空串（玩家完全看不到自己走过哪条线）。现改为每次渲染 getScript() 重取 window.SCRIPT，实测 2 / 637、流程图 66 个节点；320/390 两档 130% 实测五个面板零横向溢出、卡片不越出面板。" },
    { ver: "3.5.236", note: "教程层在矮屏 + 大字号下不再卡死：首次进入的欢迎层原为 flex 普通 center、overflow:visible，320×480 @130% 实测教程卡高 612px > 视口 480px——顶部被切 66px（标题看不见），「开始故事」按钮整块落到屏外，而层不可滚，新玩家第一屏直接点不动、进不了游戏。现层改 align/justify: safe center（溢出退化为 start）+ overflow-y:auto，卡片 max-height:calc(90vh - 8px) 并内部可滚，「开始故事」改 sticky 吸底（带顶部投影提示还有内容），320/390 两档 ×100%/130% 四组实测卡片不越界、按钮在屏内且可点、点击后层正常移除。" },
    { ver: "3.5.235", note: "结局屏在矮屏 + 大字号下不再被裁：.screen 是 flex 居中，内容高于视口时普通 center 会把首尾同时切掉——320×480 @130% 实测 .ending-content 高 497px > 视口 480px、box top=-9px，「GOOD ENDING」类型标签顶部被裁掉一截，玩家看到的第一行是残缺的。现把结局屏 justify/align 改成 safe center（溢出时自动退化为 start）并给容器 overflow-y:auto，溢出时从顶部开始滚动；另给矮屏（高≤560px）/窄屏（宽≤340px）把 .ending-content 留白从 40px 收到 24/16px、标题字距与标题/正文下间距一并收窄，让 320 小屏放大字号也能一屏尽量放下。" },
    { ver: "3.5.234", note: "历史 / 设置 / 面板正文跟随「界面字号」：历史条目（说话人 13px、正文 15px）、设置面板（行标签 16 / 下拉 14 / 音效试听 13）、以及 #overlay-body 的默认正文（关键词条目、CG 说明、统计说明）在 130% 下全部不动。现统一 calc(Npx * var(--ui-scale, 1))；各面板内仍有写死的局部字号，后续按面板逐个处理，本轮先把「高频三块」补齐。" },
    { ver: "3.5.233", note: "全局必读界面跟随「界面字号」：结局屏（类型 14px / 标题 42px / 正文 17px / 按钮 15px）、首次教程层（标题 22 / 列表 15 / kbd 13 / 确定 16）、存档槽（标题 16 / 副信息 12 / 槽内按钮 12）原来全部写死。130% 下对白 22.1px，而结局正文仍 17px——结局屏是每次通关都要读的长文、教程是新玩家第一屏，读不清等于没有。现统一 calc(Npx * var(--ui-scale, 1))；320 窄屏放大后由 .ending-content / .overlay-body / .tutorial-card 自身滚动与换行兜底。" },
    { ver: "3.5.232", note: "玩法内「玩家必读」小字跟随「界面字号」：气味记忆卡描述、灯笼「目标顺序」、折纸/拼图/香水动作说明、时光胶囊计数、后日谈四个玩法卡面下方上下文（timeline/triage/wall/proofread 的 <small>）共 12 处原写死 11~12px——130% 下对白 22.1px、玩法说明栏 16px，而「焦糖似的，发苦」这种判断依据仍是 11px，等于把玩法线索藏起来。现统一改 calc(11~13px * var(--ui-scale, 1))。图形内标注（SVG 坐标轴、星图星名、光绘绝对定位标签）放大后会影响图形对齐，单列评估本轮不动。" },
  { ver: "3.5.231", note: "回声（echo）两块真问题：①门槛——d3_evening 声明 echo 引用「敢」，产出点只有图书馆涂鸦「用力」分支，旧代码只判 node.echo 就无条件弹，没走过那条分支的玩家半夜也会看到「你曾经说过：敢」，被迫在三个回应里选一个自己没做过的，还写进回响记录；现在先查 Saves.isEchoSaved(echo.id)（前序节点 echoSave 落盘），没产出就按普通节点推进到 next，快进模式也当纯文本连跳。②样式位置——回声层、气味闪回层、时光胶囊投递层这三块剧情浮层的规则原来写在 css/games.css，而 games.css 自 v3.4.82 起是「进玩法才按需加载」，没进过玩法的会话（读档直接回到该节点、刷新恢复）拿到的是 static 的裸块，被 .bg-scene（absolute+z-index:1）整块压住，回声选项点不动、节点卡死；现在三块规则迁到首屏的 style.css（连同窄屏覆盖），并给触屏回声/闪回选项补 min-height:40px。defects 增 1z：未产出无回声层且可推进、产出后弹层且选项可点、层为 absolute。" },
    { ver: "3.5.230", note: "两个玩法整块点不动：①「你为什么不回信？」（silenceChoice）这一层从来没有自己的层规则——.silenceChoice-layer 是 static、无 z-index，背景 .bg-scene 却是 absolute+z-index:1，两个选项被背景整块压住，任何分辨率都点不动，玩家只能等 8 秒倒计时走默认「沉默」分支；现在给层补 position:absolute/inset:0/z-index:38，计时环 pointer-events:none，选项 z-index:2。②触觉玩法（touch）立绘是整身竖图（99px 宽约 321px 高），.touch-stage 原写死 60vh 且带 max-height，图片比框高就上下溢出：热区百分比跟着框漂到屏外、「（你收回手。）」被图片盖住或被挤出视口（实测按钮中心命中 IMG）；现在框随图走（height:auto、去 max-height）、退出键 sticky 吸底、层可滚，矮屏（≤560px）另给顶部 52px 让开说明胶囊，避免「头」热区被胶囊压住。defects 增 1x/1y，四档实测选项/热区/退出均能点。" },
  { ver: "3.5.229", note: "玩法说明模态卡片转屏后不再掉回左上角：.gh-modal 的 left/right/top 50%/max-height 原先整块写在 @media(max-width:480px) 内，320 首次弹出后转屏到 844×390 时媒体查询失效，卡片变成左上角 322px 小卡、而 .gh-scrim 仍盖满全屏，看起来像灰幕上浮着一个小框。现在把 .gh-modal 定位提到媒体查询外（所有宽度都居中），窄屏才有的胶囊样式仍留在媒体查询内；是否走模态仍由 attachHelpBar 建栏时按 matchMedia 决定。defects 增 1w：竖→横→竖三次测量卡片都居中在视口内、遮罩尺寸等于视口、跳过键始终在屏内。" },
  { ver: "3.5.228", note: "选项与说话人名牌跟随「界面字号」：.choice-btn 写死 19px（窄屏媒体查询再覆盖 17px）、#speaker 写死 18px，而设置里的 --ui-scale 只作用于对白——130% 下正文 22.1px、四个选项 17px、名牌 18px，同一屏两套字号。现在两处改为 calc(Npx * var(--ui-scale, 1))（含窄屏覆盖那处），320/390 实测 1.3 下选项 22.1px、名牌 23.4px，选项块无裁字、容器溢出时仍可滚。" },
  { ver: "3.5.227", note: "玩法说明栏字号跟随「界面字号」：.game-help-bar 原来写死 font-size 12px、跳过键 11.5px、图标与开关 11px，而「设置 → 界面字号」只把 --ui-scale 用到对白，130% 下说明栏一动不动——读不了小字的玩家最需要放大的恰恰是这段玩法说明（88 个玩法共用）。现在四处全部改成 calc(Npx * var(--ui-scale, 1))，窄屏模态卡片同样跟随（max-height 仍 74vh，超出走内部滚动，跳过键可滚到）。desktop 布局不变。" },
  { ver: "3.5.226", note: "窄屏首次玩法说明改成显式模态：原来 .game-help-bar 是一张 250×230 的浮卡贴左上角，320×480 下占 37% 屏、盖住横轴/纵轴标签，手指点在这片区域等于点空（spectrum 拖动平面左上三分之一是死区），玩家以为玩法点不动。现在 ≤480px 且首次遇到该玩法时挂 .gh-scrim 遮罩 + 居中卡片（max-height 74vh，内部可滚），按钮文案改为「知道了」，点按钮或遮罩收起；收起后收成一行胶囊（怎么玩 / 展开 / 跳过），容器 pointer-events:none、只有按钮吃触摸，其余触摸穿透到玩法区；cleanup 时遮罩随说明栏一起撤，不会残留挡玩法。desktop（>480px）行为不变。" },
  { ver: "3.5.225", note: "展开「⋯」抽屉时连日期条一起收起：原来只收了心条，320×480 下抽屉铺到三行 160px，半透明面板底下压着「第 N 日 · 上午」，字透出来像一块糊掉的脏东西（390/844 档心条与日期条同样被压）。现在 `#top-bar.expanded ~ #day-bar` 与心条同规则一并淡出。另一个更烦人的：返回标题、进结局屏、开新局都没有清 `expanded`，玩家点过「⋯」再回标题开新档，一进游戏顶栏就是展开的多行抽屉（实测 barH 160 vs 折叠 60），现在返回标题/结局屏/新局三处都清掉。defects 增 1s。" },
  { ver: "3.5.224", note: "玩法浮层打开时顶栏真的让位：原先隐藏顶栏只靠 CSS `#game:has(> .game-layer)`，在不支持 :has() 的浏览器（Safari <15.4 / Firefox <121，实测 CSS.supports 对 selector(:has(*)) 返回 false）里，顶栏仍是 opacity 1、pointer-events auto，会盖在玩法说明和「跳过这个玩法」上面点不动。现在 GameKit 建层时给 body 挂 game-layer-open、最后一层离场时撤掉；CSS 拆成两条独立规则（选择器列表里只要有一个无效，整条规则就会失效，合并写法在旧引擎下会把降级一起作废）。defects 增 1r：层打开时顶栏 opacity 0 且不可点、删掉 :has 规则后仍隐藏、跳过离场后恢复。" },
  { ver: "3.5.223", note: "手机顶上「⋯」展开后按钮不再缩成一团：窄屏（≤480px）顶栏原本禁止换行，点「⋯」展开 14 个按钮时只能横向硬压——每颗被压到 21×21px（正常是 44×44），最左边的「收件箱」直接跑出屏幕左边，看不见也点不到，「朋友圈」被裁掉一半。现在展开态允许换行、按钮固定 44×44，14 颗按钮分成三行全部落在屏幕内，面板自带深色底（不会和立绘糊在一起），收起「⋯」后恢复原来一行。" },
  { ver: "3.5.222", note: "转屏不再把阅读位置往回甩：上一版修好了右下角的翻页提示，但正文本身还是按像素停在原处——在竖屏读到一半（比如滚到 63%）把手机横过来，横屏内容短、浏览器把你顶到最底；再转回竖屏，位置只剩 32%，等于被往回拉了半屏，得重新找刚才读到哪。现在按「已读比例」记位置：转屏或拖动窗口后按同样的比例还原（仍贴底就仍贴底），手机键盘弹出只改高度、不会动阅读位置；打字进行中交给逐字跟随，不做二次调整。" },
  { ver: "3.5.221", note: "转屏后不再误以为读完了：在手机上竖屏读一段长对白读到一半（比如第 4 页 / 共 6 页），把手机横过来再转回竖屏，右下角的「▼ 下翻 4/6」会变成光秃秃一个「▼」，看起来像是到底了；其实正文重新按竖屏排版后又变成了 6 页，还有三屏没读，点一下会意外地继续翻页。现在转屏或改变窗口大小后都会重新算一次翻页提示，页数会跟着排版一起更新。" },
  { ver: "3.5.220", note: "标题页不再「骗」人点继续游戏：第一次进入游戏时还没有任何存档，但「继续游戏」按钮和「开始新游戏」看起来一模一样亮，很多玩家先点它，只得到一句「没有可继续的存档」。现在没有存档时它会变成半透明虚线样式，长按/悬停能看到「还没有存档——先开始新游戏」的说明；一旦自动存档或快存出现，样式立即恢复。按钮本身仍可点，点了照旧提示，键盘和读屏的操作方式没有变化。" },
  { ver: "3.5.219", note: "标点不再掉到行首：手机窄屏上正文换行时，「——」这类破折号有时会孤零零跑到下一行开头（比如「信」。这两样 / ——一样要你），读起来像被拦腰截断。这是浏览器中文禁则对全角破折号不生效导致的，纯改样式拦不住。现在在渲染正文与历史文本时，把不允许出现在行首的标点与前一个字「粘」在一起，破折号、省略号、句号、问号、右引号、右括号都不会再落到行首；正文内容本身没有改动，出现分支选项判定的文本完全一致。" },
  { ver: "3.5.218", note: "手机写信不再被键盘盖住：四个自由回信节点（给学姐的信、真结局那封、两封尾声回信）的手机键盘一弹出，就会盖住输入框和「✉ 寄出」，320×480 与 844×390 上尤其明显——玩家得先手动收起键盘才能寄出。现在按可视视口算出键盘占高，弹起时把信件界面整体上移并同步压缩（收起「—— 回信 ——」小标题、输入框收到 56px），保证输入框与寄出键都留在键盘上方；寄出或离开信件时立即恢复原样，不会在后续页面底部留一块空白。" },
  { ver: "3.5.217", note: "班主任有立绘了：序章转学生介绍（prologue_10）与运动会、学园祭两次班级公告（common_day3_morning、common_day4_morning）里她开口说话，但此前一直没有立绘素材，玩家看到「班主任：……」却是一片空的立绘位。现在补上全身立绘（深橄榄西装外套、盘发、细金属框眼镜），并按其余五张的头身比裁到膝上，同框时不会再明显「小一圈」；位图加载失败时回退内联 SVG，离线也不会空。" },
  { ver: "3.5.216", note: "全量白屏巡逻：把全部 637 个节点逐个渲染一遍（320×480 与 844×390 两档），检查正文空白、立绘缺失、对话框越界、脚本报错与资源 404，本版起纳入日常测试入口，改动剧情或样式后能第一时间发现「某条线进去是空白页」。配负向自检防止断言空转——隐藏立绘图层、撑爆对话框、注入报错三类故障必须都被抓出来。过程中自检抓出一条假通过：原先只检查页面里有没有立绘元素，立绘被样式隐藏也算通过，现已改为按实际占位判定，并额外确认淡入动画结束后立绘真的显出来。" },
  { ver: "3.5.215", note: "写作·诗意玩法打错字没有任何反馈：CSS 里 .mg-poem .err（#ff8aa0 + mg-shake 抖动）早就定义，但 render() 只产出 done / todo 两种 span，err 永远不出现——玩家把第 4 个字打错，界面上正确前缀停在 3、屏幕毫无变化，看起来像输入框失灵。现在按「typed 比正确前缀更长」判定错字位置，把那一个字标红加粗并抖动，分数行同步写「已正确 3 / 7 字 · 第 4 字打错了」（320 下不折行）；输入框聚焦后 scrollIntoView 到可视区中间，避免手机软键盘弹出把输入框顶出屏幕。defects e2e 增 1k 三档（部分输入计分 / 错字标红在正确位置 / 打全自动进 d4_shiyu_collage）。" },
  { ver: "3.5.214", note: "迷你玩法「跑步·节奏」在手机上没法玩：只监听 keydown 的 ArrowLeft/ArrowRight，箭头按钮上没有任何 click/touch 监听，三视口实测点 240×120 的箭头区 combo 恒为 0，手机玩家只能点「跳过这个玩法」或等 10 秒超时——影响 d3_xiazhi_minigame、xz_minigame、xz_after_minigame 三个节点。现在补左右两个大按钮（111×96 / 143×96 / 200×96，min-height 96px，该按的一侧描边高亮，点错立刻清零并闪红 180ms，键盘方向键照旧可用）。顺带修同批可见问题：跳过键原绝对定位压标题（320 压 126×15、844 压 100×24）→ 移到 stage 顶部一行并补 min-height 40px；combo 在 320 折两行 → nowrap；涂色玩法 844×390 整块 419px 溢出 29px → 矮屏收行距/色块 62px，实测 352px 在屏内；62px 框里「隐藏目标 2」撑出框外 → 允许换行；错按后 combo 变量清零但界面 180ms 内仍显示旧连击 → 立即重绘。defects e2e 增 1j 三档（三玩法×三视口不溢出 + 触屏三条路径）。" },
  { ver: "3.5.213", note: "长段落读了几页看不见、提示条还压字：320×480 上 145 个长节点需要翻页，25 个要 4 页以上（最深 6 页），底部提示一直只是「▼ 下翻」，玩家不知道还要点几次、也不知道读到第几页；同时这条提示（bottom:12 / 14px 字）在 320×480 压住正文最后一行 18×20px（「▼ 下翻」正好盖掉两个汉字），844×390 也有 6 个节点重叠 2–7px。现在溢出时显示「▼ 下翻 2/6」（总页数按 0.82 屏步长推算、当前页按已滚距离换算，翻到最后一页恢复「▼」）；提示条压扁下移到底部 padding 安全区（桌面 10px/13px、窄屏 4px/12px、矮屏 6px/12px 且 padding-bottom 24→30），三视口重新量「提示 ∩ 末行」为 0。defects e2e 增 1i 三档断言。" },
  { ver: "3.5.212", note: "三人同框中间角色被盖住：320×480 下每个立绘 60% 宽（192px），站位 4% / 31% / 96%，右角色从 x115 起压住中间角色 176px——d4_noon_2、true_7、true_break_6、afterword_three 四个节点实测中间角色（夏织）只剩一条头发，脸完全看不见。现在引擎把同框人数写到 #char-layer 的 data-count，窄屏三人场景改 50% 宽、左右贴边（0/98%）、中间 27%：320 下三人脸心间距 86/74px、390 下 105/90px，三个人的脸都完整露出；两人场景与桌面/横屏规则不动。defects e2e 增 1h 两档断言。" },
  { ver: "3.5.211", note: "正文滑到底还提示「▼ 下翻」：v3.5.210 的提示只在打字结束和点击翻页时刷新，玩家用手指/滚轮把正文滑到底后提示仍写着「下翻」，点下去却直接跳句，文字与行为打架；现正文 scroll 事件同步提示（到底显示「▼」）。同时补桌面端翻页键：PageDown / ↓ 前翻一页、PageUp / ↑ 回翻一页，翻页键不推进节点，空格/回车仍是「翻到底再推进」。defects e2e 增 1g（手滑到底提示变「▼」、PageDown 翻页且节点不变、ArrowUp 回翻）。" },
  { ver: "3.5.210", note: "长对白只能看最后一段：320×480 正文上限 42vh（约 202px），最长节点 sy_13_good_2（417 字）正文 767px；打字时「贴底自动跟随」把开头滚出视野，打完视口停在文末，玩家第一下点击直接 gotoNode(next)——前面 500 多 px 文字一辈子读不到。改为「先翻页再推进」：打字结束若已滚动先回文首；点击/空格/回车/自动播放时只要下面还有文字就先翻约 0.82 屏，翻到底才推进，溢出时底部提示从「▼」变「▼ 下翻」。实测 320×480 该节点 4 次翻页（166/332/498/664→767）后才进 sy_14_good；390×844 同样生效。defects e2e 增 1f 两档断言。" },
  { ver: "3.5.209", note: "心条压住立绘的脸：320×480 上 #heart-bar 是 160×80 的竖卡（三行名字+进度条），落在 x152–312 / y58–138，双立绘节点 d2_noon_2 右侧角色五官整块被半透明面板盖住。改为窄屏/矮屏「一排小徽章」——flex-direction:row、去掉进度条、名字与心形字号降到 10/9px，面板 247×25；窄屏再下移到日期条下方（top 92），同时把窄屏立绘高度 88%→70%（头顶从 y≈58 落到 ≈143）、横屏 88%→76%（46→93）。三视口实测心条与立绘头部区交集均为 0px²，角色不再缩到看不清。defects e2e 增 1e 三档断言。" },
  { ver: "3.5.208", note: "自动播放不看句子长短：原来固定等设置里的 autoDelay（默认 1200ms）就跳下一句。320×480 实测最长节点 sy_13_good_2（417 字）正文可视 100px、溢出 767px 需要滚动，打字 12.9s 结束后只停 1.2s 就跳走，底部整段玩家根本没机会读到。改为「基础延迟 + 字数×55ms（约 18 字/秒）」：417 字停留 24.1s（实测），40 字短句约 3.4s；设置项同步改名「自动模式基础延迟」，仍可整体调快调慢。defects e2e 增 1d，锁公式并真实点按钮量停留。" },
  { ver: "3.5.207", note: "横屏选项被切：844×390 的 day2_choice 有 4 个可见选项，矮屏规则只给 #choices 留了顶栏 padding，18px 间距 + 18px 内边距把内容撑到 441px——第 4 项「天台透气」bottom=425 只露 35px，必须滚动才点得到。矮屏下 gap 18→10、按钮内边距 18/32→14/26、提示语 20→18px，实测四项 bottom=371 全部在屏内且中心命中；320×480 同步复扫 24 个选项节点 0 异常。defects e2e 增 1c 两档断言。" },
  { ver: "3.5.206", note: "线索气泡「✕ 收起」只有 22px 高：正文 12px 单行撑开，气泡本身还盖着半个屏幕，手机上既难点也点不准。裁切/出屏 v3.5.205 已修，但触点尺寸一直没人量。改为 .clue-close 类 + 窄屏/触控下 min-height:40px，并把 showClueTip 暴露到 window.__game 供 e2e 直接量；320×480 与 390×844 实测 40px、中心命中、气泡四边不出屏。defects e2e 增 1b 两条断言。" },
  { ver: "3.5.205", note: "环境线索气泡跑出屏幕：.clue-tip 固定 max-width:320px，锚点靠右时反手翻到左边后没有再夹紧——prologue_8 两颗热点在 320×480 实测气泡 left=-130 / -270（几乎整块在屏外，点了线索只看到空白），390×844 也是 -86 / -258。改为 max-width:min(320px,86vw) 并把 left 夹在 [10, 游戏宽-气泡宽-10]。实测三档四边都在视口内、收起可点。e2e 增第 6 条线索气泡断言。" },
  { ver: "3.5.204", note: "收件箱里回不了信：从顶栏 📩 打开收件箱后点消息，回信卡挂在 #inbox-reply-layer（z-index 40），而收件箱面板 #overlay 的 z-index 是 50 且没关——卡被整片盖住，「✉ 寄出」实测点击超时、手机截图上肉眼都看不见，限时消息只能白白超时。改为先 closeOverlay() 再挂卡；回信层原来固定 padding 40px + 垂直居中不可滚，320×480 卡高 525px 顶到 -22、844×390 顶到 -17 → 窄屏 padding clamp(12px,3vw,40px)、可纵向滚动、卡片 margin:auto 居中不够时贴顶。e2e 增第 5 条收件箱回信断言；顺带修 e2e 每档白等 5~10 分钟到 timeout 的挂死（5 个 Chromium 只关了最后一个 + server.close 先于 closeAllConnections）。" },
  { ver: "3.5.203", note: "梦境层（dream_night_1 等）场景圆按屏宽互压：180×180 的圆靠写死百分比摆位，320 宽下左上两张重叠 16×130，「30%/62%」与「50%/82%」两张几乎完全重合（130×130，其中一张点不到，中心点命中的是另一张的图标）；844×390 下 82% 那张有 36px 掉出视口。改为 .dream-grid 网格（按可用宽度排 2~3 列、卡片 min(180px,38vw)、gap 自适应），场景卡加 max-height 86vh + 内部滚动，「合上」不再被顶出屏外；梦境「✕ 醒来」「合上」37px→40px 触控底线。e2e 增第 4 条梦境层断言。" },
  { ver: "3.5.202", note: "信件与自由回信面板在矮屏排版崩：标题/副标题/输入框原来写死绝对定位（14%/20%/26%），844×390 下副标题压到标题落款上（重叠 8px）、标题整行被顶栏遮 23px（顶栏 60px 高、#choices z=15 更低），输入框只能靠屏高百分比找位置 → 全部改正常流，由 #choices 的 safe center + 纵向滚动兜住；矮屏（≤600px 高）给 #choices 留 64px 顶栏避让；输入框高度 140px → clamp(96px,26vh,140px)。实测四类屏标题/副标题间隙 ≥18px、输入框与「✉ 寄出」全在视口内且中心点命中自身。" },
  { ver: "3.5.201", note: "矮屏/横屏看不到游戏标题：标题画面 flex 居中把 601px 高的内容顶成负坐标（320×480 标题 top=-121、844×390 -220，scrollTop 不能为负）→ 改 safe center + 可纵向滚动，标题回到 top=16、9 个按钮滚到底可点。" },
  { ver: "3.5.200", note: "手机上长对白读不全：正文上限 30vh 太紧（390×844 下 120 字就要 226px，595 个有文本节点里 27 个被迫滚动）→ 放宽到 42vh（框 52vh），滚动节点 27→6；矮屏横屏（≤600px 高）单独一份上限（框 56vh / 正文 42vh / 18px），心条与对话框不再重叠；打字机加「贴底自动跟随」。" },
  { ver: "3.5.199", note: "窄屏顶部日期条被 6 个 44px 顶栏按钮压住（320px 重叠 44×25、390px 32px，日期读不全）→ ≤480px 日期条下移到按钮行下方；选项提示语原绝对定位压住第一个选项致点不动 → 改为正常流首项；玩法浮层期间收起看着能点其实点不到的顶栏；playtest 支持 PLAY_VIEWPORT 手机视口。" },
  { ver: "3.5.198", note: "菜单浮层触控放大：关闭键 32×32→40×40、存档槽/历史按钮≥40 高、设置滑杆 16→40 高（手机可点）" },
    { ver: "3.5.197", note: "横屏（844×390）暴露 27 个玩法浮层底部按钮在屏外：窄高屏规则原先按类名逐个枚举，漏了只在横屏露出的层；改为按 gamekit 统一加上的 .game-layer 一族处理。触控最小尺寸改按 pointer:coarse 判断（横屏宽 844px 也生效），说明栏折叠键 26×16 放大到 40×40。" },
    { ver: "3.5.196", note: "手机上触控目标过小与文本被裁：锁盘方向键仅 32×24、浮层按钮普遍 35~38px 高，窄屏统一 40px 最小触点；后日谈「第 372 日 · 夜晚」被 38vw 单行省略，改两行显示。overflow e2e 同步加这两条断言。" },
    { ver: "3.5.195", note: "把「末按钮滚到底必须在视口内」做成硬契约（overflow e2e 支持 VIEWPORT=320x480），并借此揪出 scentmem 与后日谈整套 postcard/timeline/triage/wall/proofread 六个浮层在窄高屏完全不可点（最高 1472px）；卡片结构改为卡片自身滚动。" },
    { ver: "3.5.194", note: "窄高屏（320×480）下 19 个玩法浮层内容高 484~558px 溢出视口且不可滚动，底部按钮点不到；max-height:600px 时统一顶对齐+可纵向滚动，复扫 0 缺陷。" },
    { ver: "3.5.193", note: "窄高屏（320×480）下占卜浮层内容高约 798px 且 overflow visible，抽牌堆与「解读」按钮落到视口外手指点不到；max-height:600px 时改为顶对齐+可纵向滚动并压缩牌位，实测可抽三张并解读。" },
    { ver: "3.5.192", note: "学姐线 route_senior_1 的 loopText 第二行原为半句「这次，你没有去、引号未闭合，二周目会看到断掉的台词；补全为「…她们那边。」并加契约锁剧本每行「」成对。" },
    { ver: "3.5.191", note: "假站点断连可只挑路径（FAKE_DROP_FIRST_PATHS）：全路径断连每次 curl 等一轮超时把回归拖到 78s，改为只断 /VERSION 与 engine，仍验证 000 被重试吸收，再把第 3 段响应头重试等待并入 GAYME_HEADERS_SLEEP（默认 4s），整轮 56s。仅工具与测试，玩法零改动。" },
    { ver: "3.5.190", note: "假站点加 FAKE_EMPTY_ALWAYS（200 空体永不恢复）与 FAKE_DROP_FIRST（每条路径首次断连），离线回归 12 条断言：空体必判失败、000 必被重试吸收；重试间隔支持 GAYME_RETRY_SLEEP/GAYME_VERIFY_SLEEP 覆盖（默认 3s/5s 不变），回归 181s→78s。仅工具与测试，玩法零改动。" },
    { ver: "3.5.189", note: "假站点补抖动（FAKE_DROP_EVERY，每 N 个请求断连得 000）与离线两模式，离线回归扩到 10 条断言：抖动下仍 0 失败、离线必须退出码 1；负例 attempts=1 时抖出 5 条失败，证明断言有效。仅工具与测试，玩法零改动。" },
    { ver: "3.5.188", note: "假站点 harness 入库：tools/test-fixtures/fake_site.py（只放行首页/VERSION/health/js/css/sw，源码与文档一律 404）+ run_verify_offline.sh 断言退出码、0 失败、4b 五产物、404 判读、known 明细，npm run test:verify-release 即可跑；负例实测能抓回归。仅工具与测试，玩法零改动。" },
    { ver: "3.5.187", note: "发版自检汇总处新增「已知告警明细」：known 的落点每轮都在换（v3.5.185 是 /文档索引.md，v3.5.186 是 /.github/workflows/test.yml），只打条数看不出哪条在抖；现在逐条 K1/K2… 列出，跨轮比对入口质量有据可依。仅工具与测试，玩法零改动。" },
    { ver: "3.5.186", note: "发版自检取数容错提高：入口层实测丢约一半连接（连发 /VERSION 得 200,200,000,000,200），原 3 次尝试在 20 条请求下每轮固定 1–2 条假失败；get 改默认 4 次尝试（GAYME_FETCH_ATTEMPTS 可覆盖）、单次超时 12s，首轮完整跑出 24 通过 / 0 失败 / 2 known（线上 v3.5.185）。仅工具与测试，玩法零改动。" },
    { ver: "3.5.185", note: "发版自检第 5 段口径修正：站点在线（/VERSION 200）时，敏感路径命中入口层 000 记 WARN(known) 而不算失败；站点离线时仍判失败，404 直接通过，其它状态码判为目录泄露。此前每轮固定留 2 条 000 假失败（/tests/static.test.mjs、/tools/box_cron_deploy.sh，手工 HEAD 均 404）。仅工具与测试，玩法零改动。" },
    { ver: "3.5.184", note: "发版自检时长收口：404 检查用的 head_code 从「3 次 × 15s」改为「2 次 × 8s、间隔 2s」——v3.5.183 两次跑都在第 5 段被 timeout（290s）截断，其余段落已全绿。改后整轮可在 5 分钟内跑完并给出汇总（本次 23 通过 / 2 失败，两条失败均为入口层 000，手工 HEAD 复核均返回 404）。仅工具，玩法零改动。" },
    { ver: "3.5.183", note: "发版自检工具补齐：tools/verify_release.sh 新增 4b 段「产物逐字节核对」——main/engine/post/style/sw 五个产物要求 200 + 非空 + cmp 0 且打印两侧字节数；get/head_code/headers_of 三个取数函数对入口层 000/空状态码重试 3 次（间隔 4s），避免单次抖动被误判失败。仅工具与测试，玩法零改动。" },
    { ver: "3.5.182", note: "索引契约扩到「经验/」：根目录 16 篇经验文件里 3 篇（内存泄漏与 IntersectionObserver / 账号与云存档 / Fallback 镜像发布）从未被 文档索引.md 收录，本轮补齐，并在同一条契约加经验段——经验/ 每个 .md 都要以真实链接进索引、索引里的经验链接不得断链（负例实测会红）。仅测试与文档，玩法零改动。" },
    { ver: "3.5.181", note: "docs/ 下的文档必须进文档索引：2026-12-11 前后几轮写完进度/待办/测试文档后没回填索引，409 验证与部署待办两篇也漏收；现补齐 10 篇，并新增契约锁「docs 顶层每个 .md 都要以真实链接出现在 文档索引.md」且索引/README 的 docs 链接不得断链。仅测试与文档，玩法零改动。" },
    { ver: "3.5.180", note: "把 1,639 行 / 22 条用例的 lazy-csp.e2e.mjs 拆成共享 harness + 4 个分区用例文件（load / gap / hedge / gamekit）+ 17 行入口 runner，旧命令 node tests/browser/lazy-csp.e2e.mjs 与 --test-name-pattern 单跑方式不变，也可直接单跑各分区文件；新增第 59 条契约（合并读源码并锁 22 条用例不丢）；仅测试脚本、头注与版本号，玩法规则、剧本、判定与样式零改动" },
    { ver: "3.5.179", note: "同一 kind 的玩法浮层还挂着时，重复调用 createShell 不再叠出两层：之前旧层要等自己的 cleanup 才停计时器、移说明栏并注销生命周期，上游重复调用（或旧层没走清理）会出现两个同 id 的 .game-layer 叠在一起、生命周期计数多一份；现 createShell 开头先找同 kind 旧层并调用它挂载的幂等 cleanup（__gkCleanup）收掉再建新层，留一条 console.warn 便于排查，旧层迟到的 finish()/cleanup() 因 cleaned 守卫全部无效；正常路径上游不重复调用、行为不变；新增 lazy-csp 第 22 条回归用例与第 58 条契约；玩法规则、剧本、判定与样式不变" },
    { ver: "3.5.178", note: "构建脚本单独运行也保留资源指纹：之前单跑 tools/build_bundles.py 会把 index.html / sw.js 的 ?v=<版本>-<8位指纹> 重置为裸版本号，发布后可能命中 immutable 旧缓存（反证重建已踩过两次）；现 asset_fingerprint.py 拆出 --apply-only 只重算指纹不重建，build_bundles.py 结尾默认自动调用它，bump_version.py 发起的构建带 GAYME_SKIP_FINGERPRINT=1 由 bump 结尾统一算一次，指纹口径与顺序不变；仅构建工具与头注，玩法与剧情不变" },
    { ver: "3.5.177", note: "玩法浮层退出后焦点交还新节点：结果面板「继续」/「跳过这个玩法」/Esc 关掉浮层后，原焦点按钮随 cleanup 被移除、焦点落回 body，读屏听不到下个节点正文、键盘焦点也丢了；现 exitNode 跳完新节点后经宿主 focusNodeContent 补位（仅焦点悬空时接管），对白/信件/结局节点立即落到 #dialog-text（aria-live 随打字机朗读、空格回车照旧推进），选项/玩法层先等它们自己的 rAF 落焦点、仍悬空再兜底找首个可见可操作元素；新增 lazy-csp 回归用例与第 56 条契约；玩法与剧情不变" },
    { ver: "3.5.176", note: "试玩全量验收按画像自动重开入口类失败：线上盒子/隧道入口间歇不可用时 page.goto 常 60s 超时，一轮 11 画像常有一半没进页面只能人工复跑；现 goto 与引擎就绪两步失败标 navFailure，外层 runOne 整画像重开（默认最多 2 次，PLAY_RETRIES 可调、0 关闭），重开与汇总都进 [play] 日志；进页后卡住/报错/断言失败照旧判红不重试；整条用例上限统一 m30；新增第 55 条契约；仅测试脚本与头注，玩法与剧情不变" },
    { ver: "3.5.175", note: "玩法结果面板补读屏语义：finish() 后焦点落在「继续」按钮，原来读屏只念「继续 按钮」听不到结算文案；现 showReading 给结果面板 role=group（外层玩法层已是 dialog，不嵌套）、标题与正文各挂唯一 id 并由面板 aria-labelledby / aria-describedby 关联，「继续」按钮再用 aria-describedby 指向标题与正文，焦点落上即可念出结果；刻意不挂实时状态语义以免初始内容不播报或重复朗读；新增 lazy-csp 第 20 条断言与第 54 条契约；玩法与剧情不变" },
    { ver: "3.5.174", note: "试玩的页面导航与引擎就绪等待上限收进 tests/browser/test-timeouts.mjs 的 PAGE_TIMEOUT（goto 60_000 / engineReady 30_000，数值不变），不再写死在 playtest 调用处，线上盒子抖动调 goto 上限不必翻调用处，也不与 TEST_TIMEOUT 用例上限混改；新增第 53 条契约锁导入与引用；仅改测试脚本与头注，玩法与剧情不变" },
    { ver: "3.5.173", note: "试玩回归「等加载」诊断按节点记账：[play] 行展开为「等加载 N 拍（M 段：node A 拍/Xs）」，卡住取证补「卡住时的等加载」行（node/waited/ticks/pending），便于线上日志直接定位慢在哪个节点、等了多久；仅改测试脚本与日志，玩法与剧情不变" },
    { ver: "3.5.172", note: "玩法结算后不再把「跳过这个玩法」和自动跳过留着：结果面板出现后说明栏原样挂着，60 秒停留提醒与 180 秒自动跳过计时器也未停，读结果时会被提示去跳过、3 分钟后被「已自动跳过这个玩法」直接关掉；现 finish() 立即停掉 nudge / autoSkip / 快通计时器、收走说明栏并把焦点移到「继续」，Esc 仍按 resultNext 退出；新增 __GAME_KIT_TIMEOUTS__（仅 e2e 缩短计时）与 lazy-csp 回归用例 + 第 51 条契约；玩法与剧情不变" },
    { ver: "3.5.171", note: "修 3.5.170 线上首跑暴露的过期对冲卡死：对冲成功原来只兑现自己那个占位的 hedgePromise，旧占位超时作废后发出的对冲迟到成功时，新节点占位（d3_tarot）还等在旧 loadModule Promise 上永不 settle（界面被收住、浮层不开、节点卡住，lazy/sunan 双双复现）；现 loadModule 每轮建闸门 token.releaseGate，对冲成功兑现当前令牌闸门放行所有等待者，占位只等 loadModule；新增 lazy-csp 第 19 条（50ms 内开层）+ 第 49 条契约更新；反证撤修复即挂；玩法与剧情不变" },
    { ver: "3.5.170", note: "慢到看护慢提示（默认 8 秒）还没回来时不再干等 45 秒跳过整段玩法：lazy-loader 在慢提示回调里并行发一条换 URL（retry=N，不与 retry=1/2 撞键）的对冲请求，与原 loadModule 赛跑，对冲先回来就照常开层、清看护、不记失败（__GAME_LAZY__.hedged 记 total/succeeded/byModule）；对冲失败不报错，原请求与 45 秒看护链照旧；新增 lazy-csp 回归用例与第 49 条契约；玩法与剧情不变" },
    { ver: "3.5.169", note: "一个玩法包挂死一次不再让整个模块报废一整局：原来超时跳过（giveUp 45s）后挂住的 import 仍留在 loadPromises 里，之后再进同模块玩法节点只能再等 45 秒再跳过；现超时即作废这次载入（令牌 cancelled 停掉旧重试循环、摘掉缓存项但不误删新一轮）、hungRetries[name]+1，下次载入换 retry=N 号 URL 重新发请求；__GAME_LAZY__.hungRetries 可查；新增 lazy-csp 回归用例与第 48 条契约；玩法与剧情不变" },
    { ver: "3.5.168", note: "结果面板开着时按 Esc / 点跳过 / 自动兜底原走默认 next，丢掉 finish 匹配到的分支 next（剧本 18 处：d4_puzzle、d5_perfume、d7_echoloc、d15_flag、proofread 等）；现 gamekit.js createShell 统一走 exitNode()：结算过按 resultNext、没结算按默认 next；新增 lazy-csp 回归用例与第 47 条契约；玩法与剧情不变" },
    { ver: "3.5.167", note: "玩法包慢时加载间隙不再只剩空屏：占位超过 300ms 挂出「玩法准备中…」提示条（role=status、不挡点击、不算互动层），包回来 / 超时 / 失败收尾即收，返回标题 / 读档换节点由看门狗按 nodeChangedSince 收走；新增第 46 条契约与 lazy-csp 回归用例；玩法与剧情不变" },
    { ver: "3.5.166", note: "8 秒看护提示只该给还在等这个节点的人看：slowTimer 也走 nodeChangedSince（currentNode + nodeEnterSeq），返回标题 / 读档换节点后不再弹出迟到的「玩法资源正在加载」；新增第 45 条契约与回归用例；玩法与剧情不变" },
    { ver: "3.5.165", note: "玩法包没回来时读档到同一节点会叠出两个浮层：只比 currentNode 拦住读档回同一节点；现引擎每进一次节点把 state.nodeEnterSeq +1，占位记下序号，序号变了也算已换走（记 staleOpens）。新增第 44 条契约与回归用例；玩法与剧情不变" },
    { ver: "3.5.164", note: "试玩回归一条画像失败不再吞掉后续批次：每批 allSettled 收集失败（batchFailures）其余照跑，browser.close() 进 finally 防进程吊死，goto 只等 domcontentloaded（60s）、引擎就绪等待放宽到 30s。新增第 43 条契约；只改测试脚本，游戏行为不变" },
    { ver: "3.5.163", note: "补 3.5.162 的漏：加载间隙返回标题时 currentNode 为 null 被当成「没换走」，包回来会在标题页开浮层。现严格比对 currentNode，换走后不再动对话框，只记 staleOpens；游戏玩法与剧情不变" },
    { ver: "3.5.162", note: "玩法包没回来时点对白会把玩法节点点过去：占位期藏对话框并挂 pendingInteraction，包回来时节点已换走则放弃开层（记 staleOpens）。新增第 41 条契约与 lazy-csp 回归用例；游戏玩法与剧情不变" },
    { ver: "3.5.161", note: "卡在玩法节点先分清在加载还是真卡死：lazy-loader 暴露 __GAME_LAZY__.pending()，试玩 pending 非空按等加载计（上限 50 秒），卡住时补「加载 / 界面」两条取证行。修的是观测与误判，游戏行为不变" },
    { ver: "3.5.160", note: "试玩回归失败要自己收尾并留证：runOne 在 finally 里关上下文（close-guard），选项点击被浮层截住时先取证——当前节点、elementFromPoint 命中元素、仍挂着的 .game-layer 列表——再抛出。修的是自动化健壮性，游戏行为不变" },
    { ver: "3.5.159", note: "标题包加载指标进试玩日志：[play] 行新增「标题加载 N 次（失败 F 超时 T）」，读 __BOOT_LOAD__。此前标题包是唯一不进日志的加载环节——它挂住时玩家连标题页都进不去，而整局试玩照跑，事后看不出重试过几次。只记录不判红，正常局面恒为 1/0/0；只改测试与日志" },
    { ver: "3.5.158", note: "测试基建收尾护栏：v3.5.157 用 Firefox 跑 title-prefetch 时，503 用例断言失败 → context.close() 没执行 → 「挂住」用例那条永不 fulfill 的 route 悬着，进程吊了 20 多分钟。现新增 tests/browser/close-guard.mjs（先 unrouteAll 摘路由、再给 close 加 5 秒死线），title-prefetch 九条用例统一走 withPage、lazy-csp 的 withApp 同口径，挂在 finally 里；新增第 37 条契约禁止用例自己 launch/close。只改测试，游戏行为与剧情不变" },
    { ver: "3.5.157", note: "标题包补重试与看护：title.bundle 是加载链第一包，原来一次失败只提示「请刷新后重试」、挂住时点击后永远停在「正在展开信笺…」。现 300/900ms 退避 + retry=N，8 秒提示、单次 20 秒、整体 45 秒收手，失败清单例让再点能重来；__BOOT_LOAD__ 记 attempts/failures/timeouts，__BOOT_TIMEOUTS__ 可覆盖" },
    { ver: "3.5.156", note: "试玩日志补剧本/脚本指标：每画像结束读 __STORY_LOAD__ 与 __SCRIPT_LOAD__.timeouts 打进行内（剧本加载 N 次 / 失败 / 超时 / 脚本超时），线上偶发失败不必再靠卡住倒推。只改测试与日志" },
    { ver: "3.5.155", note: "标题壳脚本补看护：engine/post/fflate 请求挂住时 script 既不 onload 也不 onerror，点击后永远停在「正在展开信笺…」。现 8 秒提示「游戏资源正在加载」、单次 20 秒、整体 45 秒收手，超时摘掉迟到脚本并走退避重试，__SCRIPT_LOAD__.timeouts 记次数，__SCRIPT_TIMEOUTS__ 可覆盖；失败文案改「点一次重试」" },
    { ver: "3.5.154", note: "剧本包补看护：重试只接得住 reject，请求挂着时 script 既不 onload 也不 onerror，点「开始新游戏」什么都不发生。现 8 秒提示「剧本资源正在加载」、单次 20 秒、整体 45 秒收手，超时按失败处理并摘掉迟到脚本，仍走退避重试；__STORY_LOAD__.timeouts 记次数，可用 __STORY_TIMEOUTS__ 覆盖" },
    { ver: "3.5.153", note: "开局脚本加载补退避重试：剧本包 95KB 原来一次 503 只弹一句提示，玩家得自己再点；标题壳的 engine/post/fflate 更是一次失败就 reject。现统一 300/900ms 退避两次、retry=N 绕开坏缓存，剧本全失败后清 promise 让再点能重来，提示改「点一次继续」；__STORY_LOAD__ / __SCRIPT_LOAD__ 记 attempts/failures。剧情与判定不变" },
    { ver: "3.5.152", note: "玩法 chunk 挂着不返回也有出路：重试只能处理请求失败，连接半死时 Promise 不落地，占位 handler 什么都不做，玩家面对空屏。现 8 秒提示「正在加载」、45 秒超时按失败处理并跳过，记 timeout；超时后迟到的模块不再开浮层" },
    { ver: "3.5.151", note: "玩法 chunk 失败可观测：每次最终失败记进 __GAME_LAZY__.failures（模块/节点/原因/是否跳过/重试次数），重试数记进 retried；playtest 每画像输出「chunk失败 N 重试 M」。此前线上是否真发生 503 只能靠卡住倒推。不判红只记录" },
    { ver: "3.5.150", note: "玩法 chunk 加载失败不再卡死：线上静态托管偶发 503 会让懒加载 import 失败，原来只提示一句、不重试也不推进，玩家永远停在那个玩法节点（线上实测卡在 d3_spectrum）。现退避重试两次（retry=N 绕开失败缓存），CSP 拦截不重试；仍失败按节点 next 跳过这一小段并提示。GameKit 外露 jumpNext；lazy-csp 补偶发 503 与持续失败两条 e2e" },
    { ver: "3.5.149", note: "跨内核启动参数收口：Firefox 可执行文件回退顺序与 Chromium 专用参数统一收进 tests/browser/browser-paths.mjs 的 browserLaunchOptions()，engine/graph/lazy-csp/title-prefetch/playtest 五处共用；修好 BROWSER=firefox npm run test:play 跑不起来的用法；consistency 第 28 条防回退；只改测试基建" },
    { ver: "3.5.148", note: "跨内核回归 + 全图走查门禁硬化：Firefox graph 637 节点 0 坏、lazy-csp 3/3、title-prefetch 5/5；graph 标题去掉写死的 441，MIN_NODES=637 锁基线，断言从 >400 收紧，consistency 第 27 条防回退；只改测试/文档" },
    { ver: "3.5.147", note: "结局浮层观察项核清：fast 的 echo/dream「未自动收尾」只是快通兜底触发记录，skipMinigame 已收掉；旧版补断言实测结局 layerNames 为空，不存在残留。日志改为「快通兜底浮层（已收尾）」，playtest 每画像断言结局无残留浮层，consistency 第 26 条锁断言与日志语义；不改产品代码" },
    { ver: "3.5.146", note: "持久化 e2e 推进等待事件化：advance() 不再每节点固定等 260ms，改为跳过打字后等 isTyping=false、点击推进后等 currentNode 真变化，保留两次真实 DOM 点击；test:persistence 55s→24.8s（8/8），新增 consistency 第 25 条禁止退回固定 sleep；剧情/判定/节点数不变" },
    { ver: "3.5.145", note: "诗雨 BAD 结局补完：在「没来上学→抽屉稿纸」后加旧书摊与图书馆空桌两拍——摊主记得她买走外婆集子时说过「以后还来」，靠窗桌角留着她写不出东西时用指甲划的痕；结局收在她带走的那本集子上。不加分支、不改落点；诗雨 7,656→7,891 字 / 101 节点，全图 637 节点 / 979 边，新增第 30 条契约" },
    { ver: "3.5.144", note: "浏览器用例上限收口：41 处 test() timeout 抽到 tests/browser/test-timeouts.mjs 九档常量（m1 到 m15），26 个 e2e 统一引用；页面内等待不动；新增 consistency 契约禁止再写死用例上限，测试 121→122；剧情/判定/节点数不变" },
    { ver: "3.5.143", note: "浏览器测试路径收口：26 个 e2e 共用 tests/browser/browser-paths.mjs，扫描 PLAYWRIGHT_BROWSERS_PATH 下 chromium-<数字> 按版本降序取真实 chrome，坏路径不采、缺失不伪造；PWA 安装性改持久化 user-data 目录（匿名上下文会稳定报 in-incognito）；新增路径契约，测试 120→121；剧情/判定/节点数不变" },
    { ver: "3.5.142", note: "试玩补诗雨 BAD 画像：走诗雨线、最终三选一取「也许她真的该消失一次」，整局真实点击 sy_10_bad → sy4_bad_gate → sy_11_bad → shiyu_bad（372 步 / 54.0s / 0 报错）；consistency 新契约锁画像清单、选消失标记、两个必经节点与结局落点；剧情/判定/节点数不变，测试 119→120" },
    { ver: "3.5.141", note: "断链审计补 scentRecall.acknowledgedNext/skipNext 与 timecapsule.deliverAt 三条非 next 命名结果边，扫描 974→977；thresholds/interpretations/recipes 的 next 由通用递归覆盖；故事图新增第 29 条契约，真实扫描边数不得低于 977；原 v3.5.140 编号被远端文档轮占用，本轮顺延" },
    { ver: "3.5.140", note: "文档与测试门禁回填：修正线上版本与测试数字的过期说明；没装浏览器的环境不再把旧档兼容误报为失败（CI 与盒子仍真实执行）；备用站版本核对写入发版流程" },
    { ver: "3.5.139", note: "锁真结局入口口径：v3.3.22 的「仅 loopCount≥3 可达」是历史路径，现在标题按钮与 trueend 动作只认三线 GOOD、不读 loopCount；新增契约锁两段代码只认 hasAllGoodEndings，旧 changelog 保留作历史" },
    { ver: "3.5.138", note: "苏念 web 支第 8 日补「截止了」：第 6 日先别交、省展截止当天 5:30，第 8 日天台原只写报名表还在桌上，她仍问交原件与系办下班，动机悬空；补四字后 7,999 字，仍 90 节点，落点不变；新契约锁 web 支与门 else" },
    { ver: "3.5.137", note: "补苏念第 11 日开场的松手/按住物证：原句抹平两支、松手支画不可能凭空进筒；改写为「松手那回她今早卷进去；按住那回，那天起就没再打开」，整句 89 字不变，苏念仍 90 节点/7,995 字；新契约锁 sn4_2 两句与 sn4_gate_a 的 sn_loose 判定" },
    { ver: "3.5.136", note: "补苏念第 3 章提交回响：新门 sn3_open_0_track 按 sn_track 给交件/未交两句物证；收公告栏一句保持 8,000 上沿；苏念 90 节点/7,995 字，全图 635 节点/974 边，条件门 22" },
    { ver: "3.5.135", note: "修 GOOD 路径好感漏洞：诗雨「你自己签」+1→+2，GOOD 结局可达 10；第 113 条契约按推荐路径求和并锁两选项同分" },
    { ver: "3.5.134", note: "好感经济补满 10 分：三线关键选择原先最优只有诗雨 7 / 夏织 3 / 苏念 2，重排后各线正好 10；结局屏与心跳条截断溢出；consistency 第 112 条锁关键选择上限与两处 Math.min" },
    { ver: "3.5.133", note: "清掉 9 笔只写不读的死 flag（8 个 set 块）：诗雨秘密/外婆、夏织家庭/旧伤、苏念卡稿/亡兄、父母复婚、循环字条/落款；consistency 第 111 条要求每个 set 键至少被读取一次" },
    { ver: "3.5.132", note: "结局屏加心动小结：三线普通结局显示对应女主的 affection（♥ 夏织 · 心动 N / 10），真结局/后日谈/学姐线不显示；xiazhi e2e 三个结局都断言这条" },
    { ver: "3.5.131", note: "断链审计扩到 moodJump/scoreJump 直接映射（970 条边，0 断链）；测试合成样本覆盖 next/then/else/选项/moodJump/scoreJump 四类断链" },
    { ver: "3.5.130", note: "补断链审计：danglingEdges 扫全部 next/then/else（954 条），拼错的边不再被 edgesOf 静默吞掉；audit --strict 有断链即 exit 1；测试带合成样本先验红" },
    { ver: "3.5.129", note: "applyAdd 运行时守卫：增量必须是有限数字，非数字跳过并告警（同一路径一次），旧值非数字按 0 起算；engine e2e 注入坏节点验证 0good 不再拼接；consistency 第 110 条锁实现" },
    { ver: "3.5.128", note: "add 类型守卫：consistency 第 109 条花括号配对抽全部 add 块，断言无字符串值、无空 add；删掉诗雨/夏织两处空 add 残留" },
    { ver: "3.5.127", note: "删除死变量 flag_sy_route / flag_xz_route 的 6 处写入（add 写字符串会拼成 0good、全库无读取方，结局由 next 与 xz_final 决定）；consistency 第 108 条锁键名不得回写" },
    { ver: "3.5.126", note: "夏织第 5 日旧草稿并链：磨穿的钉鞋与「光脚跑」并入 xz_6（给 BAD 结局那双钉鞋做前身），8 个孤儿删除、KNOWN_ORPHANS 清空；同线三处收束后夏织 7,986 字，全图 632 节点 0 孤儿" },
    { ver: "3.5.125", note: "试玩补夏织逆选画像：练完这组/自己签/报替补 → 覆盖 xz2_open/xz3_if/xz4_if/xz11_care 四门 else 支，经 xz_minigame 与 xz_11_good_train 落 xiazhi_good；十画像 5+5 分批全过" },
    { ver: "3.5.124", note: "试玩补两条苏念画像：sunan（只看画/不交材料/先按住 → sunian_bad）与 sunan_web（只看画/不交材料/松手 → 经 sn4_wall 落 sunian_normal），苏念三条 else 支与挂墙 NORMAL 首次真人整局；九画像 5+4 分批全过" },
    { ver: "3.5.123", note: "试玩加逆选画像（诗雨线）：中段两选项取后一项、最终取 GOOD，一次整局覆盖 sy2_if/sy3_1/sy3_2/sy3_3/sy4_gate 五个 else 支，落点 shiyu_good 375 步/0 报错，断言 syWait/syStudy/syHer" },
    { ver: "3.5.122", note: "试玩补夏织线画像：第 5 日先治脚（treat else 支）第一次被真人整局点到 xiazhi_good（360 步/84 跳过/0 报错），并断言 xiazhiLine 与 xiazhiTreat；六条并行会饿死 fast 快通定时器，改为 5 条一批" },
    { ver: "3.5.121", note: "条件门 else 支全部失效修复：21 个门把 then/else 写在 node.if 内、引擎只读 node.else，另一条分支会卡死在门节点（空对话、点不动、不报错）；改为 if 内读取 + 节点级回退 + 缺分支告警；补 conditional e2e（42 条分支逐条走）与夏织三结局 e2e；五画像试玩全到结局、0 报错" },
    { ver: "3.5.120", note: "剧情图可达性审计器：任意字符串等于节点 id 即算边（覆盖信件/分数/心情/阈值/配方等结果表），纠正前两轮「527 节点」「13 个结果态节点」的误报与 README 里「引擎不按结果分流」的错误结论；tests 第 22 条守卫锁「不可达只能是已知 8 个夏织第 5 日节点 315 字」" },
    { ver: "3.5.119", note: "夏织 BAD 结局链接回医院两访：xz_13_bad → xz_13_bad_b → xz_ending_bad，转院签字/旧钉鞋/最后那条消息不再被跳过，结局「那双钉鞋」有了前身；两访落在第 31 日、结局同夜；删 xz4_1 里对第 5 日肌贴的悬空回指；story-graph 第 21 条契约" },
    { ver: "3.5.118", note: "自由回信否定作用域扩到整个子句：同一子句内否定词奇数算否定、偶数算双否（不想现在就走 / 我没说不想留下 / 不得不走 都判对），标点止步、最长回看 8 字，但/可是/也/了/过 截断，不管/不仅/不但 里的「不」不算否定，走不了/走不动 按后缀否定跳过；senior_12 留下补「别走」「不要走」；senior e2e 6→10 例" },
    { ver: "3.5.117", note: "自由回信双重否定（不是不想走 → 走计命中，要不是不翻）与屏蔽词 avoid（走廊里的走不算命中，只跳单次出现不排除分支）；仅四条带单字「走」的分支配置 avoid；senior e2e 补走廊/双重否定两例" },
    { ver: "3.5.116", note: "学姐线 e2e 补不写信支（senior_11c 跳过自由信，结局/CG/循环数照常、无 senior_letter_free）与四个普通分支（senior_4b/4c/9a/9b 汇回 senior_5/10）；只改测试" },
    { ver: "3.5.115", note: "学姐线运行时 e2e：入口门槛（loopCount≥1 且 true_unbroken，破环清零后隐藏项消失）、三轮选择全链路到 senior_shadow 结局、自由信三分支 + 默认支；新增 npm run test:senior 并进 CI" },
    { ver: "3.5.114", note: "后日谈全链路 e2e：入口门槛（未解锁隐藏/拒绝）→ 5 个玩法按正确配置点完 → 2 封自由信 → afterword 结局，并核对 4 份玩法记录与 cg_festival；另一条覆盖两封自由信的三分支 + 默认支；新增 npm run test:afterword 并进 CI" },
    { ver: "3.5.113", note: "收件箱自由回复与 letter 共用 Saves.rankReplies（此前收件箱仍是第一个命中谁就赢）；新增否定词护栏，不能跑/写不下去/没有戏不再被判成继续跑；收口 5 组关键词；defects e2e 补两条真实回复与 story-graph 第 18 条契约" },
    { ver: "3.5.112", note: "真结局自由回信按命中关键词个数分支（不再是谁先配到谁赢）；5a/5c 开头不再假定玩家写了哪个字；新增真结局全程 e2e（四条回信分支 + 空输入拦截 + 200 字上限 + true_end 后 loopCount 归零）" },
    { ver: "3.5.111", note: "真结局解锁链修正：minLoop 判定改 ??（0 不再被吞成 1）；樱花信隐藏项只看合成、不再要求 loopCount（真结局会把它清零）；现场在关键词面板合成后关浮层即刷新选项（gayme:compose → closeOverlay 重绘）；新增 npm run test:trueend e2e" },
    { ver: "3.5.110", note: "内容轮汇总（v3.5.76–3.5.110）：三线四章骨架与扩写，诗雨 99 节点/7,656 字、夏织 90/7,890、苏念 87/8,000；补 A/B/C 中段选择与各线三结局，修夏织 treat 支小游戏与苏念画框物理性；本轮起恢复更新日志" },
    { ver: "3.5.75", note: "fflate 拆懒加载：独立 fflate.bundle.js（10,601B/br 4,762B），title boot 后 idle 预取；title raw 20,276→10,590B、br 7,939→3,385B；save-codec 保持同步，未就绪回退并在 fflate-ready 后重读" },
    { ver: "3.5.74", note: "fflate 树摇：只保留存档压缩用到的 zlibSync/unzlibSync/strToU8/strFromU8，32.7KB→10.9KB；title 包 raw 42.4KB→20.3KB、br 14.5KB→7.9KB，接口与 ZL1: 格式不变" },
    { ver: "3.5.73", note: "移除外部推送通知：部署、备份、账号加固脚本只写日志，不再读取推送凭据或发起告警请求" },
    { ver: "3.5.72", note: "持久化 e2e 补齐 120s 用例超时：实测约 48.9s，补足等待与清理余量；只改测试预算，不改存档行为" },
    { ver: "3.5.71", note: "持久化测试环境修复：persistence e2e 自动回退可用 Chromium；saveToSlot 仅在存档浮层打开时刷新槽位，window.__game 直写不再空引用" },
    { ver: "3.5.70", note: "压缩库去重：fflate 与 save-codec 只留在 title.bundle，post 复用同一份 window.SavesCodec，进游戏时不再重复下载/解析压缩库" },
    { ver: "3.5.69", note: "剧情包预取：titleReady 后 idle preload story.bundle，只下载不执行，点击复用缓存" },
    { ver: "3.5.68", note: "首帧预取 post/engine：标题第一帧后双 rAF + idle 预拉，title 包只兜底；不执行、不切 CSS" },
    { ver: "3.5.67", note: "标题可见后预取 post/engine：只下载不执行，不切完整 CSS；点击时直接吃缓存，减少开局等待" },
    { ver: "3.5.66", note: "BGM 压到 96kbps Vorbis：5 首 8.38MB→4.93MB（-41.2%），格式、路径、播放与切歌逻辑不变；地址带 ?v= 版本串绕过 immutable 缓存，页面媒体缓存保留查询串并清理旧音轨" },
    { ver: "3.5.65", note: "标题预加载降为 low 优先级：A/B 实测默认 auto 会让 bootHidden 中位数晚约 66ms；low 继续提前下载 title 包但不抢 main/CSS 带宽，bootHidden 与无预加载持平，titleReady 提前约 300ms" },
    { ver: "3.5.64", note: "标题包预加载：title.bundle.js 的 16KB 传输提前到首屏 preload，与 main/CSS 并行下载；仍由 main 在 boot 后动态执行，crossorigin 与动态脚本一致，不改玩法、接口和主包优先级" },
    { ver: "3.5.63", note: "前端退避：429 优先读标准 Retry-After，JSON retryAfter 兜底；登录锁定按用户名、上传/账号操作按作用域分别倒计时禁用按钮，自动上传顺延到退避结束（无玩法改动）" },
    { ver: "3.5.62", note: "429 退避头：限流与登录锁定响应补标准 Retry-After（秒），与 JSON retryAfter 一致；网关/监控无需解析业务包（无玩法改动）" },
    { ver: "3.5.61", note: "reset 失败负例并入全量主流程：默认部署流程测试也验证坏 HEAD、failed.sha、兜底页与同一失败提交跳过自愈；test-auto-rollback 4/4 保留（无玩法改动）" },
    { ver: "3.5.60", note: "自动回滚 reset 失败负例：模拟 git reset --hard PREV 失败时保留坏 HEAD 与兜底页，同一失败提交再跑直接退出，验证自愈保护不被覆盖（无玩法改动）" },
    { ver: "3.5.59", note: "部署兜底页：自动回滚也失败时切到自包含静态页，提供备用站与重试入口；不依赖主站 JS/接口（无玩法改动）" },
    { ver: "3.5.58", note: "跨标签缓存失效补全：其它标签写设置/图鉴/旗标等云端记录键或清空本机时，本标签也失效包与指纹缓存；只失效、不标脏，避免改设置被误当待上传存档，手动上传不再丢设置" },
    { ver: "3.5.57", note: "本机云端包缓存：同一次上传只导出/指纹一次，6 MiB 大包 hash-noop 从 1.5s 降到约 1.0s；存档事件、跨标签写脏、云端恢复/导入与清空本机都会失效，保守校验与冲突语义不变" },
    { ver: "3.5.56", note: "锁后校验保守模式：云端 GET 失败本次不 PUT；本机无锚点但云端已有存档时先比对，内容不同进入冲突，不静默覆盖" },
    { ver: "3.5.55", note: "自动路径冲突重绘：锁后自愈返回已同步/冲突时，自动上传也重绘账号面板，避免只更新提示、冲突按钮不出现" },
    { ver: "3.5.54", note: "跨标签锁后云端领先自愈：注入测试证明 localStorage 传播可超过 50ms；拿锁后若云端修订号高于本机锚点，先拉云端元信息并对齐 exportedAt 比对 sha256，内容一致直接收尾不再 PUT，内容不同进入冲突选择" },
    { ver: "3.5.53", note: "跨标签上传锁稳定性：拿到锁后等 50ms 再读同步锚点，避开跨渲染进程 localStorage 延迟造成的旧 revision 二次 PUT；跳过上传时补刷云端版本；e2e 改固定间隔轮询并输出超时现场" },
    { ver: "3.5.52", note: "跨标签补传文案收尾：源标签先上传成功时，接收标签等锁后重读发现已同步，把残留的待上传提示改为另一标签已上传到云端" },
    { ver: "3.5.51", note: "同账号跨标签自动补传：另一标签导入或写入存档后，接收标签在源标签 5 秒防抖窗口后自动接手上传；源标签在防抖内关闭也能补传，成功提示已自动补传；仍尊重自动同步开关" },
    { ver: "3.5.50", note: "同账号跨标签上传锁：Web Locks 账号级互斥，老浏览器退化为 localStorage 租约锁；拿到锁后重读同步锚点，另一标签已传完就跳过，避免双标签并发 PUT 撞 409" },
    { ver: "3.5.49", note: "多标签待同步：另一标签导入备份或普通存档后，storage 事件补标脏并重绘；接收标签不重复排自动上传，避免双标签并发 PUT" },
    { ver: "3.5.48", note: "本地备份导入成功后立即标记待同步：导入期间防半成品上传关闭逐键广播，成功后补一次存档事件；云端恢复保持不标脏" },
    { ver: "3.5.47", note: "云存档待核对上传跨刷新保留：超时且核对失败时按账号记住本包 sha256、修订号与稳定内容指纹；刷新后重试仍先比对云端，一致直接成功，不重复 PUT、不误弹冲突" },
    { ver: "3.5.46", note: "云存档长断网自动核对：上传超时且核对 GET 也失败时记住本包 sha256；恢复网络后重试前先比对云端，一致直接按成功收尾，不再撞 409；不一致才进入冲突选择" },
    { ver: "3.5.45", note: "云存档大包恢复：6 MiB 包在 localStorage 约 5 MiB 配额下改走 fflate zlib 压缩存储（ZL1: 前缀），读取透明解压；标题页/账号进度/导出导入同步兼容，恢复失败按配额与格式分别提示" },
    { ver: "3.5.44", note: "云存档上传超时单独识别：超时后核对云端 sha256，服务端已写入则按成功收尾；未写入则提示云端状态未确认，恢复网络可直接重试" },
    { ver: "3.5.43", note: "账号面板的上传/恢复结果提示移到「云存档」操作按钮下方，390×844 首屏可见；提示补 role=status 与 aria-live，读屏可播报" },
    { ver: "3.5.42", note: "云存档上传改为事务内原子 CAS：重读 revision、覆盖保护、归档旧版与写入新版同一 BEGIN IMMEDIATE；多进程共享 SQLite 时后写返回 409，不再静默覆盖先写" },
    { ver: "3.5.41", note: "云存档上传补 request_too_large 文案：上传内容过大时明确提示，不再回落成网络错误" },
    { ver: "3.5.40", note: "409 冷却优先 302 跳独立兜底页（先 HEAD 探活），兜底页不可达才回退 503 冷却页；硬断链路不变" },
    { ver: "3.5.38", note: "SW 导航硬断改 302 跳独立兜底页（先 HEAD 探活），COOLDOWN_PAGE 自身直通防 302 环；整机离线仍回退缓存 index" },
    { ver: "3.5.37", note: "兜底页每 60 秒轻探测 /VERSION，主站恢复后自动回跳；/VERSION 增加跨源只读头；失败静默重试，手动重试保留" },
    { ver: "3.5.36", note: "主站硬断导航优先返回独立兜底页，不再显示缓存标题页；兜底页不可达时仍回退缓存 index，保留离线可玩" },
    { ver: "3.5.35", note: "InstaBox 409 冷却时返回「信笺暂时合上了」兜底页：明确休息文案、预计恢复时间、重试与独立静态备用页，不再原样显示平台错误页" },
    { ver: "3.5.34", note: "selfcheck 非 OK 自动回滚上一提交：同步、重启、复检；输出 AUTO ROLLBACK START/OK/FAIL，成功 result=ROLLED_BACK，失败 result=FAIL 并留现场" },
    { ver: "3.5.33", note: "selfcheck 扩为 5 项：HTTP、版本、应用根节点、主 JS 200 且 >2KB、主 JS/CSS content-type；失败输出 SELFCHECK FAIL at <item> 并置 result=FAIL" },
    { ver: "3.5.32", note: "部署前后探针改为预热 2 次丢弃 + 连测 3 次取中位，SUMMARY 附 3 个样本；after 中位>800ms 打印 WARN: TTFB 过高，相对门槛保留" },
    { ver: "3.5.31", note: "部署前后各跑一次 box-probe.sh --once（首页 TTFB 与 /VERSION）；SUMMARY 追加 PROBE 字段，after > before×1.5 打印 WARN: TTFB 劣化" },
    { ver: "3.5.30", note: "DEPLOY STATS 末尾输出 LASTFAIL；连续失败 ALERT 后追加同一 LASTFAIL 行；无失败现场时输出 none" },
    { ver: "3.5.29", note: "部署 FAIL/TIMEOUT 时抓本次日志尾部 40 行到 logs/deploy-fail-<分钟>.log；同分钟单份、最多保留 20 份" },
    { ver: "3.5.28", note: "新增 --deploy-history [N]：输出最近 N 条部署历史（默认 10）与 DEPLOY STATS 统计；文件缺失按 0 条处理" },
    { ver: "3.5.27", note: "部署汇总写入 logs/deploy-history.tsv（时间、版本、selfcheck、elapsed、result），连续 3 次 FAIL/TIMEOUT 额外打印 ALERT；SKIP 不计入失败" },
    { ver: "3.5.26", note: "部署结束统一打印 DEPLOY SUMMARY（version / selfcheck / elapsed / result），正常、失败、超时、跳过都只留一行汇总" },
    { ver: "3.5.25", note: "部署网络步骤防卡死：curl 连接/总超时、git fetch 超时、Git SSH 保活；超时打印 DEPLOY TIMEOUT: <步骤> 并 exit 1" },
    { ver: "3.5.24", note: "部署 selfcheck 每次写入 logs/selfcheck-history.tsv（时间、HTTP、页面版本、期望版本、结果），--selfcheck-history 输出最近 10 条摘要" },
    { ver: "3.5.23", note: "盒内探针历史轮转：数据超过 1000 条只保留最近 1000 条（表头保留），轮转时打印 ROTATED old=... new=..." },
    { ver: "3.5.22", note: "verify_release 增加已知告警白名单：node/Playwright 缺失、assetBase 空值打印 WARN(known)，不计失败；非白名单告警仍按原逻辑失败" },
    { ver: "3.5.21", note: "部署末尾增加公网首页 selfcheck：一次请求校验 HTTP 200 且页面版本等于线上 VERSION；失败打印 SELFCHECK FAIL 并 exit 1，通过打印 SELFCHECK OK" },
    { ver: "3.5.20", note: "盒内探针增加趋势告警：含本次样本≥5 且本次 TTFB 中位 > 最近 20 次中位×1.5 时打印 PROBE_WARN trend，只告警不改退出码" },
    { ver: "3.5.19", note: "盒内探针增加 logs/probe-history.tsv 趋势记录（时间/TTFB/编码/结果）；--history 读最近 20 条算中位/最小/最大，历史缺失明确报错" },
    { ver: "3.5.18", note: "部署成功后自动跑 tools/box-probe.sh，PROBE OK / PROBE_WARN 原文写入部署日志；探针失败只告警，不阻断部署" },
    { ver: "3.5.17", note: "盒内探针加门限：TTFB 中位 >1200ms 打印 PROBE_WARN ttfb 并 exit 1；content-encoding 非 gzip/br 打印 PROBE_WARN encoding；CDN 头仅记录不阻断" },
    { ver: "3.5.16", note: "盒内非核心测法改用 tools/box-probe.sh：TTFB 多次取中位、静态资源 content-encoding、CDN 命中（cf-cache-status/x-cache）；不依赖盒内 node，INP 仍由真实浏览器测" },
    { ver: "3.5.15", note: "部署重启门禁线上实测：冷却结束后 /VERSION 与 /api/health 恢复 200；确认盒子安装脚本已自更新含 should-restart 观测行，box-log-check 正则收紧为真实时间戳前缀" },
    { ver: "3.5.14", note: "标题页 DOM 就绪即显示，title.bundle 改 requestIdleCallback 预热；取消标题页等待 load+900ms，interactive 目标 <1000ms，标题/继续/9 入口行为不变" },
    { ver: "3.5.13", note: "首屏压缩点 #2 续：boot-title 只绑按钮/占位，title.bundle 在首屏后 load+900ms 加载，engine.bundle 再由标题壳预热或首次点击加载；title-screen 首帧隐藏，标题/继续/9 入口行为不变" },
    { ver: "3.5.12", note: "启动脚本拆分（#2）：完整存档系统、生命周期与媒体缓存移入 post.bundle，主包只留标题门面；首屏同步解析缩小，标题/继续/9 入口行为不变" },
    { ver: "3.5.11", note: "首屏压缩点 #1：critical CSS 兜住 .hidden/基础布局与未显示顶栏，标题页不渲染游戏态背景层；通用浮层移出首帧 DOM，首次打开才克隆；标题粒子延到可交互后" },
    { ver: "3.5.10", note: "stopBgm 只在 bgmTracks 已存在时遍历释放；BGM 关闭不再创建 5 个 audio，播放/切歌行为不变" },
    { ver: "3.5.9", note: "关于页 toggle 委托改挂浮层生命周期：关闭/切走时 SakuraAbout.dispose() 显式 removeEventListener，连开 5 次「关于」后 listener 回到基线" },
    { ver: "3.5.8", note: "关于页 changelog 改为 #overlay-body 捕获委托，每个 body 只注册一次；details 重建不再累加 toggle listener" },
    { ver: "3.5.7", note: "CG 图鉴 IntersectionObserver 泄漏修复：activeCgObserver 单例，重开/关闭/网格脱离文档时 disconnect；bindChangelog 本轮不动" },
    { ver: "3.5.2", note: "云端守卫修复与长稳可观测负例；INP 全量计数；运行时与 3.5.1 一致" },
    { ver: "3.5.1", note: "门禁收口：CI checkout 全历史、缺陷回归教程竞态修复、30 分钟长稳硬阈值（heap≤6MB/增长≤1MB/INP≤100ms）+2MB 泄漏负例；运行时与 3.5.0 一致" },
    { ver: "3.5.0", note: "CI 首样本硬门（runner 220ms）、30 分钟长稳脚本、verify 离线测试跳过性能门；运行时与 3.4.99 一致" },
    { ver: "3.4.99", note: "首样本编译：浮层 UI/SW/小游戏拆到 post.bundle.js，首屏后加载；main 只留标题页/引擎；新增全新 profile 首样本 ≤180ms 门禁" },
    { ver: "3.4.98", note: "INP 余量：关于页与 CG 首批改双 rAF 后渲染，标题/场景 BGM 延到首帧后，GPU 探测移出首屏标记，账号模块移出 main 按需加载；4× CPU INP 最大值 ≤150ms，verify 新增 >180ms 硬门禁；首屏仍 3 请求/≤200KB" },
    { ver: "3.4.97", note: "INP 专攻：SCRIPT 剧本数据拆出 story 懒加载 chunk，首屏 main 只留标题页/关于/图鉴所需；关于页改为路由模块 + 空闲预取；CG 图鉴首批 6 张滚动追加；去掉整屏 backdrop-filter；首屏仍 3 请求/≤200KB" },
    { ver: "3.4.96", note: "首屏预算与流畅度：critical CSS 内联 ≤14KB，完整 style.min.css 异步；vendor+app 合并单 main bundle；核心字体移出首屏；首屏 3 请求/≤200KB；CG/立绘接 AVIF/响应式变体；INP 长任务实测；verify 20/20、npm 77/77、INSTALL-VERIFY 24/24+5/5" },
    { ver: "3.4.95", note: "首屏字体预算：Regular 拆为 55KB 核心片 + 7 个正文分片（单片 ≤120KB，首次交互后按需加载）；Bold 仅非首屏、移出 SW 预热；app 三 chunk 合并为单 bundle，首屏 4 请求/≤300KB；verify 20/20、npm 77/77 回归" },
    { ver: "3.4.94", note: "PWA 安装与可访问性：manifest 补 192/512 maskable 与 new/continue/load 三条快捷方式；iOS 180 图标 + 24 张启动图；17 条玩法路由补焦点顺序与角色标签，Esc 关闭玩法/小游戏/CG/通用浮层，正文小字对比度提升，系统减动效全页关闭动画；4G 首屏 ≤5s、JS heap ≤120MB、Lighthouse PWA/a11y ≥90（不改默认源、无剧情改动）" },
    { ver: "3.4.93", note: "离线与 SW 更新收口：新 SW 停在 waiting，由页面提示后发 SKIP_WAITING，控制器接管后再刷新；旧核心缓存与旧 chunk 清理；静态资源 404/5xx 按路径回退缓存，导航断网无缓存返回可见离线页；懒加载记录 CSP 拦截的具体指令（不改默认源、无玩法改动）" },
    { ver: "3.4.92", note: "页面内安全兜底：meta CSP 固定六条核心指令并注明 frame-ancestors 只能走响应头；4 个外链 JS 全部加 sha384 SRI 与 crossorigin，integrity.json 由 gen_sri 落盘；check_headers 增 SRI/CSP 校验，负例 18 项（不改默认源、无玩法改动）" },
    { ver: "3.4.91", note: "缓存头可控性收口：Pages 加 _headers 实测 GitHub Pages 不读取（声明文件 200、响应头不变）；jsDelivr 查询参数/端点逐项实测均不能改 cache-control/CSP；新增 check_headers 门禁（可控头缺失 fail、平台限制只 warn，verify_release 只告警）；7 项缺失全部归平台限制，不假装修复（无玩法改动）" },
    { ver: "3.4.90", note: "跨浏览器同条件对照：cold-connection 接 Chromium/Firefox/WebKit，记录 pageerror 与失败资源；新增跨浏览器汇总（缺一家即失败）与缓存头审计（缺头只告警，不阻断发布）；门禁负例 13 项（不改默认源、无玩法改动）" },
    { ver: "3.4.89", note: "story 首图与趋势做实：cold-connection 加 --flow=story，点新游戏后等首张 CG/立绘并单独记 story-first-image；标题页 first-image 仍为 null，无图即失败；探测趋势只用真实归档、缺日期写无归档；门禁负例 11 项（不改默认源、无玩法改动）" },
    { ver: "3.4.88", note: "首屏可复现分布：cold-connection 工具入库并参数化，记录 remoteIP/最慢资源/age/x-cache/分段 TTFB；app 内加 dcl/首屏 JS/首图/可交互 performance mark；探测按日归档 + 7 天趋势；门禁负例 9 项（不改默认源、无玩法改动）" },
    { ver: "3.4.87", note: "冷启回退归因：边缘缓存已 HIT 而 VM 出口 P95 4721ms、本机直连 3039ms，判定为本地出口波动而非边缘冷缓存；CDN 门禁补 7 个负例，probe 8s 且 HEAD 失败降级 GET，结果保留 7 天（不改默认源、无玩法改动）" },
    { ver: "3.4.86", note: "CDN 切换可验证/可回滚：部署后校验 chunk0 URL 与 manifest 的固定 commit 一致；chunk 变更必须换 commit 的发布门禁；jsDelivr 三 chunk 可达性探测（仅警告）；GitHub Pages 手动切换与回滚演练（不改默认，无玩法改动）" },
    { ver: "3.4.85", note: "静态源 A/B 后切 jsDelivr（中位 69.4KB/s，Instabox 14.2KB/s 的 4.9 倍）；app 拆 3 个 ≤60KB（br）chunk + vendor，首屏 5 个关键请求（无玩法改动）" },
    { ver: "3.4.84", note: "首访降并发：CSS 内联、JS 合成 vendor + app 两包、字体/图标延后；首屏关键请求 13→3（无玩法改动）" },
    { ver: "3.4.83", note: "首访冷启动定位：script.js 7461ms 不是体积或 h2 复用问题，而是首连接/平台边缘 TTFB 抖动；静态资源加构建内容指纹、关键三件预加载、SW 注册延后（无玩法改动）" },
    { ver: "3.4.82", note: "首屏传输拆分：8 个 games/* 与 games.css 改为进入玩法时按需 import；GameKit 占位 handler 零改引擎分发；SW 保留全部玩法 chunk，离线可切任一玩法（无玩法改动）" },
    { ver: "3.4.81", note: "旧档兼容接入 npm test 常规门禁；SW 更新条显示目标版本并增加「稍后」；新增 4G 首屏与后台 30s 恢复的联合复跑脚本（无玩法改动）" },
    { ver: "3.4.80", note: "存档兼容与更新提示：v3.4.70/73/76/78 四份旧档均可继续游戏与槽位读档，不丢进度；SW 更新改为常驻「有新版本」刷新条，回前台也探一次；4G 1.6Mbps/RTT150 线上首屏 4.69s，未触发 8s 内联阈值（无玩法改动）" },
    { ver: "3.4.79", note: "弱网/后台验收收口：从后台回前台自动恢复被挂起的 BGM 与 AudioContext；新增 CDP 弱网/后台近似测试与 Android --dry-run 模板（无玩法改动）" },
    { ver: "3.4.78", note: "GPU 降级回归固化：CI 用 SwiftShader 实例断言命中 WEAK_GPU_PATTERNS 并自动 no-blur；perf 增加 4× CPU 帧时间采样，记录 median/p95 并校验阈值契约" },
    { ver: "3.4.77", note: "弱 GPU 自适应降级：8 核但 WebGL 名称为 SwiftShader/llvmpipe/老 Mali 等，或帧时间中位数 >22ms 时，自动关模糊；设置仍为三态，不加新开关" },
    { ver: "3.4.76", note: "低配自动关模糊：4 核/4GB 及以下自动关界面模糊；设置改为自动/始终开启/始终关闭，手动开启可覆盖" },
    { ver: "3.4.75", note: "键盘选项导航修复：焦点在选项按钮上时方向键与 1-9 快选被当输入框拦掉，现只在 #choices 内放行" },
    { ver: "3.4.74", note: "发布前收口：新增 LICENSE、更新 AI 素材声明、关于页补 AI 辅助生成说明（无玩法改动）" },
    { ver: "3.4.73", note: "16 张美术全量换新：11 张 CG + 5 张立绘，尺寸沿用旧版，构图以旧版为基准" },
    { ver: "3.4.72", note: "部署心跳增加写入次数统计与汇总工具，用于观察长期开销（无玩法改动）" },
    { ver: "3.4.71", note: "账号容器改用专用 UID 运行并去掉多余权限，数据库与备份目录一并收紧（无玩法改动）" },
    { ver: "3.4.70", note: "部署阶段标记持续心跳，并细分到具体命令，卡死告警更准确（无玩法改动）" },
    { ver: "3.4.69", note: "部署锁超时告警会指出卡在哪个阶段（无玩法改动）" },
    { ver: "3.4.68", note: "部署锁超过 10 分钟会告警，避免卡死无人发现（无玩法改动）" },
    { ver: "3.4.67", note: "部署加并发锁，避免两轮 cron 同时同步与重启（无玩法改动）" },
    { ver: "3.4.66", note: "每 30 分钟核对公网版本，DNS 或域名异常会告警（无玩法改动）" },
    { ver: "3.4.65", note: "补齐备份脚本离线测试，演练失败分支也覆盖（无玩法改动）" },
    { ver: "3.4.64", note: "每周自动做一次备份恢复演练，失败会推送告警（无玩法改动）" },
    { ver: "3.4.63", note: "空闲时巡检站点、账号与证书，异常与恢复都会推送（无玩法改动）" },
    { ver: "3.4.62", note: "部署拉取、备份、健康检查失败也会推送告警，同一故障只推一次（无玩法改动）" },
    { ver: "3.4.61", note: "修复自检失败告警的 JSON 转义，引号不再导致推送失败（无玩法改动）" },
    { ver: "3.4.60", note: "部署后自动核对公网版本与响应头，不一致会推送告警（无玩法改动）" },
    { ver: "3.4.59", note: "新增发版自检脚本，版本号与响应头不一致会直接报错（无玩法改动）" },
    { ver: "3.4.58", note: "账号健康检查的版本号改为实时读取，纯版本号发版不再报旧版本（无玩法改动）" },
    { ver: "3.4.57", note: "防嵌入加固：游戏页面不能再被别的站点用 iframe 套住（无玩法改动）" },
    { ver: "3.4.56", note: "账号服务安全加固：密码校验不再让其他玩家排队；隐私说明补充了自动同步与历史版本" },
    { ver: "3.4.55", note: "云存档更安全：空存档不会覆盖云端，换账号不串号，可恢复历史版本；设置页不再多发无用请求" },
    { ver: "3.4.54", note: "梦境碎片提示不再遮住正文，改显碎片内容，连点场景不再叠卡" },
    { ver: "3.4.53", note: "可选账号与云存档：同源 Node/SQLite 服务，本地存档与离线游玩不受影响" },
    { ver: "3.4.52", note: "稳定性小修：切换场景不再残留玩法浮层" },
    { ver: "3.4.51", note: "补齐 127 个常用字的字体，搜索引擎与安装信息不再被长期缓存" },
    { ver: "3.4.50", note: "设置里可关闭界面模糊，老机器更流畅；分享卡片恢复出图" },
    { ver: "3.4.49", note: "最后十三个玩法场景补上多周目文本，既定缺口清零" },
    { ver: "3.4.48", note: "安全基线：禁用一切内联脚本，外链资源全部限定本站" },
    { ver: "3.4.47", note: "补齐素材许可与隐私说明，线上启用 HSTS / Permissions-Policy / COOP / CORP" },
    { ver: "3.4.46", note: "手机按钮更好点，首次离线就绪更快，缺失页面返回正确的 404" },
    { ver: "3.4.45", note: "第 4 日全部玩法场景补上多周目文本" },
    { ver: "3.4.44", note: "为商业化验收补齐存档与离线的自动化测试" },
    { ver: "3.4.43", note: "十二个玩法场景的多周目文本；记忆与关键词解锁换了更贴的音效" },
    { ver: "3.4.42", note: "涂抹类玩法首次进入有动画示意" },
    { ver: "3.4.41", note: "离线也能听音乐、看 CG：媒体走页面侧缓存" },
    { ver: "3.4.40", note: "发版流程固化 + 测试 CI；塔罗逆位牌名不再重叠" },
    { ver: "3.4.39", note: "多标签同时存档不再互相覆盖，离线启动更稳" },
    { ver: "3.4.38", note: "导入备份更安全，断网时角色不空白，后台不再卡顿" },
    { ver: "3.4.37", note: "修复线索点击、备份导出/导入与音量滑杆，手机端与玩法收尾更稳" },
    { ver: "3.4.36", note: "视觉修复：首屏不再闪乱样式、CG 大图加载有提示、手机顶栏不再叠住心条" },
    { ver: "3.4.35", note: "固定 GitHub 为主仓库，三处远程与线上版本保持一致（无玩法改动）" },
    { ver: "3.4.34", note: "同步 GitHub 备份源，三处远程与线上版本全部一致（无玩法改动）" },
    { ver: "3.4.33", note: "开局有加载画面；手机上钢琴、倒影、糖块不再被切边，断网也不再报资源错误" },
    { ver: "3.4.32", note: "设置里新增音效试听：调音量时能立刻听到信纸声" },
    { ver: "3.4.31", note: "点击、翻页、信纸、成功失败、风铃与雨蝉都换成真实音效，听感更贴场景" },
    { ver: "3.4.30", note: "分享卡片换上绝对地址与大图预览，转发链接不再丢封面" },
    { ver: "3.4.29", note: "五位角色换上正式立绘：透明位图替代占位剪影，表情与动作都清晰起来" },
    { ver: "3.4.28", note: "自动存档存不住时会提示你导出备份（不再静默丢进度）" },
    { ver: "3.4.27", note: "移动端：动态视口高度 + 390×844 触控回归；补 Firefox 双内核验证" },
    { ver: "3.4.26", note: "首访提速：预缓存改用与页面一致的版本化地址，不再重复下载同一批代码" },
    { ver: "3.4.25", note: "学姐线入口更易遇到：真结局一次，或任意结局通两次即可" },
    { ver: "3.4.24", note: "PWA 注册补判空，修掉 reg.update 报错" },
    { ver: "3.4.23", note: "苏念视角门槛修正为她的专属记忆（互斥分支任一解锁即可）" },
    { ver: "3.4.22", note: "快进不再被视角节点卡住（视角仍可点 👁 查看）" },
    { ver: "3.4.21", note: "灰掉的确认按钮会说明「还差什么才能点」" },
    { ver: "3.4.20", note: "视角切换到 13 个节点：诗雨/夏织/苏念/学姐的内心独白" },
    { ver: "3.4.19", note: "每个玩法说明新增「收尾」行：完成后点什么按钮" },
    { ver: "3.4.18", note: "同节点重复进入不再叠加玩法浮层" },
    { ver: "3.4.17", note: "试玩修复：快通条被覆盖、直跳型玩法快通失效" },
    { ver: "3.4.16", note: "每个玩法都有「怎么玩」说明与跳过按钮" },
    { ver: "3.4.15", note: "第 6~15 日关键节点二周目既视感文本（15 处）" },
    { ver: "3.4.14", note: "全结局可达契约；移动端全图走查；学姐夜戏配乐修正" },
    { ver: "3.4.13", note: "已读快通：二周目快进自动跳过已读玩法" },
    { ver: "3.4.12", note: "学姐线叙事通读：全部自洽，无需修复" },
    { ver: "3.4.11", note: "多周目文本完结（162 个剧情节点有二/三周目视角）" },
    { ver: "3.4.10", note: "新版本可用提示 + 关于页更新日志" },
    { ver: "3.4.9", note: "全图运行时走查安全网（441 节点双内核零错误）" },
    { ver: "3.4.7", note: "引擎 UI 拆分（panels.js）；历史「回响」Tab 查看你的选择" },
    { ver: "3.4.5", note: "多周目文本扩充（关键剧情二/三周目不同视角）" },
    { ver: "3.4.2", note: "加载提速：关键脚本预载、同场景立绘不再重播入场" },
    { ver: "3.4.0", note: "离线可玩（PWA）：添加到主屏幕，断网继续" },
  ];

  /* ---------- DOM 引用 ---------- */
  const el = {
    bgLayer:     document.getElementById("bg-layer"),
    bgOverlay:   document.getElementById("bg-overlay"),
    particles:   document.getElementById("particles"),
    charLayer:   document.getElementById("char-layer"),
    topBar:      document.getElementById("top-bar"),
    dialogBox:   document.getElementById("dialog-box"),
    speaker:     document.getElementById("speaker"),
    dialogText:  document.getElementById("dialog-text"),
    clickHint:   document.getElementById("click-hint"),
    choices:     document.getElementById("choices"),
    titleScreen: document.getElementById("title-screen"),
    // v3.5.11：浮层节点在 text/html 数据块里，首次打开时由 ensureOverlay() 克隆。
    overlay:     null,
    overlayTitle:null,
    overlayBody: null,
    overlayFooter: null,
    endingScreen:document.getElementById("ending-screen"),
    endingType:  document.getElementById("ending-type"),
    endingTitle: document.getElementById("ending-title"),
    endingText:  document.getElementById("ending-text"),
    dayBar:      document.getElementById("day-bar"),
    heartBar:    document.getElementById("heart-bar"),
    clueLayer:   document.getElementById("clue-layer"),
    inboxBadge:  document.getElementById("inbox-badge"),
    /* v3.5.351：朋友圈红点（收件箱有、朋友圈一直没有） */
    momentsBadge: document.getElementById("moments-badge"),
    momentsBtn:  document.getElementById("btn-moments"),
    inboxBtn:    document.getElementById("btn-inbox"),
  };

  /* ---------- 游戏状态 ---------- */
  const state = {
    currentNode: null,
    currentBg: null,
    variables: { affection: { shiyu: 0, xiazhi: 0, sunian: 0 } },
    history: [],
    isTyping: false,
    typeTimer: null,
    typingText: "",
    typeOnDone: null,
    autoMode: false,
    autoTimer: null,
    skipMode: false,
    pendingInteraction: false,
    inGame: false,
    playCount: Saves.getFlag("playCount", 0),
    visitedNodes: {}, // v3.5.369：本周目内各节点的已读次数（快进/跳过已读要用），刻意不落盘
    /* v3.5.369：跨局累计探索度，数据面板「剧情进度」的分母就是这个。
       旧版这里读的是 Saves.getFlag("visitedNodes", {})，但全仓库从来没有对应的 setFlag
       回写点，等于永远拿到空对象 —— 玩家一开新局进度就归零，和同一面板里累计的
       结局 / CG / 关键词口径不一致。现改用独立键 exploredNodes，并在这里初值化。 */
    exploredNodes: Saves.getFlag("exploredNodes", {}),
    loopCount: Saves.getFlag("loopCount", 0), // 剧情内循环次数（每次非真结局+1）
    perspectiveActive: false, // 视角切换：当前是否在对方视角
    sessionId: 0,
    // v3.5.165：每次真正进入节点（含读档 restoring 同一节点）都 +1。
    // 玩法占位加载期间若又进了一次同一节点（读档回同一节点 / 空白界面重放），
    // 上一次的占位据此知道自己已过期，不再开第二个浮层。
    nodeEnterSeq: 0,
  };

  /* v3.5.369：累计探索度（state.exploredNodes）的落盘节流。
     Saves.setFlag 每次都会把整个 flags 对象全量序列化写 localStorage，
     逐节点写会拖慢翻页；所以攒够 25 个新节点、存档快照、回标题时各落一次盘。 */
  let exploredDirty = 0;
  function flushExploredNodes(force = false) {
    if (!force && exploredDirty <= 0) return true;
    const ok = Saves.setFlag("exploredNodes", state.exploredNodes);
    if (ok) exploredDirty = 0;
    return ok;
  }

  /* 旧存档没有累计探索度：用本周目已读节点做一次性迁移，避免老玩家看到「剧情进度 0」。 */
  function mergeExploredNodes(dict) {
    let added = 0;
    for (const id of Object.keys(dict || {})) {
      if (!state.exploredNodes[id]) { state.exploredNodes[id] = 1; added += 1; }
    }
    if (added) flushExploredNodes(true);
  }

  // v3.4.98：newGame 首帧延后执行；外部若立刻 gotoNode（调试/e2e），
  // 在 gotoNode 入口先落地新档状态并取消这次自动开始，避免旧流程覆盖目标节点。
  let pendingNewGame = null;

  /* v3.5.331：回响页「改回这一版」的待回填正文。
     玩家点旧版 → 跳回那封信的节点 → 信件界面渲染时把正文填进输入框。
     必须跨一次节点跳转保存，所以放模块级；换档/新游戏时清空，避免串到别的存档。 */
  let pendingLetterDraft = null;

  const MAX_HISTORY = 200;
  /* v3.5.208：自动播放原来固定等 settings.autoDelay（默认 1200ms）就跳下一句，
     与句子长短无关。320×480 实测最长节点 sy_13_good_2（417 字）正文可视 100px、
     超出 767px 需要滚动，打字 12.9s 后只停 1.2s 就跳走——底部整段玩家根本没机会看到。
     现改为「基础延迟 + 按字数折算的阅读时间」：每秒约 18 字（55ms/字）。
     417 字 → 1.2s + 22.9s ≈ 24s；20 字短句 ≈ 2.3s；玩家仍可用设置里的 autoDelay 整体调快/调慢。 */
  const AUTO_READ_MS_PER_CHAR = 55;
  function autoAdvanceDelay(textLength, baseDelay) {
    const base = Math.max(0, Number(baseDelay) || 0);
    const chars = Math.max(0, Number(textLength) || 0);
    return base + Math.round(chars * AUTO_READ_MS_PER_CHAR);
  }
  const AFFECTION_MAX = 10;
  const SAVE_NODE_ALIASES = Object.freeze({
    d5_check_xiazhi: "d5_route_check",
    d5_check_sunian: "d5_route_check",
    d5_default_choice: "d5_route_check",
  });

  function normalizeSaveNodeId(nodeId) {
    return SAVE_NODE_ALIASES[nodeId] || nodeId;
  }

  /* v3.4.97：剧本数据按路由拆分——标题页/关于/图鉴只加载 main；
     SCRIPT 由 js/story.bundle.js 在进入游戏、读档、后日谈时注入。 */
  let storyReady = false;
  let storyLoadPromise = null;

  /* v3.5.153：剧本包也要有重试，和玩法 chunk 同一口径。
     —— 剧本包是整局最关键的 95KB；托管偶发 503 时原来一次失败就只弹一句
        「剧本加载失败，请检查网络后重试」，玩家只能自己再点一次按钮，
        点下去成不成全看运气。玩法 chunk 已经有退避重试了，这里补齐：
        两次退避（300/900ms），重试带 retry=N 绕开失败缓存条目；
        全部失败才 reject，并告诉玩家「点一次继续」——按钮就是重试入口。 */
  const STORY_RETRY_DELAYS = [300, 900];
  const storyLoadStats = { attempts: 0, failures: 0, timeouts: 0 };
  window.__STORY_LOAD__ = storyLoadStats;

  /* v3.5.154：剧本包也要有看护。重试只能接住 reject——如果请求发出去就挂着
     （连接半死、代理吞包），script 既不 onload 也不 onerror，loadStory 永远停在
     第一次 await 上：标题页点「开始新游戏」后什么都不发生，既没提示也不会再重试。
     与玩法 chunk 同一口径：8 秒先给一句反馈，单次最多 20 秒，整体 45 秒收手；
     超时按失败处理、清掉 script（迟到的模块不再认作成功），仍走退避重试。 */
  const STORY_WATCHDOG = Object.assign({ slow: 8000, attempt: 20000, giveUp: 45000 },
    window.__STORY_TIMEOUTS__ || {});
  let storySlowHinted = false;

  function storyUrl(attempt) {
    const base = window.__SAKURA_ASSET_BASE || "";
    // v3.5.69：与标题页预取共用构建指纹，命中 sw.js 的同一缓存键；旧入口无指纹时回退版本号。
    const buildVersion = window.__SAKURA_BUILD_VERSION || GAME_VERSION;
    const raw = window.__SAKURA_STORY_URL || `${base}js/story.bundle.js?v=${buildVersion}`;
    if (!attempt) return raw;
    const url = new URL(raw, document.baseURI);
    url.searchParams.set("retry", String(attempt));
    return url.href;
  }

  function loadStoryOnce(attempt, timeoutMs) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      let settled = false;
      let timedOut = false;
      const clearTimers = () => {
        clearTimeout(slowTimer);
        clearTimeout(giveUpTimer);
      };
      const finish = (fn, value) => {
        if (settled) return;
        settled = true;
        clearTimers();
        fn(value);
      };
      // 8 秒还没回来：先告诉玩家在等，不要让人对着不动的标题页猜。
      const slowTimer = setTimeout(() => {
        if (settled || storySlowHinted) return;
        storySlowHinted = true;
        flashHint("剧本资源正在加载，网络慢时会多等一会儿", 2400);
      }, STORY_WATCHDOG.slow);
      const giveUpTimer = setTimeout(() => {
        if (settled) return;
        timedOut = true;
        storyLoadStats.timeouts += 1;
        // 迟到的脚本摘掉：即便之后 onload，也不能被当成这次加载成功。
        script.remove();
        finish(reject, new Error("story bundle 加载超时"));
      }, Math.max(1, timeoutMs || STORY_WATCHDOG.attempt));

      script.src = storyUrl(attempt);
      script.async = true;
      script.crossOrigin = "anonymous";
      script.dataset.sakuraStory = "1";
      script.onload = () => {
        // v3.5.69：剧情包已执行，清掉 titleReady 后插入的 preload 壳，避免 DOM 残留。
        document.querySelectorAll('link[data-sakura-story-prefetch]').forEach((link) => link.remove());
        if (timedOut) return;   // 已经按超时收手，迟到的这份不算数
        if (!window.__SAKURA_STORY__ || !SCRIPT || Object.keys(SCRIPT).length === 0) {
          script.remove();
          finish(reject, new Error("story bundle 未注入 SCRIPT"));
          return;
        }
        finish(resolve, SCRIPT);
      };
      script.onerror = () => {
        if (timedOut) return;
        document.querySelectorAll('link[data-sakura-story-prefetch]').forEach((link) => link.remove());
        script.remove();
        finish(reject, new Error("story bundle 加载失败"));
      };
      document.head.appendChild(script);
    });
  }

  function loadStory() {
    if (storyReady) return Promise.resolve(SCRIPT);
    if (storyLoadPromise) return storyLoadPromise;
    storyLoadPromise = (async () => {
      let lastError = null;
      storySlowHinted = false;   // 每轮重新给一次「正在加载」反馈
      // 整体预算：三次尝试加起来最多 giveUp 毫秒，避免「每试一次等 20 秒」叠到一分多钟。
      const deadline = Date.now() + STORY_WATCHDOG.giveUp;
      for (let attempt = 0; attempt <= STORY_RETRY_DELAYS.length; attempt += 1) {
        if (attempt > 0) {
          await new Promise((r) => setTimeout(r, STORY_RETRY_DELAYS[attempt - 1]));
          console.info(`[story] 第 ${attempt} 次重试剧本包`);
        }
        const remaining = deadline - Date.now();
        if (remaining <= 0) {
          lastError = lastError || new Error("story bundle 加载超时");
          break;
        }
        storyLoadStats.attempts += 1;
        try {
          const loaded = await loadStoryOnce(attempt, Math.min(STORY_WATCHDOG.attempt, remaining));
          storyReady = true;
          return loaded;
        } catch (err) {
          lastError = err;
          storyLoadStats.failures += 1;
          console.warn(`[story] 剧本包加载失败（第 ${attempt + 1} 次）`, err);
        }
      }
      storyLoadPromise = null;
      throw lastError || new Error("story bundle 加载失败");
    })();
    storyLoadPromise.catch(() => {});   // 预取路径不会有人 await，避免未处理拒绝
    return storyLoadPromise;
  }
  function storyFailed(err) {
    console.error("[story] 剧本加载失败", err);
    flashHint("剧本加载失败，请检查网络后点一次继续");
  }
  function prefetchStory() {
    if (storyReady || storyLoadPromise) return;
    if (navigator.connection && navigator.connection.saveData) return;
    const start = () => loadStory().catch(() => {});
    const schedule = () => {
      if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 2500 });
      else setTimeout(start, 1200);
    };
    if (document.readyState === "complete") setTimeout(schedule, 0);
    else window.addEventListener("load", () => setTimeout(schedule, 0), { once: true });
  }

  function createDefaultVariables() {
    return { affection: { shiyu: 0, xiazhi: 0, sunian: 0 } };
  }

  /* ============ 工具：深层取值/赋值 ============ */
  function getByPath(obj, path) {
    const parts = path.split(".");
    let cur = obj;
    for (const p of parts) { if (cur == null) return undefined; cur = cur[p]; }
    return cur;
  }
  function setByPath(obj, path, value) {
    const parts = path.split(".");
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (cur[parts[i]] == null) cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }
  // v3.5.129：add 只接受数字。字符串会拼成 "0good" 之类的垃圾值（旧存档还可能残留），
  // 这里逐项校验：非数字跳过并告警；旧值不是数字时按 0 起算，顺手把坏存档救回来。
  function applyAdd(add) {
    if (!add || typeof add !== "object") return;
    const warned = new Set();
    const bump = (path, inc) => {
      if (typeof inc !== "number" || !Number.isFinite(inc)) {
        if (!warned.has(path)) {
          warned.add(path);
          console.warn(`[gayme] add ${path} 不是数字，已忽略：`, inc);
        }
        return;
      }
      const cur = getByPath(state.variables, path);
      const base = typeof cur === "number" && Number.isFinite(cur) ? cur : 0;
      setByPath(state.variables, path, base + inc);
    };
    for (const key in add) {
      const val = add[key];
      if (val && typeof val === "object" && !Array.isArray(val)) {
        for (const sub in val) bump(`${key}.${sub}`, val[sub]);
      } else {
        bump(key, val);
      }
    }
  }
  function applySet(set) {
    if (!set) return;
    for (const key in set) setByPath(state.variables, key, set[key]);
  }

  function getCharacterMeta(speaker) {
    if (!speaker) return null;
    const chars = window.CHARACTERS || {};
    return chars[speaker] || Object.values(chars).find((char) => char.name === speaker) || null;
  }

  /* ============ 场景/背景 ============ */
  function hasSceneStyle(bg) {
    const selector = `.scene-${CSS.escape(bg)}`;
    return Array.from(document.styleSheets).some((sheet) => {
      try {
        return Array.from(sheet.cssRules || []).some((rule) => {
          if (typeof rule.selectorText !== "string") return false;
          return rule.selectorText.split(",").some((item) => item.trim() === selector);
        });
      } catch (e) {
        return false;
      }
    });
  }

  function setScene(bg, opts) {
    if (!bg || bg === state.currentBg) return;
    if (bg !== "cherry_full" && !hasSceneStyle(bg)) {
      console.warn("场景样式不存在，使用樱花全景:", bg);
      bg = "cherry_full";
    }
    state.currentBg = bg;
    el.bgLayer.className = "bg-scene scene-" + bg;
    el.bgLayer.classList.add("fade-transition");
    setTimeout(() => el.bgLayer.classList.remove("fade-transition"), 700);
    updateParticles(bg);
    // v3.4.98：首屏标题场景先不启动 BGM/环境音，避免 Audio 元素与自动播放请求
    // 占用首屏 JS 冷启动；进入剧情后的 setScene 也延到首帧后再起音频，
    // 不让 new-game 点击任务承担 5 个 Audio 元素的创建与 play()。
    if (opts && opts.deferAudio) return;
    const startAudio = () => {
      if (state.currentBg !== bg) return;
      playBgmForScene(bg);
      playAmbientForScene(bg);
    };
    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(() => window.setTimeout(startAudio, 0));
    } else {
      window.setTimeout(startAudio, 0);
    }
  }

  /* ============ 立绘 ============ */
  function renderCharacters(node) {
    let chars = null;
    if (node.chars) chars = node.chars;
    else if (node.char !== undefined) {
      if (node.char === null) chars = [];
      else chars = [{ id: node.char, pos: "center" }];
    } else return;
    // v3.4.2 场景预合成：角色阵容与上一节点一致时跳过重建，消除重复入场动画与闪动
    const sig = chars.map((c) => `${c.id}:${c.pos || "center"}:${!!c.dim}`).join("|");
    if (el.charLayer.dataset.sig === sig) return;
    el.charLayer.dataset.sig = sig;
    // v3.5.212：窄屏三人同框时每人 60% 宽会互相盖脸（320×480 实测中间角色只剩一条头发），
    // 把人数写到 data-count 上，由 CSS 给三人场景一套更窄的站位。
    el.charLayer.dataset.count = String(chars.length);
    el.charLayer.innerHTML = "";
    const portraits = window.PORTRAITS || {};
    chars.forEach((c, idx) => {
      if (!portraits[c.id]) return;
      const div = document.createElement("div");
      div.className = `char-sprite pos-${c.pos || "center"}`;
      if (c.dim) div.classList.add("dim");
      // v3.4.0 位图优先：assets/portraits/<id>.webp 存在则用 <img>，缺失回退内联 SVG
      if (PORTRAIT_BITMAPS.has(c.id)) {
        div.innerHTML = `<picture class="portrait-picture"><source type="image/avif" srcset="assets/portraits/${c.id}-237.avif?v=3.4.73 237w, assets/portraits/${c.id}-356.avif?v=3.4.73 356w, assets/portraits/${c.id}-475.avif?v=3.4.73 475w" sizes="(max-width: 700px) 72vw, 420px"><source type="image/webp" srcset="assets/portraits/${c.id}-237.webp?v=3.4.73 237w, assets/portraits/${c.id}-356.webp?v=3.4.73 356w, assets/portraits/${c.id}.webp?v=3.4.73 475w" sizes="(max-width: 700px) 72vw, 420px"><img src="assets/portraits/${c.id}.webp?v=3.4.73" alt="" class="portrait-img" draggable="false"></picture>`;
        // 离线/素材缺失时回退内联 SVG，避免角色区域空白
        // v3.4.41：先试页面侧媒体缓存（离线已预热时立绘位图直接可用），缓存也没有才回退 SVG
        const portraitImg = div.querySelector("img");
        if (portraitImg) {
          // v3.4.89：剧情首张立绘单独计时；标题页 first-image 不受影响。
          const markStoryFirstImage = () => {
            if (window.__gaymeStoryStarted) window.__gaymeMark?.("story-first-image");
          };
          portraitImg.addEventListener("load", markStoryFirstImage, { once: true });
          if (portraitImg.complete && portraitImg.naturalWidth > 0) markStoryFirstImage();
          portraitImg.addEventListener("error", () => {
            const path = "assets/portraits/" + c.id + ".webp?v=3.4.73";
            const tryCache = window.MediaCache ? MediaCache.cachedUrl(path) : Promise.resolve(null);
            tryCache.then((url) => {
              if (url) {
                portraitImg.closest("picture")?.querySelectorAll("source").forEach((s) => s.remove());
                portraitImg.src = url;
              } else div.innerHTML = portraits[c.id] || "";
            });
          }, { once: true });
        }
      } else {
        div.innerHTML = portraits[c.id];
      }
      el.charLayer.appendChild(div);
      requestAnimationFrame(() => {
        setTimeout(() => div.classList.add("show"), idx * 80);
      });
    });
  }

  /* ============ 打字机 ============ */
  // v3.5.219：中文避头尾禁则。
  // Chromium 的 line-break:strict 对全角破折号「——」、省略号「……」不做禁则，
  // 320px 窄屏实测 383 个长节点中有 29 个出现破折号落在行首（如「这两样／——一样要你」）。
  // 这里在这些「不允许出现在行首」的字符前插入 U+2060 WORD JOINER（零宽、禁止断行），
  // 强制它与前一个字同处一行；实测 320 档违规 29→0、844 档 9→0。
  const KINSOKU_TRIGGER = /([\u2014\u2026\u3001\u3002\uff0c\uff1f\uff01\uff1b\uff1a\u201d\u300b\u300d\uff09\u300f\u3011,.;:?!)\]%])/g;
  function kinsokuText(t) {
    return String(t ?? "").replace(KINSOKU_TRIGGER, "\u2060$1");
  }
  // v3.5.239：导出给 gamekit 的玩法说明栏用（gamekit 先于 engine 加载，说明栏是运行期渲染，届时可取到）
  window.__sakuraKinsokuText = kinsokuText;

  function typewriter(text, onDone) {
    clearTimeout(state.typeTimer);
    state.isTyping = true;
    // state.typingText 保留原文（存档/历史面板用），只在显示层做禁则处理
    state.typingText = text;
    const shownText = kinsokuText(text);
    state.typeOnDone = onDone || null;
    el.clickHint.style.opacity = "0";
    el.dialogText.innerHTML = "";
    // v3.3.5：无障碍——打字期间置 aria-busy，屏幕阅读器等打完整句再一次性朗读，
    // 避免逐字修改 aria-live 区被逐字播报淹没
    el.dialogText.setAttribute("aria-busy", "true");
    let i = 0;
    const speed = state.skipMode ? 5 : Math.max(5, Saves.settings.textSpeed);
    function tick() {
      if (i >= shownText.length) {
        completeTyping();
        return;
      }
      // v3.5.200：矮屏/窄屏长段落要滚动时，让正在打出的这行始终在视野里；
      // 只有用户本来就贴着底部（24px 内）才跟随，避免抢走用户往上回看的滚动位置。
      const txtEl = el.dialogText;
      const nearBottom = txtEl.scrollHeight - txtEl.scrollTop - txtEl.clientHeight < 24;
      el.dialogText.textContent = shownText.slice(0, i + 1);
      if (nearBottom && txtEl.scrollHeight > txtEl.clientHeight + 2) txtEl.scrollTop = txtEl.scrollHeight;
      i++;
      state.typeTimer = setTimeout(tick, speed);
    }
    tick();
  }

  function completeTyping() {
    if (!state.isTyping) return;
    clearTimeout(state.typeTimer);
    state.isTyping = false;
    // v3.5.219：改为 textContent + 禁则处理（正文本身是纯文本，没有内联标签；
    // 顺带消除 innerHTML 写入带来的潜在注入面）
    el.dialogText.textContent = kinsokuText(state.typingText);
    el.dialogText.setAttribute("aria-busy", "false");
    el.clickHint.style.opacity = "1";
    snapDialogLineBox();
    dialogRewindIfOverflow();
    updateDialogScrollHint();
    const onDone = state.typeOnDone;
    state.typeOnDone = null;
    if (onDone) onDone();
  }

  function skipTyping() {
    completeTyping();
  }

  /* ============ 历史记录 ============ */
  /* v3.5.328：历史只保留最近 MAX_HISTORY 条，超出的从头部移出——这个上限以前只存在于代码里，
     界面上从没说过，玩家玩到 200 条之后回看早期剧情只会发现「没了」却不知道为什么。
     「历史」浮层现在会写明实际条数与上限（panels.renderHistory 读 window.__game.maxHistory），
     这里保持唯一的常量来源，改上限只改这一处。 */
  function pushHistory(speaker, text, nodeId) {
    state.history.push({ speaker, text, nodeId, ts: Date.now() });
    if (state.history.length > MAX_HISTORY) state.history.shift();
  }

  /* ============ 日程UI ============ */
  function updateDayBar(node) {
    if (!node || !node.day) { if (el.dayBar) el.dayBar.style.opacity = "0"; return; }
    if (el.dayBar) {
      const dayLabel = ["", "第 1 日", "第 2 日", "第 3 日", "第 4 日", "第 5 日", "第 6 日", "第 7 日", "第 8 日", "第 9 日"][node.day] || `第 ${node.day} 日`;
      const timeLabel = { morning: "上午", noon: "中午", afternoon: "下午", evening: "傍晚", night: "夜晚" }[node.time] || "";
      el.dayBar.textContent = `${dayLabel} · ${timeLabel}`;
      el.dayBar.style.opacity = "1";
      // 循环徽章：显示当前循环次数
      if (state.loopCount > 0) el.dayBar.dataset.loop = state.loopCount;
      else delete el.dayBar.dataset.loop;
    }
  }

  /* ============ 好感度心条 ============ */
  function updateHeartBar() {
    if (!el.heartBar) return;
    const aff = state.variables.affection;
    const heroines = [
      { id: "shiyu", name: "诗雨", color: "#a8c5e8", val: aff.shiyu || 0 },
      { id: "xiazhi", name: "夏织", color: "#f0b878", val: aff.xiazhi || 0 },
      { id: "sunian", name: "苏念", color: "#c8a8e0", val: aff.sunian || 0 },
    ];
    el.heartBar.innerHTML = heroines.map(h => {
      const shown = Math.min(AFFECTION_MAX, Math.max(0, h.val));
      const pct = Math.min(100, (shown / AFFECTION_MAX) * 100);
      const hearts = Math.min(5, Math.floor(shown / 2));
      return `<div class="heart-row" title="${h.name}: ${shown}">
        <span class="heart-name" style="color:${h.color}">${h.name}</span>
        <div class="heart-track"><div class="heart-fill" style="width:${pct}%;background:${h.color}"></div></div>
        <span class="heart-hearts">${"❤".repeat(hearts)}${"♡".repeat(5 - hearts)}</span>
      </div>`;
    }).join("");
  }

  /* v3.5.210：长对白先翻页再推进。移动端正文上限 42vh 会滚动，长节点（最长 417 字）
     打字时「贴底跟随」把开头滚出视野，打完字视口停在文末——原来第一下点击直接 advance()
     跳到下一句，前面大段玩家永远读不到。现规则：
       ① 打字结束若正文已滚动，先回到文首，让玩家从头读；
       ② 点击 / 空格 / 回车 / 自动播放时，只要下面还有没看的文字，就先翻一页，翻到底才推进。 */
  function dialogOverflowRemain() {
    const t = el.dialogText;
    if (!t) return 0;
    return Math.max(0, t.scrollHeight - t.clientHeight - t.scrollTop);
  }
  /* v3.5.213：长段落还剩几页，玩家完全看不见——320×480 上 145 个长节点要翻页，
     其中 25 个要 4 页以上（最深 6 页），底部提示却只有一个「▼ 下翻」，玩家不知道
     还要点几次、也不知道自己读到第几页。现在溢出时显示「▼ 下翻 2/6」：
     总页数按翻页步长（0.82 屏）推算，当前页按已滚距离换算；翻到最后一页恢复「▼」。 */
  /* v3.5.286：翻页步长改成「把溢出量等分」。
     原先固定 0.82 屏：320×480 正文 198px、步长 162px，某节点溢出 190px 时，第二下只多露出
     28px（不到一行 32px），第三屏几乎和上一屏一样，玩家点了像没反应；实测 320 档 350 个溢出
     节点里 71 个末页新增 < 0.6 行。改成 steps = ceil(over / cap)、size = over / steps 后，
     每次翻页新增量相同且必然 ≥ cap/2（最差约 81px ≈ 2.5 行），不会出现「点了没动静」的末页。 */
  function dialogPageMetrics(t) {
    const over = t.scrollHeight - t.clientHeight;
    if (over <= 4) return null;
    const cap = Math.max(40, Math.round(t.clientHeight * 0.82));
    const steps = Math.max(1, Math.ceil(over / cap));
    return { over, cap, steps, size: over / steps };
  }
  function dialogPageInfo() {
    const t = el.dialogText;
    if (!t) return null;
    const m = dialogPageMetrics(t);
    if (!m) return { page: 1, total: 1, atEnd: true };
    const total = m.steps + 1;
    // 用四舍五入而不是向下取整：scrollTop 会被浏览器夹成整数，size = over/steps 常带小数，
    // 首翻落在 154 而 size 是 154.2 时 floor 会把它算回第 1 页（defects「下翻提示带页码」就这么红的）。
    const page = Math.min(total, Math.round(Math.max(0, t.scrollTop) / m.size) + 1);
    return { page, total, atEnd: m.over - t.scrollTop <= 4 };
  }
  /* v3.5.222：记住阅读进度，转屏/拖窗口后按比例还原。
     原先只修了提示，位置仍保留旧像素值：竖屏读到 63% → 转横屏内容变短被夹到底（100%）
     → 转回竖屏只回到 32%，等于把玩家往回甩半屏。现在按 scrollTop / 可滚动高度 记录比例，
     宽度变化后按比例还原；贴底仍贴底。布局变化引起的 scroll 夹取不当作「用户在读」。 */
  let readRatio = 0;
  let ratioSuppressUntil = 0;
  function captureReadProgress() {
    if (Date.now() < ratioSuppressUntil) return;
    const t = el.dialogText;
    if (!t) return;
    const max = t.scrollHeight - t.clientHeight;
    readRatio = max <= 0 ? 1 : Math.min(1, Math.max(0, t.scrollTop / max));
  }
  function restoreReadProgress() {
    const t = el.dialogText;
    if (!t) return;
    const max = t.scrollHeight - t.clientHeight;
    if (max <= 2) return;
    t.scrollTop = readRatio >= 0.999 ? max : Math.round(readRatio * max);
  }

  /* 底部提示条：还有没看的文字时显示「▼ 下翻 p/total」，翻到底恢复「▼」。 */
  function updateDialogScrollHint() {
    // v3.5.222：每一次滚动/翻页都顺带记住阅读比例（布局重排期间的夹取会被 suppress 挡掉）
    captureReadProgress();
    if (!el.clickHint) return;
    const info = dialogPageInfo();
    if (!info || info.atEnd || info.total <= 1) { el.clickHint.textContent = "▼"; return; }
    /* v3.5.288：只有一屏余量时不报页码。320×480@130% 的 270 个溢出节点里 132 个「一屏就能看完」
       （其中 32 个余量不足一行，最少的只多出 12px），却都写着「▼ 下翻 1/2」——玩家以为还要翻两屏，
       点一下其实已经到底；提示只该说「下面还有」。三屏以上（total ≥ 3）才报 p/total。 */
    el.clickHint.textContent = info.total >= 3 ? `▼ 下翻 ${info.page}/${info.total}` : "▼ 下翻";
  }
  function dialogScrollPage() {
    const t = el.dialogText;
    if (!t) return false;
    if (t.scrollHeight <= t.clientHeight + 2) return false;
    if (dialogOverflowRemain() <= 4) return false;
    const m = dialogPageMetrics(t);
    const step = m ? m.size : Math.max(40, Math.round(t.clientHeight * 0.82));
    // 最后一步直接贴底，避免浮点累计误差让末页只差 1~2px 又算成「还有下翻」
    const next = t.scrollTop + step;
    t.scrollTop = next >= t.scrollHeight - t.clientHeight - 1 ? t.scrollHeight : next;
    updateDialogScrollHint();
    return true;
  }
  function dialogScrollBack() {
    const t = el.dialogText;
    if (!t) return false;
    if (t.scrollHeight <= t.clientHeight + 2 || t.scrollTop <= 0) return false;
    const m = dialogPageMetrics(t);
    const step = m ? m.size : Math.max(40, Math.round(t.clientHeight * 0.82));
    t.scrollTop = Math.max(0, t.scrollTop - step);
    updateDialogScrollHint();
    return true;
  }
  /* v3.5.290：正文最后一行被切三分之一——溢出量不是行高整数倍时，静止画面最下面那行只露半截。
     320×480@130% 有 32 个节点溢出不足一行（最少 12px，`prologue_26`），读起来像「这行被裁了」。
     把可视高度按行高向下取整（≥3 行才动），最后一行永远完整；藏起来的是「整行以下」的内容，
     点一下翻页照旧能读全。没有溢出或本来就对齐时清掉内联高度，交回 CSS。 */
  function snapDialogLineBox() {
    const t = el.dialogText;
    if (!t) return;
    // 必须先撤掉上一节点留下的内联高度再量：否则量到的是已经对齐过的 168，
    // 算出来「无需调整」，反而把内联高度清成 CSS 的 197.6，半截行又回来了。
    if (t.style.maxHeight) t.style.maxHeight = "";
    const over = t.scrollHeight - t.clientHeight;
    if (over <= 2) return;
    const cs = getComputedStyle(t);
    let lh = parseFloat(cs.lineHeight);
    if (!Number.isFinite(lh) || lh <= 8) lh = (parseFloat(cs.fontSize) || 21) * 1.9;
    if (!Number.isFinite(lh) || lh <= 8) return;
    const padT = parseFloat(cs.paddingTop) || 0;
    const padB = parseFloat(cs.paddingBottom) || 0;
    const inner = t.clientHeight - padT - padB;
    const lines = Math.floor((inner + 0.5) / lh);
    if (lines < 3) return;
    const target = Math.round(padT + lines * lh + padB);
    if (t.clientHeight - target < 1) return;
    t.style.maxHeight = `${target}px`;
  }

  function dialogRewindIfOverflow() {
    const t = el.dialogText;
    if (!t) return;
    if (t.scrollHeight > t.clientHeight + 2 && t.scrollTop > 2) t.scrollTop = 0;
  }

  /* ============ 推进/跳转 ============ */
  function advance() {
    if (state.pendingInteraction || hasActiveInteractionLayer()) return;
    const node = SCRIPT[state.currentNode];
    if (!node) return;
    if (node.next) gotoNode(node.next);
  }

  function onTextComplete(node) {
    if (node.ending) {
      const sessionId = state.sessionId;
      setTimeout(() => {
        if (state.inGame && state.sessionId === sessionId && SCRIPT[state.currentNode] === node) showEnding(node.ending);
      }, 1000);
      return;
    }
    // v3.3.6：快进模式下的「跳过已读」自动连跳——仅对读过（visited>1）且无互动的纯文本节点，
    // 播完即自动推进；遇到未读节点或选项/信件/小游戏等互动节点会自动停下
    if (state.skipMode) {
      const nodeId = state.currentNode;
      // v3.4.22：perspective（视角）是「可选补充内容」，不该阻断快进——
      // 玩家想看可以点 👁（按钮常驻到离开节点），不想看就连跳过去
      // v3.5.231：echo 也要看是否真的产出过——没产出的回声不会弹层，这个节点就是纯文本，可连跳
      const echoBlocks = !!(node.echo && Saves.isEchoSaved(node.echo.id));
      const isPlain = !node.choice && !node.letter && !node.minigame && !echoBlocks
        && !node.dream && !node.scentRecall;
      if (isPlain && (state.visitedNodes[nodeId] || 0) > 1 && node.next) {
        clearTimeout(state.autoTimer);
        state.autoTimer = setTimeout(() => {
          if (!state.skipMode) return;
          // v3.5.343：面板打开时同样暂停，别在面板背后连跳
          if (state.pendingInteraction || hasActiveInteractionLayer() || isOverlayOpen()) return;
          if (state.currentNode === nodeId && SCRIPT[nodeId] === node) advance();
        }, 80);
        return;
      }
    }
    if (state.autoMode) scheduleAutoAdvance(node);
  }

  /* v3.5.210：自动播放也按「页」走——正文溢出时先翻页，翻到底才跳下一句；
     每一页分到的停留时间是整句阅读时长 ÷ 页数（417 字 4 页时约 6s/页，不再 24s 干等一屏不动）。 */
  /* v3.5.343：浮层面板（存档/设置/图鉴/收件箱…）算不算「玩家在看别处」——
     算。自动播放在面板打开期间必须暂停：玩家打开面板是为了查东西，几秒内剧情在面板背后
     连跑好几个节点，关掉时已经不知道读到哪了（实测设置面板开着 9 秒，prologue_3 → prologue_5）。 */
  function isOverlayOpen() {
    return !!(el.overlay && !el.overlay.classList.contains("hidden"));
  }
  function scheduleAutoAdvance(node) {
    clearTimeout(state.autoTimer);
    const t = el.dialogText;
    const pages = t && t.clientHeight > 0 ? Math.max(1, Math.ceil(t.scrollHeight / t.clientHeight)) : 1;
    const wait = Math.max(600, Math.round(
      autoAdvanceDelay((node.text || "").length, Saves.settings.autoDelay) / pages
    ));
    state.autoTimer = setTimeout(() => {
      // v3.5.343：面板打开时暂停（关闭时由 closeOverlay 接回排期）
      if (state.pendingInteraction || hasActiveInteractionLayer() || isOverlayOpen()) return;
      if (dialogScrollPage()) { scheduleAutoAdvance(node); return; }
      if (node.next) gotoNode(node.next);
    }, wait);
  }

  /* v3.5.177：玩法浮层退出后把焦点交还给新节点。结果面板「继续」/「跳过这个玩法」/Esc 关掉浮层时，
     原来按着的按钮与浮层一起被 cleanup 移除，焦点落回 body——读屏用户听不到下一个节点的正文，
     键盘焦点也从页面里消失。这里只在焦点确实悬空（activeElement 是 body）时补位，不抢玩家已经
     放在其它控件（顶栏菜单等）上的焦点：
     ① 对话框可见（普通对白 / 信件 / 结局）→ 立即交给 #dialog-text（tabindex=0、aria-live=polite，
        打字机结束撤掉 aria-busy 后读屏会随焦点朗读新对白，空格 / 回车照旧推进）；
     ② 对话框隐藏（选项 / 下一场玩法层）→ 等一帧看节点自己落焦点（showChoices / createShell 的 rAF），
        仍悬空再在选项区、玩法层、小游戏层里找首个可见可操作元素兜底。 */
  function focusNodeContent() {
    if (!state.inGame) return;
    const lost = () => {
      const active = document.activeElement;
      return !active || active === document.body || active === document.documentElement;
    };
    if (!lost()) return;
    const focusDialogText = () => {
      if (!el.dialogBox || el.dialogBox.classList.contains("hidden")) return false;
      if (!el.dialogText || el.dialogText.offsetParent === null) return false;
      try { el.dialogText.focus({ preventScroll: true }); } catch (_) {}
      return !lost();
    };
    if (focusDialogText()) return;
    requestAnimationFrame(() => {
      if (!lost()) return;
      if (focusDialogText()) return;
      const areas = document.querySelectorAll("#choices, .game-layer, .mg-overlay");
      for (const area of areas) {
        if (area.classList.contains("hidden") || area.offsetParent === null) continue;
        const target = Array.from(area.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )).find((node) => node.offsetParent !== null);
        if (target) {
          try { target.focus({ preventScroll: true }); } catch (_) {}
          return;
        }
      }
    });
  }

  function gotoNode(nodeId, options = {}) {
    // v3.4.98：调试/e2e 若 newGame 后立刻 gotoNode，先初始化新档并取消延后的自动开始，
    // 由本次调用决定目标节点，避免 START_NODE 的旧流程稍后覆盖。
    if (pendingNewGame) {
      pendingNewGame = null;
      startNewGameState();
    }
    if (!storyReady) {
      loadStory().then(() => gotoNode(nodeId, options)).catch(storyFailed);
      return;
    }
    const node = SCRIPT[nodeId];
    if (!node) { console.error("节点不存在:", nodeId); return; }
    // v3.4.17：同节点重复进入防重入——否则每次都会重新创建玩法浮层叠加（试玩发现-3）
    // 条件：已在游戏内、非读档恢复、且是同一个节点（读档 restoring 需要重放同节点）
    if (!options.restoring && state.inGame && state.currentNode === nodeId) {
      // v3.4.52：同节点但界面已被清理（外部清理 / 递归跳转到自身后的二次进入）时不能直接返回，
      // 否则会停在空白界面；此处按「恢复渲染」重放一次（不再累计访问与数值）。
      const blank = el.dialogBox.classList.contains("hidden") && !hasActiveInteractionLayer();
      if (!blank) return;
      options = Object.assign({}, options, { restoring: true });
    }
    const restoring = options.restoring === true;
    // v3.4.52：节点切换收掉残留的玩法浮层（此前只有 newGame/读档/后日谈会清）。
    // 仅在有活动浮层时清理：无浮层时跳过，避免给每个普通节点平白增加 DOM 查询与定时器取消
    if (hasActiveInteractionLayer()) removeActiveInteractionLayers();
    clearTimeout(state.autoTimer);
    state.currentNode = nodeId;
    state.pendingInteraction = false;
    // v3.5.165：只要真正进了一次节点（含 restoring 读档回同一节点）就换一个新序号，
    // 让此前还在等玩法包的那次占位作废（否则同一节点会开出两个 dreamweave-layer）。
    state.nodeEnterSeq = (state.nodeEnterSeq || 0) + 1;

    if (!restoring) {
      // 只有首次进入节点才应用状态变更；读档只负责恢复画面。
      state.visitedNodes[nodeId] = (state.visitedNodes[nodeId] || 0) + 1;
      // v3.5.369：跨局累计探索度，同一节点只记一次；攒够 25 个新节点落一次盘
      if (!state.exploredNodes[nodeId]) {
        state.exploredNodes[nodeId] = 1;
        exploredDirty += 1;
        if (exploredDirty >= 25) flushExploredNodes();
      }
      applyAdd(node.add);
      applySet(node.set);

      if (node.keyword) {
        const keywords = Array.isArray(node.keyword) ? node.keyword : [node.keyword];
        const unlocked = keywords.filter(keyword => Saves.unlockKeyword(keyword));
        if (unlocked.length) { flashHint(`新关键词：${unlocked.join("、")}`); playSfx("keyword"); updateGalleryBadges(); }   // v3.5.363：🔑 红点
      }
      if (node.cg_unlock) {
        if (Saves.unlockCG(node.cg_unlock)) {
          flashHint(`新 CG：${(window.CGS || []).find(c => c.id === node.cg_unlock)?.title || ""}`);
          updateGalleryBadges();   // v3.5.363：🖼️ 红点
        }
      }
      if (node.memory && !Saves.isMemoryUnlocked(node.memory.id)) {
        if (Saves.saveMemory(node.memory.id, node.memory.text, node.memory.title)) {
          flashHint(`✦ 记忆片段：${node.memory.title || node.memory.id}`);
          playSfx("memory");
        }
      }
      if (node.inbox) {
        const list = Array.isArray(node.inbox) ? node.inbox : [node.inbox];
        list.forEach((m) => {
          if (Saves.saveInbox(m)) flashHint(`📩 新消息：${m.from || "未知"}`);
        });
        updateInboxBadge();
      }
      if (node.moment) {
        const list = Array.isArray(node.moment) ? node.moment : [node.moment];
        list.forEach((mid) => {
          /* v3.5.351：此前这里直接念内部 id —— 实测提示条上写着「🌸 新动态：m_d1_shiyu」，
             玩家读不懂那是谁、（更看不懂那不是中文）。改成「谁 发了新动态」，
             查不到人物时退到不带内部信息的「有新动态」。 */
          if (Saves.addMoment(mid)) {
            const mom = (window.MOMENTS || []).find((x) => x.id === mid);
            const who = mom && CHARACTERS[mom.char] ? CHARACTERS[mom.char].name : "";
            flashHint(who ? `🌸 ${who} 发了新动态` : "🌸 朋友圈有新动态");
          }
        });
        updateMomentsBadge();
      }
      if (node.personality) {
        for (const dim in node.personality) Saves.addPersonality(dim, node.personality[dim]);
      }
      if (node.echoSave) {
        const list = Array.isArray(node.echoSave) ? node.echoSave : [node.echoSave];
        list.forEach(e => {
          Saves.saveEcho(e.id, e.text, e.ctx);
        });
      }
      deliverTimecapsules(nodeId);

      // 自动存档：推进到新节点即静默记录最后位置（读档恢复 restoring 时不写）
      autoSave();
    }

    // 环境线索属于画面状态，读档时也必须重新渲染。
    renderClues(node);

    if (restoring) {
      updateInboxBadge();
    }

    // 循环文本：根据 loopCount 显示不同文本
    let displayNode = node;
    if (node.loopText && Array.isArray(node.loopText)) {
      const idx = Math.min(state.loopCount, node.loopText.length - 1);
      displayNode = Object.assign({}, node, { text: node.loopText[idx] });
    }

    // 条件节点
    if (node.if) {
      const cond = node.if;
      let value;
      if (cond.var === "_playCount") value = state.playCount;
      else if (cond.var === "_visitedCount") value = Object.keys(state.visitedNodes).length;
      else if (cond.var === "_lastScore") value = state.variables.lastMinigameScore || 0;
      else value = getByPath(state.variables, cond.var);
      let matched = false;
      if (cond.gte !== undefined) matched = (value >= cond.gte);
      else if (cond.eq !== undefined) matched = (value === cond.eq);
      else if (cond.gt !== undefined) matched = (value > cond.gt);
      else if (cond.flag !== undefined) matched = !!Saves.getFlag(cond.flag, false);
      else if (cond.ending !== undefined) matched = Saves.isEndingUnlocked(cond.ending);
      // v3.5.121：条件分支只从 node.if 内部读（then/else 都在 if 对象里），
      // 旧代码读 node.else 恒为 undefined —— 21 个条件门的 else 支全部静默失效、卡死在门节点上。
      // 兼容旧写法：if 内缺失时回退到节点级 then/else。
      const thenTarget = cond.then !== undefined ? cond.then : node.then;
      const elseTarget = cond.else !== undefined ? cond.else : node.else;
      if (matched) {
        if (thenTarget !== undefined) gotoNode(thenTarget, options);
        else console.warn("条件节点缺少 then 分支:", nodeId);
      } else if (elseTarget !== undefined) {
        gotoNode(elseTarget, options);
      } else {
        console.warn("条件节点缺少 else 分支:", nodeId);
      }
      return;
    }

    // 信件节点
    if (node.letter) {
      playSfx("letter");
      setScene(node.bg);
      renderCharacters(node);
      el.dialogBox.classList.remove("hidden");
      const speakerMeta = getCharacterMeta(node.speaker);
      const speakerName = node.speaker ? (speakerMeta?.name || node.speaker) : "";
      el.speaker.textContent = speakerName;
      el.speaker.style.display = speakerName ? "" : "none";   // v3.4.36 P2：同主对话路径
      el.dialogBox.classList.remove("hidden");
      const sessionId = state.sessionId;
      state.pendingInteraction = true;
      typewriter(displayNode.text || "", () => {
        setTimeout(() => {
          if (state.inGame && state.sessionId === sessionId && state.currentNode === nodeId) {
            state.pendingInteraction = false;
            showLetter(node.letter, nodeId);
          }
        }, 400);
      });
      updateDayBar(node);
      updateHeartBar();
      return;
    }

    // 选项节点
    if (node.choice) {
      setScene(node.bg);
      renderCharacters(node);
      el.dialogBox.classList.add("hidden");
      showChoices(node.choice, nodeId);
      updateDayBar(node);
      updateHeartBar();
      return;
    }

    // 迷你游戏节点
    if (node.minigame) {
      setScene(node.bg);
      renderCharacters(node);
      el.dialogBox.classList.add("hidden"); // v3.3.5：与 letter/choice 节点一致，隐藏对话框
      runMinigame(node.minigame, nodeId);
      updateDayBar(node);
      updateHeartBar();
      return;
    }

    // v0.5.0 梦境节点
    if (node.dream) {
      setScene(node.bg);
      renderCharacters(node);
      enterDream(node.dream, nodeId);
      updateDayBar(node);
      updateHeartBar();
      return;
    }

    // v0.7.0 气味闪回触发节点
    if (node.scentRecall) {
      setScene(node.bg);
      renderCharacters(node);
      triggerScentRecall(node.scentRecall, nodeId);
      updateDayBar(node);
      updateHeartBar();
      return;
    }

    // v3.5.114 后日谈明信片 / 时间线：此前走下面的通用分发，玩法层直接盖住对话框，
    // `afterword_postcard` / `afterword_timeline` 的引导段玩家从未看到。与 triage 一致，
    // 先把节点文本读完（打字机 + 400ms），再拉起玩法。
    if (node.postcard) {
      setScene(node.bg);
      renderCharacters(node);
      el.dialogBox.classList.remove("hidden");
      const sessionId = state.sessionId;
      state.pendingInteraction = true;
      typewriter(displayNode.text || "", () => {
        setTimeout(() => {
          if (state.inGame && state.sessionId === sessionId && state.currentNode === nodeId) {
            state.pendingInteraction = false;
            window.GameKit?.run("postcard", node.postcard, nodeId);
          }
        }, 400);
      });
      updateDayBar(node);
      updateHeartBar();
      return;
    }

    // v3.5.114 后日谈时间线：同上，先让玩家读到「我们把明信片摊在桌上」再开玩法。
    if (node.timeline) {
      setScene(node.bg);
      renderCharacters(node);
      el.dialogBox.classList.remove("hidden");
      const sessionId = state.sessionId;
      state.pendingInteraction = true;
      typewriter(displayNode.text || "", () => {
        setTimeout(() => {
          if (state.inGame && state.sessionId === sessionId && state.currentNode === nodeId) {
            state.pendingInteraction = false;
            window.GameKit?.run("timeline", node.timeline, nodeId);
          }
        }, 400);
      });
      updateDayBar(node);
      updateHeartBar();
      return;
    }

    // v2.7.3 后日谈回信分拣
    if (node.triage) {
      setScene(node.bg);
      renderCharacters(node);
      el.dialogBox.classList.remove("hidden");
      const sessionId = state.sessionId;
      state.pendingInteraction = true;
      typewriter(displayNode.text || "", () => {
        setTimeout(() => {
          if (state.inGame && state.sessionId === sessionId && state.currentNode === nodeId) {
            state.pendingInteraction = false;
            window.GameKit?.run("triage", node.triage, nodeId);
          }
        }, 400);
      });
      updateDayBar(node);
      updateHeartBar();
      return;
    }

    // v2.7.4 后日谈留言墙
    if (node.wall) {
      setScene(node.bg);
      renderCharacters(node);
      el.dialogBox.classList.remove("hidden");
      const sessionId = state.sessionId;
      state.pendingInteraction = true;
      typewriter(displayNode.text || "", () => {
        setTimeout(() => {
          if (state.inGame && state.sessionId === sessionId && state.currentNode === nodeId) {
            state.pendingInteraction = false;
            window.GameKit?.run("wall", node.wall, nodeId);
          }
        }, 400);
      });
      updateDayBar(node);
      updateHeartBar();
      return;
    }

    // v2.7.6 后日谈校刊校对
    if (node.proofread) {
      setScene(node.bg);
      renderCharacters(node);
      el.dialogBox.classList.remove("hidden");
      const sessionId = state.sessionId;
      state.pendingInteraction = true;
      typewriter(displayNode.text || "", () => {
        setTimeout(() => {
          if (state.inGame && state.sessionId === sessionId && state.currentNode === nodeId) {
            state.pendingInteraction = false;
            window.GameKit?.run("proofread", node.proofread, nodeId);
          }
        }, 400);
      });
      updateDayBar(node);
      updateHeartBar();
      return;
    }

    // 通用玩法分发：所有经 GameKit 注册的已迁移玩法（js/games/*.js）在此统一触发。
    // 带打字机前置的特殊玩法（postcard / timeline / triage / wall / proofread）已在上方各自分支处理；
    // 尚未迁移的玩法仍走上方各自的 if (node.xxx) 分支——它们的类型不在注册表里，不会被此循环命中。
    if (window.GameKit) {
      for (const type of window.GameKit.types()) {
        if (node[type]) {
          setScene(node.bg);
          renderCharacters(node);
          window.GameKit.run(type, node[type], nodeId);
          updateDayBar(node);
          updateHeartBar();
          return;
        }
      }
    }

    // 普通节点/结局节点
    setScene(node.bg);
    renderCharacters(node);

    const speakerMeta = getCharacterMeta(node.speaker);
    const speakerName = node.speaker ? (speakerMeta?.name || node.speaker) : "";
    el.speaker.textContent = speakerName;
    // v3.4.36 P2：旁白（无 speaker）时隐藏名牌——此前残留一个空灰条悬在对话框左上
    el.speaker.style.display = speakerName ? "" : "none";
    /* v3.5.384 对比度：名牌原来是直接铺角色主题色渐变 + 白字 —— 夏织的橙（#f0b878→#d8905c）
       配上 18px 白字实测只有 2.19:1，夏织说话时玩家几乎看不清是谁在说。
       这里把渐变的两个色各压到 55% 亮度（色相不变，仍一眼认得出是谁），白字回到 5 以上。
       配色仍按角色区分，只是整体压深一档。 */
    const darkenHex = (hex, k = 0.55) => {
      const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
      if (!m) return hex;
      const n = parseInt(m[1], 16);
      return `rgb(${Math.round(((n >> 16) & 255) * k)}, ${Math.round(((n >> 8) & 255) * k)}, ${Math.round((n & 255) * k)})`;
    };
    el.speaker.style.background = speakerName
      ? `linear-gradient(135deg, ${darkenHex(speakerMeta?.color || "#d87090")}, ${darkenHex(speakerMeta?.accent || "#b8608a")})`
      : "rgba(40,40,60,0.7)";
    el.dialogBox.classList.remove("hidden");

    // 视角切换支持：节点定义了 perspective 时显示切换按钮
    renderPerspectiveButton(node);

    // v0.6.0 回声触发：节点定义 echo 时，在文本完成后弹出回声
    // v3.5.231：回声必须「玩家真的说过」才弹。echo 节点只写了引用哪句、给哪些回应，
    // 是否产出过由前序节点的 echoSave 落盘决定；旧代码只判 node.echo 就无条件弹，
    // 没走过图书馆涂鸦分支的玩家半夜也会看到「你曾经说过：敢」，被迫回答一句自己没说过的话，
    // 还会把这条回应写进回响记录。现在先查 Saves.isEchoSaved，没产出就按普通节点推进。
    if (node.echo && Saves.isEchoSaved(node.echo.id)) {
      const sessionId = state.sessionId;
      state.pendingInteraction = true;
      typewriter(displayNode.text || "", () => {
        onTextComplete(node);
        setTimeout(() => {
          if (state.inGame && state.sessionId === sessionId && state.currentNode === nodeId) {
            state.pendingInteraction = false;
            triggerEcho(node.echo, nodeId);
          }
        }, 600);
      });
    } else {
      typewriter(displayNode.text || "", () => onTextComplete(node));
    }

    if (speakerName && displayNode.text) pushHistory(speakerName, displayNode.text, nodeId);
    else if (displayNode.text) pushHistory("旁白", displayNode.text, nodeId);

    updateDayBar(node);
    updateHeartBar();
    updateLoopBadge();
  }

  /* ============ 视角切换 ============ */
  let perspectiveBtn = null;
  function renderPerspectiveButton(node) {
    if (perspectiveBtn) { perspectiveBtn.remove(); perspectiveBtn = null; }
    if (!node.perspective) return;
    // v3.4.20：解锁条件字段改名 requiresMemoryId（此前叫 memory，与"定义记忆"语义混淆，
    // 且会被 memory 唯一性契约误报）；requiresMemory: false 仍表示无条件可看
    // v3.4.23：门槛支持数组——互斥分支记忆（如苏念「用力/安静」二选一）任一解锁即可
    const gate = node.perspective.requiresMemoryId || node.perspective.memory;
    const gates = Array.isArray(gate) ? gate : gate ? [gate] : [];
    const gateOpen = gates.length === 0 || gates.some((g) => Saves.isMemoryUnlocked(g));
    if (!gateOpen && node.perspective.requiresMemory !== false) return;
    perspectiveBtn = document.createElement("button");
    perspectiveBtn.id = "perspective-btn";
    perspectiveBtn.innerHTML = "👁";
    perspectiveBtn.style.cssText = "position:absolute;right:14px;bottom:160px;width:44px;height:44px;border-radius:50%;background:rgba(20,18,32,0.8);border:1px solid rgba(255,200,220,0.5);color:#ffd8e4;font-size:18px;cursor:pointer;z-index:20;transition:transform 0.2s;backdrop-filter:blur(6px);";
    perspectiveBtn.title = "切换视角";
    perspectiveBtn.onmouseenter = () => perspectiveBtn.style.transform = "scale(1.1)";
    perspectiveBtn.onmouseleave = () => perspectiveBtn.style.transform = "scale(1)";
    perspectiveBtn.onclick = () => showPerspective(node.perspective);
    document.getElementById("game").appendChild(perspectiveBtn);
  }

  function showPerspective(p) {
    let layer = document.getElementById("perspective-layer");
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "perspective-layer";
      // v3.3.5：补 class（以 -layer 结尾），使 hasActiveInteractionLayer 能识别——此前
      // 视角浮层开着时按空格/回车会误推进剧情、返回标题的通用清理也覆盖不到它
      layer.className = "perspective-layer";
      // v3.5.400：内联样式收编进 CSS（.perspective-layer / .perspective-card 等）。
      // 原来 padding:40px + align/justify center + overflow:visible，长独白在 320×480@130%
      // 实测卡片顶 -39（「❝ 内心独白 ❞」整行在屏外）、底 519（超底 39）、「合上」按钮 440–482
      // 被裁掉 2px，层内完全不可滚。现在由 CSS 负责布局与矮屏档（顶端对齐 + 层内可滚）。
      layer.style.cssText = "position:absolute;inset:0;background:rgba(10,5,20,0.85);backdrop-filter:blur(8px);z-index:30;";
      layer.onclick = (e) => { if (e.target === layer) layer.remove(); };
      document.getElementById("game").appendChild(layer);
    }
    layer.innerHTML = "";
    const card = document.createElement("div");
    card.className = "perspective-card";
    const tag = document.createElement("div");
    tag.className = "perspective-tag";
    tag.textContent = "❝ 内心独白 ❞";
    const who = document.createElement("div");
    who.className = "perspective-who";
    who.textContent = p.who || "——";
    const text = document.createElement("div");
    text.className = "perspective-text";
    text.textContent = p.text;
    const close = document.createElement("button");
    close.className = "perspective-close";
    close.textContent = "合上";
    close.onclick = () => layer.remove();
    card.appendChild(tag); card.appendChild(who); card.appendChild(text); card.appendChild(close);
    layer.appendChild(card);
    if (p.memory && !Saves.isMemoryUnlocked(p.memory)) {
      Saves.saveMemory(p.memory, p.text, p.memoryTitle);
      flashHint(`✦ 解锁视角记忆`);
    }
  }

  /* ============ 循环徽章 ============ */
  function updateLoopBadge() {
    if (!el.dayBar) return;
    if (state.loopCount > 0) {
      el.dayBar.dataset.loop = state.loopCount;
    }
  }

  /* ============ 选项 ============ */
  function showChoices(choice, currentNodeId) {
    el.choices.innerHTML = "";
    el.choices.classList.remove("hidden");

    const prompt = document.createElement("div");
    // v3.5.199：提示语原先绝对定位在 #choices 的 18% 处——320×480 下三个选项从 y=140 起排，
    // 提示语正好压在最上面那个选项上，把「文艺社 · 帮林诗雨排剧本」整个盖住，点不动（实测元素
    // 命中 DIV 而非按钮）。改为正常流里的第一条内容：无论几个选项都不会互相遮挡。
    prompt.style.cssText = "pointer-events:none;flex:0 0 auto;max-width:90vw;text-align:center;font-size:calc(20px * var(--ui-scale, 1));letter-spacing:3px;color:#ffd8e4;text-shadow:0 2px 8px rgba(0,0,0,0.8);";
    prompt.textContent = choice.prompt || "请选择";
    el.choices.appendChild(prompt);

    // 循环解锁的额外选项
    let options = choice.options.slice();
    if (choice.loopChoice && Array.isArray(choice.loopChoice)) {
      choice.loopChoice.forEach((extra) => {
        // v3.5.368：`orEnding` —— 真结局会把 loopCount 清零，于是「打过真结局」的玩家
        // loopCount 反而比新人还低，循环解锁项（d2 樱花树记忆 / 学姐问个明白）全部消失。
        // 已解锁该结局时视为与「loopCount 达标」等价：走过那些路，就该还能再走。
        const byLoop = state.loopCount >= (extra.minLoop ?? 1);
        const byEnding = extra.orEnding ? Saves.isEndingUnlocked(extra.orEnding) : false;
        if (byLoop || byEnding) options.push(extra);
      });
    }

    options.forEach((opt) => {
      // 多周目解锁隐藏选项
      if (opt.requires && !opt.requires()) return;
      // 合成关键词解锁的隐藏选项
      if (opt.requires_compose && !Saves.isComposed(opt.requires_compose)) return;
      // 记忆解锁的隐藏选项
      if (opt.requires_memory && !Saves.isMemoryUnlocked(opt.requires_memory)) return;
      // 结局解锁的隐藏选项
      if (opt.requires_ending && !Saves.isEndingUnlocked(opt.requires_ending)) return;
      // v3.5.368：任一结局已解锁即可（`requires_ending` 只认一个或多个中任意一个）
      if (opt.requires_ending_any
          && !opt.requires_ending_any.some((id) => Saves.isEndingUnlocked(id))) return;
      const btn = document.createElement("button");
      btn.className = "choice-btn";
      if (opt.composed) btn.classList.add("composed-choice");
      // 二周目彩蛋
      if (state.playCount >= 1 && opt.easter && state.visitedNodes[opt.next] > 0) {
        btn.textContent = opt.text + " ♪";
      } else {
        btn.textContent = opt.text;
      }
      btn.onclick = () => {
        playSfx("click");
        el.choices.classList.add("hidden");
        el.choices.innerHTML = "";
        applyAdd(opt.add);
        applySet(opt.set);
        // v3.3.27 选择回响：带 value 的选项落盘，历史面板「回响」Tab 可回看
        if (opt.value) {
          Saves.saveLetter("echo:" + currentNodeId, { value: opt.value, text: opt.text });
        }
        gotoNode(opt.next);
      };
      el.choices.appendChild(btn);
    });
    // v3.3.10：键盘无障碍——给选项容器补语义，并把焦点落到首个可选项
    // （方向键在选项间移动、Enter/Space 确认、数字键快选由全局 keydown 处理）
    el.choices.setAttribute("role", "group");
    el.choices.setAttribute("aria-label", choice.prompt || "请选择");
    Array.from(el.choices.querySelectorAll("button")).forEach((b, i) => {
      if (i < 9 && !b.disabled) b.setAttribute("aria-keyshortcuts", String(i + 1));
    });
    requestAnimationFrame(() => {
      const first = Array.from(el.choices.querySelectorAll("button"))
        .find((b) => !b.disabled && b.offsetParent !== null);
      if (first) first.focus();
      /* v3.5.448：选项层在矮屏 + 大字号下会溢出（844×390@130% 实测 4 个选项总高 415px > 视口 390，
         第 4 项「天台透气」bottom=405）。#choices 本来就是 inset:0 的 overflow-y:auto，能滚，
         但此前**没有任何「还能往下」的提示** —— 玩家看到的是一个半截按钮，以为没排好。
         这里按项目统一口径接公共工具（fade-start / fade-end 双向），内容一屏放得下时一律不挂类。
         重建（每次 showChoices 都清空重排）后重新 bind，refresh 交给 resize 处理器统一重算。 */
      el.choices.__sakuraFadeRefresh = window.SakuraScrollFade?.bind(el.choices) || null;
    });
  }

  /* v3.5.111：合成台里新合成一个关键词后，若当前正停在一个选择上，关闭浮层时重绘选项。
     否则玩家在 true_choice 现场合成「樱花信」，刚解锁的隐藏项也不会出现，只能退出重进才生效。 */
  let composeDirty = false;
  window.addEventListener("gayme:compose", () => { composeDirty = true; });
  function refreshChoicesAfterCompose() {
    if (!composeDirty) return;
    composeDirty = false;
    if (!state.inGame) return;
    const node = SCRIPT[state.currentNode];
    if (!node || !node.choice) return;
    if (el.choices.classList.contains("hidden")) return;
    showChoices(node.choice, state.currentNode);
  }

  /* ============ 信件系统 ============ */
  // v3.5.218：手机软键盘会盖住自由写信的输入框和「✉ 寄出」。
  // iOS 不缩 layout viewport，键盘直接盖住下半屏；Android 缩 visualViewport，内容被挤压重叠。
  // 统一按 visualViewport 算键盘占高，把 #choices 的底部留出同样的高度，内容自然上移到可见区。
  let letterKbTimer = null;
  function clearLetterKeyboardPad() {
    clearTimeout(letterKbTimer);
    letterKbTimer = null;
    if (window.__letterKbHandler && window.visualViewport) {
      window.visualViewport.removeEventListener("resize", window.__letterKbHandler);
      window.visualViewport.removeEventListener("scroll", window.__letterKbHandler);
    }
    window.__letterKbHandler = null;
    if (el.choices) {
      el.choices.style.paddingBottom = "";
      el.choices.classList.remove("kb-open");
      const ta = el.choices.querySelector("textarea");
      if (ta) ta.style.height = "";
    }
  }
  function bindLetterKeyboardPad(wrap, ta, btn) {
    clearLetterKeyboardPad();
    const vv = window.visualViewport;
    if (!vv) return;
    const apply = () => {
      // 键盘高度 = 布局视口高 - 可视视口底边（含 offsetTop，兼容 iOS 整体上移）
      const kb = Math.max(0, window.innerHeight - (vv.height + vv.offsetTop));
      el.choices.style.paddingBottom = kb > 60 ? `${Math.round(kb)}px` : "";
      // v3.5.218：320×480 / 844×390 这两档，只留底部空间也放不下（内容约 280px，可用只剩 170–220px），
      // 所以键盘弹出时同步压缩：收起副标题、字号降一档、输入框收到 56px，保证输入框和寄出键都在键盘上方。
      if (kb > 60) {
        el.choices.classList.add("kb-open");
        ta.style.height = "clamp(56px, 16vh, 96px)";
      } else {
        el.choices.classList.remove("kb-open");
        ta.style.height = "";
      }
      // 键盘弹出后把输入块滚到可视区中间，避免只剩半截
      if (kb > 60) {
        if (letterKbTimer) clearTimeout(letterKbTimer);
        letterKbTimer = setTimeout(() => {
          try { wrap.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (_) { wrap.scrollIntoView(false); }
        }, 80);
      }
    };
    window.__letterKbHandler = apply;
    vv.addEventListener("resize", apply);
    vv.addEventListener("scroll", apply);
    // 聚焦/输入时主动滚一次：部分浏览器键盘弹出不触发 resize
    ta.addEventListener("focus", () => setTimeout(apply, 260));
    ta.addEventListener("input", () => btn.scrollIntoView({ block: "nearest" }));
  }

  function showLetter(letter, currentNodeId) {
    el.choices.innerHTML = "";
    el.choices.classList.remove("hidden");
    // v3.5.202：这里原来和 showChoices 一样用绝对定位浮字（14%/20%），矮屏下副标题 20% 会压到
    // 主标题 14% 的落款上（844×390 实测重叠 8px），输入框又固定 26% 起步，屏高再小就没法滚。
    // 改成正常流：标题、副标题、输入块/选项依次排，由 #choices 的 safe center + overflow-y 兜住。
    const prompt = document.createElement("div");
    prompt.style.cssText = "pointer-events:none;flex:0 0 auto;max-width:90vw;text-align:center;font-size:calc(22px * var(--ui-scale, 1));letter-spacing:4px;color:#ffd8e4;text-shadow:0 2px 8px rgba(0,0,0,0.8);";
    prompt.className = "letter-prompt";   // v3.5.218：键盘弹出时要能压字号
    prompt.textContent = letter.prompt || "请选择";
    el.choices.appendChild(prompt);

    /* v3.5.431：信件 UI 一打开就必须收起对话框。
       #choices 是 inset:0 的全屏层（rgba(10,8,18,0.66) + blur(4px)），原来 showLetter 不隐藏 #dialog-box，
       于是本节点刚打完的对白整块留在暗层底下 —— 320×480@130% 实测对话框 316~466 与选项按钮完全重叠，
       正文中心的 elementFromPoint 直接是 BUTTON#.choice-btn：玩家看到的是「按钮压着半透明灰字」，
       既读不全又显脏（qa-results/click-fail-431diag2-155.png）。
       对白不能白白丢：在 prompt 下补一行「上一句」引用（两行截断），信息留在屏上，残影消失。 */
    const lastLine = ((el.dialogText && el.dialogText.textContent) || "").trim();
    if (lastLine) {
      const quote = document.createElement("div");
      quote.className = "letter-lastline";
      quote.textContent = `上一句：${lastLine}`;
      el.choices.appendChild(quote);
    }
    el.dialogBox.classList.add("hidden");

    const subPrompt = document.createElement("div");
    subPrompt.style.cssText = "pointer-events:none;flex:0 0 auto;font-size:calc(14px * var(--ui-scale, 1));color:rgba(255,200,220,0.6);letter-spacing:2px;";
    subPrompt.className = "letter-sub";   // v3.5.218：键盘弹出时直接收起
    subPrompt.textContent = "—— 回信 ——";
    el.choices.appendChild(subPrompt);

    // 自由书写模式：玩家自己打字写信
    if (letter.type === "free") {
      const wrap = document.createElement("div");
      wrap.style.cssText = "flex:0 0 auto;width:min(560px,90vw);display:flex;flex-direction:column;gap:12px;align-items:stretch;";
      const ta = document.createElement("textarea");
      ta.placeholder = letter.hint || "在此写下你想说的话…";
      ta.style.cssText = "width:100%;height:clamp(96px,26vh,140px);padding:16px;background:rgba(20,15,30,0.85);border:1px solid rgba(255,200,220,0.3);border-radius:10px;color:#ffe8f0;font-family:inherit;font-size:calc(max(16px, 15px * var(--ui-scale, 1)));line-height:1.8;letter-spacing:1px;resize:none;";
      ta.maxLength = 200;
      ta.setAttribute("enterkeyhint", "send");
      ta.setAttribute("autocapitalize", "off");
      wrap.appendChild(ta);

      const hint = document.createElement("div");
      // v3.5.383：同类低 alpha 提示（12px 比 13px 更吃力），一并提到 0.62
      hint.style.cssText = "font-size:calc(12px * var(--ui-scale, 1));color:rgba(255,200,220,0.62);text-align:right;letter-spacing:1px;";
      // v3.5.340：把「回车能寄出」写出来，否则玩家不会去试
      hint.textContent = "0 / 200";
      hint.title = "Enter 寄出 · Shift+Enter 换行";
      /* v3.5.332：打字过程中把草稿落到本地（防抖 350ms）。
         此前写一半回标题/刷新就全丢 —— 200 字的信重写代价很高，而玩家以为「还没寄应该还在」。
         防抖避免每敲一个字都写一次 localStorage；寄出时清掉（见下方 sendBtn）。 */
      let draftTimer = 0;
      const flushDraft = () => {
        clearTimeout(draftTimer);
        draftTimer = 0;
        try { Saves.saveLetterDraft(letter.id, ta.value); } catch (e) {}
      };
      ta.oninput = () => {
        hint.textContent = `${ta.value.length} / 200`;
        // v3.5.339：到顶时计数变色，长信写满一眼能看出「已经不能再加了」
        hint.style.color = ta.value.length >= ta.maxLength ? "rgba(255,150,170,0.95)" : "";
        clearTimeout(draftTimer);
        draftTimer = setTimeout(flushDraft, 350);
      };
      /* v3.5.339：粘贴超长文本被 maxlength 静默截断 —— 实测粘贴 336 字只进 200 字，
         字数计数虽然显示「200 / 200」，但玩家以为自己整段都贴上去了，后半截悄悄没了。
         这里在粘贴时先算「要写进去多少字」，超出就明确告知被截了多少。 */
      ta.addEventListener("paste", (ev) => {
        const pasted = ((ev.clipboardData || window.clipboardData)?.getData("text")) || "";
        const selected = Math.max(0, (ta.selectionEnd || 0) - (ta.selectionStart || 0));
        const willBe = ta.value.length - selected + pasted.length;
        if (willBe > ta.maxLength) {
          const dropped = willBe - ta.maxLength;
          // 等浏览器完成原生粘贴/截断再提示，避免与默认行为抢时序
          setTimeout(() => flashAction(`最多 ${ta.maxLength} 字：超出的 ${dropped} 字没有写入，可拆成两封`), 0);
        }
      });
      /* v3.5.331：从回响页「改回这一版」跳回来的，把那一版正文填进来（含字数计数同步）。
         只在 letter.id 对上时消费，玩家中途跑去别的信不会被误填。
         v3.5.332：「改回某一版」优先于上次没寄出的草稿 —— 玩家是明确点了那一版才回来的。 */
      const pendingDraft = takePendingLetterDraft(letter.id);
      if (pendingDraft) {
        fillLetterDraft(ta, pendingDraft);
        // 这一刻 textarea 还没挂进文档，focus 要等一帧后才有意义
        setTimeout(() => { try { ta.focus({ preventScroll: true }); } catch (e) {} }, 80);
      } else {
        const savedDraft = Saves.getLetterDraft(letter.id);
        if (savedDraft && savedDraft.text) {
          fillLetterDraft(ta, savedDraft.text);
          flashAction("已带出上次没寄出的草稿");
          setTimeout(() => { try { ta.focus({ preventScroll: true }); } catch (e) {} }, 80);
        }
      }
      wrap.appendChild(hint);

      const sendBtn = document.createElement("button");
      sendBtn.textContent = "✉ 寄出";
      sendBtn.className = "choice-btn";
      sendBtn.style.cssText = "padding:12px 28px;background:linear-gradient(135deg, rgba(180,80,120,0.6), rgba(140,60,160,0.6));border:1px solid rgba(255,200,220,0.5);border-radius:10px;color:#ffd8e4;font-family:inherit;font-size:calc(15px * var(--ui-scale, 1));letter-spacing:4px;cursor:pointer;";
      sendBtn.onclick = () => {
        const content = ta.value.trim();
        if (!content) { flashAction("信件不能为空"); return; }
        // 关键词检测：按命中关键词的个数决定回信分支（v3.5.112；v3.5.113 抽到 Saves.rankReplies）
        // 旧写法取「第一个命中的分支」，玩家写「我想写下那年春天」会先撞上「写下」被判成勇敢；
        // 改成命中数多的分支优先，同分才按配置顺序，判断依据更接近信里真正写了什么。
        // 收件箱自由回复（ui/panels.js）共用同一函数，避免两套判定慢慢走偏。
        clearLetterKeyboardPad();   // v3.5.218：离开信件必须清掉键盘避让，否则下一页底部空一块
        const matched = Saves.rankReplies(letter.matchings, content);
        // 保存信件内容
        Saves.saveLetter(letter.id, { content, matched: matched.map(m => m.id) });
        // v3.5.332：既然寄出去了，草稿就没有意义了 —— 立刻清掉并停下防抖，避免 350ms 后又把草稿写回来
        clearTimeout(draftTimer);
        draftTimer = 0;
        try { Saves.clearLetterDraft(letter.id); } catch (e) {}
        // v3.5.326：自由写信寄出后此前屏幕上没有任何反馈——信一寄出就直接跳下一段剧情，
        // 玩家分不清「寄出去了」还是「点漏了」。与收件箱自由回复的口径对齐：命中分支时念这次
        // 回信解锁的记忆标题（不含内部 id），没命中就给一句「信件已寄出」。
        flashAction(matched.length > 0
          ? `✦ 已寄出 · ${matched[0].memoryTitle || matched[0].title || "有回应"}`
          : "✦ 信件已寄出");
        // 给出回信
        const reply = matched.length > 0 ? matched[0] : (letter.defaultReply || { next: currentNodeId });
        el.choices.classList.add("hidden");
        el.choices.innerHTML = "";
        // 解锁记忆（如果配对中包含）：memory 规范为字符串 id，兼容旧数据对象格式
        if (reply.memory) {
          const memId = typeof reply.memory === "string" ? reply.memory : reply.memory.id;
          if (!Saves.isMemoryUnlocked(memId)) Saves.saveMemory(memId, content, reply.memoryTitle);
        }
        gotoNode(reply.next);
      };
      wrap.appendChild(sendBtn);
      /* v3.5.340：软键盘右下角那颗键一直标着「发送」（enterkeyhint="send"），但代码里没有
         任何 Enter 处理 —— 手机玩家按「发送」只换来一个换行，以为寄出去了、结果什么都没发生。
         现在补上：Enter 寄出、Shift/Alt+Enter 换行；组合输入（拼音选词）期间按 Enter 是确认
         候选词，绝不能当寄出（isComposing / keyCode 229 两道判断，Safari 老版本只给后者）。 */
      ta.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        if (e.isComposing || e.keyCode === 229) return;
        if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;   // 留给换行/系统快捷键
        e.preventDefault();
        sendBtn.click();
      });
      el.choices.appendChild(wrap);
      bindLetterKeyboardPad(wrap, ta, sendBtn);   // v3.5.218 软键盘遮挡
      return;
    }

    // 经典选项模式
    clearLetterKeyboardPad();   // v3.5.218：切到选项式信件时收掉可能残留的键盘避让
    let options = letter.options.slice();
    if (letter.loopChoice && Array.isArray(letter.loopChoice)) {
      letter.loopChoice.forEach((extra) => {
        // 口径与节点 choice 一致（v3.5.368 加 orEnding）
        const byLoop = state.loopCount >= (extra.minLoop ?? 1);
        const byEnding = extra.orEnding ? Saves.isEndingUnlocked(extra.orEnding) : false;
        if (byLoop || byEnding) options.push(extra);
      });
    }
    options.forEach((opt) => {
      if (opt.requires && !opt.requires()) return;
      if (opt.requires_compose && !Saves.isComposed(opt.requires_compose)) return;
      if (opt.requires_memory && !Saves.isMemoryUnlocked(opt.requires_memory)) return;
      if (opt.requires_ending && !Saves.isEndingUnlocked(opt.requires_ending)) return;
      if (opt.requires_ending_any
          && !opt.requires_ending_any.some((id) => Saves.isEndingUnlocked(id))) return;
      const btn = document.createElement("button");
      btn.className = "choice-btn";
      btn.style.background = "linear-gradient(135deg, rgba(60,40,80,0.85), rgba(80,60,100,0.85))";
      btn.textContent = "✉ " + opt.text;
      btn.onclick = () => {
        Saves.saveLetter(letter.id, opt.value);
        el.choices.classList.add("hidden");
        el.choices.innerHTML = "";
        gotoNode(opt.next);
      };
      el.choices.appendChild(btn);
    });
  }

  /* ============ 迷你游戏 ============ */
  async function runMinigame(gameType, currentNodeId) {
    const sessionId = state.sessionId;
    if (!window.Minigames) {
      console.warn("Minigames 模块未加载，跳过");
      const node = SCRIPT[currentNodeId];
      if (node && node.next) gotoNode(node.next);
      return;
    }
    // v3.4.13 已读快通：快进中已读的基础小游戏直接按中性分收尾（不挂浮层）
    if (state.skipMode && (state.visitedNodes[currentNodeId] || 0) > 1) {
      state.variables.lastMinigameScore = 50;
      const skipNode = SCRIPT[currentNodeId];
      if (skipNode && skipNode.scoreJump) {
        for (const jump of skipNode.scoreJump) {
          if (50 >= jump.min) { gotoNode(jump.next); return; }
        }
      }
      if (skipNode && skipNode.next) gotoNode(skipNode.next);
      return;
    }
    let score = 50;
    try {
      if (gameType === "writing") score = await window.Minigames.writing();
      else if (gameType === "running") score = await window.Minigames.running();
      else if (gameType === "painting") score = await window.Minigames.painting();
    } catch (e) {
      console.warn("迷你游戏出错:", e);
    }
    if (!state.inGame || state.sessionId !== sessionId || state.currentNode !== currentNodeId) return;
    state.variables.lastMinigameScore = score;
    const node = SCRIPT[currentNodeId];
    if (!node) return;
    // 按分数加成好感度
    if (node.scoreBonus) {
      const factor = score / 100;
      const scaleAdd = (obj) => {
        const out = {};
        for (const k in obj) {
          if (typeof obj[k] === "object" && !Array.isArray(obj[k])) {
            out[k] = scaleAdd(obj[k]);
          } else {
            out[k] = Math.round(obj[k] * factor);
          }
        }
        return out;
      };
      applyAdd(scaleAdd(node.scoreBonus));
      updateHeartBar();
      const grade = score >= 80 ? "完美" : (score >= 50 ? "不错" : "一般");
      flashAction(`${grade}！得分 ${score}`);
    } else {
      flashAction(`得分 ${score}`);
    }
    // 按分数跳转
    if (node.scoreJump) {
      for (const jump of node.scoreJump) {
        if (score >= jump.min) { gotoNode(jump.next); return; }
      }
    }
    if (node.next) gotoNode(node.next);
  }

  /* ============ 结局 ============ */
  function showEnding(ending) {
    const isNew = Saves.unlockEnding(ending.id);
    if (isNew) updateGalleryBadges();   // v3.5.363：结局图鉴红点（结局屏本身不动）
    state.inGame = false;
    /* v3.5.386：结局屏从不清理立绘层 —— 而 13 个结局节点里有 6 个带 char（三线的 GOOD 与 NORMAL），
       角色立绘会透过结局屏那层半透明遮罩立在文字背后：诗雨/苏念的头顶直接压住「GOOD ENDING」
       和结局大标题，裙摆压住「返回标题 / 结局图鉴」两个按钮与「NAME · 心动 N/10」。
       另外 7 个结局（char=null 的 BAD、真结局、后日谈、学姐线）是干净的 —— 同一块屏两种观感。
       结局是收尾画面，不该还站着一个角色，这里统一清掉。
       签名一并清空，否则下次同一个角色进结局会因 sig 相同而跳过重绘。 */
    el.charLayer.innerHTML = "";
    el.charLayer.dataset.sig = "";
    // 循环系统：真结局打破循环，其他结局触发循环重置
    if (ending.id === "true_end") {
      Saves.setFlag("playCount", state.playCount + 1);
      state.playCount += 1;
      // 真结局重置 loopCount
      Saves.setFlag("loopCount", 0);
      state.loopCount = 0;
      // v3.5.283：这里原来会弹一条 toast「★ 循环打破 ★」。结局屏 1 秒后就出现，而屏幕底部
      // 大字标题「樱 花 信 · 破 环」+ 下方「✦ 你打破了时间的循环 ✦」已经把同一句话说完了；
      // 更糟的是提示条固定在上部，320×480 @130% 实测正压在结局大标题上（截图
      // qa-results/s283-loop-320.png：把「花 信」两个字整个盖住）。与 v3.5.269 撤掉
      // 「⟲ 时间回溯」同理——结局屏自带说明，不再叠 toast。
    } else if (ending.id !== "afterword") {
      // 普通结局：循环+1
      Saves.setFlag("loopCount", state.loopCount + 1);
      state.loopCount += 1;
      // v3.5.269：这里原来还会弹一条 toast「⟲ 时间回溯 · 第 N 次循环」，而结局屏底部本来就有
      // 「⟲ 第 N 次循环 · 关键词与记忆将被保留」，信息重复；更糟的是 toast 浮在屏幕中上部，
      // 正好压住刚出现的结局标题（320×480 @130% 实测盖住「挣」整个字）。结局屏自带说明，不再弹。
    }
    el.endingType.textContent = ending.type;
    el.endingType.style.color = ending.type.includes("TRUE") ? "#ffd88a" : (ending.type.includes("BAD") ? "#a8a8a8" : "#ffb8c8");
    el.endingTitle.textContent = ending.title;
    el.endingText.textContent = ending.text;

    // 循环提示
    let loopHint = document.getElementById("ending-loop-hint");
    if (!loopHint) {
      loopHint = document.createElement("div");
      loopHint.id = "ending-loop-hint";
      // v3.5.383 对比度：0.5 alpha 压在结局屏深底上实测 3.92~4.04（13px 要 4.5），提到 0.62 → 约 5.5
      loopHint.style.cssText = "text-align:center;margin-top:10px;font-size:calc(13px * var(--ui-scale, 1));color:rgba(255,200,220,0.62);letter-spacing:4px;";
      el.endingScreen.querySelector(".ending-content").appendChild(loopHint);
    }
    // v3.5.269：margin-top 从 18px 收到 10px，配合下面心动小结去掉负 margin，给 320×480 @130% 腾出余量。
    loopHint.style.marginTop = "10px";
    /* v3.5.417：这一行默认只是文字。只有「未破环」那一档会把它变成可点入口（见下面 true_unbroken 分支），
       所以每次进来先复位 —— loopHint 是复用的 DOM，上一局加过 role/tabindex 的话不清会残留到真结局屏。 */
    loopHint.removeAttribute("role");
    loopHint.removeAttribute("aria-label");
    loopHint.removeAttribute("tabindex");
    loopHint.onclick = null;
    loopHint.onkeydown = null;
    loopHint.style.cursor = "";
    loopHint.style.textDecoration = "";
    // v3.5.132：结局屏给出一条心动小结（只对三线普通结局显示；真结局/后日谈/学姐线不显示）。
    // 数据是一直在心跳条上显示的好感值，这里只是把它留在结局屏上，不改任何判定。
    let affLine = document.getElementById("ending-affection");
    if (!affLine) {
      affLine = document.createElement("div");
      affLine.id = "ending-affection";
      affLine.style.cssText = "text-align:center;margin:0 0 10px;font-size:calc(14px * var(--ui-scale, 1));letter-spacing:3px;font-weight:600;";
      el.endingScreen.querySelector(".ending-content").insertBefore(affLine, loopHint);
    }
    // v3.5.269：原来是 margin:-16px 0 22px —— 负的上边距让「♥ 苏念 · 心动 0 / 10」直接压在上一个
    // `.ending-actions` 的下缘（100% 与 130% 都重叠 16px，把按钮边框和这行字糊在一起）。
    // 现在归零，并把下方间距收到 10px；同时上面 loopHint 的 18→10，整体高度持平，320×480 仍留余量。
    affLine.style.margin = "0 0 10px";
    const heroine = [
      { key: "shiyu", name: "诗雨", color: "#a8c5e8" },
      { key: "xiazhi", name: "夏织", color: "#f0b878" },
      { key: "sunian", name: "苏念", color: "#c8a8e0" },
    ].find((h) => ending.id.startsWith(h.key));
    if (heroine) {
      // v3.5.134：好感经济补满 10 分后，旧存档或后续加点的溢出值在这里截断，避免出现「12 / 10」。
      const val = Math.min(AFFECTION_MAX, Math.max(0, state.variables.affection?.[heroine.key] ?? 0));
      affLine.textContent = `♥ ${heroine.name} · 心动 ${val} / ${AFFECTION_MAX}`;
      affLine.style.color = heroine.color;
      affLine.hidden = false;
    } else {
      affLine.hidden = true;
    }

    if (ending.id === "true_end") {
      loopHint.textContent = "✦ 你打破了时间的循环 ✦";
      loopHint.style.color = "#ffd88a";
    } else if (ending.id === "afterword") {
      loopHint.textContent = "✦ 后日谈结束 · 故事交还给今天 ✦";
      loopHint.style.color = "#ffd88a";
    } else if (ending.id === "true_unbroken") {
      /* v3.5.414：LOOP ENDING 的结局正文读起来像通关（「……只要你敢走完它。」），此后屏幕上
         没有任何提示告诉玩家「还差合成樱花信」。这里把通用的循环提示整句替换成下一步指引，
         不新增行：两段结构与下面 else 分支完全相同，窄屏丢分隔符后同样折成两行，
         320×480@130%（contentBottom 461/480）与 844×390@130%（382/390，仅 8px 余量）实测高度不变。 */
      loopHint.innerHTML = `<span>✦ 还差合成「樱花信」</span>`
        + `<span class="lh-sep"> · </span><span>才能打破循环</span>`;
      loopHint.style.color = "#ffd88a";
      /* v3.5.417：结局屏只有「返回标题 / 结局图鉴」两个按钮，没有任何面板入口。玩家看到这句提示想去
         合成，必须先回标题、再「继续/新游戏」拿到顶栏才点得到 🔑 —— 一个「去做 X」的指引要走三段路。
         这一行本身是零高度成本的现成位置：把整句做成入口，点击/回车直接开关键词面板（合成台就在里面）。
         不新增元素、不改变高度（实测三档 hintBottom/contentBottom 与 v3.5.416 逐像素相同）。 */
      loopHint.setAttribute("role", "button");
      loopHint.setAttribute("tabindex", "0");
      loopHint.setAttribute("aria-label", "打开关键词面板，去合成樱花信");
      loopHint.style.cursor = "pointer";
      loopHint.style.textDecoration = "underline dotted rgba(255,216,138,0.55)";
      loopHint.style.textUnderlineOffset = "6px";
      /* 先把自己聚焦：openOverlay 会把「打开前的焦点」记下来，关闭面板时原路返回 ——
         不先聚焦的话玩家的焦点在 BODY，键盘序列从头开始（实测关闭后 activeElement=BODY）。 */
      const openCompose = () => { loopHint.focus(); openOverlay("keywords"); };
      loopHint.onclick = openCompose;
      loopHint.onkeydown = (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          openCompose();
        }
      };
    } else {
      // v3.5.283：320×480 @130% 下这行 22 字必然折成两行，第二行只剩「保留」两字（孤字）。
      // text-wrap: pretty 对这种两行的短句不生效（实测仍 2 行 / 末行 2 字），
      // 所以拆成三段放进 flex：窄屏丢掉「 · 」让第二段整段换行（「关键词与记忆将被保留」10 字刚好一行），
      // 宽屏仍是一行「⟲ 第 N 次循环 · 关键词与记忆将被保留」。
      loopHint.innerHTML = `<span>⟲ 第 ${state.loopCount} 次循环</span>`
        + `<span class="lh-sep"> · </span><span>关键词与记忆将被保留</span>`;
      loopHint.style.color = "rgba(255,200,220,0.62)";
    }

    el.endingScreen.classList.remove("hidden");
    el.topBar.classList.remove("show");
    // v3.5.225：返回标题/进结局屏时一并收起「⋯」展开态——否则下一局一开局顶栏就是展开的多行抽屉
    el.topBar.classList.remove("expanded");
    el.dialogBox.classList.add("hidden");
    el.choices.classList.add("hidden");
    if (el.dayBar) el.dayBar.style.opacity = "0";
    if (el.heartBar) el.heartBar.style.opacity = "0";
    if (perspectiveBtn) { perspectiveBtn.remove(); perspectiveBtn = null; }
  }

  /* ============ 新游戏 ============ */
  // v3.4.98：只做新档状态初始化，不跳节点；给 newGame 与“newGame 后立刻 gotoNode”共用。
  function startNewGameState() {
    state.sessionId += 1;
    // v3.5.225：新开局一律从折叠态开始（读档/导入等路径也不带着上一局的「⋯」展开态进来）
    el.topBar.classList.remove("expanded");
    window.__gaymeStoryStarted = true; // v3.4.89：story-first-image 只在进入剧情后生效
    window.__gaymeMark?.("story-start");
    removeActiveInteractionLayers();
    playTickAt = Date.now(); // v3.3.10：开始计时本次游玩
    state.variables = createDefaultVariables();
    state.history = [];
    state.currentNode = null;
    state.currentBg = null;
    state.inGame = true;
    document.body.classList.remove("title-mode");
    state.autoMode = false;
    state.skipMode = false;
    el.titleScreen.classList.add("hidden");
    el.endingScreen.classList.add("hidden");
    el.dialogBox.classList.remove("hidden");
    el.topBar.classList.add("show");
    if (el.dayBar) el.dayBar.style.opacity = "1";
    if (el.heartBar) el.heartBar.style.opacity = "1";
  }

  function newGame() {
    if (!storyReady) {
      loadStory().then(newGame).catch(storyFailed);
      return;
    }
    // v3.4.98：点击「新游戏」后先让标题页退场一帧，再生成首节点；
    // 首节点的整屏重绘不落在 click 的 INP 窗口里（4× CPU 从 160ms 降到 24~48ms）。
    const begin = () => {
      if (pendingNewGame !== begin) return;
      pendingNewGame = null;
      startNewGameState();
      gotoNode(START_NODE);
      // v3.3.13：新档首次进入时弹出可跳过的操作引导（只出现一次）
      // v3.5.4：再让出一帧，等 gotoNode 的首屏布局先落地，再挂教程层。
      // 否则教程层的首次绘制/focus 会把主渲染的布局欠账算进同一次交互，4× CPU 可达 136ms。
      if (!Saves.getFlag("tutorialSeen", false)) {
        const showTutorialAfterFrame = () => {
          if (!state.inGame) return;
          Saves.setFlag("tutorialSeen", true);
          showTutorial();
        };
        if (typeof window.requestAnimationFrame === "function") {
          window.requestAnimationFrame(() => window.setTimeout(showTutorialAfterFrame, 0));
        } else {
          window.setTimeout(showTutorialAfterFrame, 0);
        }
      }
    };
    pendingNewGame = begin;
    // e2e/调试会 newGame 后立刻 gotoNode，同步开始，避免把“延后开始”当成流程差异。
    if (window.__GAYME_E2E) { begin(); return; }
    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(() => window.setTimeout(begin, 0));
    } else {
      window.setTimeout(begin, 0);
    }
  }

  // v3.3.13：新手引导浮层（点击/空格/回车/Esc 均可关闭）
  // v3.5.2 性能修复：不再对全屏浮层调用 layer.focus()。4× CPU 实测 focus 会触发
  // 整页滚动/样式重算，单次 100~200ms，是 tutorial-layer INP 的主热点；
  // 改为 document 捕获阶段监听键盘，Esc/Enter/空格 仍可关闭，且不夺取焦点。
  function showTutorial() {
    const old = document.getElementById("tutorial-layer");
    if (old) old.remove();
    const layer = document.createElement("div");
    layer.id = "tutorial-layer";
    layer.className = "tutorial-layer"; // 以 -layer 结尾：纳入交互锁与返回标题清理
    layer.tabIndex = -1;
    layer.innerHTML = `
      <div class="tutorial-card">
        <div class="tutorial-title">欢迎来到樱时信笺</div>
        <ul class="tutorial-list">
          <li><b>推进剧情</b>：点击对话框，或按 <kbd>空格</kbd> / <kbd>回车</kbd></li>
          <li><b>选择 / 回信</b>：方向键移动、<kbd>回车</kbd> 确认，或数字键 <kbd>1-9</kbd></li>
          <li><b>推进辅助</b>：<kbd>S</kbd> 快存、<kbd>A</kbd> 自动播放、快进可跳过已读</li>
          <li><b>随时回看</b>：顶栏可打开 设置 / 存档 / 图鉴 / 统计</li>
        </ul>
        <button class="tutorial-ok">开始故事</button>
      </div>`;
    document.getElementById("game").appendChild(layer);
    // v3.5.262：教程列表在小屏 + 大字号下会超出卡片可视高度，需要内部滚动；只有真的可滚时才加
    // .is-scrollable 触发上下渐隐，避免首尾被硬切成半行残字（静态放得下时保持原样）。
    {
      const listEl = layer.querySelector(".tutorial-list");
      const syncScrollable = () => {
        if (!listEl || !listEl.isConnected) return;
        listEl.classList.toggle("is-scrollable", listEl.scrollHeight > listEl.clientHeight + 2);
      };
      /* v3.5.447：下沿也要渐隐。v3.5.262 只给了上沿（is-scrolled 时淡化列表顶），
         320×480 @130% 列表可视区 153–363px、第 3 条 li 占 348–465px —— 静态停在顶部时
         底部永远留着一截「推进辅助：S 快存…」的半行，里面的 <kbd> 淡色胶囊只剩上半截，
         看着像列表底下多出来一个按钮。现在按项目既有口径（.overlay-body:not(.at-bottom)、
         #title-screen:not(.at-bottom)）补 is-end：可滚且未到底时底部 30px 渐隐，滚到底立刻撤掉。 */
      const syncScrolled = () => {
        if (!listEl || !listEl.isConnected) return;
        listEl.classList.toggle("is-scrolled", listEl.scrollTop > 4);
        listEl.classList.toggle("is-end", listEl.scrollTop + listEl.clientHeight >= listEl.scrollHeight - 4);
      };
      if (typeof window.requestAnimationFrame === "function") {
        window.requestAnimationFrame(() => { syncScrollable(); syncScrolled(); });
      } else window.setTimeout(() => { syncScrollable(); syncScrolled(); }, 0);
      listEl.addEventListener("scroll", () => { syncScrollable(); syncScrolled(); }, { passive: true });
      window.addEventListener("resize", syncScrollable, { passive: true });
    }
    const onKey = (e) => {
      // 浮层被 removeActiveInteractionLayers 等路径直接移除时，监听器自行退场。
      if (!document.getElementById("tutorial-layer")) {
        document.removeEventListener("keydown", onKey, true);
        return;
      }
      /* v3.5.358：教程层被盖住时让路。这条监听是 document 级 capture，无条件
         stopPropagation + preventDefault —— 教程层 z-index 45、#overlay 是 50，
         #overlay 打开时玩家根本看不见教程，但 Enter/空格照样被这里吞掉：
         表现为「面板里按 Enter 没反应」（v3.5.357 排查 CG 卡键盘时踩到）。 */
      if (document.querySelector("#overlay:not(.hidden)")) return;
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.stopPropagation(); e.preventDefault(); layerClose();
      }
    };
    const layerClose = () => {
      document.removeEventListener("keydown", onKey, true);
      layer.remove();
    };
    layer.querySelector(".tutorial-ok").onclick = (e) => { e.stopPropagation(); layerClose(); };
    layer.onclick = (e) => { if (e.target === layer) layerClose(); };
    document.addEventListener("keydown", onKey, true);
    /* v3.5.360：教程层是所有新玩家看到的第一屏，此前只处理 Esc/Enter/空格，**没有困焦**——
       实测（390×844）打开时 activeElement 仍是 <body>，连按 5 次 Tab 全跑到背后顶栏按钮上，
       键盘用户第一屏根本摸不到「开始故事」。初始焦点直接给那颗按钮。 */
    trapFocusIn(layer, { initialFocus: layer.querySelector(".tutorial-ok") });
  }

  function startAfterword() {
    if (!isTrueEndUnlocked()) {
      flashAction("完成真正的樱花信结局后才能进入后日谈");
      return;
    }
    if (!storyReady) {
      loadStory().then(startAfterword).catch(storyFailed);
      return;
    }
    state.sessionId += 1;
    removeActiveInteractionLayers();
    state.variables = createDefaultVariables();
    state.history = [];
    state.currentNode = null;
    state.currentBg = null;
    state.inGame = true;
    document.body.classList.remove("title-mode");
    state.autoMode = false;
    state.skipMode = false;
    el.titleScreen.classList.add("hidden");
    el.endingScreen.classList.add("hidden");
    el.dialogBox.classList.remove("hidden");
    el.topBar.classList.add("show");
    if (el.dayBar) el.dayBar.style.opacity = "0";
    if (el.heartBar) el.heartBar.style.opacity = "1";
    gotoNode("afterword_entry");
  }

  /* ============ 存档快照 ============ */
  function snapshot() {
    // v3.5.369：存档时顺手把累计探索度落盘（自动存档也会走到这里，天然起到节流效果）
    flushExploredNodes();
    const node = SCRIPT[state.currentNode];
    const speakerMeta = getCharacterMeta(node?.speaker);
    const speakerName = node?.speaker ? (speakerMeta?.name || node.speaker) : "";
    return {
      nodeId: state.currentNode,
      variables: JSON.parse(JSON.stringify(state.variables)),
      sceneLabel: SCENE_LABELS[state.currentBg] || "",
      dialogPreview: (speakerName ? `【${speakerName}】` : "（旁白）") + (node?.text || "").slice(0, 30),
      day: node?.day,
      time: node?.time,
      currentBg: state.currentBg,
      history: state.history.slice(-MAX_HISTORY),
      visitedNodes: JSON.parse(JSON.stringify(state.visitedNodes)),
      loopCount: state.loopCount,
      playCount: state.playCount,
    };
  }

  /* v3.5.375：结局节点不能被写进任何存档位。
     gotoNode 遇到带 ending 的节点时先 `return` 出去，1 秒后才由 setTimeout 调 showEnding；
     这 1 秒里 state.inGame 仍是 true、currentNode 已经是结局节点 —— 三个入口都会读到这个中间态：
       ① pagehide / visibilitychange 的 autoSave(true)：自动存档被改成结局节点，下次「继续游戏」直接落回结局屏；
       ② 按快存（S 键 / 快存），写槽 0：槽 0 存成结局节点；
       ③ 存档面板存任意槽：该槽存成结局节点，之后读档就是重播结局，看起来像存档损坏。
     结局没有「继续」语义，统一拦掉；玩家在这之后再存，存到的是当前可玩进度。 */
  function atEndingNode() {
    const node = SCRIPT[state.currentNode];
    return !!(node && node.ending);
  }

  function quickSave() {
    if (!state.inGame) return;
    if (atEndingNode()) { flashAction("结局画面无法存档"); return; }   // v3.5.375
    flashAction(Saves.quickSave(snapshot()) ? "已快存" : "快存失败：浏览器存储不可用");
  }

  /* 自动存档（v2.9.8）：静默记录最后位置，防刷新 / 关页丢失。
     节流 3 秒；读档恢复（restoring）与标题页不写；pagehide / 切后台时强制落盘。 */
  let lastAutoSaveAt = 0;
  // v3.4.28：自动存档失败提示——连续 2 次写入失败（配额满 / 隐私模式 / WebView 存储压力）
  // 说明进度已存不住；同一会话只提示一次，并引导到设置面板导出备份（避免刷新后静默回到旧位置）
  let autoSaveFailStreak = 0;
  let autoSaveWarned = false;
  // v3.3.10：累计游玩时长——记录上次计时点，落盘时把增量累加到 playTimeMs 标记
  let playTickAt = Date.now();
  function autoSave(force = false) {
    if (!state.inGame) return;
    if (atEndingNode()) return;   // v3.5.375：结局节点不进自动存档（见 atEndingNode 注释）
    const now = Date.now();
    if (!force && now - lastAutoSaveAt < 3000) return;
    lastAutoSaveAt = now;
    // 累计时长（写入独立统计键，不碰剧情 flags；上限单次 1 小时，防休眠前跳变）
    Saves.addPlayMs(Math.min(Math.max(0, now - playTickAt), 3600000));
    playTickAt = now;
    if (Saves.autoSave(snapshot())) {
      autoSaveFailStreak = 0;
    } else if (++autoSaveFailStreak >= 2 && !autoSaveWarned) {
      autoSaveWarned = true;
      flashAction("自动存档不可用：请在设置 → 数据备份 导出 JSON");
    }
  }

  function saveToSlot(slot) {
    if (!state.inGame) { flashAction("当前无法存档"); return; }
    // v3.5.375：结局淡入窗口内存槽会把结局节点写进槽位（与 autoSave 同一中间态）
    if (atEndingNode()) { flashAction("结局画面无法存档"); return; }
    if (Saves.save(slot, snapshot())) {
      // v3.5.71：只在存档浮层实际打开时刷新槽位列表。
      // window.__game.saveToSlot() / 快捷键等直写入口没有 overlayBody，旧代码会在这里空引用崩溃。
      if (panels && el.overlay && !el.overlay.classList.contains("hidden")) panels.renderSaveSlots("save");
      flashAction(`已保存到槽位 ${slot + 1}`);
    } else {
      flashAction("保存失败：浏览器存储不可用");
    }
  }

  function removeActiveInteractionLayers() {
    window.GameLifecycle?.cancelAll();
    if (window.Minigames?.cancelAll) window.Minigames.cancelAll();
    const baseLayers = new Set([el.bgLayer, el.charLayer, el.clueLayer]);
    document.querySelectorAll("#game > [class]").forEach((candidate) => {
      if (baseLayers.has(candidate)) return;
      if (Array.from(candidate.classList).some((name) => name.endsWith("-layer"))) candidate.remove();
    });
    el.choices.classList.add("hidden");
    el.choices.innerHTML = "";
  }

  function restoreSnapshot(data) {
    const nodeId = normalizeSaveNodeId(data?.nodeId);
    if (!storyReady) {
      loadStory().then(() => restoreSnapshot(data)).catch(storyFailed);
      return false;
    }
    // v3.5.331：换档时清掉「改回这一版」的待回填正文，避免串到另一份存档的信里
    pendingLetterDraft = null;
    if (!data || !SCRIPT[nodeId]) {
      flashAction("存档损坏或剧情节点不存在");
      return false;
    }
    state.sessionId += 1;
    removeActiveInteractionLayers();
    playTickAt = Date.now(); // v3.3.10：读档后重新开始计时
    state.currentNode = nodeId;
    state.variables = data.variables && typeof data.variables === "object"
      ? JSON.parse(JSON.stringify(data.variables)) : createDefaultVariables();
    const affection = state.variables.affection;
    state.variables.affection = affection && typeof affection === "object" ? affection : {};
    for (const id of ["shiyu", "xiazhi", "sunian"]) {
      state.variables.affection[id] = Number.isFinite(state.variables.affection[id])
        ? state.variables.affection[id] : 0;
    }
    state.currentBg = null;
    state.history = Array.isArray(data.history) ? data.history.slice(-MAX_HISTORY) : [];
    state.visitedNodes = data.visitedNodes && typeof data.visitedNodes === "object"
      ? JSON.parse(JSON.stringify(data.visitedNodes)) : {};
    // v3.5.369：老存档没有累计探索度时，用读进来的本周目已读节点补一次，避免进度显示 0
    mergeExploredNodes(state.visitedNodes);
    state.loopCount = Number.isFinite(data.loopCount) ? data.loopCount : Saves.getFlag("loopCount", 0);
    state.playCount = Number.isFinite(data.playCount) ? data.playCount : Saves.getFlag("playCount", 0);
    state.inGame = true;
    document.body.classList.remove("title-mode");
    state.autoMode = false;
    state.skipMode = false;
    el.titleScreen.classList.add("hidden");
    el.endingScreen.classList.add("hidden");
    el.dialogBox.classList.remove("hidden");
    el.topBar.classList.add("show");
    if (el.dayBar) el.dayBar.style.opacity = "1";
    if (el.heartBar) el.heartBar.style.opacity = "1";
    closeOverlay();
    gotoNode(nodeId, { restoring: true });
    return true;
  }

  function loadFromSlot(slot) {
    const data = Saves.load(slot);
    if (!data) { flashAction("该槽位为空"); return; }
    restoreSnapshot(data);
  }

  /* v3.5.331：回响页「展开此前 N 版」只能看，改不回去——玩家想「还是第一版写得好」时
     只能自己重新打一遍。这里给一条回填通道：点旧版 → 跳回那封信所在节点 → 正文填进输入框，
     玩家可以接着改、直接寄出。不自动寄出（寄出会改剧情走向，必须由玩家自己按）。
     返回 false 时（节点已删 / 不是信件节点）面板侧保持确认条不动，由玩家取消。 */
  function restoreLetterDraft(nodeId, text) {
    const body = typeof text === "string" ? text.trim() : "";
    if (!nodeId || !body) return false;
    const target = SCRIPT[nodeId];
    if (!target || !target.letter) return false;
    if (!storyReady) {
      loadStory().then(() => restoreLetterDraft(nodeId, body)).catch(storyFailed);
      return true;
    }
    pendingLetterDraft = { letterId: target.letter.id, text: body };
    // 已经停在这封信上（输入框就在眼前）：直接填，不重进节点，省一次整屏重绘
    const openTa = el.choices && el.choices.querySelector("textarea");
    if (state.inGame && state.currentNode === nodeId && openTa) {
      closeOverlay();
      fillLetterDraft(openTa, pendingLetterDraft.text);
      pendingLetterDraft = null;
      flashAction("已回填这一版，改好后点「寄出」");
      return true;
    }
    closeOverlay();
    gotoNode(nodeId);
    flashAction("回到这一版，改好后点「寄出」");
    return true;
  }

  /* 把待回填正文写进输入框，并让字数计数跟着走（oninput 只在真实输入时触发） */
  function fillLetterDraft(ta, text) {
    ta.value = text;
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    if (typeof ta.setSelectionRange === "function") {
      try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch (e) {}
    }
    try { ta.focus({ preventScroll: true }); } catch (e) {}
  }

  /* 信件界面渲染时取一次：只有「同一個 letter.id」的待回填才会消费，避免填错信 */
  function takePendingLetterDraft(letterId) {
    if (!pendingLetterDraft) return "";
    if (pendingLetterDraft.letterId !== letterId) return "";
    const text = pendingLetterDraft.text;
    pendingLetterDraft = null;
    return text;
  }

  /* v3.5.311：读档会整局替换当前进度（restoreSnapshot 直接换 state.sessionId），而「读取」按钮
     此前点了就生效——玩家在剧情里点错槽位，未保存的当前这一局立即丢失，且没有撤销。
     只有「局内」才需要问：标题页 / 结局屏没有可丢的进度，弹确认纯属噪音。
     注：确认放在面板层（renderSaveSlots）而不是这里，因为这里也被标题页「继续游戏」复用。 */
  function confirmLoadOverCurrent(slot) {
    if (!(state.inGame && state.currentNode)) return true;
    const data = Saves.load(slot);
    if (!data) return true;
    const nm = data.name || data.sceneLabel || "未命名存档";
    return confirm(`读取槽位 ${slot + 1} 的存档「${nm}」（${Saves.formatTime(data.timestamp)}）？\n\n当前这一局的进度会被替换，未保存的内容会丢失。`);
  }

  /* ============ 顶部提示 ============ */
  let hintTimer = null;
  /* v3.5.354：提示条是单例的元素，`flashHint` 直接改 textContent —— 同一个 tick 里连叫两次，
     第一条**连一帧都看不到**就被盖掉。实测两处必踩：
     ① 关键词合成成功时先 `✦ 合成成功：X`、再 `✦ 合成回忆：Y`，玩家永远只看到后者，
        不知道自己这次合成了什么（合成是门票机制，最需要即时反馈）；
     ② 一个节点同时带 keyword / cg / memory / inbox / moment 时，几条提示依次被覆盖，只剩最后一条。
     改成排队：正在显示就把新提示压进队列（上限 4 条，防止一次涌进十几条时刷个没完），
     当前这条到点淡出后再显示下一条。单次提示的行为完全不变。 */
  const hintQueue = [];
  let hintBusy = false;
  // v3.4.54：提示条从屏幕正中移到上方，避免遮住梦境/对话正文
  // 第二个参数用于需要阅读时间的较长提示（如梦境碎片文本）
  function flashHint(text, duration = 1200, preempt = false) {
    /* v3.5.355：`preempt` 给「直接回应用户这一次点按」的提示用（点被截断的存档名 / 副信息看全文）。
       这类提示排队就等于「点了没反应」——玩家点完盯着屏幕，全文要等上一条提示淡出才出来。
       所以它们抢占：清空队列、立刻显示当前这条。 */
    if (preempt) hintQueue.length = 0;
    if (hintBusy && !preempt) {
      if (hintQueue.length < 4) hintQueue.push({ text, duration });
      return;
    }
    showHintNow(text, duration);
  }

  /* v3.5.356：动作回执必须抢占。
     提示条排队（v3.5.354）解决的是「同一 tick 多条提示互吃」，但没区分两类提示：
       · 环境通知（新关键词 / 新 CG / 新记忆 / 新消息 / 新动态 / 梦境碎片）—— 可以等；
       · 动作回执（已保存到槽位 / 已删除 / 已复制 / 已回复 / 已点赞 / 已命名 / 导入结果 / 开关切换）——
         玩家刚点完，等 1.2s + 320ms 就是「点了没反应」，会再点一次（存档会覆盖、删除会重复确认）。
     回执统一走这个函数（= `flashHint(text, duration, true)`），环境通知继续走 flashHint 排队。 */
  function flashAction(text, duration = 1200) {
    flashHint(text, duration, true);
  }

  /* v3.5.433：提示条位置以前只在「弹出那一刻」算一次 —— 玩家看见「🌸 夏织 发了新动态」后
     立刻点开关键词面板，面板渲染出来时提示条还钉在 top:88，正压在「收集进度」卡片上
     （320×480@130% 截图实证：toast 与「关键词 N/M · 合成 N/M · 记忆 N 段」那行叠成一团）。
     3.5.395~3.5.399 做的「浮层打开时把提示条挪到面板下沿之外」只在面板已开时再弹提示才生效。
     这里把那段定位逻辑抽成可重入的 layoutFlashHint()：显示时算一次，浮层开 / 关时各再算一次。 */
  function layoutFlashHint() {
    const hint = document.getElementById("flash-hint");
    if (!hint) return;
    /* 面板矩形是定位基准：浮层开着时提示条挪到面板下沿之外，浮层没开时按心条/对话框夹取。 */
    const openPanel = document.querySelector("#overlay:not(.hidden) .overlay-panel")
      || document.querySelector(".screen:not(.hidden) .overlay-panel");
    const fullLayer = document.querySelector(".inbox-reply-layer, .game-layer, .mg-overlay, .dream-layer, .echo-layer, .scent-recall-layer");
    const slim = !!(fullLayer && !openPanel);
    /* v3.5.398：梦境层比其它层更“满顶” —— 标题行盒与右上「✕ 醒来」都从 20px 起，
       20px 高的贴顶条放在 2px 会和它们咬住 2px（截图里看起来紧贴）。
       所以梦境层再收一档：贴 0、内边距 1px、行高 1.25，整条高约 18px，与 20px 起的内容留 2px 缝。
       v3.5.399：气味闪回层的层顶是「✦ 气味闪回」标签（同样从 20px 起），一并走这一档。 */
    const tightSlim = !!(slim && document.querySelector(".dream-layer, .scent-recall-layer"));
    const compact = !!openPanel;
    /* 高度也要压下来：320×480 面板占到 446，底部只剩 34px；6px 内边距的两行块会顶到面板内
       的「↓ 往下还有」滚动提示上。4px + 12px 字号 + 1.4 行高 ≈ 25px，才刚好塞进这条空白。 */
    hint.style.padding = tightSlim ? "1px 8px" : (slim ? "2px 10px" : (compact ? "4px 12px" : "14px 28px"));
    /* v3.5.444：默认档原来是写死 "16px" —— 每帧布局都重新赋值，把创建时 cssText 里的
       calc(16px * var(--ui-scale)) 覆盖掉，于是 130% 字号下提示条仍是 16px（三档紧凑档反而
       跟着缩放，普通档不跟）。实测 --ui-scale=1.3 时提示条 16px（应 20.8px）。 */
    hint.style.fontSize = tightSlim ? "calc(10px * var(--ui-scale, 1))" : (slim ? "calc(11px * var(--ui-scale, 1))" : (compact ? "calc(12px * var(--ui-scale, 1))" : "calc(16px * var(--ui-scale, 1))"));
    hint.style.lineHeight = tightSlim ? "1.25" : (slim ? "1.3" : (compact ? "1.4" : "1.7"));
    hint.style.letterSpacing = tightSlim ? "0.3px" : (slim ? "0.5px" : (compact ? "1px" : "2px"));
    hint.style.borderRadius = tightSlim ? "5px" : (slim ? "6px" : (compact ? "8px" : "12px"));
    hint.style.maxWidth = tightSlim ? "min(420px, calc(100vw - 20px))" : (slim ? "min(520px, calc(100vw - 24px))" : (compact ? "min(560px, calc(100vw - 32px))" : "min(760px, calc(100vw - 48px))"));
    let top = 88;
    if (tightSlim) {
      hint.style.top = "0px";
    } else if (slim) {
      hint.style.top = "2px";
    } else if (compact) {
      const pr = openPanel.getBoundingClientRect();
      const limit = Math.round(window.innerHeight - hint.offsetHeight - 4);
      top = Math.max(4, Math.min(Math.round(pr.bottom + 6), limit));
      hint.style.top = `${top}px`;
    } else {
      const hb = document.getElementById("heart-bar");
      const db = document.getElementById("dialog-box");
      const hbR = hb && hb.getBoundingClientRect();
      if (hbR && hbR.height > 0 && hbR.bottom > top - 4) top = Math.round(hbR.bottom + 10);
      const dbR = db && !db.classList.contains("hidden") ? db.getBoundingClientRect() : null;
      /* v3.5.444：长提示在 320×480 下装不下 —— 心条下沿到对话框上沿只有约 109px，而 40 字提示按
         16px/1.7 行高排出来是 207px（130% 字号下更明显）。原来的夹取在 limit < 60 时直接放弃，
         结果提示条整条压在对话框正文上（实测重叠 24476px²，玩家读提示时看不见正文、读正文时提示还在）。
         现在按「心条下沿 → 对话框上沿」的可用高度逐级降档（只收紧内边距与字号，不改文案、不截断），
         取第一个装得下的档位；全都装不下时把提示条顶到能放的最高处（最小重叠），保证提示完整可读。 */
      const FITS = [
        { fs: "16", pad: "14px 28px", lh: "1.7", ls: "2px", mw: "min(760px, calc(100vw - 48px))" },
        { fs: "13", pad: "8px 16px", lh: "1.5", ls: "1px", mw: "min(760px, calc(100vw - 24px))" },
        { fs: "12", pad: "4px 12px", lh: "1.4", ls: "1px", mw: "min(760px, calc(100vw - 16px))" },
        { fs: "11", pad: "2px 10px", lh: "1.3", ls: "0.5px", mw: "min(760px, calc(100vw - 16px))" },
        { fs: "10", pad: "1px 8px", lh: "1.25", ls: "0.3px", mw: "min(760px, calc(100vw - 16px))" },
      ];
      const avail = dbR && dbR.height > 0 ? Math.round(dbR.top - 8 - top) : Infinity;
      let step = FITS[0];
      if (hint.offsetHeight > avail) {
        for (const cand of FITS.slice(1)) {
          step = cand;
          hint.style.fontSize = `calc(${cand.fs}px * var(--ui-scale, 1))`;
          hint.style.padding = cand.pad;
          hint.style.lineHeight = cand.lh;
          hint.style.letterSpacing = cand.ls;
          hint.style.maxWidth = cand.mw;
          hint.style.top = `${top}px`;
          if (hint.offsetHeight <= avail) break;
        }
      }
      /* 最终位置：装得下就紧贴心条下沿；装不下顶到能放的最高处（不低于 8px，避免贴出视口） */
      const finalTop = Math.max(8, Math.min(top, Math.round(dbR && dbR.height > 0 ? dbR.top - 8 - hint.offsetHeight : top)));
      hint.style.top = `${finalTop}px`;
      void step;
    }
  }


  function showHintNow(text, duration) {
    let hint = document.getElementById("flash-hint");
    if (!hint) {
      hint = document.createElement("div");
      hint.id = "flash-hint";
      hint.setAttribute("role", "status");
      hint.setAttribute("aria-live", "polite");
      /* v3.5.344：此前只有 left:50% 而没有 width —— fixed 元素的 shrink-to-fit 可用宽度等于
         「视口宽 - left」，于是提示条最多只有半屏宽：320 宽屏上就锁死在 160px，
         v3.5.341/342 那两句三十来字的提示被压成 160×166 的竖柱（6 行）。加 width:max-content
         让宽度按内容伸到 max-width 才换行。 */
      hint.style.cssText = "position:fixed;top:88px;left:50%;transform:translateX(-50%);width:max-content;max-width:min(760px,calc(100vw - 48px));padding:14px 28px;background:rgba(20,18,32,0.9);border:1px solid rgba(255,200,220,0.4);border-radius:12px;color:#ffd8e4;font-size:calc(16px * var(--ui-scale, 1));line-height:1.7;letter-spacing:2px;text-align:center;z-index:9999;pointer-events:none;transition:opacity 0.3s;";
      document.body.appendChild(hint);
    }
    hint.textContent = text;
    hint.style.opacity = "1";
    // v3.5.282：固定 top:88px 时，320×480 @130% 下提示条正好压住心条（诗雨/夏织/苏念 的 ♡，
    // 心条 92~117、提示条 88~200，重叠 4000px²）；390 同理。改成按心条底边动态下移，
    // 并夹在对话框上沿之上——关键词 / 回忆这类提示一弹就把好感度或对白盖住，读起来很脏。
    /* v3.5.395：浮层（存档 / 读档 / 设置 / 图鉴…）打开时，提示条原来固定在 top:88 且 z-index:9999，
       一定压在面板内容上 —— 实测 390×844 提示条 127~184 正压在读档面板的第一槽，
       320×480 同理；玩家若点了「命名」，输入框上半截也会被盖住（提示 1.2 秒内看不清自己改的名字）。
       浮层打开时改成紧凑单行、挪到面板下沿之外，只占「面板底边 ↔ 视口底边」那条空白；
       空间不够就贴视口底部，最多与面板底部圆角重叠几像素（那里是面板内边距，没有内容）。
       关掉浮层后下一次提示自动回到默认尺寸。 */
    /* v3.5.396：全屏层（收件箱回复层等）整块占满视口，没有「面板下方」那条空白可放 ——
       实测 320×480@130% 下提示条 127~184 正压在私信正文中间，玩家在 30 秒倒计时的窗口里
       连信都读不完整。这类层改成贴视口顶部的细条（约 22px 高），落在卡片上沿之外；
       卡片自己的内边距（≥18px）足够把正文压下去，即使窄档差几像素也只压到卡片空白区。 */
    /* v3.5.397：原来只认收件箱回复层，实测玩法层同样吃这个亏 —— 320×480@130% 下提示条
       （127~184）把调音画布的 tn-canvas 压了 10388px²、把跑步玩法的 .mg-stage（含
       「跳过这个玩法」与「跑步 ·」标题行）压了 10388px²，玩法说明卡开着时还盖住右上「知道了」。
       玩法层（gamekit 的 .game-layer / 旧迷你玩法的 .mg-overlay）都是全屏层，面板外没有空白，
       和回复层一个处境，所以统一走 slim 贴顶档。 */
    /* v3.5.398：梦境层也要进名单 —— 它不挂 body.game-layer-open，顶栏一直可见可点，
       玩家点「存到槽位」时提示条照旧落在 88px，320×480@130% 实测正好压住 .dream-grid 里
       「📚图书馆」「🏃操场」两张场景卡各 5148px²，连图标都被盖掉。 */
    /* v3.5.399：回声层与气味闪回层同样不挂 body.game-layer-open，顶栏在层内可点。
       320×480@130% 实测：回声层提示条压 .echo-quote（那个大字「敢」）4033px²、
       气味闪回层压正文 .scent-recall-text 5745px² 与「她那时候在图书馆里这么说」1338px²；
       横屏 844×390@130% 更重（提示条 88~145，压回声标题 1178 + 大字 3029、气味正文 7740）。 */
    layoutFlashHint();

    hintBusy = true;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => {
      hint.style.opacity = "0";
      const next = hintQueue.shift();
      if (next) {
        // 等淡出过渡走完再换下一条，否则两条文案在同一个透明度里对切，看起来像闪烁
        hintTimer = setTimeout(() => showHintNow(next.text, next.duration), 320);
      } else {
        hintBusy = false;
      }
    }, duration);
  }

  /* ============ 浮层 ============ */
  // v3.4.99：浮层 UI 工厂在 post.bundle.js 里，首屏不解析/编译 panels.js；
  // 第一次打开浮层时若尚未到，先加载再打开。
  let panels = null;
  let postPromise = null;
  function loadPostBundle() {
    if (window.__SAKURA_POST_READY__) {
      initPanels();
      return Promise.resolve();
    }
    if (postPromise) return postPromise;
    postPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const base = window.__SAKURA_ASSET_BASE || "";
      script.src = `${base}js/post.bundle.js?v=${GAME_VERSION}`;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.dataset.sakuraPost = "1";
      script.onload = () => {
        initPanels();
        resolve();
      };
      script.onerror = () => {
        postPromise = null;
        script.remove();
        reject(new Error("post bundle 加载失败"));
      };
      document.head.appendChild(script);
    });
    return postPromise;
  }

  let overlayMode = null;
  let overlayReturnFocus = null;
  // v3.5.11：首帧不解析/布局通用浮层；首次打开时才把 template 克隆进文档。
  function ensureOverlay() {
    if (el.overlay) return true;
    const tpl = document.getElementById("tpl-overlay");
    if (!tpl) return false;
    // v3.5.11：用 text/html 数据块保存浮层，避免首帧把 80+ 个节点建成 DOM。
    const holder = document.createElement("div");
    holder.innerHTML = tpl.textContent || "";
    const node = holder.firstElementChild;
    if (!node) return false;
    tpl.parentNode.insertBefore(node, tpl.nextSibling);
    el.overlay = document.getElementById("overlay");
    el.overlayTitle = document.getElementById("overlay-title");
    el.overlayBody = document.getElementById("overlay-body");
    el.overlayFooter = document.getElementById("overlay-footer");
    if (!el.overlay) return false;
    const closeBtn = el.overlay.querySelector(".overlay-close");
    if (closeBtn) closeBtn.onclick = closeOverlay;
    el.overlay.addEventListener("click", (e) => { if (e.target === el.overlay) closeOverlay(); });
    bindOverlayKeys();
    return true;
  }
  function bindOverlayKeys() {
    if (!el.overlay || el.overlay.dataset.keysBound === "1") return;
    el.overlay.dataset.keysBound = "1";
    el.overlay.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      const focusables = Array.from(
        el.overlay.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
      ).filter((node) => !node.disabled && node.offsetParent !== null);
      if (!focusables.length) { e.preventDefault(); el.overlayBody.focus(); return; }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || !el.overlay.contains(active)) { e.preventDefault(); last.focus(); }
      } else if (active === last || !el.overlay.contains(active)) {
        e.preventDefault(); first.focus();
      }
    });
  }
  /* v3.5.280：浮层内容被硬切在面板下沿——#overlay-body 是可滚的，但触屏不画滚动条、
     桌面也常被忽略，图鉴 13 张卡 / 关键词长列表滚到一半就「断」在面板边框上，看起来像溢出。
     与标题页同口径：真的溢出就在右下角显示「↓」，滚到底淡出。判据用
     scrollHeight-clientHeight（这里不像标题页有版本号那类尾部噪声，整块都是内容）。 */
  var overlayScrollBound = false;
  function measureOverlayScroll() {
    const body = el.overlayBody;
    if (!body) return;
    const max = body.scrollHeight - body.clientHeight;
    const need = max > 8;
    const atBottom = !need || body.scrollTop >= max - 4;
    body.classList.toggle("is-scrollable", need);
    body.classList.toggle("at-bottom", atBottom);
    // v3.5.281：提示条在滚动区外，不会压正文；滚到底（或本来就不用滚）就收起。
    el.overlayFooter?.classList.toggle("hidden", atBottom);
  }
  function watchOverlayScroll() {
    const body = el.overlayBody;
    if (!body) return;
    if (!overlayScrollBound) {
      overlayScrollBound = true;
      body.addEventListener("scroll", measureOverlayScroll, { passive: true });
      window.addEventListener("resize", measureOverlayScroll, { passive: true });
    }
    body.scrollTop = 0;
    measureOverlayScroll();
    requestAnimationFrame(measureOverlayScroll);
    setTimeout(measureOverlayScroll, 260);   // 图片 / 异步区块落定后补量一次
  }

  function openOverlay(type) {
    if (!ensureOverlay()) { flashAction("界面模块未就绪，请稍后再试"); return; }
    if (!panels) {
      loadPostBundle()
        .then(() => {
          if (panels) openOverlay(type);
          else flashAction("界面模块未就绪，请稍后再试");
        })
        .catch(() => flashAction("界面模块加载失败，请检查网络后重试"));
      return;
    }
    const __overlayT0 = performance.now();
    // v3.5.9：离开「关于」时释放 changelog 的 toggle 委托，避免常驻到页面结束。
    if (overlayMode === "about" && type !== "about") window.SakuraAbout?.dispose?.();
    overlayMode = type;
    // 浮层打开不主动初始化音频：只有用户此前已经进过游戏/点过有声入口才播放翻页音。
    // 否则「关于」首开会在点击处理里同步建 AudioContext + 预取 8 个音效，4× CPU 下多 150ms+。
    playSfxIfReady("page");
    // v3.4.94：记录打开前的焦点，关闭时原路返回；标题页/游戏内都能回到触发按钮。
    if (el.overlay.classList.contains("hidden")) {
      overlayReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    const titles = {
      save: "存档", load: "读档", config: "设置", history: "历史文本",
      gallery: "结局图鉴", about: "关于", keywords: "关键词", cg: "CG 图鉴",
      flowchart: "流程图", inbox: "收件箱", moments: "朋友圈", stats: "数据统计",
    };
    el.overlayTitle.textContent = titles[type] || type;
    document.body.classList.add("overlay-open");
    pauseParticlesForOverlay();
    el.overlay.classList.remove("hidden");
    /* v3.5.365：「本页 N 项新解锁，点此定位」是挂在 .overlay-panel 上的浮动胶囊（不占正文高度），
       换面板时先清掉，免得在设置/历史页残留一条属于图鉴的定位条。 */
    el.overlay.querySelectorAll(".gal-banner").forEach((n) => n.remove());
    hideOverlayBackground();   // v3.5.367：背景从无障碍树摘掉（与 Tab 困焦口径对齐）
    el.overlayBody.focus();
    /* v3.5.351 原本是「进朋友圈即视为看过、红点清零」——和 v3.5.363/364 在图鉴上修掉的是同一个错口径：
       朋友圈是长列表（844×390@130% 首屏只看到一条的「卡头 + 正文前 2 行」），玩家滚两屏退出，
       剩下没看的也被算成看过，顶栏 🌸 红点再也亮不起来。
       v3.5.366 改成两段式：打开只记 momentPending（红点继续亮），panels 渲染时给没看过的动态挂「新」，
       真正标记已看放到 closeOverlay。 */
    if (type === "moments") {
      momentPending = true;
    }
    /* v3.5.364：原来这里是「进面板即整类已读」——实测就是错的：结局图鉴 13 张卡、CG 图鉴数十张（分批渲染），
       玩家滚两屏就退出，剩下的新条目也被算成看过，入口红点再也亮不起来。
       改成两段式：进面板时只记下「这一类待标记」（panels 渲染时据此给具体卡片挂「新」角标），
       真正标记已读放在 closeOverlay —— 玩家在面板里看得到哪几张是新的，退出去红点才清零。 */
    if (type === "gallery" || type === "cg" || type === "keywords") {
      galleryPendingKind = type;
    }
    if (type === "save" || type === "load") panels.renderSaveSlots(type);
    else if (type === "config") panels.renderConfig();
    else if (type === "history") panels.renderHistory();
    else if (type === "gallery") panels.renderGallery();
    else if (type === "about") {
      const __renderT0 = performance.now();
      panels.renderAbout();
      window.__gaymeAboutRenderMs = Math.round((performance.now() - __renderT0) * 10) / 10;
    }
    else if (type === "keywords") panels.renderKeywords();
    else if (type === "cg") panels.renderCGGallery();
    else if (type === "flowchart") panels.renderFlowchart();
    else if (type === "inbox") panels.renderInbox();
    else if (type === "moments") panels.renderMoments();
    else if (type === "stats") panels.renderStats();
    window.__gaymeOverlayPerf = {
      type,
      renderMs: type === "about" ? window.__gaymeAboutRenderMs : null,
      totalMs: Math.round((performance.now() - __overlayT0) * 10) / 10,
    };
    watchOverlayScroll();
    /* v3.5.433：面板渲染完再定位一次提示条 —— 玩家可能先看到「🌸 夏织 发了新动态」，
       再点开关键词面板，那 1.2 秒里提示条还钉在 top:88，正压在「收集进度」卡片上。 */
    layoutFlashHint();
    ensureOverlayFocus();   // v3.5.338：渲染完再送焦点，见 ensureOverlayFocus 注释
  }
  /* v3.5.338：面板渲染完必须把焦点送进面板内。
     焦点陷阱（bindOverlayKeys）绑在 #overlay 的 keydown 上，只有焦点在面板里才收得到；
     而 openOverlay 里的 el.overlayBody.focus() 发生在渲染之前，图鉴/关键词/CG/统计/收件箱/
     朋友圈/关于这七类面板渲染后焦点实际落在 body 上，于是第一次 Tab 被浏览器原生送去背后的
     工具栏（💾 ⚙️ 🏠 ▶▶ ⏩），之后 keydown 不再经过 #overlay，陷阱整段失效 ——
     键盘玩家会发现焦点跑到被面板盖住的按钮上，甚至误触。 */
  /* v3.5.359：不在 #overlay 里的模态层困焦工具。
     背景：引擎只给 el.overlay 挂了 Tab 陷阱（见 overlay 的 keydown 分支），回信卡 / 回响 /
     气味回忆 / 时光胶囊投递这四个层是直接 appendChild 到 #game 的，没有困焦——实测（390×844）
     打开回信卡后焦点仍在 <body>，按一次 Tab 就跑到顶栏按钮上，读者看不见焦点环，键鼠混用的
     玩家以为「卡里没按钮」。这里统一抽一个工具：打开时把焦点送进层内第一个可聚焦元素，
     层内 Tab / Shift+Tab 循环，层被移除后监听自动摘掉（isConnected 判据）。 */
  function trapFocusIn(layer, opts) {
    if (!layer) return () => {};
    /* v3.5.362：允许把「层外的兄弟节点」并进同一个困焦组。玩法说明栏（.game-help-bar）挂在 #game 下、
       与玩法层同级，里面是「知道了 / 展开 / 跳过这个玩法」——只困玩法层会把这三个按钮锁在圈外，
       键盘用户反而没法跳过。传入 opts.extra 后，Tab 顺序 = 层内控件在前、extra 依次在后。 */
    const extra = (opts && Array.isArray(opts.extra) ? opts.extra : []).filter(Boolean);
    const roots = [layer].concat(extra);
    const inGroup = (n) => !!n && roots.some((r) => r === n || r.contains(n));
    const focusables = () => roots
      .flatMap((root) => Array.prototype.slice
        .call(root.querySelectorAll('button, [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')))
      .filter((n) => !n.disabled && n.getClientRects().length);   // getClientRects 才能排除 display:none 祖先
    const onKey = (e) => {
      if (!layer.isConnected) { document.removeEventListener("keydown", onKey, true); return; }
      if (e.key !== "Tab") return;
      const f = focusables();
      const act = document.activeElement;
      if (!f.length) { e.preventDefault(); layer.focus(); return; }
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey) {
        if (act === first || !inGroup(act)) { e.preventDefault(); last.focus(); }
      } else if (act === last || !inGroup(act)) {
        e.preventDefault(); first.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    // 层本身可聚焦，作为「层内没有任何按钮」时的兜底焦点容器
    if (layer.tabIndex < 0) layer.tabIndex = -1;
    const want = (opts && opts.initialFocus) || focusables()[0] || layer;
    try { want.focus({ preventScroll: true }); } catch (err) { /* 焦点失败不影响层可用 */ }
    return () => document.removeEventListener("keydown", onKey, true);
  }
  /* v3.5.360：minigames.js 是独立脚本、不经过上面的依赖对象 C，所以困焦工具同时挂到 window 上，
     供它与将来的玩法模块直接取用（拿不到就安静跳过，不影响玩法）。 */
  window.__sakuraTrapFocus = trapFocusIn;

  /* v3.5.420：focus() 默认会把目标滚进视野。关键词面板里第一个可聚焦元素是 v3.5.419 新加的
     「尚缺材料」折叠按钮（320×480@130% 在面板内容 330px 处），于是每次打开 🔑 面板都自动滚到 330 ——
     顶部的「✦ 收集进度」和首次进入的引导行直接被顶出视口（实测 hint top -87），
     玩家看不到面板自己在说什么。焦点该进面板，但不该替玩家决定滚到哪。
     （以下 v3.5.442 注释与这条一样写在函数外：tests/overlay-focus.test.mjs 只读函数体前 900 字符。） */
  /* v3.5.442：候选必须排除 disabled 与不可见元素。CG 图鉴首个候选曾是「▼ 加载更多」按钮，
     补批把它置成 disabled 后浏览器把焦点踢给 body；原来的选择器仍挑中它，focus() 静默失败，
     于是「打开 CG 面板焦点在 body」与「第一次 Tab 也换不动焦点」两个症状同时出现（qa-panel-open-scroll
     的 390x844 cg 行 FAIL）。改成排除 disabled + 只认真正有布局盒的节点，CG 面板就会落到第一张
     已解锁的 CG 卡（div[role=button][tabindex=0]）上。
     （注释写在函数外：tests/overlay-focus.test.mjs 只读函数体前 900 字符，注释过长会把 .overlay-close 挤出去。） */
  function ensureOverlayFocus() {
    if (!el.overlay || el.overlay.classList.contains("hidden")) return;
    const active = document.activeElement;
    if (active && active !== el.overlayBody && el.overlay.contains(active)) return;  // 已在面板内
    const inner = el.overlayBody
      ? Array.prototype.slice.call(el.overlayBody.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
        .find((n) => n.getClientRects().length) || null
      : null;
    const target = inner || el.overlay.querySelector(".overlay-close") || el.overlayBody;
    target?.focus?.({ preventScroll: true });
  }
  function closeOverlay() {
    if (!el.overlay) return;
    clearLetterKeyboardPad();   // v3.5.218：开着浮层写信时键盘避让要收掉
    // v3.5.7：CG 图鉴的 IntersectionObserver 持有旧 grid/sentinel 闭包；关闭时主动断开。
    if (overlayMode === "cg" && panels) panels.disposeCgGallery?.();
    // v3.5.9：关于页的 toggle 委托挂在 #overlay-body 上，关闭时显式 removeEventListener。
    if (overlayMode === "about") window.SakuraAbout?.dispose?.();
    el.overlay.classList.add("hidden");
    /* v3.5.433：面板收起后提示条要回到默认档（心条 / 对话框夹取），否则它会停在
       「面板下沿之外」那个为面板量身定的位置，压到刚露出来的对话框正文上。 */
    layoutFlashHint();
    restoreOverlayBackground();   // v3.5.367：把背景的 aria-hidden 原样还回去
    /* v3.5.364：关闭图鉴时才把这一类标记为已看（打开时已经渲染过「新」角标，玩家看得到）。
       放在这里而不是打开时，是因为「一进面板就清零」会让玩家永远看不到哪几张是新的。 */
    if (galleryPendingKind) {
      const kind = GALLERY_KIND[galleryPendingKind];
      if (kind) Saves.markGallerySeen(kind, galleryAllIds(kind));
      galleryPendingKind = null;
      updateGalleryBadges();
    }
    /* v3.5.366：朋友圈同口径 —— 关闭面板时才把「面板里已经列出来的那些动态」标记为已看。 */
    if (momentPending) {
      Saves.markMomentsSeen(Saves.getMoments().map((m) => m && m.id).filter(Boolean));
      momentPending = false;
      updateMomentsBadge();
    }
    document.body.classList.remove("overlay-open");
    resumeParticlesForOverlay();
    overlayMode = null;
    refreshChoicesAfterCompose();
    const active = document.activeElement;
    if (active && active.closest?.("#overlay")) {
      const target = overlayReturnFocus && overlayReturnFocus.isConnected
        ? overlayReturnFocus
        : (state.inGame ? el.topBar.querySelector("button") : document.querySelector('#title-screen [data-action="new"]'));
      overlayReturnFocus = null;
      target?.focus?.();
    }
    /* v3.5.343：面板关掉，把自动播放/快进接回来 —— 它们在面板打开期间是暂停的
       （scheduleAutoAdvance / 快进连跳都会看 isOverlayOpen）。不接回来的话，
       按钮还亮着「自动模式 开」、剧情却一动不动，玩家会以为卡死了。
       onTextComplete 内部按当前节点类型决定排哪种（快进连跳 / 自动推进 / 什么都不排）。 */
    if ((state.autoMode || state.skipMode) && state.inGame) {
      const node = SCRIPT[state.currentNode];
      if (node && !state.isTyping) onTextComplete(node);
    }
  }

  // v3.3.13：从本地 JSON 文件导入到指定槽位
  function importSlotFromFile(slot, mode) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.onchange = () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const obj = JSON.parse(reader.result);
          /* v3.5.310：导入到有存档的槽同样是覆盖，先确认（解析成功后再问，无效文件不打扰玩家）。 */
          const prev = Saves.load(slot);
          if (prev) {
            const nm = prev.name || prev.sceneLabel || "未命名存档";
            if (!confirm(`导入会覆盖槽位 ${slot + 1} 的存档「${nm}」（${Saves.formatTime(prev.timestamp)}），确定继续？`)) return;
          }
          if (Saves.importSlot(slot, obj)) {
            panels.renderSaveSlots(mode);
            flashAction(`已导入到槽位 ${slot + 1}`);
          } else {
            flashAction("导入失败：文件不是有效的存档");
          }
        } catch (err) {
          flashAction("导入失败：无法解析 JSON");
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }

  /* 历史面板（v3.3.27 双 Tab）：对话 / 回响（玩家写过的回信与选择） */
  let historyTab = "dialog";

  // v3.3.10：数据统计页——汇总剧情进度 / 收集率 / 周目 / 累计时长

  /* ============ 关键词面板（含合成台） ============ */

  /* ============ CG 图鉴 ============ */
  // v3.3.16：CG 支持位图（cg.img 优先），未提供时仍用内联 SVG；alt 取标题便于无障碍
  function cgArt(cg, mode = "card") {
    if (!cg.img) return cg.svg;
    const match = cg.img.match(/^(.*)\.webp(\?.*)?$/);
    const query = match ? (match[2] || "") : "";
    const base = match ? match[1] : cg.img.replace(/\.webp.*$/, "");
    const widths = [480, 800, 1600];
    const avif = widths.map((w) => `${base}-${w}.avif${query} ${w}w`).join(", ");
    const webp = [...widths.map((w) => `${base}-${w}.webp${query} ${w}w`), `${cg.img} 1600w`].join(", ");
    const sizes = mode === "viewer"
      ? "(max-width: 700px) 94vw, 900px"
      : "(max-width: 700px) 46vw, 300px";
    return `<picture class="cg-picture"><source type="image/avif" srcset="${avif}" sizes="${sizes}"><source type="image/webp" srcset="${webp}" sizes="${sizes}"><img src="${cg.img}" data-mc="${cg.img}" alt="${escapeHtml(cg.title)}" loading="lazy" decoding="async" sizes="${sizes}"></picture>`;
  }

  // v3.5.425：CG 图鉴空态并入统一空态卡（v3.5.423 的 emptyStateCard 三要素：图标 + 主标题 + 指引）。
  // 此前这里是 v3.5.276 手写的一块（.cg-viewer-empty 一套独立字号与边框），与收件箱/朋友圈空态
  // 不是同一套语言 —— 同一款游戏里两套空态观感，玩家会以为是两个不同系统的页面。
  // 取不到构造器时用同构兜底（post.bundle 若尚未加载，空态不能退化成一行字）。
  function cgEmptyCardHtml(total) {
    const icon = "🖼";
    const title = "还没有解锁的画";
    const hint = `走完任意一条结局后，这一路经过的瞬间会收进这里。<br>触发过的画面一共 ${total} 张。`;
    if (typeof window.SakuraEmptyCard === "function") return window.SakuraEmptyCard(icon, title, hint);
    return `<div class="empty-card" role="status">
      <div class="empty-card-icon" aria-hidden="true">${icon}</div>
      <div class="empty-card-title">${title}</div>
      <div class="empty-card-hint">${hint}</div>
    </div>`;
  }

  // v3.5.276：空态图鉴面板（没有解锁任何 CG 时打开，替代原来的静默 return）
  // v3.5.425：卡片改走统一构造器，见 cgEmptyCardHtml()。
  function openCgViewerEmpty() {
    const old = document.getElementById("cg-viewer-layer");
    if (old) old.remove();
    const total = (window.CGS || []).length;
    const layer = document.createElement("div");
    layer.id = "cg-viewer-layer";
    layer.className = "cg-viewer-layer"; // 以 -layer 结尾：纳入交互锁与返回标题清理
    layer.tabIndex = -1;
    layer.setAttribute("role", "dialog");
    layer.setAttribute("aria-modal", "true");
    layer.setAttribute("aria-labelledby", "cg-viewer-title");
    layer.innerHTML = `
      <div class="cg-viewer-inner">
        <div class="cg-viewer-art cg-viewer-art-empty">
          ${cgEmptyCardHtml(total)}
        </div>
        <div class="cg-viewer-bar">
          <span class="cg-viewer-title" id="cg-viewer-title">结局图鉴 · 0 / ${total}</span>
        </div>
        <button class="cg-viewer-close" aria-label="关闭大图">✕</button>
      </div>`;
    document.getElementById("game").appendChild(layer);
    const close = () => layer.remove();
    layer.querySelector(".cg-viewer-close").onclick = (e) => { e.stopPropagation(); close(); };
    layer.onclick = (e) => { if (e.target === layer) close(); };
    layer.onkeydown = (e) => {
      if (e.key === "Escape") { e.stopPropagation(); close(); }
    };
    layer.focus();
  }

  // v3.3.11：CG 大图查看器（放大已解锁 CG，方向键切换、Esc 关闭）
  /* v3.5.358：第二个参数 opts.returnFocus 允许调用方显式指定「关闭后把焦点还给谁」。
     图鉴那边是先 closeOverlay() 再开查看器的，此时 document.activeElement 已经不在卡片上，
     自动抓取会抓到 <body>（实测关闭后 focusClass=no-blur，焦点没回去）。 */
  function openCgViewer(startId, opts) {
    const unlocked = (window.CGS || []).filter((cg) => Saves.isCGUnlocked(cg.id));
    // v3.5.276：空态不再静默 return——新玩家在结局屏点「结局图鉴」以前零反应（不开层、不提示），
    // 看起来像按钮坏了。现在开一层空面板说明「还没有解锁的画」，并给出下一步该做什么。
    if (!unlocked.length) { openCgViewerEmpty(); return; }
    let idx = Math.max(0, unlocked.findIndex((cg) => cg.id === startId));
    /* v3.5.358：记住是谁打开的查看器。关闭后要把焦点还回去 —— 此前 layer.remove() 之后焦点落到
       <body>，键盘用户关掉大图后 Tab 从页面开头重新数一遍（在 CG 图鉴里等于「关一张就要重走 13 下」）。 */
    const given = opts && opts.returnFocus;
    const returnFocus = given instanceof HTMLElement && given.isConnected
      ? given
      : (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    const old = document.getElementById("cg-viewer-layer");
    if (old) old.remove();
    const layer = document.createElement("div");
    layer.id = "cg-viewer-layer";
    layer.className = "cg-viewer-layer"; // 以 -layer 结尾：纳入交互锁与返回标题清理
    layer.tabIndex = -1;
    // v3.4.94：大图查看器同样是模态层，补 dialog 语义与标题关联。
    layer.setAttribute("role", "dialog");
    layer.setAttribute("aria-modal", "true");
    layer.setAttribute("aria-labelledby", "cg-viewer-title");
    layer.innerHTML = `
      <div class="cg-viewer-inner">
        <div class="cg-viewer-art"></div>
        <div class="cg-viewer-bar">
          <button class="cg-view-btn" data-nav="-1" aria-label="上一张">‹ 上一张</button>
          <span class="cg-viewer-title" id="cg-viewer-title"></span>
          <button class="cg-view-btn" data-nav="1" aria-label="下一张">下一张 ›</button>
        </div>
        <button class="cg-viewer-close" aria-label="关闭大图">✕</button>
      </div>`;
    document.getElementById("game").appendChild(layer);
    const art = layer.querySelector(".cg-viewer-art");
    const titleEl = layer.querySelector(".cg-viewer-title");
    const show = () => {
      const cg = unlocked[idx];
      art.innerHTML = cgArt(cg, "viewer");
      // v3.4.36 P7：位图加载占位——大图首次拉取可达数秒，此前全程黑屏像"点开是坏的"；
      // spinner 挂在 art 上，img onload/onerror 后移除（svg 型 CG 无 img，不受影响）
      const img = art.querySelector("img");
      if (img) {
        const tip = document.createElement("div");
        tip.className = "cg-viewer-loading";
        tip.innerHTML = `<div class="cg-viewer-spinner"></div><div>绘制中……</div>`;
        art.appendChild(tip);
        const done = () => tip.remove();
        if (img.complete && img.naturalWidth) done();
        else {
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
        }
      }
      // v3.5.273：小屏下整串标题按字断行，「（1 / 3）」会被拆成「（1 /」+「3）」，计数读不出来。
      // 计数单独包一层不可折行的 span（名称仍可正常折行）。
      titleEl.textContent = `${cg.title} · ${cg.heroine}`;
      const countEl = document.createElement("span");
      countEl.className = "cg-view-count";
      countEl.textContent = `（${idx + 1} / ${unlocked.length}）`;
      titleEl.appendChild(countEl);
    };
    const nav = (d) => { idx = (idx + d + unlocked.length) % unlocked.length; show(); };
    /* v3.5.358：关层统一走 close()：移除 + 把焦点还给打开它的那张卡/按钮。
       焦点目标已被重渲染掉（isConnected=false）时不硬塞，保持浏览器默认行为。 */
    /* v3.5.358：可聚焦判据用 getClientRects() —— 图鉴是先 closeOverlay() 再开大图的，
       此时卡片虽然在文档里（isConnected=true），但祖先 #overlay 已是 display:none，
       对它 focus() 会静默失败、焦点照样丢到 <body>（实测 focusClass=no-blur）。
       面板已关时退回顶栏那颗「图鉴」按钮；结局屏那条路上 returnFocus 本身可见，直接回位。 */
    const canFocus = (node) => !!(node && node.isConnected && node.getClientRects().length);
    const close = () => {
      layer.remove();
      if (canFocus(returnFocus)) { returnFocus.focus(); return; }
      const barBtn = document.querySelector('#top-bar button[data-menu="cg"]');
      if (canFocus(barBtn)) barBtn.focus();
    };
    show();
    layer.querySelectorAll("[data-nav]").forEach((b) => {
      b.onclick = (e) => { e.stopPropagation(); nav(parseInt(b.dataset.nav, 10)); };
    });
    layer.querySelector(".cg-viewer-close").onclick = (e) => { e.stopPropagation(); close(); };
    layer.onclick = (e) => { if (e.target === layer) close(); };
    layer.onkeydown = (e) => {
      if (e.key === "Escape") { e.stopPropagation(); close(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); nav(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); nav(1); }
      else if (e.key === "Tab") {
        /* v3.5.358：模态层要困住 Tab。查看器不在 #overlay 里，engine 的浮层 Tab 陷阱管不到它，
           此前 Tab 会穿到背后的顶栏/工具栏上（视觉上焦点环跑到大图外面），读屏也跟着走出对话框。 */
        const f = Array.from(layer.querySelectorAll("button")).filter((b) => !b.disabled && b.offsetParent !== null);
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        const act = document.activeElement;
        if (e.shiftKey) {
          if (act === first || !layer.contains(act)) { e.preventDefault(); last.focus(); }
        } else if (act === last || !layer.contains(act)) {
          e.preventDefault(); first.focus();
        }
      }
    };
    layer.focus();
  }

  /* ============ 流程图 ============ */

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ============================================================
     v0.5.0 新玩法实现
     ============================================================ */

  /* ============ 环境线索 ============ */
  function renderClues(node) {
    if (!el.clueLayer) return;
    el.clueLayer.innerHTML = "";
    if (!node || !node.clues || !Array.isArray(node.clues)) return;
    node.clues.forEach((clue) => {
      const found = Saves.isClueFound(clue.id);
      const spot = document.createElement("div");
      spot.className = "clue-hotspot" + (found ? " found" : "");
      spot.style.left = clue.x + "%";
      spot.style.top = clue.y + "%";
      spot.style.width = (clue.w || 8) + "%";
      spot.style.height = (clue.h || 8) + "%";
      spot.title = found ? "已发现" : "可探索";
      // v3.5.324：热点原是 div + onclick，键盘与读屏都到不了（序章 prologue_8 的 3 个线索点，
      // 纯键盘玩家永远找不出来，也就拿不到对应的关键词 / 记忆 / 性格点）。补按钮语义与键盘触发；
      // 焦点描边由 css 的 [role="button"]:focus-visible 提供，视觉不变。
      spot.setAttribute("role", "button");
      spot.tabIndex = 0;
      spot.setAttribute("aria-label", found ? "线索（已发现）" : "可探索的线索");
      spot.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); spot.click(); }
      });
      spot.onclick = (e) => {
        e.stopPropagation();
        if (found) return;
        Saves.markClueFound(clue.id);
        spot.classList.add("found");
        spot.setAttribute("aria-label", "线索（已发现）");
        if (clue.keyword && Saves.unlockKeyword(clue.keyword)) {
          flashHint(`✦ 线索解锁关键词：${clue.keyword}`);
          updateGalleryBadges();   // v3.5.363：线索也能解锁关键词，红点同样要亮
        }
        if (clue.memory && !Saves.isMemoryUnlocked(clue.memory.id)) {
          Saves.saveMemory(clue.memory.id, clue.memory.text || clue.text, clue.memory.title);
          // v3.5.325：与图鉴一致，念标题（涂改的地图）；title 缺省时才退回 id
          flashHint(`✦ 记忆片段：${clue.memory.title || clue.memory.id}`);
        }
        if (clue.personality) {
          for (const dim in clue.personality) Saves.addPersonality(dim, clue.personality[dim]);
        }
        panels?.showClueTip(clue, spot);
      };
      el.clueLayer.appendChild(spot);
    });
  }

  /* ============ 收件箱 ============ */
  /* v3.5.351：朋友圈未读红点。口径与收件箱一致（9+ 封顶），进「朋友圈」面板即清零。 */
  /* v3.5.352：角标数字本身读屏念不出来。
     两个角标都是「带 aria-label 的 button」的子节点 —— 按可访问名计算规则，button 的 aria-label
     会覆盖整棵子树，子节点被当成 purely presentational，角标里那个「3」根本不会成为独立节点。
     所以未读数必须写到**按钮自己的 aria-label** 上（读屏念「收件箱，3 条未读」），
     角标元素反过来标 aria-hidden，免得哪天去掉按钮标签后重复播报。 */
  function updateMomentsBadge() {
    if (!el.momentsBadge) return;
    el.momentsBadge.setAttribute("aria-hidden", "true");
    const n = Saves.momentUnreadCount();
    if (n > 0) {
      el.momentsBadge.textContent = n > 9 ? "9+" : n;
      el.momentsBadge.classList.remove("hidden");
      el.momentsBadge.classList.add("pulse");
    } else {
      el.momentsBadge.classList.add("hidden");
      el.momentsBadge.classList.remove("pulse");
    }
    if (el.momentsBtn) {
      el.momentsBtn.setAttribute("aria-label", n > 0 ? `朋友圈，${n} 条未读动态` : "朋友圈");
    }
  }

  /* v3.5.363：图鉴「新解锁未查看」红点。结局 / CG / 关键词（含合成产物）各记一份已看清单，
     与朋友圈红点同构：解锁了但没进图鉴看过就挂红点，进对应面板即整类标记为已看。
     入口共五个：标题页「结局图鉴 / CG 图鉴 / 关键词收集」+ 顶栏 🔑 / 🖼️。 */
  function updateGalleryBadges() {
    const unread = Saves.galleryUnread();
    document.querySelectorAll(".gal-badge").forEach((badge) => {
      const n = unread[badge.dataset.badge] || 0;
      if (n > 0) {
        badge.textContent = n > 9 ? "9+" : String(n);
        badge.classList.remove("hidden");
        badge.classList.add("pulse");
        badge.setAttribute("aria-hidden", "false");
      } else {
        /* v3.5.364：清零时把数字也抹掉 —— 只加 hidden 会在 DOM 里留着旧数字（"2"），
           截图/无障碍树/自动化抓 textContent 都会读到已清零的假值。 */
        badge.textContent = "";
        badge.classList.add("hidden");
        badge.classList.remove("pulse");
        badge.setAttribute("aria-hidden", "true");
      }
    });
    // 读屏：把「n 项新解锁未查看」写进宿主按钮的可访问名（与朋友圈 aria-label 一致）
    const label = (btn, base, n) => {
      if (!btn) return;
      btn.setAttribute("aria-label", n > 0 ? `${base}，${n} 项新解锁未查看` : base);
    };
    label(document.getElementById("btn-keywords"), "关键词", unread.keywords);
    label(document.getElementById("btn-cg"), "CG图鉴", unread.cgs);
    const t = document.querySelector(".title-menu");
    if (t) {
      // 标题页三个入口（按钮里还嵌着红点 span，所以状态只写进 aria-label，不动按钮文字）
      label(t.querySelector('[data-action="gallery"]'), "结局图鉴", unread.endings);
      label(t.querySelector('[data-action="cg"]'), "CG 图鉴", unread.cgs);
      label(t.querySelector('[data-action="keywords"]'), "关键词收集", unread.keywords);
    }
  }
  window.__gaymeUpdateGalleryBadges = updateGalleryBadges;
  /* v3.5.364：某一类「全部条目」的 id 列表（与 updateGalleryBadges / markGallerySeen 用同一口径）。
     关键词一类把合成产物也算进来 —— 关键词页本来就把「已合成概念」列在一起。 */
  let galleryPendingKind = null;   // "gallery" | "cg" | "keywords"，关闭面板时据此标记已读
  let momentPending = false;       // v3.5.366：朋友圈打开时置位，关闭面板才 markMomentsSeen
  /* v3.5.367：浮层（#overlay）打开时，把**背景兄弟节点**从无障碍树里摘掉。
     原来只有 trapFocusIn 用 keydown 拦 Tab —— 键盘用户被关在面板里，读屏用户却还能顺着
     虚拟光标读到顶栏「朋友圈 / 存档 / 收件箱」并双击触发（实测浮层打开期间这 20 个可访问名一个不少）。
     注意：#overlay 是 #game 的子节点，所以不能给 #game 加 aria-hidden（会连带隐藏面板自身），
     只能逐个 hide 面板的兄弟节点；#flash-hint（浮字提示）与 #boot-screen 不在此列，播报不受影响。 */
  const OVERLAY_BG_IDS = ["top-bar", "title-screen", "dialog-box", "choices", "ending-screen",
    "day-bar", "heart-bar", "clue-layer", "bg-layer", "bg-overlay", "char-layer"];
  let overlayBgRestore = [];       // [[node, 原 aria-hidden 值], …]，关闭浮层时原样还原
  function hideOverlayBackground() {
    overlayBgRestore = [];
    OVERLAY_BG_IDS.forEach((id) => {
      const node = document.getElementById(id);
      if (!node) return;
      overlayBgRestore.push([node, node.getAttribute("aria-hidden")]);
      node.setAttribute("aria-hidden", "true");
    });
  }
  function restoreOverlayBackground() {
    overlayBgRestore.forEach(([node, prev]) => {
      if (!node || !node.isConnected) return;
      if (prev === null) node.removeAttribute("aria-hidden");
      else node.setAttribute("aria-hidden", prev);
    });
    overlayBgRestore = [];
  }
  function galleryAllIds(kind) {
    if (kind === "endings") return Array.isArray(Saves.endings?.unlocked) ? Saves.endings.unlocked : [];
    if (kind === "cgs") return Saves.getCGs();
    return Saves.getKeywords().concat(Saves.getComposed());
  }
  const GALLERY_KIND = { gallery: "endings", cg: "cgs", keywords: "keywords" };
  /* 面板渲染时用：本次打开时「还没看过」的 id 集合（panels 给这些卡片挂「新」角标）。 */
  window.__gaymeGalleryNewSet = function (kind) {
    const seen = new Set(Saves.getGallerySeen()[kind] || []);
    return new Set(galleryAllIds(kind).filter((id) => id && !seen.has(id)));
  };

  function updateInboxBadge() {
    if (!el.inboxBadge) return;
    el.inboxBadge.setAttribute("aria-hidden", "true");
    const n = Saves.inboxUnreadCount();
    if (n > 0) {
      el.inboxBadge.textContent = n > 9 ? "9+" : n;
      el.inboxBadge.classList.remove("hidden");
      el.inboxBadge.classList.add("pulse");
    } else {
      el.inboxBadge.classList.add("hidden");
      el.inboxBadge.classList.remove("pulse");
    }
    if (el.inboxBtn) {
      el.inboxBtn.setAttribute("aria-label", n > 0 ? `收件箱，${n} 条未读消息` : "收件箱");
    }
  }

  /* ============ 标题页「继续游戏」状态 ============ */
  // v3.5.220：没有自动存档/快存时，标题页的「继续游戏」整颗按钮看起来和「开始新游戏」一样亮，
  // 新玩家第一眼往往先点它，然后只得到一句「没有可继续的存档」。改为弱化显示（虚线边 + 半透明）
  // 并挂 title 说明，点击仍给提示，不改成 disabled（保持键盘/读屏一致的可点语义）。
  function syncTitleContinueState() {
    const btn = document.querySelector('#title-screen button[data-action="continue"]');
    if (!btn) return;
    const hasSave = !!(Saves.getAutoSnapshot() || Saves.getQuickSave());
    btn.classList.toggle("is-empty", !hasSave);
    if (hasSave) btn.removeAttribute("title");
    else btn.title = "还没有存档——先「开始新游戏」，之后可从自动存档接着玩";
  }

  /* ============ 朋友圈 ============ */

  /* ============ 梦境 ============ */
  function enterDream(dream, currentNodeId) {
    el.dialogBox.classList.add("hidden");
    const layer = document.createElement("div");
    layer.className = "dream-layer";
    const title = document.createElement("div");
    title.className = "dream-title";
    title.textContent = dream.title || "❉ 梦 境 ❉";
    layer.appendChild(title);
    const hint = document.createElement("div");
    hint.className = "dream-hint";
    hint.textContent = dream.hint || "点击场景探索 · 收集梦境碎片";
    layer.appendChild(hint);
    document.getElementById("game").appendChild(layer);

    const scenes = dream.scenes || [];
    let activeSceneCard = null;   // v3.4.54：同一时间只保留一张场景卡，避免连点多张卡重叠
    // v3.5.203：不再用写死的百分比摆位（窄屏两圆互压、矮屏掉出视口），交给 .dream-grid 网格自适应
    const grid = document.createElement("div");
    grid.className = "dream-grid";
    layer.appendChild(grid);
    scenes.forEach((sc, idx) => {
      const btn = document.createElement("div");
      btn.className = "dream-scene";
      btn.innerHTML = `<div class="ds-icon">${sc.icon || "✦"}</div><div>${escapeHtml(sc.label || "场景")}</div>`;
      // v3.5.324：同线索热点——div + onclick 键盘不可达，进入梦境后纯键盘玩家只能「醒来」，
      // 4 个场景的碎片、性格点与剧情文本全都拿不到。
      btn.setAttribute("role", "button");
      btn.tabIndex = 0;
      btn.setAttribute("aria-label", `梦境场景：${sc.label || "场景"}`);
      btn.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); btn.click(); }
      });
      btn.onclick = () => {
        if (btn.classList.contains("visited")) return;
        btn.classList.add("visited");
        btn.setAttribute("aria-label", `梦境场景：${sc.label || "场景"}（已看过）`);
        // v3.4.54：打开新场景前先关掉上一张卡，避免多张卡片在同一中心叠住
        if (activeSceneCard) activeSceneCard.remove();
        // 显示场景对话
        const txt = document.createElement("div");
        txt.className = "dream-scene-card";   // v3.5.361：Esc 要先关场景卡再谈「醒来」
        activeSceneCard = txt;
        // v3.5.203：场景卡原来没有高度上限，320×480 下长文案会把「合上」按钮顶出屏外；
        // 改成最多 86vh 并在内部滚动，按钮永远留在卡里。
        txt.style.cssText = "position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:min(520px,88vw);max-height:86vh;overflow-y:auto;padding:clamp(16px,4vw,24px) clamp(16px,4vw,32px);background:rgba(20,16,28,0.92);border:1px solid rgba(200,168,224,0.5);border-radius:14px;color:#ffd8e4;font-size:calc(15px * var(--ui-scale, 1));line-height:2;letter-spacing:1px;box-shadow:0 8px 30px rgba(0,0,0,0.7);z-index:37;";
        txt.innerHTML = `<div style="color:#c8a8e0;font-size:calc(13px * var(--ui-scale, 1));letter-spacing:3px;margin-bottom:10px;">${escapeHtml(sc.label || "场景")}</div>${escapeHtml(sc.text || "")}`;
        const closeBtn = document.createElement("button");
        closeBtn.textContent = "合上";
        closeBtn.style.cssText = "margin-top:18px;display:block;margin-left:auto;padding:8px 20px;background:rgba(180,80,120,0.4);border:1px solid rgba(255,200,220,0.5);border-radius:8px;color:#ffd8e4;font-family:inherit;font-size:calc(13px * var(--ui-scale, 1));letter-spacing:3px;cursor:pointer;";
        closeBtn.onclick = (e) => { e.stopPropagation(); txt.remove(); if (activeSceneCard === txt) activeSceneCard = null; };
        txt.appendChild(closeBtn);
        layer.appendChild(txt);
        // 收集碎片
        if (sc.shard) {
          if (Saves.addDreamShard(sc.shard.id, sc.shard.text)) {
            // v3.4.54：提示玩家读得懂的碎片内容，不再暴露 dream_shard_* 内部 ID
            flashHint(`✦ 梦境碎片：${sc.shard.text || "已收集"}`, 2600);
          }
        }
        // 累积性格
        if (sc.personality) {
          for (const dim in sc.personality) Saves.addPersonality(dim, sc.personality[dim]);
        }
      };
      grid.appendChild(btn);
    });

    // 退出按钮
    const exit = document.createElement("button");
    exit.textContent = "✕ 醒来";
    exit.style.cssText = "position:absolute;top:20px;right:20px;padding:8px 18px;background:rgba(60,30,75,0.8);border:1px solid rgba(255,200,220,0.4);border-radius:8px;color:#ffd8e4;font-family:inherit;font-size:calc(13px * var(--ui-scale, 1));letter-spacing:3px;cursor:pointer;z-index:37;";
    exit.onclick = () => {
      layer.remove();
      const node = SCRIPT[currentNodeId];
      if (node && node.next) gotoNode(node.next);
    };
    layer.appendChild(exit);
    /* v3.5.360：梦境层同样不在 #overlay 里，4 个场景卡是 role=button 可 Tab 到达，但没有困焦 ——
       焦点跑到层外后玩家只会看到「✕ 醒来」，场景卡与已打开的「合上」按钮再也找不到。
       初始焦点给第一个场景卡（玩家进来第一件事就是挑场景）。 */
    trapFocusIn(layer, { initialFocus: grid.querySelector(".dream-scene") });
  }

  // v3.5.409：浮层内容区两端渐隐 —— 回响（.echo-layer）与气味闪回（.scent-recall-layer）自身
  // 就是滚动容器（overflow-y:auto），所以直接把公共判据绑在层上。必须在该层 appendChild 之后调用：
  // 未挂进文档时 scrollHeight/clientHeight 都是 0，首帧判「不可滚」就再也不挂类（v3.5.406 踩过）。
  function bindLayerScrollFade(el) {
    if (el && window.SakuraScrollFade && typeof window.SakuraScrollFade.bind === "function") {
      window.SakuraScrollFade.bind(el);
    }
  }

  function triggerEcho(echo, currentNodeId) {
    const layer = document.createElement("div");
    layer.className = "echo-layer";
    layer.id = "echo-layer";

    const head = document.createElement("div");
    head.className = "echo-head";
    head.innerHTML = `<span class="echo-icon">❝</span> 回 声 <span class="echo-icon">❞</span>`;
    layer.appendChild(head);

    const quote = document.createElement("div");
    quote.className = "echo-quote";
    quote.textContent = echo.text || "";
    layer.appendChild(quote);

    const ctx = document.createElement("div");
    ctx.className = "echo-ctx";
    ctx.textContent = echo.ctx ? `—— ${echo.ctx}` : "—— 你曾经说过";
    layer.appendChild(ctx);

    // 检查是否已保存为回声
    const saved = Saves.getEcho(echo.id);
    if (saved && saved.acknowledged) {
      const ack = document.createElement("div");
      ack.className = "echo-acknowledged";
      ack.textContent = `（你已选择：${saved.acknowledged === "admit" ? "承认" : saved.acknowledged === "deny" ? "否认" : "沉默"}）`;
      layer.appendChild(ack);
      const close = document.createElement("button");
      close.className = "echo-close";
      close.textContent = "✕ 继续";
      close.onclick = () => { layer.remove(); };
      layer.appendChild(close);
      document.getElementById("game").appendChild(layer);
      bindLayerScrollFade(layer);   // v3.5.409：内容高于视口时两端渐隐
      trapFocusIn(layer, { initialFocus: close });   // v3.5.359：已确认态只有一个「继续」按钮
      return;
    }

    const choices = echo.choices || [];
    const btns = document.createElement("div");
    btns.className = "echo-choices";
    choices.forEach(c => {
      const b = document.createElement("button");
      b.className = "echo-choice";
      b.textContent = c.text;
      b.onclick = () => {
        Saves.acknowledgeEcho(echo.id, c.value);
        if (c.add) { applyAdd(c.add); updateHeartBar(); }
        if (c.personality) for (const dim in c.personality) Saves.addPersonality(dim, c.personality[dim]);
        if (c.memory && !Saves.isMemoryUnlocked(c.memory.id)) {
          Saves.saveMemory(c.memory.id, c.memory.text, c.memory.title);
          // v3.5.325：同线索记忆，念标题（推门一笔）而不是 id（诗雨·开场·鼓励）
          flashHint(`✦ 记忆片段：${c.memory.title || c.memory.id}`);
        }
        layer.remove();
        if (c.next) gotoNode(c.next);
      };
      btns.appendChild(b);
    });
    layer.appendChild(btns);

    document.getElementById("game").appendChild(layer);
    bindLayerScrollFade(layer);   // v3.5.409：同上（130% 下 320×480 实测 sh 516 / ch 480 已可滚）
    trapFocusIn(layer);   // v3.5.359：回响选项按钮成了层内 Tab 循环区
  }

  function triggerScentRecall(recall, currentNodeId) {
    const node = SCRIPT[currentNodeId];
    const hasScent = Saves.isScentCollected(recall.scentId);
    const already = Saves.isScentRecalled(recall.scentId, recall.recallId);

    if (!hasScent) {
      // 未收集过该气味 → 直接跳过
      const jumpTo = recall.skipNext || (node && node.next);
      if (jumpTo) gotoNode(jumpTo);
      return;
    }

    // 已收集且已触发过 → 视为已确认，直接走已确认分支（避免重复弹窗）
    if (already) {
      const ack = recall.acknowledgedNext || (node && node.next);
      if (ack) gotoNode(ack);
      return;
    }

    el.dialogBox.classList.add("hidden");
    const layer = document.createElement("div");
    layer.className = "scent-recall-layer";
    layer.id = "scent-recall-layer";
    layer.innerHTML = `
      <div class="scent-recall-quote">
        <div class="scent-recall-label">✦ 气味闪回</div>
        <div class="scent-recall-text">${recall.text || ""}</div>
        <div class="scent-recall-flashback">${recall.flashback || ""}</div>
      </div>
      <div class="scent-recall-choices"></div>
    `;
    const choicesEl = layer.querySelector(".scent-recall-choices");

    (recall.choices || []).forEach(choice => {
      const btn = document.createElement("button");
      btn.className = "scent-recall-btn";
      btn.textContent = choice.text;
      btn.onclick = () => {
        if (choice.add) { applyAdd(choice.add); updateHeartBar(); }
        if (choice.personality) {
          for (const dim in choice.personality) Saves.addPersonality(dim, choice.personality[dim]);
        }
        if (choice.memory) {
          if (!Saves.isMemoryUnlocked(choice.memory.id)) {
            Saves.saveMemory(choice.memory.id, choice.memory.text, choice.memory.title);
            flashHint(`✦ 新记忆：${choice.memory.title}`);
          }
        }
        Saves.markScentRecalled(recall.scentId, recall.recallId);
        layer.remove();
        const jumpTo = choice.next || (node && node.next);
        if (jumpTo) gotoNode(jumpTo);
      };
      choicesEl.appendChild(btn);
    });

    document.getElementById("game").appendChild(layer);
    bindLayerScrollFade(layer);   // v3.5.409：同回响层
    trapFocusIn(layer);   // v3.5.359：闪回选项成了层内 Tab 循环区
  }

  // 在指定节点触发时光胶囊投递（读取未投递的胶囊）
  function deliverTimecapsules(nodeId) {
    const caps = Saves.getTimecapsulesForNode(nodeId);
    if (!caps.length) return;
    const layer = document.createElement("div");
    layer.className = "timecapsule-deliver-layer";
    layer.id = "timecapsule-deliver-layer";
    const capsHtml = caps.map((c, i) => `<div class="tc-deliver-item" data-idx="${i}">
      <div class="tc-deliver-label">来自过去的胶囊 #${i + 1}</div>
      <div class="tc-deliver-msg">${escapeHtml(c.message || "")}</div>
    </div>`).join("");
    /* v3.5.406：卡片内分区。原来标题 + 全部胶囊 + 「读完」都在一张会整卡溢出的卡里，
       非矮屏档（高度 > 560）这一层是 flex + center + overflow:visible：390×844 收 3 颗
       满字胶囊时 wrap 高 1503、卡片顶 -315（标题整块在屏外）、「读完」1115–1158 在视口外，
       而层本身不可滚 —— 玩家读完信也没有出口，直接卡死在这一层。
       现在内容（标题 + 胶囊）进 .tc-deliver-scroll，是卡内唯一滚动区；
       「读完」留在 wrap 里 flex:0 0 auto 常驻卡底，任何档位都不用滚才点得到。 */
    layer.innerHTML = `
      <div class="tc-deliver-wrap">
        <div class="tc-deliver-scroll">
          <div class="tc-deliver-title">——过去的自己寄来了一封信——</div>
          ${capsHtml}
        </div>
        <button class="tc-deliver-close">读完</button>
      </div>
    `;
    layer.querySelector(".tc-deliver-close").onclick = () => {
      caps.forEach(c => Saves.markTimecapsuleDelivered(c.sourceNodeId));
      layer.remove();
    };
    document.getElementById("game").appendChild(layer);
    /* v3.5.406：卡内滚动区两端渐隐（与回信卡、后日谈四层同一份判据）。
       必须在 appendChild 之后再绑 —— 没挂进文档时元素不可布局，
       scrollHeight 与 clientHeight 都是 0，首帧就判「不可滚」，之后再没人 refresh，
       于是永远不挂类（第一版就是这么静默失效的）。 */
    const tcScroll = layer.querySelector(".tc-deliver-scroll");
    if (tcScroll && window.SakuraScrollFade && typeof window.SakuraScrollFade.bind === "function") {
      window.SakuraScrollFade.bind(tcScroll);
    }
    trapFocusIn(layer, { initialFocus: layer.querySelector(".tc-deliver-close") });   // v3.5.359
  }

  /* ============ 性格画像浮层（在关于页展示） ============ */

  /* ============ 返回标题 ============ */
  /* v3.5.385：返回标题的唯一确认入口。
     工具栏 🏠 按钮与 Esc 键原本走两条不同的路：按钮 confirm 一次，Esc 直接把整局清掉。
     回标题不会自动存档，所以这里必须拦一道 —— 提示语沿用按钮原来那句，不改文案。 */
  function confirmBackToTitle() {
    if (confirm("返回标题画面？未保存的进度会丢失。")) {
      backToTitle();
      return true;
    }
    return false;
  }

  function backToTitle() {
    // v3.5.369：回标题时强制落盘累计探索度，玩家直接关页面也不丢
    flushExploredNodes(true);
    state.sessionId += 1;
    window.GameLifecycle?.cancelAll();
    if (window.Minigames?.cancelAll) window.Minigames.cancelAll();
    clearTimeout(state.autoTimer);
    clearTimeout(state.typeTimer);
    state.autoMode = false;
    state.skipMode = false;
    state.isTyping = false;
    state.typingText = "";
    state.typeOnDone = null;
    state.currentNode = null;
    state.pendingInteraction = false;
    state.inGame = false;
    stopBgm();
    if (perspectiveBtn) { perspectiveBtn.remove(); perspectiveBtn = null; }
    const pLayer = document.getElementById("perspective-layer");
    if (pLayer) pLayer.remove();
    // 清理 v0.5.0 浮层
    const dreamLayer = document.querySelector(".dream-layer");
    if (dreamLayer) dreamLayer.remove();
    const doodleLayer = document.querySelector(".doodle-layer");
    if (doodleLayer) doodleLayer.remove();
    const inboxReply = document.getElementById("inbox-reply-layer");
    if (inboxReply) inboxReply.remove();
    // 清理 v0.6.0 浮层
    const collageLayer = document.querySelector(".collage-layer");
    if (collageLayer) collageLayer.remove();
    const echoLayer = document.getElementById("echo-layer");
    if (echoLayer) echoLayer.remove();
    const photoLayer = document.querySelector(".photo-layer");
    if (photoLayer) photoLayer.remove();
    const rhythmLayer = document.querySelector(".rhythm-layer");
    if (rhythmLayer) rhythmLayer.remove();
    // 清理 v0.7.0 浮层（用 querySelectorAll 防止重复残留）
    document.querySelectorAll(".scent-layer").forEach(e => e.remove());
    document.querySelectorAll(".scent-recall-layer").forEach(e => e.remove());
    document.querySelectorAll(".silence-layer").forEach(e => e.remove());
    document.querySelectorAll(".touch-layer").forEach(e => e.remove());
    document.querySelectorAll(".temperature-layer").forEach(e => e.remove());
    // 清理 v0.8.0 浮层
    document.querySelectorAll(".tarot-layer").forEach(e => e.remove());
    document.querySelectorAll(".dreamweave-layer").forEach(e => e.remove());
    document.querySelectorAll(".handwriting-layer").forEach(e => e.remove());
    document.querySelectorAll(".spectrum-layer").forEach(e => e.remove());
    // 清理 v0.9.0 浮层
    document.querySelectorAll(".constellation-layer").forEach(e => e.remove());
    document.querySelectorAll(".stethoscope-layer").forEach(e => e.remove());
    document.querySelectorAll(".puzzle-layer").forEach(e => e.remove());
    document.querySelectorAll(".perfume-layer").forEach(e => e.remove());
    // 清理 v1.0.0 浮层
    document.querySelectorAll(".breath-layer").forEach(e => e.remove());
    document.querySelectorAll(".timecapsule-layer").forEach(e => e.remove());
    document.querySelectorAll(".timecapsule-deliver-layer").forEach(e => e.remove());
    document.querySelectorAll(".fold-layer").forEach(e => e.remove());
    document.querySelectorAll(".reflection-layer").forEach(e => e.remove());
    // 清理 v1.1.0 浮层
    document.querySelectorAll(".lightdraw-layer").forEach(e => e.remove());
    document.querySelectorAll(".mimic-layer").forEach(e => e.remove());
    document.querySelectorAll(".season-layer").forEach(e => e.remove());
    document.querySelectorAll(".pulse-layer").forEach(e => e.remove());
    document.querySelectorAll(".tea-layer").forEach(e => e.remove());
    document.querySelectorAll(".astronomy-layer").forEach(e => e.remove());
    document.querySelectorAll(".palette-layer").forEach(e => e.remove());
    document.querySelectorAll(".piano-layer").forEach(e => e.remove());
    document.querySelectorAll(".dice-layer").forEach(e => e.remove());
    document.querySelectorAll(".wind-layer").forEach(e => e.remove());
    document.querySelectorAll(".decode-layer").forEach(e => e.remove());
    document.querySelectorAll(".rain-layer").forEach(e => e.remove());
    document.querySelectorAll(".rubbing-layer").forEach(e => e.remove());
    document.querySelectorAll(".collect-layer").forEach(e => e.remove());
    document.querySelectorAll(".focus-layer").forEach(e => e.remove());
    document.querySelectorAll(".scentmem-layer").forEach(e => e.remove());
    document.querySelectorAll(".tealeaf-layer").forEach(e => e.remove());
    document.querySelectorAll(".shadow-layer").forEach(e => e.remove());
    document.querySelectorAll(".candle-layer").forEach(e => e.remove());
    document.querySelectorAll(".dial-layer").forEach(e => e.remove());
    document.querySelectorAll(".foggy-layer").forEach(e => e.remove());
    document.querySelectorAll(".sugar-layer").forEach(e => e.remove());
    document.querySelectorAll(".chime-layer").forEach(e => e.remove());
    document.querySelectorAll(".hourglass-layer").forEach(e => e.remove());
    document.querySelectorAll(".kite-layer").forEach(e => e.remove());
    document.querySelectorAll(".lock-layer").forEach(e => e.remove());
    document.querySelectorAll(".origami-layer").forEach(e => e.remove());
    document.querySelectorAll(".orbit-layer").forEach(e => e.remove());
    document.querySelectorAll(".firefly-layer").forEach(e => e.remove());
    document.querySelectorAll(".windchime-layer").forEach(e => e.remove());
    document.querySelectorAll(".bottle-layer").forEach(e => e.remove());
    document.querySelectorAll(".echoloc-layer").forEach(e => e.remove());
    document.querySelectorAll(".compass-layer").forEach(e => e.remove());
    document.querySelectorAll(".telegraph-layer").forEach(e => e.remove());
    document.querySelectorAll(".balance-layer").forEach(e => e.remove());
    document.querySelectorAll(".pendulum-layer").forEach(e => e.remove());
    document.querySelectorAll(".metronome-layer").forEach(e => e.remove());
    document.querySelectorAll(".starchart-layer").forEach(e => e.remove());
    document.querySelectorAll(".lens-layer").forEach(e => e.remove());
    document.querySelectorAll(".tuning-layer").forEach(e => e.remove());
    document.querySelectorAll(".eclipse-layer").forEach(e => e.remove());
    document.querySelectorAll(".stamp-layer").forEach(e => e.remove());
    document.querySelectorAll(".astrolabe-layer").forEach(e => e.remove());
    document.querySelectorAll(".sandpaint-layer").forEach(e => e.remove());
    document.querySelectorAll(".kaleido-layer").forEach(e => e.remove());
    document.querySelectorAll(".abacus-layer").forEach(e => e.remove());
    document.querySelectorAll(".gear-layer").forEach(e => e.remove());
    document.querySelectorAll(".topo-layer").forEach(e => e.remove());
    document.querySelectorAll(".sundial-layer").forEach(e => e.remove());
    document.querySelectorAll(".dye-layer").forEach(e => e.remove());
    document.querySelectorAll(".windmill-layer").forEach(e => e.remove());
    document.querySelectorAll(".weave-layer").forEach(e => e.remove());
    document.querySelectorAll(".mirror-layer").forEach(e => e.remove());
    document.querySelectorAll(".lantern-layer").forEach(e => e.remove());
    document.querySelectorAll(".ripple-layer").forEach(e => e.remove());
    document.querySelectorAll(".mosaic-layer").forEach(e => e.remove());
    document.querySelectorAll(".stele-layer").forEach(e => e.remove());
    document.querySelectorAll(".celestial-layer").forEach(e => e.remove());
    document.querySelectorAll(".drum-layer").forEach(e => e.remove());
    document.querySelectorAll(".vane-layer").forEach(e => e.remove());
    document.querySelectorAll(".clepsydra-layer").forEach(e => e.remove());
    document.querySelectorAll(".jigsaw-layer").forEach(e => e.remove());
    document.querySelectorAll(".chess-layer").forEach(e => e.remove());
    document.querySelectorAll(".flag-layer").forEach(e => e.remove());
    document.querySelectorAll(".postcard-layer").forEach(e => e.remove());
    document.querySelectorAll(".timeline-layer").forEach(e => e.remove());
    document.querySelectorAll(".triage-layer").forEach(e => e.remove());
    document.querySelectorAll(".wall-layer").forEach(e => e.remove());
    document.querySelectorAll(".proofread-layer").forEach(e => e.remove());
    // 恢复温度叠加
    if (el.bgOverlay) el.bgOverlay.style.background = "transparent";
    if (el.clueLayer) el.clueLayer.innerHTML = "";
    el.titleScreen.classList.remove("hidden");
    el.endingScreen.classList.add("hidden");
    document.body.classList.add("title-mode");
    el.dialogBox.classList.add("hidden");
    el.choices.classList.add("hidden");
    el.topBar.classList.remove("show");
    // v3.5.225：返回标题/进结局屏时一并收起「⋯」展开态——否则下一局一开局顶栏就是展开的多行抽屉
    el.topBar.classList.remove("expanded");
    el.charLayer.innerHTML = "";
    el.charLayer.dataset.sig = "";
    if (el.dayBar) { el.dayBar.style.opacity = "0"; delete el.dayBar.dataset.loop; }
    if (el.heartBar) el.heartBar.style.opacity = "0";
    setScene("cherry_full");
    updateTrueEndAccess();
    updateAfterwordAccess();
    updateLoopBadge();
    updateInboxBadge();
    updateMomentsBadge();
    syncTitleContinueState();
  }

  function updateTrueEndAccess() {
    const trueBtn = el.titleScreen.querySelector("button[data-action='trueend']");
    if (!trueBtn) return;
    if (hasAllGoodEndings()) {
      trueBtn.classList.remove("hidden");
      trueBtn.style.display = "";
      trueBtn.classList.add("special");
    } else {
      trueBtn.classList.add("hidden");
      trueBtn.style.display = "none";
    }
  }

  function updateAfterwordAccess() {
    const afterwordButton = el.titleScreen.querySelector("button[data-action='afterword']");
    if (!afterwordButton) return;
    const unlocked = isTrueEndUnlocked();
    afterwordButton.classList.toggle("hidden", !unlocked);
    afterwordButton.style.display = unlocked ? "" : "none";
    if (unlocked) afterwordButton.classList.add("special");
  }

  /* ============ 粒子系统 ============ */
  const particleCanvas = el.particles;
  const pctx = particleCanvas.getContext("2d");
  let particles = [];
  let particleAnim = null;
  let particleType = "none";
  // v3.5.5：粒子降载。cherry_full 单独降到 24 颗；同时记录当前颗数，
  // 让同名粒子类型在不同场景切换时也能按新颗数重建。
  let particleCount = 0;
  // v3.5.5：pointerdown 期间暂停粒子帧，避免点击和粒子 rAF 抢主线程。
  let particlePointerPaused = false;
  let particleOverlayPaused = false;
  let particleResumeTimer = 0;

  function resizeCanvas() {
    particleCanvas.width = window.innerWidth;
    particleCanvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  // v3.5.221：转屏/改窗口后重新计算下翻提示。
  // 原先 hint 只在 #dialog-text 的 scroll 事件里更新，而旋转只改布局不触发 scroll：
  // 竖屏读到第 4/6 页 → 转横屏变「▼」→ 转回竖屏，正文又变回 6 页，提示却仍停在裸「▼」，
  // 玩家以为读完了，点一下却发现还在翻页。resize/orientationchange 都补一次重算。
  let hintRecalcTimer = 0;
  let lastLayoutWidth = window.innerWidth;
  function recalcDialogScrollHintSoon() {
    clearTimeout(hintRecalcTimer);
    // v3.5.222：布局变化会把正文 scrollTop 夹到新范围，这期间的 scroll 不算阅读进度
    ratioSuppressUntil = Date.now() + 300;
    hintRecalcTimer = setTimeout(() => {
      const widthChanged = window.innerWidth !== lastLayoutWidth;
      lastLayoutWidth = window.innerWidth;
      if (!state.inGame) return;
      // v3.5.290：布局变了，行高对齐要按新宽度/字号重算（打字进行中不动，打完再收口）
      if (!state.isTyping) snapDialogLineBox();
      // 只有宽度变化（旋转、拖窗口）才按比例还原；键盘弹出只改高度，保持原位置
      if (widthChanged && !state.isTyping) restoreReadProgress();
      updateDialogScrollHint();
    }, 120);
  }
  window.addEventListener("resize", recalcDialogScrollHintSoon);
  window.addEventListener("orientationchange", recalcDialogScrollHintSoon);
  /* v3.5.448：转屏/改窗口后 #choices 的可视高度变了，选项层渐隐要重算（SakuraScrollFade 的
     refresh 是 rAF 节流的一次性重算）。内容不足一屏时会自动撤类，不会留假承诺。 */
  const refreshChoicesFade = () => { el.choices?.__sakuraFadeRefresh?.(); };
  window.addEventListener("resize", refreshChoicesFade, { passive: true });
  window.addEventListener("orientationchange", refreshChoicesFade, { passive: true });

  function getParticleType(scene) {
    if (!Saves.settings.particles || Saves.settings.reduceMotion) return "none";
    if (scene === "rain") return "rain";
    if (["winter", "ending_bad", "ending_normal"].includes(scene)) return "snow";
    if (["cherry_full", "school_gate", "classroom", "library", "hallway", "art_room", "home_room", "cafeteria", "festival"].includes(scene)) return "sakura";
    return "none";
  }

  function updateParticles(scene) {
    // 减动效：系统「减弱动态效果」或设置项开启时都不生成粒子
    if (Saves.settings.reduceMotion || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) { stopParticles(); return; }
    const newType = getParticleType(scene);
    // v3.5.5：cherry_full 60 → 24；其他场景保持原数量。
    const count = newType === "rain" ? 100 : (scene === "cherry_full" ? 24 : 60);
    if (newType === particleType && count === particleCount) return;
    particleType = newType;
    particleCount = count;
    particles = [];
    if (particleType === "none") { stopParticles(); return; }
    for (let i = 0; i < count; i++) particles.push(createParticle());
    if (!particleAnim) animateParticles();
  }

  function stopParticles() {
    if (particleAnim) { cancelAnimationFrame(particleAnim); particleAnim = null; }
    clearTimeout(particleResumeTimer);
    particlePointerPaused = false;
    particleOverlayPaused = false;
    pctx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
  }
  // v3.4.97：浮层打开时暂停粒子；否则遮罩后面的 canvas 仍在 60fps 重绘，
  // 会和「关于」首开的样式/布局抢主线程。关闭浮层时按当前粒子类型恢复。
  function pauseParticlesForOverlay() {
    particleOverlayPaused = true;
    if (!particleAnim) return;
    cancelAnimationFrame(particleAnim);
    particleAnim = null;
  }
  function resumeParticlesForOverlay() {
    particleOverlayPaused = false;
    if (particleType !== "none" && !particlePointerPaused && !particleAnim) animateParticles();
  }
  // v3.5.5：pointerdown 时先停一帧粒子，pointerup 后延迟恢复。
  // 这样点击事件不用和粒子 rAF 抢同一段主线程；连续快速点击会不断顺延恢复时间。
  function pauseParticlesForPointer() {
    if (!particleAnim) return;
    cancelAnimationFrame(particleAnim);
    particleAnim = null;
    particlePointerPaused = true;
    clearTimeout(particleResumeTimer);
  }
  function scheduleResumeParticlesForPointer() {
    if (!particlePointerPaused) return;
    clearTimeout(particleResumeTimer);
    particleResumeTimer = setTimeout(() => {
      particlePointerPaused = false;
      if (particleType !== "none" && !particleOverlayPaused && !particleAnim) animateParticles();
    }, 120);
  }
  document.addEventListener("pointerdown", pauseParticlesForPointer, { capture: true, passive: true });
  document.addEventListener("pointerup", scheduleResumeParticlesForPointer, { capture: true, passive: true });
  document.addEventListener("pointercancel", scheduleResumeParticlesForPointer, { capture: true, passive: true });

  function createParticle() {
    const w = particleCanvas.width, h = particleCanvas.height;
    if (particleType === "sakura") {
      return { x: Math.random()*w, y: Math.random()*h, size: 4+Math.random()*6, speed: 0.4+Math.random()*1.2, sway: Math.random()*2-1, swayPhase: Math.random()*Math.PI*2, rot: Math.random()*Math.PI*2, rotSpeed: (Math.random()-0.5)*0.04, alpha: 0.5+Math.random()*0.4, hue: 340+Math.random()*20 };
    } else if (particleType === "rain") {
      return { x: Math.random()*w, y: Math.random()*h, len: 12+Math.random()*14, speed: 8+Math.random()*6, alpha: 0.3+Math.random()*0.4 };
    } else if (particleType === "snow") {
      return { x: Math.random()*w, y: Math.random()*h, size: 2+Math.random()*3, speed: 0.6+Math.random()*1.2, sway: Math.random()*2-1, swayPhase: Math.random()*Math.PI*2, alpha: 0.5+Math.random()*0.5 };
    }
  }

  function animateParticles() {
    pctx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
    const w = particleCanvas.width, h = particleCanvas.height;
    // v3.5.5：樱花每帧只 save/restore 一次；每颗粒子用 setTransform 重置绝对变换，
    // 不再逐颗 save/translate/rotate/restore。canvas 状态切换是 4× CPU 下的主要自耗之一。
    const isSakura = particleType === "sakura";
    if (isSakura) pctx.save();
    particles.forEach((p) => {
      if (isSakura) {
        p.swayPhase += 0.02; p.x += Math.sin(p.swayPhase)*p.sway*0.8; p.y += p.speed; p.rot += p.rotSpeed;
        if (p.y > h + 10) { p.y = -10; p.x = Math.random()*w; }
        pctx.setTransform(1, 0, 0, 1, p.x, p.y);
        pctx.rotate(p.rot);
        pctx.globalAlpha = p.alpha;
        pctx.fillStyle = `hsl(${p.hue}, 80%, 85%)`;
        pctx.beginPath(); pctx.ellipse(0, 0, p.size, p.size*0.55, 0, 0, Math.PI*2); pctx.fill();
      } else if (particleType === "rain") {
        p.y += p.speed; p.x -= p.speed*0.2;
        if (p.y > h) { p.y = -20; p.x = Math.random()*w; }
        pctx.strokeStyle = `rgba(180,200,220,${p.alpha})`; pctx.lineWidth = 1;
        pctx.beginPath(); pctx.moveTo(p.x, p.y); pctx.lineTo(p.x - p.speed*0.2, p.y - p.len); pctx.stroke();
      } else if (particleType === "snow") {
        p.swayPhase += 0.02; p.x += Math.sin(p.swayPhase)*p.sway*0.6; p.y += p.speed;
        if (p.y > h) { p.y = -10; p.x = Math.random()*w; }
        pctx.fillStyle = `rgba(255,255,255,${p.alpha})`;
        pctx.beginPath(); pctx.arc(p.x, p.y, p.size, 0, Math.PI*2); pctx.fill();
      }
    });
    if (isSakura) pctx.restore();
    if (particleType !== "none") particleAnim = requestAnimationFrame(animateParticles);
  }

  /* ============ BGM 与音效（v3.3.4 真实配乐 + 程序化兜底）============
     场景 mood → audio/bgm/*.ogg（免版权曲目，作者 Patrick de Arteaga，见「关于」）。
     切场景时两个 HTMLAudioElement 交叉淡入淡出（1.2 秒），循环播放。
     自动播放被浏览器拦截时挂起，等下一次用户手势重试；
     本地音频缺失/解码失败时回退到 v2.9.7 的三层程序化配乐
     （和弦垫 + 低音 + 五声音阶随机游走旋律）。
     另提供 8 种音效（点击 / 翻页 / 信纸 / 关键词 / 成功 / 失败 / 风铃 / 环境雨蝉），
     v3.4.31 起优先播放 CC0 录制采样，缺失时回落程序化合成；经 window.GameSfx 暴露。 */
  let audioCtx = null;
  let bgmGain = null;
  let sfxGain = null;
  // 真实配乐
  const BGM_TRACKS = {
    // v3.5.66：带版本串绕过 nginx 的一年 immutable 缓存；实际文件名保持不变。
    default: `audio/bgm/daily.ogg?v=${GAME_VERSION}`,
    bright: `audio/bgm/bright.ogg?v=${GAME_VERSION}`,
    sad: `audio/bgm/sad.ogg?v=${GAME_VERSION}`,
    calm: `audio/bgm/calm.ogg?v=${GAME_VERSION}`,
    active: `audio/bgm/active.ogg?v=${GAME_VERSION}`,
  };
  const BGM_FADE_MS = 1200;
  let bgmTracks = null;           // mood → HTMLAudioElement
  let bgmAudioEl = null;          // 当前曲目
  let bgmMood = null;             // 当前 mood
  let bgmFadeRaf = null;          // 交叉淡入淡出动画帧
  let bgmFadePrev = null;         // 正在淡出的上一条曲目（被打断时必须显式暂停）
  function setSfxVolume(v) { const n = Number(v); if (!Number.isFinite(n)) return; if (sfxGain) sfxGain.gain.value = n; }
  function setBgmVolume(v) { const n = Number(v); if (!Number.isFinite(n)) return; if (bgmGain) bgmGain.gain.value = n; if (bgmAudioEl) bgmAudioEl.volume = n; }
  let bgmRealUnavailable = false; // 真实音频整体不可用 → 全部走程序化
  let bgmUnlockBound = false;     // 是否已挂起「等用户手势重试」
  // v3.5.455：配乐被浏览器自动播放策略拦下时，此前玩家侧完全没有感知——
  // 设置里音乐显示「开启」，实际一点声音都没有，也没有任何提示。下面两个位用来把这件事说出声。
  let bgmBlocked = false;         // 真实曲目当前处于「被拦、还没播起来」状态
  let bgmBlockedHinted = false;   // 「被拦」提示只打扰一次
  let bgmRetryFailed = false;     // 用户手势重试也失败过：别再让他反复点
  // 程序化兜底
  let currentBgm = null;
  let bgmSchedulerTimer = null;
  let bgmStep = 0;
  let bgmNextTime = 0;
  let bgmConfig = null;
  let bgmMelIdx = 2;

  const midiFreq = (n) => 440 * Math.pow(2, (n - 69) / 12);

  /* v3.4.31 真实音效采样：优先播放 CC0 录制音效，未就绪 / 解码失败时回落程序化合成。
     8 个采样见 audio/sfx/（Kenney Interface Sounds / OpenGameArt，署名见「关于」）；
     rain / cicada 是短环境音，随场景切换播放并在下一次切换时打断。 */
  const SFX_SAMPLES = {
    click: "audio/sfx/click.ogg",
    page: "audio/sfx/page.ogg",
    letter: "audio/sfx/letter.ogg",
    success: "audio/sfx/success.ogg",
    fail: "audio/sfx/fail.ogg",
    windchime: "audio/sfx/windchime.ogg",
    rain: "audio/sfx/rain.ogg",
    cicada: "audio/sfx/cicada.ogg",
  };
  // 各类音效的基准音量（环境音更轻，避免盖过配乐与对白）
  const SFX_GAINS = { click: 0.5, page: 0.45, letter: 0.55, success: 0.6, fail: 0.6, windchime: 0.55, rain: 0.22, cicada: 0.18 };
  // 场景 → 环境音；未列出的场景保持安静
  const AMBIENT_SCENES = { rain: "rain", summer: "cicada", field: "cicada" };
  const sfxCache = {};        // kind → AudioBuffer | null（null＝加载/解码失败，永久走程序化）
  let ambientVoice = null;    // 正在播放的环境音 { src }

  function loadSfxSample(kind) {
    if (kind in sfxCache) return;
    const src = SFX_SAMPLES[kind];
    if (!src || !audioCtx) return;
    sfxCache[kind] = null;    // 先占位，避免并发重复请求；解码成功后再覆盖
    fetch(src)
      .then((res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.arrayBuffer(); })
      .then((buf) => new Promise((resolve, reject) => audioCtx.decodeAudioData(buf, resolve, reject)))
      .then((buffer) => { sfxCache[kind] = buffer; })
      .catch(() => { sfxCache[kind] = null; });
  }

  function preloadSfxSamples() {
    Object.keys(SFX_SAMPLES).forEach(loadSfxSample);
  }

  /* 播放采样；返回 AudioBufferSourceNode，null 表示没有可用采样（调用方回落程序化） */
  function playSfxSample(kind, gainScale = 1) {
    const buffer = sfxCache[kind];
    if (!buffer || !audioCtx || !sfxGain) return null;
    const gain = (SFX_GAINS[kind] ?? 0.6) * gainScale;
    const src = audioCtx.createBufferSource();
    const env = audioCtx.createGain();
    src.buffer = buffer;
    env.gain.value = gain;
    src.connect(env); env.connect(sfxGain);
    src.start();
    return src;
  }

  function stopAmbient() {
    if (!ambientVoice) return;
    try { ambientVoice.src.stop(); } catch (e) { /* 已自然结束 */ }
    ambientVoice = null;
  }

  function playAmbientForScene(scene) {
    stopAmbient();
    if (!Saves.settings || (Saves.settings.sfxVolume ?? 0.6) <= 0) return;
    const kind = AMBIENT_SCENES[scene];
    if (!kind) return;
    ensureAudio();
    if (!audioCtx) return;
    if (!(kind in sfxCache)) loadSfxSample(kind);
    const src = playSfxSample(kind);
    if (!src) return;
    ambientVoice = { src };
    src.onended = () => { if (ambientVoice && ambientVoice.src === src) ambientVoice = null; };
  }

  /* v3.4.0 立绘位图清单：assets/portraits/<id>.webp 存在于此即启用位图渲染；
     文件缺失时自动回退内联 SVG（管线为「可插拔」，素材到位即替换上线） */
  const PORTRAIT_BITMAPS = new Set(["shiyu", "xiazhi", "sunian", "shen", "senior", "teacher"]);

  /* 每个 mood：4 小节和弦进行（MIDI 三和弦）、旋律音阶（MIDI）、
     旋律密度（每八分音符发声概率）、音色与三层音量配比 */
  const BGM_MOODS = {
    default: { bpm: 76, chords: [[48, 55, 52], [45, 52, 48], [41, 48, 45], [43, 50, 47]],
               scale: [60, 62, 64, 67, 69, 72, 74, 76], density: 0.5,
               melodyWave: "sine", padLevel: 0.05, bassLevel: 0.09, melLevel: 0.16 },
    bright:  { bpm: 100, chords: [[55, 59, 62], [60, 64, 67], [55, 59, 62], [50, 57, 54]],
               scale: [67, 69, 71, 74, 76, 79, 81], density: 0.62,
               melodyWave: "triangle", padLevel: 0.045, bassLevel: 0.08, melLevel: 0.14 },
    sad:     { bpm: 66, chords: [[45, 48, 52], [41, 45, 48], [43, 47, 50], [40, 44, 47]],
               scale: [57, 60, 62, 64, 67, 69, 72], density: 0.38,
               melodyWave: "sine", padLevel: 0.055, bassLevel: 0.09, melLevel: 0.15 },
    calm:    { bpm: 60, chords: [[43, 50, 47], [41, 48, 45], [45, 52, 48], [43, 50, 47]],
               scale: [60, 62, 64, 67, 69, 72], density: 0.32,
               melodyWave: "sine", padLevel: 0.05, bassLevel: 0.08, melLevel: 0.14 },
    active:  { bpm: 116, chords: [[52, 56, 59], [55, 59, 62], [57, 61, 64], [55, 59, 62]],
               scale: [64, 67, 69, 71, 74, 76, 79], density: 0.7,
               melodyWave: "triangle", padLevel: 0.04, bassLevel: 0.09, melLevel: 0.15 },
  };

  function ensureAudio() {
    if (!audioCtx) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        bgmGain = audioCtx.createGain();
        bgmGain.gain.value = Saves.settings.bgmVolume;
        bgmGain.connect(audioCtx.destination);
        sfxGain = audioCtx.createGain();
        sfxGain.gain.value = Saves.settings.sfxVolume ?? 0.6;
        sfxGain.connect(audioCtx.destination);
      } catch (e) { console.warn("AudioContext 不可用", e); }
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
    // v3.4.31：音频上下文就绪后预取 8 个音效采样（约 190KB），后续播放零等待
    if (audioCtx) preloadSfxSamples();
  }

  function bgmVolume() {
    return Math.max(0, Math.min(1, Saves.settings.bgmVolume ?? 0.4));
  }

  /* 真实配乐：首次使用时创建并缓存 5 个 audio 元素 */
  function ensureBgmTracks() {
    if (bgmTracks) return bgmTracks;
    bgmTracks = {};
    Object.entries(BGM_TRACKS).forEach(([mood, src]) => {
      const audio = new Audio();
      audio.src = src;
      audio.loop = true;
      audio.preload = "none";
      audio.volume = 0;
      bgmTracks[mood] = audio;
    });
    return bgmTracks;
  }

  /* v3.5.453：切后台 / 锁屏时暂停音频。
     v3.4.79 只补了「回前台恢复音频」这一侧，hidden 分支却一直只有 autoSave(true)——
     手机锁屏、切到别的 App、切标签，配乐（真实 ogg 与程序化 WebAudio 两条路径）照旧在响，
     既扰人又耗电；而「回前台专门 resume」恰好说明设计意图就是「前台才播」，hidden 侧是漏的。
     两条路径都要照顾：真实曲目是 HTMLAudioElement（pause 后回前台由 visible 分支 play 找回），
     程序化配乐跑在 AudioContext 上（suspend 会连音效一起停，回前台 resume 即恢复）。 */
  function suspendAudioForHidden() {
    try {
      if (bgmAudioEl && !bgmAudioEl.paused) bgmAudioEl.pause();   // 真实曲目：静音停播，下次 play 从当前位置续
    } catch (e) { /* 媒体元素被回收/不支持时忽略，不能影响存档 */ }
    if (audioCtx && audioCtx.state === "running") audioCtx.suspend().catch(() => {});
  }

  /* v3.5.454：恢复音频（visibilitychange 的 visible 与 pageshow 共用一份实现）。
     拆出来的原因：v3.5.453 的恢复逻辑内联在 visible 分支里，现在 bfcache 恢复也要用同一套；
     两处各写一份必然漂移（本轮就是「只补一侧」造成的缺陷，不能再重复同一个错误）。
     条件保持原样：玩家关掉 BGM 时不许自动放。 */
  /* v3.5.455：配乐「起不来」这件事只在这里说出来。
     两个入口都会走到：真实曲目 play() 被自动播放策略拒（NotAllowedError）、
     以及回前台恢复播放失败（iOS 内存回收后 play 同样可能失败）。
     口径与 v3.5.454 一致：同一件事只留一份实现，别在每个 catch 里各写一遍。 */
  /* v3.5.456：状态一变就通知设置面板（panel 侧监听 game:bgmstate 即时刷新那行说明）。
     放在这里统一定义，避免每个改动点自己拼 CustomEvent。 */
  function emitBgmState() {
    try { document.dispatchEvent(new CustomEvent("game:bgmstate")); } catch (e) {}
  }

  function noteBgmBlocked() {
    bgmBlocked = true;
    bindBgmUnlock();
    if (!bgmBlockedHinted) { bgmBlockedHinted = true; flashAction("音乐被系统拦下，点一下屏幕就能播放", 1800); }
    emitBgmState();
  }

  function resumeAudioForShown() {
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    // v3.5.455：回前台起不来同样要出声提示，不能继续静默
    if (Saves.settings.bgm && bgmAudioEl && bgmAudioEl.paused) bgmAudioEl.play().catch(() => noteBgmBlocked());
  }

  function playBgmForScene(scene) {
    if (!Saves.settings.bgm) { stopBgm(); return; }
    let mood = "default";
    if (["ending_good", "cherry_full", "festival"].includes(scene)) mood = "bright";
    else if (["ending_bad", "rain", "winter"].includes(scene)) mood = "sad";
    // v3.4.14：calm 组补漏——学姐夜戏（rooftop/river/forest/tunnel/sea）与观星/音乐等安静场景原先落日常曲
    else if (["art_room", "library", "home_room", "night", "rooftop", "river", "forest", "tunnel", "sea", "music_room", "observatory", "pond", "clock_room"].includes(scene)) mood = "calm";
    else if (["field", "sportsmeet", "summer"].includes(scene)) mood = "active";
    if (bgmMood === mood && (bgmAudioEl ? !bgmAudioEl.paused : !!currentBgm)) return;
    stopProgramBgm();
    bgmMood = mood;
    if (startRealBgm(mood)) return;
    // 兜底：先停掉可能仍在播的旧真实曲目，再启用程序化配乐
    if (bgmAudioEl) { bgmAudioEl.pause(); bgmAudioEl.currentTime = 0; bgmAudioEl.volume = 0; bgmAudioEl = null; }
    playMelody(mood);
    emitBgmState();   // v3.5.456：退化为合成音也要让设置面板说清楚
  }

  /* 启动真实曲目；返回 false 表示该 mood 不可用，调用方回退程序化配乐 */
  function startRealBgm(mood) {
    if (bgmRealUnavailable) return false;
    const track = ensureBgmTracks()[mood];
    if (!track) return false;
    const prev = bgmAudioEl;
    bgmAudioEl = track;
    track.currentTime = 0;
    track.volume = 0;
    track.onerror = () => {
      // v3.4.41：先试页面侧媒体缓存（离线已预热时换 blob 直供），缓存也没有才切程序化兜底
      const path = BGM_TRACKS[mood];
      const tryCache = window.MediaCache && path ? MediaCache.cachedUrl(path) : Promise.resolve(null);
      tryCache.then((url) => {
        if (url && bgmAudioEl === track) {
          track.onerror = null;            // 换源期间防再触发
          track.src = url;
          track.currentTime = 0;
          track.volume = 0;
          const p = track.play();
          if (p && p.catch) p.catch(() => {});
          return;
        }
        // 音频缺失或解码失败：切换全局兜底
        bgmRealUnavailable = true;
        if (bgmMood === mood) {
          stopBgm();
          bgmMood = mood;
          playMelody(mood);
        }
      });
    };
    const played = track.play();
    if (played && played.catch) {
      played.catch((err) => {
        // 自动播放策略拦截：等下一次用户手势再重试
        if (err && err.name === "NotAllowedError") noteBgmBlocked();   // v3.5.455：静音状态必须让玩家看见
        else if (track.onerror) track.onerror();
      });
    }
    fadeBgm(prev, track);
    emitBgmState();
    return true;
  }

  /* 双曲交叉淡入淡出：新曲 0→目标音量，旧曲目标→0 后暂停
     目标音量每帧从设置读取，滑杆拖动时无需重启动画也能跟上 */
  function fadeBgm(prev, next) {
    if (bgmFadeRaf) {
      cancelAnimationFrame(bgmFadeRaf);
      bgmFadeRaf = null;
      if (bgmFadePrev && bgmFadePrev !== next) {
        bgmFadePrev.pause(); bgmFadePrev.currentTime = 0; bgmFadePrev.volume = 0;
      }
    }
    bgmFadePrev = prev;
    const startVol = prev ? prev.volume : 0;
    const start = performance.now();
    const tick = (now) => {
      // rAF 时间戳可能早于 performance.now()，k 需夹在 [0,1]，否则音量会变成负值
      const k = Math.max(0, Math.min(1, (now - start) / BGM_FADE_MS));
      const target = bgmVolume();
      next.volume = target * k;
      if (prev && prev !== next) prev.volume = startVol * (1 - k);
      if (k < 1) { bgmFadeRaf = requestAnimationFrame(tick); return; }
      bgmFadeRaf = null;
      bgmFadePrev = null;
      if (prev && prev !== next) { prev.pause(); prev.currentTime = 0; prev.volume = 0; }
    };
    bgmFadeRaf = requestAnimationFrame(tick);
  }

  function bindBgmUnlock() {
    if (bgmUnlockBound) return;
    bgmUnlockBound = true;
    const retry = () => {
      bgmUnlockBound = false;
      document.removeEventListener("pointerdown", retry);
      document.removeEventListener("keydown", retry);
      if (Saves.settings.bgm && state.currentBg) playBgmForScene(state.currentBg);
      // v3.5.455：重试结果也要说一声——成功即「已恢复」闭环，仍失败就别让玩家继续点下去
      if (!bgmBlocked) return;
      setTimeout(() => {
        const recovered = Boolean(bgmAudioEl && !bgmAudioEl.paused);
        if (recovered) { bgmBlocked = false; flashAction("音乐已恢复播放", 1400); emitBgmState(); }
        else if (!bgmRetryFailed) { bgmRetryFailed = true; flashAction("音乐仍被系统拦下，可在设置里关掉音乐", 2200); }
      }, 700);
    };
    document.addEventListener("pointerdown", retry);
    document.addEventListener("keydown", retry);
  }

  /* v3.5.457：给玩家一个明确的自救入口。
     v3.5.455/456 的说法是「点一下屏幕就能播放」，但那是指针/键盘的隐式重试 —— 玩家在设置里
     想主动重试时反而只能去点别处（可能正好推进了一句对白）。这里提供可 await 的显式重试，
     返回是否真的起来了，面板据此给结果。 */
  async function retryBgmPlay() {
    if (!Saves.settings.bgm) return { ok: false, reason: "disabled" };
    if (!state.currentBg) return { ok: false, reason: "no-scene" };
    playBgmForScene(state.currentBg);
    await new Promise((r) => setTimeout(r, 650));
    const ok = Boolean(bgmAudioEl && !bgmAudioEl.paused);
    if (ok) { bgmBlocked = false; bgmRetryFailed = false; emitBgmState(); }
    return { ok, reason: ok ? "" : "still-blocked" };
  }

  function stopBgm() {
    if (bgmFadeRaf) { cancelAnimationFrame(bgmFadeRaf); bgmFadeRaf = null; }
    if (bgmFadePrev) {
      bgmFadePrev.pause(); bgmFadePrev.currentTime = 0; bgmFadePrev.volume = 0; bgmFadePrev = null;
    }
    stopAmbient();
    // v3.5.10：只在缓存已创建时释放。BGM 关闭时 stopBgm 会被 playBgmForScene 调用，
    // 原实现经 ensureBgmTracks() 无条件创建 5 个 audio，关闭 BGM 反而多出媒体对象。
    if (bgmTracks) {
      Object.values(bgmTracks).forEach((t) => {
        if (!t) return;
        try { t.pause(); t.currentTime = 0; t.volume = 0; } catch (e) {}
      });
    }
    bgmAudioEl = null;
    bgmMood = null;
    stopProgramBgm();
    emitBgmState();
  }

  function stopProgramBgm() {
    if (bgmSchedulerTimer) { clearInterval(bgmSchedulerTimer); bgmSchedulerTimer = null; }
    currentBgm = null;
    bgmConfig = null;
  }

  /* 程序化兜底配乐（真实音频不可用时使用） */
  function playMelody(mood) {
    ensureAudio();
    if (!audioCtx) return;
    stopProgramBgm();
    currentBgm = mood;
    bgmConfig = BGM_MOODS[mood] || BGM_MOODS.default;
    bgmStep = 0;
    bgmMelIdx = Math.min(2, bgmConfig.scale.length - 1);
    bgmNextTime = audioCtx.currentTime + 0.1;
    const stepDur = 60 / bgmConfig.bpm / 4;   // 十六分音符
    bgmSchedulerTimer = setInterval(() => {
      if (!audioCtx || currentBgm !== mood) return;
      const now = audioCtx.currentTime;
      // 后台标签被节流后不补排全部过期音符，避免一次性创建大量节点
      if (bgmNextTime < now - 1) bgmNextTime = now + 0.05;
      let guard = 0;
      while (bgmNextTime < now + 0.5 && guard++ < 32) {
        scheduleBgmStep(bgmConfig, bgmStep, bgmNextTime, stepDur);
        bgmStep++;
        bgmNextTime += stepDur;
      }
    }, 150);
  }

  /* 排程一个十六分音符步：和弦垫 / 低音 / 旋律 */
  function scheduleBgmStep(cfg, step, when, stepDur) {
    const inBar = step % 16;
    const chord = cfg.chords[Math.floor(step / 16) % cfg.chords.length];
    // 和弦垫：每小节第一拍铺满整小节（慢起慢落）
    if (inBar === 0) {
      chord.forEach((n) => {
        const osc = audioCtx.createOscillator();
        const env = audioCtx.createGain();
        osc.type = "triangle";
        osc.frequency.value = midiFreq(n);
        env.gain.setValueAtTime(0, when);
        env.gain.linearRampToValueAtTime(cfg.padLevel, when + stepDur * 6);
        env.gain.linearRampToValueAtTime(0, when + stepDur * 16);
        osc.connect(env); env.connect(bgmGain);
        osc.start(when); osc.stop(when + stepDur * 16 + 0.05);
      });
    }
    // 低音：每半小节一个根音（低八度）
    if (inBar === 0 || inBar === 8) {
      const osc = audioCtx.createOscillator();
      const env = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = midiFreq(chord[0] - 12);
      env.gain.setValueAtTime(0, when);
      env.gain.linearRampToValueAtTime(cfg.bassLevel, when + 0.02);
      env.gain.exponentialRampToValueAtTime(0.001, when + stepDur * 7);
      osc.connect(env); env.connect(bgmGain);
      osc.start(when); osc.stop(when + stepDur * 8);
    }
    // 旋律：八分音符网格上的随机游走（80% 级进 / 20% 跳进，偶发长音）
    if (inBar % 2 === 0 && Math.random() < cfg.density) {
      const leap = Math.random() < 0.8 ? 1 : 2;
      bgmMelIdx = Math.max(0, Math.min(cfg.scale.length - 1,
        bgmMelIdx + (Math.random() < 0.5 ? leap : -leap)));
      const dur = stepDur * (Math.random() < 0.3 ? 6 : 3);
      const osc = audioCtx.createOscillator();
      const env = audioCtx.createGain();
      osc.type = cfg.melodyWave;
      osc.frequency.value = midiFreq(cfg.scale[bgmMelIdx]);
      env.gain.setValueAtTime(0, when);
      env.gain.linearRampToValueAtTime(cfg.melLevel, when + 0.03);
      env.gain.exponentialRampToValueAtTime(0.001, when + dur);
      osc.connect(env); env.connect(bgmGain);
      osc.start(when); osc.stop(when + dur + 0.05);
    }
  }

  /* 音效：v3.4.31 起采样优先（audio/sfx/*.ogg，CC0），
     采样未就绪或解码失败时回落 v2.9.7 的程序化合成 */
  function playSfxIfReady(kind) {
    if (!audioCtx || (Saves.settings.sfxVolume ?? 0.6) <= 0) return;
    playSfx(kind);
  }

  function playSfx(kind) {
    ensureAudio();
    // v3.4.43：语义音效 → 现有采样别称——memory/keyword 原先不在采样表，
    // 一直只能听程序化合成音；记忆解锁配风铃（清脆、有「闪回」感）、
    // 关键词解锁配翻页纸声（贴合「信笺」主题），采样缺失仍回落合成
    const SFX_ALIASES = { memory: "windchime", keyword: "page" };
    if (kind in SFX_ALIASES) kind = SFX_ALIASES[kind];
    // v3.3.5：此前判断的 settings.sfx 字段根本不存在（恒假、形同虚设）；
    // 按音效音量判定，拉到 0 即静音
    if (!audioCtx || (Saves.settings.sfxVolume ?? 0.6) <= 0) return;
    if (!(kind in sfxCache)) loadSfxSample(kind);
    if (playSfxSample(kind)) return;
    const t = audioCtx.currentTime;
    const seq = {
      click:   [[0, 720]],
      page:    [[0, 520], [0.08, 392]],
      letter:  [[0, 880], [0.09, 1174.66]],
      keyword: [[0, 987.77], [0.08, 1318.51]],
      memory:  [[0, 1318.51], [0.07, 1567.98], [0.14, 2093.0]],
      success: [[0, 523.25], [0.09, 659.25], [0.18, 783.99], [0.27, 1046.5]],
      fail:    [[0, 392.0], [0.12, 311.13]],
    }[kind];
    if (!seq) return;
    seq.forEach(([dt, freq]) => {
      const osc = audioCtx.createOscillator();
      const env = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      env.gain.setValueAtTime(0, t + dt);
      env.gain.linearRampToValueAtTime(0.22, t + dt + 0.015);
      env.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.5);
      osc.connect(env); env.connect(sfxGain);
      osc.start(t + dt); osc.stop(t + dt + 0.55);
    });
  }
  window.GameSfx = { play: playSfx };

  /* ============ 事件绑定 ============ */
  // v3.5.211：玩家自己滑正文时提示也要跟着变，否则滚到底还写着「▼ 下翻」
  el.dialogText.addEventListener("scroll", updateDialogScrollHint, { passive: true });

  /* v3.5.329：正文允许选中之后，拖动选字松手时浏览器照样会往 dialogBox 冒泡一次 click，
     顺着 5449 的推进逻辑就会「选了一段话，剧情自己也翻过去了」。这里用两个条件拦：
     ① 选区非空且锚点确实在 #dialog-text 内；② 这次 selectionchange 就发生在 500ms 内（真的刚选完）。
     点空白处清选区时选区已 collapse、toString() 为空，条件①不成立，照常推进，不会出现「第一下没反应」。 */
  let lastSelectionAt = 0;
  document.addEventListener("selectionchange", () => { lastSelectionAt = Date.now(); }, { passive: true });
  function dialogSelectionJustMade() {
    const sel = window.getSelection && window.getSelection();
    if (!sel || sel.isCollapsed) return false;
    if (!String(sel.toString()).trim()) return false;
    const anchor = sel.anchorNode;
    if (!anchor || !el.dialogText.contains(anchor)) return false;
    return Date.now() - lastSelectionAt < 500;
  }

  el.dialogBox.addEventListener("click", () => {
    if (dialogSelectionJustMade()) return;
    if (state.isTyping) skipTyping();
    else if (state.inGame && !dialogScrollPage()) advance();
  });

  // 移动端折叠菜单入口（v3.1.2）：切换低频按钮显隐
  document.getElementById("btn-more").onclick = () => {
    el.topBar.classList.toggle("expanded");
  };

  el.topBar.querySelectorAll("button[data-menu]").forEach((btn) => {
    btn.onclick = () => {
      const m = btn.dataset.menu;
      if (m === "title") {
        // v3.5.385：与 Esc 共用同一个确认入口，两条路径口径必须一致
        confirmBackToTitle();
      } else {
        openOverlay(m);
      }
    };
  });

  document.getElementById("btn-auto").onclick = function () {
    state.autoMode = !state.autoMode;
    this.classList.toggle("active", state.autoMode);
    flashAction(state.autoMode ? "自动模式 开" : "自动模式 关");
    if (state.autoMode) {
      ensureAudio();
      const node = SCRIPT[state.currentNode];
      if (node && !state.isTyping) onTextComplete(node);
    } else clearTimeout(state.autoTimer);
  };

  document.getElementById("btn-skip").onclick = function () {
    state.skipMode = !state.skipMode;
    this.classList.toggle("active", state.skipMode);
    flashAction(state.skipMode ? "快进 开" : "快进 关");
  };


  // v3.5.13：标题页按钮由 engine-title 启动壳绑定；引擎加载完成后只提供动作实现，
  // 不再重复挂 onclick，避免 defer 后二次绑定导致一次点击执行两遍。
  function handleTitleAction(a) {
    // v3.4.97：音频初始化移出点击任务，避免首次进入时 AudioContext + 8 个音效预取
    // 把 INP 顶到 300ms 以上；先渲染首帧，空闲再建音频上下文。
    if (a === "new" || a === "continue" || a === "trueend" || a === "afterword") {
      const initAudio = () => ensureAudio();
      if (typeof requestIdleCallback === "function") requestIdleCallback(initAudio, { timeout: 600 });
      else setTimeout(initAudio, 0);
    }
    if (a === "new") newGame();
    else if (a === "continue") {
      // 自动存档与快存槽都算「继续」的候选，取时间戳更新的一份
      const auto = Saves.getAutoSnapshot();
      const quick = Saves.getQuickSave();
      const candidates = [];
      if (quick) candidates.push({ data: quick, at: quick.timestamp || 0 });
      if (auto) candidates.push({ data: auto.snapshot, at: auto.savedAt || 0 });
      candidates.sort((x, y) => y.at - x.at);
      if (candidates.length) restoreSnapshot(candidates[0].data);
      else flashAction("没有可继续的存档");
    } else if (a === "load") openOverlay("load");
    else if (a === "gallery") openOverlay("gallery");
    else if (a === "keywords") openOverlay("keywords");
    else if (a === "cg") openOverlay("cg");
    else if (a === "flowchart") openOverlay("flowchart");
    else if (a === "stats") openOverlay("stats");
    else if (a === "trueend") {
      if (!hasAllGoodEndings()) {
        flashAction("先完成三位女主的 GOOD 结局");
        return;
      }
      state.inGame = true;
      document.body.classList.remove("title-mode");
      el.titleScreen.classList.add("hidden");
      el.dialogBox.classList.remove("hidden");
      el.topBar.classList.add("show");
      if (el.dayBar) el.dayBar.style.opacity = "1";
      if (el.heartBar) el.heartBar.style.opacity = "1";
      gotoNode("true_end_entry");
    }
    else if (a === "afterword") startAfterword();
    else if (a === "about") openOverlay("about");
  }

  // 结局画面按钮
  el.endingScreen.querySelectorAll("button[data-action]").forEach((btn) => {
    btn.onclick = () => {
      const a = btn.dataset.action;
      if (a === "title") backToTitle();
      else if (a === "gallery") openOverlay("gallery");
    };
  });

  function isEditableTarget(target) {
    // v3.5.324：加上 [role='button']——线索热点 / 梦境场景这类伪按钮拿到键盘焦点后，
    // 全局 handler 的 capture 监听会先一步把 Enter/空格当成「推进对白」，元素自己的
    // keydown 还没跑到剧情就翻页了（实测线索点刚按 Enter 就整层重渲染、线索没被点亮）。
    // 有按钮语义的焦点目标一律让给它自己处理，与原生 button 同待遇。
    return target instanceof Element && !!target.closest(
      "input, textarea, select, button, [contenteditable='true'], [role='textbox'], [role='button']"
    );
  }

  function hasActiveInteractionLayer() {
    if (!el.choices.classList.contains("hidden")) return true;
    if (document.querySelector(".mg-overlay")) return true;
    const baseLayers = new Set([el.bgLayer, el.charLayer, el.clueLayer]);
    return Array.from(document.querySelectorAll("#game > [class]")).some((candidate) => {
      return !baseLayers.has(candidate)
        && Array.from(candidate.classList).some((name) => name.endsWith("-layer"));
    });
  }

  // 快捷键
  document.addEventListener("keydown", (e) => {
    /* v3.5.358：CG 大图层是 z-index 60 的模态，盖在 #overlay(50) 之上。它不在 #overlay 里，
       所以下面那段「有浮层就抢 Tab / Esc 关浮层」会抢走它：焦点被 ensureOverlayFocus() 拽回面板、
       Esc 关掉的是背后的图鉴面板而大图还开着（实测 Tab 落回 .cg-card、Esc 后层仍在）。 */
    if (document.getElementById("cg-viewer-layer")) return;
    if (el.overlay && el.overlay.classList.contains("hidden") === false) {
      if (e.key === "Escape") closeOverlay();
      /* v3.5.338：兜底 —— 焦点若因任何原因落在面板外（渲染时序、脚本焦点），
         第一次 Tab 不该把它送去背后的工具栏；先送回面板内，交给面板自己的陷阱继续循环。 */
      else if (e.key === "Tab" && !el.overlay.contains(document.activeElement)) {
        e.preventDefault();
        ensureOverlayFocus();
      }
      return;
    }
    /* v3.5.361：剧情互动浮层（梦境 / 时光胶囊投递 / 回响 / 气味闪回）都不在 #overlay 里，
       全局这条「Esc = 回标题」会把它们当空气 —— 而这些层是**剧情中间**的模态：
       实测在梦境层按 Esc 直接 backToTitle()，当前这一局的进度随之丢失（回标题不自动存档），
       而梦境层明明有「✕ 醒来」、胶囊有「读完」。这里按各自语义兜住，一律不回标题：
         · 梦境：有打开的幕景卡先关卡，否则等同「✕ 醒来」（走它的 onclick，正常推进剧情）；
         · 时光胶囊投递：等同「读完」（标记已投递再移除，否则下次还会弹）；
         · 回响 / 气味闪回：必选互动，关掉会让玩家卡在节点上无路可走 → 只提示，不关闭。 */
    /* 位置很关键：必须放在下面那条 `isEditableTarget` 守卫**之前** —— 梦境场景卡是
       role=button，会命中那条守卫直接 return；第一版写在守卫之后，实测按 Esc 毫无反应。 */
    if (e.key === "Escape") {
      const dreamLayer = document.getElementById("game")?.querySelector(".dream-layer");
      if (dreamLayer) {
        e.preventDefault();
        const card = dreamLayer.querySelector(".dream-scene-card");
        if (card) card.querySelector("button")?.click();
        else dreamLayer.querySelector("button")?.click();
        return;
      }
      const tcLayer = document.getElementById("timecapsule-deliver-layer");
      if (tcLayer) {
        e.preventDefault();
        tcLayer.querySelector(".tc-deliver-close")?.click();
        return;
      }
      if (document.getElementById("echo-layer") || document.querySelector(".scent-recall-layer")) {
        e.preventDefault();
        flashAction("请选择一项继续");
        return;
      }
    }
    // v3.4.75：焦点落在选项按钮上时不再被 isEditableTarget 拦掉——
    //   选项按钮本身是 <button>，此前的守卫把方向键/数字键快选全部吞掉（真实键盘无法移焦）。
    //   这里只对「焦点在 #choices 内」放行；菜单按钮等其它按钮仍保持原生激活，不抢 Space/Enter。
    const focusInChoices = !!(el.choices && e.target instanceof Element && el.choices.contains(e.target));
    /* v3.5.337：#choices 里不只有选项按钮，还有「自由写信」的 textarea（true_break_4 这类节点）。
       v3.4.75 为了让选项按钮收键盘，写成了「焦点在 #choices 内就整体放行」，把写信框一起放行了，
       于是在写信框里按 ESC —— 玩家打断打字的直觉动作 —— 直接被当成「回标题」：
       实测 inGame→false、titleVisible→true，当前节点进度丢失（草稿能救字，回标题不自动存档救不了进度）。
       这里把放行范围收窄回「按钮类控件」：真正的文本输入控件无论挂在哪都拦住，
       选项按钮与 [role=button] 仍按 v3.4.75 的意图放行（方向键移焦、1-9 快选不受影响）。 */
    const inTextEntry = !!(e.target instanceof Element && e.target.closest(
      "input, textarea, select, [contenteditable='true'], [role='textbox']"));
    if (!state.inGame || e.repeat || inTextEntry || (!focusInChoices && isEditableTarget(e.target))) return;
    /* v3.5.336：收件箱回信卡挂在 #game（不在 #overlay），打开时还会主动 closeOverlay()，
       所以「有 overlay 就关 overlay，否则回标题」这条规则把它当成了空气：
       玩家正在写回信、焦点稍微离开输入框（点了卡片标题/头像）再按 ESC —— 桌面最常见的
       「关掉这个框」操作 —— 就被直接踢回标题页，且回标题不自动存档（实测 inGame→false、
       titleVisible→true、卡片一并被清）。卡片有明确的关闭语义，ESC 应当只关它。
       焦点在输入框里时仍被上面那条守卫拦住：打字中误按 ESC 不丢卡片（草稿另有兜底）。 */
    if (e.key === "Escape" && document.getElementById("inbox-reply-layer")) {
      e.preventDefault();
      // 走 showInboxReply 包装过的 remove，顺带清掉倒计时 timer
      document.getElementById("inbox-reply-layer").remove();
      return;
    }
    /* v3.5.337：写信框还在前台时，ESC 不该把整局退回标题 —— 自由写信嵌在剧情流里，
       没有「取消」语义：焦点离开输入框（点了对白文字）后一按 ESC，当前节点进度就没了
       （草稿只救文字，回标题不自动存档）。这里给一句明确反馈，而不是静默无反应。 */
    if (e.key === "Escape" && !el.choices.classList.contains("hidden") && el.choices.querySelector("textarea")) {
      e.preventDefault();
      flashAction("正在写信：草稿已自动保存，寄出请点「寄出」");
      return;
    }
    /* v3.5.385：Esc 回标题此前**没有任何确认**，而工具栏 🏠 按钮有 confirm —— 同一个动作两条路
       两种待遇。回标题不自动存档（backToTitle 只 flush 探索度），玩家在对话中误按 Esc（想关掉
       点什么东西）就整局进度清零。v3.5.336/337/361 三次都是给收件箱回信卡、写信框、梦境/胶囊/
       回响打补丁绕开这条，普通对话框这一层始终是裸的。这里与按钮共用 confirmBackToTitle()。 */
    if (e.key === "Escape") {
      e.preventDefault();
      confirmBackToTitle();
      return;
    }
    // v3.3.10：选项 / 信件按钮的键盘操作——方向键在按钮间移动、Enter/Space 确认、
    // 数字键 1-9 快选（仅在选项层可见、且未在输入框内时生效）
    if (!el.choices.classList.contains("hidden")) {
      const btns = Array.from(el.choices.querySelectorAll("button"))
        .filter((b) => !b.disabled && b.offsetParent !== null);
      if (btns.length) {
        const at = btns.indexOf(document.activeElement);
        if (e.key === "ArrowDown" || e.key === "ArrowRight") {
          e.preventDefault();
          btns[(at + 1 + btns.length) % btns.length].focus();
          return;
        }
        if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
          e.preventDefault();
          btns[(at - 1 + btns.length) % btns.length].focus();
          return;
        }
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          (btns.includes(document.activeElement) ? document.activeElement : btns[0]).click();
          return;
        }
        if (/^[1-9]$/.test(e.key)) {
          const pick = btns[parseInt(e.key, 10) - 1];
          if (pick) { e.preventDefault(); pick.click(); }
          return;
        }
      }
    }
    if (hasActiveInteractionLayer()) return;
    if (e.key === "PageDown" || e.key === "ArrowDown") {
      if (state.isTyping) return;
      if (dialogScrollPage()) e.preventDefault();
      return;
    }
    if (e.key === "PageUp" || e.key === "ArrowUp") {
      if (state.isTyping) return;
      if (dialogScrollBack()) e.preventDefault();
      return;
    }
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (state.isTyping) skipTyping();
      else if (!dialogScrollPage()) advance();
    } else if (e.key === "s" || e.key === "S") quickSave();
    else if (e.key === "a" || e.key === "A") document.getElementById("btn-auto").click();
  });

  // 自动存档兜底：关页 / 切后台时把未落盘的进度强制写入（绕过节流）
  /* v3.5.454：pagehide 也要停音频。v3.5.453 只挂在 visibilitychange 的 hidden 分支上，
     但部分内核（Safari 进 bfcache、以及 pagehide 先于 visibilitychange 的情形）只发 pagehide ——
     实测只派发 pagehide(persisted) 后真实曲目 el.paused 仍 false、程序化 ctx 仍 running，
     等于「页面已冻结、配乐还在响」。两处都停是幂等的（pause 与 suspend 重复调用无害）。 */
  window.addEventListener("pagehide", () => {
    autoSave(true);
    suspendAudioForHidden();
  });
  /* v3.5.454：bfcache 恢复（pageshow persisted）不会重跑 init，也不会一定发 visibilitychange，
     必须自己把音频找回来，否则玩家从 bfcache 回来会是「静音且无提示」。 */
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) resumeAudioForShown();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      autoSave(true);
      /* v3.5.453：切后台/锁屏时把音频停掉（此前只有落盘，配乐在后台一直响） */
      suspendAudioForHidden();
      return;
    }
    // v3.4.79：从后台回前台恢复音频。移动端 WebKit/Chromium 会在后台挂起
    // AudioContext 或暂停媒体元素，仅靠下一次用户手势恢复会让 BGM 静音到点击为止。
    if (document.visibilityState === "visible") resumeAudioForShown();
  });

  /* v3.4.7：浮层渲染器迁至 js/ui/panels.js（工厂 + ctx 注入）
     v3.4.99：工厂改由 post.bundle.js 提供，首屏只留这个懒初始化入口。 */
  function initPanels() {
    if (panels) return panels;
    if (typeof window.SakuraPanels !== "function") return null;
    panels = window.SakuraPanels({
    el,
    state,
    Saves,
    SCRIPT,
    CGS: window.CGS || [],
    ENDINGS,
    KEYWORDS: window.KEYWORDS || {},
    COMPOSE_RECIPES,
    MOMENTS: window.MOMENTS || [],
    escapeHtml,
    flashHint,
    flashAction,
    playSfx,
    gotoNode,
    backToTitle,
    newGame,
    closeOverlay,
    openOverlay,
    snapshot,
    quickSave,
    saveToSlot,
    loadFromSlot,
    removeActiveInteractionLayers,
    ensureOverlayFocus,
    trapFocusIn,
    startAfterword,
    hasAllGoodEndings,
    isTrueEndUnlocked,
    GAME_VERSION,
    GAME_CHANGELOG,
    updateInboxBadge,
    /* v3.5.351：面板层清空/导入数据后要能把朋友圈红点一起刷掉 */
    updateMomentsBadge,
    applyUiSettings,
    playBgmForScene,
    stopBgm,
    fadeBgm,
    setSfxVolume,
    setBgmVolume,
    bgmAudioEl,
    bgmGain,
    bgmVolume,
    playTickAt,
    particles,
    updateParticles,
    stopParticles,
    applyAdd,
    applySet,
    updateHeartBar,
    cgArt,
    openCgViewer,
    showChoices,
    showLetter,
    triggerEcho,
    importSlotFromFile,
    confirmLoadOverCurrent,
    /* v3.5.311：面板需要知道「当前是否在剧情中」——读档会替换当前这一局，只有局内才该问确认。 */
    isInGame: () => Boolean(state.inGame && state.currentNode),
    createDefaultVariables,
    });
    return panels;
  }

  /* ============ 启动 ============ */
  // v2.7.9 起：向玩法框架基座注入宿主能力（剧情跳转 / 数值加成 / 心条刷新 / 顶部提示 / 转义）
  // v3.4.13 已读快通：快进中且已读（visited>1）时，GameKit 浮层自动中性收尾（详见 gamekit.createShell）
  window.GameKit?.attachHost({ gotoNode, applyAdd, updateHeartBar, flashHint, escapeHtml, focusNodeContent, flashAction,
    isFastReplay: (nodeId) => !!state.skipMode && (state.visitedNodes[nodeId] || 0) > 1 });

  // v3.4.76：低配检测——只看保守信号，避免高档机被误降级
  // 4 核及以下、或 deviceMemory 4GB 及以下视为低配；Safari 没有 deviceMemory，退回核数
  // v3.4.77：8 核也可能是弱 GPU，补 GPU 名称黑名单 + 帧时间采样兜底
  const WEAK_GPU_PATTERNS = [
    /swiftshader/i, /llvmpipe/i, /softpipe/i, /software rasterizer/i,
    /basic render driver/i, /microsoft basic render/i, /vmware svga/i, /virgl/i, /virtualbox/i,
    /mali-4\d\d/i, /mali-t[0-7]\d\d/i, /adreno.*\b[23]\d\d\b/i, /powervr sgx/i, /videocore/i,
    /intel.*hd graphics (2000|3000|4000)/i,
  ];
  let gpuTier = null;

  function readGpuRenderer() {
    let gl = null;
    try {
      const canvas = document.createElement("canvas");
      gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      if (!gl) return { renderer: "", vendor: "", available: false };
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      const vendor = ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
      return { renderer: String(renderer || ""), vendor: String(vendor || ""), available: true };
    } catch (_) {
      return { renderer: "", vendor: "", available: false };
    } finally {
      try {
        const lose = gl && gl.getExtension("WEBGL_lose_context");
        if (lose) lose.loseContext();
      } catch (_) {}
    }
  }

  // 供 CI 直接断言“这个 renderer 字符串是否命中黑名单”，不必重复维护规则
  function matchWeakGpu(renderer, vendor) {
    const text = `${renderer || ""} ${vendor || ""}`.trim();
    if (!text) return null;
    return WEAK_GPU_PATTERNS.find((re) => re.test(text)) || null;
  }

  function classifyGpu(renderer, vendor) {
    const text = `${renderer || ""} ${vendor || ""}`.trim();
    if (!text) return { weak: false, reason: "无 GPU 名称，跳过黑名单" };
    const hit = matchWeakGpu(renderer, vendor);
    return hit
      ? { weak: true, reason: `GPU 黑名单命中 ${hit}` }
      : { weak: false, reason: "GPU 名称未命中" };
  }

  // 帧时间判定：至少 20 帧样本；中位数 >22ms（低于约 45fps）或 p95>50ms 且中位数>18ms
  function classifyFrameTimes(deltas) {
    const list = (deltas || []).filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
    if (list.length < 20) return { weak: false, frames: list.length, median: 0, p95: 0, reason: "帧样本不足" };
    const median = list[Math.floor(list.length / 2)];
    const p95 = list[Math.min(list.length - 1, Math.floor(list.length * 0.95))];
    const weak = median > 22 || (p95 > 50 && median > 18);
    return {
      weak,
      frames: list.length,
      median: +median.toFixed(1),
      p95: +p95.toFixed(1),
      reason: weak
        ? `帧时间偏慢 median ${median.toFixed(1)}ms / p95 ${p95.toFixed(1)}ms`
        : "帧时间正常",
    };
  }

  function sampleFrameHealth(durationMs = 600) {
    return new Promise((resolve) => {
      if (document.visibilityState !== "visible") {
        resolve({ weak: false, frames: 0, reason: "页面不可见，跳过采样" });
        return;
      }
      const deltas = [];
      let last = performance.now();
      const start = last;
      let done = false;
      const timer = setTimeout(() => finish("采样超时"), durationMs + 800);
      function finish(note) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        const stats = classifyFrameTimes(deltas);
        if (note) stats.reason = note;
        resolve(stats);
      }
      function step(t) {
        if (done) return;
        if (document.visibilityState !== "visible") { finish("页面转后台，样本作废"); return; }
        deltas.push(t - last);
        last = t;
        if (t - start >= durationMs) { finish(); return; }
        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  async function probeGpuTier() {
    if (gpuTier) return gpuTier;
    const info = readGpuRenderer();
    const result = Object.assign({}, info);
    const forced = window.__GPU_TIER_OVERRIDE;
    if (forced === "high" || forced === "low") {
      result.weak = forced === "low";
      result.reason = `测试覆盖 ${forced}`;
    } else {
      const byName = classifyGpu(info.renderer, info.vendor);
      result.weak = byName.weak;
      result.reason = byName.reason;
      // 名称没命中且不是测试环境时，再用 600ms 帧时间兜底
      if (!result.weak && !window.__GPU_SKIP_FRAME_SAMPLE && document.visibilityState === "visible") {
        const sample = await sampleFrameHealth(600);
        result.sample = sample;
        if (sample.weak) {
          result.weak = true;
          result.reason = sample.reason;
        }
      }
    }
    gpuTier = result;
    window.__gpuInfo = result;
    applyUiSettings();   // 自动模式下让降级立即生效
    return result;
  }
  window.__gpuProbe = { classifyGpu, matchWeakGpu, classifyFrameTimes, sampleFrameHealth, probeGpuTier, WEAK_GPU_PATTERNS };

  function isLowSpec() {
    try {
      if (gpuTier && gpuTier.weak) return true;
      const cores = Number(navigator.hardwareConcurrency) || 8;
      const memory = Number(navigator.deviceMemory) || 8;
      return cores <= 4 || memory <= 4;
    } catch (_) {
      return false;
    }
  }
  window.__isLowSpec = isLowSpec;

  // v3.3.12：把界面类设置应用到文档（字号缩放 --ui-scale、减少动效 class）
  function applyUiSettings() {
    const s = Saves.settings || {};
    document.documentElement.style.setProperty("--ui-scale", String(s.fontScale ?? 1));
    document.body.classList.toggle("reduce-motion", !!s.reduceMotion);
    // v3.4.50：界面模糊开关——关闭时摘掉所有 backdrop-filter（CSS 走 body.no-blur）
    // v3.4.76：blurAuto 为真且检测到低配时自动关；手动改过模糊（blurAuto=false）则完全听设置
    const autoOff = s.blurAuto !== false && isLowSpec();
    document.body.classList.toggle("no-blur", autoOff || s.blurEffects === false);
  }

  // v3.4.94：PWA 桌面快捷方式入口（manifest.shortcuts 的 ?action=new/continue/load）。
  // 只认这三个白名单动作；点击标题页现有按钮复用原有逻辑，避免出现第二套启动分支。
  function applyLaunchAction() {
    let action = "";
    try { action = new URLSearchParams(location.search).get("action") || ""; } catch (_) {}
    if (!["new", "continue", "load"].includes(action)) return;
    // 动作只应执行一次：清掉 query，避免安装态刷新时又在标题页重开一局。
    try { history.replaceState(null, "", location.pathname + location.hash); } catch (_) {}
    const button = document.querySelector(`#title-screen button[data-action="${action}"]`);
    if (!button) return;
    // 等标题页完成一次布局，确保 newGame/openOverlay 拿到的尺寸与正常点击一致。
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (button.classList.contains("hidden") || button.disabled) {
        flashAction("这个快捷方式当前不可用");
        return;
      }
      button.click();
    }));
  }

  function init() {
    if (window.__gaymeEngineInited) return;
    window.__gaymeEngineInited = true;
    window.__gaymeMark?.("init-start");
    applyUiSettings();
    window.__gaymeMark?.("init-ui");
    // v3.4.99：标题背景已静态写在 index.html 的 #bg-layer 上；冷启动不再走 setScene
    // 的 className 重排与 updateParticles 建 canvas。首屏标记后再补粒子，视觉效果不变。
    if (!state.currentBg) state.currentBg = "cherry_full";
    if (el.bgLayer && !el.bgLayer.classList.contains("scene-cherry_full")) {
      el.bgLayer.className = "bg-scene scene-cherry_full";
    }
    window.__gaymeMark?.("init-scene");
    window.__gaymeMark?.("init-particles");
    updateTrueEndAccess();
    updateAfterwordAccess();
    updateInboxBadge();
    syncTitleContinueState();
    window.__gaymeMark?.("init-access");
    // 应用就绪后淡出首屏加载层，避免脚本就绪前的长时间白屏
    const boot = document.getElementById("boot-screen");
    if (boot) {
      boot.classList.add("is-done");
      setTimeout(() => boot.remove(), 320);
    }
    // v3.5.13：桌面快捷方式由 engine-title 启动壳处理；这里不再重复点击。
    // v3.4.98：GPU 探测移到首屏标记之后。readGpuRenderer 首次 getContext("webgl")
    // 在 4× CPU 上可占 200ms+，会直接顶高「首屏 JS 冷启动」；标题页不依赖探测结果。
    // v3.4.97：标题页空闲后才预取剧本，不占首屏请求；用户点「新游戏」时若还没到，入口会等待加载。
    window.__gaymeMark?.("init-prefetch");
    // 预取门（PREFETCH GATE）：媒体预热需首屏已可交互、至少 8 秒、用户已有过点击/按键/滚动；
    // saveData 或 2G 省流连接永不预热。避免兜底站首访被约 11.4MB 后台流量拖慢。
    let mediaWarmStarted = false;
    let userInteracted = false;
    const firstScreenInteractive = () => {
      try {
        return performance.getEntriesByName("gayme:interactive").length > 0;
      } catch (_) {
        return !document.body.classList.contains("booting");
      }
    };
    const isSaverConnection = () => {
      const conn = navigator.connection || {};
      return !!conn.saveData || /^(slow-)?2g$/.test(String(conn.effectiveType || ""));
    };
    const warmMedia = () => {
      if (mediaWarmStarted) return;
      if (!navigator.onLine || isSaverConnection() || !window.MediaCache) return;
      if (performance.now() < 8000) return;
      if (!firstScreenInteractive() || !userInteracted) return;
      mediaWarmStarted = true;
      const list = [
        ...Object.values(BGM_TRACKS),
        ...(window.CGS || []).filter((cg) => cg.img).map((cg) => cg.img),
        ...[...PORTRAIT_BITMAPS].map((id) => "assets/portraits/" + id + ".webp?v=3.4.73"),
      ];
      MediaCache.warm(list);
    };
    const markUserInteraction = () => {
      userInteracted = true;
      warmMedia();
    };
    ["pointerdown", "keydown", "scroll", "touchstart"].forEach((type) => {
      window.addEventListener(type, markUserInteraction, { once: true, passive: true, capture: true });
    });
    setTimeout(warmMedia, Math.max(0, 8000 - performance.now()) + 50);
    window.addEventListener("online", warmMedia);

    // 备份导出/导入下沉到存档层：任何调用路径都带当前会话，导入后统一切换会话
    if (Saves.setSessionSnapshotProvider) Saves.setSessionSnapshotProvider(() => snapshot());
    if (Saves.setImportHandler) Saves.setImportHandler((payload) => {
      if (payload && payload.currentSession) Saves.autoSave(payload.currentSession);
      /* v3.5.373：导入把 localStorage 整份换成了备份，可引擎内存里的跨局镜像
         （exploredNodes / playCount / loopCount）还是**本机的旧值**，两个后果都是玩家可见的：
         ① 统计面板与流程图继续按本机旧镜像显示 —— 实测导入一份 30 个节点的备份后，
            「剧情进度」仍写「1 / 637」（导入的是 31）；
         ② 更糟的是写回：再走 25 个新节点触发 flushExploredNodes 时，内存旧镜像 + 新节点
            被整份写回存储，备份里那 30 个节点全部消失（实测 x_fake_* 一个不剩）——
            跨设备迁移等于白导，且没有任何提示。
         这里与「清空所有数据」（v3.5.370）同一口径：**落盘之前先让内存镜像与存储对齐**。
         必须先重载再 backToTitle —— backToTitle 开头就会 flushExploredNodes(true)。 */
      state.exploredNodes = Saves.getFlag("exploredNodes", {});
      exploredDirty = 0;
      state.visitedNodes = {};                       // 备份里的本周目进度由 currentSession 恢复
      state.playCount = Saves.getFlag("playCount", 0);
      state.loopCount = Saves.getFlag("loopCount", 0);
      closeOverlay();
      backToTitle();
      flashAction("备份已导入，请点「继续游戏」恢复");
    });
    /* v3.5.363：存量玩家（解锁过但没看过图鉴）一启动就看到红点。 */
    updateGalleryBadges();
    window.__gaymeMark?.("init-hooks");
    window.__gaymeMark?.("init-end");
  }
  init();

  // 暴露调试接口
  // v3.4.44：补暴露存档与 CG 查看接口——持久化 e2e / 离线 e2e / 控制台调试需要
  //   （纯暴露，无行为变化；正式环境也无害，均为只读或玩家可触发的操作）
  window.__game = { state, gotoNode, newGame, backToTitle, openOverlay, closeOverlay,
    snapshot, quickSave, saveToSlot, loadFromSlot, openCgViewer,
    /* v3.5.328：历史保留上限的唯一来源（panels 渲染「历史」页时用它算说明文案） */
    maxHistory: MAX_HISTORY,
    /* v3.5.351：朋友圈未读红点的刷新入口（e2e 与调试用） */
    updateMomentsBadge,
    /* v3.5.331：回响页「改回这一版」——跳回那封信并把旧版正文填进输入框 */
    restoreLetterDraft,
    /* v3.5.453：音频状态只读诊断口（e2e 断言「切后台是否真的停播」，正式环境无害）。
       真实曲目是 new Audio(url) 且不插入 DOM，页面里查不到，只能从闭包读。 */
    retryBgm: () => retryBgmPlay(),
    bgmState: () => ({
      mood: bgmMood,
      enabled: Boolean(Saves.settings.bgm),
      el: bgmAudioEl ? { paused: bgmAudioEl.paused, src: String(bgmAudioEl.src || "").split("/").pop() } : null,
      program: Boolean(currentBgm),
      ctx: audioCtx ? audioCtx.state : null,
      // v3.5.455：被自动播放策略拦下时为 true，给契约与 e2e 一个可断言的位
      blocked: bgmBlocked,
    }),
    // v3.5.206：线索气泡暴露给 e2e 量触点（之前只能靠真实剧本热点触发，测不到收起按钮尺寸）
    showClueTip: (clue, anchor) => panels.showClueTip(clue, anchor),
    // v3.5.208：自动播放停留时长（纯函数）暴露给 e2e 直接核对公式
    autoAdvanceDelay,
    dialogScrollPage,
    ensureStory: loadStory, isStoryReady: () => storyReady };
  // v3.5.13：window.Engine 是标题壳与完整引擎之间的稳定门面；game 只在完整引擎
  // 加载完成后挂上，原有 window.__game 调试接口保持不变。
  if (window.Engine) {
    window.Engine.ready = true;
    window.Engine.game = {
      handleTitleAction,
      newGame,
      openOverlay,
      closeOverlay,
      backToTitle,
      gotoNode,
    };
  }
  window.flashHint = flashHint;   // v3.4.10：SW 更新提示等页内调用
  window.__PORTRAIT_BITMAPS = PORTRAIT_BITMAPS;   // v3.4.0 立绘位图清单（games/direct.js touch 立绘用）

  // v3.5.13：首屏 first-screen-js / interactive 由 engine-title 启动壳负责；
  // 本文件在标题可交互后才加载，不能再打首屏标记，否则会把首屏耗时拉长到引擎加载时。
  // v3.4.99：若调用方单独加载引擎、post 尚未就绪，仍保留兜底加载入口。
  if (!window.__SAKURA_POST_READY__) loadPostBundle();
  else initPanels();
  // v3.4.99：标题页的粒子效果和剧本预取也移出首样本；粒子晚一帧出现，肉眼无感。
  requestAnimationFrame(() => {
    prefetchStory();
  });
  // v3.5.11：标题粒子是装饰层，等标题真正可交互后再启动；避免首帧建 Canvas/跑粒子。
  let titleDecorStarted = false;
  function startTitleDecor() {
    if (titleDecorStarted) return;
    titleDecorStarted = true;
    const run = () => updateParticles("cherry_full");
    if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 800 });
    else window.setTimeout(run, 120);
  }
  // v3.4.98：首屏标记后 15s 再探测 GPU；探测结果只影响后续低配降级。
  // 不在 1-2s 的 idle 里做——WebGL 首次建上下文 + 600ms 采帧会与标题页
  // 首轮点击/e2e 交互抢主线程。
  window.setTimeout(probeGpuTier, 15000);
  // v3.5.13：引擎在标题可交互后加载，粒子装饰可以直接启动。
  startTitleDecor();
})();
