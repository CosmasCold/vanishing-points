"""Generate PBR texture maps and printed artwork for the VP-T04 Timing Calibrator.

4K maps: powder coat, satin machined aluminium, printed front panel.
2K maps: polymer, rubber, stainless steel, LCD screen.
Output: tools/signal_timing_calibrator/textures/
"""
import os
from math import cos, radians, sin

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, "textures")
os.makedirs(OUT, exist_ok=True)

FONT_DIR = "C:/Windows/Fonts"
F_BOLD = os.path.join(FONT_DIR, "bahnschrift.ttf")
F_REG = os.path.join(FONT_DIR, "arial.ttf")
F_MONO = os.path.join(FONT_DIR, "consola.ttf")


def font(path, size):
    try:
        return ImageFont.truetype(path, int(size))
    except Exception:
        return ImageFont.truetype(F_REG, int(size))


def smooth_noise(size, blur, seed, lo=0.0, hi=1.0):
    rng = np.random.default_rng(seed)
    n = rng.random((size, size), dtype=np.float32)
    im = Image.fromarray(np.uint8(np.clip(n, 0, 1) * 255), "L")
    im = im.filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(im, dtype=np.float32) / 255.0
    lo_v, hi_v = float(a.min()), float(a.max())
    if hi_v - lo_v < 1e-6:
        return np.full((size, size), lo, dtype=np.float32)
    return lo + (a - lo_v) / (hi_v - lo_v) * (hi - lo)


def height_to_normal(h, strength):
    gx = np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)
    gy = np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(h)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz)
    rgb = np.stack([(nx / ln) * 0.5 + 0.5, (ny / ln) * 0.5 + 0.5, (nz / ln) * 0.5 + 0.5], axis=-1)
    return Image.fromarray(np.uint8(np.clip(rgb, 0, 1) * 255), "RGB")


def save_rgb(name, arr):
    Image.fromarray(np.uint8(np.clip(arr, 0, 1) * 255), "RGB").save(os.path.join(OUT, name))


def save_gray_jpg(name, arr, quality=94):
    Image.fromarray(np.uint8(np.clip(arr, 0, 1) * 255), "L").convert("RGB").save(
        os.path.join(OUT, name), quality=quality, subsampling=0)


def save_rgb_png(name, img):
    img.save(os.path.join(OUT, name), optimize=False)


def save_rgb_jpg(name, img, quality=95):
    if isinstance(img, np.ndarray):
        img = Image.fromarray(np.uint8(np.clip(img, 0, 1) * 255), "RGB")
    img.save(os.path.join(OUT, name), quality=quality, subsampling=0)


# ---------------------------------------------------------------------------
# 1. Graphite powder-coated aluminium (4K)
# ---------------------------------------------------------------------------
def gen_powder():
    S = 4096
    rng = np.random.default_rng(11)
    # Orange-peel micro texture: fine isotropic bumps.
    peel = smooth_noise(S, 1.1, 21)
    peel2 = smooth_noise(S, 3.0, 22)
    # Large-scale coating thickness / handling variation.
    mottle = smooth_noise(S, 90, 23)
    smudge = smooth_noise(S, 220, 24)
    speck = rng.random((S, S), dtype=np.float32)
    base = np.zeros((S, S, 3), dtype=np.float32)
    tone = 0.150 + 0.022 * (mottle - 0.5) + 0.012 * (smudge - 0.5) + 0.010 * (peel2 - 0.5)
    base[..., 0] = tone * 0.955
    base[..., 1] = tone * 1.0
    base[..., 2] = tone * 1.065
    # Sparse metallic flake glints in the powder coat.
    flake = (speck > 0.9988).astype(np.float32) * 0.10
    base += flake[..., None]
    save_rgb_jpg("T04_Powder_BaseColor.jpg", base, 93)

    rough = 0.50 + 0.10 * (peel - 0.5) + 0.14 * (smudge - 0.5) + 0.05 * (mottle - 0.5)
    # Fingerprint / handling polish patches slightly smoother.
    rough = np.clip(rough, 0.34, 0.72)
    save_gray_jpg("T04_Powder_Roughness.jpg", rough)
    h = 0.62 * peel + 0.38 * peel2
    save_rgb_jpg("T04_Powder_Normal.jpg", height_to_normal(h, 3.2), 95)


