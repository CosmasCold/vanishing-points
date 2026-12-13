#!/usr/bin/env python3
"""
Assembles the three marketplace publication folders from the approved material.

    store/fab/        both customer ZIPs, every gallery image, the video, LISTING.md
    store/itch/       both customer ZIPs, itch cover + screenshots, the video, LISTING.md
    store/cgtrader/   the model ZIP (+ Godot ZIP), CGTrader covers + gallery, LISTING.md

Also writes dist/SHA256SUMS.txt and a CHECKSUMS.txt inside each folder.

This script is seller-side only: store/ is excluded from every distribution
package by tools/package.py, and this script is excluded by name.

Run:  py -3 tools/publish_kit.py
"""

from __future__ import annotations

import hashlib
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DIST = os.path.join(ROOT, "dist")
STORE = os.path.join(ROOT, "store")
IMAGES = os.path.join(STORE, "images")
RENDERS = os.path.join(ROOT, "renders")
VERSION = "1.0.0"

MODEL_ZIP = f"FIELD-01-Rugged-Field-Tablet-Model-{VERSION}.zip"
GODOT_ZIP = f"FIELD-01-Rugged-Field-Tablet-Godot-{VERSION}.zip"
VIDEO = "rugged_field_tablet_demo.mp4"

GALLERY = [
    "fab_gallery_01_hero.jpg",
    "fab_gallery_02_front.jpg",
    "fab_gallery_03_back.jpg",
    "fab_gallery_04_detail.jpg",
    "fab_gallery_05_variants.jpg",
    "fab_gallery_06_screen.jpg",
    "fab_gallery_07_screen_map.jpg",
]

PLAN = {
    "fab": {
        "packages": [MODEL_ZIP, GODOT_ZIP],
        "images": ["fab_cover_1920x1080.jpg", "fab_thumb_1000x1000.jpg"] + GALLERY,
        "video": True,
    },
    "itch": {
        "packages": [MODEL_ZIP, GODOT_ZIP],
        "images": [
            "itch_cover_630x500.png",
            "fab_gallery_01_hero.jpg",
            "fab_gallery_06_screen.jpg",
            "fab_gallery_05_variants.jpg",
            "fab_gallery_04_detail.jpg",
            "fab_gallery_07_screen_map.jpg",
        ],
        "video": True,
    },
    "cgtrader": {
        "packages": [MODEL_ZIP, GODOT_ZIP],
        "images": [
            "cgtrader_cover_1200x900.jpg",
            "cgtrader_square_2048.jpg",
        ] + GALLERY,
        "video": True,
    },
}


def sha256(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def copy(src: str, dst: str) -> None:
    if not os.path.exists(src):
        raise SystemExit(f"missing source file: {os.path.relpath(src, ROOT)}")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy2(src, dst)


def main() -> int:
    missing = [z for z in (MODEL_ZIP, GODOT_ZIP)
               if not os.path.exists(os.path.join(DIST, z))]
    if missing:
        raise SystemExit(f"missing {', '.join(missing)}; run tools/package.py first")

    print(f"Assembling publication kits for FIELD / 01 — Rugged Field Tablet {VERSION}")

    # dist-level checksums, the canonical record of what is being sold.
    lines = []
    for name in (MODEL_ZIP, GODOT_ZIP):
        path = os.path.join(DIST, name)
        lines.append(f"{sha256(path)}  {name}")
        print(f"  {sha256(path)}  {name}  {os.path.getsize(path) / 1e6:.1f} MB")
    with open(os.path.join(DIST, "SHA256SUMS.txt"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write("\n".join(lines) + "\n")

    for platform, spec in PLAN.items():
        base = os.path.join(STORE, platform)
        for folder in ("images", "video"):
            target = os.path.join(base, folder)
            if os.path.isdir(target):
                shutil.rmtree(target)
            os.makedirs(target, exist_ok=True)

        for zip_name in spec["packages"]:
            copy(os.path.join(DIST, zip_name), os.path.join(base, zip_name))
        for image in spec["images"]:
            copy(os.path.join(IMAGES, image), os.path.join(base, "images", image))
        if spec["video"]:
            copy(os.path.join(RENDERS, VIDEO), os.path.join(base, "video", VIDEO))

        # Per-folder checksums cover the uploads a buyer actually downloads.
        entries = []
        for name in spec["packages"]:
            path = os.path.join(base, name)
            entries.append(f"{sha256(path)}  {name}")
        with open(os.path.join(base, "CHECKSUMS.txt"), "w", encoding="utf-8", newline="\n") as fh:
            fh.write("\n".join(entries) + "\n")

        total = sum(os.path.getsize(os.path.join(dp, f))
                    for dp, _, fs in os.walk(base) for f in fs)
        print(f"\n  store/{platform}/  {total / 1e6:.1f} MB")

    print("\nPUBLISH_KIT_DONE")
    return 0


if __name__ == "__main__":
    sys.exit(main())
