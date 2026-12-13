"""Compare matching Phase 4 before/after screenshots.

Usage:
  python scripts/verification/compare-rendering-captures.py <before> <after>

Prints mean luma, mean absolute difference (0-255), the share of pixels that
changed by more than 16/255, and a pass/fail per pose. Animated water, mist and
vegetation make tiny differences expected; a visual regression is a large luma
shift or a large share of changed pixels.
"""

from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageStat

MAX_MEAN_ABS = 6.0
MAX_CHANGED_SHARE = 0.08
CHANGED_THRESHOLD = 16


def luma(image: Image.Image) -> float:
    return ImageStat.Stat(image.convert("L")).mean[0]


def compare(name: str, before: Path, after: Path) -> bool:
    a = Image.open(before).convert("RGB")
    b = Image.open(after).convert("RGB")
    if a.size != b.size:
        print(f"FAIL {name}: size {a.size} != {b.size}")
        return False

    diff = ImageChops.difference(a, b)
    stat = ImageStat.Stat(diff)
    mean_abs = sum(stat.mean) / len(stat.mean)
    gray = diff.convert("L")
    histogram = gray.histogram()
    changed = sum(histogram[CHANGED_THRESHOLD + 1 :])
    changed_share = changed / float(a.width * a.height)
    luma_a = luma(a)
    luma_b = luma(b)
    luma_delta = abs(luma_a - luma_b)

    ok = (
        luma_delta <= 1.2
        and mean_abs <= MAX_MEAN_ABS
        and changed_share <= MAX_CHANGED_SHARE
    )
    print(
        f"{'PASS' if ok else 'FAIL'} {name}: "
        f"luma {luma_a:.2f} -> {luma_b:.2f} (delta {luma_delta:.2f}), "
        f"mean|diff| {mean_abs:.2f}/255, "
        f"pixels >{CHANGED_THRESHOLD}: {changed_share * 100:.2f}%"
    )
    return ok


def main() -> int:
    if len(sys.argv) != 3:
        print("usage: compare-rendering-captures.py <before-dir> <after-dir>")
        return 2
    before_dir = Path(sys.argv[1])
    after_dir = Path(sys.argv[2])
    names = sorted(p.name for p in before_dir.glob("*.png"))
    shared = [name for name in names if (after_dir / name).exists()]
    if not shared:
        print("no matching captures")
        return 2
    results = [compare(name, before_dir / name, after_dir / name) for name in shared]
    passed = sum(results)
    print(f"\n{passed}/{len(results)} poses within tolerance")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
