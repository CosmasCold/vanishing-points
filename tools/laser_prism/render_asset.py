import bpy, os, math
import mathutils

BASE = os.path.dirname(os.path.abspath(__file__))
BLEND = os.path.join(BASE, "laser_prism_master.blend")
RENDER_DIR = os.path.join(BASE, "renders")
os.makedirs(RENDER_DIR, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene

scene.render.engine = 'CYCLES'
scene.cycles.samples = 96
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.image_settings.file_format = 'PNG'
scene.cycles.use_denoising = True
scene.render.film_transparent = False

world = bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs[0].default_value = (0.05,0.05,0.055,1)
bg.inputs[1].default_value = 1.0

# ground
bpy.ops.mesh.primitive_plane_add(size=4, location=(0,0,-0.6))
g = bpy.context.active_object
g.name = "Ground"
gm = bpy.data.materials.new("GroundMat")
gm.use_nodes=True
bsdf=gm.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value=(0.18,0.18,0.19,1)
bsdf.inputs["Roughness"].default_value=0.8
g.data.materials.append(gm)

def add_light(name, typ, loc, energy, size=1.0, rot=None):
    ld = bpy.data.lights.new(name=name, type=typ)
    ld.energy = energy
    if typ=='AREA':
        ld.size = size
    o = bpy.data.objects.new(name, ld)
    bpy.context.collection.objects.link(o)
    o.location = loc
    if rot: o.rotation_euler = rot
    return o

add_light("Key", "AREA", (2.5,-2.0,2.8), 1200, 2.0)
add_light("Fill", "AREA", (-2.0,-1.0,1.8), 400, 2.5)
add_light("Rim", "AREA", (0.5,2.2,2.0), 600, 1.5)
add_light("Top", "AREA", (0,0,3.5), 300, 3.0)
add_light("Accent", "AREA", (0.8,-0.6,0.6), 200, 0.6)

cam_data = bpy.data.cameras.new("Camera")
cam = bpy.data.objects.new("Camera", cam_data)
bpy.context.collection.objects.link(cam)
scene.camera = cam

def render_view(name, loc, target):
    cam.location = loc
    direction = mathutils.Vector(target) - mathutils.Vector(loc)
    rot = direction.to_track_quat('-Z', 'Y')
    cam.rotation_euler = rot.to_euler()
    scene.render.filepath = os.path.join(RENDER_DIR, name + ".png")
    bpy.ops.render.render(write_still=True)
    print("rendered", name)

render_view("01_instrument_front_three_quarter", (1.2,-1.4,0.9), (0,0,0.15))
render_view("02_instrument_rear_three_quarter", (-1.0,1.3,0.8), (0,0,0.15))
render_view("03_instrument_optical_assembly_closeup", (0.35,-0.7,0.22), (0,0.12,0.15))
render_view("04_instrument_materials_closeup", (0.6,-0.4,0.45), (0.08,0.0,0.16))
render_view("05_target_front_three_quarter", (1.3,-0.9,0.7), (0.6,0,0.35))
render_view("06_target_reflector_closeup", (0.9,-0.5,0.62), (0.6,0.04,0.62))
render_view("07_instrument_and_target_together", (2.4,-2.2,1.6), (0.3,0,0.25))

print("RENDER DONE")
