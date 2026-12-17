#!/usr/bin/env python3
"""Generate PBR and display textures for the portable hydrophone field kit.

Run with the system Python (Pillow + numpy):
    python tools/hydrophone_field_kit/make_textures.py
"""

from __future__ import annotations

import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
TEX_DIR = HERE / "textures"


def write_png(path: Path, arr: np.ndarray) -> None:
    arr = np.ascontiguousarray(arr, dtype=np.uint8)
    if arr.ndim == 2:
        Image.fromarray(arr, mode="L").save(path)
    else:
        Image.fromarray(arr, mode="RGB").save(path)


def aniso_noise(size: int, cutoff_x: float, cutoff_y: float, seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    base = rng.standard_normal((size, size))
    spec = np.fft.fft2(base)
    fy = np.fft.fftfreq(size)[:, None] * size
    fx = np.fft.fftfreq(size)[None, :] * size
    filt = np.exp(-((fx / cutoff_x) ** 2) - ((fy / cutoff_y) ** 2))
    out = np.fft.ifft2(spec * filt).real
    out -= out.mean()
    out /= max(out.std(), 1e-9)
    return out.astype(np.float32)


def height_to_normal(height: np.ndarray, strength: float) -> np.ndarray:
    gx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5
    gy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(height)
    length = np.sqrt(nx * nx + ny * ny + nz * nz)
    nrm = np.stack([nx / length, ny / length, nz / length], axis=-1)
    return np.clip((nrm * 0.5 + 0.5) * 255.0 + 0.5, 0, 255).astype(np.uint8)


def make_pbr() -> None:
    TEX_DIR.mkdir(parents=True, exist_ok=True)

    # Brushed 316L stainless steel.
    n = 1024
    streak = aniso_noise(n, 5.0, 190.0, 101)
    fine = aniso_noise(n, 22.0, 360.0, 102)
    blotch = aniso_noise(n, 11.0, 13.0, 103)
    base = np.zeros((n, n, 3), dtype=np.float32)
    base[..., 0] = 168.0
    base[..., 1] = 171.0
    base[..., 2] = 175.0
    luma = streak * 3.0 + fine * 1.7 + blotch * 1.5
    base += luma[..., None]
    base[..., 0] += fine * 0.5
    base[..., 2] -= fine * 0.7
    write_png(TEX_DIR / "T_FieldKit_Steel_BaseColor.png", np.clip(base, 0, 255))
    rough = 0.36 + streak * 0.020 + fine * 0.016 + blotch * 0.010
    rough += np.clip(blotch - 1.45, 0, 2.0) * 0.028
    write_png(TEX_DIR / "T_FieldKit_Steel_Roughness.png", np.clip(rough, 0.25, 0.50) * 255.0)
    height = streak * 0.55 + fine * 0.45
    write_png(TEX_DIR / "T_FieldKit_Steel_Normal.png", height_to_normal(height, 0.42))

    # Bead-blasted black anodized aluminium.
    n2 = 512
    bead = aniso_noise(n2, 230.0, 230.0, 201)
    bead_fine = aniso_noise(n2, 100.0, 100.0, 202)
    rub = aniso_noise(n2, 5.0, 50.0, 203)
    anod_rough = 0.43 + bead * 0.022 + bead_fine * 0.015 + rub * 0.020
    anod_rough += np.clip(rub - 1.5, 0, 2.5) * 0.018
    write_png(TEX_DIR / "T_FieldKit_Anodized_Roughness.png", np.clip(anod_rough, 0.30, 0.58) * 255.0)
    write_png(TEX_DIR / "T_FieldKit_Anodized_Normal.png",
              height_to_normal(bead * 0.55 + bead_fine * 0.45, 0.26))

    # Glass-filled polymer.
    n3 = 512
    p_grain = aniso_noise(n3, 210.0, 210.0, 301)
    p_low = aniso_noise(n3, 14.0, 14.0, 302)
    p_rough = 0.52 + p_grain * 0.030 + p_low * 0.022
    write_png(TEX_DIR / "T_FieldKit_Polymer_Roughness.png", np.clip(p_rough, 0.38, 0.68) * 255.0)
    write_png(TEX_DIR / "T_FieldKit_Polymer_Normal.png",
              height_to_normal(p_grain * 0.6 + p_low * 0.4, 0.34))

    # Moulded rubber.
    n4 = 512
    r_grain = aniso_noise(n4, 180.0, 180.0, 401)
    r_die = aniso_noise(n4, 4.0, 120.0, 402)
    r_low = aniso_noise(n4, 10.0, 10.0, 403)
    r_rough = 0.64 + r_grain * 0.032 + r_die * 0.018 + r_low * 0.020
    write_png(TEX_DIR / "T_FieldKit_Rubber_Roughness.png", np.clip(r_rough, 0.50, 0.82) * 255.0)
    write_png(TEX_DIR / "T_FieldKit_Rubber_Normal.png",
              height_to_normal(r_grain * 0.45 + r_die * 0.55, 0.50))

    # Leatherette headphone cushion / headband pad.
    n5 = 512
    l_grain = aniso_noise(n5, 120.0, 120.0, 501)
    l_cell = aniso_noise(n5, 38.0, 38.0, 502)
    l_low = aniso_noise(n5, 8.0, 8.0, 503)
    l_base = np.zeros((n5, n5, 3), dtype=np.float32)
    l_base[..., 0] = 26.0
    l_base[..., 1] = 27.0
    l_base[..., 2] = 30.0
    l_base += (l_cell * 2.2 + l_grain * 1.2 + l_low * 1.5)[..., None]
    write_png(TEX_DIR / "T_FieldKit_Leatherette_BaseColor.png", np.clip(l_base, 0, 255))
    write_png(TEX_DIR / "T_FieldKit_Leatherette_Normal.png",
              height_to_normal(l_cell * 0.55 + l_grain * 0.45, 0.62))


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "C:/Windows/Fonts/consolab.ttf" if bold else "C:/Windows/Fonts/consola.ttf",
        "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf" if bold
        else "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
    ]
    for candidate in candidates:
        if os.path.exists(candidate):
            try:
                return ImageFont.truetype(candidate, size)
            except Exception:
                continue
    return ImageFont.load_default()


