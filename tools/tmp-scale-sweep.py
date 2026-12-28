# 临时工具：把 css 里写死的 font-size 批量改为跟随 --ui-scale（装饰白名单除外），并输出基线清单
import re, json, sys

DECO = re.compile(r"icon|::after|::before|avatar|stamp|seal|glyph|logo|badge|postcard-stamp")

def rule_spans(txt):
    """返回 [(sel, body_start, body_end, media)]，body 为最内层花括号内区间"""
    out = []
    def walk(t, off, media=""):
        i = 0; buf = ""
        while i < len(t):
            c = t[i]
            if c == "{":
                j = i + 1; depth = 1
                while j < len(t) and depth > 0:
                    if t[j] == "{": depth += 1
                    elif t[j] == "}": depth -= 1
                    j += 1
                sel = " ".join(buf.split())
                bstart, bend = off + i + 1, off + j - 1
                if sel.startswith("@media"):
                    walk(t[j-(j-i-1):0] if False else t[i+1:j-1], bstart, sel)
                else:
                    out.append((sel, bstart, bend, media))
                buf = ""; i = j
            else:
                buf += c; i += 1
    walk(txt, 0)
    return out

def sweep(path):
    raw = open(path, encoding="utf-8").read()
    # 注释区间不参与替换（避免误改注释里的示例），但 span 计算基于 raw，故先记录注释区间
    comment_spans = [(m.start(), m.end()) for m in re.finditer(r"/\*.*?\*/", raw, flags=re.S)]
    rules = rule_spans(raw)
    edits = []   # (start, end, newtext)
    kept = []    # 白名单保留项
    for sel, bstart, bend, media in rules:
        body = raw[bstart:bend]
        for m in re.finditer(r"font-size\s*:\s*([^;]+);", body):
            val = m.group(1).strip()
            if "var(--ui-scale" in val or val.endswith("em") or val.endswith("%") or val.endswith("rem"):
                continue
            gstart, gend = bstart + m.start(), bstart + m.end()
            if any(cs <= gstart < ce for cs, ce in comment_spans):
                continue
            deco = DECO.search(sel)
            if deco:
                kept.append({"file": path, "selector": sel, "media": media, "value": val})
                continue
            edits.append((gstart, gend, f"font-size: calc({val} * var(--ui-scale, 1));"))
    for st, en, new in sorted(edits, reverse=True):
        raw = raw[:st] + new + raw[en:]
    open(path, "w", encoding="utf-8").write(raw)
    return len(edits), kept

total, kept_all = 0, []
for f in ["css/style.css", "css/games.css"]:
    n, k = sweep(f)
    total += n; kept_all += k
    print(f, "改写", n, "保留(装饰)", len(k))
json.dump(kept_all, open("tests/fixtures/ui-scale-baseline.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("合计改写", total, "基线保留", len(kept_all))
