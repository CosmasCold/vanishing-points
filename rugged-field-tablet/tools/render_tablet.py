"""
Product render rig for the Rugged Field Tablet.

Run:  blender --background --python tools/render_tablet.py -- <preset> [samples]

Presets: hero, front, back, detail, variants, screen
Renders land in renders/.
"""

from __future__ import annotations

import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RENDERS = os.path.join(ROOT, "renders")
MODELS = os.path.join(ROOT, "assets", "models")

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PRESET = ARGS[0] if ARGS else "hero"
SAMPLES = int(ARGS[1]) if len(ARGS) > 1 else 96
RES = (int(ARGS[2]), int(ARGS[3])) if len(ARGS) > 3 else (1400, 900)


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load_device(lod="lod0"):
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, f"rugged_field_tablet_{lod}.glb"))
    return [o for o in bpy.context.scene.objects if o.type == "MESH"]


def studio(dark=True):
    scene = bpy.context.scene
    world = bpy.data.worlds.new("Studio")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes["Background"]
    bg.inputs[0].default_value = (0.035, 0.038, 0.042, 1.0) if dark else (0.72, 0.73, 0.74, 1.0)
    bg.inputs[1].default_value = 0.55 if dark else 1.2

    # Seamless sweep behind the device.
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, -0.30))
    floor = bpy.context.object
    floor.name = "Sweep"
    mat = bpy.data.materials.new("M_Sweep")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.020, 0.023, 0.026, 1.0) if dark else (0.62, 0.63, 0.64, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.42
    floor.data.materials.append(mat)

    def area(name, loc, rot, size, power, color=(1, 1, 1)):
        light = bpy.data.lights.new(name, "AREA")
        light.energy = power
        light.size = size
        light.color = color
        obj = bpy.data.objects.new(name, light)
        obj.location = loc
        obj.rotation_euler = rot
        bpy.context.scene.collection.objects.link(obj)
        return obj

    # Broad key from front-left, tall strip for gradient falloff, cool rim behind.
    # A 330 mm prop needs far less power than the default studio preset suggests;
    # over-lighting turned the near-black graphite into flat mid-grey.
    area("Key", (-0.75, -0.85, 0.95), (math.radians(48), 0, math.radians(-40)), 1.3, 62,
         (1.0, 0.97, 0.93))
    area("Strip", (0.95, -0.35, 0.35), (math.radians(80), 0, math.radians(70)), 0.35, 22,
         (0.80, 0.88, 1.0))
    area("Rim", (0.35, 0.95, 0.75), (math.radians(-58), 0, math.radians(15)), 0.9, 55,
         (0.72, 0.84, 1.0))
    area("Under", (0.0, -0.35, -0.42), (math.radians(-108), 0, 0), 0.9, 7, (1.0, 0.95, 0.9))


def camera(loc, target=(0, 0, 0.0), lens=85, fstop=None):
    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = lens
    cam = bpy.data.objects.new("Cam", cam_data)
    cam.location = loc
    bpy.context.scene.collection.objects.link(cam)
    direction = Vector(target) - Vector(loc)
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam
    if fstop:
        cam_data.dof.use_dof = True
        cam_data.dof.focus_distance = direction.length
        cam_data.dof.aperture_fstop = fstop
        cam_data.dof.aperture_blades = 7
    return cam


def setup_render(samples, res):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.render.image_settings.file_format = "PNG"


def apply_screen_texture(mesh_objects, image_path):
    for obj in mesh_objects:
        if obj.name.startswith("Display_ActiveArea"):
            mat = bpy.data.materials.new("M_Display_Live")
            mat.use_nodes = True
            nt = mat.node_tree
            bsdf = nt.nodes["Principled BSDF"]
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = bpy.data.images.load(image_path)
            tex.interpolation = "Linear"
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
            # Above ~1.0 the LCD starts acting as a softbox and lifts the bezel.
            bsdf.inputs["Emission Strength"].default_value = 0.85
            bsdf.inputs["Base Color"].default_value = (0, 0, 0, 1)
            bsdf.inputs["Roughness"].default_value = 0.55
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
            obj.data.materials.clear()
            obj.data.materials.append(mat)


def set_variant(mesh_objects, variant):
    path = os.path.join(ROOT, "assets", "textures", "polymer",
                        f"T_Housing_BaseColor_{variant}.png")
    if not os.path.exists(path):
        raise SystemExit(f"missing {path}")
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = "sRGB"
    for obj in mesh_objects:
        for slot in obj.material_slots:
            mat = slot.material
            # glTF does not carry Blender custom properties, so identify the
            # housing material by name rather than by a metadata tag.
            if not mat or not mat.name.startswith("M_Housing"):
                continue
            for node in mat.node_tree.nodes:
                if node.type == "TEX_IMAGE" and node.image and "BaseColor" in node.image.name:
                    node.image = img


def render_to(name):
    os.makedirs(RENDERS, exist_ok=True)
    bpy.context.scene.render.filepath = os.path.join(RENDERS, name + ".png")
    bpy.ops.render.render(write_still=True)
    print("RENDERED", bpy.context.scene.render.filepath)


def preset_hero():
    clear()
    objs = load_device()
    studio()
    apply_screen_texture(objs, os.path.join(RENDERS, "_screen_demo.png"))
    setup_render(SAMPLES, RES)
    camera((-0.52, -0.74, 0.35), (0, 0, 0.006), 68, 5.6)
    render_to("product_hero")


def preset_front():
    clear()
    objs = load_device()
    studio()
    apply_screen_texture(objs, os.path.join(RENDERS, "_screen_demo.png"))
    setup_render(SAMPLES, RES)
    # 1.05 m at 85 mm gives ~378 mm of coverage, so the 330 mm body sits inside frame.
    camera((0, -1.05, 0.004), (0, 0, 0.004), 85)
    render_to("product_front")


def preset_back():
    clear()
    load_device()
    studio()
    setup_render(SAMPLES, RES)
    # 70 mm at 0.88 m covers ~450 mm: the 330 mm body fits with margin instead of
    # being cropped at both long edges.
    camera((0.30, 0.80, 0.28), (0, 0, 0.0), 70)
    render_to("product_back")


def preset_detail():
    clear()
    objs = load_device()
    studio()
    apply_screen_texture(objs, os.path.join(RENDERS, "_screen_demo.png"))
    setup_render(SAMPLES, (RES[0], int(RES[0] * 0.68)))
    # No depth of field: at close range a long lens leaves only a few millimetres
    # sharp. Frame the left button column, corner overmold and fasteners.
    camera((-0.20, -0.26, 0.115), (-0.132, 0.010, 0.016), 62)
    render_to("product_detail_hardware")


def preset_variants():
    for variant in ("Graphite", "Olive", "DesertTan", "IndustrialOrange"):
        clear()
        objs = load_device()
        studio()
        apply_screen_texture(objs, os.path.join(RENDERS, "_screen_demo.png"))
        set_variant(objs, variant)
        setup_render(max(48, SAMPLES // 2), (900, 640))
        camera((0.30, -0.78, 0.26), (0, 0, 0.008), 72)
        render_to(f"variant_{variant.lower()}")


def preset_screen():
    """Close-up of the display to evaluate glass and legibility."""
    clear()
    objs = load_device()
    studio()
    apply_screen_texture(objs, os.path.join(RENDERS, "_screen_demo.png"))
    setup_render(SAMPLES, (RES[0], int(RES[0] * 0.66)))
    camera((-0.05, -0.42, 0.05), (0, 0, 0.015), 95, 4.0)
    render_to("product_screen_closeup")


def main():
    globals()[f"preset_{PRESET}"]()
    print("PRESET_DONE", PRESET)


if __name__ == "__main__":
    main()
