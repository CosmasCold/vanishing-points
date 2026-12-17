"""Render studio views of tools/hydrophone_field_kit/hydrophone_field_kit.blend.

Usage:
    blender.exe --background tools/hydrophone_field_kit/hydrophone_field_kit.blend \
        --python tools/hydrophone_field_kit/render_field_kit.py -- \
        --views all --samples 96 --percent 100
"""

from __future__ import annotations

import argparse
import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
VIEWS = {
    "hero": ("Studio_Camera_Hero", "field_kit_hero.png"),
    "reel": ("Studio_Camera_Reel", "field_kit_reel_closeup.png"),
    "winding": ("Studio_Camera_Winding", "field_kit_reel_winding_closeup.png"),
    "weight": ("Studio_Camera_Weight", "field_kit_hydrophone_weight_closeup.png"),
    "recorder": ("Studio_Camera_Recorder", "field_kit_recorder_closeup.png"),
    "headphones": ("Studio_Camera_Headphones", "field_kit_headphones_closeup.png"),
    "connectors": ("Studio_Camera_Connectors", "field_kit_recorder_connectors_closeup.png"),
    "inline": ("Studio_Camera_Inline", "field_kit_inline_connector_closeup.png"),
    "guide": ("Studio_Camera_Guide", "field_kit_reel_guide_closeup.png"),
}


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--views", default="all", help="all or comma list: " + ",".join(VIEWS))
    parser.add_argument("--samples", type=int, default=None)
    parser.add_argument("--percent", type=int, default=None)
    parser.add_argument("--out", default=os.path.join(HERE, "renders"))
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
