"""Render the hydrophone presentation and detail views from tools/hydrophone.blend.

Usage:
    blender.exe --background tools/hydrophone.blend --python tools/render_hydrophone.py -- \
        --views all --samples 128 --percent 100
"""

from __future__ import annotations

import argparse
import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(HERE, "renders")

VIEWS = {
    "hero": ("Studio_Camera_Hero", "hydrophone_hero.png"),
    "acoustic": ("Studio_Camera_DetailAcoustic", "hydrophone_detail_acoustic.png"),
    "connector": ("Studio_Camera_DetailConnector", "hydrophone_detail_connector.png"),
}


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--views", default="all", help="all or comma list: hero,acoustic,connector")
    parser.add_argument("--samples", type=int, default=None)
    parser.add_argument("--percent", type=int, default=None)
    parser.add_argument("--out", default=OUT_DIR)
    args = parser.parse_args(argv)

    os.makedirs(args.out, exist_ok=True)
    scene = bpy.context.scene
    if args.samples is not None:
        scene.cycles.samples = args.samples
    if args.percent is not None:
        scene.render.resolution_percentage = args.percent

    names = list(VIEWS) if args.views == "all" else [v.strip() for v in args.views.split(",") if v.strip()]
    for name in names:
        cam_name, filename = VIEWS[name]
        cam = bpy.data.objects.get(cam_name)
        if cam is None:
            raise SystemExit(f"Missing camera {cam_name}")
        scene.camera = cam
        scene.render.filepath = os.path.join(args.out, filename)
        t0 = time.time()
        print(f"[render] {name}: {cam_name} -> {scene.render.filepath} "
              f"({scene.cycles.samples} spp, {scene.render.resolution_x * scene.render.resolution_percentage // 100}x"
              f"{scene.render.resolution_y * scene.render.resolution_percentage // 100})", flush=True)
        bpy.ops.render.render(write_still=True)
        print(f"[render] {name}: done in {time.time() - t0:.1f}s", flush=True)


if __name__ == "__main__":
    main()
