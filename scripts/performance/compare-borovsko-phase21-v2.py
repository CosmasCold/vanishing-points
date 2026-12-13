"""Phase 2.1 pixel comparison v2: streamed vs streamAll captures.

Images are 722x1208 (portrait). Rendered area is the top portion.
HUD panels: perf HUD top-left, streaming panel top-right (streamed only).
We mask generously: left 55% width x top 30% height, right 45% x top 42%.
Also reports centre-region only (no HUD at all) and saves a diff heatmap
(top 60% only) for visual inspection. Downsamples x2 for robustness print.
"""
from PIL import Image
import numpy as np
import os

BASE = "artifacts/captures/borovsko/phase21"

def load(p):
    im = Image.open(p).convert("RGB")
    return im

def stats(diff):
    mad = diff.mean(); mx = diff.max()
    frac10 = (diff.max(axis=-1) > 10).mean() * 100
    frac30 = (diff.max(axis=-1) > 30).mean() * 100
    return mad, mx, frac10, frac30

def compare(x, y):
    a = load(os.path.join(BASE, x)); b = load(os.path.join(BASE, y))
    w, h = a.size
    y1 = int(h * 0.60)
    a = a.crop((0, 0, w, y1)); b = b.crop((0, 0, w, y1))
    aa = np.asarray(a, dtype=np.int16); bb = np.asarray(b, dtype=np.int16)
    diff = np.abs(aa - bb)
    hh, ww = diff.shape[:2]
    # full frame (includes HUDs - expected to differ)
    mad, mx, f10, f30 = stats(diff)
    print(f"{x} vs {y} [{w}x{h}, top60%]")
    print(f"  FULL      mean {mad:.3f} max {mx} >10 {f10:.3f}% >30 {f30:.4f}%")
    # centre region: x 40%-60% (no HUDs), full height of crop
    cx0, cx1 = int(ww*0.40), int(ww*0.60)
    mad, mx, f10, f30 = stats(diff[:, cx0:cx1])
    print(f"  CENTRE    mean {mad:.3f} max {mx} >10 {f10:.3f}% >30 {f30:.4f}%")
    # bottom band of rendered area (below HUDs): y 50%-60% of crop
    by0 = int(hh*0.50)
    mad, mx, f10, f30 = stats(diff[by0:, int(ww*0.1):int(ww*0.9)])
    print(f"  LOWBAND   mean {mad:.3f} max {mx} >10 {f10:.3f}% >30 {f30:.4f}%")
    # save diff heatmap (amplified)
    heat = np.clip(diff * 4, 0, 255).astype(np.uint8)
    out = os.path.join(BASE, "diff-" + x.replace(".png", "") + ".png")
    Image.fromarray(heat).save(out)
    print(f"  heatmap: {out}")

pairs = [
    ("streamed-spawn.png", "streamall-spawn.png"),
    ("streamed-bridge-middle.png", "streamall-bridge-middle.png"),
    ("streamed-far-shore.png", "streamall-far-shore.png"),
    ("streamed-far-corner.png", "streamall-far-corner.png"),
]
for x, y in pairs:
    compare(x, y)
print("done")
