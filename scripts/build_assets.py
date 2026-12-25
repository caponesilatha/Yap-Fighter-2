#!/usr/bin/env python3
"""
Yap Fighter — CPS-2 Pixel-Art Asset Pipeline Compiler
-----------------------------------------------------
1. Processes AI-generated concept art (Fly Bar, SS80 3-zone apartment, Logo, Portraits)
   into crisp 640x360-scale nearest-neighbor pixel-art PNGs with extracted glow masks.
2. Derives identical twin Pietro's portrait directly from Matte's AI portrait (exact same
   face, EU navy blazer + mozzarella + royal blue Bayer sunburst), and renders crisp
   Bayer-dithered CPS-2 portraits for any fighters awaiting real photos.
3. Compiles 21-frame 128x128 pixel-art sprite sheets (sheet.png + mirror-match sheet_alt.png)
   with 1px dark inked outlines, 3-tone shading, and every fighter's unique heavy weapon,
   super visuals, and strict adherence to Section 6 drawing rules.
4. Generates crisp pixel-art throwable props and arena moving-detail sprites.
5. Outputs per-fighter frames.json (hurtbox, hitbox, guardboxes) compatible with Character Gym.
"""

import glob
import json
import math
import os
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public" / "assets"
RAW_DIR = Path(
    os.environ.get(
        "YAP_RAW_ART_DIR",
        "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/3ab69b79-a7d6-4c4d-8003-d41d207c00b5",
    )
)

OUTLINE = (18, 16, 26, 255)
BAYER_4 = (
    np.array(
        [
            [0, 8, 2, 10],
            [12, 4, 14, 6],
            [3, 11, 1, 9],
            [15, 7, 13, 5],
        ],
        dtype=np.float32,
    )
    / 16.0
)

FRAME_NAMES = [
    "idle_0", "idle_1", "idle_2",
    "walk_0", "walk_1", "walk_2", "walk_3",
    "crouch", "jump",
    "normal_mid", "normal_high", "normal_low",
    "heavy_windup", "heavy_strike",
    "block", "hit", "dizzy", "knockdown",
    "throw", "super_prep", "super_active",
]


def find_raw(prefix: str):
    matches = sorted(glob.glob(str(RAW_DIR / f"{prefix}*.jpg"))) + sorted(
        glob.glob(str(RAW_DIR / f"{prefix}*.png"))
    )
    return Path(matches[-1]) if matches else None


