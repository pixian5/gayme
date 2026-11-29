#!/bin/bash
# 打包 itch.io 分发 zip（v3.4.1）：只含运行所需文件，剔除工程目录
# 用法：bash tools/pack-itch.sh [输出目录，默认 dist/]
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-dist}"
VER=$(cat VERSION)
mkdir -p "$OUT"
ZIP="$OUT/sakura-letters-v$VER-itch.zip"
rm -f "$ZIP"
zip -r -q "$ZIP" \
  index.html manifest.webmanifest sw.js favicon.svg \
  LICENSE NOTICE.md PRIVACY.md \
  css js fonts icons assets audio \
  -x "*.DS_Store"
echo "打包完成: $ZIP ($(du -h "$ZIP" | cut -f1))"
echo "itch.io 上传建议：HTML5 嵌入模式，viewport 1280x800，勾选 mobile friendly；"
echo "页面文案与封面/截图：见 dist/itch/copy.md（图片由 tools/make-itch-assets.mjs 生成）。"
