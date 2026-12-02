#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成 PWA 安装所需的本地图标与 iOS 启动图。

不依赖任何外部美术接口：以仓库现有 icon-maskable-512.png 为唯一图形源，
用 Pillow 做缩放、圆角与渐变底，保证离线可复现。
- icons/icon-maskable-192.png：manifest 的 192 maskable
- icons/apple-touch-icon-180.png：iOS 主屏图标
- icons/splash-*.png：iOS apple-touch-startup-image，覆盖常见 iPhone/iPad 竖横屏

运行：python3 tools/gen_pwa_assets.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ICONS = ROOT / "icons"
SRC = ICONS / "icon-maskable-512.png"

# (文件名, 宽, 高, CSS 宽, CSS 高, DPR, orientation)
SPLASH = [
    ("splash-1290x2796.png", 1290, 2796, 430, 932, 3, "portrait"),
    ("splash-2796x1290.png", 2796, 1290, 932, 430, 3, "landscape"),
    ("splash-1179x2556.png", 1179, 2556, 393, 852, 3, "portrait"),
    ("splash-2556x1179.png", 2556, 1179, 852, 393, 3, "landscape"),
    ("splash-1170x2532.png", 1170, 2532, 390, 844, 3, "portrait"),
    ("splash-2532x1170.png", 2532, 1170, 844, 390, 3, "landscape"),
    ("splash-1284x2778.png", 1284, 2778, 428, 926, 3, "portrait"),
    ("splash-2778x1284.png", 2778, 1284, 926, 428, 3, "landscape"),
    ("splash-1125x2436.png", 1125, 2436, 375, 812, 3, "portrait"),
    ("splash-2436x1125.png", 2436, 1125, 812, 375, 3, "landscape"),
    ("splash-1242x2688.png", 1242, 2688, 414, 896, 3, "portrait"),
    ("splash-2688x1242.png", 2688, 1242, 896, 414, 3, "landscape"),
    ("splash-828x1792.png", 828, 1792, 414, 896, 2, "portrait"),
    ("splash-1792x828.png", 1792, 828, 896, 414, 2, "landscape"),
    ("splash-750x1334.png", 750, 1334, 375, 667, 2, "portrait"),
    ("splash-1334x750.png", 1334, 750, 667, 375, 2, "landscape"),
    ("splash-2048x2732.png", 2048, 2732, 1024, 1366, 2, "portrait"),
    ("splash-2732x2048.png", 2732, 2048, 1366, 1024, 2, "landscape"),
    ("splash-1668x2388.png", 1668, 2388, 834, 1194, 2, "portrait"),
    ("splash-2388x1668.png", 2388, 1668, 1194, 834, 2, "landscape"),
    ("splash-1620x2160.png", 1620, 2160, 810, 1080, 2, "portrait"),
    ("splash-2160x1620.png", 2160, 1620, 1080, 810, 2, "landscape"),
    ("splash-1536x2048.png", 1536, 2048, 768, 1024, 2, "portrait"),
    ("splash-2048x1536.png", 2048, 1536, 1024, 768, 2, "landscape"),
]

BG_TOP = (74, 52, 88)
BG_BOTTOM = (26, 20, 40)
PINK = (255, 184, 200)
SOFT = (255, 216, 228)


def font(size, bold=False):
    candidates = [
        "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc" if bold
        else "/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc",
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
    ]
    for path in candidates:
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default()


def gradient(width, height):
    img = Image.new("RGB", (width, height), BG_BOTTOM)
    top = BG_TOP
    bottom = BG_BOTTOM
    # 纵向渐变 + 左上柔光，避免纯色启动图显得像白屏/坏图
    for y in range(height):
        t = y / max(1, height - 1)
        r = round(top[0] * (1 - t) + bottom[0] * t)
        g = round(top[1] * (1 - t) + bottom[1] * t)
        b = round(top[2] * (1 - t) + bottom[2] * t)
        ImageDraw.Draw(img).line([(0, y), (width, y)], fill=(r, g, b))
    glow = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    radius = int(min(width, height) * 0.62)
    cx, cy = int(width * 0.22), int(height * 0.18)
    gd.ellipse((cx - radius, cy - radius, cx + radius, cy + radius),
               fill=(255, 190, 215, 38))
    glow = glow.filter(ImageFilter.GaussianBlur(max(24, radius // 5)))
    return Image.alpha_composite(img.convert("RGBA"), glow)


def rounded_icon(size):
    im = Image.open(SRC).convert("RGBA")
    im = im.resize((size, size), Image.Resampling.LANCZOS)
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1),
                                            radius=int(size * 0.22), fill=255)
    shadow = Image.new("RGBA", (size * 2, size * 2), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((size * 0.28, size * 0.3, size * 1.72, size * 1.74),
                         radius=int(size * 0.24), fill=(0, 0, 0, 110))
    shadow = shadow.filter(ImageFilter.GaussianBlur(int(size * 0.10)))
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    return out, shadow


def make_splash(width, height, label):
    img = gradient(width, height)
    # 横屏时缩小主视觉，竖屏保持居中偏上
    short = min(width, height)
    icon_size = int(short * (0.20 if width >= height else 0.24))
    icon, shadow = rounded_icon(icon_size)
    x = (width - icon_size) // 2
    y = int(height * (0.36 if width >= height else 0.32))
    shadow_layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    shadow_layer.alpha_composite(shadow, (x - icon_size // 2, y - icon_size // 2))
    img = Image.alpha_composite(img, shadow_layer)
    img.alpha_composite(icon, (x, y))

    d = ImageDraw.Draw(img)
    title_font = font(max(28, int(short * 0.045)), bold=True)
    latin_font = font(max(14, int(short * 0.016)))
    title = "樱时信笺"
    tw = d.textlength(title, font=title_font)
    ty = y + icon_size + int(short * 0.035)
    d.text(((width - tw) / 2, ty), title, font=title_font, fill=(255, 240, 246))
    latin = "S A K U R A   L E T T E R S"
    lw = d.textlength(latin, font=latin_font)
    d.text(((width - lw) / 2, ty + int(short * 0.055)), latin,
           font=latin_font, fill=(*PINK, 225))
    # 底部一条极细的粉色线，给启动图一个收束
    line_w = int(short * 0.16)
    ly = int(height * 0.90)
    d.rounded_rectangle(((width - line_w) // 2, ly, (width + line_w) // 2, ly + 2),
                        radius=1, fill=(*SOFT, 120))
    return img.convert("RGB")


def main():
    if not SRC.exists():
        raise SystemExit(f"缺少图形源：{SRC}")
    base = Image.open(SRC).convert("RGBA")
    base.resize((192, 192), Image.Resampling.LANCZOS).save(
        ICONS / "icon-maskable-192.png", optimize=True)
    # iOS 主屏图标不需要透明，垫深紫底避免透明区域在系统圆角下变黑
    apple = Image.new("RGB", (180, 180), BG_BOTTOM)
    apple.paste(base.resize((180, 180), Image.Resampling.LANCZOS).convert("RGB"), (0, 0))
    apple.save(ICONS / "apple-touch-icon-180.png", optimize=True)
    for name, w, h, *_ in SPLASH:
        make_splash(w, h, name).save(ICONS / name, optimize=True, compress_level=9)
    print(f"PWA_ASSETS ok：maskable-192 1、apple-touch-180 1、splash {len(SPLASH)}")


if __name__ == "__main__":
    main()
