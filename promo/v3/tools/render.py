"""Render the V3 trailer from captured screenshots + the complete rulebook text.

Usage:
  node promo/v3/tools/capture.js
  python promo/v3/tools/render.py
"""
from __future__ import annotations

import json
import math
import shutil
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[3]
V3 = ROOT / "promo" / "v3"
ASSETS = V3 / "assets"
BUILD = V3 / "build"
OUT = ROOT / "promo" / "战斗序列-战线-宣传片V3.mp4"
COVER = ROOT / "promo" / "战斗序列-战线-宣传片V3-封面.jpg"
FFMPEG = Path(r"D:\FormatFactory\ffmpeg.exe")

W, H = 1920, 1080
M = 92
BG = (12, 16, 14)
PANEL = (16, 22, 19)
INK = (238, 232, 218)
DIM = (170, 180, 168)
MUTED = (112, 125, 113)
BRASS = (207, 165, 86)
BRASS2 = (240, 211, 148)
RED = (232, 93, 84)
BLUE = (128, 195, 226)
GREEN = (139, 205, 151)

FONT_TITLE = Path("C:/Windows/Fonts/msyhbd.ttc")
FONT_BODY = Path("C:/Windows/Fonts/msyh.ttc")
FONT_MONO = Path("C:/Windows/Fonts/consolab.ttf")
FONT_GAME = ROOT / "fonts" / "minbao-1939.ttf"


def font(size: int, kind: str = "body"):
    if kind == "title" and FONT_GAME.exists():
        return ImageFont.truetype(str(FONT_GAME), size)
    if kind == "mono":
        return ImageFont.truetype(str(FONT_MONO), size)
    if kind == "title":
        return ImageFont.truetype(str(FONT_TITLE), size)
    return ImageFont.truetype(str(FONT_BODY), size)


def text_w(draw, text, f):
    return draw.textlength(text, font=f)


def wrap(draw, text, f, width):
    out = []
    for para in str(text).split("\n"):
        para = para.rstrip()
        if not para:
            out.append("")
            continue
        line = ""
        for ch in para:
            if text_w(draw, line + ch, f) > width and line:
                out.append(line)
                line = ch
            else:
                line += ch
        if line:
            out.append(line)
    return out


def bg_image(name):
    if not name:
        return None
    p = ASSETS / name
    return Image.open(p).convert("RGB") if p.exists() else None


def cover_paste(canvas, img):
    if not img:
        return
    img = ImageOps.fit(img, (W, H), method=Image.Resampling.LANCZOS)
    img = ImageEnhance.Brightness(img).enhance(0.46)
    img = ImageEnhance.Color(img).enhance(0.72)
    canvas.paste(img, (0, 0))


def draw_chrome(draw, kicker, chapter, page):
    draw.rectangle([0, 0, W, 8], fill=BRASS)
    draw.text((M, 42), "ORDER OF BATTLE: FRONTLINES", font=font(22, "mono"), fill=BRASS)
    draw.text((W - M - 190, 42), "beta1.0", font=font(22, "mono"), fill=BRASS2)
    draw.line([M, 78, W - M, 78], fill=(74, 84, 70), width=1)
    draw.text((M, 96), kicker, font=font(24), fill=DIM)
    if chapter:
        draw.text((W - M - text_w(draw, chapter, font(22, "mono")), 98), chapter, font=font(22, "mono"), fill=MUTED)
    if page:
        draw.text((W - M - text_w(draw, page, font(20, "mono")), H - 52), page, font=font(20, "mono"), fill=MUTED)


def draw_title_block(draw, title, subtitle, color=BRASS2):
    draw.text((M, 158), title, font=font(58, "title"), fill=color)
    if subtitle:
        draw.text((M, 232), subtitle, font=font(27), fill=DIM)
    draw.line([M, 278, M + 138, 278], fill=BRASS, width=4)


def draw_body(draw, lines, x, y, max_lines=None, f=None, fill=INK, leading=15):
    f = f or font(29)
    step = f.size + leading
    for i, line in enumerate(lines[:max_lines] if max_lines else lines):
        draw.text((x, y + i * step), line, font=f, fill=fill)
    return y + min(len(lines), max_lines or len(lines)) * step


def add_scene(scenes, **kw):
    scenes.append(kw)


