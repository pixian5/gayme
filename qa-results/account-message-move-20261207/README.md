# 账号面板提示上移回归（v3.5.43）

- 日期：2026-12-07 12:47-12:52 CST
- 目标：上传/恢复结果提示 `.acct-message` 从账号卡片最底部（注销区之后）移到「云存档」操作按钮下方，390×844 首屏可见。
- 改动：`js/account.js` 已登录面板；提示补 `role="status"` / `aria-live="polite"`。
- 回归：`tests/browser/account.e2e.mjs` 改为 390×844 手机视口，上传后断言提示 `boundingBox` 完整落在视口内。

## 结果

- 旧版 `80b4095`：同一断言失败，提示 `y=1639.78`、高 37，首屏 844 内不可见。见 `old-position-fail.txt`。
- v3.5.43：`test:account:e2e` 1/1 PASS，提示完整在首屏内。见 `new-position-pass.txt`。
- 弱网离线失败复跑：4/4 PASS，提示 `y=524-561 / 视口 844`，rev 不变、本机槽不丢。见 `../cloud-weaknet-20261207/result.json`。
- 截图：`01-offline-message-visible.png`，提示紧贴“上传到云端 / 从云端恢复”按钮组下方。

## 边界

- 登录/注册/找回码页的提示仍在表单底部；本轮只挪已登录账号面板的上传/恢复状态提示。
- 截图来自 Chromium 390×844 近似视口，不是真机 Safari/微信内置浏览器。
