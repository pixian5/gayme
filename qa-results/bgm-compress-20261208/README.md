# BGM 压缩证据（v3.5.66）

- 时间：2026-12-08 07:50 CST
- 目标：降低 5 首 BGM 的首次下载体积，同时保持 Ogg Vorbis 格式、路径、播放与切歌逻辑不变。
- 版本：`3.5.66`，构建指纹 `3.5.66-4cc61e6f`。

## 结果

| 曲目 | 原始 | 压缩后 | 变化 |
|---|---:|---:|---:|
| daily | 1,721,081 B | 1,065,004 B | -38.12% |
| bright | 1,705,684 B | 929,297 B | -45.52% |
| sad | 1,434,799 B | 826,026 B | -42.43% |
| calm | 1,556,218 B | 962,482 B | -38.15% |
| active | 1,960,338 B | 1,142,212 B | -41.73% |
| **合计** | **8,378,120 B** | **4,925,021 B** | **-41.22%** |

- 编码：Ogg Vorbis，44.1kHz，2 声道，`-q:a 2`（标称约 96kbps；Vorbis VBR，容器实际码率 66–82kbps）。
- 响度：I 值变化 ≤0.1 LU；真峰值最高 `active` 2.1→3.9 dBFS，默认 BGM 音量 0.4 下约 -4.1 dBFS。
- 波形：相关性 0.9879–0.9947，SNR 16.20–19.76 dB；未做人工试听/ABX。

## 文件

- `check-bgm.mjs`：本地静态服务器 + Playwright；先塞旧无版本 BGM 键，再 `warm` 5 首版本化地址，断言旧键清理、5 个版本化键、5 首 `decodeAudioData` 成功并实际播放。
- `metrics.json`：逐曲前后体积、sha256、时长、码率。
- `result.json`：`warm 5/5`、`legacyGone=true`、`versionedCount=5`、`allDecoded=true`、`allPlayed=true`、`pageErrors=[]`。

## 复现

```bash
cd /home/user/gayme-v3470
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
  node qa-results/bgm-compress-20261208/check-bgm.mjs
```

## 边界

- Chromium 的 `HTMLAudio.duration` 对 Ogg 会先给出按码率估算的短值/长值，不能作为完整解码证据；脚本用 `AudioContext.decodeAudioData()` 取完整时长（约 100–111s），与 ffprobe 一致。
- 未跑 Safari/iOS 真机；格式未变，兼容风险低于切 Opus，但不能写成全浏览器通过。
- 原始 128kbps 文件备份在 `/home/user/gayme-bgm-orig-3.5.65/`，不在仓库内。
- 线上验证：`https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech`，`/VERSION=3.5.66`，5 首 `?v=3.5.66` 均 200，字节数与本地一致，`cache-control: public, max-age=31536000, immutable`。
