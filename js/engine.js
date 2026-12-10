/* ========================================
   樱时信笺 · 游戏引擎 (engine.js) v2
   新增：日程UI / 心条 / 关键词 / 信件 / CG图鉴
        / 流程图 / 回忆 / BGM / 多周目 / 迷你游戏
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
  const GAME_VERSION = "3.5.100";
  /* v3.4.10 更新日志（关于页展示）：首条必须为当前版本（tests/consistency 契约），
     bump 版本后在此追加一行 */
  const GAME_CHANGELOG = [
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
    endingScreen:document.getElementById("ending-screen"),
    endingType:  document.getElementById("ending-type"),
    endingTitle: document.getElementById("ending-title"),
    endingText:  document.getElementById("ending-text"),
    dayBar:      document.getElementById("day-bar"),
    heartBar:    document.getElementById("heart-bar"),
    clueLayer:   document.getElementById("clue-layer"),
    inboxBadge:  document.getElementById("inbox-badge"),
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
    visitedNodes: Saves.getFlag("visitedNodes", {}),
    loopCount: Saves.getFlag("loopCount", 0), // 剧情内循环次数（每次非真结局+1）
    perspectiveActive: false, // 视角切换：当前是否在对方视角
    sessionId: 0,
  };

  // v3.4.98：newGame 首帧延后执行；外部若立刻 gotoNode（调试/e2e），
  // 在 gotoNode 入口先落地新档状态并取消这次自动开始，避免旧流程覆盖目标节点。
  let pendingNewGame = null;

  const MAX_HISTORY = 200;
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
  function loadStory() {
    if (storyReady) return Promise.resolve(SCRIPT);
    if (storyLoadPromise) return storyLoadPromise;
    storyLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const base = window.__SAKURA_ASSET_BASE || "";
      // v3.5.69：与标题页预取共用构建指纹，命中 sw.js 的同一缓存键；旧入口无指纹时回退版本号。
      const buildVersion = window.__SAKURA_BUILD_VERSION || GAME_VERSION;
      script.src = window.__SAKURA_STORY_URL || `${base}js/story.bundle.js?v=${buildVersion}`;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.dataset.sakuraStory = "1";
      script.onload = () => {
        // v3.5.69：剧情包已执行，清掉 titleReady 后插入的 preload 壳，避免 DOM 残留。
        document.querySelectorAll('link[data-sakura-story-prefetch]').forEach((link) => link.remove());
        if (!window.__SAKURA_STORY__ || !SCRIPT || Object.keys(SCRIPT).length === 0) {
          storyLoadPromise = null;
          script.remove();
          reject(new Error("story bundle 未注入 SCRIPT"));
          return;
        }
        storyReady = true;
        resolve(SCRIPT);
      };
      script.onerror = () => {
        storyLoadPromise = null;
        document.querySelectorAll('link[data-sakura-story-prefetch]').forEach((link) => link.remove());
        script.remove();
        reject(new Error("story bundle 加载失败"));
      };
      document.head.appendChild(script);
    });
    return storyLoadPromise;
  }
  function storyFailed(err) {
    console.error("[story] 剧本加载失败", err);
    flashHint("剧本加载失败，请检查网络后重试");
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
  function applyAdd(add) {
    if (!add) return;
    for (const key in add) {
      const val = add[key];
      if (typeof val === "object" && !Array.isArray(val)) {
        for (const sub in val) {
          const path = `${key}.${sub}`;
          const cur = getByPath(state.variables, path) || 0;
          setByPath(state.variables, path, cur + val[sub]);
        }
      } else {
        const cur = getByPath(state.variables, key) || 0;
        setByPath(state.variables, key, cur + val);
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
  function typewriter(text, onDone) {
    clearTimeout(state.typeTimer);
    state.isTyping = true;
    state.typingText = text;
    state.typeOnDone = onDone || null;
    el.clickHint.style.opacity = "0";
    el.dialogText.innerHTML = "";
    // v3.3.5：无障碍——打字期间置 aria-busy，屏幕阅读器等打完整句再一次性朗读，
    // 避免逐字修改 aria-live 区被逐字播报淹没
    el.dialogText.setAttribute("aria-busy", "true");
    let i = 0;
    const speed = state.skipMode ? 5 : Math.max(5, Saves.settings.textSpeed);
    function tick() {
      if (i >= text.length) {
        completeTyping();
        return;
      }
      el.dialogText.textContent = text.slice(0, i + 1);
      i++;
      state.typeTimer = setTimeout(tick, speed);
    }
    tick();
  }

  function completeTyping() {
    if (!state.isTyping) return;
    clearTimeout(state.typeTimer);
    state.isTyping = false;
    el.dialogText.innerHTML = state.typingText;
    el.dialogText.setAttribute("aria-busy", "false");
    el.clickHint.style.opacity = "1";
    const onDone = state.typeOnDone;
    state.typeOnDone = null;
    if (onDone) onDone();
  }

  function skipTyping() {
    completeTyping();
  }

  /* ============ 历史记录 ============ */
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
      const pct = Math.min(100, (h.val / AFFECTION_MAX) * 100);
      const hearts = Math.min(5, Math.floor(h.val / 2));
      return `<div class="heart-row" title="${h.name}: ${h.val}">
        <span class="heart-name" style="color:${h.color}">${h.name}</span>
        <div class="heart-track"><div class="heart-fill" style="width:${pct}%;background:${h.color}"></div></div>
        <span class="heart-hearts">${"❤".repeat(hearts)}${"♡".repeat(5 - hearts)}</span>
      </div>`;
    }).join("");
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
      const isPlain = !node.choice && !node.letter && !node.minigame && !node.echo
        && !node.dream && !node.scentRecall;
      if (isPlain && (state.visitedNodes[nodeId] || 0) > 1 && node.next) {
        clearTimeout(state.autoTimer);
        state.autoTimer = setTimeout(() => {
          if (!state.skipMode) return;
          if (state.pendingInteraction || hasActiveInteractionLayer()) return;
          if (state.currentNode === nodeId && SCRIPT[nodeId] === node) advance();
        }, 80);
        return;
      }
    }
    if (state.autoMode) {
      clearTimeout(state.autoTimer);
      state.autoTimer = setTimeout(() => {
        if (state.pendingInteraction || hasActiveInteractionLayer()) return;
        if (node.next) gotoNode(node.next);
      }, Saves.settings.autoDelay);
    }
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

    if (!restoring) {
      // 只有首次进入节点才应用状态变更；读档只负责恢复画面。
      state.visitedNodes[nodeId] = (state.visitedNodes[nodeId] || 0) + 1;
      applyAdd(node.add);
      applySet(node.set);

      if (node.keyword) {
        const keywords = Array.isArray(node.keyword) ? node.keyword : [node.keyword];
        const unlocked = keywords.filter(keyword => Saves.unlockKeyword(keyword));
        if (unlocked.length) { flashHint(`新关键词：${unlocked.join("、")}`); playSfx("keyword"); }
      }
      if (node.cg_unlock) {
        if (Saves.unlockCG(node.cg_unlock)) flashHint(`新 CG：${(window.CGS || []).find(c => c.id === node.cg_unlock)?.title || ""}`);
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
          if (Saves.addMoment(mid)) flashHint(`🌸 新动态：${mid}`);
        });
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
      if (matched) gotoNode(cond.then, options);
      else if (node.else) gotoNode(node.else, options);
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
    // 带打字机前置的特殊玩法（triage / wall / proofread）已在上方各自分支处理；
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
    el.speaker.style.background = speakerName
      ? `linear-gradient(135deg, ${speakerMeta?.color || "#d87090"}, ${speakerMeta?.accent || "#b8608a"})`
      : "rgba(40,40,60,0.7)";
    el.dialogBox.classList.remove("hidden");

    // 视角切换支持：节点定义了 perspective 时显示切换按钮
    renderPerspectiveButton(node);

    // v0.6.0 回声触发：节点定义 echo 时，在文本完成后弹出回声
    if (node.echo) {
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
      layer.style.cssText = "position:absolute;inset:0;background:rgba(10,5,20,0.85);backdrop-filter:blur(8px);z-index:30;display:flex;align-items:center;justify-content:center;padding:40px;";
      layer.onclick = (e) => { if (e.target === layer) layer.remove(); };
      document.getElementById("game").appendChild(layer);
    }
    layer.innerHTML = "";
    const card = document.createElement("div");
    card.style.cssText = "max-width:580px;width:100%;padding:36px 40px;background:linear-gradient(135deg, rgba(40,20,55,0.95), rgba(60,30,75,0.95));border:1px solid rgba(255,200,220,0.3);border-radius:18px;box-shadow:0 12px 40px rgba(0,0,0,0.6);";
    const tag = document.createElement("div");
    tag.style.cssText = "font-size:12px;letter-spacing:6px;color:rgba(255,200,220,0.5);margin-bottom:14px;text-align:center;";
    tag.textContent = "❝ 内心独白 ❞";
    const who = document.createElement("div");
    who.style.cssText = "font-size:16px;color:#ffd8e4;letter-spacing:4px;text-align:center;margin-bottom:24px;";
    who.textContent = p.who || "——";
    const text = document.createElement("div");
    text.style.cssText = "font-size:16px;line-height:2.1;color:rgba(255,240,248,0.9);letter-spacing:1px;text-indent:2em;";
    text.textContent = p.text;
    const close = document.createElement("button");
    close.textContent = "合上";
    close.style.cssText = "margin:28px auto 0;display:block;padding:10px 28px;background:rgba(180,80,120,0.4);border:1px solid rgba(255,200,220,0.5);border-radius:8px;color:#ffd8e4;font-family:inherit;font-size:14px;letter-spacing:3px;cursor:pointer;";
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
    prompt.style.cssText = "position:absolute;top:18%;left:50%;transform:translateX(-50%);font-size:20px;letter-spacing:3px;color:#ffd8e4;text-shadow:0 2px 8px rgba(0,0,0,0.8);";
    prompt.textContent = choice.prompt || "请选择";
    el.choices.appendChild(prompt);

    // 循环解锁的额外选项
    let options = choice.options.slice();
    if (choice.loopChoice && Array.isArray(choice.loopChoice)) {
      choice.loopChoice.forEach((extra) => {
        if (state.loopCount >= (extra.minLoop || 1)) options.push(extra);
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
    });
  }

  /* ============ 信件系统 ============ */
  function showLetter(letter, currentNodeId) {
    el.choices.innerHTML = "";
    el.choices.classList.remove("hidden");
    const prompt = document.createElement("div");
    prompt.style.cssText = "position:absolute;top:14%;left:50%;transform:translateX(-50%);font-size:22px;letter-spacing:4px;color:#ffd8e4;text-shadow:0 2px 8px rgba(0,0,0,0.8);max-width:80%;text-align:center;";
    prompt.textContent = letter.prompt || "请选择";
    el.choices.appendChild(prompt);

    const subPrompt = document.createElement("div");
    subPrompt.style.cssText = "position:absolute;top:20%;left:50%;transform:translateX(-50%);font-size:14px;color:rgba(255,200,220,0.6);letter-spacing:2px;";
    subPrompt.textContent = "—— 回信 ——";
    el.choices.appendChild(subPrompt);

    // 自由书写模式：玩家自己打字写信
    if (letter.type === "free") {
      const wrap = document.createElement("div");
      wrap.style.cssText = "position:absolute;top:26%;left:50%;transform:translateX(-50%);width:min(560px,90%);display:flex;flex-direction:column;gap:12px;";
      const ta = document.createElement("textarea");
      ta.placeholder = letter.hint || "在此写下你想说的话…";
      ta.style.cssText = "width:100%;height:140px;padding:16px;background:rgba(20,15,30,0.85);border:1px solid rgba(255,200,220,0.3);border-radius:10px;color:#ffe8f0;font-family:inherit;font-size:15px;line-height:1.8;letter-spacing:1px;resize:none;";
      ta.maxLength = 200;
      wrap.appendChild(ta);

      const hint = document.createElement("div");
      hint.style.cssText = "font-size:12px;color:rgba(255,200,220,0.5);text-align:right;letter-spacing:1px;";
      hint.textContent = "0 / 200";
      ta.oninput = () => { hint.textContent = `${ta.value.length} / 200`; };
      wrap.appendChild(hint);

      const sendBtn = document.createElement("button");
      sendBtn.textContent = "✉ 寄出";
      sendBtn.className = "choice-btn";
      sendBtn.style.cssText = "padding:12px 28px;background:linear-gradient(135deg, rgba(180,80,120,0.6), rgba(140,60,160,0.6));border:1px solid rgba(255,200,220,0.5);border-radius:10px;color:#ffd8e4;font-family:inherit;font-size:15px;letter-spacing:4px;cursor:pointer;";
      sendBtn.onclick = () => {
        const content = ta.value.trim();
        if (!content) { flashHint("信件不能为空"); return; }
        // 关键词检测：根据玩家输入的内容匹配关键词，决定回信分支
        const matched = (letter.matchings || []).filter(m => m.keywords.some(kw => content.includes(kw)));
        // 保存信件内容
        Saves.saveLetter(letter.id, { content, matched: matched.map(m => m.id) });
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
      el.choices.appendChild(wrap);
      return;
    }

    // 经典选项模式
    let options = letter.options.slice();
    if (letter.loopChoice && Array.isArray(letter.loopChoice)) {
      letter.loopChoice.forEach((extra) => {
        if (state.loopCount >= (extra.minLoop || 1)) options.push(extra);
      });
    }
    options.forEach((opt) => {
      if (opt.requires && !opt.requires()) return;
      if (opt.requires_compose && !Saves.isComposed(opt.requires_compose)) return;
      if (opt.requires_memory && !Saves.isMemoryUnlocked(opt.requires_memory)) return;
      if (opt.requires_ending && !Saves.isEndingUnlocked(opt.requires_ending)) return;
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
      flashHint(`${grade}！得分 ${score}`);
    } else {
      flashHint(`得分 ${score}`);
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
    state.inGame = false;
    // 循环系统：真结局打破循环，其他结局触发循环重置
    if (ending.id === "true_end") {
      Saves.setFlag("playCount", state.playCount + 1);
      state.playCount += 1;
      // 真结局重置 loopCount
      Saves.setFlag("loopCount", 0);
      state.loopCount = 0;
      flashHint("★ 循环打破 ★");
    } else if (ending.id !== "afterword") {
      // 普通结局：循环+1
      Saves.setFlag("loopCount", state.loopCount + 1);
      state.loopCount += 1;
      flashHint(`⟲ 时间回溯 · 第 ${state.loopCount} 次循环`);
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
      loopHint.style.cssText = "text-align:center;margin-top:18px;font-size:13px;color:rgba(255,200,220,0.5);letter-spacing:4px;";
      el.endingScreen.querySelector(".ending-content").appendChild(loopHint);
    }
    if (ending.id === "true_end") {
      loopHint.textContent = "✦ 你打破了时间的循环 ✦";
      loopHint.style.color = "#ffd88a";
    } else if (ending.id === "afterword") {
      loopHint.textContent = "✦ 后日谈结束 · 故事交还给今天 ✦";
      loopHint.style.color = "#ffd88a";
    } else {
      loopHint.textContent = `⟲ 第 ${state.loopCount} 次循环 · 关键词与记忆将被保留`;
      loopHint.style.color = "rgba(255,200,220,0.5)";
    }

    el.endingScreen.classList.remove("hidden");
    el.topBar.classList.remove("show");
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
    const onKey = (e) => {
      // 浮层被 removeActiveInteractionLayers 等路径直接移除时，监听器自行退场。
      if (!document.getElementById("tutorial-layer")) {
        document.removeEventListener("keydown", onKey, true);
        return;
      }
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
  }

  function startAfterword() {
    if (!isTrueEndUnlocked()) {
      flashHint("完成真正的樱花信结局后才能进入后日谈");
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

  function quickSave() {
    if (!state.inGame) return;
    flashHint(Saves.quickSave(snapshot()) ? "已快存" : "快存失败：浏览器存储不可用");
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
      flashHint("自动存档不可用：请在设置 → 数据备份 导出 JSON");
    }
  }

  function saveToSlot(slot) {
    if (!state.inGame) { flashHint("当前无法存档"); return; }
    if (Saves.save(slot, snapshot())) {
      // v3.5.71：只在存档浮层实际打开时刷新槽位列表。
      // window.__game.saveToSlot() / 快捷键等直写入口没有 overlayBody，旧代码会在这里空引用崩溃。
      if (panels && el.overlay && !el.overlay.classList.contains("hidden")) panels.renderSaveSlots("save");
      flashHint(`已保存到槽位 ${slot + 1}`);
    } else {
      flashHint("保存失败：浏览器存储不可用");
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
    if (!data || !SCRIPT[nodeId]) {
      flashHint("存档损坏或剧情节点不存在");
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
    if (!data) { flashHint("该槽位为空"); return; }
    restoreSnapshot(data);
  }

  /* ============ 顶部提示 ============ */
  let hintTimer = null;
  // v3.4.54：提示条从屏幕正中移到上方，避免遮住梦境/对话正文
  // 第二个参数用于需要阅读时间的较长提示（如梦境碎片文本）
  function flashHint(text, duration = 1200) {
    let hint = document.getElementById("flash-hint");
    if (!hint) {
      hint = document.createElement("div");
      hint.id = "flash-hint";
      hint.setAttribute("role", "status");
      hint.setAttribute("aria-live", "polite");
      hint.style.cssText = "position:fixed;top:88px;left:50%;transform:translateX(-50%);max-width:min(760px,calc(100vw - 48px));padding:14px 28px;background:rgba(20,18,32,0.9);border:1px solid rgba(255,200,220,0.4);border-radius:12px;color:#ffd8e4;font-size:16px;line-height:1.7;letter-spacing:2px;text-align:center;z-index:9999;pointer-events:none;transition:opacity 0.3s;";
      document.body.appendChild(hint);
    }
    hint.textContent = text;
    hint.style.opacity = "1";
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => { hint.style.opacity = "0"; }, duration);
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
  function openOverlay(type) {
    if (!ensureOverlay()) { flashHint("界面模块未就绪，请稍后再试"); return; }
    if (!panels) {
      loadPostBundle()
        .then(() => {
          if (panels) openOverlay(type);
          else flashHint("界面模块未就绪，请稍后再试");
        })
        .catch(() => flashHint("界面模块加载失败，请检查网络后重试"));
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
    el.overlayBody.focus();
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
  }
  function closeOverlay() {
    if (!el.overlay) return;
    // v3.5.7：CG 图鉴的 IntersectionObserver 持有旧 grid/sentinel 闭包；关闭时主动断开。
    if (overlayMode === "cg" && panels) panels.disposeCgGallery?.();
    // v3.5.9：关于页的 toggle 委托挂在 #overlay-body 上，关闭时显式 removeEventListener。
    if (overlayMode === "about") window.SakuraAbout?.dispose?.();
    el.overlay.classList.add("hidden");
    document.body.classList.remove("overlay-open");
    resumeParticlesForOverlay();
    overlayMode = null;
    const active = document.activeElement;
    if (active && active.closest?.("#overlay")) {
      const target = overlayReturnFocus && overlayReturnFocus.isConnected
        ? overlayReturnFocus
        : (state.inGame ? el.topBar.querySelector("button") : document.querySelector('#title-screen [data-action="new"]'));
      overlayReturnFocus = null;
      target?.focus?.();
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
          if (Saves.importSlot(slot, obj)) {
            panels.renderSaveSlots(mode);
            flashHint(`已导入到槽位 ${slot + 1}`);
          } else {
            flashHint("导入失败：文件不是有效的存档");
          }
        } catch (err) {
          flashHint("导入失败：无法解析 JSON");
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

  // v3.3.11：CG 大图查看器（放大已解锁 CG，方向键切换、Esc 关闭）
  function openCgViewer(startId) {
    const unlocked = (window.CGS || []).filter((cg) => Saves.isCGUnlocked(cg.id));
    if (!unlocked.length) return;
    let idx = Math.max(0, unlocked.findIndex((cg) => cg.id === startId));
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
      titleEl.textContent = `${cg.title} · ${cg.heroine}（${idx + 1} / ${unlocked.length}）`;
    };
    const nav = (d) => { idx = (idx + d + unlocked.length) % unlocked.length; show(); };
    show();
    layer.querySelectorAll("[data-nav]").forEach((b) => {
      b.onclick = (e) => { e.stopPropagation(); nav(parseInt(b.dataset.nav, 10)); };
    });
    layer.querySelector(".cg-viewer-close").onclick = (e) => { e.stopPropagation(); layer.remove(); };
    layer.onclick = (e) => { if (e.target === layer) layer.remove(); };
    layer.onkeydown = (e) => {
      if (e.key === "Escape") { e.stopPropagation(); layer.remove(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); nav(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); nav(1); }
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
      spot.onclick = (e) => {
        e.stopPropagation();
        if (found) return;
        Saves.markClueFound(clue.id);
        spot.classList.add("found");
        if (clue.keyword && Saves.unlockKeyword(clue.keyword)) flashHint(`✦ 线索解锁关键词：${clue.keyword}`);
        if (clue.memory && !Saves.isMemoryUnlocked(clue.memory.id)) {
          Saves.saveMemory(clue.memory.id, clue.memory.text || clue.text, clue.memory.title);
          flashHint(`✦ 记忆片段：${clue.memory.id}`);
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
  function updateInboxBadge() {
    if (!el.inboxBadge) return;
    const n = Saves.inboxUnreadCount();
    if (n > 0) {
      el.inboxBadge.textContent = n > 9 ? "9+" : n;
      el.inboxBadge.classList.remove("hidden");
      el.inboxBadge.classList.add("pulse");
    } else {
      el.inboxBadge.classList.add("hidden");
      el.inboxBadge.classList.remove("pulse");
    }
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
    const positions = [
      { left: "12%", top: "30%" }, { right: "12%", top: "30%" },
      { left: "30%", top: "62%" }, { right: "30%", top: "62%" },
      { left: "50%", top: "15%", transform: "translateX(-50%)" },
      { left: "50%", top: "82%", transform: "translateX(-50%)" },
    ];
    scenes.forEach((sc, idx) => {
      const pos = positions[idx % positions.length];
      const btn = document.createElement("div");
      btn.className = "dream-scene";
      Object.assign(btn.style, pos);
      btn.innerHTML = `<div class="ds-icon">${sc.icon || "✦"}</div><div>${escapeHtml(sc.label || "场景")}</div>`;
      btn.onclick = () => {
        if (btn.classList.contains("visited")) return;
        btn.classList.add("visited");
        // v3.4.54：打开新场景前先关掉上一张卡，避免多张卡片在同一中心叠住
        if (activeSceneCard) activeSceneCard.remove();
        // 显示场景对话
        const txt = document.createElement("div");
        activeSceneCard = txt;
        txt.style.cssText = "position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);max-width:520px;padding:24px 32px;background:rgba(20,16,28,0.92);border:1px solid rgba(200,168,224,0.5);border-radius:14px;color:#ffd8e4;font-size:15px;line-height:2;letter-spacing:1px;box-shadow:0 8px 30px rgba(0,0,0,0.7);z-index:37;";
        txt.innerHTML = `<div style="color:#c8a8e0;font-size:13px;letter-spacing:3px;margin-bottom:10px;">${escapeHtml(sc.label || "场景")}</div>${escapeHtml(sc.text || "")}`;
        const closeBtn = document.createElement("button");
        closeBtn.textContent = "合上";
        closeBtn.style.cssText = "margin-top:18px;display:block;margin-left:auto;padding:8px 20px;background:rgba(180,80,120,0.4);border:1px solid rgba(255,200,220,0.5);border-radius:8px;color:#ffd8e4;font-family:inherit;font-size:13px;letter-spacing:3px;cursor:pointer;";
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
      layer.appendChild(btn);
    });

    // 退出按钮
    const exit = document.createElement("button");
    exit.textContent = "✕ 醒来";
    exit.style.cssText = "position:absolute;top:20px;right:20px;padding:8px 18px;background:rgba(60,30,75,0.8);border:1px solid rgba(255,200,220,0.4);border-radius:8px;color:#ffd8e4;font-family:inherit;font-size:13px;letter-spacing:3px;cursor:pointer;z-index:37;";
    exit.onclick = () => {
      layer.remove();
      const node = SCRIPT[currentNodeId];
      if (node && node.next) gotoNode(node.next);
    };
    layer.appendChild(exit);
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
          flashHint(`✦ 记忆片段：${c.memory.id}`);
        }
        layer.remove();
        if (c.next) gotoNode(c.next);
      };
      btns.appendChild(b);
    });
    layer.appendChild(btns);

    document.getElementById("game").appendChild(layer);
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
      <div class="tc-deliver-msg">${(c.message || "").replace(/</g, "&lt;")}</div>
    </div>`).join("");
    layer.innerHTML = `
      <div class="tc-deliver-wrap">
        <div class="tc-deliver-title">——过去的自己寄来了一封信——</div>
        ${capsHtml}
        <button class="tc-deliver-close">读完</button>
      </div>
    `;
    layer.querySelector(".tc-deliver-close").onclick = () => {
      caps.forEach(c => Saves.markTimecapsuleDelivered(c.sourceNodeId));
      layer.remove();
    };
    document.getElementById("game").appendChild(layer);
  }

  /* ============ 性格画像浮层（在关于页展示） ============ */

  /* ============ 返回标题 ============ */
  function backToTitle() {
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
    el.charLayer.innerHTML = "";
    el.charLayer.dataset.sig = "";
    if (el.dayBar) { el.dayBar.style.opacity = "0"; delete el.dayBar.dataset.loop; }
    if (el.heartBar) el.heartBar.style.opacity = "0";
    setScene("cherry_full");
    updateTrueEndAccess();
    updateAfterwordAccess();
    updateLoopBadge();
    updateInboxBadge();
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
  const PORTRAIT_BITMAPS = new Set(["shiyu", "xiazhi", "sunian", "shen", "senior"]);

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
        if (err && err.name === "NotAllowedError") bindBgmUnlock();
        else if (track.onerror) track.onerror();
      });
    }
    fadeBgm(prev, track);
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
    };
    document.addEventListener("pointerdown", retry);
    document.addEventListener("keydown", retry);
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
  el.dialogBox.addEventListener("click", () => {
    if (state.isTyping) skipTyping();
    else if (state.inGame) advance();
  });

  // 移动端折叠菜单入口（v3.1.2）：切换低频按钮显隐
  document.getElementById("btn-more").onclick = () => {
    el.topBar.classList.toggle("expanded");
  };

  el.topBar.querySelectorAll("button[data-menu]").forEach((btn) => {
    btn.onclick = () => {
      const m = btn.dataset.menu;
      if (m === "title") {
        if (confirm("返回标题画面？未保存的进度会丢失。")) backToTitle();
      } else {
        openOverlay(m);
      }
    };
  });

  document.getElementById("btn-auto").onclick = function () {
    state.autoMode = !state.autoMode;
    this.classList.toggle("active", state.autoMode);
    flashHint(state.autoMode ? "自动模式 开" : "自动模式 关");
    if (state.autoMode) {
      ensureAudio();
      const node = SCRIPT[state.currentNode];
      if (node && !state.isTyping) onTextComplete(node);
    } else clearTimeout(state.autoTimer);
  };

  document.getElementById("btn-skip").onclick = function () {
    state.skipMode = !state.skipMode;
    this.classList.toggle("active", state.skipMode);
    flashHint(state.skipMode ? "快进 开" : "快进 关");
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
      else flashHint("没有可继续的存档");
    } else if (a === "load") openOverlay("load");
    else if (a === "gallery") openOverlay("gallery");
    else if (a === "keywords") openOverlay("keywords");
    else if (a === "cg") openOverlay("cg");
    else if (a === "flowchart") openOverlay("flowchart");
    else if (a === "stats") openOverlay("stats");
    else if (a === "trueend") {
      if (!hasAllGoodEndings()) {
        flashHint("先完成三位女主的 GOOD 结局");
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
    return target instanceof Element && !!target.closest(
      "input, textarea, select, button, [contenteditable='true'], [role='textbox']"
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
    if (el.overlay && el.overlay.classList.contains("hidden") === false) {
      if (e.key === "Escape") closeOverlay();
      return;
    }
    // v3.4.75：焦点落在选项按钮上时不再被 isEditableTarget 拦掉——
    //   选项按钮本身是 <button>，此前的守卫把方向键/数字键快选全部吞掉（真实键盘无法移焦）。
    //   这里只对「焦点在 #choices 内」放行；菜单按钮等其它按钮仍保持原生激活，不抢 Space/Enter。
    const focusInChoices = !!(el.choices && e.target instanceof Element && el.choices.contains(e.target));
    if (!state.inGame || e.repeat || (!focusInChoices && isEditableTarget(e.target))) return;
    if (e.key === "Escape") {
      backToTitle();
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
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (state.isTyping) skipTyping();
      else advance();
    } else if (e.key === "s" || e.key === "S") quickSave();
    else if (e.key === "a" || e.key === "A") document.getElementById("btn-auto").click();
  });

  // 自动存档兜底：关页 / 切后台时把未落盘的进度强制写入（绕过节流）
  window.addEventListener("pagehide", () => autoSave(true));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      autoSave(true);
      return;
    }
    // v3.4.79：从后台回前台恢复音频。移动端 WebKit/Chromium 会在后台挂起
    // AudioContext 或暂停媒体元素，仅靠下一次用户手势恢复会让 BGM 静音到点击为止。
    if (document.visibilityState === "visible") {
      if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      if (Saves.settings.bgm && bgmAudioEl && bgmAudioEl.paused) {
        bgmAudioEl.play().catch(() => {});
      }
    }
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
    startAfterword,
    hasAllGoodEndings,
    isTrueEndUnlocked,
    GAME_VERSION,
    GAME_CHANGELOG,
    updateInboxBadge,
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
    createDefaultVariables,
    });
    return panels;
  }

  /* ============ 启动 ============ */
  // v2.7.9 起：向玩法框架基座注入宿主能力（剧情跳转 / 数值加成 / 心条刷新 / 顶部提示 / 转义）
  // v3.4.13 已读快通：快进中且已读（visited>1）时，GameKit 浮层自动中性收尾（详见 gamekit.createShell）
  window.GameKit?.attachHost({ gotoNode, applyAdd, updateHeartBar, flashHint, escapeHtml,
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
        flashHint("这个快捷方式当前不可用");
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
      closeOverlay();
      backToTitle();
      flashHint("备份已导入，请点「继续游戏」恢复");
    });
    window.__gaymeMark?.("init-hooks");
    window.__gaymeMark?.("init-end");
  }
  init();

  // 暴露调试接口
  // v3.4.44：补暴露存档与 CG 查看接口——持久化 e2e / 离线 e2e / 控制台调试需要
  //   （纯暴露，无行为变化；正式环境也无害，均为只读或玩家可触发的操作）
  window.__game = { state, gotoNode, newGame, backToTitle, openOverlay, closeOverlay,
    snapshot, quickSave, saveToSlot, loadFromSlot, openCgViewer,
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
