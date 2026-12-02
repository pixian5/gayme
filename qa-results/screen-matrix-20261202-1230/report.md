# 屏幕矩阵冒烟报告

- 生成时间：2026-12-02T04:31:31.881Z
- 测试站：https://8090-agqxoy6u363jxgfufg2onqxbm4.instabox.tech/
- 边界：**桌面 Chromium 视口矩阵，不是 iPhone/Android 真机；Android 模拟器结果另表。**

| 档位 | 视口 | 首屏 | 标题溢出 | 流程到 prologue_1 | 流程溢出 | 最大横向越界 | 控制台错误 | 结果 |
|---|---|---:|---:|---|---:|---:|---:|---|
| iPhone SE 竖屏 | 375x667 | 4201ms | 0px | prologue_1 | 0px | 0px | 0 | **PASS** |
| iPhone 14 竖屏 | 390x844 | 4070ms | 0px | prologue_1 | 0px | 0px | 0 | **PASS** |
| iPhone Pro Max 竖屏 | 430x932 | 4056ms | 0px | prologue_1 | 0px | 0px | 0 | **PASS** |
| iPad 竖屏 | 768x1024 | 5386ms | 0px | prologue_1 | 0px | 0px | 0 | **PASS** |
| iPhone 横屏 | 844x390 | 3929ms | 0px | prologue_1 | 0px | 0px | 0 | **PASS** |

合计：5/5 PASS。截图目录：`qa-results/screen-matrix-20261202-1230/screenshots`。

## 说明

- 每档新建独立 context，避免 localStorage 串档；标题页与 prologue_1 各一张截图。
- 横向溢出只算文档 `scrollWidth - clientWidth` 与 `#game` 内可见元素的最大左右越界；纵向滚动不算。
- 控制台错误排除 Playwright 的 `Navigated away from page` 噪声。
- 这组结果不能替代物理 iPhone/Android 真机；真机脚本见 `scripts/ios-acceptance.sh` 与 `scripts/android-acceptance.sh`。
