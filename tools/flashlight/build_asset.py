import bpy, os, math
from math import cos, pi, radians, sin

BASE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(BASE, "textures")
OUT_BLEND = os.path.join(BASE, "flashlight_master.blend")
OUT_GLB = os.path.join(BASE, "flashlight.glb")
OUT_FBX = os.path.join(BASE, "flashlight.fbx")

os.makedirs(TEX, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0

def new_collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c

col_body = new_collection("Body")
col_optics = new_collection("Optics")
col_controls = new_collection("Controls")
col_grip = new_collection("Grip")

def link(obj, col):
    if obj.name not in col.objects:
        col.objects.link(obj)
    if obj.name in scene.collection.objects:
        scene.collection.objects.unlink(obj)

# Material definitions (5 slots per spec)
def make_mat(name, base_color, metallic, roughness, normal_strength=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = base_color + (1.0,)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    return m

# 1. Body_AnodizedMetal
mat_body = make_mat("Body_AnodizedMetal", (0.098, 0.110, 0.125), 0.90, 0.38)
# 2. Rubber_Grip_Port
mat_rubber = make_mat("Rubber_Grip_Port", (0.082, 0.086, 0.090), 0.0, 0.78)
# 3. Reflector_Mirror
mat_reflector = make_mat("Reflector_Mirror", (0.88, 0.89, 0.90), 0.98, 0.10)
# 4. Lens_Glass
mat_glass = make_mat("Lens_Glass", (0.90, 0.88, 0.95), 0.0, 0.05)
mat_glass.node_tree.nodes["Principled BSDF"].inputs["Transmission Weight"].default_value = 0.92
mat_glass.node_tree.nodes["Principled BSDF"].inputs["IOR"].default_value = 1.45
mat_glass.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 1.0
mat_glass.node_tree.nodes["Principled BSDF"].inputs["Coat Roughness"].default_value = 0.05
# 5. Emitter_LED
mat_led = make_mat("Emitter_LED", (0.04, 0.04, 0.05), 0.0, 0.40)
mat_led_emissive = mat_led  # will set emissive in Three.js

# Dimensions (meters) - tactical flashlight ~17cm
BARREL_R = 0.013
BARREL_LEN = 0.095
GRIP_R = 0.015
GRIP_LEN = 0.045
BEZEL_R = 0.017
BEZEL_LEN = 0.018
TAIL_R = 0.014
TAIL_LEN = 0.012
TOTAL_LEN = BARREL_LEN + GRIP_LEN + BEZEL_LEN + TAIL_LEN

def create_cylinder(name, radius, length, loc, mat, segments=48, col=None):
    bpy.ops.mesh.primitive_cylinder_add(
        radius=radius, depth=length, vertices=segments,
        location=loc, rotation=(math.pi/2, 0, 0)
    )
    o = bpy.context.active_object
    o.name = name
    if mat:
        o.data.materials.append(mat)
    if col:
        link(o, col)
    return o

def create_cone(name, radius1, radius2, length, loc, mat, segments=48, col=None):
    bpy.ops.mesh.primitive_cone_add(
        radius1=radius1, radius2=radius2, depth=length, vertices=segments,
        location=loc, rotation=(math.pi/2, 0, 0)
    )
    o = bpy.context.active_object
    o.name = name
    if mat:
        o.data.materials.append(mat)
    if col:
        link(o, col)
    return o

# Build flashlight along Z axis, lens at +Z end
# Tail cap at z=0, barrel extends to +Z
z = 0.0

# 1. Tail cap
tail = create_cylinder("flashlight-tail-cap", TAIL_R, TAIL_LEN, (0, 0, z + TAIL_LEN/2), mat_body, col=col_body)
z += TAIL_LEN

# 2. Grip section (knurled)
grip = create_cylinder("flashlight-grip", GRIP_R, GRIP_LEN, (0, 0, z + GRIP_LEN/2), mat_body, col=col_grip)
z += GRIP_LEN

# 3. Barrel
barrel = create_cylinder("flashlight-barrel", BARREL_R, BARREL_LEN, (0, 0, z + BARREL_LEN/2), mat_body, col=col_body)
z += BARREL_LEN

# 4. Bezel (slightly wider)
bezel = create_cylinder("flashlight-bezel", BEZEL_R, BEZEL_LEN, (0, 0, z + BEZEL_LEN/2), mat_body, col=col_body)
z += BEZEL_LEN

# 5. Reflector (inside bezel, cone shape)
reflector = create_cone("flashlight-reflector", BEZEL_R*0.85, BARREL_R*0.6, BEZEL_LEN*0.8, (0, 0, z - BEZEL_LEN*0.5), mat_reflector, col=col_optics)

# 6. Lens (glass disc at front)
bpy.ops.mesh.primitive_cylinder_add(radius=BEZEL_R*0.9, depth=0.002, vertices=48, location=(0, 0, z), rotation=(math.pi/2, 0, 0))
lens = bpy.context.active_object
lens.name = "flashlight-lens-glass"
lens.data.materials.append(mat_glass)
link(lens, col_optics)

# 7. LED emitter (behind lens)
bpy.ops.mesh.primitive_circle_add(radius=BARREL_R*0.5, location=(0, 0, z - 0.003), rotation=(math.pi/2, 0, 0))
emitter = bpy.context.active_object
emitter.name = "flashlight-emitter"
emitter.data.materials.append(mat_led)
link(emitter, col_optics)

# 8. Power switch (rubber boot on grip)
bpy.ops.mesh.primitive_cube_add(size=1, location=(GRIP_R*0.9, 0, (TAIL_LEN + GRIP_LEN/2)), rotation=(0, 0, 0))
switch_boot = bpy.context.active_object
switch_boot.name = "flashlight-switch-boot"
switch_boot.scale = (0.004, 0.008, 0.012)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
switch_boot.data.materials.append(mat_rubber)
link(switch_boot, col_controls)

# 9. USB port cover (rubber) on tail cap
bpy.ops.mesh.primitive_cube_add(size=1, location=(-TAIL_R*0.9, 0, TAIL_LEN*0.3))
usb_cover = bpy.context.active_object
usb_cover.name = "flashlight-usb-cover"
usb_cover.scale = (0.003, 0.006, 0.008)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
usb_cover.data.materials.append(mat_rubber)
link(usb_cover, col_controls)

# 10. Indicator LED on tail cap
bpy.ops.mesh.primitive_circle_add(radius=0.002, location=(-TAIL_R*0.5, 0, TAIL_LEN*0.8), rotation=(math.pi/2, 0, 0))
indicator = bpy.context.active_object
indicator.name = "flashlight-indicator-led"
indicator.data.materials.append(mat_led)
link(indicator, col_controls)

# UV mapping: cylindrical projection on barrel/grip/bezel/tail
for obj in [barrel, grip, bezel, tail]:
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.cylinder_project(direction='VIEW_ON_EQUATOR', scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')

# UV mapping: smart project for remaining parts (skip in background if unavailable)
for obj in [lens, reflector, switch_boot, usb_cover, indicator, emitter]:
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    try:
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=66.0, island_margin=0.02)
        bpy.ops.object.mode_set(mode='OBJECT')
    except Exception:
        try:
            bpy.ops.object.mode_set(mode='OBJECT')
        except Exception:
            pass

# Smooth shading on all
for obj in bpy.data.objects:
    if obj.type == 'MESH':
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.shade_smooth()

# Apply bevel to body parts for chamfered edges
for obj in [barrel, grip, bezel, tail]:
    mod = obj.modifiers.new(name="Bevel", type='BEVEL')
    mod.width = 0.0008
    mod.segments = 3
    mod.profile = 0.5
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier="Bevel")

# Export
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)

# GLB export with Draco
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_materials='EXPORT',
    export_normals=True,
)

# FBX export
bpy.ops.export_scene.fbx(
    filepath=OUT_FBX,
    use_selection=False,
    object_types={'MESH'},
)

print("DONE: flashlight asset built and exported")
print(f"GLB: {OUT_GLB}")
print(f"FBX: {OUT_FBX}")
print(f"Blend: {OUT_BLEND}")
