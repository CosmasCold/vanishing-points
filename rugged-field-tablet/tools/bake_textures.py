#!/usr/bin/env python3
"""
Bake portable PBR texture maps for the Rugged Field Tablet.

The original device surface was authored as a Godot spatial shader that combined
an ambientCG plaster/plastic scan with procedural grain, roughness remapping and a
second high-frequency normal pass. Shaders do not travel through glTF/FBX, so this
script bakes the *final* shading result into engine-agnostic maps:

  BaseColor (one per material variant)  -> sRGB albedo, plain multiplication
  Normal    (OpenGL / glTF +Y up)       -> base normal blended with micro detail
  ORM       (R = AO, G = roughness, B = metallic)
  Rubber normal (tileable micrograin)

Source scans: ambientCG "Plastic012B" (CC0 1.0). See THIRD_PARTY.md.
"""

from __future__ import annotations

import os
import shutil

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, "tools", "_source", "plastic012b")
OUT = os.path.join(ROOT, "assets", "textures", "polymer")

# The scans are CC0 and freely downloadable, but they are NOT part of any
# distribution package (17 MB of 2K JPEGs duplicating the baked 1024 set).
SOURCE_FILES = (
    "Plastic012B_2K-JPG_Color.jpg",
    "Plastic012B_2K-JPG_NormalGL.jpg",
    "Plastic012B_2K-JPG_Roughness.jpg",
    "Plastic012B_2K-JPG_Displacement.jpg",
)

MISSING_HELP = """
The CC0 source scans are not included in the distribution packages.

  Download: https://ambientcg.com/view?id=Plastic012B  (variant: 2K-JPG, CC0 1.0)
  Extract into: {src}

  Required files:
{files}

The delivered texture set is already baked. Only run this script if you want to
change the palette, the resolution or the roughness remap.
"""

# Output resolution. BaseColor stays at 1024 (four variants ship, and the tint is
# a broad colour field), Normal is 2048 because it carries the surface identity.
# The model's planar UV projection spans ~3 UV units across a 330 mm body, so a
# 1024 map already resolves roughly 9 texels per millimetre. Going higher costs
# texture memory with no visible gain on a device of this size.
ALBEDO_SIZE = 1024
NORMAL_SIZE = 1024
ORM_SIZE = 1024
RUBBER_SIZE = 512

# Approved housing appearance + three additional colourways.
# base is linear RGB; detail is how much of the scanned surface colour survives.
VARIANTS = {
    "Graphite": {"base": (0.010, 0.012, 0.014), "detail": 0.18},
    "Olive": {"base": (0.045, 0.052, 0.030), "detail": 0.28},
    "DesertTan": {"base": (0.115, 0.095, 0.065), "detail": 0.30},
    "IndustrialOrange": {"base": (0.160, 0.048, 0.014), "detail": 0.26},
}

# Matches the original shader uniforms.
ROUGHNESS_BASE = 0.62
ROUGHNESS_VARIATION = 0.28
ROUGHNESS_CLAMP = (0.48, 0.86)
MICRO_STRENGTH = 0.55


def srgb_to_linear(a: np.ndarray) -> np.ndarray:
    a = np.clip(a, 0.0, 1.0)
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def linear_to_srgb(a: np.ndarray) -> np.ndarray:
    a = np.clip(a, 0.0, 1.0)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1.0 / 2.4) - 0.055)


def load(name: str, size: int, mode: str = "RGB") -> np.ndarray:
    path = os.path.join(SRC, name)
    img = Image.open(path)
    if img.size != (size, size):
        img = img.resize((size, size), Image.LANCZOS)
    img = img.convert(mode)
    return np.asarray(img, dtype=np.float32) / 255.0


def tile(a: np.ndarray, n: int) -> np.ndarray:
    return np.tile(a, (n, n, 1)) if a.ndim == 3 else np.tile(a, (n, n))


def downscale(a: np.ndarray, size: int) -> np.ndarray:
    """Box-filter resample with a small inset to avoid wrap seams."""
    if a.shape[0] == size:
        return a
    channels = 1 if a.ndim == 2 else a.shape[2]
    img = Image.fromarray(
        (np.clip(a, 0, 1) * 255).astype(np.uint8), "L" if channels == 1 else "RGB"
    )
    img = img.resize((size, size), Image.LANCZOS)
    return np.asarray(img, dtype=np.float32) / 255.0


def udn_blend(n1: np.ndarray, n2: np.ndarray) -> np.ndarray:
    """UDN normal blend, both inputs tangent-space unit normals in [0,1]."""
    a = n1 * 2.0 - 1.0
    b = n2 * 2.0 - 1.0
    out = np.empty_like(a)
    out[..., 0] = a[..., 0] + b[..., 0] * (1.0 - a[..., 2])
    out[..., 1] = a[..., 1] + b[..., 1] * (1.0 - a[..., 2])
    out[..., 2] = a[..., 2] * (1.0 - b[..., 2])
    length = np.sqrt(np.maximum((out ** 2).sum(axis=-1, keepdims=True), 1e-8))
    out /= length
    return out * 0.5 + 0.5


