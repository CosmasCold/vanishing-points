import bpy, os, math

BASE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(BASE, "textures")
OUT_BLEND = os.path.join(BASE, "laser_prism_master.blend")
OUT_INST = os.path.join(BASE, "laser_prism_instrument.glb")
OUT_TGT = os.path.join(BASE, "laser_prism_target.glb")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0

def new_collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c

col_instr = new_collection("Instrument")
col_mount = new_collection("Mount")
col_target = new_collection("Target")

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
    if transmission>0:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if glass:
        bsdf.inputs["IOR"].default_value = 1.45
    b = nt.nodes.new("ShaderNodeTexImage"); b.image = img(base_file,"sRGB"); b.location=(-600,200)
    r = nt.nodes.new("ShaderNodeTexImage"); r.image = img(rough_file,"Non-Color"); r.location=(-600,0)
    mt = nt.nodes.new("ShaderNodeTexImage"); mt.image = img(metal_file,"Non-Color"); mt.location=(-600,-200)
    n = nt.nodes.new("ShaderNodeTexImage"); n.image = img(normal_file,"Non-Color"); n.location=(-600,-400)
    nt.links.new(b.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(r.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(mt.outputs["Color"], bsdf.inputs["Metallic"])
    nm = nt.nodes.new("ShaderNodeNormalMap"); nm.location=(-300,-400)
    nt.links.new(n.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return m

# Material set with distinct shader values
mat_housing = make_mat("M_Housing_Painted", "metal_painted_basecolor.png", "metal_painted_roughness.png", "metal_painted_metallic.png", "metal_painted_normal.png", (0.16,0.18,0.20,1), 0.0, 0.46)
mat_alum = make_mat("M_Structural_Aluminium", "metal_anodized_basecolor.png", "metal_anodized_roughness.png", "metal_anodized_metallic.png", "metal_anodized_normal.png", (0.70,0.72,0.74,1), 0.95, 0.24)
mat_steel = make_mat("M_Stainless_Steel", "metal_anodized_basecolor.png", "metal_anodized_roughness.png", "metal_anodized_metallic.png", "metal_anodized_normal.png", (0.76,0.77,0.79,1), 1.0, 0.16)
mat_barrel = make_mat("M_Optical_Barrel", "metal_painted_basecolor.png", "metal_painted_roughness.png", "metal_painted_metallic.png", "metal_painted_normal.png", (0.04,0.04,0.05,1), 0.0, 0.30)
mat_rubber = make_mat("M_Rubber", "rubber_basecolor.png", "rubber_roughness.png", "rubber_metallic.png", "rubber_normal.png", (0.06,0.06,0.07,1), 0.0, 0.84)
mat_poly = make_mat("M_Polymer", "polymer_basecolor.png", "polymer_roughness.png", "polymer_metallic.png", "polymer_normal.png", (0.05,0.05,0.06,1), 0.0, 0.58)
mat_brass = make_mat("M_Brass", "brass_basecolor.png", "brass_roughness.png", "brass_metallic.png", "brass_normal.png", (0.72,0.58,0.28,1), 0.9, 0.30)
mat_glass = make_mat("M_Glass", "glass_basecolor.png", "glass_roughness.png", "glass_metallic.png", "glass_normal.png", (0.95,0.97,1.0,1), 0.0, 0.03, transmission=0.94, glass=True)
mat_coat = make_mat("M_Coated_Optic", "coated_optic_basecolor.png", "coated_optic_roughness.png", "coated_optic_metallic.png", "coated_optic_normal.png", (0.22,0.30,0.48,1), 0.0, 0.08, transmission=0.72)
mat_label = make_mat("M_Label", "label_basecolor.png", "label_roughness.png", "metal_anodized_metallic.png", "label_normal.png", (1,1,1,1), 0.0, 0.32)

# helpers
def prim_cube(name, size, loc=(0,0,0), rot=(0,0,0), mat=None, col=None, bevel=0.003):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat: o.data.materials.append(mat)
    if bevel>0:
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
    if bevel>0:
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

# ---------- instrument ----------
# mounting base plate + interface
base_plate = prim_cube("Mount_Base_Plate", (0.15,0.15,0.014), loc=(0,0,0.007), mat=mat_alum, col=col_instr, bevel=0.002)
prim_cyl("Thread_Boss", 0.012, 0.016, loc=(0,0,-0.001), mat=mat_brass, col=col_instr)
# mounting spigot between base plate and tripod head
prim_cyl("Mounting_Spigot", 0.018, 0.045, loc=(0,0,-0.03), mat=mat_steel, col=col_instr)

# leveling screws
for i,(x,y) in enumerate([(0.055,0.055),(-0.055,0.055),(0.055,-0.055),(-0.055,-0.055)]):
    prim_cyl(f"Level_Screw_{i}", 0.006, 0.018, loc=(x,y,-0.009), mat=mat_brass, col=col_instr)
    prim_cube(f"Level_Screw_Head_{i}", (0.012,0.012,0.003), loc=(x,y,0.002), mat=mat_steel, col=col_instr, bevel=0.001)

# bubble level on top cover later; placeholder mount ring on top cover
# lower yoke housing
prim_cube("Yoke_Housing", (0.20,0.18,0.06), loc=(0,0,0.045), mat=mat_alum, col=col_instr, bevel=0.006)
# main chassis
prim_cube("Main_Chassis", (0.26,0.19,0.09), loc=(0,0,0.12), mat=mat_housing, col=col_instr, bevel=0.006)
# top cover
prim_cube("Top_Cover", (0.26,0.19,0.05), loc=(0,0,0.19), mat=mat_housing, col=col_instr, bevel=0.006)
# seam gasket
prim_cube("Housing_Seam", (0.262,0.192,0.002), loc=(0,0,0.165), mat=mat_rubber, col=col_instr)
# side grips with ribs
for x in (0.135,-0.135):
    prim_cube(f"Grip_{'R' if x>0 else 'L'}", (0.018,0.12,0.09), loc=(x,0,0.155), mat=mat_rubber, col=col_instr, bevel=0.004)
    for i in range(6):
        prim_cube(f"Rib_{x}_{i}", (0.02,0.003,0.07), loc=(x, -0.05+0.02*i, 0.155), mat=mat_rubber, col=col_instr, bevel=0.001)

# fasteners chassis
for loc in [(0.12,0.09,0.18),(-0.12,0.09,0.18),(0.12,-0.09,0.18),(-0.12,-0.09,0.18),(0.12,0.09,0.12),(-0.12,0.09,0.12)]:
    prim_cyl("Chassis_Screw_"+str(loc), 0.0035, 0.006, loc=loc, mat=mat_steel, col=col_instr)

# front optical assembly
prim_cyl("Optical_Tube", 0.058, 0.13, loc=(0,0.115,0.15), rot=(math.pi/2,0,0), segs=96, mat=mat_barrel, col=col_instr, bevel=0.002)
prim_torus("Lens_Retaining_Ring", 0.058, 0.004, loc=(0,0.18,0.15), rot=(math.pi/2,0,0), segs=96, mat=mat_brass, col=col_instr)
prim_cyl("Front_Lens", 0.052, 0.008, loc=(0,0.182,0.15), rot=(math.pi/2,0,0), segs=96, mat=mat_glass, col=col_instr)
prim_cyl("Coated_Optic", 0.048, 0.01, loc=(0,0.17,0.15), rot=(math.pi/2,0,0), segs=96, mat=mat_coat, col=col_instr)
prim_cyl("Rear_Lens", 0.046, 0.006, loc=(0,0.16,0.15), rot=(math.pi/2,0,0), segs=96, mat=mat_glass, col=col_instr)
prim_torus("Lens_Gasket", 0.055, 0.003, loc=(0,0.18,0.15), rot=(math.pi/2,0,0), segs=96, mat=mat_rubber, col=col_instr)
# mounting flange for optical tube
prim_cyl("Optical_Flange", 0.07, 0.008, loc=(0,0.095,0.15), rot=(math.pi/2,0,0), segs=64, mat=mat_barrel, col=col_instr)

# emitter/receiver with mounting pads
prim_cyl("Emitter_Housing", 0.016, 0.03, loc=(0.075,0.12,0.15), rot=(math.pi/2,0,0), segs=48, mat=mat_barrel, col=col_instr)
prim_cyl("Emitter_Window", 0.012, 0.004, loc=(0.075,0.135,0.15), rot=(math.pi/2,0,0), segs=48, mat=mat_coat, col=col_instr)
prim_cube("Emitter_Mount_Pad", (0.03,0.012,0.03), loc=(0.075,0.10,0.15), mat=mat_alum, col=col_instr, bevel=0.002)
prim_cyl("Receiver_Housing", 0.02, 0.03, loc=(-0.075,0.12,0.15), rot=(math.pi/2,0,0), segs=48, mat=mat_barrel, col=col_instr)
prim_cyl("Receiver_Window", 0.016, 0.004, loc=(-0.075,0.135,0.15), rot=(math.pi/2,0,0), segs=48, mat=mat_glass, col=col_instr)
prim_cube("Receiver_Mount_Pad", (0.035,0.012,0.035), loc=(-0.075,0.10,0.15), mat=mat_alum, col=col_instr, bevel=0.002)

# display
prim_cube("Display_Recess", (0.1,0.02,0.06), loc=(0,0.096,0.195), mat=mat_poly, col=col_instr, bevel=0.002)
prim_cube("Display_Screen", (0.085,0.003,0.045), loc=(0,0.108,0.195), mat=mat_glass, col=col_instr)
for i in range(3):
    prim_cyl(f"Display_Button_{i}", 0.004, 0.006, loc=(-0.03+i*0.03,0.096,0.165), rot=(math.pi/2,0,0), segs=16, mat=mat_steel, col=col_instr)

# adjustment knobs with shafts
def knob(name, loc, xsign):
    prim_cyl(name+"_Shaft", 0.006, 0.025, loc=(loc[0], loc[1]+0.012, loc[2]), rot=(0,math.pi/2,0), segs=24, mat=mat_steel, col=col_instr)
    prim_cyl(name+"_Body", 0.02, 0.03, loc=loc, rot=(0,math.pi/2,0), segs=48, mat=mat_steel, col=col_instr)
    prim_torus(name+"_Knurl", 0.02, 0.003, loc=loc, rot=(0,math.pi/2,0), segs=48, mat=mat_rubber, col=col_instr)
    prim_cyl(name+"_Cap", 0.008, 0.004, loc=(loc[0], loc[1]+0.018, loc[2]), rot=(0,math.pi/2,0), segs=24, mat=mat_poly, col=col_instr)
knob("Horizontal_Knob", (0.145,0.0,0.15), 1)
knob("Vertical_Knob", (-0.145,0.0,0.15), -1)

# locking levers with pivot bosses
for name,loc in [("Lock_Lever_H",(0.13,0.085,0.15)),("Lock_Lever_V",(-0.13,0.085,0.15))]:
    prim_cyl(name+"_Pivot", 0.005, 0.012, loc=(loc[0],loc[1],loc[2]), rot=(0,math.pi/2,0), segs=16, mat=mat_steel, col=col_instr)
    prim_cube(name, (0.04,0.01,0.008), loc=loc, mat=mat_steel, col=col_instr, bevel=0.002)

# ports
for i,x in enumerate([0.09,-0.09]):
    prim_cyl(f"Port_{i}", 0.009, 0.018, loc=(x,-0.10,0.13), rot=(math.pi/2,0,0), segs=24, mat=mat_poly, col=col_instr)
    prim_torus(f"Port_Seal_{i}", 0.009, 0.002, loc=(x,-0.092,0.13), rot=(math.pi/2,0,0), segs=24, mat=mat_rubber, col=col_instr)

# label plate
prim_cube("Label_Plate", (0.07,0.002,0.025), loc=(0,-0.098,0.19), mat=mat_label, col=col_instr, bevel=0.0005)

# bubble level on top cover
prim_cyl("Bubble_Level", 0.018, 0.006, loc=(0.08,0.06,0.216), mat=mat_glass, col=col_instr)
prim_torus("Bubble_Level_Ring", 0.018, 0.002, loc=(0.08,0.06,0.216), mat=mat_steel, col=col_instr)

# top handle
prim_cube("Top_Handle", (0.12,0.015,0.012), loc=(0,0,0.22), mat=mat_rubber, col=col_instr, bevel=0.003)
prim_cyl("Handle_Mount_L", 0.006, 0.012, loc=(-0.06,0,0.214), mat=mat_alum, col=col_instr)
prim_cyl("Handle_Mount_R", 0.006, 0.012, loc=(0.06,0,0.214), mat=mat_alum, col=col_instr)

# ---------- mount / tripod ----------
prim_cube("Tripod_Head", (0.16,0.16,0.018), loc=(0,0,-0.09), mat=mat_alum, col=col_mount, bevel=0.003)
for i,(x,y) in enumerate([(0.06,0.06),(-0.06,0.06),(0.06,-0.06),(-0.06,-0.06)]):
    prim_cyl(f"Tripod_Level_{i}", 0.006, 0.02, loc=(x,y,-0.105), mat=mat_brass, col=col_mount)
for i,ang in enumerate([0, 2*math.pi/3, 4*math.pi/3]):
    x = 0.19*math.cos(ang); y=0.19*math.sin(ang)
    prim_cyl(f"Tripod_Leg_Upper_{i}", 0.013, 0.32, loc=(x*0.45, y*0.45, -0.26), rot=(math.cos(ang)*0.25, math.sin(ang)*0.25, ang), segs=24, mat=mat_alum, col=col_mount)
    prim_cube(f"Leg_Clamp_{i}", (0.028,0.028,0.02), loc=(x*0.45, y*0.45, -0.12), mat=mat_poly, col=col_mount, bevel=0.003)
    prim_cyl(f"Tripod_Leg_Lower_{i}", 0.011, 0.28, loc=(x*0.85, y*0.85, -0.42), rot=(math.cos(ang)*0.25, math.sin(ang)*0.25, ang), segs=24, mat=mat_alum, col=col_mount)
    prim_cyl(f"Tripod_Foot_{i}", 0.02, 0.025, loc=(x*0.98, y*0.98, -0.56), mat=mat_rubber, col=col_mount)
prim_cyl("Tripod_Column", 0.022, 0.12, loc=(0,0,-0.16), mat=mat_alum, col=col_mount)
prim_cube("Spreader", (0.24,0.24,0.006), loc=(0,0,-0.35), mat=mat_poly, col=col_mount, bevel=0.002)

# ---------- target ----------
prim_cube("Target_Base_Plate", (0.13,0.13,0.01), loc=(0.6,0,-0.02), mat=mat_alum, col=col_target, bevel=0.002)
for i in range(3):
    ang=i*2*math.pi/3
    prim_cyl(f"Target_Foot_{i}", 0.01, 0.014, loc=(0.6+0.05*math.cos(ang), 0.05*math.sin(ang), -0.028), mat=mat_rubber, col=col_target)
prim_cyl("Target_Pole", 0.013, 0.62, loc=(0.6,0,0.29), mat=mat_alum, col=col_target)
prim_cube("Pole_Clamp", (0.03,0.03,0.025), loc=(0.6,0,0.02), mat=mat_poly, col=col_target, bevel=0.003)
prim_cube("Target_Housing", (0.1,0.1,0.1), loc=(0.6,0,0.62), mat=mat_housing, col=col_target, bevel=0.006)
prim_cyl("Reflector_Aperture", 0.045, 0.02, loc=(0.6,0.055,0.62), rot=(math.pi/2,0,0), segs=64, mat=mat_barrel, col=col_target)
# corner cube reflector as glass cube
prim_cube("Corner_Cube_Reflector", (0.035,0.035,0.035), loc=(0.6,0.035,0.62), mat=mat_glass, col=col_target, bevel=0.001)
prim_cyl("Reflector_Window", 0.04, 0.004, loc=(0.6,0.062,0.62), rot=(math.pi/2,0,0), segs=64, mat=mat_glass, col=col_target)
prim_torus("Window_Ring", 0.04, 0.003, loc=(0.6,0.062,0.62), rot=(math.pi/2,0,0), segs=64, mat=mat_brass, col=col_target)
for name,loc in [("Tilt_Knob",(0.6,0.08,0.55)),("Pan_Knob",(0.6,-0.08,0.55))]:
    prim_cyl(name+"_Body", 0.014, 0.024, loc=loc, rot=(0,math.pi/2,0), segs=32, mat=mat_steel, col=col_target)
    prim_torus(name+"_Knurl", 0.014, 0.0025, loc=loc, rot=(0,math.pi/2,0), segs=32, mat=mat_rubber, col=col_target)
prim_cube("Target_Handle", (0.09,0.014,0.014), loc=(0.6,-0.055,0.69), mat=mat_rubber, col=col_target, bevel=0.003)
prim_cyl("Handle_Mount_L", 0.006, 0.012, loc=(0.56,-0.055,0.68), mat=mat_alum, col=col_target)
prim_cyl("Handle_Mount_R", 0.006, 0.012, loc=(0.64,-0.055,0.68), mat=mat_alum, col=col_target)
prim_cube("Target_Label", (0.05,0.002,0.018), loc=(0.6,-0.052,0.58), mat=mat_label, col=col_target, bevel=0.0005)
for loc in [(0.6,0.05,0.68),(0.6,-0.05,0.68),(0.65,0,0.68),(0.55,0,0.68)]:
    prim_cyl("Target_Screw_"+str(loc), 0.003, 0.005, loc=loc, mat=mat_brass, col=col_target)

# ---------- UV unwrap ----------
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        smart_uv(o)

# ---------- pack textures ----------
bpy.ops.file.pack_all()

# ---------- save ----------
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)

# ---------- export ----------
def export_collection(path, col_names):
    bpy.ops.object.select_all(action='DESELECT')
    for cn in col_names:
        c = bpy.data.collections.get(cn)
        if c:
            for o in c.objects:
                o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_materials='EXPORT',
        export_image_format='AUTO',
        export_apply=True,
    )

export_collection(OUT_INST, ["Instrument","Mount"])
export_collection(OUT_TGT, ["Target"])

print("MECHANICAL/MATERIAL BUILD DONE")
