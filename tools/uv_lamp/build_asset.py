import bpy, os, math
from math import cos, pi, radians, sin

BASE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(BASE, "textures")
OUT_BLEND = os.path.join(BASE, "uv_lamp_master.blend")
OUT_GLB = os.path.join(BASE, "uv_lamp.glb")
OUT_FBX = os.path.join(BASE, "uv_lamp.fbx")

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
col_fasteners = new_collection("Fasteners")
col_labels = new_collection("Labels")

def link(obj, col):
    if obj.name not in col.objects:
        col.objects.link(obj)
    if obj.name in scene.collection.objects:
        scene.collection.objects.unlink(obj)

def img(name, color="sRGB"):
    path = os.path.join(TEX, name)
    im = bpy.data.images.load(path)
    im.colorspace_settings.name = color
    return im

def make_mat(name, base_file, rough_file, metal_file, normal_file, color, metallic, rough, transmission=0.0, glass=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = rough
    if transmission > 0:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if glass:
        bsdf.inputs["IOR"].default_value = 1.45
    b = nt.nodes.new("ShaderNodeTexImage"); b.image = img(base_file, "sRGB"); b.location = (-600, 200)
    r = nt.nodes.new("ShaderNodeTexImage"); r.image = img(rough_file, "Non-Color"); r.location = (-600, 0)
    mt = nt.nodes.new("ShaderNodeTexImage"); mt.image = img(metal_file, "Non-Color"); mt.location = (-600, -200)
    n = nt.nodes.new("ShaderNodeTexImage"); n.image = img(normal_file, "Non-Color"); n.location = (-600, -400)
    nt.links.new(b.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(r.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(mt.outputs["Color"], bsdf.inputs["Metallic"])
    nm = nt.nodes.new("ShaderNodeNormalMap"); nm.location = (-300, -400)
    nt.links.new(n.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return m

mat_housing = make_mat("M_Housing_Anodized", "metal_anodized_basecolor.png", "metal_anodized_roughness.png", "metal_anodized_metallic.png", "metal_anodized_normal.png", (0.10, 0.11, 0.13, 1), 0.92, 0.28)
mat_rubber = make_mat("M_Rubber_Grip", "rubber_basecolor.png", "rubber_roughness.png", "rubber_metallic.png", "rubber_normal.png", (0.06, 0.06, 0.07, 1), 0.0, 0.86)
mat_poly = make_mat("M_Polymer", "polymer_basecolor.png", "polymer_roughness.png", "polymer_metallic.png", "polymer_normal.png", (0.05, 0.05, 0.06, 1), 0.0, 0.55)
mat_steel = make_mat("M_Stainless_Steel", "steel_basecolor.png", "steel_roughness.png", "steel_metallic.png", "steel_normal.png", (0.76, 0.77, 0.79, 1), 1.0, 0.18)
mat_glass = make_mat("M_Optical_Glass", "glass_basecolor.png", "glass_roughness.png", "glass_metallic.png", "glass_normal.png", (0.85, 0.82, 0.92, 1), 0.0, 0.04, transmission=0.92, glass=True)
mat_coat = make_mat("M_Coated_Optic", "coated_optic_basecolor.png", "coated_optic_roughness.png", "coated_optic_metallic.png", "coated_optic_normal.png", (0.22, 0.28, 0.45, 1), 0.0, 0.08, transmission=0.70)
mat_label = make_mat("M_Label", "label_basecolor.png", "label_roughness.png", "label_metallic.png", "label_normal.png", (0.92, 0.92, 0.93, 1), 0.0, 0.30)
mat_brass = make_mat("M_Brass", "brass_basecolor.png", "brass_roughness.png", "brass_metallic.png", "brass_normal.png", (0.72, 0.58, 0.28, 1), 0.9, 0.30)
mat_led = make_mat("M_LED_Dark", "led_basecolor.png", "led_roughness.png", "led_metallic.png", "led_normal.png", (0.04, 0.04, 0.05, 1), 0.0, 0.40)

# helpers
def prim_cube(name, size, loc=(0,0,0), rot=(0,0,0), mat=None, col=None, bevel=0.003):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat: o.data.materials.append(mat)
    if bevel > 0:
        mod = o.modifiers.new("Bevel", 'BEVEL')
        mod.width = bevel
        mod.segments = 4
        mod.limit_method = 'ANGLE'
    if col: link(o, col)
    return o

def prim_cyl(name, r, h, loc=(0,0,0), rot=(0,0,0), segs=64, mat=None, col=None, bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=segs, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    if mat: o.data.materials.append(mat)
    if bevel > 0:
        mod = o.modifiers.new("Bevel", 'BEVEL')
        mod.width = bevel
        mod.segments = 3
        mod.limit_method = 'ANGLE'
    if col: link(o, col)
    return o

def prim_torus(name, major, minor, loc=(0,0,0), rot=(0,0,0), segs=64, mat=None, col=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=segs, minor_segments=16, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    if mat: o.data.materials.append(mat)
    if col: link(o, col)
    return o

def smart_uv(obj):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=66, island_margin=0.02)
    bpy.ops.object.mode_set(mode='OBJECT')

# ---------------------------------------------------------------------------
# UV Examination Lamp — Magnaflux EV6500-inspired, original design
# Dimensions in meters. Origin at base of handle. Y+ forward (beam direction).
# ---------------------------------------------------------------------------

# Main head housing — wide flat aluminum shell
prim_cube("Head_Housing", (0.19, 0.07, 0.095), loc=(0, 0.035, 0.105), mat=mat_housing, col=col_body, bevel=0.006)
prim_cube("Head_Top_Cover", (0.19, 0.07, 0.012), loc=(0, 0.035, 0.158), mat=mat_housing, col=col_body, bevel=0.004)
prim_cube("Head_Bottom_Cover", (0.19, 0.07, 0.012), loc=(0, 0.035, 0.052), mat=mat_housing, col=col_body, bevel=0.004)
# side walls
prim_cube("Head_Side_L", (0.012, 0.07, 0.095), loc=(-0.101, 0.035, 0.105), mat=mat_housing, col=col_body, bevel=0.003)
prim_cube("Head_Side_R", (0.012, 0.07, 0.095), loc=(0.101, 0.035, 0.105), mat=mat_housing, col=col_body, bevel=0.003)
# seam gasket between head halves
prim_cube("Head_Seam_Gasket", (0.192, 0.072, 0.002), loc=(0, 0.035, 0.105), mat=mat_rubber, col=col_body)

# Front optical assembly — large bezel + lens stack
prim_cyl("Front_Bezel", 0.062, 0.018, loc=(0, 0.078, 0.105), rot=(math.pi/2, 0, 0), segs=96, mat=mat_housing, col=col_optics, bevel=0.002)
prim_cyl("Bezel_Retaining_Ring", 0.062, 0.004, loc=(0, 0.088, 0.105), rot=(math.pi/2, 0, 0), segs=96, mat=mat_brass, col=col_optics)
prim_cyl("Front_Lens_UV", 0.056, 0.006, loc=(0, 0.090, 0.105), rot=(math.pi/2, 0, 0), segs=96, mat=mat_glass, col=col_optics)
prim_cyl("AR_Coating_Ring", 0.054, 0.003, loc=(0, 0.086, 0.105), rot=(math.pi/2, 0, 0), segs=96, mat=mat_coat, col=col_optics)
prim_cyl("Lens_Gasket", 0.060, 0.003, loc=(0, 0.084, 0.105), rot=(math.pi/2, 0, 0), segs=96, mat=mat_rubber, col=col_optics)
# Protective shade/visor (removable)
prim_cyl("Protective_Shade", 0.070, 0.012, loc=(0, 0.095, 0.105), rot=(math.pi/2, 0, 0), segs=96, mat=mat_poly, col=col_optics, bevel=0.002)
# LED arrays behind lens
prim_cyl("UV_LED_Array", 0.050, 0.008, loc=(0, 0.060, 0.105), rot=(math.pi/2, 0, 0), segs=48, mat=mat_led, col=col_optics)
prim_cyl("White_LED_Array", 0.030, 0.006, loc=(0, 0.068, 0.105), rot=(math.pi/2, 0, 0), segs=32, mat=mat_led, col=col_optics)
# reflector cone
prim_cyl("Reflector_Cone", 0.058, 0.025, loc=(0, 0.045, 0.105), rot=(math.pi/2, 0, 0), segs=48, mat=mat_coat, col=col_optics)
# lens mounting flange
prim_cyl("Lens_Flange", 0.072, 0.006, loc=(0, 0.070, 0.105), rot=(math.pi/2, 0, 0), segs=64, mat=mat_housing, col=col_optics)

# Handle — pistol grip
prim_cube("Handle_Grip", (0.045, 0.035, 0.11), loc=(0, -0.015, 0.03), mat=mat_rubber, col=col_grip, bevel=0.006)
prim_cube("Handle_Shell", (0.05, 0.04, 0.12), loc=(0, -0.02, 0.025), mat=mat_housing, col=col_grip, bevel=0.004)
prim_cube("Handle_Bottom_Cap", (0.048, 0.038, 0.008), loc=(0, -0.02, -0.038), mat=mat_poly, col=col_grip, bevel=0.003)
# grip ribs for ergonomics
for i in range(7):
    prim_cube(f"Grip_Rib_{i}", (0.046, 0.004, 0.008), loc=(0, -0.02, 0.07 - i*0.014), mat=mat_rubber, col=col_grip, bevel=0.001)
# handle gasket (seal between handle and head)
prim_cube("Handle_Gasket", (0.046, 0.003, 0.003), loc=(0, 0.012, 0.052), mat=mat_rubber, col=col_grip)
# cord grip / USB-C port cover at bottom
prim_cyl("Cord_Grip", 0.008, 0.012, loc=(0, -0.02, -0.042), rot=(math.pi/2, 0, 0), segs=24, mat=mat_poly, col=col_grip)
prim_cube("USB_Cover", (0.018, 0.006, 0.012), loc=(0.025, -0.02, -0.032), mat=mat_poly, col=col_grip, bevel=0.002)
prim_cube("USB_Port", (0.009, 0.004, 0.006), loc=(0.025, -0.018, -0.032), mat=mat_steel, col=col_grip)

# Controls — power/mode button on rear of head
prim_cyl("Power_Button", 0.012, 0.006, loc=(0, -0.005, 0.105), rot=(math.pi/2, 0, 0), segs=32, mat=mat_poly, col=col_controls)
prim_cyl("Button_O_Ring", 0.013, 0.002, loc=(0, -0.002, 0.105), rot=(math.pi/2, 0, 0), segs=32, mat=mat_rubber, col=col_controls)
# mode indicator LEDs (UV / white)
prim_cyl("UV_Indicator_LED", 0.004, 0.003, loc=(-0.04, -0.005, 0.145), rot=(math.pi/2, 0, 0), segs=16, mat=mat_led, col=col_controls)
prim_cyl("White_Indicator_LED", 0.004, 0.003, loc=(0.04, -0.005, 0.145), rot=(math.pi/2, 0, 0), segs=16, mat=mat_led, col=col_controls)
prim_cyl("UV_Indicator_Lens", 0.005, 0.002, loc=(-0.04, -0.003, 0.145), rot=(math.pi/2, 0, 0), segs=16, mat=mat_glass, col=col_controls)
prim_cyl("White_Indicator_Lens", 0.005, 0.002, loc=(0.04, -0.003, 0.145), rot=(math.pi/2, 0, 0), segs=16, mat=mat_glass, col=col_controls)
# battery status LEDs (4 on handle)
for i in range(4):
    prim_cyl(f"Battery_LED_{i}", 0.003, 0.002, loc=(-0.015 + i*0.01, -0.02, 0.085), rot=(math.pi/2, 0, 0), segs=12, mat=mat_led, col=col_controls)
    prim_cyl(f"Battery_LED_Lens_{i}", 0.004, 0.0015, loc=(-0.015 + i*0.01, -0.018, 0.085), rot=(math.pi/2, 0, 0), segs=12, mat=mat_glass, col=col_controls)

# Fasteners — stainless hex screws
screw_locs = [
    (-0.085, 0.0, 0.155), (0.085, 0.0, 0.155),
    (-0.085, 0.0, 0.055), (0.085, 0.0, 0.055),
    (0.0, 0.0, 0.155), (0.0, 0.0, 0.055),
    (-0.05, 0.03, 0.105), (0.05, 0.03, 0.105),
]
for i, loc in enumerate(screw_locs):
    prim_cyl(f"Fastener_{i}", 0.003, 0.005, loc=loc, rot=(math.pi/2, 0, 0), segs=6, mat=mat_steel, col=col_fasteners)
    prim_cyl(f"Fastener_Head_{i}", 0.005, 0.002, loc=(loc[0], loc[1]+0.003, loc[2]), rot=(math.pi/2, 0, 0), segs=6, mat=mat_steel, col=col_fasteners)

# Bezel screws (4 around front bezel)
for i in range(4):
    ang = i * (math.pi / 2)
    x = 0.055 * math.cos(ang)
    z = 0.105 + 0.055 * math.sin(ang)
    prim_cyl(f"Bezel_Screw_{i}", 0.003, 0.005, loc=(x, 0.080, z), rot=(math.pi/2, 0, 0), segs=6, mat=mat_steel, col=col_fasteners)

# Labels — technical label plates
prim_cube("Label_Plate_Front", (0.08, 0.002, 0.025), loc=(0, -0.005, 0.145), mat=mat_label, col=col_labels, bevel=0.0005)
prim_cube("Label_Plate_Handle", (0.03, 0.002, 0.015), loc=(0, -0.02, 0.005), mat=mat_label, col=col_labels, bevel=0.0005)
# serial number plate on bottom
prim_cube("Serial_Plate", (0.04, 0.002, 0.012), loc=(0, -0.02, -0.025), mat=mat_label, col=col_labels, bevel=0.0005)

# Battery compartment door on handle bottom
prim_cube("Battery_Door", (0.04, 0.004, 0.03), loc=(0, -0.02, -0.01), mat=mat_poly, col=col_grip, bevel=0.002)
prim_cyl("Battery_Door_Screw", 0.003, 0.004, loc=(0, -0.018, -0.01), rot=(math.pi/2, 0, 0), segs=6, mat=mat_steel, col=col_fasteners)

# Heat sink fins on rear of head (passive cooling)
for i in range(8):
    prim_cube(f"HeatSink_Fin_{i}", (0.003, 0.06, 0.012), loc=(-0.08 + i*0.022, -0.005, 0.105), mat=mat_housing, col=col_body, bevel=0.001)

# UV warning label (on side)
prim_cube("UV_Warning_Label", (0.002, 0.03, 0.02), loc=(-0.102, 0.035, 0.105), mat=mat_label, col=col_labels, bevel=0.0005)

# Smart UV for all meshes
for obj in list(bpy.data.objects):
    if obj.type == 'MESH':
        smart_uv(obj)

# Apply all modifiers before export
for obj in list(bpy.data.objects):
    if obj.type == 'MESH' and obj.modifiers:
        bpy.context.view_layer.objects.active = obj
        for mod in list(obj.modifiers):
            try:
                bpy.ops.object.modifier_apply(modifier=mod.name)
            except Exception as e:
                print('Could not apply', mod.name, 'on', obj.name, e)

# Save blend
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
print("[uv_lamp] Saved blend:", OUT_BLEND)

# Export GLB
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    export_materials='EXPORT',
    export_image_format='AUTO',
    use_selection=False,
)
print("[uv_lamp] Exported GLB:", OUT_GLB)

# Export FBX
bpy.ops.export_scene.fbx(
    filepath=OUT_FBX,
    use_selection=False,
    apply_unit_scale=True,
    bake_space_transform=False,
)
print("[uv_lamp] Exported FBX:", OUT_FBX)
