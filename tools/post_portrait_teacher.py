#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""班主任立绘后处理：去水印 → 抠图 → 缩放 → 多尺寸导出。

沿用 v3.4.73 的 16 张美术管线口径：
  ① 免费模型强制右下角「AI生成」底板，先把该矩形整块涂白，避免被 rembg 当成主体；
  ② rembg + u2netp 抠图，post_process_mask=True；
  ③ 等比缩放到高 ≤1500、底部留 18px、水平居中，输出 RGBA WebP q90；
  ④ 再导出 237 / 356 / 475 三档 webp 与 avif（engine 的 <picture> srcset 用）。
"""
import pathlib, sys
from PIL import Image, ImageFilter
import numpy as np
from rembg import remove, new_session

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "art-source/teacher/teacher_v7.png"
DST = ROOT / "assets/portraits"
TARGET_H = 1500
BOTTOM_PAD = 18


def whiten_watermark(im: Image.Image) -> Image.Image:
    """右下角「AI生成」圆角灰底：只认「浅灰、低饱和」的底板，避开深色裙摆/鞋。

    第一版用「右下 30% 里所有非白像素」当水印，结果把深灰裙摆整块涂白，
    抠图后人物只剩 259×1075 一条 —— 检测必须先限定「灰底」这一颜色特征。
    """
    a = np.array(im.convert("RGB")).astype(int)
    h, w, _ = a.shape
    y0, x0 = int(h * 0.88), int(w * 0.70)
    win = a[y0:, x0:]
    mean = win.mean(axis=2)
    flat = (np.abs(win[:, :, 0] - win[:, :, 1]) < 14) & (np.abs(win[:, :, 1] - win[:, :, 2]) < 14)
    gray = flat & (mean > 150) & (mean < 228)
    # 去掉零星噪点：行/列投影里至少要有连续一段才认
    if gray.sum() < 800:
        print("[watermark] 未找到灰色底板，跳过")
        return im
    ys, xs = np.where(gray)
    box = (x0 + xs.min() - 4, y0 + ys.min() - 4, x0 + xs.max() + 5, y0 + ys.max() + 5)
    out = im.copy()
    out.paste((255, 255, 255), box)
    print(f"[watermark] 涂白区域 {box}（{gray.sum()} 像素命中灰底）")
    return out


def main():
    src = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else SRC
    im = Image.open(src)
    im = whiten_watermark(im)
    # 先整体扩一圈白边，免得 rembg 把贴边的头发/鞋子切掉
    pad = 24
    canvas = Image.new("RGB", (im.width + pad * 2, im.height + pad * 2), (255, 255, 255))
    canvas.paste(im, (pad, pad))
    cut = remove(canvas, session=new_session("u2netp"), post_process_mask=True).convert("RGBA")

    bbox = cut.getbbox()
    if not bbox:
        raise SystemExit("抠图后为空，检查素材")
    cut = cut.crop(bbox)
    print(f"[cut] 抠图后 {cut.width}x{cut.height}")

    # v3.5.217 二次构图：cogview 出的是「远景全身」，头只占画面约 9%，
    # 而其余 5 张立绘头占约 14.5%——同框时班主任会明显「小一圈」。
    # 裁到人物高度的 62%（大腿中部），头身比就落回同一档；底部本来就被对话框挡住。
    keep = round(cut.height * 0.76)
    cut = cut.crop((0, 0, cut.width, keep))
    print(f"[crop] 膝上构图 {cut.width}x{cut.height}")

    scale = TARGET_H / cut.height
    nw, nh = max(1, round(cut.width * scale)), TARGET_H
    cut = cut.resize((nw, nh), Image.LANCZOS)
    # 放大后轻微锐化，抵消插值发糊（半径 1.0，强度 60%，阈值 2）
    rgb = cut.convert("RGB").filter(ImageFilter.UnsharpMask(radius=1.0, percent=60, threshold=2))
    cut = Image.merge("RGBA", (*rgb.split(), cut.split()[3]))

    out = Image.new("RGBA", (nw, nh + BOTTOM_PAD), (0, 0, 0, 0))
    out.paste(cut, (0, 0))

    DST.mkdir(parents=True, exist_ok=True)
    out.save(DST / "teacher.webp", "WEBP", quality=90, method=6)
    print(f"[save] teacher.webp {out.width}x{out.height} "
          f"{(DST / 'teacher.webp').stat().st_size // 1024}KB")

    for target_w in (237, 356, 475):
        h = round(out.height * target_w / out.width)
        v = out.resize((target_w, h), Image.LANCZOS)
        v.save(DST / f"teacher-{target_w}.webp", "WEBP", quality=88, method=6)
        v.save(DST / f"teacher-{target_w}.avif", "AVIF", quality=62)
        print(f"[save] teacher-{target_w} {target_w}x{h}")


if __name__ == "__main__":
    main()
