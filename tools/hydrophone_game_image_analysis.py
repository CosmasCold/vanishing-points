#!/usr/bin/env python3
"""H-28 game-integration screenshot analysis (Pillow only).

Usage:
  python tools/hydrophone_game_image_analysis.py stats [png ...]
  python tools/hydrophone_game_image_analysis.py preview <png> [png ...]

`stats` prints luminance percentiles and highlight/dark-pixel fractions for
final captures (default: all non-_wip PNGs in tools/renders/game_test).
`preview` writes downscaled JPEG review copies to the system temp folder.
"""
from __future__ import annotations

import json
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parent.parent
RENDER_DIR = ROOT / "tools" / "renders" / "game_test"


def fraction_at_or_above(image: Image.Image, threshold: int, total: int) -> float:
    histogram = image.histogram()
    return sum(histogram[threshold:]) / total if total else 0.0


def luminance_percentile(histogram: list[int], total: int, percentile: float) -> int:
    target = total * percentile / 100.0
    cumulative = 0
    for value, count in enumerate(histogram):
        cumulative += count
        if cumulative >= target:
            return value
    return 255


def image_stats(path: Path) -> dict:
    with Image.open(path) as source:
        image = source.convert("RGB")
        original_size = source.size
        original_mode = source.mode
    width, height = image.size
    total = width * height
    red, green, blue = image.split()
    luminance_image = image.convert("L")
    luminance_hist = luminance_image.histogram()
    max_channel = ImageChops.lighter(ImageChops.lighter(red, green), blue)
    min_channel = ImageChops.darker(ImageChops.darker(red, green), blue)

    def pct(p: float) -> int:
        return luminance_percentile(luminance_hist, total, p)

    return {
        "file": path.name,
        "pixels": [width, height],
        "source_mode": original_mode,
        "file_bytes": path.stat().st_size,
        "luma_mean_0_255": round(ImageStat.Stat(luminance_image).mean[0], 2),
        "luma_p01": pct(1),
        "luma_p05": pct(5),
        "luma_p50": pct(50),
        "luma_p95": pct(95),
        "luma_p99": pct(99),
        "dark_fraction_luma_le_8": round(fraction_at_or_above(luminance_image, 256 - 9, total), 6),
        "black_fraction_luma_le_2": round(sum(luminance_hist[:3]) / total, 6),
        "any_channel_ge_254_fraction": round(fraction_at_or_above(max_channel, 254, total), 6),
        "any_channel_ge_250_fraction": round(fraction_at_or_above(max_channel, 250, total), 6),
        "clipped_channel_fractions": {
            "r_ge_254": round(fraction_at_or_above(red, 254, total), 6),
            "g_ge_254": round(fraction_at_or_above(green, 254, total), 6),
            "b_ge_254": round(fraction_at_or_above(blue, 254, total), 6),
        },
        "all_channels_le_2_fraction": round(fraction_at_or_above(min_channel, 0, total) - fraction_at_or_above(min_channel, 3, total), 6),
    }


def run_stats(files: list[Path]) -> None:
    if not files:
        files = sorted(path for path in RENDER_DIR.glob("*.png") if not path.name.startswith("_wip_"))
    results = [image_stats(path) for path in files]
    print(json.dumps(results, indent=2))


def run_preview(files: list[Path]) -> None:
    out_dir = Path(tempfile.gettempdir()) / "vp-hydro-previews"
    out_dir.mkdir(parents=True, exist_ok=True)
    for path in files:
        with Image.open(path) as source:
            image = source.convert("RGB")
            if image.width > 1280:
                height = round(image.height * 1280 / image.width)
                image = image.resize((1280, height), Image.Resampling.LANCZOS)
            output = out_dir / f"{path.stem}.jpg"
            image.save(output, format="JPEG", quality=86, optimize=True)
            print(str(output))


def main() -> None:
    if len(sys.argv) < 2 or sys.argv[1] not in {"stats", "preview"}:
        print(__doc__)
        raise SystemExit(2)
    mode = sys.argv[1]
    files = [Path(arg).resolve() for arg in sys.argv[2:]]
    if mode == "stats":
        run_stats(files)
    else:
        if not files:
            print("preview requires at least one PNG path", file=sys.stderr)
            raise SystemExit(2)
        run_preview(files)


if __name__ == "__main__":
    main()