def build_scenes():
    data = json.loads((BUILD / "rulebook.json").read_text(encoding="utf-8"))
    meta = data["meta"]
    rules = data["rules"]
    scenes = []

    add_scene(scenes, kind="intro", title="战斗序列：战线", subtitle="ORDER OF BATTLE: FRONTLINES",
              kicker="V3 完整规则导览 · 1939—1945", body=[
                  "十大阵营 · 六十张特色牌库 · 三十二项词条 · 十四场历史战役",
                  "纯前端、零依赖、可离线运行的二战阵营卡牌策略游戏。",
                  "本片按游戏内规则手册逐页呈现全部文本，并辅以实机界面与战役档案。"
              ], image="menu.png", duration=7.5, accent=BRASS)

    ui_slides = [
        ("menu.png", "阵营选择 · 战区简报室", "十国阵营卡、实时总部档案、牌库阅览、语言与版本信息。"),
        ("campaign.png", "历史战役 · 作战档案室", "独立页面选择战役，背景随扮演阵营切换，右栏展示完整作战档案。"),
        ("gameplay.png", "六列战线 · 实机对局", "前线 / 预备线 / 总部线 / 海军线；单位词条、装弹与整线陷阱一览。"),
        ("campaign-detail.png", "战役目标 · 独立胜利条件", "每场战役拥有预设战场、主目标、额外功勋目标与作战时限。"),
        ("mobile-menu.png", "手机竖屏 · 主菜单", "竖屏单列阵营卡、牌库入口与开战按钮，适配 390×844。"),
        ("mobile-game.png", "手机竖屏 · 对局", "中央沙盘、左战术滑轨、底部手牌托盘与档案抽屉。"),
    ]
    for img, title, desc in ui_slides:
        add_scene(scenes, kind="ui", title=title, subtitle="界面与操作", kicker="GAME INTERFACE",
                  body=[desc], image=img, duration=4.6, accent=BLUE)

    for f in meta["factions"]:
        r = f["rifle"]
        stat = f'{r["cost"]}F · {r["atk"]}/{r["def"]}/{r["fuel"]}'
        body = [
            f'{f["code"]} · {f["country"]} · {"轴心国" if f["bloc"] == "axis" else "同盟国"}',
            f'风格：{f["style"]}',
            f'阵营特性 · {f["passive"]["name"]}：{f["passive"]["desc"]}',
            f'0F 初始步兵 · {r["name"]}（{stat}）',
        ]
        body += [f'研发：{x["pCost"]}P · {x["name"]}' for x in f["research"]]
        png = ROOT / "assets/bg" / (f["id"] + ".png")
        img = f'../assets/bg/{f["id"]}.png' if png.exists() else f'../assets/bg/{f["id"]}.jpg'
        add_scene(scenes, kind="faction", title=f'{f["name"]} · {f["code"]}',
                  subtitle=f'{f["country"]} / {f["style"]}', kicker="TEN FACTIONS",
                  body=body, image=img, duration=4.8, accent=BRASS)

    for r in rules:
        f = font(27)
        probe = ImageDraw.Draw(Image.new("RGB", (10, 10)))
        lines = wrap(probe, r["text"], f, 1000)
        page_lines = 18
        pages = [lines[i:i + page_lines] for i in range(0, len(lines), page_lines)] or [[""]]
        for i, page in enumerate(pages, 1):
            add_scene(scenes, kind="rule", title=f'规则手册 · {r["title"]}',
                      subtitle=("全部文本逐页呈现" if len(pages) == 1 else f"全部文本逐页呈现 · 第 {i}/{len(pages)} 页"),
                      kicker="COMPLETE RULEBOOK", body=page, image=f'rules-{r["id"]}.png',
                      duration=max(6.0, min(12.0, 5.0 + len("".join(page)) / 120.0)),
                      accent=BRASS, page=f"{i} / {len(pages)}")

    group_cn = {"unit": "单位词条", "status": "状态词条", "skill": "技能词条"}
    for k in meta["keywords"]:
        add_scene(scenes, kind="keyword", title=f'【{k["name"]}】', subtitle=group_cn.get(k["group"], "词条"),
                  kicker="KEYWORDS · 32", body=[k["desc"]], image="board.png", duration=4.2,
                  accent=GREEN)

    for t in meta["traps"]:
        add_scene(scenes, kind="trap", title=f'陷阱 · {t["name"]}', subtitle="整线触发 · 对敌方隐藏",
                  kicker="TRAPS · 5", body=[t["desc"], "由工程兵部署在我方前线，任意一格触发后其余陷阱全部失效。"],
                  image="gameplay.png", duration=4.6, accent=RED)

    for c in meta["campaigns"]:
        pf = next((x for x in meta["factions"] if x["id"] == c["playerFaction"]), None)
        ef = next((x for x in meta["factions"] if x["id"] == c["enemyFaction"]), None)
        body = [c["desc"], f'作战简报：{c["brief"]}']
        body += [f'主目标：{x}' for x in c["objectives"]]
        body += [f'功勋：{x}' for x in c["bonus"]]
        body.append(f'时限：第 {c["maxTurns"]} 个己方回合前')
        if pf and ef:
            body.append(f'{pf["name"]}（你）对阵 {ef["name"]}（敌军）')
        png = ROOT / "assets/bg" / (c["playerFaction"] + ".png")
        img = "campaign-detail.png" if c["id"] == "winter_war" else (f'../assets/bg/{c["playerFaction"]}.png' if png.exists() else f'../assets/bg/{c["playerFaction"]}.jpg')
        add_scene(scenes, kind="campaign", title=c["title"], subtitle=f'{c["era"]} · {c["subtitle"]}',
                  kicker="HISTORICAL OPERATIONS · 14", body=body, image=img, duration=4.2, accent=BRASS)

    add_scene(scenes, kind="outro", title="战斗序列：战线", subtitle="选择阵营，部署单位，摧毁敌方总部。",
              kicker="ORDER OF BATTLE: FRONTLINES · beta1.0",
              body=["纯前端 · 零依赖 · 可离线运行 · 十阵营 · 14 场历史战役",
                    "独立设计者 Viscount", "感谢观看"],
              image="menu-zh-tw.png", duration=6.5, accent=BRASS)
    return scenes


