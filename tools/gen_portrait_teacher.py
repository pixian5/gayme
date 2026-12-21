#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""班主任立绘生成（智谱 cogview-3-flash，纯白底）。

为什么要有这张：序章 prologue_10 与两条每日公告（common_day3_morning /
common_day4_morning）里班主任开口说话，但 PORTRAITS 没有她的素材，
玩家看到「班主任：……」却是一片空白立绘位。

只做生成与落盘，抠图/去水印/缩放由 tools/post_portrait.py 负责。
Key 从 ~/.config/oneknife999/zhipu.env 读取，值不落库。
"""
import json, os, sys, time, urllib.request, pathlib

ENV = pathlib.Path.home() / ".config/oneknife999/zhipu.env"
OUT = pathlib.Path(__file__).resolve().parent.parent / "art-source/teacher"
API = "https://open.bigmodel.cn/api/paas/v4/images/generations"

# 空间描述尽量具体：cogview-3-flash 对「半身/全身」不敏感，只能把脚、留白写进描述里
PROMPT = (
    "日系轻小说插画，赛璐璐上色叠加柔和半厚涂，纯白色背景，单人立绘。"
    "构图：完整身形入画，人物占画面高度约九成，头顶接近画面上沿、鞋子接近画面下沿。"
    "人物：约三十岁的女教师，温和而略带严肃的神情，深棕色长发在脑后用发夹盘成低发髻，"
    "几缕碎发垂在耳侧，细金属框眼镜；穿深橄榄灰西装外套，内搭米白色衬衫；"
    "深灰色及踝长裙，黑色平底皮鞋；站姿自然，双手在身前轻轻交叠，身体正对镜头。"
    "色调偏暖灰橄榄，柔和左上方光线。画面中不要任何文字、印章、水印、边框。"
)


def load_key():
    for line in ENV.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line.startswith("GLM_API_KEY"):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
    raise SystemExit("zhipu.env 里没有 GLM_API_KEY")


def gen(key, tag, prompt=PROMPT):
    body = json.dumps({
        "model": "cogview-3-flash",
        "prompt": prompt,
        "size": "864x1152",   # 竖版 3:4，足够抠图后放到 1536 高
        "image_url": None,
    }).encode()
    req = urllib.request.Request(API, data=body, headers={
        "Authorization": "Bearer " + key, "Content-Type": "application/json"})
    for attempt in range(1, 5):
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                data = json.loads(r.read().decode())
            url = data["data"][0]["url"]
            raw = urllib.request.urlopen(url, timeout=180).read()
            p = OUT / f"teacher_{tag}.png"
            p.write_bytes(raw)
            print(f"[ok] {p.name} {len(raw)/1024:.0f}KB")
            return p
        except urllib.error.HTTPError as e:
            msg = e.read().decode()[:200]
            print(f"[warn] {tag} attempt{attempt} http {e.code} {msg}")
            if e.code == 429:
                time.sleep(35)
            else:
                time.sleep(8)
        except Exception as e:  # noqa: BLE001
            print(f"[warn] {tag} attempt{attempt} {type(e).__name__}: {e}")
            time.sleep(8)
    print(f"[fail] {tag}")
    return None


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    key = load_key()
    tags = sys.argv[1:] or ["v1"]
    for i, t in enumerate(tags):
        if i:
            time.sleep(18)   # 连续请求会 429
        gen(key, t)