def quantize_pixel_art(img: Image.Image, target_w: int, target_h: int, colors: int = 96) -> Image.Image:
    """Downscale to crisp arcade pixel resolution and subtly quantize for authentic CPS-2 look."""
    small = img.convert("RGB").resize((target_w, target_h), Image.Resampling.LANCZOS)
    pal = small.quantize(colors=colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
    return pal.convert("RGBA")


def flood_remove_dark_bg(img: Image.Image, threshold: int = 24) -> Image.Image:
    """Border flood-fill removal for pure black logo background (keeps interior dark outlines!)."""
    arr = np.array(img.convert("RGBA"))
    h, w, _ = arr.shape
    visited = np.zeros((h, w), dtype=bool)
    mask = np.zeros((h, w), dtype=bool)
    q = deque()

    def is_bg(y, x):
        r, g, b = int(arr[y, x, 0]), int(arr[y, x, 1]), int(arr[y, x, 2])
        return r < threshold and g < threshold and b < threshold

    for x in range(w):
        if is_bg(0, x):
            q.append((0, x)); visited[0, x] = True
        if is_bg(h - 1, x):
            q.append((h - 1, x)); visited[h - 1, x] = True
    for y in range(h):
        if is_bg(y, 0):
            q.append((y, 0)); visited[y, 0] = True
        if is_bg(y, w - 1):
            q.append((y, w - 1)); visited[y, w - 1] = True

    while q:
        y, x = q.popleft()
        mask[y, x] = True
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg(ny, nx):
                visited[ny, nx] = True
                q.append((ny, nx))

    arr[mask, 3] = 0
    ys, xs = np.where(arr[:, :, 3] > 0)
    if len(ys):
        pad = 4
        y0, y1 = max(0, ys.min() - pad), min(h, ys.max() + pad)
        x0, x1 = max(0, xs.min() - pad), min(w, xs.max() + pad)
        arr = arr[y0:y1, x0:x1]
    return Image.fromarray(arr, "RGBA")


def add_pixel_outline(img: Image.Image, color=OUTLINE) -> Image.Image:
    """Adds crisp 1px dark inked outline around non-transparent pixels on a 64x64 sprite."""
    arr = np.array(img.convert("RGBA"))
    alpha = arr[:, :, 3] > 20
    h, w = alpha.shape
    dilated = np.zeros_like(alpha)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        y0s, y1s = max(0, -dy), min(h, h - dy)
        x0s, x1s = max(0, -dx), min(w, w - dx)
        dilated[y0s + dy : y1s + dy, x0s + dx : x1s + dx] |= alpha[y0s:y1s, x0s:x1s]
    border = dilated & (~alpha)
    out = arr.copy()
    out[border] = color
    return Image.fromarray(out, "RGBA")


def build_logo():
    out_dir = PUB / "ui"
    out_dir.mkdir(parents=True, exist_ok=True)
    src = find_raw("yap_fighter_logo")
    if not src:
        print("WARN: logo raw image missing")
        return
    raw = Image.open(src).convert("RGBA")
    keyed = flood_remove_dark_bg(raw, threshold=26)
    tw = 290
    th = max(1, int(keyed.height * (tw / keyed.width)))
    px = keyed.resize((tw, th), Image.Resampling.LANCZOS)
    # Crisp alpha cutoff for sharp pixel art edges
    arr = np.array(px)
    arr[:, :, 3] = np.where(arr[:, :, 3] > 110, 255, 0)
    Image.fromarray(arr, "RGBA").save(out_dir / "logo.png")
    print(f"Built UI logo -> {out_dir / 'logo.png'} ({tw}x{th})")


def build_arenas():
    # ---- ARENA 1: FLY (960x360) ----
    fly_dir = PUB / "arenas" / "fly"
    fly_dir.mkdir(parents=True, exist_ok=True)
    fly_src = find_raw("arena_fly_stage")
    if fly_src:
        raw = Image.open(fly_src).convert("RGB")
        # Crop slightly to 8:3 aspect ratio (960x360) preserving floor + bar + neon gecko
        rw, rh = raw.size
        target_ratio = 960 / 360
        crop_h = int(rw / target_ratio)
        if crop_h <= rh:
            y0 = int((rh - crop_h) * 0.42)
            raw = raw.crop((0, y0, rw, y0 + crop_h))
        stage = quantize_pixel_art(raw, 960, 360, colors=128)
        stage.save(fly_dir / "stage.png")

        # Extract glowing emerald green neon gecko mask for heavy-hit blink!
        arr = np.array(stage)
        r = arr[:, :, 0].astype(np.int16)
        g = arr[:, :, 1].astype(np.int16)
        b = arr[:, :, 2].astype(np.int16)
        # Neon gecko sits in upper-left/mid area (x < 520, y < 175)
        yy, xx = np.mgrid[0:360, 0:960]
        is_neon = (xx < 520) & (yy < 180) & (g > 135) & ((g - r) > 28) & ((g - b) > 12)
        glow = np.zeros_like(arr)
        glow[is_neon] = [140, 255, 180, 230]
        Image.fromarray(glow, "RGBA").save(fly_dir / "neon_gecko.png")
        print(f"Built Arena Fly -> {fly_dir / 'stage.png'} + neon_gecko.png")

    # Small wall gecko (2 frames x 24x16)
    wg = Image.new("RGBA", (48, 16), (0, 0, 0, 0))
    for f in range(2):
        tile = Image.new("RGBA", (24, 16), (0, 0, 0, 0))
        d = ImageDraw.Draw(tile)
        step = 1 if f == 0 else -1
        # Body + tail + head + 4 tiny legs
        d.line([(3, 8 + step), (8, 8), (15, 7)], fill=(45, 212, 110, 255), width=2)
        d.ellipse([14, 5, 20, 10], fill=(74, 222, 128, 255))
        d.point((18, 6), fill=(15, 23, 42, 255))
        d.line([(10, 8), (9 + step, 12)], fill=(34, 197, 94, 255), width=1)
        d.line([(14, 8), (15 - step, 12)], fill=(34, 197, 94, 255), width=1)
        d.line([(10, 7), (9 - step, 3)], fill=(34, 197, 94, 255), width=1)
        d.line([(14, 7), (15 + step, 3)], fill=(34, 197, 94, 255), width=1)
        tile = add_pixel_outline(tile)
        wg.paste(tile, (f * 24, 0))
    wg.save(fly_dir / "wall_gecko.png")

    # Albanian bar owner (3 frames x 48x64: 0-1 drying glass, 2 shaking head at K.O.)
    own = Image.new("RGBA", (144, 64), (0, 0, 0, 0))
    for f in range(3):
        t = Image.new("RGBA", (24, 32), (0, 0, 0, 0))
        d = ImageDraw.Draw(t)
        hx = 12 + (-1 if f == 2 else 0)
        # Torso (white shirt + dark bar apron)
        d.rectangle([7, 15, 17, 29], fill=(235, 238, 242, 255))
        d.rectangle([8, 19, 16, 29], fill=(38, 43, 54, 255))
        # Head + moustache
        d.ellipse([hx - 4, 6, hx + 4, 14], fill=(232, 184, 148, 255))
        d.rectangle([hx - 4, 5, hx + 4, 8], fill=(42, 34, 32, 255))
        d.rectangle([hx - 2, 12, hx + 2, 13], fill=(42, 34, 32, 255))
        d.point((hx - 2, 10), fill=(18, 16, 26, 255))
        d.point((hx + 2, 10), fill=(18, 16, 26, 255))
        # Hands & glass/towel
        if f < 2:
            gx = 15 if f == 0 else 13
            d.rectangle([gx, 16, gx + 4, 22], fill=(186, 230, 253, 210))
            d.rectangle([gx - 2, 17 + f, gx + 5, 20 + f], fill=(248, 250, 252, 255))
        else:
            # Hand on forehead / shaking head
            d.rectangle([14, 10, 17, 18], fill=(232, 184, 148, 255))
        t = add_pixel_outline(t)
        own.paste(t.resize((48, 64), Image.Resampling.NEAREST), (f * 48, 0))
    own.save(fly_dir / "owner.png")

    # ---- ARENA 2: SS80 (1280x360) ----
    ss_dir = PUB / "arenas" / "ss80"
    ss_dir.mkdir(parents=True, exist_ok=True)
    b_src = find_raw("arena_ss80_balcony")
    l_src = find_raw("arena_ss80_living")
    k_src = find_raw("arena_ss80_kitchen")

    canvas = Image.new("RGBA", (1280, 360), (15, 20, 32, 255))
    zones = [(b_src, 0, 428), (l_src, 426, 428), (k_src, 852, 428)]
    for src, x0, zw in zones:
        if not src:
            continue
        raw = Image.open(src).convert("RGB")
        # Crop slightly vertical to match 428:360 aspect while keeping floor consistent at bottom
        rw, rh = raw.size
        target_r = zw / 360.0
        cur_r = rw / rh
        if cur_r > target_r:
            nw = int(rh * target_r)
            cx = (rw - nw) // 2
            raw = raw.crop((cx, 0, cx + nw, rh))
        else:
            nh = int(rw / target_r)
            cy = rh - nh  # Anchor to bottom floor!
            raw = raw.crop((0, max(0, cy), rw, rh))
        z_img = quantize_pixel_art(raw, zw, 360, colors=96)
        canvas.paste(z_img, (x0, 0))

    # Draw crisp architectural room dividers (balcony glass frame + kitchen archway pillar)
    d = ImageDraw.Draw(canvas)
    for px in (424, 850):
        d.rectangle([px - 5, 0, px + 5, 286], fill=(38, 32, 34, 255))
        d.rectangle([px - 3, 0, px + 3, 286], fill=(74, 62, 58, 255))
        d.line([(px - 5, 0), (px - 5, 286)], fill=OUTLINE, width=1)
        d.line([(px + 5, 0), (px + 5, 286)], fill=OUTLINE, width=1)

    # Subtle floor trim strip uniting the 3 zones cleanly
    # Scratch out Juan's face on one framed photo in the living room! (Section 8 moving detail)
    # Framed photo in arena_ss80_living is around living-relative x=260, y=132 -> global x=686, y=132
    d.rectangle([676, 122, 704, 152], fill=(224, 206, 178, 255), outline=(58, 38, 24, 255), width=2)
    d.ellipse([684, 129, 696, 141], fill=(220, 178, 144, 255))
    # Vigorous black marker X scratching out Juan's face!
    d.line([(682, 127), (698, 144)], fill=(15, 15, 20, 255), width=2)
    d.line([(698, 127), (682, 144)], fill=(15, 15, 20, 255), width=2)
    d.line([(683, 135), (697, 134)], fill=(15, 15, 20, 255), width=2)

    canvas.save(ss_dir / "stage.png")

    # Save exact TV screen & sofa coordinates for live Phaser overlays
    meta = {
        "tvRect": {"x": 800, "y": 168, "w": 36, "h": 26},
        "sofaPos": {"x": 584, "y": 204},
    }
    (ss_dir / "meta.json").write_text(json.dumps(meta, indent=2))
    print(f"Built Arena SS80 -> {ss_dir / 'stage.png'} (1280x360) + meta.json")

    # Penny sleeping on the sofa (2 frames x 40x24)
    ps = Image.new("RGBA", (80, 24), (0, 0, 0, 0))
    for f in range(2):
        t = Image.new("RGBA", (20, 12), (0, 0, 0, 0))
        d = ImageDraw.Draw(t)
        by = 5 + f
        # Curled golden-brown dog body + floppy ear + snout + curled tail
        d.ellipse([3, by, 15, 10], fill=(196, 138, 76, 255))
        d.ellipse([11, by - 1, 18, 9], fill=(214, 158, 94, 255))
        d.rectangle([13, by, 16, by + 3], fill=(138, 86, 44, 255))  # Floppy ear
        d.point((17, by + 2), fill=(25, 20, 22, 255))  # Nose
        d.line([(2, 8), (5, 6)], fill=(166, 108, 56, 255), width=2)  # Tail
        t = add_pixel_outline(t)
        ps.paste(t.resize((40, 24), Image.Resampling.NEAREST), (f * 40, 0))
    ps.save(ss_dir / "penny_sleep.png")


def make_bayer_bg(w: int, h: int, c1, c2, mode="sunburst") -> np.ndarray:
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    if mode == "sunburst":
        ang = np.arctan2(yy - h * 0.55, xx - w * 0.5)
        t = 0.5 + 0.5 * np.sin(ang * 10.0)
    else:
        t = ((xx + yy) / (w + h)) * 1.4
        t = np.clip(t, 0, 1)
    bayer = np.tile(BAYER_4, (h // 4 + 1, w // 4 + 1))[:h, :w]
    pick = (t > bayer).astype(np.float32)[:, :, None]
    c1a = np.array(c1, dtype=np.float32)[None, None, :]
    c2a = np.array(c2, dtype=np.float32)[None, None, :]
    rgb = c1a * (1 - pick) + c2a * pick
    alpha = np.full((h, w, 1), 255, dtype=np.uint8)
    return np.concatenate([rgb.astype(np.uint8), alpha], axis=2)


def derive_pietro_portrait(matte_src: Path, out_path: Path):
    """Derive Pietro (Matte's identical twin!) directly from Matte's AI portrait:
    keeps exact same face/hair/jawline, smoothly shifts mustard linen shirt -> EU navy jacket,
    and shifts indigo/teal background -> royal EU blue with subtle golden stars."""
    img = Image.open(matte_src).convert("RGBA").resize((128, 128), Image.Resampling.LANCZOS)
    arr = np.array(img).astype(np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    yy, xx = np.mgrid[0:128, 0:128]

    # Smooth skin detector (warm peach with r > g > b)
    is_skin = (r > 140) & (g > 92) & (b > 58) & ((r - g) > 26) & ((g - b) > 12) & (yy > 20) & (yy < 118) & (xx > 34) & (xx < 96)
    # Hair detector (warm brown in upper half)
    is_hair = (yy < 64) & (xx > 30) & (xx < 102) & (r > 40) & (r < 180) & (r >= g) & (g >= b)
    # Shirt detector: mustard/gold fabric in lower region (higher yellow than skin!)
    is_shirt = (yy > 64) & (~is_skin) & (r > 105) & (g > 78) & ((r - b) > 36) & ((g - b) > 22)
    # Background detector: cool blue/teal/purple pixels anywhere not skin/hair/shirt
    is_bg = (~is_skin) & (~is_hair) & (~is_shirt) & ((b >= r * 0.85) | (yy < 22))

    lum = (0.30 * r + 0.59 * g + 0.11 * b) / 255.0
    # Shift shirt to sleek EU Navy Blue blazer preserving natural folds & shading!
    arr[is_shirt, 0] = np.clip(lum[is_shirt] * 48 + 10, 14, 78)
    arr[is_shirt, 1] = np.clip(lum[is_shirt] * 78 + 16, 22, 118)
    arr[is_shirt, 2] = np.clip(lum[is_shirt] * 172 + 34, 52, 218)

    # Deepen cool background into EU Royal Blue
    arr[is_bg, 0] = np.clip(arr[is_bg, 0] * 0.58, 12, 130)
    arr[is_bg, 1] = np.clip(arr[is_bg, 1] * 0.72, 20, 155)
    arr[is_bg, 2] = np.clip(arr[is_bg, 2] * 1.15 + 24, 60, 238)

    out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")
    d = ImageDraw.Draw(out)
    # Tiny golden EU stars arc in upper-left corner & lapel pin
    for i in range(6):
        ang = -math.pi * 0.85 + i * 0.42
        sx = int(20 + math.cos(ang) * 11)
        sy = int(22 + math.sin(ang) * 11)
        d.rectangle([sx, sy, sx + 1, sy + 1], fill=(250, 204, 21, 255))
    d.ellipse([26, 102, 32, 108], fill=(250, 204, 21, 255), outline=OUTLINE)
    # Crisp pixel mozzarella with basil leaf resting over bottom-right corner
    d.ellipse([90, 92, 122, 122], fill=(250, 248, 238, 255), outline=OUTLINE, width=2)
    d.arc([94, 96, 118, 118], 205, 320, fill=(255, 255, 255, 255), width=2)
    d.arc([94, 96, 118, 118], 30, 130, fill=(214, 206, 186, 255), width=2)
    d.ellipse([104, 88, 114, 95], fill=(34, 197, 94, 255), outline=OUTLINE)

    quantize_pixel_art(out.convert("RGB"), 128, 128, colors=96).save(out_path)


def draw_pixel_portrait(fid: str, out_path: Path):
    """Crisp 64x64 -> 128x128 CPS-2 Bayer-dithered pixel-art portraits for fighters awaiting photos."""
    if fid == "mysterious":
        bg = make_bayer_bg(64, 64, (13, 44, 68), (20, 154, 168), "diag")
        img = Image.fromarray(bg, "RGBA")
        fg = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        d = ImageDraw.Draw(fg)
        # Shoulders & charcoal hoodie
        d.polygon([(8, 63), (16, 40), (48, 40), (56, 63)], fill=(42, 48, 62, 255))
        d.polygon([(12, 63), (18, 44), (30, 46), (26, 63)], fill=(60, 68, 86, 255))
        # Pulled-up dark hood + shadowed hidden face
        d.ellipse([16, 10, 48, 44], fill=(34, 38, 50, 255))
        d.ellipse([20, 16, 44, 42], fill=(16, 18, 26, 255))
        # Black baseball cap visor + opaque dark sunglasses with cyan glint (face 100% hidden!)
        d.rectangle([18, 17, 46, 23], fill=(22, 26, 36, 255))
        d.rectangle([16, 22, 49, 25], fill=(14, 16, 24, 255))
        # Reflective dark sunglasses
        d.rectangle([21, 26, 31, 32], fill=(12, 16, 24, 255))
        d.rectangle([33, 26, 43, 32], fill=(12, 16, 24, 255))
        d.line([(23, 27), (28, 27)], fill=(56, 189, 248, 255), width=1)
        d.line([(35, 27), (40, 27)], fill=(56, 189, 248, 255), width=1)
        # Collar hiding lower face
        d.rectangle([20, 36, 44, 44], fill=(48, 56, 72, 255))
        # Blue nitrile glove holding white/blue sanitizer spray bottle!
        d.rectangle([42, 34, 54, 54], fill=(238, 246, 255, 255))
        d.rectangle([42, 40, 54, 48], fill=(37, 99, 235, 255))
        d.rectangle([45, 28, 51, 34], fill=(56, 189, 248, 255))
        d.line([(40, 30), (45, 30)], fill=(186, 230, 253, 255), width=2)
        d.ellipse([38, 46, 52, 60], fill=(37, 130, 246, 255))
        fg = add_pixel_outline(fg)
        img.alpha_composite(fg)
        img.resize((128, 128), Image.Resampling.NEAREST).save(out_path)
    elif fid == "ale":
        bg = make_bayer_bg(64, 64, (148, 22, 28), (234, 179, 8), "sunburst")
        img = Image.fromarray(bg, "RGBA")
        fg = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        d = ImageDraw.Draw(fg)
        # Bold crimson-red tracksuit shoulders with gold collar stripes
        d.polygon([(6, 63), (14, 41), (50, 41), (58, 63)], fill=(185, 28, 28, 255))
        d.polygon([(14, 41), (24, 41), (26, 63), (10, 63)], fill=(220, 38, 38, 255))
        d.line([(24, 41), (32, 52), (40, 41)], fill=(250, 204, 21, 255), width=2)
        # Neck & Head (warm skin, distinct from Alle — no glasses, wavy dark hair)
        d.rectangle([27, 36, 37, 45], fill=(222, 174, 138, 255))
        d.ellipse([20, 14, 44, 40], fill=(240, 196, 160, 255))
        d.ellipse([18, 10, 46, 25], fill=(34, 26, 28, 255))
        d.rectangle([19, 17, 23, 28], fill=(34, 26, 28, 255))
        d.rectangle([41, 17, 45, 28], fill=(34, 26, 28, 255))
        # Wry eyebrows, eyes, relaxed smirk
        d.line([(24, 24), (29, 25)], fill=(24, 18, 22, 255), width=1)
        d.line([(35, 25), (40, 24)], fill=(24, 18, 22, 255), width=1)
        d.rectangle([25, 26, 28, 28], fill=(24, 18, 22, 255))
        d.rectangle([36, 26, 39, 28], fill=(24, 18, 22, 255))
        d.line([(28, 34), (36, 33)], fill=(140, 82, 68, 255), width=1)
        # White PS5 controller held up on left!
        d.rounded_rectangle([6, 42, 24, 54], radius=4, fill=(244, 246, 250, 255))
        d.rectangle([11, 45, 19, 52], fill=(28, 32, 42, 255))
        d.point((13, 48), fill=(56, 189, 248, 255))
        d.point((17, 48), fill=(56, 189, 248, 255))
        # Thick crimson Lenin hardcover book tucked on right
        d.rectangle([43, 40, 58, 62], fill=(153, 27, 27, 255))
        d.rectangle([44, 42, 47, 61], fill=(250, 204, 21, 255))
        fg = add_pixel_outline(fg)
        img.alpha_composite(fg)
        img.resize((128, 128), Image.Resampling.NEAREST).save(out_path)
    elif fid == "tommi":
        bg = make_bayer_bg(64, 64, (58, 66, 78), (156, 126, 86), "diag")
        img = Image.fromarray(bg, "RGBA")
        fg = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        d = ImageDraw.Draw(fg)
        # Plain unmarked slate-grey vintage wool coat (ZERO insignia or symbols!)
        d.polygon([(6, 63), (15, 40), (49, 40), (58, 63)], fill=(96, 104, 114, 255))
        d.polygon([(16, 40), (28, 42), (28, 63), (12, 63)], fill=(120, 128, 138, 255))
        d.line([(32, 42), (32, 63)], fill=(58, 64, 72, 255), width=1)
        # Neck & Head (sharp features, neatly combed brown hair)
        d.rectangle([27, 36, 37, 44], fill=(224, 178, 144, 255))
        d.ellipse([21, 14, 43, 39], fill=(242, 200, 166, 255))
        d.polygon([(20, 22), (22, 12), (43, 12), (44, 22), (38, 18), (26, 19)], fill=(86, 56, 36, 255))
        # Deadpan eyes & expression
        d.rectangle([25, 25, 28, 27], fill=(22, 18, 22, 255))
        d.rectangle([36, 25, 39, 27], fill=(22, 18, 22, 255))
        d.line([(24, 23), (29, 23)], fill=(58, 38, 26, 255), width=1)
        d.line([(35, 23), (40, 23)], fill=(58, 38, 26, 255), width=1)
        d.line([(28, 33), (36, 33)], fill=(146, 92, 74, 255), width=1)
        # Ornate gold-framed landscape painting held on left (heavy attack!)
        d.rectangle([4, 38, 23, 58], fill=(217, 164, 42, 255))
        d.rectangle([7, 41, 20, 55], fill=(96, 165, 210, 255))
        d.polygon([(7, 55), (12, 47), (16, 51), (20, 46), (20, 55)], fill=(52, 120, 72, 255))
        # Plain unmarked smooth grey rounded steel helmet under right arm (ZERO symbols!)
        d.chord([41, 42, 60, 58], 180, 360, fill=(108, 116, 124, 255))
        d.rectangle([39, 49, 61, 52], fill=(86, 94, 102, 255))
        fg = add_pixel_outline(fg)
        img.alpha_composite(fg)
        img.resize((128, 128), Image.Resampling.NEAREST).save(out_path)


# =============================================================================
# 10 FIGHTER PIXEL-ART SPRITE DEFINITIONS (64x64 -> 128x128 @ 2x NEAREST)
# =============================================================================
FIGHTER_STYLES = {
    "alle": {
        "skin": (240, 194, 158), "skin_s": (208, 158, 124),
        "hair": (40, 32, 30), "hair_style": "short_glasses",
        "top": (92, 114, 70), "top_s": (64, 82, 48), "top_hi": (124, 148, 96),
        "pants": (48, 54, 68), "pants_s": (32, 36, 48),
        "shoes": (220, 68, 96), "accent": (244, 114, 182),
        "heavy": "kitchen_blade", "super": "pink_worm",
    },
    "gere": {
        "skin": (236, 192, 158), "skin_s": (204, 158, 126),
        "hair": (26, 28, 38), "hair_style": "spiky",
        "top": (32, 44, 64), "top_s": (20, 28, 44), "top_hi": (34, 211, 238),
        "pants": (28, 34, 46), "pants_s": (18, 22, 32),
        "shoes": (34, 211, 238), "accent": (56, 189, 248),
        "heavy": "keyboard", "super": "racing_bike",
    },
    "gabri": {
        "skin": (236, 188, 152), "skin_s": (202, 152, 118),
        "hair": (34, 30, 34), "hair_style": "swept",
        "top": (38, 50, 74), "top_s": (24, 32, 50), "top_hi": (58, 74, 108),
        "pants": (30, 34, 44), "pants_s": (20, 22, 30),
        "shoes": (52, 42, 38), "accent": (34, 197, 94),
        "heavy": "laptop", "super": "chart_lightning",
    },
    "nick": {
        "skin": (238, 190, 154), "skin_s": (206, 156, 122),
        "hair": (96, 58, 34), "hair_style": "curly",
        "top": (240, 242, 248), "top_s": (202, 208, 220), "top_hi": (255, 255, 255),
        "pants": (54, 96, 154), "pants_s": (36, 66, 112),
        "shoes": (46, 48, 58), "accent": (245, 158, 11),
        "crossbody": True,
        "heavy": "giant_joint", "super": "ghost_phase",
    },
    "andre": {
        "skin": (238, 192, 156), "skin_s": (206, 158, 124),
        "hair": (118, 68, 38), "hair_style": "wavy",
        "top": (38, 68, 128), "top_s": (26, 46, 92), "top_hi": (220, 62, 62),
        "pants": (74, 80, 92), "pants_s": (52, 56, 66),
        "shoes": (232, 236, 242), "accent": (56, 189, 248),
        "heavy": "tripod", "super": "camera_flash",
    },
    "mysterious": {
        "skin": (26, 28, 38), "skin_s": (16, 18, 26),  # Face completely hidden in hood shadow!
        "hair": (22, 24, 34), "hair_style": "hood_shades",
        "top": (48, 54, 68), "top_s": (30, 34, 46), "top_hi": (72, 82, 102),
        "pants": (34, 38, 48), "pants_s": (22, 24, 32),
        "shoes": (96, 74, 56), "accent": (37, 130, 246),
        "blue_gloves": True,
        "heavy": "protest_sign", "super": "sanitizer_beam",
    },
    "ale": {
        # Very different bold crimson-red palette from Alle's olive green!
        "skin": (238, 194, 160), "skin_s": (204, 158, 126),
        "hair": (36, 28, 30), "hair_style": "wavy",
        "top": (196, 32, 36), "top_s": (142, 20, 24), "top_hi": (250, 204, 21),
        "pants": (42, 34, 38), "pants_s": (26, 20, 24),
        "shoes": (238, 240, 246), "accent": (250, 204, 21),
        "heavy": "lenin_book", "super": "sun_armchair",
    },
    "matte": {
        # Twin of Pietro — exact same head/hair/skin, bohemian mustard linen shirt!
        "skin": (234, 186, 148), "skin_s": (198, 150, 114),
        "hair": (110, 72, 42), "hair_style": "twin_short",
        "top": (214, 166, 62), "top_s": (168, 122, 38), "top_hi": (244, 206, 108),
        "pants": (92, 74, 58), "pants_s": (64, 50, 38),
        "shoes": (122, 84, 52), "accent": (168, 85, 247),
        "heavy": "palm_strike", "super": "psychedelic",
    },
    "pietro": {
        # Twin of Matte — exact same head/hair/skin, Brussels EU navy blazer & tie!
        "skin": (234, 186, 148), "skin_s": (198, 150, 114),
        "hair": (110, 72, 42), "hair_style": "twin_short",
        "top": (30, 56, 118), "top_s": (18, 36, 82), "top_hi": (242, 246, 252),
        "pants": (28, 42, 78), "pants_s": (18, 28, 54),
        "shoes": (68, 44, 32), "accent": (250, 204, 21),
        "heavy": "headbutt", "super": "mozzarella_feast",
    },
    "tommi": {
        # Plain unmarked grey vintage wool coat — ZERO symbols/salute anywhere!
        "skin": (240, 198, 164), "skin_s": (208, 164, 132),
        "hair": (92, 62, 40), "hair_style": "combed",
        "top": (112, 118, 126), "top_s": (78, 84, 92), "top_hi": (146, 152, 160),
        "pants": (72, 76, 82), "pants_s": (48, 52, 58),
        "shoes": (40, 38, 42), "accent": (217, 164, 42),
        "heavy": "framed_painting", "super": "plain_coat_helmet",
    },
}


def draw_thick_seg(d: ImageDraw.ImageDraw, p1, p2, r: int, color):
    x1, y1 = int(p1[0]), int(p1[1])
    x2, y2 = int(p2[0]), int(p2[1])
    d.line([(x1, y1), (x2, y2)], fill=color + (255,), width=r * 2)
    d.ellipse([x1 - r, y1 - r, x1 + r, y1 + r], fill=color + (255,))
    d.ellipse([x2 - r, y2 - r, x2 + r, y2 + r], fill=color + (255,))


def render_fighter_frame(fid: str, st: dict, frame_name: str) -> Image.Image:
    """Renders one 64x64 pixel-art frame with crisp 1px outline, upscaled 2x -> 128x128."""
    c = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    d = ImageDraw.Draw(c)

    # Base fighting stance anchor: feet at y = 59, center x = 28 (facing RIGHT!)
    hip = [27, 37]
    sh = [28, 22]
    hd = [29, 13]
    l_knee, l_foot = [22, 48], [19, 58]
    r_knee, r_foot = [33, 48], [36, 58]
    l_elb, l_hand = [22, 28], [27, 25]
    r_elb, r_hand = [34, 29], [40, 24]
    weapon = None
    super_fx = None
    dry_skin = False
    helmet_on = False

    if frame_name == "idle_1":
        hip[1] += 1; sh[1] += 1; hd[1] += 1; r_hand[1] += 1; l_hand[1] += 1
    elif frame_name == "idle_2":
        hip[1] -= 1; sh[1] -= 1; hd[1] -= 1; r_hand[0] += 1
    elif frame_name == "walk_0":
        l_foot = [15, 58]; l_knee = [19, 48]; r_foot = [38, 56]; r_knee = [34, 47]
        r_hand = [41, 25]; l_hand = [24, 27]
    elif frame_name == "walk_1":
        l_foot = [25, 57]; l_knee = [26, 47]; r_foot = [31, 58]; r_knee = [30, 48]
    elif frame_name == "walk_2":
        l_foot = [37, 56]; l_knee = [34, 47]; r_foot = [16, 58]; r_knee = [20, 48]
        r_hand = [38, 26]; l_hand = [30, 24]
    elif frame_name == "walk_3":
        l_foot = [29, 58]; l_knee = [29, 48]; r_foot = [24, 56]; r_knee = [26, 46]
    elif frame_name == "crouch":
        hip = [26, 46]; sh = [29, 34]; hd = [31, 25]
        l_knee, l_foot = [19, 52], [18, 58]
        r_knee, r_foot = [37, 51], [35, 58]
        l_elb, l_hand = [24, 39], [31, 36]
        r_elb, r_hand = [36, 39], [42, 35]
    elif frame_name == "jump":
        hip = [28, 30]; sh = [29, 17]; hd = [30, 9]
        l_knee, l_foot = [22, 38], [18, 45]
        r_knee, r_foot = [37, 36], [33, 44]
        l_elb, l_hand = [20, 21], [23, 15]
        r_elb, r_hand = [37, 20], [41, 14]
    elif frame_name == "normal_mid":
        sh = [31, 22]; hd = [32, 13]
        r_elb, r_hand = [41, 23], [54, 23]
        l_elb, l_hand = [21, 26], [24, 25]
        r_foot = [38, 58]
    elif frame_name == "normal_high":
        sh = [25, 22]; hd = [25, 13]
        r_knee, r_foot = [39, 32], [53, 18]
        l_foot = [22, 58]
        r_hand = [32, 26]; l_hand = [18, 25]
    elif frame_name == "normal_low":
        hip = [25, 48]; sh = [24, 37]; hd = [24, 28]
        l_knee, l_foot = [18, 53], [16, 58]
        r_knee, r_foot = [39, 54], [55, 56]
        l_hand = [17, 52]; r_hand = [33, 38]
    elif frame_name == "heavy_windup":
        sh = [24, 23]; hd = [24, 14]
        r_elb, r_hand = [17, 20], [14, 14]
        l_elb, l_hand = [31, 25], [36, 23]
        weapon = ("windup", st["heavy"])
    elif frame_name == "heavy_strike":
        sh = [33, 23]; hd = [35, 14]
        r_elb, r_hand = [43, 24], [52, 24]
        l_elb, l_hand = [22, 27], [20, 28]
        r_foot = [40, 58]
        if st["heavy"] == "headbutt":
            sh = [36, 25]; hd = [45, 19]; r_hand = [32, 30]; l_hand = [26, 30]
        weapon = ("strike", st["heavy"])
    elif frame_name == "block":
        sh = [26, 23]; hd = [26, 14]
        r_elb, r_hand = [34, 28], [35, 17]
        l_elb, l_hand = [30, 29], [32, 18]
    elif frame_name == "hit":
        sh = [22, 24]; hd = [19, 15]
        r_elb, r_hand = [31, 24], [36, 17]
        l_elb, l_hand = [16, 27], [13, 20]
        r_foot = [33, 58]; l_foot = [15, 58]
    elif frame_name == "dizzy":
        sh = [26, 25]; hd = [28, 16]
        r_elb, r_hand = [34, 34], [36, 40]
        l_elb, l_hand = [20, 34], [18, 40]
    elif frame_name == "knockdown":
        hip = [30, 53]; sh = [17, 52]; hd = [10, 50]
        l_knee, l_foot = [41, 54], [52, 57]
        r_knee, r_foot = [43, 51], [54, 55]
        l_elb, l_hand = [15, 56], [8, 57]
        r_elb, r_hand = [24, 54], [30, 57]
    elif frame_name == "throw":
        sh = [32, 23]; hd = [33, 14]
        r_elb, r_hand = [42, 22], [51, 21]
        l_elb, l_hand = [22, 27], [20, 30]
        r_foot = [39, 58]
    elif frame_name == "super_prep":
        hip = [27, 40]; sh = [27, 25]; hd = [28, 16]
        r_elb, r_hand = [37, 25], [39, 17]
        l_elb, l_hand = [17, 25], [15, 17]
        super_fx = "prep"
    elif frame_name == "super_active":
        sh = [33, 23]; hd = [34, 14]
        r_elb, r_hand = [43, 24], [52, 24]
        super_fx = st["super"]
        if st["super"] == "sun_armchair":
            dry_skin = True
        elif st["super"] == "plain_coat_helmet":
            helmet_on = True

    skin = (196, 146, 114) if dry_skin else st["skin"]
    skin_s = (158, 110, 82) if dry_skin else st["skin_s"]
    glove_col = (37, 130, 246) if st.get("blue_gloves") else skin
    glove_s = (26, 94, 192) if st.get("blue_gloves") else skin_s

    # Special background element: Gere's racing bike or Ale's armchair
    if super_fx == "racing_bike":
        # Road racing bike under Gere!
        d.ellipse([8, 43, 24, 59], outline=(40, 46, 58, 255), width=2)
        d.ellipse([40, 43, 56, 59], outline=(40, 46, 58, 255), width=2)
        d.line([(16, 51), (29, 41), (46, 40), (48, 51)], fill=(34, 211, 238, 255), width=2)
        d.line([(29, 41), (34, 51), (16, 51)], fill=(34, 211, 238, 255), width=2)
        d.line([(46, 40), (49, 34), (44, 34)], fill=(226, 232, 240, 255), width=2)
        hip = [26, 36]; sh = [35, 25]; hd = [42, 18]
        r_hand = [48, 34]; l_hand = [46, 35]
        l_foot = [34, 51]; r_foot = [32, 48]
    elif super_fx == "sun_armchair":
        # Sunny wooden armchair behind Ale
        d.rounded_rectangle([12, 24, 36, 56], radius=3, fill=(180, 96, 44, 255))
        d.rectangle([16, 44, 44, 54], fill=(214, 132, 68, 255))
        d.rectangle([14, 54, 18, 59], fill=(116, 62, 28, 255))
        d.rectangle([40, 54, 44, 59], fill=(116, 62, 28, 255))
        hip = [28, 44]; sh = [24, 32]; hd = [25, 22]

    # Back arm & Back leg
    draw_thick_seg(d, sh, l_elb, 2, st["top_s"])
    draw_thick_seg(d, l_elb, l_hand, 2, glove_s)
    draw_thick_seg(d, hip, l_knee, 3, st["pants_s"])
    draw_thick_seg(d, l_knee, l_foot, 2, st["pants_s"])
    d.ellipse([l_foot[0] - 2, l_foot[1] - 2, l_foot[0] + 5, l_foot[1] + 2], fill=st["shoes"] + (255,))

    # Torso (layered 3-tone shading)
    if frame_name == "knockdown":
        draw_thick_seg(d, sh, hip, 4, st["top"])
    else:
        pts = [
            (sh[0] - 6, sh[1] - 1), (sh[0] + 6, sh[1] - 1),
            (hip[0] + 5, hip[1] + 2), (hip[0] - 5, hip[1] + 2),
        ]
        d.polygon(pts, fill=st["top"] + (255,))
        # Highlight chest panel
        d.polygon([(sh[0] - 1, sh[1]), (sh[0] + 5, sh[1]), (hip[0] + 4, hip[1]), (hip[0] - 1, hip[1])], fill=st["top_hi"] + (255,))
        # Nick's iconic crossbody strap
        if st.get("crossbody"):
            d.line([(sh[0] - 4, sh[1]), (hip[0] + 4, hip[1] + 1)], fill=(28, 30, 38, 255), width=2)
        # Tommi's plain grey WW2 overcoat skirt during super! (Plain unmarked grey, zero symbols!)
        if helmet_on:
            d.polygon([(hip[0] - 6, hip[1]), (hip[0] + 6, hip[1]), (hip[0] + 8, 52), (hip[0] - 8, 52)], fill=(102, 108, 116, 255))

    # Front leg
    draw_thick_seg(d, hip, r_knee, 3, st["pants"])
    draw_thick_seg(d, r_knee, r_foot, 2, st["pants"])
    d.ellipse([r_foot[0] - 2, r_foot[1] - 2, r_foot[0] + 5, r_foot[1] + 2], fill=st["shoes"] + (255,))

    # Head + Hair
    hx, hy = hd
    d.ellipse([hx - 5, hy - 5, hx + 5, hy + 5], fill=skin + (255,))
    # Hair styles
    hs = st["hair_style"]
    hc = st["hair"] + (255,)
    if helmet_on:
        # Tommi's plain unmarked smooth grey vintage helmet (NO symbols!)
        d.chord([hx - 7, hy - 8, hx + 7, hy + 2], 180, 360, fill=(108, 116, 124, 255))
        d.line([(hx - 7, hy - 3), (hx + 7, hy - 3)], fill=(78, 84, 92, 255), width=1)
    elif hs == "hood_shades":
        d.ellipse([hx - 6, hy - 6, hx + 6, hy + 5], fill=(42, 48, 62, 255))
        d.ellipse([hx - 3, hy - 3, hx + 5, hy + 4], fill=(16, 18, 26, 255))
        d.line([(hx - 3, hy - 3), (hx + 7, hy - 3)], fill=(14, 16, 24, 255), width=2)
        d.rectangle([hx, hy - 1, hx + 5, hy + 1], fill=(56, 189, 248, 255))
    elif hs == "curly":
        for ox, oy in ((-4, -4), (-1, -6), (2, -6), (4, -4), (-5, -1)):
            d.ellipse([hx + ox - 2, hy + oy - 2, hx + ox + 2, hy + oy + 2], fill=hc)
    elif hs == "spiky":
        d.polygon([(hx - 6, hy - 2), (hx - 5, hy - 7), (hx - 1, hy - 6), (hx + 1, hy - 9), (hx + 4, hy - 6), (hx + 6, hy - 7), (hx + 5, hy - 1)], fill=hc)
    elif hs == "swept":
        d.polygon([(hx - 7, hy - 2), (hx - 4, hy - 7), (hx + 4, hy - 7), (hx + 6, hy - 3), (hx - 2, hy - 3)], fill=hc)
    else:
        d.chord([hx - 6, hy - 6, hx + 6, hy + 1], 180, 360, fill=hc)
        d.rectangle([hx - 5, hy - 3, hx - 2, hy + 1], fill=hc)

    # Eyes (except hidden-face Mysterious One)
    if hs != "hood_shades":
        d.point((hx + 2, hy - 1), fill=(18, 16, 26, 255))
        if hs == "short_glasses":
            d.rectangle([hx, hy - 2, hx + 4, hy + 1], outline=(24, 24, 32, 255), width=1)

    # Front Arm
    draw_thick_seg(d, sh, r_elb, 2, st["top"])
    draw_thick_seg(d, r_elb, r_hand, 2, glove_col)

    # Heavy Attack Weapons (DECIDED / DEFAULT per fighter!)
    if weapon:
        phase, kind = weapon
        wx, wy = r_hand
        if kind == "kitchen_blade":
            if phase == "windup":
                d.polygon([(wx, wy), (wx - 4, wy - 10), (wx + 2, wy - 9)], fill=(226, 232, 240, 255))
            else:
                d.polygon([(wx, wy - 2), (wx + 11, wy - 1), (wx + 9, wy + 3), (wx, wy + 2)], fill=(226, 232, 240, 255))
        elif kind == "keyboard":
            dx = -10 if phase == "windup" else 2
            d.rectangle([wx + dx, wy - 4, wx + dx + 10, wy + 2], fill=(42, 48, 62, 255))
            d.line([(wx + dx + 1, wy - 2), (wx + dx + 9, wy - 2)], fill=(56, 189, 248, 255), width=1)
        elif kind == "laptop":
            dx = -10 if phase == "windup" else 1
            d.rectangle([wx + dx, wy - 5, wx + dx + 10, wy + 3], fill=(148, 163, 184, 255))
        elif kind == "giant_joint":
            # Comic oversized rolled paper cone with glowing amber tip
            dx = -10 if phase == "windup" else 1
            d.polygon([(wx + dx, wy - 1), (wx + dx + 11, wy - 4), (wx + dx + 11, wy + 2), (wx + dx, wy + 1)], fill=(244, 240, 224, 255))
            d.rectangle([wx + dx + 10, wy - 3, wx + dx + 12, wy + 1], fill=(249, 115, 22, 255))
        elif kind == "tripod":
            dx = -8 if phase == "windup" else 2
            d.line([(wx, wy), (wx + dx + 10, wy - 5)], fill=(71, 85, 105, 255), width=2)
            d.line([(wx, wy), (wx + dx + 10, wy + 3)], fill=(100, 116, 139, 255), width=2)
        elif kind == "protest_sign":
            d.line([(wx, wy + 4), (wx + 4, wy - 10)], fill=(146, 98, 56, 255), width=2)
            d.rectangle([wx - 2, wy - 16, wx + 11, wy - 7], fill=(248, 250, 252, 255))
            d.line([(wx, wy - 13), (wx + 9, wy - 13)], fill=(220, 38, 38, 255), width=2)
        elif kind == "lenin_book":
            dx = -9 if phase == "windup" else 1
            d.rectangle([wx + dx, wy - 6, wx + dx + 9, wy + 4], fill=(185, 28, 28, 255))
            d.line([(wx + dx + 2, wy - 4), (wx + dx + 2, wy + 2)], fill=(250, 204, 21, 255), width=1)
        elif kind == "palm_strike":
            if phase == "strike":
                d.ellipse([wx - 2, wy - 5, wx + 9, wy + 5], fill=(250, 204, 21, 200))
        elif kind == "framed_painting":
            dx = -10 if phase == "windup" else 1
            d.rectangle([wx + dx, wy - 7, wx + dx + 10, wy + 5], fill=(217, 164, 42, 255))
            d.rectangle([wx + dx + 2, wy - 5, wx + dx + 8, wy + 3], fill=(56, 142, 92, 255))

    # Super Active Unique Props!
    if super_fx == "pink_worm":
        # Alle's giant bendy goofy ringed pink rubber toy worm! (Section 6.1 drawing rules!)
        wx, wy = r_hand
        pts = [(wx, wy), (wx + 5, wy - 5), (wx + 11, wy - 2), (wx + 16, wy - 7)]
        for i in range(len(pts) - 1):
            draw_thick_seg(d, pts[i], pts[i + 1], 3, (244, 114, 182))
        # Body rings
        for rx, ry in ((wx + 3, wy - 3), (wx + 8, wy - 3), (wx + 13, wy - 5)):
            d.line([(rx, ry - 3), (rx, ry + 3)], fill=(190, 24, 93, 255), width=1)
        # Goofy googly eyes on tip!
        d.ellipse([wx + 14, wy - 10, wx + 18, wy - 6], fill=(255, 255, 255, 255))
        d.point((wx + 16, wy - 8), fill=(18, 16, 26, 255))
    elif super_fx == "chart_lightning":
        # Gabri holding open glowing laptop
        d.rectangle([r_hand[0] - 4, r_hand[1] - 4, r_hand[0] + 6, r_hand[1] + 2], fill=(148, 163, 184, 255))
        d.rectangle([r_hand[0] - 2, r_hand[1] - 11, r_hand[0] + 6, r_hand[1] - 4], fill=(34, 197, 94, 255))
    elif super_fx == "camera_flash":
        d.rectangle([r_hand[0] - 4, r_hand[1] - 4, r_hand[0] + 4, r_hand[1] + 2], fill=(30, 41, 59, 255))
        d.ellipse([r_hand[0] + 2, r_hand[1] - 8, r_hand[0] + 12, r_hand[1] + 2], fill=(254, 249, 195, 230))
    elif super_fx == "sanitizer_beam":
        d.rectangle([r_hand[0] - 3, r_hand[1] - 4, r_hand[0] + 4, r_hand[1] + 4], fill=(238, 246, 255, 255))
        d.rectangle([r_hand[0] - 1, r_hand[1] - 7, r_hand[0] + 5, r_hand[1] - 4], fill=(56, 189, 248, 255))
    elif super_fx == "mozzarella_feast":
        d.ellipse([r_hand[0] - 4, r_hand[1] - 5, r_hand[0] + 4, r_hand[1] + 3], fill=(252, 250, 240, 255))
    elif super_fx == "prep":
        d.ellipse([10, 10, 48, 56], outline=st["accent"] + (220,), width=2)
    elif frame_name == "dizzy":
        for sx, sy in ((hx - 6, hy - 8), (hx, hy - 10), (hx + 6, hy - 8)):
            d.rectangle([sx, sy, sx + 2, sy + 2], fill=(250, 204, 21, 255))

    # Crisp 1px CPS-2 dark outline before 2x nearest-neighbor upscale!
    outlined = add_pixel_outline(c)
    return outlined.resize((128, 128), Image.Resampling.NEAREST)


def make_alt_palette(sheet: Image.Image, shift_deg: float = 135.0) -> Image.Image:
    """Generates mirror-match P2 alternate outfit palette while preserving skin & dark outlines."""
    arr = np.array(sheet.convert("RGBA")).astype(np.float32)
    rgb = arr[:, :, :3] / 255.0
    a = arr[:, :, 3]
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]

    # Identify pixels to recolor: non-transparent, not dark outline, not warm skin tone
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    diff = mx - mn
    is_skin = (r > 0.65) & (g > 0.45) & (b > 0.30) & (r > g) & (g > b) & ((r - b) < 0.45)
    is_dark = mx < 0.16
    mask = (a > 128) & (~is_skin) & (~is_dark)

    # Rotate RGB channels via crisp hue rotation matrix
    ang = math.radians(shift_deg)
    cosA = math.cos(ang)
    sinA = math.sin(ang)
    # Standard luminance-preserving hue rotation
    m00 = cosA + (1 - cosA) / 3
    m01 = (1 - cosA) / 3 - math.sqrt(1 / 3) * sinA
    m02 = (1 - cosA) / 3 + math.sqrt(1 / 3) * sinA
    m10 = (1 - cosA) / 3 + math.sqrt(1 / 3) * sinA
    m11 = cosA + (1 - cosA) / 3
    m12 = (1 - cosA) / 3 - math.sqrt(1 / 3) * sinA
    m20 = (1 - cosA) / 3 - math.sqrt(1 / 3) * sinA
    m21 = (1 - cosA) / 3 + math.sqrt(1 / 3) * sinA
    m22 = cosA + (1 - cosA) / 3

    nr = np.clip(r * m00 + g * m01 + b * m02, 0, 1)
    ng = np.clip(r * m10 + g * m11 + b * m12, 0, 1)
    nb = np.clip(r * m20 + g * m21 + b * m22, 0, 1)

    out = arr.copy()
    out[mask, 0] = nr[mask] * 255.0
    out[mask, 1] = ng[mask] * 255.0
    out[mask, 2] = nb[mask] * 255.0
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA")


def build_fighters():
    matte_raw = find_raw("portrait_matte")
    for idx, (fid, st) in enumerate(FIGHTER_STYLES.items()):
        fdir = PUB / "fighters" / fid
        fdir.mkdir(parents=True, exist_ok=True)

        # 1. Portrait (128x128 crisp pixel art)
        raw_p = find_raw(f"portrait_{fid}")
        if raw_p:
            quantize_pixel_art(Image.open(raw_p), 128, 128, colors=96).save(fdir / "portrait.png")
        elif fid == "pietro" and matte_raw:
            derive_pietro_portrait(matte_raw, fdir / "portrait.png")
        else:
            draw_pixel_portrait(fid, fdir / "portrait.png")

        # 2. 21-frame 128x128 Sprite Sheet + Mirror Alt Palette Sheet
        sheet = Image.new("RGBA", (128 * len(FRAME_NAMES), 128), (0, 0, 0, 0))
        frames_meta = {}
        for i, fname in enumerate(FRAME_NAMES):
            frame_img = render_fighter_frame(fid, st, fname)
            sheet.paste(frame_img, (i * 128, 0))

            # Derive tight default per-frame Hurtbox / Hitbox / Guardboxes (editable in Character Gym!)
            is_crouch = fname in ("crouch", "normal_low")
            is_kd = fname == "knockdown"
            hurt = (
                {"x": 16, "y": 96, "w": 96, "h": 26}
                if is_kd
                else ({"x": 38, "y": 54, "w": 46, "h": 66} if is_crouch else {"x": 38, "y": 20, "w": 44, "h": 100})
            )
            hitbox = None
            if fname == "normal_mid":
                hitbox = {"x": 66, "y": 38, "w": 52, "h": 24}
            elif fname == "normal_high":
                hitbox = {"x": 64, "y": 20, "w": 54, "h": 28}
            elif fname == "normal_low":
                hitbox = {"x": 64, "y": 92, "w": 56, "h": 28}
            elif fname == "heavy_strike":
                hitbox = {"x": 64, "y": 26, "w": 60, "h": 44}
            elif fname == "super_active":
                hitbox = {"x": 62, "y": 24, "w": 64, "h": 64}

            frames_meta[fname] = {
                "index": i,
                "hurtbox": hurt,
                "hitbox": hitbox,
                "guard": {
                    "high": {"x": 54, "y": 20, "w": 32, "h": 34},
                    "mid": {"x": 54, "y": 50, "w": 32, "h": 36},
                    "low": {"x": 54, "y": 84, "w": 32, "h": 36},
                },
            }

        sheet.save(fdir / "sheet.png")
        make_alt_palette(sheet, 130 + idx * 17).save(fdir / "sheet_alt.png")
        (fdir / "frames.json").write_text(
            json.dumps({"fighterId": fid, "frameWidth": 128, "frameHeight": 128, "frames": frames_meta}, indent=2)
        )
        print(f"Built Fighter [{fid}] -> portrait.png + sheet.png + sheet_alt.png + frames.json")


def save_prop(name: str, w: int, h: int, draw_fn, scale: int = 2):
    out_dir = PUB / "props"
    out_dir.mkdir(parents=True, exist_ok=True)
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(img))
    img = add_pixel_outline(img)
    img.resize((w * scale, h * scale), Image.Resampling.NEAREST).save(out_dir / f"{name}.png")


def build_props():
    # 1. Penny running dog (Alle)
    def d_penny(d):
        d.ellipse([4, 6, 16, 13], fill=(198, 140, 78, 255))
        d.ellipse([13, 3, 21, 10], fill=(216, 160, 96, 255))
        d.rectangle([14, 4, 17, 8], fill=(138, 86, 44, 255))
        d.point((19, 5), fill=(20, 18, 24, 255))
        d.line([(2, 7), (5, 8)], fill=(176, 118, 60, 255), width=2)
        d.line([(6, 12), (4, 16)], fill=(176, 118, 60, 255), width=2)
        d.line([(14, 12), (17, 16)], fill=(176, 118, 60, 255), width=2)
    save_prop("penny", 24, 18, d_penny)

    # 2. Claude Code mini-robot companion (Gere)
    def d_bot(d):
        d.rounded_rectangle([4, 4, 16, 13], radius=2, fill=(224, 122, 82, 255))
        d.rectangle([6, 6, 14, 10], fill=(24, 30, 44, 255))
        d.rectangle([7, 7, 9, 9], fill=(56, 189, 248, 255))
        d.rectangle([11, 7, 13, 9], fill=(56, 189, 248, 255))
        d.line([(10, 1), (10, 4)], fill=(148, 163, 184, 255), width=1)
        d.rectangle([5, 13, 8, 16], fill=(180, 92, 58, 255))
        d.rectangle([12, 13, 15, 16], fill=(180, 92, 58, 255))
    save_prop("claude_bot", 20, 18, d_bot)

    # 3. Banknotes bundle (Gabri)
    def d_notes(d):
        d.rectangle([3, 5, 17, 13], fill=(34, 197, 94, 255))
        d.rectangle([5, 7, 15, 11], fill=(134, 239, 172, 255))
        d.rectangle([9, 5, 11, 13], fill=(250, 204, 21, 255))
    save_prop("banknotes", 20, 18, d_notes)

    # 4. Belt (Nick — light base tinted per throw in Phaser!)
    def d_belt(d):
        d.arc([2, 3, 18, 15], 0, 360, fill=(240, 240, 240, 255), width=3)
        d.rectangle([14, 7, 19, 12], fill=(250, 204, 21, 255))
    save_prop("belt", 22, 18, d_belt)

    # 5. Drone (Andre)
    def d_drone(d):
        d.rectangle([7, 7, 17, 12], fill=(203, 213, 225, 255))
        d.rectangle([10, 9, 14, 13], fill=(30, 41, 59, 255))
        d.point((12, 11), fill=(56, 189, 248, 255))
        d.line([(2, 6), (9, 6)], fill=(148, 163, 184, 255), width=2)
        d.line([(15, 6), (22, 6)], fill=(148, 163, 184, 255), width=2)
        d.line([(6, 6), (8, 9)], fill=(71, 85, 105, 255), width=1)
        d.line([(18, 6), (16, 9)], fill=(71, 85, 105, 255), width=1)
    save_prop("drone", 24, 16, d_drone)

    # 6. Cigarette & Bottle (Mysterious One)
    def d_cig(d):
        d.rectangle([3, 7, 14, 10], fill=(248, 250, 252, 255))
        d.rectangle([3, 7, 7, 10], fill=(217, 144, 62, 255))
        d.rectangle([14, 7, 17, 10], fill=(249, 115, 22, 255))
    save_prop("cigarette", 20, 16, d_cig)

    def d_bottle(d):
        d.rectangle([3, 5, 13, 12], fill=(52, 148, 86, 255))
        d.rectangle([13, 7, 18, 10], fill=(74, 184, 112, 255))
        d.rectangle([6, 6, 11, 11], fill=(244, 236, 214, 255))
    save_prop("bottle", 20, 16, d_bottle)

    # 7. Red Sickle & Red Hammer (Ale)
    def d_sickle(d):
        d.arc([4, 2, 17, 14], 210, 80, fill=(220, 38, 38, 255), width=3)
        d.line([(5, 15), (9, 11)], fill=(250, 204, 21, 255), width=2)
    save_prop("sickle", 20, 18, d_sickle)

    def d_hammer(d):
        d.line([(4, 14), (13, 5)], fill=(250, 204, 21, 255), width=2)
        d.rectangle([10, 3, 18, 9], fill=(220, 38, 38, 255))
    save_prop("hammer", 20, 18, d_hammer)

    # 8. Physics Book (Matte)
    def d_book(d):
        d.rectangle([4, 3, 16, 15], fill=(37, 99, 235, 255))
        d.rectangle([6, 5, 14, 13], fill=(59, 130, 246, 255))
        d.line([(4, 14), (16, 14)], fill=(248, 250, 252, 255), width=2)
        d.ellipse([8, 7, 12, 11], outline=(250, 204, 21, 255), width=1)
    save_prop("physics_book", 20, 18, d_book)

    # 9. Mozzarella (Pietro)
    def d_mozz(d):
        d.ellipse([4, 4, 16, 15], fill=(252, 250, 238, 255))
        d.arc([6, 6, 14, 13], 200, 320, fill=(255, 255, 255, 255), width=2)
        d.ellipse([9, 2, 14, 6], fill=(34, 197, 94, 255))
    save_prop("mozzarella", 20, 18, d_mozz)

    # 10. MP 40 Bullet (Tommi)
    def d_bullet(d):
        d.rectangle([3, 5, 11, 9], fill=(217, 164, 42, 255))
        d.polygon([(11, 5), (15, 7), (11, 9)], fill=(250, 204, 21, 255))
    save_prop("mp40_bullet", 18, 14, d_bullet)

    print("Built all 12 throwable & prop pixel sprites -> public/assets/props/")


if __name__ == "__main__":
    build_logo()
    build_arenas()
    build_fighters()
    build_props()
    print("ALL YAP FIGHTER ASSETS BUILT SUCCESSFULLY!")
