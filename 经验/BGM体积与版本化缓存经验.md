# BGM 体积与版本化缓存经验（v3.5.66）

> 来源：v3.5.66 5 首 BGM 从 128kbps 压到 96kbps Vorbis（2026-12-08）
> 用途：以后压音频、换音频、处理 immutable 缓存时直接套用，避免“文件换了但用户一年还在听旧文件”。

## 1. 先定格式，再定码率

- 已有素材是 Ogg Vorbis 时，优先保持 codec 与扩展名不变；换成 Opus 虽然同码率更小，但会牵动 `engine.js`、`sw.js`、`MediaCache`、测试和 Safari/iOS 兼容性，收益不一定值得。
- 本轮实测：Vorbis q2（约 96kbps）总 **4,925,021 B（-41.22%）**；q1（约 80kbps）总 **4,200,547 B（-49.86%）**，更小但音质风险更高。Opus 48k 总 4,250,902 B，体积接近 q1，但 codec 变更成本高。
- 先做保守方案，把更激进的码率留在“总输g拍板”之后，不要一上来就为了数字最小改 codec。

## 2. 不能只看体积

- 用 `ffmpeg -af ebur128=peak=true` 同时看 integrated loudness（I）与 true peak（TP）；本轮 I 变化 ≤0.1 LU，TP 最高从 2.1 升到 3.9 dBFS。
- 用解码后的浮点波形算相关性与 SNR；本轮相关性 0.9879–0.9947、SNR 16.20–19.76 dB。它是客观参考，不是“人耳通过”。
- 默认 BGM 音量 0.4 时，3.9 dBFS 真峰值折算约 -4.1 dBFS，不会削波；音量 1.0 时可能削波，原始文件本来也有正峰值。不要为了追逐 0 dBFS 擅自做限幅，先问是否接受动态变化。
- 没有人工试听/ABX 就必须在文档里写明“只有客观指标”，不能写成“音质无损”。

## 3. immutable 缓存必须换 URL

- nginx 对 `.ogg` 返回 `Cache-Control: public, max-age=31536000, immutable`；只替换文件、不改 URL，老用户可能一年内继续命中旧文件。
- 最小改动是给 BGM 地址加 `?v=${GAME_VERSION}`；格式、路径、播放与切歌逻辑都不动。
- 不要因为“查询串会改变缓存键”就整体升级 `sakura-media-page-v2`：CG/立绘约 15MB，会全量重下。
- 只对 BGM 做发布级失效：`cacheKey()` 对 `/audio/bgm/` 保留查询串，CG/立绘仍去掉 `?v=`。
- `warm()` 拉新 BGM 前先 `pruneBgm()` 删除旧版本/无版本键，否则一次升级会同时占着新旧两份音频。

## 4. 验证要覆盖“能播”和“缓存键”

- 只检查 HTTP 200 或文件存在不够；要 `decodeAudioData` 成功，并实际播放到 `currentTime > 0.1s`。
- Chromium 的 `HTMLAudio.duration` 对 Ogg 会先给出按码率估算的短值/长值，不能当完整解码证据；用 `decodeAudioData` 或 `canplaythrough` + 实际进度。
- 先塞一条旧无版本键，再 `warm` 版本化列表，断言旧键被清理、新键数量正确、每首都能解码播放；本轮 `warm 5/5`、`legacyGone=true`、`versionedCount=5`、`allDecoded=true`、`allPlayed=true`。
- 线上再核一次字节数与 `cache-control`；本地通过不等于线上文件已替换。

## 5. 备份与提交

- 原始 128kbps 文件备份在仓库外（本轮 `/home/user/gayme-bgm-orig-3.5.65/`），不要提交进 git。
- git 会把 Ogg 识别为二进制并显示 rewrite 百分比；提交信息写清“5 首、总字节、-41.22%、版本化缓存”，方便以后回滚。
- 测试里加体积预算（单首 ≤1.2MiB、总 ≤5MiB），防止后续换素材时悄悄回退成大文件。

## 6. 本轮没做的事

- 没做人工试听/ABX，没跑 Safari/iOS 真机。
- 没做响度归一化/限幅，没改默认 BGM 音量。
- 没把 BGM 放进 SW 预缓存；仍由页面侧 `MediaCache` 管理，避免 SW 拦截媒体请求的老问题。
