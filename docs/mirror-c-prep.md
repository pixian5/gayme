# MIRROR C PREP：fallback 可玩版发布包（2026-12-06）

> 2026-12-07 01:16 更新：3.5.39 已上线 `gh-pages`（`51733c1`），本文仍是 3.5.37 的备料记录；最终发布结果与验证见 [FALLBACK 3.5.39 上线验证](20261207-0116-FALLBACK-3.5.39上线验证-Doubao.md)。
>
> 2026-12-07 04:44 更新：3.5.40 已重建并发布 `gh-pages` `6888dea`，`fallback/VERSION=3.5.40`，验证 `PASS 5/5`；本文仅作历史备料记录，重建请以 [FALLBACK 3.5.40 上线验证](20261207-0444-FALLBACK-3.5.40上线验证-Doubao.md) 与当前 `dist/mirror-c/` 为准。

- 结论行：`MIRROR C PREP | files 217 | bytes 22071456 | sw-line "sw.js:179" | abs-refs 0 | ready y`
- 待发布目录：`/home/user/gayme-v3470/dist/mirror-c/`（`dist/` 已被 `.gitignore` 忽略，本轮不提交发布包）。
- 目录已按 **C 方案**准备：完整静态游戏位于目录根；目标发布位置是 `gh-pages/fallback/`；不包含旧 `fallback/index.html`，避免 `fallback/fallback/` 旧状态页。
- 体积：**217 文件 / 22,071,456 bytes（21.049 MiB）**；SHA 清单见第 5 节；整目录清单 SHA256 前 8 位 `91c5c1c5`。
- 版本：`VERSION=3.5.37`；这是当前线上 release 的运行时，未改任何游戏代码。
- `ready y` 表示**备料与校验完成**；发布前仍差下轮改 `sw.js` 1 处，本轮未推站点、未改 SW。

## 1. 与现网 dist 的逐文件比对

口径 A：**现网 release 3.5.37 的可发布运行时（217 文件 / 22,078,167 bytes）**。本轮抓取线上 `/VERSION` 时盒子正处于 `machine_cooldown`（409），无法从 HTTP 逐文件拉取，因此用当前 release 的同一份运行时清单做基线；发布前仍应用盒子/Pages 的实际文件清单再核一次。

| 项目 | 数量 | 清单 |
|---|---:|---|
| 多出 | 1 | `_headers`（855 bytes；GitHub Pages 不读取，C 不需要；保留只为兼容现有 Pages 配置，删掉后 216 文件） |
| 缺少 | 1 | `fallback/index.html`（7,566 bytes；C 用根 `index.html` 取代它，这是预期删除） |
| 大小不同 | 0 | 无 |
| 同大小但内容不同 | 0 | 无 |

口径 B：**当前 `gh-pages/fallback/` 线上内容（1 文件 / 7,566 bytes）**：

| 项目 | 数量 | 清单 |
|---|---:|---|
| 多出 | 216 | 见第 4 节完整清单；即除根 `index.html` 外的全部静态文件 |
| 缺少 | 0 | 无 |
| 大小不同 | 1 | `index.html`：7,566 → 18,648 bytes（状态页 → 完整游戏） |

## 2. SW 的唯一改动点

- 文件/行：`sw.js:179` 的 `fallbackDocument()`；实际替换区间 `181–191`。
- 改什么：不再 `fetch(COOLDOWN_PAGE)` 后把 HTML 作为主站响应返回；改为等价 302 跳转：

```js
return Response.redirect(COOLDOWN_PAGE, 302);
```

- 原因：完整游戏 HTML 含相对 `js/`、`css/`、`assets/`；若以主站 origin 返回，资源会去已停的主站取，白屏。状态页是自包含 HTML，旧实现才能工作。
- `COOLDOWN_PAGE`（`sw.js:11`）**不改**，C 仍指向 `https://pixian5.github.io/gayme/fallback/`；本轮没有改 SW。

## 3. 路径与头文件校验