# ---------------------------------------------------------------------------
# 2. Satin machined aluminium (4K) with directional machining lines
# ---------------------------------------------------------------------------
def gen_machined():
    S = 4096
    rng = np.random.default_rng(31)
    # Horizontal (U) fine lathe / brush lines: noise stretched along X.
    line_seed = rng.random((S, 8), dtype=np.float32)
    lines = np.asarray(Image.fromarray(np.uint8(line_seed * 255), "L").resize((S, S), Image.BICUBIC),
                       dtype=np.float32) / 255.0
    fine = rng.random((S, S), dtype=np.float32)
    fine = np.asarray(Image.fromarray(np.uint8(fine * 255), "L").filter(ImageFilter.GaussianBlur(0.6)),
                      dtype=np.float32) / 255.0
    lines = np.asarray(Image.fromarray(np.uint8(lines * 255), "L").filter(ImageFilter.GaussianBlur((0.6))),
                       dtype=np.float32) / 255.0
    broad = smooth_noise(S, 120, 33)
    anod = smooth_noise(S, 12, 34)
    base = np.zeros((S, S, 3), dtype=np.float32)
    tone = 0.42 + 0.06 * (lines - 0.5) + 0.03 * (anod - 0.5) + 0.04 * (broad - 0.5)
    base[..., 0] = tone * 0.97
    base[..., 1] = tone * 0.99
    base[..., 2] = tone * 1.03
    save_rgb_jpg("T04_Machined_BaseColor.jpg", base, 94)
    rough = 0.30 + 0.10 * (lines - 0.5) + 0.08 * (broad - 0.5) + 0.04 * (fine - 0.5)
    rough = np.clip(rough, 0.16, 0.46)
    save_gray_jpg("T04_Machined_Roughness.jpg", rough)
    h = 0.85 * lines + 0.15 * fine
    save_rgb_jpg("T04_Machined_Normal.jpg", height_to_normal(h, 2.2), 95)


# ---------------------------------------------------------------------------
# 3. Engineering polymer (2K)
# ---------------------------------------------------------------------------
def gen_polymer():
    S = 2048
    grain = smooth_noise(S, 0.8, 41)
    flow = smooth_noise(S, 40, 42)
    base = np.zeros((S, S, 3), dtype=np.float32)
    tone = 0.055 + 0.012 * (flow - 0.5)
    base[:] = tone[..., None]
    base[..., 2] *= 1.06
    save_rgb_jpg("T04_Polymer_BaseColor.jpg", base, 94)
    rough = np.clip(0.46 + 0.10 * (grain - 0.5) + 0.06 * (flow - 0.5), 0.3, 0.62)
    save_gray_jpg("T04_Polymer_Roughness.jpg", rough)
    save_rgb_jpg("T04_Polymer_Normal.jpg", height_to_normal(grain, 2.6), 95)


# ---------------------------------------------------------------------------
# 4. Rubber (2K pebbled grain)
# ---------------------------------------------------------------------------
def gen_rubber():
    S = 2048
    g1 = smooth_noise(S, 1.4, 51)
    g2 = smooth_noise(S, 4.5, 52)
    fine = smooth_noise(S, 0.5, 53)
    base = np.zeros((S, S, 3), dtype=np.float32)
    tone = 0.040 + 0.010 * (g2 - 0.5)
    base[:] = tone[..., None]
    save_rgb_jpg("T04_Rubber_BaseColor.jpg", base, 94)
    rough = np.clip(0.80 + 0.12 * (g1 - 0.5) + 0.05 * (fine - 0.5), 0.65, 0.95)
    save_gray_jpg("T04_Rubber_Roughness.jpg", rough)
    h = 0.65 * g1 + 0.35 * fine
    save_rgb_jpg("T04_Rubber_Normal.jpg", height_to_normal(h, 5.5), 95)


