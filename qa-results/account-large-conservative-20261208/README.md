# 精确 6 MiB 大包：保守校验与 v3.5.57 包缓存

验证锁后保守校验、6 MiB 边界与 v3.5.57 本机包缓存在 **6,291,456 B** 大包上的正确性与附加耗时。

## 运行

```bash
# 本地同代码 Node + 临时 SQLite（当前期望 3.5.57）
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
EXPECTED_VERSION=3.5.57 \
GAYME_OUT=$PWD/qa-results/account-large-conservative-20261208/v357-local \
node qa-results/account-large-conservative-20261208/run.mjs

# 线上真实主站
BASE=https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech \
EXPECTED_VERSION=3.5.57 \
GAYME_OUT=$PWD/qa-results/account-large-conservative-20261208/v357-online \
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
node qa-results/account-large-conservative-20261208/run.mjs
```

## 用例

1. **baseline-6mib**：注册后首次上传 9 槽 × 200 条、精确 6291456 B 的包，云端无存档，应 `PUT=1 → rev1`。
2. **hash-noop-6mib**：云端已有同一份 6 MiB，本机同步锚点丢失；锁后 GET + 整包 sha256，应判定已同步，`PUT=0`、rev 不变。
3. **cache-hit-6mib**：hash-noop 一次上传内应命中基础包与指纹缓存（`payloadHit≥1`、`fingerprintHit≥1`）。
4. **incremental-6mib**：本机锚点 rev1、云端 rev1，同长度改一个字符保持 6 MiB；`GET + PUT → rev2`。
5. **unverified-6mib**：拦断 `GET /api/saves`；保守模式应在构建云端校验 payload 前返回 `unverified`，不发 PUT、不做 crypto sha256；本机 dirty 判定仍会跑一次。
6. **conflict-6mib**：云端 rev2、本机锚点丢失且内容不同；GET + 整包 sha256 后应进入冲突，不发 PUT。
7. **cache-invalidate-settings**：末尾改设置，`invalidations +1`、`dirtyGen` 不变，证明非存档键只失效缓存、不标脏上传。
8. **cache-invalidate-clear**：`Saves.clearAll() + onLocalCleared()` 后 `invalidations` 继续增加。

## 结果

### v3.5.57（14/14 PASS）

本地与线上均 **14/14 PASS**，`PUT=2`、`errors=[]`、临时账号 `DELETE 200`；缓存统计 `payloadHit=2 / payloadMiss=1 / fingerprintHit=1 / fingerprintMiss=1`。

| 场景 | 本地总耗时 / 网络 / SHA-256 | 线上总耗时 / 网络 / SHA-256 |
|---|---|---|
| baseline 6 MiB 首次上传 | 2074ms / GET 5.5ms + PUT 940ms / — | 4398ms / GET 604.3ms + PUT 2663.5ms / — |
| hash-noop 6 MiB | **852ms** / GET 50.7ms / 47.8ms | **1419ms** / GET 520.2ms / 41.2ms |
| incremental 6 MiB | 2347ms / GET 93.7ms + PUT 1014.6ms / — | 3287ms / GET 512.3ms + PUT 1563.9ms / — |
| unverified 6 MiB | 538ms / GET 15.2ms（人为 abort）/ — | 556ms / GET 9.3ms（人为 abort）/ — |
| conflict 6 MiB | 1113ms / GET 50.8ms / 53.3ms | 1415ms / GET 384.5ms / 51.2ms |

### v3.5.56 基线（11/11 PASS）

| 场景 | 本地总耗时 / 网络 / SHA-256 | 线上总耗时 / 网络 / SHA-256 |
|---|---|---|
| baseline 6 MiB 首次上传 | 2293ms / GET 6.7ms + PUT 974ms / — | 4662ms / GET 769.8ms + PUT 2612.2ms / — |
| hash-noop 6 MiB | 1528ms / GET 89.4ms / 57.9ms | 1986ms / GET 581.4ms / 48.5ms |
| incremental 6 MiB | 2479ms / GET 54.6ms + PUT 996.2ms / — | 3834ms / GET 539.6ms + PUT 1842.4ms / — |
| unverified 6 MiB | 533ms / GET 6.5ms（人为 abort）/ — | 623ms / GET 10.1ms（人为 abort）/ — |
| conflict 6 MiB | 1020ms / GET 51.2ms / 38.1ms | 1381ms / GET 351.1ms / 41.8ms |

总耗时口径：页面内点击上传 → 目标提示出现；包含 `Saves.exportData()`、`localFingerprint()`、DOM 重绘，不只是网络。

## 结论

- 6 MiB 精确边界仍可上传：9 槽 / 1800 条 / 6291456 B，rev1→rev2，服务端字节数不变。
- `hash-noop` 与 `conflict` 均 `PUT=0`，云端修订号不变；保守模式没有把“大包”变成静默覆盖。
- v3.5.57 缓存后 hash-noop：本地 1528→852ms（**-44%**），线上 1986→1419ms（**-29%**）。
- SHA-256 本身只有 38–53ms，不是大头；缓存命中后剩余时间主要在 GET/PUT 网络与页面重绘。正常增量上传的 PUT 仍是大头。
- baseline/incremental 的 PUT 有 100ms 级波动，不能把总耗时差全部归给缓存。

## 边界

- 6 MiB 为 9 槽 × 200 条重复文本，可压缩到约 18.4–18.7K 字符；不是高熵包。高熵配额路径见 `account-online-high-entropy-20261207/`。
- 6 MiB 是精确上限；在 6 MiB 包上再写一个原先不存在的设置键会让整包超出 6291456 B，服务端按设计返回 413。因此设置失效断言放在所有上传之后。
- Chromium 1169、390×844、本地 Node/SQLite 与线上 InstaBox 各一轮；不是多网络多次采样。
- 没有覆盖 Safari/iOS、private mode、低端安卓、真实弱网下的 6 MiB 自动重试退避。