def make_display() -> None:
    """Draw a restrained, readable field-recorder display UI."""
    scale = 2
    w, h = 1024 * scale, 640 * scale
    img = Image.new("RGB", (w, h), (8, 13, 16))
    draw = ImageDraw.Draw(img)

    # Subtle vertical gradient.
    for y in range(h):
        t = y / max(h - 1, 1)
        c = (int(8 + 7 * t), int(13 + 10 * t), int(16 + 12 * t))
        draw.line([(0, y), (w, y)], fill=c)

    # Outer border and top bar.
    draw.rectangle([0, 0, w - 1, h - 1], outline=(38, 54, 60), width=4 * scale)
    draw.rectangle([0, 0, w, 86 * scale], fill=(15, 24, 28))
    draw.line([(0, 86 * scale), (w, 86 * scale)], fill=(48, 68, 74), width=2 * scale)

    f_title = load_font(28 * scale, bold=True)
    f_small = load_font(20 * scale)
    f_tiny = load_font(16 * scale)
    f_big = load_font(76 * scale, bold=True)
    f_mid = load_font(30 * scale, bold=True)

    draw.text((34 * scale, 24 * scale), "VP-FR4  FIELD RECORDER", font=f_title, fill=(214, 226, 228))
    draw.text((w - 34 * scale, 28 * scale), "48 kHz / 24-bit", font=f_small, fill=(150, 174, 180), anchor="ra")

    # Record status.
    draw.ellipse([36 * scale, 112 * scale, 62 * scale, 138 * scale], fill=(214, 54, 44))
    draw.text((74 * scale, 108 * scale), "REC", font=f_mid, fill=(238, 92, 78))
    draw.text((w - 36 * scale, 112 * scale), "00:14:32", font=f_mid, fill=(214, 226, 228), anchor="ra")

    # Timecode.
    draw.text((34 * scale, 166 * scale), "00:14:32", font=f_big, fill=(232, 238, 238))
    draw.text((36 * scale, 252 * scale), "TAKE 07   /   01:02:10 REMAIN", font=f_small, fill=(132, 156, 162))

    # Input meter panel.
    panel = [34 * scale, 304 * scale, w - 34 * scale, 430 * scale]
    draw.rounded_rectangle(panel, radius=10 * scale, fill=(11, 19, 22), outline=(42, 60, 66), width=2 * scale)
    draw.text((52 * scale, 318 * scale), "CH1  HYDROPHONE", font=f_small, fill=(190, 206, 210))
    draw.text((w - 52 * scale, 318 * scale), "-12.4 dBFS", font=f_small, fill=(190, 206, 210), anchor="ra")
    bar_x0, bar_x1 = 52 * scale, w - 52 * scale
    bar_y0, bar_y1 = 356 * scale, 384 * scale
    segments = 48
    seg_w = (bar_x1 - bar_x0) / segments
    active = 31
    for i in range(segments):
        x0 = bar_x0 + i * seg_w + 2 * scale
        x1 = bar_x0 + (i + 1) * seg_w - 2 * scale
        if i < active:
            if i < 28:
                color = (72, 190, 118)
            elif i < 38:
                color = (214, 178, 64)
            else:
                color = (214, 72, 58)
        else:
            color = (28, 42, 46)
        draw.rectangle([x0, bar_y0, x1, bar_y1], fill=color)
    draw.text((52 * scale, 396 * scale), "HPF 20 Hz   LIMITER OFF   INT 48V OFF", font=f_tiny, fill=(116, 140, 146))

    # Waveform panel.
    wave_panel = [34 * scale, 452 * scale, w - 34 * scale, 566 * scale]
    draw.rounded_rectangle(wave_panel, radius=10 * scale, fill=(10, 17, 20), outline=(42, 60, 66), width=2 * scale)
    mid_y = 509 * scale
    draw.line([(52 * scale, mid_y), (w - 52 * scale, mid_y)], fill=(32, 48, 54), width=2 * scale)
    pts = []
    for i in range(180):
        t = i / 179.0
        x = 52 * scale + t * (w - 104 * scale)
        env = 0.35 + 0.65 * abs(np.sin(t * 7.0 + 0.4)) * (0.55 + 0.45 * np.sin(t * 19.0) ** 2)
        y = mid_y + np.sin(t * 95.0) * 34 * scale * env * (0.6 + 0.4 * np.sin(t * 3.0 + 1.0))
        pts.append((x, y))
    draw.line(pts, fill=(92, 196, 212), width=3 * scale, joint="curve")

    # Bottom status row.
    draw.text((36 * scale, 586 * scale), "PHONES  -18 dB", font=f_small, fill=(170, 190, 196))
    draw.text((w // 2, 586 * scale), "HOLD OFF", font=f_small, fill=(132, 156, 162), anchor="ma")
    draw.text((w - 36 * scale, 586 * scale), "BATT 86%", font=f_small, fill=(170, 190, 196), anchor="ra")

    # Battery icon.
    bx, by = w - 118 * scale, 590 * scale
    draw.rectangle([bx, by, bx + 34 * scale, by + 18 * scale], outline=(170, 190, 196), width=2 * scale)
    draw.rectangle([bx + 34 * scale, by + 5 * scale, bx + 39 * scale, by + 13 * scale], fill=(170, 190, 196))
    draw.rectangle([bx + 4 * scale, by + 4 * scale, bx + 27 * scale, by + 14 * scale], fill=(72, 190, 118))

    img = img.resize((1024, 640), Image.Resampling.LANCZOS)
    img.save(TEX_DIR / "T_FieldKit_Display.png")


def main() -> None:
    make_pbr()
    make_display()
    print("textures written to", TEX_DIR)


if __name__ == "__main__":
    main()