# ---------------------------------------------------------------------------
# 5. Stainless steel, fine brushed (2K)
# ---------------------------------------------------------------------------
def gen_steel():
    S = 2048
    rng = np.random.default_rng(61)
    seed = rng.random((S, 12), dtype=np.float32)
    lines = np.asarray(Image.fromarray(np.uint8(seed * 255), "L").resize((S, S), Image.BICUBIC),
                       dtype=np.float32) / 255.0
    lines = np.asarray(Image.fromarray(np.uint8(lines * 255), "L").filter(ImageFilter.GaussianBlur(0.5)),
                       dtype=np.float32) / 255.0
    base = np.zeros((S, S, 3), dtype=np.float32)
    tone = 0.74 + 0.07 * (lines - 0.5)
    base[..., 0] = tone * 0.99
    base[..., 1] = tone
    base[..., 2] = tone * 1.02
    save_rgb_jpg("T04_Steel_BaseColor.jpg", base, 94)
    rough = np.clip(0.22 + 0.10 * (lines - 0.5), 0.12, 0.36)
    save_gray_jpg("T04_Steel_Roughness.jpg", rough)
    save_rgb_jpg("T04_Steel_Normal.jpg", height_to_normal(lines, 1.5), 95)


# ---------------------------------------------------------------------------
# 6. Front panel artwork (4K): 4096 x 2956, 298 x 215 mm
# ---------------------------------------------------------------------------
PANEL_W, PANEL_H = 298.0, 215.0     # mm (x -149..149, z 24..239)
PANEL_X0, PANEL_Z0 = -149.0, 24.0
PW, PH = 4096, 2956
PXS = PW / PANEL_W                  # px per mm


def px(x):
    return (x - PANEL_X0) * PXS


def pz(z):
    return (PANEL_Z0 + PANEL_H - z) * PXS


def draw_text(d, x_mm, z_mm, text, size_mm, fill, anchor="mm", fnt=None, tracking=0.0):
    f = fnt or font(F_BOLD, size_mm * PXS * 1.18)
    if tracking <= 0:
        d.text((px(x_mm), pz(z_mm)), text, font=f, fill=fill, anchor=anchor)
        return
    # manual letter spacing, centred
    widths = [d.textlength(ch, font=f) for ch in text]
    total = sum(widths) + tracking * PXS * (len(text) - 1)
    if anchor == "mm":
        cx = px(x_mm) - total * 0.5
    elif anchor == "lm":
        cx = px(x_mm)
    else:
        cx = px(x_mm) - total
    for ch, w in zip(text, widths):
        d.text((cx, pz(z_mm)), ch, font=f, fill=fill, anchor="lm")
        cx += w + tracking * PXS


