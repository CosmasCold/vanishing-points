"""Render turntable checks of the built master so the character can be inspected
without opening the UI.

  blender.exe --background blender/invone/InvOne_Master.blend --python blender/invone/02_render_check.py
"""

import math
import os

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "renders")
os.makedirs(OUT, exist_ok=True)

scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [
    e.bl_rna.identifier for e in bpy.types.RenderEngine.__subclasses__()
] else "BLENDER_EEVEE"
scene.render.resolution_x = 720
scene.render.resolution_y = 960
scene.render.film_transparent = False
scene.render.image_settings.file_format = "PNG"

# world light
world = bpy.data.worlds.new("CheckWorld") if not bpy.data.worlds else bpy.data.worlds[0]
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
if bg:
    bg.inputs[0].default_value = (0.05, 0.055, 0.06, 1)
    bg.inputs[1].default_value = 1.2

# key + fill
for name, loc, energy, size in (("Key", (1.8, -2.4, 2.4), 900, 2.0),
                                ("Fill", (-2.2, -1.6, 1.6), 260, 3.0),
                                ("Rim", (0.6, 2.6, 2.2), 500, 1.6)):
    if name in bpy.data.objects:
        continue
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.size = size
    ob = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = loc
    direction = Vector((0, 0, 1.0)) - Vector(loc)
    ob.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

# camera
cam_data = bpy.data.cameras.new("CheckCam")
cam_data.lens = 70
cam = bpy.data.objects.new("CheckCam", cam_data)
bpy.context.scene.collection.objects.link(cam)
scene.camera = cam

target = Vector((0, 0, 1.0))
shots = {
    "front": (Vector((0, -4.2, 1.15)), Vector((0, 0, 1.0)), 60),
    "three_quarter": (Vector((2.6, -3.2, 1.35)), Vector((0, 0, 1.02)), 70),
    "face": (Vector((0.35, -0.95, 1.70)), Vector((0, 0, 1.72)), 85),
    "back": (Vector((-1.4, 3.8, 1.3)), Vector((0, 0, 1.02)), 65),
}

for name, (loc, look, lens) in shots.items():
    cam.location = loc
    cam_data.lens = lens
    cam.rotation_euler = (look - loc).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(OUT, "invone_%s.png" % name)
    bpy.ops.render.render(write_still=True)
    print("RENDERED", scene.render.filepath)