def render_scene(scene, index):
    canvas = Image.new("RGB", (W, H), BG)
    img = bg_image(scene.get("image"))
    cover_paste(canvas, img)
    overlay = Image.new("RGBA", (W, H), (8, 12, 10, 138))
    canvas = Image.alpha_composite(canvas.convert("RGBA"), overlay).convert("RGB")
    draw = ImageDraw.Draw(canvas)
    # 细微网格纹理
    for y in range(120, H, 46):
        draw.line([0, y, W, y], fill=(24, 30, 25), width=1)
    for x in range(0, W, 46):
        draw.line([x, 120, x, H], fill=(22, 28, 23), width=1)
    draw_chrome(draw, scene.get("kicker", ""), "V3", scene.get("page", ""))
    kind = scene["kind"]
    accent = scene.get("accent", BRASS)

    if kind in ("intro", "outro"):
        draw_title_block(draw, scene["title"], scene["subtitle"], accent)
        body_top = 360
        draw.rectangle([M, body_top - 28, W - M, H - 150], fill=(12, 17, 14, 220))
        lines = wrap(draw, "\n".join(scene["body"]), font(31), 1600)
        draw_body(draw, lines, M + 28, body_top, max_lines=10, f=font(31), fill=INK, leading=18)
        draw.text((W - M - 250, H - 112), "V3 · beta1.0", font=font(22, "mono"), fill=BRASS)
        return canvas

    draw_title_block(draw, scene["title"], scene.get("subtitle", ""), accent)
    body_font = font(27) if kind == "rule" else font(29)
    body_w = 1000
    body_lines = scene["body"]
    if kind == "rule":
        rendered = [line for line in body_lines]
    else:
        rendered = wrap(draw, "\n".join(body_lines), body_font, body_w)

    # 左文右图版式；关键词与陷阱使用居中大卡
    if kind in ("rule", "ui", "faction", "campaign"):
        draw.rectangle([M - 18, 312, M + 1060, H - 86], fill=(10, 15, 12, 214))
        draw.line([M - 18, 312, M - 18, H - 86], fill=accent, width=4)
        max_lines = 18 if kind == "rule" else 17
        draw_body(draw, rendered, M + 8, 340, max_lines=max_lines, f=body_font, fill=INK, leading=10 if kind == "rule" else 13)
        pic = bg_image(scene.get("image"))
        if pic:
            box_w, box_h = 690, 620
            pic = ImageOps.contain(pic, (box_w, box_h), method=Image.Resampling.LANCZOS)
            px = 1128 + (box_w - pic.width) // 2
            py = 330 + (box_h - pic.height) // 2
            draw.rectangle([1120, 322, 1120 + box_w + 16, 322 + box_h + 16], fill=(10, 15, 12, 220), outline=accent, width=2)
            canvas.paste(pic, (px + 8, py + 8))
        return canvas

    # keyword / trap：中央大卡
    card = [260, 350, W - 260, H - 150]
    draw.rectangle(card, fill=(11, 16, 13, 228), outline=accent, width=2)
    draw.text((card[0] + 36, card[1] + 26), "词条档案 · KEYWORD DOSSIER" if kind == "keyword" else "陷阱档案 · TRAP DOSSIER",
              font=font(22, "mono"), fill=accent)
    lines = wrap(draw, "\n".join(scene["body"]), font(33), card[2] - card[0] - 80)
    draw_body(draw, lines, card[0] + 36, card[1] + 92, max_lines=12, f=font(33), fill=INK, leading=20)
    return canvas