- 根 `index.html`：37 个 `src/href`；其中 33 个本地引用全部存在，**0 个以 `/` 开头的静态资源引用**，缺失 0。
- CSS：4 个文件共 9 个 `url(...)`，**0 个绝对根路径**。
- SW：22 条 `PRECACHE` 全部存在；`COOLDOWN_PAGE` 是唯一有意的绝对外链（导航用），不是静态资源请求。
- JS 中的 `/api/*`：账号 API 路径，不是静态资源；仓库默认 `gayme-account-api=off`，C 静态镜像不启用账号。
- `_headers`：**C/GitHub Pages 不需要**（GitHub Pages 不读取 `_headers`）；只有 B/Cloudflare Pages 需要。当前 staging 的 `_headers` 是 855 bytes 的现有配置备份，删除不影响 C；保留时也不会让 GitHub Pages 生效。

## 4. 对当前 Pages fallback 的“多出”完整清单

以下 216 项均为 staging 有、当前 `gh-pages/fallback/` 没有的文件：

```
.gitignore
.nojekyll
FIRST-SCREEN-BUDGET.md
INSTALL-VERIFY.md
LICENSE
NOTICE.md
PRIVACY.md
VERSION
_headers
assets/cg/cg_festival-1600.avif
assets/cg/cg_festival-1600.webp
assets/cg/cg_festival-480.avif
assets/cg/cg_festival-480.webp
assets/cg/cg_festival-800.avif
assets/cg/cg_festival-800.webp
assets/cg/cg_festival.webp
assets/cg/cg_letter-1600.avif
assets/cg/cg_letter-1600.webp
assets/cg/cg_letter-480.avif
assets/cg/cg_letter-480.webp
assets/cg/cg_letter-800.avif
assets/cg/cg_letter-800.webp
assets/cg/cg_letter.webp
assets/cg/cg_meet_shiyu-1600.avif
assets/cg/cg_meet_shiyu-1600.webp
assets/cg/cg_meet_shiyu-480.avif
assets/cg/cg_meet_shiyu-480.webp
assets/cg/cg_meet_shiyu-800.avif
assets/cg/cg_meet_shiyu-800.webp
assets/cg/cg_meet_shiyu.webp
assets/cg/cg_meet_sunian-1600.avif
assets/cg/cg_meet_sunian-1600.webp
assets/cg/cg_meet_sunian-480.avif
assets/cg/cg_meet_sunian-480.webp
assets/cg/cg_meet_sunian-800.avif
assets/cg/cg_meet_sunian-800.webp
assets/cg/cg_meet_sunian.webp
assets/cg/cg_meet_xiazhi-1600.avif
assets/cg/cg_meet_xiazhi-1600.webp
assets/cg/cg_meet_xiazhi-480.avif
assets/cg/cg_meet_xiazhi-480.webp
assets/cg/cg_meet_xiazhi-800.avif
assets/cg/cg_meet_xiazhi-800.webp
assets/cg/cg_meet_xiazhi.webp
assets/cg/cg_senior_shadow-1600.avif
assets/cg/cg_senior_shadow-1600.webp
assets/cg/cg_senior_shadow-480.avif
assets/cg/cg_senior_shadow-480.webp
assets/cg/cg_senior_shadow-800.avif
assets/cg/cg_senior_shadow-800.webp
assets/cg/cg_senior_shadow.webp
assets/cg/cg_shiyu_good-1600.avif
assets/cg/cg_shiyu_good-1600.webp
assets/cg/cg_shiyu_good-480.avif
assets/cg/cg_shiyu_good-480.webp
assets/cg/cg_shiyu_good-800.avif
assets/cg/cg_shiyu_good-800.webp
assets/cg/cg_shiyu_good.webp
assets/cg/cg_sportsmeet-1600.avif
assets/cg/cg_sportsmeet-1600.webp
assets/cg/cg_sportsmeet-480.avif
assets/cg/cg_sportsmeet-480.webp
assets/cg/cg_sportsmeet-800.avif
assets/cg/cg_sportsmeet-800.webp
assets/cg/cg_sportsmeet.webp
assets/cg/cg_sunian_good-1600.avif
assets/cg/cg_sunian_good-1600.webp
assets/cg/cg_sunian_good-480.avif
assets/cg/cg_sunian_good-480.webp
assets/cg/cg_sunian_good-800.avif
assets/cg/cg_sunian_good-800.webp
assets/cg/cg_sunian_good.webp
assets/cg/cg_true-1600.avif
assets/cg/cg_true-1600.webp
assets/cg/cg_true-480.avif
assets/cg/cg_true-480.webp
assets/cg/cg_true-800.avif
assets/cg/cg_true-800.webp
assets/cg/cg_true.webp
assets/cg/cg_xiazhi_good-1600.avif
assets/cg/cg_xiazhi_good-1600.webp
assets/cg/cg_xiazhi_good-480.avif
assets/cg/cg_xiazhi_good-480.webp
assets/cg/cg_xiazhi_good-800.avif
assets/cg/cg_xiazhi_good-800.webp
assets/cg/cg_xiazhi_good.webp
assets/og-cover.jpg
assets/portraits/senior-237.avif
assets/portraits/senior-237.webp
assets/portraits/senior-356.avif
assets/portraits/senior-356.webp
assets/portraits/senior-475.avif
assets/portraits/senior-475.webp
assets/portraits/senior.webp
assets/portraits/shen-237.avif
assets/portraits/shen-237.webp
assets/portraits/shen-356.avif
assets/portraits/shen-356.webp
assets/portraits/shen-475.avif
assets/portraits/shen-475.webp
assets/portraits/shen.webp
assets/portraits/shiyu-237.avif
assets/portraits/shiyu-237.webp
assets/portraits/shiyu-356.avif
assets/portraits/shiyu-356.webp
assets/portraits/shiyu-475.avif
assets/portraits/shiyu-475.webp
assets/portraits/shiyu.webp
assets/portraits/sunian-237.avif
assets/portraits/sunian-237.webp
assets/portraits/sunian-356.avif
assets/portraits/sunian-356.webp
assets/portraits/sunian-475.avif
assets/portraits/sunian-475.webp
assets/portraits/sunian.webp
assets/portraits/xiazhi-237.avif
assets/portraits/xiazhi-237.webp
assets/portraits/xiazhi-356.avif
assets/portraits/xiazhi-356.webp
assets/portraits/xiazhi-475.avif
assets/portraits/xiazhi-475.webp
assets/portraits/xiazhi.webp
audio/bgm/active.ogg
audio/bgm/bright.ogg
audio/bgm/calm.ogg
audio/bgm/daily.ogg
audio/bgm/sad.ogg
audio/sfx/cicada.ogg
audio/sfx/click.ogg
audio/sfx/fail.ogg
audio/sfx/letter.ogg
audio/sfx/page.ogg
audio/sfx/rain.ogg
audio/sfx/success.ogg
audio/sfx/windchime.ogg
css/fonts-core.css
css/fonts-extra.css
css/games.css
css/style.css
css/style.min.css
favicon.svg
fonts/NotoSerifSC-Bold.woff2
fonts/NotoSerifSC-Regular-2.woff2
fonts/NotoSerifSC-Regular-3.woff2
fonts/NotoSerifSC-Regular-4.woff2
fonts/NotoSerifSC-Regular-5.woff2
fonts/NotoSerifSC-Regular-6.woff2
fonts/NotoSerifSC-Regular-7.woff2
fonts/NotoSerifSC-Regular-8.woff2
fonts/NotoSerifSC-Regular.woff2
fonts/OFL.txt
icons/apple-touch-icon-180.png
icons/icon-192.png
icons/icon-512.png
icons/icon-maskable-192.png
icons/icon-maskable-512.png
icons/splash-1125x2436.png
icons/splash-1170x2532.png
icons/splash-1179x2556.png
icons/splash-1242x2688.png
icons/splash-1284x2778.png
icons/splash-1290x2796.png
icons/splash-1334x750.png
icons/splash-1536x2048.png
icons/splash-1620x2160.png
icons/splash-1668x2388.png
icons/splash-1792x828.png
icons/splash-2048x1536.png
icons/splash-2048x2732.png
icons/splash-2160x1620.png
icons/splash-2388x1668.png
icons/splash-2436x1125.png
icons/splash-2532x1170.png
icons/splash-2556x1179.png
icons/splash-2688x1242.png
icons/splash-2732x2048.png
icons/splash-2778x1284.png
icons/splash-2796x1290.png
icons/splash-750x1334.png
icons/splash-828x1792.png
js/account.js
js/boot-title.js
js/build-manifest.json
js/cdn-release.json
js/engine-title.js
js/engine.bundle.js
js/engine.js
js/game-help.js
js/gamekit.js
js/games/afterword.js
js/games/craft.js
js/games/direct.js
js/games/imagery.js
js/games/lazy-loader.js
js/games/mechanism.js
js/games/nature.js
js/games/perception.js
js/games/senses.js
js/lifecycle.js
js/main.bundle.js
js/media-cache.js
js/minigames.js
js/perf-mark.js
js/post.bundle.js
js/saves-title.js
js/saves.js
js/script.js
js/story.bundle.js
js/sw-register.js
js/title.bundle.js
js/ui/about-route.js
js/ui/panels.js
manifest.webmanifest
robots.txt
sitemap.xml
sw.js
```

