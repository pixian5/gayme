# v3.5.69 首包体积证据（2026-12-08）

## 测什么

- 版本：`3.5.69`，构建指纹 `3.5.69-dca4eb81`，HEAD `88aec63`
- 首屏关键文本请求 4 个：`index.html`（含内联 critical CSS/JS）、`js/main.bundle.js`、`js/title.bundle.js`、`css/style.min.css`
- 边界：`gayme:interactive`（标题壳可见；不是 `window.__game` 就绪）
- 禁 Service Worker、禁 HTTP 缓存、390×844、Chromium headless
- gzip：`gzip_comp_level=5`（对齐线上 nginx）；Brotli：quality 11（构建期口径）
- 同一 URL 的 preload/script 按 pathname 去重；不含 favicon、manifest、字体、图片作为“首包”分子

## 结果

| 口径 | 原始 | gzip body | Brotli body |
|---|---:|---:|---:|
| 4 个首屏文本请求 | **102,463 B** | **33,694 B** | **28,736 B** |
| 浏览器 transfer（含头） | 103,663 B | 34,894 B | 29,936 B |
| 仅 HTML | 18,710 B | 6,367 B | 4,948 B |
| 仅 main | 5,568 B | 2,295 B | 1,946 B |

`gayme:interactive` 后同一窗口又发起 7 个请求：gzip transfer **254,384 B**、Brotli **217,080 B**；窗口总计 11 个请求 / gzip **289,278 B**。这部分不阻塞首屏，不能和 34.9 KB 的关键首包相加冒充“首屏阻塞量”。

## 文件

- `measure-first-packet.mjs`：本地 gzip/br/identity 静态站 + Chromium Resource Timing 测量；输出 `raw/{mode}.json`
- `raw/gzip.json`：gzip 结果（第 1 次；第 2 次在 `raw/gzip-repeat.json`，两次逐文件字节一致）
- `raw/gzip-repeat.json`：gzip 第 2 次复测；`raw/gzip-repeat-check.txt` 为一致性断言输出
- `raw/br.json`：Brotli 结果
- `raw/identity.json`：无压缩对照
- `raw/online-head.txt`：12:43:26 CST 主站 `409 machine_cooldown`、`Retry-After: 620` 现场
- `summary.json`：按文件、首包、后置窗口汇总

## 复现

```bash
cd /home/user/gayme-v3470
MODE=gzip PLAYWRIGHT_BROWSERS_PATH=/opt/vm/preinstall/ms-playwright \
  node qa-results/first-packet-20261208/measure-first-packet.mjs
MODE=br PLAYWRIGHT_BROWSERS_PATH=/opt/vm/preinstall/ms-playwright \
  node qa-results/first-packet-20261208/measure-first-packet.mjs
MODE=identity PLAYWRIGHT_BROWSERS_PATH=/opt/vm/preinstall/ms-playwright \
  node qa-results/first-packet-20261208/measure-first-packet.mjs
```

## 注意

- 线上首页测量时仍 409 冷却，本轮是同一 HEAD 的本地静态站结果，不是线上边缘实测。
- 现网 nginx 只启用 gzip；Brotli 是构建期/未来 CDN 口径，不可当成当前线上值。
- transferSize 含本地 HTTP/1.1 响应头；body 字节是更稳定的比较口径。
