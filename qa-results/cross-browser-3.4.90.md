# 跨浏览器 story 冷启 3.4.90

- 目标：https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/
- 环境：VM；每家 5 次；flow=story；throttle=none
- 结果：3/3 齐全

| 浏览器 | P50 | P95 | 失败资源 | pageerror | 结果文件 |
|---|---:|---:|---:|---:|---|
| chromium | 1476ms | 1639ms | 0 | 0 | qa-results/cold-connection-3.4.90-xb-chromium.json |
| firefox | 1372ms | 1389ms | 5 | 0 | qa-results/cold-connection-3.4.90-xb-firefox.json |
| webkit | 1723ms | 1787ms | 0 | 0 | qa-results/cold-connection-3.4.90-xb-webkit.json |

> 缺一家即失败；不允许用 Chromium 代替 Firefox/WebKit。