def gen_panel():
    # Panel layout constants shared with the 3D build.
    knob = (-98.0, 90.0)
    key_cols = (-12.0, 28.0)
    key_rows = (102.0, 74.0)
    enc = (104.0, 100.0)
    pwr = (104.0, 66.0)
    leds = (-20.0, 14.0, 48.0, 82.0, 116.0)
    led_z = 128.0
    conns = (
        (-112.0, "SIG A"), (-64.0, "SIG B"), (-28.0, "REF"), (-8.0, "TRIG"),
        (12.0, "GND"), (52.0, "SYNC"), (104.0, "12V DC"),
    )
    conn_z = 44.0
    lcd_c = (0.0, 181.0)
    lcd_size = (174.0, 86.0)

    # --- base paint: satin graphite anodised aluminium with brushing -------
    rng = np.random.default_rng(71)
    S = PH
    brush = rng.random((S, 16), dtype=np.float32)
    brush = np.asarray(Image.fromarray(np.uint8(brush * 255), "L").resize((PW, S), Image.BICUBIC),
                       dtype=np.float32) / 255.0
    mott = np.asarray(Image.fromarray(np.uint8(rng.random((1024, 1024)) * 255), "L")
                      .resize((PW, S), Image.BICUBIC).filter(ImageFilter.GaussianBlur(6)),
                      dtype=np.float32) / 255.0
    tone = 0.185 + 0.010 * (brush - 0.5) + 0.018 * (mott - 0.5)
    base = np.zeros((S, PW, 3), dtype=np.float32)
    base[..., 0] = tone * 0.96
    base[..., 1] = tone * 1.0
    base[..., 2] = tone * 1.06
    img = Image.fromarray(np.uint8(np.clip(base, 0, 1) * 255), "RGB")
    d = ImageDraw.Draw(img, "RGBA")

    INK = (226, 229, 232, 255)
    INK_DIM = (150, 156, 162, 255)
    INK_FAINT = (104, 110, 116, 255)
    GROOVE = (14, 15, 17, 255)
    GREEN = (78, 196, 118, 255)
    ORANGE = (232, 150, 44, 255)
    RED = (206, 68, 56, 255)
    BLUE = (86, 146, 214, 255)
    YELLOW = (224, 196, 58, 255)

    def line(x0, z0, x1, z1, w_mm, fill):
        d.line([(px(x0), pz(z0)), (px(x1), pz(z1))], fill=fill, width=max(1, int(w_mm * PXS)))

    def rect(x0, z0, x1, z1, outline=None, fill=None, w_mm=0.5, radius=0.0):
        box = [px(x0), pz(z1), px(x1), pz(z0)]
        if radius > 0:
            d.rounded_rectangle(box, radius=radius * PXS, outline=outline, fill=fill,
                                width=max(1, int(w_mm * PXS)))
        else:
            d.rectangle(box, outline=outline, fill=fill, width=max(1, int(w_mm * PXS)))

    # Panel border groove.
    rect(-146.5, 27.5, 146.5, 236.0, outline=GROOVE, w_mm=0.9, radius=2.0)
    rect(-145.8, 28.2, 145.8, 235.3, outline=(70, 74, 80, 200), w_mm=0.35, radius=1.6)

    # Header strip: brand / model / descriptor.
    draw_text(d, -137.5, 232.8, "VORON", 4.6, INK, anchor="lm", tracking=0.8)
    line(-117.5, 229.4, -117.5, 236.0, 0.45, INK_DIM)
    draw_text(d, -113.5, 232.8, "VP-T04", 4.8, INK, anchor="lm", tracking=0.4)
    draw_text(d, 137.5, 232.8, "SIGNAL TIMING CALIBRATOR", 4.0, INK, anchor="rm", tracking=0.8)
    line(-137.5, 227.4, 137.5, 227.4, 0.45, GROOVE)
    line(-137.5, 227.9, 137.5, 227.9, 0.22, (88, 92, 98, 180))

    # LCD pocket shadow / border.
    lx, lz = lcd_c
    lw, lh = lcd_size
    rect(lx - lw / 2 - 2.0, lz - lh / 2 - 2.0, lx + lw / 2 + 2.0, lz + lh / 2 + 2.0,
         fill=(22, 24, 27, 255), radius=1.8)
    rect(lx - lw / 2 - 0.8, lz - lh / 2 - 0.8, lx + lw / 2 + 0.8, lz + lh / 2 + 0.8,
         outline=(92, 96, 102, 220), w_mm=0.3, radius=1.4)

    # Status row.
    for lx0, name in zip(leds, ("PWR", "LOCK", "SYNC", "TRIG", "ERR")):
        rect(lx0 - 4.0, led_z - 2.6, lx0 + 4.0, led_z + 2.6, outline=(70, 74, 80, 220),
             w_mm=0.28, radius=2.4)
        draw_text(d, lx0, led_z - 7.6, name, 2.5, INK_DIM, anchor="mm", tracking=0.35)

    # Rotary selector scale ring.
    kx, kz = knob
    # subtle circular recess area
    R = 27.0
    for k in range(2):
        rr = (R + k * 0.7) * PXS
        d.ellipse([px(kx) - rr, pz(kz) - rr, px(kx) + rr, pz(kz) + rr],
                  outline=(75, 79, 85, 210) if k == 0 else (24, 26, 29, 255), width=2)
    labels = ["OFF", "FREQ", "PERIOD", "PHASE", "SYNC", "RELAY", "DRIFT"]
    n_pos = len(labels)
    a0, a1 = 220.0, -40.0
    for i, lab in enumerate(labels):
        ang = a0 + (a1 - a0) * i / (n_pos - 1)
        ar = radians(ang)
        # ticks
        r_in, r_out = 28.6, 33.0
        if i in (0, 3, 6):
            r_out = 34.2
        line(kx + r_in * cos(ar), kz + r_in * sin(ar), kx + r_out * cos(ar), kz + r_out * sin(ar),
             0.55, INK if i != 3 else GREEN)
        lr = 37.5
        draw_text(d, kx + lr * cos(ar), kz + lr * sin(ar), lab, 2.7,
                  INK if lab != "OFF" else INK_DIM, anchor="mm", tracking=0.25)
    # minor ticks every 5 degrees
    for deg in range(-40, 221, 5):
        if any(abs(deg - (a0 + (a1 - a0) * i / 6)) < 3.2 for i in range(7)):
            continue
        ar = radians(deg)
        line(kx + 29.4 * cos(ar), kz + 29.4 * sin(ar), kx + 31.4 * cos(ar), kz + 31.4 * sin(ar),
             0.28, INK_FAINT)
    draw_text(d, kx, kz + 50.5, "MODE", 2.4, INK_FAINT, anchor="mm", tracking=0.7)

    # Measurement key pools and legends (legends are embossed on the keys, so
    # the panel carries group caption + recess outlines).
    for cx in key_cols:
        for cz in key_rows:
            rect(cx - 17.0, cz - 13.0, cx + 17.0, cz + 13.0, outline=(22, 24, 26, 235),
                 w_mm=0.45, radius=2.6)

    # Encoder scale arc + legend.
    ex, ez = enc
    for deg in range(30, 151, 15):
        ar = radians(deg)
        line(ex + 14.8 * cos(ar), ez + 14.8 * sin(ar), ex + 17.6 * cos(ar), ez + 17.6 * sin(ar),
             0.35, INK_DIM)
    draw_text(d, ex, ez - 21.5, "VALUE", 2.4, INK_DIM, anchor="mm", tracking=0.6)
    # Power key ring legend.
    pxr, pzr = pwr
    rr = 11.5 * PXS
    d.ellipse([px(pxr) - rr, pz(pzr) - rr, px(pxr) + rr, pz(pzr) + rr],
              outline=(78, 82, 88, 220), width=3)
    draw_text(d, pxr, pzr - 16.0, "POWER", 2.4, INK_DIM, anchor="mm", tracking=0.6)

    # Connector bay divider and labels.
    line(-141.0, 60.0, 141.0, 60.0, 0.45, GROOVE)
    line(-141.0, 60.5, 141.0, 60.5, 0.22, (92, 96, 102, 170))
    for cx, lab in conns:
        # connector surround ring mark
        r = 10.4 * PXS
        d.ellipse([px(cx) - r, pz(conn_z) - r, px(cx) + r, pz(conn_z) + r],
                  outline=(22, 24, 26, 230), width=3)
        draw_text(d, cx, 29.2, lab, 2.55, INK, anchor="mm", tracking=0.35)

    # small corner details / handling marks: subtle scuffs in the print.
    scuff = smooth_noise(1024, 1.2, 77)
    scuff_im = Image.fromarray(np.uint8(scuff * 255), "L").resize((PW, PH), Image.BILINEAR)
    arr = np.asarray(img, dtype=np.float32) / 255.0
    sa = np.asarray(scuff_im, dtype=np.float32) / 255.0
    wear = np.clip((sa - 0.80) * 2.4, 0, 1)
    # Only lighten/darken very slightly; keep legends crisp.
    arr = arr * (1.0 - 0.06 * wear[..., None])
    img = Image.fromarray(np.uint8(np.clip(arr, 0, 1) * 255), "RGB")

    save_rgb_png("T04_Panel_BaseColor.png", img)

    # Roughness: base satin 0.47, printed ink 0.60, grooves 0.65.
    rarr = np.full((PH, PW), 0.47, dtype=np.float32)
    rarr += 0.025 * (brush - 0.5)
    rarr += 0.035 * (mott - 0.5)
    # ink areas = pixels brighter than base
    lum = np.asarray(img, dtype=np.float32).mean(axis=2) / 255.0
    ink_mask = np.clip((lum - 0.30) * 6.0, 0, 1)
    rarr = rarr * (1 - ink_mask) + 0.58 * ink_mask
    save_gray_jpg("T04_Panel_Roughness.jpg", np.clip(rarr, 0.15, 0.8))

    # Metallic: thin anodised panel 0.30, ink 0.0.
    marr = 0.30 * (1 - ink_mask)
    Image.fromarray(np.uint8(np.clip(marr, 0, 1) * 255), "L").convert("RGB").save(
        os.path.join(OUT, "T04_Panel_Metallic.jpg"), quality=94, subsampling=0)

    # Normal: fine brushing + printed ink thickness.
    h = 0.55 * brush + 0.35 * ink_mask
    save_rgb_png("T04_Panel_Normal.png", height_to_normal(h, 0.7))


