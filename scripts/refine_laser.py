import bpy, os, json, math
from mathutils import Vector

BASE = r"C:/Users/gfrei/OneDrive/Desktop/vanishing-points"
SRC = os.path.join(BASE, "tools", "laser_prism", "laser_prism_instrument.glb")
TEX = os.path.join(BASE, "assets", "textures", "pbr")
EXPORT = os.path.join(BASE, "tools", "laser_prism", "laser_prism_instrument.glb")

# Import
bpy.ops.import_scene.gltf(filepath=SRC)

# Remove stray placeholder objects
for name in ("Cube", "Camera"):
    o = bpy.data.objects.get(name)
    if o:
        bpy.data.objects.remove(o, do_unlink=True)

def load_img(rel):
    p = os.path.join(TEX, rel)
    img = bpy.data.images.load(p, check_existing=True)
    return img

# Rebuild tripod as clean, symmetrical geometry
def delete_tripod():
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and (o.name.startswith('Tripod_') or o.name == 'Spreader'):
            bpy.data.objects.remove(o, do_unlink=True)

def add_cyl(name, loc, rot, radius, depth, verts=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    return o

delete_tripod()
feet = [(0.186, 0.0, -0.56), (-0.093, 0.161, -0.56), (-0.093, -0.161, -0.56)]
head = (0.0, 0.0, -0.09)
add_cyl('Tripod_Head', (0.0, 0.0, -0.09), (0.0, 0.0, 0.0), 0.04, 0.02)
add_cyl('Tripod_Column', (0.0, 0.0, -0.22), (0.0, 0.0, 0.0), 0.015, 0.24)
bpy.ops.mesh.primitive_cylinder_add(vertices=3, radius=0.12, depth=0.006, location=(0.0, 0.0, -0.35))
o = bpy.context.active_object
o.name = 'Spreader'
for i, f in enumerate(feet):
    add_cyl('Tripod_Foot_' + str(i), (f[0], f[1], f[2] - 0.005), (0.0, 0.0, 0.0), 0.02, 0.01)
for i, f in enumerate(feet):
    dx = f[0] - head[0]
    dy = f[1] - head[1]
    dz = f[2] - head[2]
    length = math.sqrt(dx * dx + dy * dy + dz * dz)
    mid = ((head[0] + f[0]) / 2.0, (head[1] + f[1]) / 2.0, (head[2] + f[2]) / 2.0)
    direction = Vector((dx, dy, dz)).normalized()
    rot = Vector((0.0, 0.0, 1.0)).rotation_difference(direction).to_euler()
    add_cyl('Tripod_Leg_Upper_' + str(i), mid, (rot.x, rot.y, rot.z), 0.012, length)

# Apply rotation/scale to all meshes (keep locations)
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

def cube_uv(names, cube_size):
    for name in names:
        o = bpy.data.objects.get(name)
        if not o or o.type != 'MESH':
            continue
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.cube_project(cube_size=cube_size, correct_aspect=True, clip_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')

# Clean cubic UVs for painted housing meshes (avoid horizontal streaking)
painted_uv = ["Main_Chassis", "Top_Cover", "Yoke_Housing", "Display_Recess"]
cube_uv(painted_uv, 0.18)

# Consolidate static sub-meshes
def join_objects(names, new_name):
    objs = [bpy.data.objects[n] for n in names if n in bpy.data.objects]
    if len(objs) < 2:
        return
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    bpy.context.active_object.name = new_name

chassis_screws = [o.name for o in meshes if o.name.startswith("Chassis_Screw_")]
ribs = [o.name for o in meshes if o.name.startswith("Rib_")]
level_screws = [o.name for o in meshes if o.name.startswith("Level_Screw_") and not o.name.startswith("Level_Screw_Head")]
level_heads = [o.name for o in meshes if o.name.startswith("Level_Screw_Head_")]
join_objects(chassis_screws, "Chassis_Screws")
join_objects(ribs, "Grip_Ribs")
join_objects(level_screws, "Level_Screws")
join_objects(level_heads, "Level_Screw_Heads")

# Clean cube/cylinder UVs for tripod rubber parts
tripod_uv = [
    "Tripod_Leg_Upper_0", "Tripod_Leg_Upper_1", "Tripod_Leg_Upper_2",
    "Tripod_Leg_Lower_0", "Tripod_Leg_Lower_1", "Tripod_Leg_Lower_2",
    "Tripod_Column", "Spreader", "Tripod_Head",
    "Tripod_Foot_0", "Tripod_Foot_1", "Tripod_Foot_2",
]
cube_uv(tripod_uv, 0.12)

# Helper to set material node tree
def set_mat(mat, base_img=None, metallic_img=None, roughness_img=None, normal_img=None,
            base_const=None, metallic_const=None, roughness_const=None,
            normal_strength=1.0, transmission=0.0, ior=1.5, emission=None):
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    if base_img is not None:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = base_img
        t.image.colorspace_settings.name = 'sRGB'
        nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
    elif base_const is not None:
        bsdf.inputs['Base Color'].default_value = base_const
    if metallic_img is not None:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = metallic_img
        t.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(t.outputs['Color'], bsdf.inputs['Metallic'])
    elif metallic_const is not None:
        bsdf.inputs['Metallic'].default_value = metallic_const
    if roughness_img is not None:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = roughness_img
        t.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(t.outputs['Color'], bsdf.inputs['Roughness'])
    elif roughness_const is not None:
        bsdf.inputs['Roughness'].default_value = roughness_const
    if normal_img is not None:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = normal_img
        t.image.colorspace_settings.name = 'Non-Color'
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = normal_strength
        nt.links.new(t.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Transmission Weight'].default_value = transmission
    bsdf.inputs['IOR'].default_value = ior
    if emission is not None:
        bsdf.inputs['Emission Color'].default_value = emission[0]
        bsdf.inputs['Emission Strength'].default_value = emission[1]

# Load textures
flaking_albedo = load_img("flaking-painted-metal-bl/flaking-painted-metal_albedo_toned.png")
flaking_normal = load_img("flaking-painted-metal-bl/flaking-painted-metal_normal-ogl.png")
flaking_metallic = load_img("flaking-painted-metal-bl/flaking-painted-metal_metallic.png")
flaking_roughness = load_img("flaking-painted-metal-bl/flaking-painted-metal_roughness.png")

brass_albedo = load_img("dull-brass-bl/dull-brass_albedo_ao.png")
brass_normal = load_img("dull-brass-bl/dull-brass_normal-ogl.png")
brass_metallic = load_img("dull-brass-bl/dull-brass_metallic.png")
brass_roughness = load_img("dull-brass-bl/dull-brass_roughness.png")

rubber_albedo = load_img("synth-rubber-bl/synth-rubber-albedo-dark.png")
rubber_normal = load_img("synth-rubber-bl/synth-rubber-normal-ogl.png")
rubber_roughness = load_img("synth-rubber-bl/synth-rubber-roughness.png")

label_img = load_img("custom/label_plate.png")
display_img = load_img("custom/display_screen.png")

# Apply materials
mats = bpy.data.materials

# Painted housing + optical barrel
for name in ("M_Housing_Painted", "M_Optical_Barrel"):
    set_mat(mats[name], base_img=flaking_albedo, roughness_img=flaking_roughness, normal_img=flaking_normal,
            metallic_const=0.08, roughness_const=0.55, normal_strength=1.0)

# Brass
set_mat(mats["M_Brass"], base_img=brass_albedo, metallic_img=brass_metallic,
        roughness_img=brass_roughness, normal_img=brass_normal,
        metallic_const=1.0, normal_strength=1.0)

# Rubber
set_mat(mats["M_Rubber"], base_img=rubber_albedo, roughness_img=rubber_roughness,
        normal_img=rubber_normal, metallic_const=0.0, roughness_const=0.75, normal_strength=1.0)

# Stainless steel
set_mat(mats["M_Stainless_Steel"], base_const=(0.76,0.78,0.80,1.0), metallic_const=1.0,
        roughness_const=0.32)

# Structural aluminium
set_mat(mats["M_Structural_Aluminium"], base_const=(0.62,0.64,0.66,1.0), metallic_const=1.0,
        roughness_const=0.40)

# Polymer
set_mat(mats["M_Polymer"], base_const=(0.08,0.08,0.09,1.0), metallic_const=0.0,
        roughness_const=0.60)

# Glass
set_mat(mats["M_Glass"], base_const=(0.72,0.76,0.80,1.0), metallic_const=0.0,
        roughness_const=0.03, transmission=0.90, ior=1.48)

# Coated optic
set_mat(mats["M_Coated_Optic"], base_const=(0.08,0.12,0.15,1.0), metallic_const=0.0,
        roughness_const=0.05, transmission=0.35, ior=1.48)

# Label
set_mat(mats["M_Label"], base_img=label_img, metallic_const=0.0, roughness_const=0.35)

# Display screen material (new)
if "M_Display_Screen" not in mats:
    mats.new("M_Display_Screen")
set_mat(mats["M_Display_Screen"], base_img=display_img, metallic_const=0.0,
        roughness_const=0.2, emission=((1.0,0.75,0.3,1.0), 0.6))
# assign to Display_Screen mesh
obj = bpy.data.objects.get("Display_Screen")
if obj:
    obj.data.materials[0] = mats["M_Display_Screen"]

# Label material ensure texture
set_mat(mats["M_Label"], base_img=label_img, metallic_const=0.0, roughness_const=0.35)

# Reassign tripod assembly to rubber material
tripod_rubber_names = [
    "Tripod_Leg_Upper_0", "Tripod_Leg_Upper_1", "Tripod_Leg_Upper_2",
    "Tripod_Leg_Lower_0", "Tripod_Leg_Lower_1", "Tripod_Leg_Lower_2",
    "Tripod_Column", "Spreader", "Tripod_Head",
    "Tripod_Foot_0", "Tripod_Foot_1", "Tripod_Foot_2",
]
for n in tripod_rubber_names:
    o = bpy.data.objects.get(n)
    if o and o.type == 'MESH':
        if not o.data.materials:
            o.data.materials.append(mats["M_Rubber"])
        else:
            o.data.materials[0] = mats["M_Rubber"]

# Organize hierarchy with empties
def make_empty(name):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.location = (0,0,0)
    return e

tripod_names = [o.name for o in bpy.data.objects if o.type=='MESH' and (o.name.startswith("Tripod_") or o.name in ("Spreader","Mounting_Spigot"))]
head_names = [o.name for o in bpy.data.objects if o.type=='MESH' and (o.name.startswith("Emitter_") or o.name.startswith("Receiver_") or o.name.startswith("Optical_") or o.name.startswith("Lens_") or o.name in ("Coated_Optic","Front_Lens","Rear_Lens","Yoke_Housing","Handle_Mount_L","Handle_Mount_R"))]
chassis_names = [o.name for o in bpy.data.objects if o.type=='MESH' and o.name not in tripod_names+head_names and not o.name.startswith(("Horizontal_Knob","Vertical_Knob","Lock_Lever"))]

tripod_empty = make_empty("Tripod_Assembly")
head_empty = make_empty("Optical_Head")
chassis_empty = make_empty("Chassis_Assembly")

for n in tripod_names:
    bpy.data.objects[n].parent = tripod_empty
for n in head_names:
    bpy.data.objects[n].parent = head_empty
for n in chassis_names:
    bpy.data.objects[n].parent = chassis_empty

# Export
bpy.ops.export_scene.gltf(
    filepath=EXPORT,
    export_format='GLB',
    export_texcoords=True,
    export_normals=True,
    export_materials='EXPORT',
    export_image_format='AUTO',
    use_selection=False,
    export_apply=False,
    export_yup=True,
    export_animations=False,
)
print("EXPORTED", EXPORT)
