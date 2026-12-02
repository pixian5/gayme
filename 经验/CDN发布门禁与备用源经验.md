# CDN 发布门禁与备用源经验（v3.4.87）

## 固定 commit，不用 tag

- jsDelivr 的 `@v3.4.86` 是可变 tag；移动 tag 后 CDN 可能继续给旧 chunk，而 manifest 看起来已经升级。
- 生产地址必须写 `@<7-40位commit>`；`check_cdn_release.py` 直接拒绝 tag/分支名。
- tag 只作人读发布标记，不参与资产 URL。

## “chunk 变了但 commit 没变”必须硬失败

- 只比较版本号不够：版本号先 bump，chunk 可能还是旧的。
- 有效校验是三方对齐：
  1. manifest 的 assetBase commit；
  2. 工作区 chunk 与 `git show <commit>:<file>` 逐字节一致；
  3. 与上次发布记录的 bundleHash 对比：变了但 commit 没变 → 失败。
- 记录文件 `js/cdn-release.json` 要随发布更新；不要把记录更新成“当前工作区”而不看 commit。

## 部署后检查要抓真实首页

- 只看 `/VERSION` 不能发现“manifest 已换、首页仍指旧 commit”。
- 抓首页里的 `app.chunk0.js` URL，解析 `@commit`，与 manifest 比；失败必须在“部署成功”之前退出。
- 检查逻辑独立成 `tools/check_deploy_cds.sh`，既能被 deploy 调用，也能单独对线上复跑。

## 门禁本身要有负例

- 只跑“正常通过”不够：门禁代码退化成永远返回 0 时，发布照样绿灯。
- 最少四类发布负例：tag、chunk 改但 commit 不变、commit 不存在、正常通过。
- 最少三类部署负例：首页缺 chunk0、chunk0 与 manifest commit 不一致、manifest 无固定 commit。
- 负例要塞进 `npm test`；若测试总数是硬约束，就嵌进既有用例，不新增顶层 `test()`。
- 负例夹具用临时 git 仓库，不依赖线上 CDN 或真实历史，才能离线稳定复现。

## 探测只告警，不阻断

- jsDelivr 边缘会偶发 HEAD 超时：本轮 18 次中 1 次，GET 正常。
- 可达性探测适合发现“整体不可达”，不适合做单次超时阻断；接入 verify 时只警告。
- 真正阻断的是引用一致性（本地/首页/manifest），不是网络抖动。
- HEAD 超时降级 GET 重试并标记 `degraded`，比直接记失败更接近真实可用性；超时阈值 8s，避免 12s 把告警拖长。
- 探测结果落 `qa-results/cdn-probe-*.json`，保留 7 天；`latest` 不清理，便于 verify 直接读。

## 冷启回退先看 age/x-cache，不要先怪 CDN

- 记录每个资源的 `age / x-cache / cf-cache-status / via`；`age` 很大且 `x-cache=HIT` 时，边缘已命中，不能再解释成「新 commit 冷缓存」。
- 同一 CDN 边缘 IP 下，本机直连 P95 **3039ms**、VM 出口 P95 **4721/7018ms**，差异在本地出口/链路，不在 CDN。
- 冷启脚本里浏览器上下文与 Node 变量不能混用：`page.evaluate` 内引用 Node 的 `Map` 会抛错，`catch(()=>[])` 会把资源明细吞成空数组；先 `evaluate` 取基础字段，再在 Node 侧合并响应头。
- 单次 HTML 60s 超时也要保留原始错误，不能只报 P95；有效样本不足 5 次时不能宣布通过。

## 备用源要看真实冷启，不要看“能打开”

- GitHub Pages 能 200，但本轮 4G 冷启 P95 **21,542ms**，脚本下载中位 8,757ms；比 jsDelivr 慢一个量级。
- “能打开”不等于“可兜底”；备用源必须用同一 `cold-connection.mjs`、同一 4G/禁缓存/禁 SW 口径测 P95。
- 手动切换要发布完整站点副本（index/js/css/fonts/icons/assets），只发 chunk 会 404。
- 回滚要删除临时目录并确认 404，同时确认默认首页仍指原固定 commit。

## 发布记录建议

- 每次发布记录：version、assetBase commit、4 个 JS 的 bundleHash、时间。
- 不要记录 tag；不要用“上次 tag”推断 commit。
- 下次发布前先跑 `check_cdn_release.py`，失败先修 manifest/commit 对齐，再谈性能。