# ---------------------------------------------------------------------------
# 7. LCD user interface (2048 x 908, active area 158 x 70 mm)
# ---------------------------------------------------------------------------
def gen_lcd():
    W, H = 2048, 908
    img = Image.new("RGB", (W, H), (7, 15, 20))
    d = ImageDraw.Draw(img, "RGBA")
    BG = (7, 15, 20)
    CY = (92, 224, 214, 255)
    TEAL = (52, 150, 158, 255)
    WHITE = (224, 238, 240, 255)
    DIM = (104, 140, 148, 255)
    AMBER = (246, 166, 64, 255)
    GREEN = (104, 228, 142, 255)
    RED = (236, 96, 82, 255)
    GRID = (24, 46, 54, 255)

    # subtle vertical gradient / backlight uniformity
    arr = np.asarray(img, dtype=np.float32)
    yy = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    arr += (yy * 4.0)[..., None]
    img = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), "RGB")
    d = ImageDraw.Draw(img, "RGBA")

    f_small = font(F_BOLD, 26)
    f_med = font(F_BOLD, 34)
    f_big = font(F_BOLD, 92)
    f_big2 = font(F_BOLD, 190)
    f_mono = font(F_MONO, 30)
    f_mono_s = font(F_MONO, 24)

    # Top bar
    d.rectangle([0, 0, W, 62], fill=(12, 28, 36, 255))
    d.text((30, 16), "VP-T04  SIGNAL TIMING CALIBRATOR", font=f_med, fill=CY)
    d.text((W - 30, 18), "MODE: PHASE    CH A/B", font=f_mono, fill=DIM, anchor="ra")
    d.line([(0, 62), (W, 62)], fill=(30, 66, 76, 255), width=2)

    # Left data column
    d.text((34, 86), "MEASURED INTERVAL", font=f_small, fill=DIM)
    d.text((34, 116), "24.837", font=f_big2, fill=WHITE)
    d.text((790, 240), "ms", font=f_big, fill=CY)

    d.text((34, 330), "REFERENCE", font=f_small, fill=DIM)
    d.text((34, 364), "25.000 ms", font=f_big, fill=(186, 204, 208, 255))

    d.text((540, 330), "DEVIATION", font=f_small, fill=DIM)
    d.text((540, 364), "-0.163 ms", font=f_big, fill=AMBER)
    d.text((540, 470), "-0.652 %", font=f_med, fill=AMBER)

    # Divider
    d.line([(1010, 92), (1010, 760)], fill=GRID, width=3)

    # Waveform scope panel
    ox, oy, ow, oh = 1050, 100, 950, 430
    d.rounded_rectangle([ox, oy, ox + ow, oy + oh], radius=8, outline=(34, 74, 84, 255), width=3,
                        fill=(5, 12, 17, 255))
    for gx in range(ox + 60, ox + ow, 90):
        d.line([(gx, oy + 8), (gx, oy + oh - 8)], fill=GRID, width=1)
    for gy in range(oy + 50, oy + oh, 66):
        d.line([(ox + 8, gy), (ox + ow - 8, gy)], fill=GRID, width=1)
    # CH A square-ish reference (teal), CH B measured (amber) shifted
    base_y = oy + 150
    amp = 120
    half = 64
    pts_a, pts_b = [], []
    for i in range(0, ow - 40, 4):
        x = ox + 20 + i
        va = amp if (i // half) % 2 == 0 else 0
        vb = amp if ((i + 14) // half) % 2 == 0 else 0
        pts_a.append((x, base_y + amp - va))
        pts_b.append((x, base_y + amp + 16 - vb))
    d.line(pts_a, fill=CY, width=4)
    d.line(pts_b, fill=AMBER, width=4)
    d.text((ox + 16, oy + 12), "CH A  REF", font=f_mono, fill=CY)
    d.text((ox + 230, oy + 12), "CH B  SIG", font=f_mono, fill=AMBER)
    # cursor markers
    d.line([(ox + 388, oy + 8), (ox + 388, oy + oh - 8)], fill=(120, 200, 210, 140), width=2)
    d.line([(ox + 402, oy + 8), (ox + 402, oy + oh - 8)], fill=(246, 166, 64, 200), width=2)
    d.text((ox + 416, oy + oh - 40), "Δ 0.163 ms", font=f_mono, fill=AMBER)

    # Right data blocks
    f_val = font(F_BOLD, 64)
    d.text((1052, 556), "CADENCE", font=f_small, fill=DIM)
    d.text((1052, 592), "14.250 Hz", font=f_val, fill=WHITE)
    d.text((1372, 556), "LOCK", font=f_small, fill=DIM)
    d.text((1372, 592), "LOCKED", font=f_val, fill=GREEN)
    d.text((1672, 556), "DRIFT", font=f_small, fill=DIM)
    d.text((1672, 592), "+0.4 ms", font=f_val, fill=CY)

    # Bottom status bar
    d.rectangle([0, H - 70, W, H], fill=(12, 28, 36, 255))
    d.line([(0, H - 70), (W, H - 70)], fill=(30, 66, 76, 255), width=2)
    states = (("PWR", GREEN), ("LOCK", GREEN), ("SYNC", AMBER), ("TRIG", GREEN), ("ERR", (52, 78, 84, 255)))
    x = 36
    for name, col in states:
        d.ellipse([x, H - 46, x + 22, H - 24], fill=col)
        d.text((x + 34, H - 50), name, font=f_mono, fill=(176, 202, 206, 255))
        x += 190
    d.text((W - 34, H - 48), "BATT 11.8V   EXT REF 1PPS", font=f_mono, fill=DIM, anchor="ra")

    img.save(os.path.join(OUT, "T04_LCD_BaseColor.png"))


def gen_rear_plate():
    W, H = 2048, 512
    img = Image.new("RGB", (W, H), (28, 30, 34))
    d = ImageDraw.Draw(img, "RGBA")
    d.rounded_rectangle([6, 6, W - 6, H - 6], radius=18, outline=(150, 154, 160, 255), width=5)
    f_b = font(F_BOLD, 54)
    f_m = font(F_BOLD, 38)
    f_s = font(F_REG, 30)
    f_mo = font(F_MONO, 34)
    d.text((54, 40), "VORON INSTRUMENTS", font=f_b, fill=(228, 232, 236, 255))
    d.text((W - 54, 42), "SIGNAL DIVISION", font=f_m, fill=(150, 200, 205, 255), anchor="ra")
    d.line([(54, 116), (W - 54, 116)], fill=(150, 154, 160, 255), width=3)
    d.text((54, 148), "VP-T04  SIGNAL TIMING CALIBRATOR", font=f_m, fill=(232, 235, 238, 255))
    d.text((54, 214), "S/N 0427-B     REV 3.1     12 V DC  1.5 A", font=f_mo, fill=(198, 204, 210, 255))
    d.text((54, 276), "INPUT 5 Vpp MAX   BNC 50 OHM   CLASS II INSTRUMENT", font=f_s, fill=(170, 176, 182, 255))
    d.text((54, 334), "DESIGNED FOR RAILWAY SIGNALING FIELD SERVICE", font=f_s, fill=(170, 176, 182, 255))
    d.rounded_rectangle([54, 404, W - 54, 466], radius=8, outline=(196, 96, 72, 255), width=3)
    d.text((W // 2, 434), "CAUTION  HIGH VOLTAGE ON SIGNAL TERMINALS", font=f_s,
           fill=(226, 132, 104, 255), anchor="mm")
    img.save(os.path.join(OUT, "T04_RearPlate_BaseColor.png"))


if __name__ == "__main__":
    gen_powder()
    gen_machined()
    gen_polymer()
    gen_rubber()
    gen_steel()
    gen_panel()
    gen_lcd()
    gen_rear_plate()
    print("T04 textures written to", OUT)