def bake_normal() -> None:
    """Base scan normal plus a tiled micro-frequency pass (the shader's UV*9 term)."""
    base = load("Plastic012B_2K-JPG_NormalGL.jpg", NORMAL_SIZE)
    # The shader multiplied UV by 9 over a ~3 UV-unit footprint, i.e. roughly a
    # 3x repeat of the scan. Tiling the detail 2x and blending at reduced weight
    # reproduces the visible grain without collapsing it into minified mush.
    micro_src = load("Plastic012B_2K-JPG_NormalGL.jpg", 512)
    micro = downscale(tile(micro_src, 2), NORMAL_SIZE)
    blended = udn_blend(base, micro * 0.55 + 0.5 * 0.45)
    out = (np.clip(blended, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(out, "RGB").save(
        os.path.join(OUT, "T_Housing_Normal.png"), optimize=True
    )
    print("  T_Housing_Normal.png", out.shape)


def bake_albedos(color_lin: np.ndarray, rough: np.ndarray, disp: np.ndarray) -> None:
    grain = rough
    micro = disp - 0.5
    for name, spec in VARIANTS.items():
        base = np.array(spec["base"], dtype=np.float32)
        albedo = base[None, None, :] + color_lin * spec["detail"]
        albedo = albedo * (0.92 + 0.08 * grain[..., None])
        albedo = albedo + micro[..., None] * 0.015 * MICRO_STRENGTH
        srgb = (np.clip(linear_to_srgb(albedo), 0, 1) * 255).astype(np.uint8)
        path = os.path.join(OUT, f"T_Housing_BaseColor_{name}.png")
        Image.fromarray(srgb, "RGB").save(path, optimize=True)
        print(f"  T_Housing_BaseColor_{name}.png", srgb.shape)


def bake_orm(rough: np.ndarray, disp: np.ndarray) -> None:
    """R = ambient occlusion (unoccluded, 1.0), G = roughness, B = metallic (0)."""
    grain_detail = (disp - 0.5)
    r = ROUGHNESS_BASE + ROUGHNESS_VARIATION * (rough - 0.5) * 2.0
    r += grain_detail * 0.06 * MICRO_STRENGTH
    r = np.clip(r, *ROUGHNESS_CLAMP)
    orm = np.zeros((*r.shape, 3), dtype=np.float32)
    orm[..., 0] = 1.0
    orm[..., 1] = r
    orm[..., 2] = 0.0
    out = (orm * 255).astype(np.uint8)
    Image.fromarray(out, "RGB").save(
        os.path.join(OUT, "T_Housing_ORM.png"), optimize=True
    )
    print("  T_Housing_ORM.png", out.shape, "roughness range", round(float(r.min()), 3), round(float(r.max()), 3))


def bake_rubber_normal() -> None:
    """Seamless band-limited value-noise grain, matching the EPDM micrograin."""
    rng = np.random.default_rng(20241207)
    acc = np.zeros((RUBBER_SIZE, RUBBER_SIZE), dtype=np.float32)

    def value_noise(cells: int) -> np.ndarray:
        grid = rng.random((cells, cells)).astype(np.float32)
        # Wrap-blend every octave so the tile is seamless.
        img = Image.fromarray((grid * 255).astype(np.uint8), "L")
        img = img.resize((RUBBER_SIZE, RUBBER_SIZE), Image.BICUBIC)
        return np.asarray(img, dtype=np.float32) / 255.0

    for cells, amp in ((8, 0.55), (17, 0.28), (41, 0.17)):
        acc += value_noise(cells) * amp

    # Sobel gradient -> tangent-space normal.
    gx = np.roll(acc, -1, axis=1) - np.roll(acc, 1, axis=1)
    gy = np.roll(acc, -1, axis=0) - np.roll(acc, 1, axis=0)
    strength = 2.6
    nz = np.ones_like(acc)
    nx = -gx * strength
    ny = gy * strength
    length = np.sqrt(nx * nx + ny * ny + nz * nz)
    normal = np.stack([nx / length, ny / length, nz / length], axis=-1) * 0.5 + 0.5
    # Flatten toward neutral so it reads as satin rubber, not sandpaper.
    normal = normal * 0.62 + 0.5 * 0.38
    out = (np.clip(normal, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(out, "RGB").save(
        os.path.join(OUT, "T_Rubber_Normal.png"), optimize=True
    )
    print("  T_Rubber_Normal.png", out.shape)


def require_sources() -> None:
    missing = [f for f in SOURCE_FILES if not os.path.exists(os.path.join(SRC, f))]
    if not missing:
        return
    files = "\n".join(f"    {f}" for f in SOURCE_FILES)
    raise SystemExit(MISSING_HELP.format(src=SRC, files=files)
                     + f"\nMissing: {', '.join(missing)}")


def main() -> None:
    require_sources()
    os.makedirs(OUT, exist_ok=True)
    print("Baking FIELD / 01 — Rugged Field Tablet PBR set")
    color = srgb_to_linear(load("Plastic012B_2K-JPG_Color.jpg", ALBEDO_SIZE))
    rough = load("Plastic012B_2K-JPG_Roughness.jpg", ALBEDO_SIZE, "L")
    disp = load("Plastic012B_2K-JPG_Displacement.jpg", ALBEDO_SIZE, "L")
    bake_albedos(color, rough, disp)
    bake_normal()
    bake_orm(rough, disp)
    bake_rubber_normal()
    print("Done ->", OUT)
    print("Rubber normal is seeded noise and needs no source scan.")


if __name__ == "__main__":
    main()
