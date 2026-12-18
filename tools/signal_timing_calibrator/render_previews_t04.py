"""Studio renders for the VP-T04 blockout and production model.

Usage:
  blender.exe --background --factory-startup --python render_previews_t04.py -- \
      --blend <file.blend> --out <dir> --set blockout|prod [--samples 48] [--res 1400x1050]
"""
from __future__ import annotations

import argparse
import math
import os
import sys

import bpy
from mathutils import Vector

BASE = os.path.dirname(os.path.abspath(__file__))


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--blend", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--set", default="prod", choices=("blockout", "prod"))
    ap.add_argument("--samples", type=int, default=48)
    ap.add_argument("--res", default="1400x1050")
    ap.add_argument("--only", default="")
    return ap.parse_args(argv)


def look_at(cam, loc, target):
    cam.location = loc
    d = Vector(target) - Vector(loc)
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def add_area(name, loc, target, energy, size, color=(1, 1, 1)):
    ld = bpy.data.lights.new(name, "AREA")
    ld.energy = energy
    ld.shape = "RECTANGLE"
    ld.size = size
    ld.size_y = size * 0.75
    ld.color = color
    ob = bpy.data.objects.new(name, ld)
    bpy.context.scene.collection.objects.link(ob)
    look_at(ob, loc, target)
    return ob


def add_studio(scene):
    # world
    world = bpy.data.worlds.new("T04_StudioWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.030, 0.034, 0.040, 1.0)
        bg.inputs["Strength"].default_value = 0.45

    # subtle gradient backdrop floor
    bpy.ops.mesh.primitive_plane_add(size=6.0, location=(0, 0, 0))
    floor = bpy.context.active_object
    floor.name = "StudioFloor"
    fm = bpy.data.materials.new("StudioFloorMat")
    fm.use_nodes = True
    bsdf = fm.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.075, 0.080, 0.088, 1)
    bsdf.inputs["Roughness"].default_value = 0.42
    floor.data.materials.append(fm)

    # large softbox key, fill, rim, low kicker
    add_area("Key", (-0.62, -0.80, 0.85), (0, 0, 0.15), 40, 0.75, (1.0, 0.97, 0.93))
    add_area("Fill", (0.75, -0.55, 0.46), (0, 0, 0.15), 12, 0.85, (0.86, 0.92, 1.0))
    add_area("Rim", (0.22, 0.85, 0.72), (0, 0, 0.17), 30, 0.6, (1.0, 0.94, 0.86))
    add_area("Kicker", (-0.85, 0.35, 0.25), (0, 0, 0.14), 8, 0.7, (0.80, 0.88, 1.0))


def setup_render(scene, samples, res):
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    scene.cycles.max_bounces = 6
    scene.cycles.transmission_bounces = 6
    scene.cycles.glossy_bounces = 4
    scene.render.resolution_x, scene.render.resolution_y = [int(v) for v in res.split("x")]
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.film_transparent = False
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = 0.0


BLOCKOUT_VIEWS = [
    ("blockout_01_front", "ortho", (0.0, -1.5, 0.152), (0.0, 0.0, 0.152), 0.40, 80),
    ("blockout_02_three_quarter", "persp", (0.46, -0.72, 0.42), (0.0, 0.0, 0.145), None, 82),
    ("blockout_03_side", "ortho", (1.5, 0.0, 0.152), (0.0, 0.0, 0.152), 0.42, 80),
    ("blockout_04_rear_three_quarter", "persp", (-0.42, 0.70, 0.40), (0.0, 0.0, 0.145), None, 82),
    ("blockout_05_top_three_quarter", "persp", (0.42, -0.35, 0.68), (0.0, 0.0, 0.12), None, 82),
]

PROD_VIEWS = [
    ("01_hero_three_quarter", "persp", (0.50, -0.82, 0.45), (0.0, 0.0, 0.155), None, 68),
    ("02_front_orthographic", "ortho", (0.0, -1.5, 0.158), (0.0, 0.0, 0.158), 0.45, 80),
    ("03_rear_three_quarter", "persp", (-0.50, 0.82, 0.45), (0.0, 0.0, 0.155), None, 68),
    ("04_side_profile", "ortho", (1.5, 0.0, 0.158), (0.0, 0.0, 0.158), 0.45, 80),
    ("05_display_closeup", "persp", (0.05, -0.37, 0.245), (0.0, -0.075, 0.182), None, 88),
    ("06_control_panel_closeup", "persp", (-0.04, -0.42, 0.115), (-0.005, -0.075, 0.088), None, 82),
    ("07_connector_closeup", "persp", (0.03, -0.34, 0.075), (0.0, -0.080, 0.045), None, 92),
    ("08_handle_top_closeup", "persp", (0.26, -0.36, 0.53), (0.0, -0.010, 0.268), None, 82),
    ("09_material_closeup", "persp", (-0.22, -0.30, 0.22), (-0.10, -0.070, 0.17), None, 92),
    ("10_rear_orthographic", "ortho", (0.0, 1.5, 0.158), (0.0, 0.0, 0.158), 0.45, 80),
]


def main():
    a = parse_args()
    bpy.ops.wm.open_mainfile(filepath=a.blend)
    scene = bpy.context.scene
    add_studio(scene)
    setup_render(scene, a.samples, a.res)
    cam_data = bpy.data.cameras.new("T04_Cam")
    cam = bpy.data.objects.new("T04_Cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam_data.clip_start = 0.01
    cam_data.clip_end = 50.0

    os.makedirs(a.out, exist_ok=True)
    views = BLOCKOUT_VIEWS if a.set == "blockout" else PROD_VIEWS
    for name, kind, loc, target, ortho_scale, lens in views:
        if a.only and a.only not in name:
            continue
        look_at(cam, loc, target)
        if kind == "ortho":
            cam_data.type = "ORTHO"
            cam_data.ortho_scale = ortho_scale
        else:
            cam_data.type = "PERSP"
            cam_data.lens = lens
        scene.render.filepath = os.path.join(a.out, name + ".png")
        bpy.ops.render.render(write_still=True)
        print("[T04 render] saved", scene.render.filepath, flush=True)


if __name__ == "__main__":
    main()