## 5. 每文件 SHA256（前 8 位）

| 文件（相对 `dist/mirror-c/`） | bytes | sha256[:8] |
|---|---:|---|
| `.gitignore` | 2028 | `5aa0baf5` |
| `.nojekyll` | 0 | `e3b0c442` |
| `FIRST-SCREEN-BUDGET.md` | 4925 | `7b747bda` |
| `INSTALL-VERIFY.md` | 7437 | `86d0e962` |
| `LICENSE` | 1987 | `4de84354` |
| `NOTICE.md` | 1889 | `3ed33f94` |
| `PRIVACY.md` | 3118 | `b38c6c45` |
| `VERSION` | 7 | `d0cd060c` |
| `_headers` | 855 | `73efd3e4` |
| `assets/cg/cg_festival-1600.avif` | 154590 | `7301e654` |
| `assets/cg/cg_festival-1600.webp` | 241072 | `bfaa6008` |
| `assets/cg/cg_festival-480.avif` | 27193 | `18147f62` |
| `assets/cg/cg_festival-480.webp` | 33882 | `9b522237` |
| `assets/cg/cg_festival-800.avif` | 66879 | `1335afe5` |
| `assets/cg/cg_festival-800.webp` | 83730 | `83f44318` |
| `assets/cg/cg_festival.webp` | 320346 | `630ccd0f` |
| `assets/cg/cg_letter-1600.avif` | 65625 | `0c2f5080` |
| `assets/cg/cg_letter-1600.webp` | 113670 | `7de8e35c` |
| `assets/cg/cg_letter-480.avif` | 9540 | `38f9dd26` |
| `assets/cg/cg_letter-480.webp` | 15236 | `f45ea166` |
| `assets/cg/cg_letter-800.avif` | 20228 | `3190f078` |
| `assets/cg/cg_letter-800.webp` | 34408 | `0db14958` |
| `assets/cg/cg_letter.webp` | 177376 | `4d7cbfbd` |
| `assets/cg/cg_meet_shiyu-1600.avif` | 83104 | `b65a56b5` |
| `assets/cg/cg_meet_shiyu-1600.webp` | 135576 | `8170e7e8` |
| `assets/cg/cg_meet_shiyu-480.avif` | 15732 | `d7b6a355` |
| `assets/cg/cg_meet_shiyu-480.webp` | 21588 | `d61e89ea` |
| `assets/cg/cg_meet_shiyu-800.avif` | 31295 | `e7626554` |
| `assets/cg/cg_meet_shiyu-800.webp` | 46588 | `04ba1ab9` |
| `assets/cg/cg_meet_shiyu.webp` | 189618 | `71704adf` |
| `assets/cg/cg_meet_sunian-1600.avif` | 85237 | `413651ea` |
| `assets/cg/cg_meet_sunian-1600.webp` | 138636 | `59f275d7` |
| `assets/cg/cg_meet_sunian-480.avif` | 9207 | `f0d4b2c1` |
| `assets/cg/cg_meet_sunian-480.webp` | 13918 | `f0f9d018` |
| `assets/cg/cg_meet_sunian-800.avif` | 23153 | `4459f80e` |
| `assets/cg/cg_meet_sunian-800.webp` | 35812 | `88f97808` |
| `assets/cg/cg_meet_sunian.webp` | 201136 | `6eecd825` |
| `assets/cg/cg_meet_xiazhi-1600.avif` | 106973 | `99c71a46` |
| `assets/cg/cg_meet_xiazhi-1600.webp` | 176440 | `b6ab1e02` |
| `assets/cg/cg_meet_xiazhi-480.avif` | 13821 | `099ac6de` |
| `assets/cg/cg_meet_xiazhi-480.webp` | 20412 | `aaafd10c` |
| `assets/cg/cg_meet_xiazhi-800.avif` | 31176 | `1e091bc2` |
| `assets/cg/cg_meet_xiazhi-800.webp` | 48526 | `e879d8b6` |
| `assets/cg/cg_meet_xiazhi.webp` | 233720 | `87e3cff2` |
| `assets/cg/cg_senior_shadow-1600.avif` | 71470 | `2b81656e` |
| `assets/cg/cg_senior_shadow-1600.webp` | 116308 | `87b7dd4d` |
| `assets/cg/cg_senior_shadow-480.avif` | 10528 | `94ad664a` |
| `assets/cg/cg_senior_shadow-480.webp` | 14478 | `37af620e` |
| `assets/cg/cg_senior_shadow-800.avif` | 22699 | `a4fff690` |
| `assets/cg/cg_senior_shadow-800.webp` | 33628 | `81cbcb52` |
| `assets/cg/cg_senior_shadow.webp` | 177576 | `4feae012` |
| `assets/cg/cg_shiyu_good-1600.avif` | 38181 | `2bad5abb` |
| `assets/cg/cg_shiyu_good-1600.webp` | 69806 | `0e874019` |
| `assets/cg/cg_shiyu_good-480.avif` | 8674 | `7b20568e` |
| `assets/cg/cg_shiyu_good-480.webp` | 12816 | `8399ec08` |
| `assets/cg/cg_shiyu_good-800.avif` | 17873 | `9b772ecd` |
| `assets/cg/cg_shiyu_good-800.webp` | 27878 | `aa5261ba` |
| `assets/cg/cg_shiyu_good.webp` | 104160 | `142dac2c` |
| `assets/cg/cg_sportsmeet-1600.avif` | 103053 | `f7c1e0ec` |
| `assets/cg/cg_sportsmeet-1600.webp` | 163516 | `6c4d8047` |
| `assets/cg/cg_sportsmeet-480.avif` | 13977 | `1f664694` |
| `assets/cg/cg_sportsmeet-480.webp` | 20278 | `bca415e6` |
| `assets/cg/cg_sportsmeet-800.avif` | 32640 | `b0a61f54` |
| `assets/cg/cg_sportsmeet-800.webp` | 49546 | `9cfdfdd3` |
| `assets/cg/cg_sportsmeet.webp` | 238034 | `d255c85f` |
| `assets/cg/cg_sunian_good-1600.avif` | 64803 | `9e508730` |
| `assets/cg/cg_sunian_good-1600.webp` | 111068 | `600447b0` |
| `assets/cg/cg_sunian_good-480.avif` | 10742 | `e579a77f` |
| `assets/cg/cg_sunian_good-480.webp` | 15386 | `925a412a` |
| `assets/cg/cg_sunian_good-800.avif` | 25168 | `2792633f` |
| `assets/cg/cg_sunian_good-800.webp` | 37032 | `5dbe89fd` |
| `assets/cg/cg_sunian_good.webp` | 162660 | `ee09f161` |
| `assets/cg/cg_true-1600.avif` | 137920 | `bf037a90` |
| `assets/cg/cg_true-1600.webp` | 225500 | `d4bf762f` |
| `assets/cg/cg_true-480.avif` | 16606 | `633bfdb4` |
| `assets/cg/cg_true-480.webp` | 23656 | `680dba83` |
| `assets/cg/cg_true-800.avif` | 41404 | `6271956b` |
| `assets/cg/cg_true-800.webp` | 59046 | `1243c1c2` |
| `assets/cg/cg_true.webp` | 293236 | `2813338c` |
| `assets/cg/cg_xiazhi_good-1600.avif` | 41582 | `8adcd58a` |
| `assets/cg/cg_xiazhi_good-1600.webp` | 73910 | `c494f15d` |
| `assets/cg/cg_xiazhi_good-480.avif` | 8188 | `297b80b9` |
| `assets/cg/cg_xiazhi_good-480.webp` | 12344 | `32ed00f9` |
| `assets/cg/cg_xiazhi_good-800.avif` | 17356 | `a4d169be` |
| `assets/cg/cg_xiazhi_good-800.webp` | 27738 | `20a13f61` |
| `assets/cg/cg_xiazhi_good.webp` | 110078 | `838fa3e3` |
| `assets/og-cover.jpg` | 60394 | `285999d6` |
| `assets/portraits/senior-237.avif` | 10080 | `c8c403b2` |
| `assets/portraits/senior-237.webp` | 12650 | `858d3c69` |
| `assets/portraits/senior-356.avif` | 15756 | `49000812` |
| `assets/portraits/senior-356.webp` | 21564 | `4c5b8e46` |
| `assets/portraits/senior-475.avif` | 21636 | `b8836bcd` |
| `assets/portraits/senior-475.webp` | 31962 | `b18258a8` |
| `assets/portraits/senior.webp` | 113172 | `dd88d721` |
| `assets/portraits/shen-237.avif` | 10179 | `d3054678` |
| `assets/portraits/shen-237.webp` | 14638 | `c773ed7b` |
| `assets/portraits/shen-356.avif` | 15410 | `49037f96` |
| `assets/portraits/shen-356.webp` | 24514 | `db526296` |
| `assets/portraits/shen-475.avif` | 20814 | `d003f2bb` |
| `assets/portraits/shen-475.webp` | 32954 | `8fd8862a` |
| `assets/portraits/shen.webp` | 52304 | `1e0d2cba` |
| `assets/portraits/shiyu-237.avif` | 10747 | `9e9a47a1` |
| `assets/portraits/shiyu-237.webp` | 16220 | `aafeafde` |
| `assets/portraits/shiyu-356.avif` | 17117 | `a46bec9f` |
| `assets/portraits/shiyu-356.webp` | 27886 | `bd204781` |
| `assets/portraits/shiyu-475.avif` | 26060 | `332cd4a3` |
| `assets/portraits/shiyu-475.webp` | 41668 | `674b508f` |
| `assets/portraits/shiyu.webp` | 66000 | `d6e90f82` |
| `assets/portraits/sunian-237.avif` | 8972 | `7fc87998` |
| `assets/portraits/sunian-237.webp` | 11934 | `fcf45d8e` |
| `assets/portraits/sunian-356.avif` | 13681 | `8cfbbf8d` |
| `assets/portraits/sunian-356.webp` | 19636 | `0c021ef6` |
| `assets/portraits/sunian-475.avif` | 18133 | `a5055d6c` |
| `assets/portraits/sunian-475.webp` | 28402 | `bc264dfa` |
| `assets/portraits/sunian.webp` | 84814 | `941fde4e` |
| `assets/portraits/xiazhi-237.avif` | 18069 | `e027681a` |
| `assets/portraits/xiazhi-237.webp` | 23278 | `1348694e` |
| `assets/portraits/xiazhi-356.avif` | 28780 | `341e4ed2` |
| `assets/portraits/xiazhi-356.webp` | 40912 | `aceee815` |
| `assets/portraits/xiazhi-475.avif` | 38931 | `b7847135` |
| `assets/portraits/xiazhi-475.webp` | 59064 | `bbf5a674` |
| `assets/portraits/xiazhi.webp` | 124406 | `89ca9010` |
| `audio/bgm/active.ogg` | 1960338 | `c529d471` |
| `audio/bgm/bright.ogg` | 1705684 | `82d55ffa` |
| `audio/bgm/calm.ogg` | 1556218 | `adf4bad7` |
| `audio/bgm/daily.ogg` | 1721081 | `41023fe5` |
| `audio/bgm/sad.ogg` | 1434799 | `2b3b9d32` |
| `audio/sfx/cicada.ogg` | 66441 | `4cf806fe` |
| `audio/sfx/click.ogg` | 4310 | `388a54ee` |
| `audio/sfx/fail.ogg` | 8810 | `aac8ed13` |
| `audio/sfx/letter.ogg` | 8441 | `b0fd7c1f` |
| `audio/sfx/page.ogg` | 11050 | `e1fee68a` |
| `audio/sfx/rain.ogg` | 66627 | `9ee33fd5` |
| `audio/sfx/success.ogg` | 5684 | `92f3ad0e` |
| `audio/sfx/windchime.ogg` | 17223 | `bdcd3c82` |
| `css/fonts-core.css` | 1991 | `a1b2c514` |
| `css/fonts-extra.css` | 1666 | `7110cc7b` |
| `css/games.css` | 236478 | `724874e1` |
| `css/style.css` | 49079 | `3b96f395` |
| `css/style.min.css` | 35807 | `471d8c66` |
| `favicon.svg` | 394 | `ff2456d1` |
| `fonts/NotoSerifSC-Bold.woff2` | 385360 | `e5053f37` |
| `fonts/NotoSerifSC-Regular-2.woff2` | 118960 | `e49e4c05` |
| `fonts/NotoSerifSC-Regular-3.woff2` | 118820 | `4e847742` |
| `fonts/NotoSerifSC-Regular-4.woff2` | 118592 | `448d4b73` |
| `fonts/NotoSerifSC-Regular-5.woff2` | 118888 | `4dc0f456` |
| `fonts/NotoSerifSC-Regular-6.woff2` | 118896 | `31da90ac` |
| `fonts/NotoSerifSC-Regular-7.woff2` | 118968 | `1fdf33b3` |
| `fonts/NotoSerifSC-Regular-8.woff2` | 5184 | `1531a435` |
| `fonts/NotoSerifSC-Regular.woff2` | 55484 | `f140d39c` |
| `fonts/OFL.txt` | 4599 | `1d361a8f` |
| `icons/apple-touch-icon-180.png` | 6667 | `f45623c5` |
| `icons/icon-192.png` | 10086 | `bae82d5f` |
| `icons/icon-512.png` | 28301 | `37faa0b6` |
| `icons/icon-maskable-192.png` | 7850 | `3cbbfebc` |
| `icons/icon-maskable-512.png` | 22727 | `a023115b` |
| `icons/splash-1125x2436.png` | 99204 | `3d2204b1` |
| `icons/splash-1170x2532.png` | 102664 | `4a3661fb` |
| `icons/splash-1179x2556.png` | 103420 | `b5aa8826` |
| `icons/splash-1242x2688.png` | 109415 | `052db5db` |
| `icons/splash-1284x2778.png` | 113094 | `fa459eb9` |
| `icons/splash-1290x2796.png` | 113284 | `28de2c1a` |
| `icons/splash-1334x750.png` | 58444 | `536e3bcd` |
| `icons/splash-1536x2048.png` | 131912 | `cbb896d3` |
| `icons/splash-1620x2160.png` | 141433 | `a7f93539` |
| `icons/splash-1668x2388.png` | 149431 | `4365f6fa` |
| `icons/splash-1792x828.png` | 75355 | `93e8c3bc` |
| `icons/splash-2048x1536.png` | 126701 | `a6859890` |
| `icons/splash-2048x2732.png` | 188407 | `ae0ce2f7` |
| `icons/splash-2160x1620.png` | 134706 | `33af5b35` |
| `icons/splash-2388x1668.png` | 141509 | `8d3cb042` |
| `icons/splash-2436x1125.png` | 106172 | `f44b9fa7` |
| `icons/splash-2532x1170.png` | 111213 | `7daf9481` |
| `icons/splash-2556x1179.png` | 111775 | `85176772` |
| `icons/splash-2688x1242.png` | 117828 | `10efe58f` |
| `icons/splash-2732x2048.png` | 178955 | `45d53387` |
| `icons/splash-2778x1284.png` | 126135 | `bec0f928` |
| `icons/splash-2796x1290.png` | 127242 | `1711af74` |
| `icons/splash-750x1334.png` | 58187 | `abfa4890` |
| `icons/splash-828x1792.png` | 68300 | `53796a02` |
| `index.html` | 18648 | `cc1f6f48` |
| `js/account.js` | 67703 | `f31603ad` |
| `js/boot-title.js` | 5032 | `c77a4ece` |
| `js/build-manifest.json` | 2724 | `92e970af` |
| `js/cdn-release.json` | 271 | `1dafdb93` |
| `js/engine-title.js` | 10440 | `1e2c5093` |
| `js/engine.bundle.js` | 93350 | `35fe8339` |
| `js/engine.js` | 214854 | `e1d1edf6` |
| `js/game-help.js` | 17842 | `da6c2b7b` |
| `js/gamekit.js` | 17996 | `845e0239` |
| `js/games/afterword.js` | 19099 | `81e547ae` |
| `js/games/craft.js` | 52737 | `052b86b3` |
| `js/games/direct.js` | 43592 | `a37af5af` |
| `js/games/imagery.js` | 77570 | `dcf5984c` |
| `js/games/lazy-loader.js` | 6824 | `af13128a` |
| `js/games/mechanism.js` | 88315 | `c97f41e1` |
| `js/games/nature.js` | 87467 | `a1fdaeeb` |
| `js/games/perception.js` | 74219 | `dd4f8a2f` |
| `js/games/senses.js` | 37636 | `67976c85` |
| `js/lifecycle.js` | 850 | `939e2419` |
| `js/main.bundle.js` | 3749 | `62e2ae35` |
| `js/media-cache.js` | 5101 | `aa14c0a9` |
| `js/minigames.js` | 19006 | `af3fbbab` |
| `js/perf-mark.js` | 1587 | `da7e3daf` |
| `js/post.bundle.js` | 180795 | `3a2f1444` |
| `js/saves-title.js` | 3645 | `c62da298` |
| `js/saves.js` | 58944 | `4f7c3496` |
| `js/script.js` | 430782 | `9ff9ec0a` |
| `js/story.bundle.js` | 302832 | `0679de8c` |
| `js/sw-register.js` | 16637 | `950828c7` |
| `js/title.bundle.js` | 6847 | `12d2300a` |
| `js/ui/about-route.js` | 8767 | `f43456a6` |
| `js/ui/panels.js` | 56579 | `b2b97379` |
| `manifest.webmanifest` | 1653 | `b03ad941` |
| `robots.txt` | 98 | `44f032d4` |
| `sitemap.xml` | 220 | `7639567c` |
| `sw.js` | 17788 | `5548fc43` |

- 清单汇总 SHA256：`91c5c1c5`（按 `sha8 + 两空格 + path + 换行` 排序后计算）。
- 本次只做静态路径/SHA 校验，未跑完整浏览器 e2e；下轮发布后需补首页、主 JS、`sw.js`、`VERSION` 的 smoke。

## 6. 下轮发布前的最小动作

1. 改 `sw.js:181–191` 为 302 跳转（本轮不动）。
2. 将 `dist/mirror-c/` 内容同步到 `gh-pages/fallback/`；删除旧 `fallback/index.html` 的嵌套残留（staging 已无 `fallback/`）。
3. 保留 `gh-pages/.nojekyll`；C 不需要 `_headers`，可按 staging 原样带上或删除。
4. 发布后验证：`/gayme/fallback/` 200、主 JS 200、`/VERSION` 为 `3.5.37`、SW 已接管、409 页“打开备用页”可进入。
5. 不改账号开关：静态镜像 `meta[name="gayme-account-api"]` 保持 `off`；账号/云存档不在 C 范围。
