"""Shared helpers for the Vanishing Points first-person viewmodel build."""
import os
import math
import json

import bpy
from mathutils import Vector, Matrix


def log(*args):
    print("[VM]", *args, flush=True)


ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
VM_DIR = os.path.join(ROOT, "blender", "viewmodel")
RENDERS = os.path.join(VM_DIR, "renders")
TEX_DIR = os.path.join(VM_DIR, "textures")
for d in (RENDERS, TEX_DIR):
    os.makedirs(d, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_source():
    src = os.path.join(ROOT, "public", "models", "fps_arms_rigged_para_cc0.glb")
    bpy.ops.import_scene.gltf(filepath=src)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    body = next(o for o in bpy.data.objects if o.type == "MESH" and any(m.type == "ARMATURE" for m in o.modifiers))
    for o in list(bpy.data.objects):
        if o not in (arm, body):
            bpy.data.objects.remove(o, do_unlink=True)
    return arm, body


def normalize_units(arm, body, factor=None):
    """Bake the import's unit transform into mesh vertices and bone rest data.

    FBX comes in centimetres with a 0.01 object scale; glTF can arrive with any
    inherited scale. Either way both objects must end at identity with data in
    metres, otherwise the skinned mesh no longer matches its skeleton.
    """
    arm.animation_data_clear()
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)

    world = body.matrix_world.copy()
    scale = factor if factor is not None else world.to_scale().x
    if abs(scale - 1.0) > 1e-9:
        world = Matrix.Scale(scale, 4) @ Matrix.Translation(world.to_translation())

    # Bake the world scale (not translation: both objects must share an origin).
    body.data.transform(Matrix.Scale(scale, 4))
    body.data.update()
    body.parent = None
    body.matrix_parent_inverse = Matrix.Identity(4)
    body.matrix_world = Matrix.Identity(4)

    arm.parent = None
    arm.matrix_parent_inverse = Matrix.Identity(4)
    arm.matrix_world = Matrix.Identity(4)

    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for eb in arm.data.edit_bones:
        eb.head = eb.head * scale
        eb.tail = eb.tail * scale
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()


def eval_bounds(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    me = ev.to_mesh()
    coords = [ev.matrix_world @ v.co for v in me.vertices]
    ev.to_mesh_clear()
    lo = Vector((min(c.x for c in coords), min(c.y for c in coords), min(c.z for c in coords)))
    hi = Vector((max(c.x for c in coords), max(c.y for c in coords), max(c.z for c in coords)))
    return lo, hi


def mesh_stats(obj):
    me = obj.data
    return {
        "verts": len(me.vertices),
        "tris": sum(len(p.vertices) - 2 for p in me.polygons),
        "uv_layers": [uv.name for uv in me.uv_layers],
        "groups": len(obj.vertex_groups),
    }


def setup_render(engine="BLENDER_EEVEE", res=900, samples=64):
    scene = bpy.context.scene
    scene.render.engine = engine
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    try:
        scene.eevee.taa_render_samples = samples
    except Exception:
        pass
    world = bpy.data.worlds.new("VMWorld")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.045, 0.05, 0.058, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    return scene


def add_area(scene, name, loc, energy, size, color=(1, 1, 1), target=(0, 0, 0)):
    d = bpy.data.lights.new(name, "AREA")
    d.energy = energy
    d.size = size
    d.color = color
    d.shape = "DISK"
    o = bpy.data.objects.new(name, d)
    scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


def make_camera(scene, lens=85):
    cd = bpy.data.cameras.new("cam")
    cd.lens = lens
    cam = bpy.data.objects.new("cam", cd)
    scene.collection.objects.link(cam)
    scene.camera = cam
    return cam


def shoot(scene, cam, path, location, target, lens=None):
    if lens:
        cam.data.lens = lens
    cam.location = Vector(location)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    log("rendered", os.path.basename(path))


def save_json(path, data):
    with open(path, "w") as f:
        json.dump(data, f, indent=2)