def render_all(scenes):
    slides_dir = BUILD / "slides"
    if slides_dir.exists():
        shutil.rmtree(slides_dir)
    slides_dir.mkdir(parents=True)
    manifest = []
    total = 0.0
    for i, s in enumerate(scenes, 1):
        im = render_scene(s, i)
        name = f"scene_{i:04d}.png"
        im.save(slides_dir / name)
        total += s["duration"]
        manifest.append({
            "index": i, "file": name, "kind": s["kind"], "title": s["title"],
            "duration": s["duration"], "text": "\n".join(s["body"])
        })
        if i % 20 == 0:
            print("rendered", i, "/", len(scenes))
    (BUILD / "slides.json").write_text(json.dumps({"total_duration": total, "slides": manifest}, ensure_ascii=False, indent=2), encoding="utf-8")
    print("slides:", len(scenes), "duration:", round(total, 2), "s")
    return manifest, total


def run(cmd, **kw):
    print("run:", " ".join(str(x) for x in cmd)[:220])
    subprocess.run(cmd, check=True, **kw)


def main():
    if not (BUILD / "rulebook.json").exists():
        raise SystemExit("missing build/rulebook.json — run node promo/v3/tools/capture.js first")
    if not FFMPEG.exists():
        raise SystemExit(f"ffmpeg not found: {FFMPEG}")
    scenes = build_scenes()
    manifest, total = render_all(scenes)

    concat = BUILD / "slides.txt"
    lines = []
    for m in manifest:
        lines.append(f"file 'slides/{m['file']}'")
        lines.append(f"duration {m['duration']:.3f}")
    lines.append(f"file 'slides/{manifest[-1]['file']}'")
    concat.write_text("\n".join(lines) + "\n", encoding="utf-8")

    video_only = BUILD / "video-only.mp4"
    run([str(FFMPEG), "-y", "-hide_banner", "-loglevel", "warning",
         "-f", "concat", "-safe", "0", "-i", str(concat),
         "-fps_mode", "cfr", "-r", "30", "-c:v", "libx264", "-preset", "medium",
         "-crf", "20", "-pix_fmt", "yuv420p", str(video_only)])

    bgm = ROOT / "assets" / "bgm" / "eagle.mp3"
    fade_start = max(0.0, total - 4.0)
    audio_filter = f"[1:a]volume=0.20,afade=t=out:st={fade_start:.2f}:d=4[a]"
    OUT.parent.mkdir(parents=True, exist_ok=True)
    run([str(FFMPEG), "-y", "-hide_banner", "-loglevel", "warning",
         "-i", str(video_only), "-stream_loop", "-1", "-i", str(bgm),
         "-filter_complex", audio_filter, "-map", "0:v", "-map", "[a]",
         "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
         "-t", f"{total:.3f}", str(OUT)])

    first = Image.open(BUILD / "slides" / manifest[0]["file"]).convert("RGB")
    ImageOps.fit(first, (1280, 720), method=Image.Resampling.LANCZOS).save(COVER, quality=92)
    print("final:", OUT)
    print("cover:", COVER)
    print("duration:", round(total, 2), "s /", len(manifest), "scenes")
    shutil.rmtree(BUILD / "slides", ignore_errors=True)
    video_only.unlink(missing_ok=True)


if __name__ == "__main__":
    main()

