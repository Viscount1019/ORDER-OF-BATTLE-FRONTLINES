"""Render the 1920x1080 / 30fps V2 trailer.

Design language: olive-black war room, brass instrumentation, editorial
typography, restrained motion. The trailer covers the interface, five
factions, the unit system, the frontline rules and all 22 keywords.

Archive note: this script reproduces the V2 trailer recorded with 22
keywords. The current game (see the repository README) has 23 keywords,
including "伏击 / Ambush", and supports mobile landscape play.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[3]
V2 = ROOT / "promo" / "v2"
ASSETS = V2 / "assets"
BUILD = V2 / "build"
W, H = 1920, 1080
FPS = 30
M = 88

BG = (12, 16, 14)
PANEL = (15, 21, 18)
PANEL2 = (20, 28, 23)
INK = (238, 232, 218)
DIM = (156, 166, 156)
MUTED = (104, 117, 106)
BRASS = (207, 165, 86)
BRASS_LIGHT = (240, 211, 148)
RED = (232, 93, 84)
GREEN = (111, 208, 138)
BLUE = (99, 197, 223)
PURPLE = (162, 145, 224)
OLIVE = (155, 190, 122)
ORANGE = (207, 123, 82)
TEAL = (79, 163, 161)

FONT_BOLD = Path("C:/Windows/Fonts/msyhbd.ttc")
FONT_REG = Path("C:/Windows/Fonts/msyh.ttc")
FONT_MONO = Path("C:/Windows/Fonts/consolab.ttf")
FONT_COND = Path("C:/Windows/Fonts/bahnschrift.ttf")

FACTION_CARDS = None
UNIT_PANELS = None
KEYWORD_PAGES = None


# ---------------------------------------------------------------------------
# text helpers
# ---------------------------------------------------------------------------
@lru_cache(maxsize=256)
def font(size: int, bold: bool = False, mono: bool = False, cond: bool = False):
    if mono:
        return ImageFont.truetype(str(FONT_MONO), size)
    if cond:
        return ImageFont.truetype(str(FONT_COND), size)
    return ImageFont.truetype(str(FONT_BOLD if bold else FONT_REG), size)


@lru_cache(maxsize=8192)
def tw(text: str, size: int, bold: bool = False, mono: bool = False, cond: bool = False) -> float:
    return font(size, bold, mono, cond).getlength(text)


@lru_cache(maxsize=32768)
def charw(ch: str, size: int, bold: bool = False, mono: bool = False, cond: bool = False) -> float:
    return font(size, bold, mono, cond).getlength(ch)


def ease(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return 1.0 - (1.0 - x) ** 3


def ease_inout(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return 0.5 - 0.5 * math.cos(math.pi * x)


def appear(t: float, delay: float, dur: float = 0.55) -> float:
    return ease((t - delay) / max(0.001, dur))


def clamp(x, a, b):
    return max(a, min(b, x))


def rgba(c, a=255):
    return (c[0], c[1], c[2], int(clamp(a, 0, 255)))


def text(d: ImageDraw.ImageDraw, xy, s, size, fill=INK, bold=False, mono=False,
         cond=False, anchor="la", alpha=255, tracking=0.0):
    if alpha <= 0 or not s:
        return
    f = font(size, bold, mono, cond)
    if tracking == 0:
        d.text(xy, s, font=f, fill=rgba(fill, alpha), anchor=anchor)
        return
    total = tw(s, size, bold, mono, cond) + tracking * max(0, len(s) - 1)
    x, y = xy
    if "r" in anchor:
        x -= total
    elif "m" in anchor:
        x -= total / 2
    local_anchor = "l" + (anchor[1] if len(anchor) > 1 else "a")
    for ch in s:
        d.text((x, y), ch, font=f, fill=rgba(fill, alpha), anchor=local_anchor)
        x += charw(ch, size, bold, mono, cond) + tracking


@lru_cache(maxsize=4096)
def wrap(s: str, size: int, maxw: float, bold: bool = False) -> tuple[str, ...]:
    f = font(size, bold)
    out: list[str] = []
    cur = ""
    for ch in s:
        if ch == "\n":
            out.append(cur)
            cur = ""
            continue
        test = cur + ch
        if cur and f.getlength(test) > maxw:
            out.append(cur)
            cur = ch
        else:
            cur = test
    if cur:
        out.append(cur)
    return tuple(out)


def paragraph(d, x, y, s, size, maxw, fill=DIM, lineh=1.55, bold=False,
              alpha=255, max_lines=3):
    lines = wrap(s, size, maxw, bold)[:max_lines]
    for i, ln in enumerate(lines):
        text(d, (x, y + i * size * lineh), ln, size, fill, bold, alpha=alpha)


def chip(d, x, y, s, size=17, fg=BRASS_LIGHT, bg=(9, 13, 11, 215),
         border=(95, 82, 55, 210), padx=13, pady=7, tracking=1.4):
    w = tw(s, size, False, True) + tracking * max(0, len(s) - 1) + padx * 2
    h = size + pady * 2 + 3
    d.rounded_rectangle((x, y, x + w, y + h), radius=4, fill=bg, outline=border, width=1)
    text(d, (x + padx, y + pady), s, size, fg, mono=True, tracking=tracking)
    return w


def panel(d, box, fill=(13, 18, 15, 220), border=(77, 74, 57, 190), radius=8, width=1):
    if width > 0:
        d.rounded_rectangle(box, radius=radius, fill=fill, outline=border, width=width)
    else:
        d.rounded_rectangle(box, radius=radius, fill=fill)


def hline(d, x0, x1, y, color=BRASS, alpha=130, width=1):
    d.line((x0, y, x1, y), fill=rgba(color, alpha), width=width)


def vline(d, x, y0, y1, color=BRASS, alpha=120, width=1):
    d.line((x, y0, x, y1), fill=rgba(color, alpha), width=width)


def bracket(d, box, color=BRASS, progress=1.0, size=36, width=2, alpha=220):
    x0, y0, x1, y1 = box
    p = clamp(progress, 0, 1)
    ln = max(2, size * p)
    c = rgba(color, alpha)
    d.line((x0, y0, x0 + ln, y0), fill=c, width=width)
    d.line((x0, y0, x0, y0 + ln), fill=c, width=width)
    d.line((x1, y0, x1 - ln, y0), fill=c, width=width)
    d.line((x1, y0, x1, y0 + ln), fill=c, width=width)
    d.line((x0, y1, x0 + ln, y1), fill=c, width=width)
    d.line((x0, y1, x0, y1 - ln), fill=c, width=width)
    d.line((x1, y1, x1 - ln, y1), fill=c, width=width)
    d.line((x1, y1, x1, y1 - ln), fill=c, width=width)


def star_points(cx, cy, r1, r2, n=5, rot=-math.pi / 2):
    pts = []
    for i in range(n * 2):
        r = r1 if i % 2 == 0 else r2
        a = rot + i * math.pi / n
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def draw_emblem(d, fid, cx, cy, r, color):
    a = 235
    c = rgba(color, a)
    if fid == "eagle":
        # iron-cross style flared cross
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=rgba(color, 100), width=2)
        d.polygon([(cx - r * .18, cy - r * .62), (cx + r * .18, cy - r * .62),
                   (cx + r * .18, cy - r * .18), (cx + r * .62, cy - r * .18),
                   (cx + r * .62, cy + r * .18), (cx + r * .18, cy + r * .18),
                   (cx + r * .18, cy + r * .62), (cx - r * .18, cy + r * .62),
                   (cx - r * .18, cy + r * .18), (cx - r * .62, cy + r * .18),
                   (cx - r * .62, cy - r * .18), (cx - r * .18, cy - r * .18)], fill=c)
    elif fid == "lion":
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=rgba(color, 100), width=2)
        d.polygon([(cx - r * .62, cy + r * .35), (cx - r * .62, cy - r * .2),
                   (cx - r * .3, cy + r * .02), (cx, cy - r * .55),
                   (cx + r * .3, cy + r * .02), (cx + r * .62, cy - r * .2),
                   (cx + r * .62, cy + r * .35)], fill=c)
        d.rectangle((cx - r * .62, cy + r * .38, cx + r * .62, cy + r * .55), fill=c)
    elif fid == "sakura":
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=rgba(color, 100), width=2)
        for k in range(5):
            ang = -math.pi / 2 + k * math.pi * 2 / 5
            px, py = cx + math.cos(ang) * r * .42, cy + math.sin(ang) * r * .42
            d.ellipse((px - r * .34, py - r * .34, px + r * .34, py + r * .34), fill=c)
        d.ellipse((cx - r * .18, cy - r * .18, cx + r * .18, cy + r * .18), fill=rgba(BG, 255))
    elif fid == "white_eagle":
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=rgba(color, 100), width=2)
        d.polygon(star_points(cx, cy, r * .66, r * .27, 5), fill=c)
        d.line((cx - r * .95, cy + r * .2, cx - r * .55, cy + r * .55), fill=c, width=4)
        d.line((cx + r * .95, cy + r * .2, cx + r * .55, cy + r * .55), fill=c, width=4)
    else:  # bear
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=rgba(color, 100), width=2)
        d.polygon(star_points(cx, cy, r * .7, r * .29, 5), fill=c)
        d.arc((cx - r * .78, cy - r * .78, cx + r * .78, cy + r * .78), 200, 340, fill=rgba(color, 150), width=2)


def draw_icon(d, kind, cx, cy, s, color=BRASS, width=4):
    """Small restrained line icons for unit categories."""
    c = rgba(color, 235)
    if kind == "infantry":
        d.arc((cx - s * .55, cy - s * .48, cx + s * .55, cy + s * .48), 190, 350, fill=c, width=width)
        d.line((cx - s * .72, cy + s * .12, cx + s * .72, cy + s * .12), fill=c, width=width)
        d.line((cx - s * .4, cy + s * .14, cx - s * .3, cy + s * .5), fill=c, width=width)
        d.line((cx + s * .4, cy + s * .14, cx + s * .3, cy + s * .5), fill=c, width=width)
    elif kind == "armor":
        d.rounded_rectangle((cx - s * .65, cy - s * .08, cx + s * .65, cy + s * .42), radius=int(s * .15), outline=c, width=width)
        d.rounded_rectangle((cx - s * .3, cy - s * .38, cx + s * .28, cy + s * .04), radius=int(s * .08), outline=c, width=width)
        d.line((cx + s * .28, cy - s * .24, cx + s * .82, cy - s * .24), fill=c, width=width)
        for x in (-.45, -.15, .15, .45):
            d.ellipse((cx + s * x - s * .09, cy + s * .28, cx + s * x + s * .09, cy + s * .46), outline=c, width=max(2, width - 1))
    elif kind == "mobinf":
        d.rounded_rectangle((cx - s * .66, cy - s * .22, cx + s * .58, cy + s * .28), radius=int(s * .1), outline=c, width=width)
        d.polygon([(cx + s * .05, cy - s * .22), (cx + s * .32, cy - s * .5), (cx + s * .58, cy - s * .22)], outline=c, width=width)
        for x in (-.42, -.12, .3):
            d.ellipse((cx + s * x - s * .1, cy + s * .3, cx + s * x + s * .1, cy + s * .5), outline=c, width=max(2, width - 1))
    elif kind == "artillery":
        d.ellipse((cx - s * .46, cy + s * .05, cx - s * .05, cy + s * .46), outline=c, width=width)
        d.line((cx - s * .3, cy + s * .2, cx + s * .55, cy - s * .05), fill=c, width=width)
        d.line((cx + s * .1, cy + s * .02, cx + s * .75, cy - s * .4), fill=c, width=width)
        d.line((cx - s * .3, cy + s * .2, cx - s * .58, cy + s * .55), fill=c, width=width)
    elif kind == "air":
        d.polygon([(cx, cy - s * .62), (cx + s * .12, cy - s * .1), (cx + s * .7, cy + s * .14),
                   (cx + s * .7, cy + s * .3), (cx + s * .12, cy + s * .2), (cx + s * .1, cy + s * .5),
                   (cx + s * .25, cy + s * .62), (cx, cy + s * .53), (cx - s * .25, cy + s * .62),
                   (cx - s * .1, cy + s * .5), (cx - s * .12, cy + s * .2), (cx - s * .7, cy + s * .3),
                   (cx - s * .7, cy + s * .14), (cx - s * .12, cy - s * .1)], outline=c, width=max(2, width - 1))
    elif kind == "navy":
        d.polygon([(cx - s * .7, cy + s * .05), (cx + s * .7, cy + s * .05),
                   (cx + s * .48, cy + s * .4), (cx - s * .48, cy + s * .4)], outline=c, width=width)
        d.rectangle((cx - s * .28, cy - s * .28, cx + s * .1, cy + s * .02), outline=c, width=max(2, width - 1))
        d.line((cx + s * .1, cy - s * .2, cx + s * .48, cy - s * .2), fill=c, width=width)
        d.line((cx - s * .5, cy - s * .5, cx - s * .5, cy + s * .05), fill=c, width=width)
    elif kind == "trap":
        d.polygon([(cx, cy - s * .6), (cx + s * .62, cy + s * .5), (cx - s * .62, cy + s * .5)], outline=c, width=width)
        d.line((cx, cy - s * .2, cx, cy + s * .12), fill=c, width=width + 1)
        d.ellipse((cx - s * .05, cy + s * .25, cx + s * .05, cy + s * .35), fill=c)
    elif kind == "star":
        d.polygon(star_points(cx, cy, s * .66, s * .28, 5), outline=c, width=max(2, width - 1))


# ---------------------------------------------------------------------------
# backgrounds
# ---------------------------------------------------------------------------
def cover(im: Image.Image, w: int, h: int) -> Image.Image:
    return ImageOps.fit(im.convert("RGB"), (w, h), method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))


def rgb_gradient(w, h, top, bottom):
    arr = np.zeros((h, w, 3), dtype=np.uint8)
    for c in range(3):
        arr[:, :, c] = np.linspace(top[c], bottom[c], h).astype(np.uint8)[:, None]
    return Image.fromarray(arr, "RGB")


def alpha_gradient(w, h, top_a, bottom_a, color=(0, 0, 0)):
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    arr[:, :, 0] = color[0]
    arr[:, :, 1] = color[1]
    arr[:, :, 2] = color[2]
    arr[:, :, 3] = np.linspace(top_a, bottom_a, h).astype(np.uint8)[:, None]
    return Image.fromarray(arr, "RGBA")


def make_texture():
    rng = np.random.default_rng(11)
    small = rng.normal(0, 1, (72, 128)).astype(np.float32)
    small = np.clip(small, -2, 2)
    smooth = Image.fromarray(((small + 2) / 4 * 255).astype(np.uint8), "L").resize((W, H), Image.Resampling.BICUBIC)
    fine = rng.normal(0, 1, (H, W)).astype(np.float32)
    arr = np.zeros((H, W, 3), dtype=np.float32)
    g = np.asarray(smooth, dtype=np.float32)[:, :, None] / 255.0
    base = np.array(BG, dtype=np.float32)
    arr[:] = base
    arr += (g - .5) * 10.0
    arr += fine[:, :, None] * 2.2
    # diagonal construction lines
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB").convert("RGBA")
    d = ImageDraw.Draw(im)
    for i in range(-H, W, 84):
        d.line((i, 0, i + H, H), fill=(255, 255, 255, 4), width=1)
    return im


def make_vignette():
    y, x = np.ogrid[:H, :W]
    nx = (x - W / 2) / (W / 2)
    ny = (y - H / 2) / (H / 2)
    r = np.sqrt(nx ** 2 + ny ** 2)
    a = np.clip((r - .38) * 165, 0, 150).astype(np.uint8)
    arr = np.zeros((H, W, 4), dtype=np.uint8)
    arr[:, :, 3] = a
    return Image.fromarray(arr, "RGBA")


def make_grain():
    rng = np.random.default_rng(29)
    out = []
    for _ in range(6):
        n = rng.normal(0, 1, (H // 2, W // 2)).astype(np.float32)
        arr = np.zeros((H // 2, W // 2, 4), dtype=np.uint8)
        arr[:, :, 0:3] = 210
        arr[:, :, 3] = np.clip(np.abs(n) * 11, 0, 24).astype(np.uint8)
        im = Image.fromarray(arr, "RGBA").resize((W, H), Image.Resampling.BILINEAR)
        out.append(im)
    return out


def make_scanlines():
    arr = np.zeros((H, W, 4), dtype=np.uint8)
    arr[:, :, 0:3] = 0
    arr[::4, :, 3] = 13
    return Image.fromarray(arr, "RGBA")


TEXTURE = None
VIGNETTE = None
GRAIN = None
SCANLINES = None
OVERLAY = None
TITLE_BG = None
BOARD_BG = None
UI_BG = None
DARK_BOARD = None
UNITS1_BG = None
UNITS2_BG = None
FRONTLINE_BG = None
OUTRO_BG = None
KW_BG = None
FACTION_BG = {}


def init_assets():
    global TEXTURE, VIGNETTE, GRAIN, SCANLINES, OVERLAY, TITLE_BG, BOARD_BG, UI_BG
    global DARK_BOARD, UNITS1_BG, UNITS2_BG, FRONTLINE_BG, OUTRO_BG, KW_BG
    TEXTURE = make_texture()
    VIGNETTE = make_vignette()
    GRAIN = make_grain()
    SCANLINES = make_scanlines()
    OVERLAY = Image.alpha_composite(VIGNETTE, SCANLINES)

    eagle = Image.open(ROOT / "assets" / "bg" / "eagle.jpg")
    eagle = ImageEnhance.Color(eagle).enhance(0.35)
    eagle = ImageEnhance.Brightness(eagle).enhance(0.62)
    eagle = eagle.filter(ImageFilter.GaussianBlur(1.2))
    eagle = cover(eagle, 2112, 1188)
    dark = alpha_gradient(2112, 1188, 170, 205, (5, 8, 6))
    left = Image.new("RGBA", (2112, 1188), (0, 0, 0, 0))
    ld = ImageDraw.Draw(left)
    for x in range(0, 1200):
        a = int(190 * max(0, (1 - x / 1200) ** 1.5))
        ld.line((x, 0, x, 1188), fill=(5, 8, 6, a))
    TITLE_BG = Image.alpha_composite(eagle.convert("RGBA"), dark)
    TITLE_BG = Image.alpha_composite(TITLE_BG, left).convert("RGB")

    for fid in ("eagle", "lion", "sakura", "white_eagle", "bear"):
        im = Image.open(ROOT / "assets" / "bg" / f"{fid}.jpg")
        im = ImageEnhance.Color(im).enhance(0.5)
        im = ImageEnhance.Brightness(im).enhance(0.62)
        im = im.filter(ImageFilter.GaussianBlur(1.0))
        im = cover(im, 840, 1188)
        FACTION_BG[fid] = im

    board = Image.open(ASSETS / "board.png")
    BOARD_BG = cover(board, 2112, 1188)
    UI_BG = cover(ImageEnhance.Brightness(BOARD_BG).enhance(.84), W, H)
    UI_BG = Image.alpha_composite(UI_BG.convert("RGBA"), alpha_gradient(W, H, 40, 125, (4, 7, 5))).convert("RGB")
    b = ImageEnhance.Brightness(BOARD_BG).enhance(0.55)
    b = b.filter(ImageFilter.GaussianBlur(1.2))
    DARK_BOARD = cover(b, W, H)

    b1 = cover(ImageEnhance.Brightness(BOARD_BG).enhance(.78), W, H).filter(ImageFilter.GaussianBlur(4))
    UNITS1_BG = Image.alpha_composite(b1.convert("RGBA"), alpha_gradient(W, H, 92, 130, (4, 7, 5))).convert("RGB")
    b2 = cover(ImageEnhance.Brightness(BOARD_BG).enhance(.74), W, H).filter(ImageFilter.GaussianBlur(6))
    UNITS2_BG = Image.alpha_composite(b2.convert("RGBA"), alpha_gradient(W, H, 100, 145, (4, 7, 5))).convert("RGB")
    bf = cover(ImageEnhance.Brightness(BOARD_BG).enhance(.58), W, H).filter(ImageFilter.GaussianBlur(8))
    FRONTLINE_BG = Image.alpha_composite(bf.convert("RGBA"), alpha_gradient(W, H, 105, 92, (4, 7, 5))).convert("RGB")

    outb = cover(Image.open(ASSETS / "gameplay.png"), 2112, 1188)
    outb = ImageEnhance.Brightness(outb).enhance(.38).filter(ImageFilter.GaussianBlur(7))
    OUTRO_BG = outb

    kw = ImageEnhance.Brightness(BOARD_BG).enhance(0.30)
    kw = kw.filter(ImageFilter.GaussianBlur(10))
    KW_BG = cover(kw, W, H)


def ken_burns(src: Image.Image, t: float, dur: float, zoom=0.06, dx=0.0, dy=0.0):
    p = clamp(t / max(0.001, dur), 0, 1)
    z = 1.0 + zoom * p
    cw, ch = int(W / z), int(H / z)
    cx = (src.width - cw) / 2 + dx * p
    cy = (src.height - ch) / 2 + dy * p
    x = int(clamp(cx, 0, src.width - cw))
    y = int(clamp(cy, 0, src.height - ch))
    return src.crop((x, y, x + cw, y + ch)).resize((W, H), Image.Resampling.BILINEAR)


def base_frame(src=None):
    return (TEXTURE.copy() if src is None else src.convert("RGB").copy())


# ---------------------------------------------------------------------------
# common chrome
# ---------------------------------------------------------------------------
def top_chrome(fg, sec, progress, alpha=190):
    d = ImageDraw.Draw(fg)
    d.line((M, 66, W - M, 66), fill=rgba(BRASS, 45), width=1)
    text(d, (M, 38), "ORDER OF BATTLE : FRONTLINES", 15, BRASS_LIGHT, mono=True, alpha=alpha, tracking=2.2)
    text(d, (W - M, 38), "PROMO V2  /  2026", 15, DIM, mono=True, anchor="ra", alpha=alpha, tracking=1.5)
    if sec["id"] not in ("title", "outro"):
        text(d, (M, 82), f'{sec["index"]}  /  {sec["kicker"]}', 13, MUTED, mono=True, alpha=190, tracking=1.4)


def bottom_chrome(fg, sec, progress):
    d = ImageDraw.Draw(fg)
    y = 1040
    d.line((M, y, W - M, y), fill=rgba(INK, 28), width=1)
    x1 = M + (W - 2 * M) * clamp(progress, 0, 1)
    d.line((M, y, x1, y), fill=rgba(BRASS, 165), width=2)
    d.ellipse((x1 - 3, y - 3, x1 + 3, y + 3), fill=rgba(BRASS_LIGHT, 230))
    if sec["id"] not in ("title", "outro"):
        text(d, (M, 1050), "战斗序列：战线  ·  宣传片 V2", 12, MUTED, alpha=150, tracking=1.0)
        text(d, (W - M, 1050), "1920 × 1080  ·  30 FPS", 12, MUTED, mono=True,
             anchor="ra", alpha=130, tracking=.7)


def finish(base: Image.Image, fg: Image.Image, frame_idx: int, sec, t, total_t):
    img = Image.alpha_composite(base.convert("RGBA"), fg)
    img = Image.alpha_composite(img, OVERLAY)
    # scene fade in/out
    fade = 1.0
    if t < .34:
        fade = min(fade, ease(t / .34))
    rem = sec["duration"] - t
    if rem < .38:
        fade = min(fade, ease(rem / .38))
    if fade < .999:
        black = Image.new("RGBA", (W, H), (0, 0, 0, int(255 * (1 - fade))))
        img = Image.alpha_composite(img, black)
    return img.convert("RGB")


def section_stub(sec, t):
    return base_frame(), Image.new("RGBA", (W, H), (0, 0, 0, 0))


# ---------------------------------------------------------------------------
# scene 00 — title
# ---------------------------------------------------------------------------
def scene_title(sec, t):
    base = ken_burns(TITLE_BG, t, sec["duration"], zoom=.055, dx=-30, dy=-10)
    base = ImageEnhance.Brightness(base).enhance(.92)
    fg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(fg)

    # ghost years
    text(d, (1450, 700), "1945", 250, (232, 224, 204), cond=True, alpha=16, anchor="ra")
    text(d, (W - 40, 98), "V2", 162, BRASS, cond=True, alpha=20, anchor="ra")

    # ring emblem on the right
    cx, cy, r = 1512, 390, 232
    for k in range(36):
        a0 = k * 10 + t * 2.5
        d.arc((cx - r, cy - r, cx + r, cy + r), a0, a0 + 5.2, fill=rgba(BRASS, 65), width=2)
    d.ellipse((cx - r * .82, cy - r * .82, cx + r * .82, cy + r * .82), outline=rgba(BRASS, 35), width=1)
    draw_emblem(d, "eagle", cx, cy, r * .58, BRASS_LIGHT)
    for ang in (0, 90, 180, 270):
        a = math.radians(ang + t * 1.2)
        x0, y0 = cx + math.cos(a) * (r + 8), cy + math.sin(a) * (r + 8)
        x1, y1 = cx + math.cos(a) * (r + 24), cy + math.sin(a) * (r + 24)
        d.line((x0, y0, x1, y1), fill=rgba(BRASS, 90), width=2)

    a0 = appear(t, .10, .7)
    text(d, (M, 212 + (1 - a0) * 10), "1939 — 1945   /   WORLD WAR II", 17,
         BRASS_LIGHT, mono=True, alpha=225 * a0, tracking=2.2)
    a1 = appear(t, .22, .8)
    text(d, (M - 4, 278 + (1 - a1) * 24), "战斗序列", 132, INK, bold=True, alpha=255 * a1, tracking=6)
    a2 = appear(t, .42, .8)
    text(d, (M - 4, 430 + (1 - a2) * 30), "战 线", 190, BRASS_LIGHT, bold=True, alpha=255 * a2, tracking=18)
    a3 = appear(t, .78, .7)
    text(d, (M + 4, 685 + (1 - a3) * 16), "ORDER OF BATTLE : FRONTLINES", 30,
         INK, cond=True, alpha=220 * a3, tracking=6.4)

    a4 = appear(t, 1.05, .7)
    hline(d, M + 4, M + 4 + 560 * a4, 748, BRASS, 180, 2)
    text(d, (M + 4, 772), "二战阵营卡牌策略  ·  独立设计者 Viscount", 22,
         DIM, alpha=235 * a4, tracking=1.2)

    a5 = appear(t, 1.35, .8)
    stats = [("60", "特色牌库"), ("61", "兵种模板"), ("22", "战术词条")]
    x = M + 4
    for i, (num, label) in enumerate(stats):
        text(d, (x, 870 + (1 - a5) * 10), num, 42, BRASS_LIGHT, cond=True, alpha=255 * a5)
        text(d, (x + tw(num, 42, cond=True) + 12, 882 + (1 - a5) * 10), label, 16, DIM, alpha=220 * a5, tracking=1)
        x += 220
    text(d, (W - M, 884), "A PROMOTIONAL FILM", 13, MUTED, mono=True, anchor="ra",
         alpha=130 * a5, tracking=2.4)

    # small cinematic registration marks
    for (x, y, sx, sy) in [(M - 28, 120, 1, 1), (W - M + 28, 120, -1, 1), (M - 28, 960, 1, -1), (W - M + 28, 960, -1, -1)]:
        d.line((x, y, x + 14 * sx, y), fill=rgba(BRASS, 85), width=1)
        d.line((x, y, x, y + 14 * sy), fill=rgba(BRASS, 85), width=1)
    return base, fg


# ---------------------------------------------------------------------------
# scene 01 — interface
# ---------------------------------------------------------------------------
def scene_interface(sec, t):
    base = UI_BG

    fg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(fg)

    a = appear(t, .15, .7)
    text(d, (M, 132), "01 / COMMAND INTERFACE", 15, BRASS_LIGHT, mono=True, alpha=220 * a, tracking=2.2)
    text(d, (M, 160 + (1 - a) * 14), "指挥界面", 66, INK, bold=True, alpha=255 * a, tracking=2)
    text(d, (M + 310, 190), "一块屏幕，掌握整条战线", 22, DIM, alpha=190 * a, tracking=1)

    # Four interface brackets with staggered animation.
    boxes = [
        ((30, 12, 1890, 94), .55, "总部耐久 · 回合", (40, 100)),
        ((30, 102, 1628, 785), .95, "六列战区沙盘", (42, 116)),
        ((1638, 102, 1890, 785), 1.45, "战术档案 · 战地电报", (1648, 116)),
        ((30, 793, 1890, 1067), 1.95, "经费 · 研发 · 手牌 · 结束回合", (42, 807)),
    ]
    for box, delay, label, lpos in boxes:
        p = ease((t - delay) / .75)
        if p <= 0:
            continue
        col = BRASS_LIGHT if label.startswith("六列") else BRASS
        bracket(d, box, col, p, 40, 2, 190)
        if p > .55:
            la = 255 * ease((p - .55) / .45)
            chip(d, lpos[0], lpos[1], label, 16, BRASS_LIGHT, (8, 12, 10, 230),
                 (91, 79, 55, 215), 12, 6, 1.0)

    # Animated sweep across the board.
    if 1.0 < t < 7.4:
        sy = 120 + (t - 1.0) / 6.4 * 650
        d.line((50, sy, 1600, sy), fill=rgba(BRASS_LIGHT, 22), width=2)
        d.line((50, sy - 3, 1600, sy - 3), fill=rgba(BRASS_LIGHT, 8), width=1)

    # Hover hint at lower left.
    ha = appear(t, 3.0, .6)
    if ha > 0:
        panel(d, (W - 505, 850, W - 42, 1006), (9, 13, 11, 225), (93, 80, 55, 220), 7, 1)
        d.rectangle((W - 505, 850, W - 500, 1006), fill=rgba(BRASS, 210 * ha))
        text(d, (W - 480, 868), "悬停任意卡牌", 22, BRASS_LIGHT, bold=True, alpha=255 * ha, tracking=1.2)
        text(d, (W - 480, 906), "即时查看属性、技能与完整词条", 19, DIM, alpha=225 * ha)
        text(d, (W - 480, 950), "TACTICAL DOSSIER  /  LIVE INSPECTOR", 12, MUTED, mono=True,
             alpha=160 * ha, tracking=1.1)

    # Side caption.
    ca = appear(t, 4.6, .7)
    text(d, (W - 44, 690), "INFORMATION", 13, MUTED, mono=True, anchor="ra", alpha=150 * ca, tracking=2)
    text(d, (W - 44, 710), "IS AMMUNITION", 13, BRASS, mono=True, anchor="ra", alpha=180 * ca, tracking=1.8)
    return base, fg


# ---------------------------------------------------------------------------
# scene 02 — five factions
# ---------------------------------------------------------------------------
FACTIONS = [
    {
        "id": "eagle", "code": "黑鹰", "country": "德国", "en": "GERMANY", "style": "装甲协同",
        "desc": "高轻装甲协同战术，中等空军，海军弱。",
        "bullets": ["轻型装甲费用 −1", "相邻友方装甲攻击 +1", "初始掷弹兵 2/2 · 机动"],
        "rifle": "掷弹兵 2/2 机动", "accent": (197, 211, 222),
    },
    {
        "id": "lion", "code": "雄狮", "country": "英国", "en": "UNITED KINGDOM", "style": "皇家海空",
        "desc": "优秀海军与空军，步兵防守反击型。",
        "bullets": ["战斗机 / 截击机费用 −1", "所有步兵防御 +1", "每回合额外 +2 经费"],
        "rifle": "步兵班 1/3", "accent": (201, 212, 230),
    },
    {
        "id": "sakura", "code": "樱花", "country": "日本", "en": "JAPAN", "style": "先手突袭",
        "desc": "步兵廉价而凶猛，海空中上，抢占先机。",
        "bullets": ["步兵费用 −1（最低 0）", "初始步兵拥有机动", "部署当回合即可行动"],
        "rifle": "步兵小队 2/1 机动", "accent": (240, 184, 189),
    },
    {
        "id": "white_eagle", "code": "白鹰", "country": "美国", "en": "UNITED STATES", "style": "工业实力",
        "desc": "陆海空均衡，以惊人产能滚起雪球。",
        "bullets": ["每回合额外 +3 经费", "陆海空均衡发展", "运营越长，优势越大"],
        "rifle": "步兵连 2/2", "accent": (197, 220, 240),
    },
    {
        "id": "bear", "code": "棕熊", "country": "苏联", "en": "SOVIET UNION", "style": "钢铁洪流",
        "desc": "陆军强大，空军中下，海军弱，以装甲碾碎防线。",
        "bullets": ["常规装甲防御 +1", "重型装甲费用 −2", "初始步兵拥有掩护"],
        "rifle": "步兵班 1/3 掩护", "accent": (232, 184, 168),
    },
]


def build_faction_card(f: dict) -> Image.Image:
    canvas = Image.new("RGB", (W, H), PANEL)
    im = FACTION_BG[f["id"]].copy()
    # fade the art toward the dossier panel
    mask = Image.new("L", (840, 1188), 255)
    md = ImageDraw.Draw(mask)
    for x in range(520, 840):
        a = int(255 * (1 - (x - 520) / 320) ** 1.4)
        md.line((x, 0, x, 1188), fill=a)
    canvas.paste(im.resize((840, H), Image.Resampling.LANCZOS), (0, 0), mask.resize((840, H), Image.Resampling.BILINEAR))

    d = ImageDraw.Draw(canvas)
    # right field and brass seam
    d.rectangle((740, 0, W, H), fill=(12, 18, 15))
    d.rectangle((740, 0, 746, H), fill=(28, 38, 32))
    d.line((746, 0, 746, H), fill=rgba(BRASS, 130), width=1)
    # soft vertical panel texture
    for y in range(0, H, 3):
        d.line((746, y, W, y), fill=rgba((255, 255, 255), 2), width=1)

    # emblem and dossier label
    draw_emblem(d, f["id"], 120, 126, 56, f["accent"])
    text(d, (202, 96), "FACTION DOSSIER", 12, MUTED, mono=True, tracking=2.2)
    text(d, (202, 119), "WAR ROOM  /  1939—1945", 11, BRASS_LIGHT, mono=True, tracking=1.4, alpha=190)

    # art-side ghost marker
    text(d, (58, 940), f['en'], 78, f["accent"], cond=True, alpha=24, anchor="ls")
    text(d, (58, 982), "COMBAT DOCTRINE", 12, BRASS_LIGHT, mono=True, alpha=130, tracking=2)

    # main identity
    text(d, (812, 168), f["code"], 126, INK, bold=True, tracking=4)
    text(d, (816, 310), f"{f['country']}   /   {f['en']}", 25, f["accent"], mono=True, tracking=1.8)
    text(d, (812, 373), f["style"], 64, BRASS_LIGHT, bold=True, tracking=3)
    text(d, (812, 456), "阵营特性  ·  FACTION DOCTRINE", 14, MUTED, mono=True, tracking=1.8)
    paragraph(d, 812, 494, f["desc"], 25, 960, DIM, 1.45, max_lines=2)

    hline(d, 812, 1760, 566, BRASS, 75, 1)
    # doctrine bullets
    for i, b in enumerate(f["bullets"]):
        y = 604 + i * 72
        d.rectangle((812, y + 9, 818, y + 35), fill=rgba(f["accent"], 210))
        text(d, (838, y), b, 29, INK, alpha=245)
    # initial infantry footer
    panel(d, (812, 842, 1760, 932), (9, 14, 11, 210), (65, 67, 52, 180), 5, 1)
    text(d, (832, 858), "0F 初始步兵", 13, MUTED, mono=True, tracking=1.6)
    text(d, (832, 880), f["rifle"], 23, BRASS_LIGHT, bold=True)
    text(d, (1740, 886), "STARTING INFANTRY", 11, MUTED, mono=True, anchor="ra", alpha=135, tracking=1.1)

    # numbering ghost
    text(d, (1790, 1032), "01—05", 82, f["accent"], cond=True, alpha=12, anchor="rs")
    return canvas


def build_faction_cards():
    global FACTION_CARDS
    if FACTION_CARDS is None:
        FACTION_CARDS = [build_faction_card(f) for f in FACTIONS]


def scene_factions(sec, t):
    build_faction_cards()
    n = len(FACTIONS)
    step = (sec["duration"] - .55) / n
    raw = (t - .55) / step
    idx = int(clamp(math.floor(raw), 0, n - 1))
    local = raw - idx
    base = FACTION_CARDS[idx].copy()
    if idx + 1 < n and local > .82:
        a = ease((local - .82) / .18)
        base = Image.blend(base, FACTION_CARDS[idx + 1], a)

    fg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(fg)
    # top progress and count
    text(d, (M, 136), f"{idx + 1:02d} / 0{n}", 14, BRASS_LIGHT, mono=True, alpha=210, tracking=1.6)
    for k in range(n):
        x = W - M - (n - 1 - k) * 38
        d.rectangle((x, 138, x + 26, 141), fill=rgba(BRASS_LIGHT if k <= idx else MUTED, 220 if k <= idx else 80))
    # accent scanline over the art
    if local < .55:
        x = int(760 * ease(local / .55))
        d.line((x, 0, x - 26, H), fill=rgba(FACTIONS[idx]["accent"], 90), width=2)
    # tiny live label
    text(d, (W - M, 166), "FIVE DOCTRINES  /  ONE FRONTLINE", 11, MUTED, mono=True,
         anchor="ra", alpha=125, tracking=1.4)
    return base, fg


# ---------------------------------------------------------------------------
# scenes 03/04 — units
# ---------------------------------------------------------------------------
UNIT_SPECS_1 = [
    {"icon": "infantry", "name": "步兵", "en": "INFANTRY", "count": "08",
     "color": OLIVE, "sub": "填线、反装甲、工事与压制",
     "bullets": ["反装甲步兵 / 防空步兵", "工程兵 / 狙击小组", "重机枪班 / 突击步兵", "反人员 · 隐蔽 · 掩护"]},
    {"icon": "armor", "name": "装甲", "en": "ARMOR", "count": "07",
     "color": BRASS, "sub": "轻 / 中 / 重型装甲突击",
     "bullets": ["攻击后必须装弹", "轻中型坦克拥有奋战", "击杀后可再移动并攻击一次", "重甲减免反坦 / 防空伤害"]},
    {"icon": "mobinf", "name": "机动步兵", "en": "MOBILE INF", "count": "04",
     "color": BLUE, "sub": "高机动突进与机械化协同",
     "bullets": ["部署当回合即可行动", "机械化单位可叠加词条", "烟幕 / 掩护 / 协同", "反坦 / 维修 / 半履带"]},
]

UNIT_SPECS_2 = [
    {"icon": "artillery", "name": "炮兵", "en": "ARTILLERY", "count": "05",
     "color": ORANGE, "sub": "固定总部线 · 远程火力",
     "bullets": ["防空炮：只打地面步兵", "反坦克炮：猎杀装甲", "重型高炮：专打重甲", "火箭炮 / 榴弹炮：群伤"]},
    {"icon": "air", "name": "空军", "en": "AIR FORCE", "count": "08",
     "color": PURPLE, "sub": "总部线起飞 · 地面无法反击",
     "bullets": ["战斗机：防空 / 扫射", "反坦机：坦猎 / 反坦", "支援机：补给 / 空优", "重甲 1～2 · 空优压制"]},
    {"icon": "navy", "name": "海军", "en": "NAVY", "count": "11",
     "color": TEAL, "sub": "海军线 · 战略支援",
     "bullets": ["一次性支援 / 歼灭指令", "防空型：封锁空军", "炮击型：每回合全体 1 伤", "船坞 / 生产 / 舰载机", "歼灭指令不结束回合"]},
    {"icon": "trap", "name": "陷阱", "en": "TRAPS", "count": "05",
     "color": RED, "sub": "整线生效 · 对敌隐藏",
     "bullets": ["反坦克 / 反人员地雷", "铁丝网 / 反坦克壕沟", "触发式毒气", "任意一格触发，其余失效"]},
]


def build_unit_panel(spec, w, h):
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    panel(d, (0, 0, w, h), (14, 20, 17, 238), (67, 69, 55, 205), 8, 1)
    d.rectangle((0, 0, w, 5), fill=rgba(spec["color"], 225))

    # icon in a ring
    cx, cy = 78, 96
    d.ellipse((cx - 46, cy - 46, cx + 46, cy + 46), fill=(9, 13, 11, 210), outline=rgba(spec["color"], 125), width=1)
    draw_icon(d, spec["icon"], cx, cy, 46, spec["color"], 3)
    text(d, (142, 54), spec["en"], 12, spec["color"], mono=True, tracking=2.0, alpha=220)
    text(d, (142, 72), spec["name"], 42, INK, bold=True, tracking=2)
    text(d, (142, 124), spec["sub"], 18, DIM, alpha=215)
    text(d, (w - 24, 58), spec["count"], 54, spec["color"], cond=True, anchor="ra", alpha=60)
    text(d, (w - 26, 116), "TRAP TYPES" if spec["icon"] == "trap" else "GENERIC", 9,
         MUTED, mono=True, anchor="ra", alpha=150, tracking=1.4)

    hline(d, 28, w - 28, 166, spec["color"], 70, 1)
    for i, b in enumerate(spec["bullets"]):
        y = 196 + i * 82
        d.ellipse((30, y + 8, 38, y + 16), fill=rgba(spec["color"], 235))
        lines = wrap(b, 22, w - 88)
        for j, ln in enumerate(lines[:2]):
            text(d, (54, y + j * 28), ln, 22, INK, alpha=225)
    # bottom gauge line
    for i in range(4):
        d.rectangle((28 + i * 28, h - 36, 50 + i * 28, h - 32), fill=rgba(spec["color"], 60 + i * 40))
    text(d, (w - 28, h - 46), f"0{i + 1}", 11, MUTED, mono=True, anchor="ra", alpha=140, tracking=1)
    return im


def build_unit_panels():
    global UNIT_PANELS
    if UNIT_PANELS is not None:
        return
    UNIT_PANELS = {
        "units1": [build_unit_panel(s, 545, 610) for s in UNIT_SPECS_1],
        "units2": [build_unit_panel(s, 424, 620) for s in UNIT_SPECS_2],
    }


def scene_units1(sec, t):
    build_unit_panels()
    base = UNITS1_BG
    fg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(fg)

    a = appear(t, .1, .65)
    text(d, (M, 132), "03 / 61 UNIT TEMPLATES", 15, BRASS_LIGHT, mono=True, alpha=220 * a, tracking=2.2)
    text(d, (M, 160 + (1 - a) * 14), "兵种体系", 66, INK, bold=True, alpha=255 * a, tracking=2)
    text(d, (M + 330, 190), "从填线步兵，到改变战局的王牌", 22, DIM, alpha=185 * a, tracking=.8)

    # category strip
    cats = [("步兵", "INF"), ("装甲", "ARM"), ("机动步兵", "MECH"), ("炮兵", "ART"), ("空军", "AIR"), ("海军", "SEA")]
    for i, (cn, en) in enumerate(cats):
        x = M + i * 208
        active = i < 3
        text(d, (x, 268), en, 10, MUTED, mono=True, alpha=150, tracking=1.6)
        text(d, (x, 286), cn, 20, BRASS_LIGHT if active else MUTED, bold=active, alpha=225 if active else 120)
        d.line((x, 320, x + 176, 320), fill=rgba(BRASS if active else INK, 130 if active else 22), width=2 if active else 1)

    # 61 marker
    text(d, (W - M, 226), "61", 92, BRASS_LIGHT, cond=True, anchor="ra", alpha=180)
    text(d, (W - M, 336), "43 GENERAL + 18 RESEARCH", 10, MUTED, mono=True, anchor="ra", alpha=155, tracking=1.2)
    text(d, (W - M, 352), "TOTAL UNIT TEMPLATES", 10, MUTED, mono=True, anchor="ra", alpha=130, tracking=1.2)
    start_x, y = 88, 366
    for i, spec in enumerate(UNIT_SPECS_1):
        p = appear(t, .75 + i * .55, .8)
        if p <= 0:
            continue
        x = start_x + i * 565
        yoff = int((1 - p) * 36)
        d.rectangle((x, y + yoff - 1, x + 545, y + yoff + 1), fill=rgba(spec["color"], int(190 * p)))
        fg.alpha_composite(UNIT_PANELS["units1"][i], (x, y + yoff))
        # subtle active pulse accent
        if t > 2.0 + i * 3.2:
            d.line((x + 18, y + yoff + 6, x + 545 - 18, y + yoff + 6), fill=rgba(spec["color"], 110), width=1)

    # bottom tactical note
    na = appear(t, 4.8, .7)
    panel(d, (88, 1002, W - 88, 1028), (8, 12, 10, 210), (0, 0, 0, 0), 3, 0)
    text(d, (104, 1004), "装甲 / 炮兵攻击后装弹  ·  轻中型坦克【奋战】击杀后可再行动一次  ·  补给可修复单位，但不能跳过装弹", 17,
         BRASS_LIGHT, alpha=210 * na, tracking=.8)
    return base, fg


def scene_units2(sec, t):
    build_unit_panels()
    base = UNITS2_BG
    fg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(fg)

    a = appear(t, .1, .65)
    text(d, (M, 132), "04 / FIREPOWER  ·  AIR  ·  SEA", 15, BRASS_LIGHT, mono=True, alpha=220 * a, tracking=2.2)
    text(d, (M, 160 + (1 - a) * 14), "火力与支援", 66, INK, bold=True, alpha=255 * a, tracking=2)
    text(d, (M + 330, 190), "炮兵、空军、海军与整线陷阱", 22, DIM, alpha=185 * a, tracking=.8)
    text(d, (W - M, 226), "SPECIALIST", 44, BRASS_LIGHT, cond=True, anchor="ra", alpha=110, tracking=1)
    text(d, (W - M, 278), "SPECIALIST BRANCHES", 10, MUTED, mono=True, anchor="ra", alpha=150, tracking=1.6)

    start_x, y = 72, 356
    for i, spec in enumerate(UNIT_SPECS_2):
        p = appear(t, .45 + i * .48, .75)
        if p <= 0:
            continue
        x = start_x + i * 444
        yoff = int((1 - p) * 30)
        d.rectangle((x, y + yoff - 1, x + 424, y + yoff + 1), fill=rgba(spec["color"], int(180 * p)))
        fg.alpha_composite(UNIT_PANELS["units2"][i], (x, y + yoff))
        text(d, (x + 22, y + yoff + 590), f"{i + 1:02d}", 12, spec["color"], mono=True, alpha=170)

    # trap callout with all five names
    ta = appear(t, 6.4, .8)
    if ta:
        panel(d, (72, 1000, W - 72, 1032), (10, 14, 12, 220), (91, 57, 52, 200), 4, 1)
        text(d, (90, 1005), "整线陷阱", 17, RED, bold=True, alpha=230 * ta, tracking=1.2)
        text(d, (200, 1006), "反坦克地雷  ·  反人员地雷  ·  铁丝网  ·  反坦克壕沟  ·  触发式毒气", 17,
             INK, alpha=225 * ta, tracking=.6)
        text(d, (W - 92, 1007), "任意一格触发，其余全部失效", 14, MUTED, anchor="ra", alpha=175 * ta, tracking=.6)
    return base, fg


# ---------------------------------------------------------------------------
# scene 05 — frontline system
# ---------------------------------------------------------------------------
def scene_frontline(sec, t):
    base = FRONTLINE_BG
    fg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(fg)

    a = appear(t, .1, .65)
    text(d, (M, 126), "05 / THE FRONTLINE SYSTEM", 15, BRASS_LIGHT, mono=True, alpha=220 * a, tracking=2.2)
    text(d, (M, 154 + (1 - a) * 14), "战线机制", 66, INK, bold=True, alpha=255 * a, tracking=2)
    text(d, (M, 232), "六列沙盘，四类战线，一次只能沿同列推进", 20, DIM, alpha=190 * a, tracking=.8)

    rules = [
        ("01", "同列推进", "预备线 → 前线 → 敌方前线 → 敌方预备线"),
        ("02", "严格相邻", "同排左右一格，或正对同列；没有斜线攻击"),
        ("03", "越线打击", "敌方前线同列为空时，装甲 / 炮兵可打预备线"),
        ("04", "预备线免疫", "突入之敌只能由空军或海军指令清除"),
        ("05", "反击与装弹", "存活才反击；装甲 / 炮兵开火后进入装弹"),
        ("06", "奋战与重甲", "击杀可再动；重甲减免反坦 / 防空伤害"),
    ]
    for i, (num, head, desc) in enumerate(rules):
        p = appear(t, .45 + i * .34, .65)
        if p <= 0:
            continue
        y = 310 + i * 104
        x = M + int((1 - p) * -14)
        text(d, (x, y + 2), num, 14, BRASS, mono=True, alpha=200 * p, tracking=1.2)
        text(d, (x + 44, y), head, 27, BRASS_LIGHT, bold=True, alpha=245 * p, tracking=.6)
        paragraph(d, x + 44, y + 38, desc, 18, 690, DIM, 1.35, alpha=210 * p, max_lines=2)
        d.line((x + 44, y + 84, x + 760, y + 84), fill=rgba(INK, int(22 * p)), width=1)

    # ---- diagram ----
    gx0, gx1 = 1010, 1838
    labels = ["海军线", "总部线", "预备线", "前线", "中央线", "前线", "预备线", "总部线", "海军线"]
    rows = [
        ("navy", "enemy"), ("hq", "enemy"), ("reserve", "enemy"), ("front", "enemy"),
        ("center", None), ("front", "player"), ("reserve", "player"), ("hq", "player"), ("navy", "player")
    ]
    y0, rh, gap = 212, 64, 9
    # frame
    panel(d, (930, 188, 1848, 922), (11, 17, 13, 226), (82, 85, 66, 200), 7, 1)
    for i, lab in enumerate(labels):
        y = y0 + i * (rh + gap)
        if lab == "中央线":
            d.line((996, y + rh / 2, 1808, y + rh / 2), fill=rgba(BRASS, 110), width=1)
            d.line((996, y + rh / 2 + 4, 1808, y + rh / 2 + 4), fill=rgba(BRASS, 35), width=1)
            text(d, (1180, y + 18), "══════  中 央 线  ══════", 14, BRASS_LIGHT, mono=True, alpha=175, tracking=1.6)
            continue
        text(d, (946, y + 18), lab, 15, MUTED, alpha=190, tracking=1.2)

    # cells
    cell_colors = {"player": BRASS, "enemy": RED}
    for i, (kind, side) in enumerate(rows):
        if kind == "center":
            continue
        y = y0 + i * (rh + gap)
        n = {"navy": 4, "hq": 8, "reserve": 6, "front": 6}[kind]
        avail = gx1 - gx0
        cw = (avail - (n - 1) * 6) / n
        for c in range(n):
            x = gx0 + c * (cw + 6)
            fill = (23, 34, 27, 220) if side == "player" else (39, 26, 24, 220)
            border = (88, 98, 76, 155) if side == "player" else (112, 65, 59, 155)
            d.rounded_rectangle((x, y, x + cw, y + rh), radius=3, fill=fill, outline=border, width=1)

    # token helper
    def token(row_i, col, n, side, kind, label="", icon=None):
        y = y0 + row_i * (rh + gap)
        avail = gx1 - gx0
        cw = (avail - (n - 1) * 6) / n
        x = gx0 + (col - 1) * (cw + 6)
        colr = cell_colors[side]
        d.rounded_rectangle((x + 2, y + 2, x + cw - 2, y + rh - 2), radius=3,
                            fill=rgba((30, 42, 34), 235) if side == "player" else rgba((46, 27, 25), 235),
                            outline=rgba(colr, 185), width=2)
        if icon:
            draw_icon(d, icon, x + cw / 2, y + rh / 2 - 2, 23, colr, 2)
        if label:
            text(d, (x + cw / 2, y + rh - 14), label, 9, colr, mono=True, anchor="ma", alpha=210, tracking=.6)

    # Put a legible skirmish on the board.
    token(1, 2, 8, "enemy", "hq", "HQ", "star")
    token(7, 7, 8, "player", "hq", "HQ", "star")
    token(2, 2, 6, "enemy", "reserve", "INF", "infantry")
    token(2, 3, 6, "player", "reserve", "MECH", "mobinf")
    token(3, 4, 6, "enemy", "front", "ARM", "armor")
    token(3, 6, 6, "enemy", "front", "INF", "infantry")
    token(5, 2, 6, "player", "front", "ARM", "armor")
    token(5, 4, 6, "player", "front", "INF", "infantry")
    token(5, 5, 6, "enemy", "front", "INF", "infantry")
    token(6, 2, 6, "player", "reserve", "INF", "infantry")

    # animated arrows
    prog = clamp((t - 1.0) / 6.0, 0, 1)
    # same-column advance (dashed), down the open COL C
    xcol = gx0 + 2 * ((gx1 - gx0 - 5 * 6) / 6 + 6) + ((gx1 - gx0 - 5 * 6) / 6) / 2
    y_from = y0 + 6 * (rh + gap) + 10
    y_to = y0 + 2 * (rh + gap) + 22
    yy = int(y_from + (y_to - y_from) * prog)
    for yy0 in range(int(y_from), yy, -18):
        d.line((xcol, yy0, xcol, max(yy0 - 9, yy)), fill=rgba(BLUE, 150), width=2)
    if prog > .85:
        d.polygon([(xcol, y_to + 2), (xcol - 7, y_to + 14), (xcol + 7, y_to + 14)], fill=rgba(BLUE, 210))
        text(d, (xcol + 14, y_to + 2), "同列推进", 12, BLUE, alpha=210, tracking=.8)

    # adjacent attack
    yrow = y0 + 5 * (rh + gap) + rh / 2
    cw6 = (gx1 - gx0 - 5 * 6) / 6
    xa = gx0 + 3 * (cw6 + 6) + cw6 - 2
    xb = gx0 + 4 * (cw6 + 6) + 2
    if prog > .55:
        d.line((xa, yrow, xb, yrow), fill=rgba(RED, 220), width=2)
        d.polygon([(xb, yrow), (xb - 9, yrow - 6), (xb - 9, yrow + 6)], fill=rgba(RED, 220))
        text(d, ((xa + xb) / 2, yrow - 24), "相邻", 10, RED, mono=True, anchor="ma", alpha=210)

    # overline strike from player front to enemy reserve
    if prog > .35:
        y1 = y0 + 5 * (rh + gap) + rh - 12
        y2 = y0 + 2 * (rh + gap) + 12
        xr = gx0 + 1 * (cw6 + 6) + cw6 / 2 + 4
        d.arc((xr - 46, y2, xr + 46, y1), 270, 90, fill=rgba(ORANGE, 150), width=2)
        d.line((xr + 46, y2 + (y1 - y2) * .2, xr + 46, y2 + (y1 - y2) * .55), fill=rgba(ORANGE, 155), width=2)
        text(d, (xr + 48, y2 + 28), "越线", 10, ORANGE, mono=True, alpha=200)

    # legend
    text(d, (946, 892), "■ 我方", 11, BRASS, mono=True, alpha=180)
    text(d, (1012, 892), "■ 敌方", 11, RED, mono=True, alpha=180)
    text(d, (1096, 892), "┄ 推进", 11, BLUE, mono=True, alpha=180)
    text(d, (1176, 892), "→ 攻击", 11, BRASS_LIGHT, mono=True, alpha=180)
    text(d, (W - 950, 892), "PREPARE  ·  ADVANCE  ·  BREAK THROUGH", 10, MUTED, mono=True, alpha=150, tracking=1.2)
    return base, fg


# ---------------------------------------------------------------------------
# scene 06 — keywords
# ---------------------------------------------------------------------------
def build_keyword_page(page: int, total_pages: int) -> Image.Image:
    data = json.loads((V2 / "script.json").read_text(encoding="utf-8"))
    kws = data["keywords"]
    per = 6
    chunk = kws[page * per:(page + 1) * per]
    base = ImageEnhance.Brightness(KW_BG).enhance(1.0)
    base = Image.alpha_composite(base.convert("RGBA"), alpha_gradient(W, H, 80, 130, (4, 7, 5))).convert("RGB")
    im = base.convert("RGBA")
    d = ImageDraw.Draw(im)

    text(d, (M, 122), "06 / ALL 22 KEYWORDS", 15, BRASS_LIGHT, mono=True, alpha=220, tracking=2.2)
    text(d, (M, 150), "词条一览", 68, INK, bold=True, tracking=2)
    text(d, (M + 330, 182), "每一条，都可能改写一次交火", 21, DIM, alpha=190, tracking=.8)
    text(d, (W - M, 160), f"PAGE {page + 1} / {total_pages}", 15, BRASS_LIGHT, mono=True,
         anchor="ra", alpha=210, tracking=1.8)
    text(d, (W - M, 185), f"{page * per + 1:02d}—{min(22, (page + 1) * per):02d}  /  22", 12, MUTED, mono=True,
         anchor="ra", alpha=170, tracking=1.4)

    # page progress
    for k in range(total_pages):
        x = W - M - (total_pages - 1 - k) * 36
        d.rectangle((x, 208, x + 25, 211), fill=rgba(BRASS_LIGHT if k <= page else MUTED, 215 if k <= page else 70))

    # cards
    if len(chunk) <= 4:
        coords = [(88, 280), (1000, 280), (88, 565), (1000, 565)]
        cw, ch = 832, 232
    else:
        coords = [(88, 252), (1000, 252), (88, 492), (1000, 492), (88, 732), (1000, 732)]
        cw, ch = 832, 202

    accents = [OLIVE, BRASS, BLUE, PURPLE, TEAL, ORANGE]
    for i, item in enumerate(chunk):
        x, y = coords[i]
        colr = accents[(page * 6 + i) % len(accents)]
        panel(d, (x, y, x + cw, y + ch), (17, 24, 20, 242), (84, 88, 67, 218), 7, 1)
        d.rectangle((x, y, x + 5, y + ch), fill=rgba(colr, 230))
        num = page * 6 + i + 1
        text(d, (x + 26, y + 20), f"{num:02d}", 14, colr, mono=True, alpha=210, tracking=1.2)
        text(d, (x + 74, y + 13), item["n"], 44, INK, bold=True, tracking=1.6)
        # right-side decorative index ticks
        for k in range(3):
            d.line((x + cw - 42 + k * 9, y + 22, x + cw - 42 + k * 9, y + 58), fill=rgba(colr, 70), width=1)
        paragraph(d, x + 74, y + 80, item["d"], 21, cw - 110, DIM, 1.5, alpha=228, max_lines=2)
        # small category-ish label
        text(d, (x + cw - 24, y + ch - 28), "TACTICAL KEYWORD", 9, MUTED, mono=True,
             anchor="ra", alpha=120, tracking=1.2)

    # footer
    text(d, (M, 974), "完整效果以游戏内「规则手册 → 词条」为准  ·  22 条词条全部收录", 15,
         MUTED, alpha=175, tracking=.7)
    if page == total_pages - 1:
        text(d, (W - M, 972), "22 / 22  ·  COMPLETE", 15, BRASS_LIGHT, mono=True,
             anchor="ra", alpha=220, tracking=1.4)
    return im


def build_keyword_pages():
    global KEYWORD_PAGES
    if KEYWORD_PAGES is None:
        data = json.loads((V2 / "script.json").read_text(encoding="utf-8"))
        n = math.ceil(len(data["keywords"]) / 6)
        KEYWORD_PAGES = [build_keyword_page(i, n) for i in range(n)]


def scene_keywords(sec, t):
    build_keyword_pages()
    pages = len(KEYWORD_PAGES)
    raw = t / (sec["duration"] / pages)
    idx = int(clamp(math.floor(raw), 0, pages - 1))
    local = raw - idx
    base = KEYWORD_PAGES[idx].convert("RGB")
    if idx + 1 < pages and local > .86:
        a = ease((local - .86) / .14)
        base = Image.blend(base, KEYWORD_PAGES[idx + 1].convert("RGB"), a)
    if idx > 0 and local < .10:
        a = ease(local / .10)
        base = Image.blend(KEYWORD_PAGES[idx - 1].convert("RGB"), base, a)
    fg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(fg)
    # sweeping highlight across the active page
    p = clamp(local / .55, 0, 1)
    if p < 1:
        x = int(88 + (W - 176) * p)
        d.line((x, 238, x - 34, 932), fill=rgba(BRASS_LIGHT, 38), width=2)
    # right edge "KEYWORDS" vertical text
    text(d, (W - 28, 880), "K E Y W O R D S", 10, MUTED, mono=True, anchor="rs", alpha=95, tracking=2)
    return base, fg


# ---------------------------------------------------------------------------
# scene 07 — outro
# ---------------------------------------------------------------------------
def scene_outro(sec, t):
    base = ken_burns(OUTRO_BG, t, sec["duration"], zoom=.045)
    base = Image.alpha_composite(base.convert("RGBA"), alpha_gradient(W, H, 170, 195, (4, 6, 5))).convert("RGB")
    fg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(fg)

    a0 = appear(t, .05, .8)
    for k in range(48):
        ang = k * 7.5
        d.arc((W / 2 - 310, 260 - 310, W / 2 + 310, 260 + 310), ang, ang + 2.2,
              fill=rgba(BRASS, 40 * a0), width=1)
    text(d, (W / 2, 188), "TAKE COMMAND", 17, BRASS_LIGHT, mono=True, anchor="ma", alpha=210 * a0, tracking=4.0)
    a1 = appear(t, .22, .75)
    text(d, (W / 2, 246 + (1 - a1) * 18), "战斗序列：战线", 104, INK, bold=True, anchor="ma", alpha=255 * a1, tracking=4)
    a2 = appear(t, .46, .7)
    text(d, (W / 2, 390), "ORDER OF BATTLE : FRONTLINES", 26, BRASS_LIGHT, cond=True, anchor="ma", alpha=225 * a2, tracking=6)
    a3 = appear(t, .72, .7)
    hline(d, W / 2 - 300 * a3, W / 2 + 300 * a3, 452, BRASS, 160, 2)
    text(d, (W / 2, 486), "选择阵营  ·  部署战线  ·  改写战局", 24, DIM, anchor="ma", alpha=230 * a3, tracking=1.2)

    a4 = appear(t, 1.1, .8)
    stats = [("60", "特色牌库"), ("61", "兵种模板"), ("22", "战术词条"), ("5", "展示阵营")]
    total_w = 4 * 230
    x0 = W / 2 - total_w / 2
    for i, (num, label) in enumerate(stats):
        x = x0 + i * 230
        text(d, (x + 90, 610 + (1 - a4) * 10), num, 44, BRASS_LIGHT, cond=True, anchor="ma", alpha=255 * a4)
        text(d, (x + 90, 660 + (1 - a4) * 10), label, 14, DIM, anchor="ma", alpha=220 * a4, tracking=1.1)
    a5 = appear(t, 1.8, .8)
    text(d, (W / 2, 764), "独立设计者  Viscount", 19, INK, anchor="ma", alpha=235 * a5, tracking=1.6)
    text(d, (W / 2, 810), "PROMO V2  ·  2026", 12, MUTED, mono=True, anchor="ma", alpha=150 * a5, tracking=2.0)

    # closing frame marks
    for (x, y, sx, sy) in [(M - 28, 120, 1, 1), (W - M + 28, 120, -1, 1), (M - 28, 960, 1, -1), (W - M + 28, 960, -1, -1)]:
        d.line((x, y, x + 14 * sx, y), fill=rgba(BRASS, 85), width=1)
        d.line((x, y, x, y + 14 * sy), fill=rgba(BRASS, 85), width=1)
    return base, fg


# ---------------------------------------------------------------------------
# main
# ---------------------------------------------------------------------------
SCENES = {
    "title": scene_title,
    "interface": scene_interface,
    "factions": scene_factions,
    "units1": scene_units1,
    "units2": scene_units2,
    "frontline": scene_frontline,
    "keywords": scene_keywords,
    "outro": scene_outro,
}


def get_section(timeline, t):
    for sec in timeline["sections"]:
        if sec["start"] <= t < sec["start"] + sec["duration"]:
            return sec
    return timeline["sections"][-1]


def render_frame(frame_idx, timeline):
    t = frame_idx / FPS
    sec = get_section(timeline, t)
    local = t - sec["start"]
    base, fg = SCENES[sec["id"]](sec, local)
    top_chrome(fg, sec, t / timeline["total_duration"])
    bottom_chrome(fg, sec, t / timeline["total_duration"])
    return finish(base, fg, frame_idx, sec, local, t)


def preview(frames):
    timeline = json.loads((BUILD / "timeline.json").read_text(encoding="utf-8"))
    init_assets()
    out = BUILD / "preview"
    out.mkdir(parents=True, exist_ok=True)
    for f in frames:
        im = render_frame(f, timeline)
        p = out / f"frame-{f:05d}.jpg"
        im.save(p, quality=92)
        print(p, im.size)
    # contact sheet of previews
    thumbs = [Image.open(out / f"frame-{f:05d}.jpg").resize((480, 270)) for f in frames]
    cols = 2
    rows = math.ceil(len(thumbs) / cols)
    sheet = Image.new("RGB", (cols * 480, rows * 270), (0, 0, 0))
    for i, im in enumerate(thumbs):
        sheet.paste(im, ((i % cols) * 480, (i // cols) * 270))
    sheet.save(out / "contact-sheet.jpg", quality=92)
    print(out / "contact-sheet.jpg")


def encode(start=0, end=None, out_path=None):
    timeline = json.loads((BUILD / "timeline.json").read_text(encoding="utf-8"))
    total = timeline["total_frames"]
    end = total if end is None else min(end, total)
    start = max(0, start)
    init_assets()
    out_path = Path(out_path) if out_path else BUILD / "video-only.mp4"
    ff = Path(r"D:\FormatFactory\ffmpeg.exe")
    use_nvenc = os.environ.get("OOB_NVENC", "1") == "1"
    cmd = [
        str(ff), "-y", "-hide_banner", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
        "-i", "pipe:0",
        "-an",
    ]
    if use_nvenc:
        cmd += ["-c:v", "h264_nvenc", "-preset", "p5", "-cq", "19", "-b:v", "0"]
    else:
        cmd += ["-c:v", "libx264", "-preset", "veryfast", "-crf", "19"]
    cmd += ["-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out_path)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    try:
        for i in range(start, end):
            im = render_frame(i, timeline)
            proc.stdin.write(im.tobytes())
            if (i - start) % 150 == 0:
                pct = (i - start) / max(1, end - start) * 100
                print(f"render {i}/{end}  {pct:5.1f}%", flush=True)
    finally:
        proc.stdin.close()
        code = proc.wait()
    print("ffmpeg exit", code, "->", out_path)
    if code != 0:
        raise SystemExit(code)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", nargs="*", type=int, help="frame indices to render as stills")
    ap.add_argument("--start", type=int, default=0)
    ap.add_argument("--end", type=int, default=None)
    ap.add_argument("--out", type=str, default=None)
    args = ap.parse_args()
    if args.preview is not None:
        preview(args.preview or [30, 300, 700, 1300, 2600, 4200, 5200])
    else:
        encode(args.start, args.end, args.out)


if __name__ == "__main__":
    main()
