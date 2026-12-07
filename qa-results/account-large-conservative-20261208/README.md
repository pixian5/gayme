# v3.5.56 精确 6 MiB 大包保守校验

验证 v3.5.56 锁后保守校验在 **6,291,456 B** 大包上的正确性与附加耗时。

## 运行

```bash
# 本地同代码 Node + 临时 SQLite
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
GAYME_OUT=$PWD/qa-results/account-large-conservative-20261208/local \
node qa-results/account-large-conservative-20261208/run.mjs

# 线上真实主站
BASE=https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech \
GAYME_OUT=$PWD/qa-results/account-large-conservative-20261208/online \
CHROME_PATH=/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome \
node qa-results/account-large-conservative-20261208/run.mjs
```

## 用例

1. **baseline-6mib**：注册后首次上传 9 槽 × 200 条、精确 6291456 B 的包，云端无存档，应 `PUT=1 → rev1`。
2. **hash-noop-6mib**：云端已有同一份 6 MiB，本机同步锚点丢失；锁后 GET + 整包 sha256，应判定已同步，`PUT=0`、rev 不变。
3. **incremental-6mib**：本机锚点 rev1、云端 rev1，同长度改一个字符保持 6 MiB；`GET + PUT → rev2`。
4. **unverified-6mib**：拦断 `GET /api/saves`；保守模式应在构建云端校验 payload 前返回 `unverified`，不发 PUT、不做 crypto sha256；本机 dirty 判定仍会跑一次。
5. **conflict-6mib**：云端 rev2、本机锚点丢失且内容不同；GET + 整包 sha256 后应进入冲突，不发 PUT。

## 结果

本地与线上均 **11/11 PASS**，`errors=[]`、`accountDeleted=true`、`DELETE 200`。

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
- `unverified` 在 533–623ms 内返回，没有做 6 MiB crypto sha256、没有发 PUT；这段时间里仍有一次本机 dirty 指纹/UI，但远小于完整 `synced` 路径的 1.5–2.0s。
- **SHA-256 本身只有 38–58ms，不是大头**；整步 1.0–2.0s 里主要是多次 6 MiB `exportData()` / `localFingerprint()` / DOM 重绘。正常增量上传的 PUT 仍是大头（本地约 1.0s、线上约 1.8–2.6s）。

## 边界

- 6 MiB 为 9 槽 × 200 条重复文本，可压缩到约 18.5K 字符；不是高熵包。高熵配额路径见 `account-online-high-entropy-20261207/`。
- Chromium 1169、390×844、本地 Node/SQLite 与线上 InstaBox 各一轮；不是多网络多次采样。
- 没有覆盖 Safari/iOS、private mode、低端安卓、真实弱网下的 6 MiB 自动重试退避。
