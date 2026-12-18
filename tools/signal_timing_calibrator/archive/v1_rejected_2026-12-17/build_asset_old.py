import bpy, os, math, random
from math import cos, pi, radians, sin

BASE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(BASE, "textures")
OUT_BLEND = os.path.join(BASE, "signal_timing_calibrator_master.blend")
OUT_GLB = os.path.join(BASE, "signal_timing_calibrator.glb")
OUT_FBX = os.path.join(BASE, "signal_timing_calibrator.fbx")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0

def new_collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c

COL = {}
for n in ["MAIN_ENCLOSURE","FRONT_PANEL","DISPLAY","CONTROLS","CONNECTORS","ACCESSORIES","INTERNAL","LABELS","FASTENERS"]:
    COL[n] = new_collection(n)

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

def make_mat(name, prefix, color, metallic, roughness, transmission=0.0, glass=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if transmission > 0:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if glass:
        bsdf.inputs["IOR"].default_value = 1.45
    try:
        b = nt.nodes.new("ShaderNodeTexImage"); b.image = img(f"{prefix}_basecolor.png","sRGB"); b.location=(-700,300)
        r = nt.nodes.new("ShaderNodeTexImage"); r.image = img(f"{prefix}_roughness.png","Non-Color"); r.location=(-700,100)
        mt = nt.nodes.new("ShaderNodeTexImage"); mt.image = img(f"{prefix}_metallic.png","Non-Color"); mt.location=(-700,-100)
        n = nt.nodes.new("ShaderNodeTexImage"); n.image = img(f"{prefix}_normal.png","Non-Color"); n.location=(-700,-300)
        nt.links.new(b.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(r.outputs["Color"], bsdf.inputs["Roughness"])
        nt.links.new(mt.outputs["Color"], bsdf.inputs["Metallic"])
        nm = nt.nodes.new("ShaderNodeNormalMap"); nm.location=(-300,-300)
        nt.links.new(n.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    except Exception as e:
        print("tex load fail", prefix, e)
    return m

mat_housing = make_mat("M_Housing", "housing", (0.10,0.11,0.13,1), 0.92, 0.30)
mat_front = make_mat("M_FrontPanel", "frontpanel", (0.15,0.16,0.18,1), 0.88, 0.22)
mat_rubber = make_mat("M_Rubber", "rubber", (0.08,0.08,0.09,1), 0.0, 0.88)
mat_poly = make_mat("M_Polymer", "polymer", (0.08,0.09,0.10,1), 0.0, 0.52)
mat_steel = make_mat("M_Steel", "steel", (0.78,0.79,0.80,1), 1.0, 0.16)
mat_brass = make_mat("M_Brass", "brass", (0.72,0.58,0.28,1), 0.92, 0.28)
mat_glass = make_mat("M_Glass", "glass", (0.85,0.86,0.90,1), 0.0, 0.04, transmission=0.92, glass=True)
mat_label = make_mat("M_Label", "label", (0.82,0.83,0.85,1), 0.0, 0.32)
mat_led = make_mat("M_LED", "led", (0.04,0.05,0.06,1), 0.0, 0.40)
mat_cable = make_mat("M_Cable", "cable", (0.12,0.12,0.13,1), 0.0, 0.72)
mat_pcb = make_mat("M_PCB", "pcb", (0.12,0.25,0.18,1), 0.0, 0.60)
mat_display = make_mat("M_Display", "display", (0.05,0.08,0.12,1), 0.0, 0.12)

# helpers
def prim_cube(name, size, loc=(0,0,0), rot=(0,0,0), mat=None, col=None, bevel=0.003, segs=1):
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

def prim_cyl(name, r, h, loc=(0,0,0), rot=(0,0,0), segs=48, mat=None, col=None, bevel=0.0):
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

def prim_sphere(name, r, loc=(0,0,0), segs=24, mat=None, col=None):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=segs, ring_count=segs//2, location=loc)
    o = bpy.context.active_object
    o.name = name
    if mat: o.data.materials.append(mat)
    if col: link(o, col)
    return o

def smart_uv(obj):
    try:
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=66, island_margin=0.02)
        bpy.ops.object.mode_set(mode='OBJECT')
    except Exception as e:
        try: bpy.ops.object.mode_set(mode='OBJECT')
        except: pass

# ----------------------------------------------------------------
# Instrument dimensions (meters)
W = 0.32
H = 0.23
D = 0.145
# origin at center of enclosure volume
cx, cy, cz = 0.0, 0.0, 0.0

# ----------------------------------------------------------------
# MAIN ENCLOSURE
# Bottom shell
prim_cube("Enclosure_Bottom_Shell", (W, D, H*0.52), loc=(0,0,-H*0.02), mat=mat_housing, col=COL["MAIN_ENCLOSURE"], bevel=0.006)
# Top shell (slightly stepped)
prim_cube("Enclosure_Top_Shell", (W*0.985, D*0.985, H*0.48), loc=(0,0,H*0.22), mat=mat_housing, col=COL["MAIN_ENCLOSURE"], bevel=0.006)
# seam gasket at mid height
prim_cube("Enclosure_Seam_Gasket", (W*1.002, D*1.002, 0.003), loc=(0,0,0.0), mat=mat_rubber, col=COL["MAIN_ENCLOSURE"])

# Front panel plate (recessed)
prim_cube("Front_Panel_Plate", (W*0.92, 0.006, H*0.88), loc=(0, D/2 - 0.004, 0.0), mat=mat_front, col=COL["FRONT_PANEL"], bevel=0.002)
# Rear panel plate
prim_cube("Rear_Panel_Plate", (W*0.92, 0.006, H*0.88), loc=(0, -D/2 + 0.004, 0.0), mat=mat_front, col=COL["MAIN_ENCLOSURE"], bevel=0.002)

# Corner bumpers (rubber) at four vertical corners
for i,(sx,sz) in enumerate([(-1,1),(1,1),(-1,-1),(1,-1)]):
    prim_cube(f"Corner_Bumper_{i}", (0.030,0.030,H*0.95), loc=(sx*(W/2-0.015), sz*(D/2-0.015), 0.0), mat=mat_rubber, col=COL["MAIN_ENCLOSURE"], bevel=0.010)

# Rubber feet
for (x,y) in [(-1,-1),(-1,1),(1,-1),(1,1)]:
    prim_cyl(f"Rubber_Foot_{x}_{y}", 0.012, 0.008, loc=(x*(W/2-0.03), y*(D/2-0.03), -H/2 - 0.004), segs=24, mat=mat_rubber, col=COL["MAIN_ENCLOSURE"])

# Ventilation slots on top
for i in range(6):
    prim_cube(f"Vent_Slot_{i}", (0.04, 0.004, 0.002), loc=(-0.12 + i*0.048, 0.0, H/2 + 0.001), mat=mat_housing, col=COL["MAIN_ENCLOSURE"])

# Recessed top handle slot
prim_cube("Handle_Slot", (0.12, 0.03, 0.012), loc=(0, 0.0, H/2 - 0.006), mat=mat_housing, col=COL["MAIN_ENCLOSURE"], bevel=0.004)
prim_cube("Handle_Grip_Bar", (0.10, 0.012, 0.008), loc=(0, 0.0, H/2 - 0.002), mat=mat_poly, col=COL["MAIN_ENCLOSURE"], bevel=0.003)

# ----------------------------------------------------------------
# DISPLAY ASSEMBLY
disp_w, disp_h = 0.15, 0.085
disp_z = 0.06
disp_y = D/2 - 0.012
# bezel frame
prim_cube("Display_Bezel", (disp_w+0.025, 0.012, disp_h+0.025), loc=(0, disp_y, disp_z), mat=mat_front, col=COL["DISPLAY"], bevel=0.003)
# glass
prim_cube("Display_Glass", (disp_w+0.004, 0.003, disp_h+0.004), loc=(0, disp_y+0.006, disp_z), mat=mat_glass, col=COL["DISPLAY"])
# screen
prim_cube("Display_Screen", (disp_w, 0.002, disp_h), loc=(0, disp_y+0.008, disp_z), mat=mat_display, col=COL["DISPLAY"])
# bezel screws
for i in range(4):
    sx = (i%2)*2-1
    sz = (i//2)*2-1
    prim_cyl(f"Display_Bezel_Screw_{i}", 0.003, 0.004, loc=(sx*(disp_w/2+0.008), disp_y+0.008, disp_z+sz*(disp_h/2+0.008)), rot=(math.pi/2,0,0), segs=6, mat=mat_steel, col=COL["FASTENERS"])

# ----------------------------------------------------------------
# CONTROLS
# Rotary function selector (left of display)
sel_x = -0.105
sel_z = 0.05
prim_cyl("Selector_Knob", 0.022, 0.018, loc=(sel_x, disp_y+0.004, sel_z), rot=(math.pi/2,0,0), segs=48, mat=mat_poly, col=COL["CONTROLS"], bevel=0.002)
prim_cyl("Selector_Shaft", 0.006, 0.012, loc=(sel_x, disp_y-0.002, sel_z), rot=(math.pi/2,0,0), segs=24, mat=mat_steel, col=COL["CONTROLS"])
prim_cyl("Selector_Collar", 0.016, 0.006, loc=(sel_x, disp_y+0.001, sel_z), rot=(math.pi/2,0,0), segs=32, mat=mat_brass, col=COL["CONTROLS"])
prim_cyl("Selector_Indicator", 0.003, 0.020, loc=(sel_x, disp_y+0.012, sel_z+0.018), rot=(0,0,0), segs=8, mat=mat_poly, col=COL["CONTROLS"])
# selector legend plate
prim_cube("Selector_Legend", (0.055,0.002,0.055), loc=(sel_x, disp_y-0.006, sel_z), mat=mat_label, col=COL["LABELS"], bevel=0.001)

# Precision encoder (right of display)
enc_x = 0.105
prim_cyl("Encoder_Knob", 0.016, 0.016, loc=(enc_x, disp_y+0.004, sel_z), rot=(math.pi/2,0,0), segs=32, mat=mat_poly, col=COL["CONTROLS"], bevel=0.002)
prim_cyl("Encoder_Shaft", 0.005, 0.010, loc=(enc_x, disp_y-0.002, sel_z), rot=(math.pi/2,0,0), segs=20, mat=mat_steel, col=COL["CONTROLS"])
# encoder knurling (torus rings)
for i in range(3):
    prim_torus(f"Encoder_Knurl_{i}", 0.017, 0.0015, loc=(enc_x, disp_y+0.004+i*0.004-0.004, sel_z), rot=(math.pi/2,0,0), segs=32, mat=mat_poly, col=COL["CONTROLS"])

# Buttons row
btn_y = disp_y - 0.002
btn_z = -0.04
btn_labels = ["START","STOP","TEST","MODE","CAL","RST"]
for i,name in enumerate(btn_labels):
    bx = -0.135 + i*0.054
    prim_cyl(f"Button_{name}", 0.011, 0.008, loc=(bx, btn_y, btn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_poly, col=COL["CONTROLS"], bevel=0.002)
    prim_cyl(f"Button_Cap_{name}", 0.010, 0.003, loc=(bx, btn_y+0.006, btn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_poly, col=COL["CONTROLS"])
    prim_cyl(f"Button_LED_{name}", 0.003, 0.002, loc=(bx, btn_y+0.009, btn_z-0.009), rot=(math.pi/2,0,0), segs=12, mat=mat_led, col=COL["CONTROLS"])

# Status LEDs (top row above display)
for i in range(5):
    lx = -0.12 + i*0.06
    prim_cyl(f"Status_LED_{i}", 0.004, 0.003, loc=(lx, disp_y-0.002, disp_z+disp_h/2+0.018), rot=(math.pi/2,0,0), segs=16, mat=mat_led, col=COL["CONTROLS"])
    prim_cyl(f"Status_LED_Lens_{i}", 0.005, 0.002, loc=(lx, disp_y+0.001, disp_z+disp_h/2+0.018), rot=(math.pi/2,0,0), segs=16, mat=mat_glass, col=COL["CONTROLS"])

# Power indicator
prim_cyl("Power_LED", 0.005, 0.003, loc=(W/2-0.025, disp_y-0.002, H/2-0.02), rot=(math.pi/2,0,0), segs=16, mat=mat_led, col=COL["CONTROLS"])
prim_cyl("Power_LED_Lens", 0.006, 0.002, loc=(W/2-0.025, disp_y+0.001, H/2-0.02), rot=(math.pi/2,0,0), segs=16, mat=mat_glass, col=COL["CONTROLS"])
# Alarm indicator
prim_cyl("Alarm_LED", 0.005, 0.003, loc=(W/2-0.025, disp_y-0.002, H/2-0.045), rot=(math.pi/2,0,0), segs=16, mat=mat_led, col=COL["CONTROLS"])
prim_cyl("Alarm_LED_Lens", 0.006, 0.002, loc=(W/2-0.025, disp_y+0.001, H/2-0.045), rot=(math.pi/2,0,0), segs=16, mat=mat_glass, col=COL["CONTROLS"])

# ----------------------------------------------------------------
# CONNECTORS (front lower panel)
conn_y = disp_y - 0.002
conn_z = -0.085
# BNC input
prim_cyl("BNC_Input_Body", 0.009, 0.018, loc=(-0.125, conn_y, conn_z), rot=(math.pi/2,0,0), segs=32, mat=mat_steel, col=COL["CONNECTORS"], bevel=0.001)
prim_cyl("BNC_Input_Collar", 0.012, 0.006, loc=(-0.125, conn_y+0.010, conn_z), rot=(math.pi/2,0,0), segs=32, mat=mat_steel, col=COL["CONNECTORS"])
prim_cyl("BNC_Input_Pin", 0.002, 0.010, loc=(-0.125, conn_y+0.020, conn_z), rot=(math.pi/2,0,0), segs=12, mat=mat_brass, col=COL["CONNECTORS"])
prim_cyl("BNC_Input_Dielectric", 0.007, 0.004, loc=(-0.125, conn_y+0.014, conn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_poly, col=COL["CONNECTORS"])
# BNC output
prim_cyl("BNC_Output_Body", 0.009, 0.018, loc=(-0.075, conn_y, conn_z), rot=(math.pi/2,0,0), segs=32, mat=mat_steel, col=COL["CONNECTORS"], bevel=0.001)
prim_cyl("BNC_Output_Collar", 0.012, 0.006, loc=(-0.075, conn_y+0.010, conn_z), rot=(math.pi/2,0,0), segs=32, mat=mat_steel, col=COL["CONNECTORS"])
prim_cyl("BNC_Output_Pin", 0.002, 0.010, loc=(-0.075, conn_y+0.020, conn_z), rot=(math.pi/2,0,0), segs=12, mat=mat_brass, col=COL["CONNECTORS"])
# Banana terminals (4mm) - 4 of them
for i in range(4):
    bx = -0.01 + i*0.05
    prim_cyl(f"Banana_Terminal_{i}", 0.006, 0.014, loc=(bx, conn_y, conn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_brass, col=COL["CONNECTORS"])
    prim_cyl(f"Banana_Terminal_Collar_{i}", 0.008, 0.004, loc=(bx, conn_y+0.008, conn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_poly, col=COL["CONNECTORS"])
# Multi-pin industrial connector
prim_cyl("MultiPin_Connector", 0.014, 0.020, loc=(0.135, conn_y, conn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_steel, col=COL["CONNECTORS"])
prim_cyl("MultiPin_Collar", 0.017, 0.006, loc=(0.135, conn_y+0.010, conn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_poly, col=COL["CONNECTORS"])
# Sync BNC
prim_cyl("Sync_BNC_Body", 0.009, 0.018, loc=(0.185, conn_y, conn_z), rot=(math.pi/2,0,0), segs=32, mat=mat_steel, col=COL["CONNECTORS"])
prim_cyl("Sync_BNC_Collar", 0.012, 0.006, loc=(0.185, conn_y+0.010, conn_z), rot=(math.pi/2,0,0), segs=32, mat=mat_steel, col=COL["CONNECTORS"])
# Power input (IEC-ish)
prim_cube("Power_Input", (0.025,0.016,0.018), loc=(0.135, conn_y, conn_z), mat=mat_poly, col=COL["CONNECTORS"], bevel=0.002)
# Protective caps (a couple)
prim_cyl("Cap_BNC", 0.010, 0.012, loc=(-0.125, conn_y-0.025, conn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_poly, col=COL["ACCESSORIES"])
prim_cyl("Cap_Banana", 0.008, 0.010, loc=(0.0, conn_y-0.025, conn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_poly, col=COL["ACCESSORIES"])

# Connector labels plate
prim_cube("Connector_Label_Plate", (W*0.9, 0.002, 0.022), loc=(0, conn_y-0.008, conn_z-0.012), mat=mat_label, col=COL["LABELS"], bevel=0.0005)

# ----------------------------------------------------------------
# TEST LEADS / ACCESSORIES
# Cable 1 (coiled) - cylinder segments
for i in range(8):
    ang = i*0.7
    prim_cyl(f"Lead1_Seg_{i}", 0.0035, 0.025, loc=(0.05+0.012*math.cos(ang), -D/2-0.015, -0.05+0.012*math.sin(ang)), rot=(0, ang, 0), segs=12, mat=mat_cable, col=COL["ACCESSORIES"])
# Alligator clip 1
prim_cube("Clip1_Body", (0.018,0.006,0.006), loc=(0.10, -D/2-0.015, -0.05), mat=mat_steel, col=COL["ACCESSORIES"], bevel=0.001)
prim_cube("Clip1_Jaw", (0.012,0.004,0.004), loc=(0.112, -D/2-0.015, -0.05), mat=mat_steel, col=COL["ACCESSORIES"], bevel=0.001)
# Banana plug 1
prim_cyl("Plug1", 0.004, 0.015, loc=(0.0, -D/2-0.015, -0.05), rot=(math.pi/2,0,0), segs=16, mat=mat_brass, col=COL["ACCESSORIES"])
# Cable 2
for i in range(8):
    ang = i*0.7 + 1.0
    prim_cyl(f"Lead2_Seg_{i}", 0.0035, 0.025, loc=(-0.05+0.012*math.cos(ang), -D/2-0.015, 0.0+0.012*math.sin(ang)), rot=(0, ang, 0), segs=12, mat=mat_cable, col=COL["ACCESSORIES"])
prim_cube("Clip2_Body", (0.018,0.006,0.006), loc=(-0.10, -D/2-0.015, 0.0), mat=mat_steel, col=COL["ACCESSORIES"], bevel=0.001)
prim_cube("Clip2_Jaw", (0.012,0.004,0.004), loc=(-0.112, -D/2-0.015, 0.0), mat=mat_steel, col=COL["ACCESSORIES"], bevel=0.001)
prim_cyl("Plug2", 0.004, 0.015, loc=(0.0, -D/2-0.015, 0.0), rot=(math.pi/2,0,0), segs=16, mat=mat_brass, col=COL["ACCESSORIES"])

# ----------------------------------------------------------------
# INTERNAL COMPONENTS (visible if open; model as representative)
prim_cube("PCB_Main", (W*0.85, D*0.85, 0.002), loc=(0,0,0.015), mat=mat_pcb, col=COL["INTERNAL"])
prim_cube("PCB_Display_Driver", (0.06,0.04,0.002), loc=(0,0.03,0.06), mat=mat_pcb, col=COL["INTERNAL"])
# mounting brackets
for i in range(4):
    x = (i%2)*2-1
    z = (i//2)*2-1
    prim_cube(f"Mount_Bracket_{i}", (0.012,0.012,0.025), loc=(x*0.12, z*0.05, -0.04), mat=mat_steel, col=COL["INTERNAL"], bevel=0.001)
# battery compartment
prim_cube("Battery_Compartment", (0.10,0.06,0.03), loc=(0.0, -0.02, -H/2+0.02), mat=mat_poly, col=COL["INTERNAL"], bevel=0.002)
# battery cells (cylinders)
for i in range(4):
    prim_cyl(f"Battery_Cell_{i}", 0.009, 0.04, loc=(-0.03+i*0.02, -0.02, -H/2+0.02), rot=(0,math.pi/2,0), segs=24, mat=mat_steel, col=COL["INTERNAL"])

# ----------------------------------------------------------------
# LABELS
# Front nameplate (below display)
prim_cube("Nameplate_Front", (0.16,0.002,0.03), loc=(0, disp_y-0.006, -0.01), mat=mat_label, col=COL["LABELS"], bevel=0.0005)
# Rear serial plate
prim_cube("Serial_Plate_Rear", (0.12,0.002,0.04), loc=(0, -disp_y+0.006, -0.03), mat=mat_label, col=COL["LABELS"], bevel=0.0005)
# Warning label (high voltage)
prim_cube("HV_Warning_Label", (0.06,0.002,0.025), loc=(0.13, disp_y-0.006, conn_z+0.02), mat=mat_label, col=COL["LABELS"], bevel=0.0005)
# Side identification plate
prim_cube("Side_ID_Plate", (0.002,0.08,0.03), loc=(W/2-0.002, 0.0, 0.05), mat=mat_label, col=COL["LABELS"], bevel=0.0005)

# ----------------------------------------------------------------
# FASTENERS (hex screws around enclosure)
screw_positions = []
# top/bottom edges
for i in range(6):
    x = -0.13 + i*0.052
    screw_positions.append((x, D/2-0.006, H/2-0.008))
    screw_positions.append((x, -D/2+0.006, H/2-0.008))
    screw_positions.append((x, D/2-0.006, -H/2+0.008))
    screw_positions.append((x, -D/2+0.006, -H/2+0.008))
# sides
for i in range(4):
    z = -0.06 + i*0.04
    screw_positions.append((W/2-0.006, D/2-0.006, z))
    screw_positions.append((-W/2+0.006, D/2-0.006, z))
    screw_positions.append((W/2-0.006, -D/2+0.006, z))
    screw_positions.append((-W/2+0.006, -D/2+0.006, z))

for i,(x,y,z) in enumerate(screw_positions):
    prim_cyl(f"Screw_{i}", 0.003, 0.005, loc=(x,y,z), rot=(math.pi/2,0,0), segs=6, mat=mat_steel, col=COL["FASTENERS"])
    prim_cyl(f"Screw_Head_{i}", 0.005, 0.002, loc=(x,y+0.003,z), rot=(math.pi/2,0,0), segs=6, mat=mat_steel, col=COL["FASTENERS"])

# ----------------------------------------------------------------
# UV mapping
for obj in list(bpy.data.objects):
    if obj.type == 'MESH':
        smart_uv(obj)

# Apply modifiers
for obj in list(bpy.data.objects):
    if obj.type == 'MESH' and obj.modifiers:
        bpy.context.view_layer.objects.active = obj
        for mod in list(obj.modifiers):
            try:
                bpy.ops.object.modifier_apply(modifier=mod.name)
            except Exception as e:
                print('Could not apply', mod.name, 'on', obj.name, e)

# Smooth shading
for obj in bpy.data.objects:
    if obj.type == 'MESH':
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.shade_smooth()

# Save blend
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
print("[stc] Saved blend:", OUT_BLEND)

# Export GLB
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    export_materials='EXPORT',
    export_image_format='AUTO',
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    use_selection=False,
)
print("[stc] Exported GLB:", OUT_GLB)

# Export FBX
bpy.ops.export_scene.fbx(
    filepath=OUT_FBX,
    use_selection=False,
    apply_unit_scale=True,
    bake_space_transform=False,
)
print("[stc] Exported FBX:", OUT_FBX)

# Stats
meshes = [o for o in bpy.data.objects if o.type=='MESH']
tris = 0
for o in meshes:
    tris += len(o.data.polygons)
print(f"[stc] meshes={len(meshes)} tris={tris}")
