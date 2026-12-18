import bpy, os, math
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

# ============================================================
# COLLECTIONS - organized by function
# ============================================================
COL = {}
for n in ["ENCLOSURE","FRONT_PANEL","DISPLAY","CONTROLS","CONNECTORS","ACCESSORIES","INTERNAL","LABELS","FASTENERS","RUBBER"]:
    COL[n] = new_collection(n)

def new_collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c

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

# ============================================================
# MATERIALS - physically differentiated palette
# ============================================================
# Graphite powder-coated aluminum
mat_housing = make_mat("M_Housing", "housing", (0.10,0.11,0.13,1), 0.92, 0.30)
# Satin-machined metal
mat_machined = make_mat("M_Machined", "machined", (0.20,0.22,0.25,1), 0.45, 0.18)
# Black engineering polymer
mat_poly = make_mat("M_Polymer", "polymer", (0.08,0.08,0.09,1), 0.0, 0.55)
# Rubberized protective corners
mat_rubber = make_mat("M_Rubber", "rubber", (0.07,0.07,0.08,1), 0.0, 0.90)
# Optical display glass
mat_glass = make_mat("M_Glass", "glass", (0.88,0.89,0.92,1), 0.0, 0.05, transmission=0.88, glass=True)
# Stainless steel connectors
mat_steel = make_mat("M_Steel", "steel", (0.78,0.79,0.80,1), 1.0, 0.16)
# Precision control materials (machined aluminum)
mat_control = make_mat("M_Control", "control", (0.15,0.16,0.18,1), 0.70, 0.25)
# Brass accents
mat_brass = make_mat("M_Brass", "brass", (0.72,0.58,0.28,1), 0.88, 0.28)
# Optical display glass anti-reflective
mat_display = make_mat("M_Display", "display", (0.04,0.06,0.08,1), 0.0, 0.12)
# Label/engraved material
mat_label = make_mat("M_Label", "label", (0.82,0.83,0.85,1), 0.0, 0.32)
# LED indicator
mat_led = make_mat("M_LED", "led", (0.03,0.04,0.05,1), 0.0, 0.45)
# Cable mat
mat_cable = make_mat("M_Cable", "cable", (0.12,0.12,0.14,1), 0.0, 0.75)
# PCB material
mat_pcb = make_mat("M_PCB", "pcb", (0.10,0.22,0.16,1), 0.0, 0.58)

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
        bsdf.inputs["IOR"].default_value = 1.48
    # Add texture placeholders for quality PBR
    try:
        nodes = nt.nodes
        # Insert texture nodes before BSDF
        tex_images = ["basecolor", "roughness", "metallic", "normal"]
        for i, tex_name in enumerate(tex_images):
            try:
                tex_node = nodes.new("ShaderNodeTexImage")
                tex_node.name = f"{prefix}_{tex_name}"
                tex_node.location = (-600 + i*150, 300)
                img_node = nodes.new("ShaderNodeImageTexture")
                img_node.image = img(f"{prefix}_{tex_name}")
                img_node.location = (-800 + i*150, 300)
                nodes.links.new(img_node.outputs["Color"], tex_node.inputs["Color"])
                nodes.links.new(tex_node.outputs["Color"], bsdf.inputs[f"{['Base','Rough','Met','Normal'][i]}"])
            except Exception:
                pass
    except Exception:
        pass
    return m

# ============================================================
# INSTRUMENT DIMENSIONS (meters)
# Professional portable railway signal timing test instrument
# Width: 320mm, Height: 230mm, Depth: 145mm
# ============================================================
W = 0.32
H = 0.23
D = 0.145
cx, cy, cz = 0.0, 0.0, 0.0  # origin at center

# ============================================================
# MAIN ENCLOSURE - properly constructed
# ============================================================
# Bottom shell - graphite powder-coated aluminum with subtle bevel
prim_cube("Enclosure_Bottom_Shell", (W, D, H*0.52), loc=(0,0,-H*0.02), mat=mat_housing, col=COL["ENCLOSURE"], bevel=0.006, segs=6)
# Top shell - slightly stepped, with internal ribbing impression
prim_cube("Enclosure_Top_Shell", (W*0.98, D*0.98, H*0.46), loc=(0,0,H*0.24), mat=mat_housing, col=COL["ENCLOSURE"], bevel=0.006, segs=6)
# Mid-section wall connecting top and bottom (structural)
prim_cube("Enclosure_Mid_Wall", (W*0.96, D*0.96, H*0.12), loc=(0,0,0.0), mat=mat_housing, col=COL["ENCLOSURE"], bevel=0.004, segs=4)
# Bottom channel for base plate
prim_cube("Enclosure_Bottom_Channel", (W*0.88, D*0.88, 0.008), loc=(0,0,-H*0.48), mat=mat_housing, col=COL["ENCLOSURE"], bevel=0.003, segs=4)
# Rear access hatch outline (slightly recessed line)
prim_cube("Enclosure_Rear_Recess", (W*0.94, D*0.94, 0.006), loc=(0,0,0.02), mat=mat_poly, col=COL["ENCLOSURE"], bevel=0.002, segs=3)

# ============================================================
# CORNER BUMPERS - realistic rubberized protective corners
# ============================================================
for i,(sx,sz) in enumerate([(-1,1),(1,1),(-1,-1),(1,-1)]):
    prim_cube(f"Corner_Bumper_{i}", (0.032,0.032,H*0.92), loc=(sx*(W/2-0.016), sz*(D/2-0.016), 0.0), mat=mat_rubber, col=COL["RUBBER"], bevel=0.012, segs=6)

# ============================================================
# RUBBER FEET - four corners at bottom
# ============================================================
for (x,y) in [(-1,-1),(-1,1),(1,-1),(1,1)]:
    prim_cyl(f"Rubber_Foot_{x}_{y}", 0.014, 0.009, loc=(x*(W/2-0.035), y*(D/2-0.035), -H/2 - 0.006), segs=32, mat=mat_rubber, col=COL["RUBBER"])

# ==========================================================#
# CARRYING HANDLE - practical top handle
# ==========================================================#
# Handle frame (oval loop)
prim_cube("Handle_Frame_Base", (0.14, 0.02, 0.012), loc=(0, 0.0, H/2 - 0.006), mat=mat_poly, col=COL["ENCLOSURE"], bevel=0.004, segs=4)
# Handle grip area - textured polymer
prim_cube("Handle_Grip", (0.12, 0.018, 0.008), loc=(0, 0.0, H/2 - 0.002), mat=mat_rubber, col=COL["RUBBER"], bevel=0.003, segs=4)
# Handle inner support
prim_cube("Handle_Inner_Support", (0.10, 0.012, 0.006), loc=(0, 0.0, H/2 + 0.002), mat=mat_housing, col=COL["ENCLOSURE"], bevel=0.002, segs=3)

# ============================================================
# FRONT PANEL - recessed LCD area with organized controls
# ============================================================
# Main front panel plate - deeply recessed
prim_cube("Front_Panel_Plate", (W*0.88, 0.008, H*0.82), loc=(0, D/2 - 0.004, 0.0), mat=mat_poly, col=COL["FRONT_PANEL"], bevel=0.003, segs=3)
# Recessed surround border
prim_cube("Front_Panel_Surround", (W*0.90, 0.014, H*0.86), loc=(0, D/2 - 0.002, -0.002), mat=mat_machined, col=COL["FRONT_PANEL"], bevel=0.004, segs=3)
# Corner cutouts for handle clearance
prim_cube("Front_Panel_Corner_Cutout_LT", (0.02, 0.02, H*0.86), loc=(-W/2 + 0.015, D/2 - 0.004, 0.0), mat=mat_poly, col=COL["FRONT_PANEL"], bevel=0.002, segs=2)
prim_cube("Front_Panel_Corner_Cutout_RT", (0.02, 0.02, H*0.86), loc=(W/2 - 0.015, D/2 - 0.004, 0.0), mat=mat_poly, col=COL["FRONT_PANEL"], bevel=0.002, segs=2)
prim_cube("Front_Panel_Corner_Cutout_LB", (0.02, 0.02, H*0.86), loc=(-W/2 + 0.015, -D/2 + 0.004, 0.0), mat=mat_poly, col=COL["FRONT_PANEL"], bevel=0.002, segs=2)
prim_cube("Front_Panel_Corner_Cutout_RB", (0.02, 0.02, H*0.86), loc=(W/2 - 0.015, -D/2 + 0.004, 0.0), mat=mat_poly, col=COL["FRONT_PANEL"], bevel=0.002, segs=2)

# ============================================================
# LARGE RECESSED LCD ASSEMBLY
# ============================================================
disp_w, disp_h = 0.15, 0.085  # 150mm x 85mm realistic screen size
disp_z = 0.045  # recessed depth
disp_y = D/2 - 0.018  # positioned above control row

# Bezel frame - satin-machined aluminum with micro-knurling effect
prim_cube("Display_Bezel", (disp_w+0.03, 0.018, disp_h+0.03), loc=(0, disp_y, disp_z), mat=mat_machined, col=COL["DISPLAY"], bevel=0.006, segs=6)
# Glass lens - optical with anti-reflective coating
prim_cube("Display_Glass", (disp_w+0.008, 0.005, disp_h+0.008), loc=(0, disp_y+0.006, disp_z), mat=mat_glass, col=COL["DISPLAY"])
# Screen surface (deeply recessed)
prim_cube("Display_Screen", (disp_w, 0.003, disp_h), loc=(0, disp_y+0.007, disp_z), mat=mat_display, col=COL["DISPLAY"])
# Bezel screws/rivets - four corners
for i in range(4):
    sx = (i%2)*2-1
    sz = (i//2)*2-1
    prim_cyl(f"Display_Bezel_Fastener_{i}", 0.004, 0.006, loc=(sx*(disp_w/2+0.006), disp_y+0.006, disp_z+sz*(disp_h/2+0.004)), rot=(math.pi/2,0,0), segs=8, mat=mat_steel, col=COL["FASTENERS"])

# ============================================================
# CONTROL PANEL - organized physical controls below display
# ============================================================
control_y = disp_y - 0.012  # below display
control_z = -0.025  # recessed from front face

# Precision rotary selector (main function selector) - left side
# Design: precision knurled knob with index marks
sel_x = -0.115
sel_z = 0.02
# Knurled knob body
prim_cyl("Selector_Knob", 0.024, 0.022, loc=(sel_x, control_y, sel_z), rot=(math.pi/2,0,0), segs=64, mat=mat_control, bevel=0.003, segs_count=64)
# Knurling pattern (fine helical lines simulated)
for i in range(5):
    prim_cyl(f"Selector_Knurl_{i}", 0.022, 0.0018, loc=(sel_x, control_y+0.006+i*0.004-0.002, sel_z), rot=(0, math.pi/2+i*0.6, 0), segs=48, mat=mat_control, bevel=0.0, segs_count=24)
# Shaft below knob
prim_cyl("Selector_Shaft", 0.007, 0.015, loc=(sel_x, control_y-0.002, sel_z), rot=(math.pi/2,0,0), segs=32, mat=mat_steel, col=COL["FASTENERS"], bevel=0.001, segs_count=20)
# Collar at base
prim_cyl("Selector_Collar", 0.018, 0.008, loc=(sel_x, control_y-0.008, sel_z), rot=(math.pi/2,0,0), segs=32, mat=mat_brass, col=COL["FASTENERS"], bevel=0.001, segs_count=16)
# Index plate - engraved legends
prim_cube("Selector_Index_Plate", (0.07, 0.003, 0.08), loc=(sel_x, control_y-0.014, sel_z), mat=mat_label, col=COL["LABELS"], bevel=0.001, segs=3)
# Index marks engraved: A/B/C/D/E/F/G/H
for i in range(8):
    ang = i * math.pi/4
    xi = sel_x + 0.032 * cos(ang)
    yi = control_y - 0.014 + 0.032 * sin(ang)
    prim_cyl(f"Selector_Index_Mark_{i}", 0.002, 0.008, loc=(xi, yi, sel_z), rot=(0,0,ang), segs=8, mat=mat_label, col=COL["LABELS"], bevel=0.0, segs_count=4)

# Precision encoder (right of selector) - data/parameter adjustment
enc_x = 0.115
# Encoder knob
prim_cyl("Encoder_Knob", 0.018, 0.018, loc=(enc_x, control_y, sel_z), rot=(math.pi/2,0,0), segs=48, mat=mat_control, bevel=0.003, segs_count=48)
# Encoder shaft
prim_cyl("Encoder_Shaft", 0.005, 0.012, loc=(enc_x, control_y-0.002, sel_z), rot=(math.pi/2,0,0), segs=24, mat=mat_steel, col=COL["FASTENERS"], bevel=0.001, segs_count=16)
# Detent plate with click positions
prim_cube("Encoder_Detent_Plate", (0.05, 0.003, 0.06), loc=(enc_x, control_y-0.014, sel_z), mat=mat_label, col=COL["LABELS"], bevel=0.001, segs=3)
# Knurling on shaft
for i in range(3):
    prim_torus(f"Encoder_Knurl_{i}", 0.014, 0.0012, loc=(enc_x, control_y+0.002+i*0.004-0.002, sel_z), rot=(math.pi/2,0,0), segs=32, mat=mat_control, col=COL["CONTROLS"], bevel=0.0, segs_count=16)

# ============================================================
# DEDICATED MEASUREMENT BUTTONS - row below selector/encoder
# ============================================================
btn_y = control_y - 0.022
btn_z = -0.045
btn_height = 0.008
btn_width = 0.010
btn_gap = 0.003
btn_colors = [
    ("START", (0.18,0.72,0.30,1)),    # green
    ("STOP", (0.88,0.30,0.25,1)),     # red
    ("TEST", (0.92,0.62,0.12,1)),     # amber/yellow
    ("MODE", (0.30,0.58,0.88,1)),     # blue
    ("CAL", (0.88,0.58,0.12,1)),      # orange
    ("RST", (0.50,0.50,0.55,1)),      # gray
]

button_labels = ["START","STOP","TEST","MODE","CAL","RST"]
for i, (label, base_color) in enumerate(btn_colors):
    bx = -0.14 + i*(btn_width + btn_gap)
    # Button body - concave top surface implied by shape
    prim_cyl(f"Button_{label}", btn_width, btn_height, loc=(bx, btn_y, btn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_poly, col=base_color, bevel=0.001, segs_count=12)
    # Button cap - slightly domed
    prim_cyl(f"Button_Cap_{label}", btn_width*0.95, 0.003, loc=(bx, btn_y+0.0055, btn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_poly, col=base_color, bevel=0.0, segs_count=6)
    # LED indicator in button
    prim_cyl(f"Button_LED_{label}", 0.003, 0.002, loc=(bx, btn_y+0.0085, btn_z-0.003), rot=(math.pi/2,0,0), segs=12, mat=mat_led, col=COL["CONTROLS"], bevel=0.0, segs_count=6)
    # Engraved legend on button face
    prim_cube(f"Button_Legend_{label}", (btn_width-0.004, 0.0015, 0.002), loc=(bx, btn_y+0.001, btn_z+0.001), mat=mat_label, col=COL["LABELS"], bevel=0.0, segs=1)

# ============================================================
# STATUS LED ROW - above display
# ============================================================
led_row_y = disp_y - 0.002
led_row_z = disp_z + disp_h/2 + 0.018
led_spacing = 0.056
for i in range(5):
    lx = -0.13 + i*led_spacing
    # LED body
    prim_cyl(f"Status_LED_{i}", 0.0045, 0.004, loc=(lx, led_row_y, led_row_z), rot=(math.pi/2,0,0), segs=16, mat=mat_led, col=COL["CONTROLS"], bevel=0.0, segs_count=8)
    # LED lens (diffused)
    prim_cyl(f"Status_LED_Lens_{i}", 0.006, 0.002, loc=(lx, led_row_y+0.001, led_row_z), rot=(math.pi/2,0,0), segs=16, mat=mat_glass, col=COL["CONTROLS"], bevel=0.0, segs_count=8)
    # Printed legend below LED
    prim_cube(f"Status_Legend_{i}", (0.014, 0.0015, 0.002), loc=(lx, led_row_y-0.004, led_row_z), mat=mat_label, col=COL["LABELS"], bevel=0.0, segs=1)

# Power indicator (larger, far right)
prim_cyl("Power_LED", 0.0055, 0.0035, loc=(W/2-0.022, led_row_y, disp_z+disp_h/2+0.022), rot=(math.pi/2,0,0), segs=16, mat=mat_led, col=COL["CONTROLS"], bevel=0.0, segs_count=8)
prim_cyl("Power_LED_Lens", 0.007, 0.0025, loc=(W/2-0.022, led_row_y+0.001, disp_z+disp_h/2+0.022), rot=(math.pi/2,0,0), segs=16, mat=mat_glass, col=COL["CONTROLS"], bevel=0.0, segs_count=8)
# Alarm indicator (red, far right, lower)
prim_cyl("Alarm_LED", 0.0055, 0.0035, loc=(W/2-0.022, led_row_y-0.012, disp_z+disp_h/2+0.008), rot=(math.pi/2,0,0), segs=16, mat=mat_led, col=COL["CONTROLS"], bevel=0.0, segs_count=8)
prim_cyl("Alarm_LED_Lens", 0.007, 0.0025, loc=(W/2-0.022, led_row_y-0.012+0.001, disp_z+disp_h/2+0.008), rot=(math.pi/2,0,0), segs=16, mat=mat_glass, col=COL["CONTROLS"], bevel=0.0, segs_count=8)

# ============================================================
# SIGNAL CONNECTORS - BNC and industrial connectors
# ============================================================
conn_y = control_y - 0.018  # below control row
conn_z = -0.075  # deep from front face

# BNC Input - signal input
# Body with threaded coupling
prim_cyl("BNC_Input_Body", 0.009, 0.022, loc=(-0.132, conn_y, conn_z), rot=(math.pi/2,0,0), segs=32, mat=mat_steel, col=COL["CONNECTORS"], bevel=0.0015, segs_count=12)
# Coupling collar with 50-ohm characteristic marking
prim_cyl("BNC_Input_Collar", 0.013, 0.008, loc=(-0.132, conn_y+0.012, conn_z), rot=(math.pi/2,0,0), segs=32, mat=mat_machined, col=COL["CONNECTORS"], bevel=0.001, segs_count=12)
# Center pin
prim_cyl("BNC_Input_Pin", 0.0025, 0.011, loc=(-0.132, conn_y+0.018, conn_z), rot=(math.pi/2,0,0), segs=12, mat=mat_brass, col=COL["CONNECTORS"], bevel=0.0, segs_count=6
)
# Dielectric insulator
prim_cyl("BNC_Input_Dielectric", 0.007, 0.005, loc=(-0.132, conn_y+0.014, conn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_poly, col=COL["CONNECTORS"], bevel=0.0, segs_count=8)
# BNC Output - signal output
prim_cyl("BNC_Output_Body", 0.009, 0.022, loc=(-0.078, conn_y, conn_z), rot=(math.pi/2,0,0), segs=32, mat=mat_steel, col=COL["CONNECTORS"], bevel=0.0015, segs_count=12)
prim_cyl("BNC_Output_Collar", 0.013, 0.008, loc=(-0.078, conn_y+0.012, conn_z), rot=(math.pi/2,0,0), segs=32, mat=mat_machined, col=COL["CONNECTORS"], bevel=0.001, segs_count=12)
prim_cyl("BNC_Output_Pin", 0.0025, 0.011, loc=(-0.078, conn_y+0.018, conn_z), rot=(math.pi/2,0,0), segs=12, mat=mat_brass, col=COL["CONNECTORS"], bevel=0.0, segs_count=6)
prim_cyl("BNC_Output_Dielectric", 0.007, 0.005, loc=(-0.078, conn_y+0.014, conn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_poly, col=COL["CONNECTORS"], bevel=0.0, segs_count=8)

# 4mm Banana terminals (4 units) - measurement inputs
for i in range(4):
    bx = -0.02 + i*0.052
    # Banana plug body
    prim_cyl(f"Banana_Terminal_{i}", 0.007, 0.016, loc=(bx, conn_y, conn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_brass, col=COL["CONNECTORS"], bevel=0.0015, segs_count=12)
    # Collar/nut
    prim_cyl(f"Banana_Terminal_Nut_{i}", 0.009, 0.005, loc=(bx, conn_y+0.009, conn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_poly, col=COL["CONNECTORS"], bevel=0.0, segs_count=8)
    # Ground spring coils (visible)
    for j in range(3):
        prim_cyl(f"Banana_Spring_{i}_{j}", 0.0018, 0.003, loc=(bx, conn_y+0.016+j*0.004, conn_z), rot=(0,0,0), segs=8, mat=mat_poly, col=COL["CONNECTORS"], bevel=0.0, segs_count=4)

# Multi-pin industrial connector (15-pin approx) - auxiliary data
prim_cyl("MultiPin_Connector", 0.015, 0.025, loc=(0.135, conn_y, conn_z), rot=(math.pi/2,0,0), segs=32, mat=mat_steel, col=COL["CONNECTORS"], bevel=0.0015, segs_count=12)
# Pin rows (two rows of 7 + 1)
for i in range(7):
    # Row A pins
    prim_cyl(f"MultiPin_A_{i}", 0.003, 0.008, loc=(0.135-0.002, conn_y+0.006+i*0.0025-0.006, conn_z), rot=(math.pi/2,0,0), segs=8, mat=mat_brass, col=COL["CONNECTORS"], bevel=0.0, segs_count=4)
    # Row B pins
    prim_cyl(f"MultiPin_B_{i}", 0.003, 0.008, loc=(0.135+0.002, conn_y+0.006+i*0.0025-0.006, conn_z), rot=(math.pi/2,0,0), segs=8, mat=mat_brass, col=COL["CONNECTORS"], bevel=0.0, segs_count=4)
# Shell ground
prim_cyl("MultiPin_Shell", 0.012, 0.010, loc=(0.135, conn_y+0.011, conn_z), rot=(math.pi/2,0,0), segs=32, mat=mat_poly, col=COL["CONNECTORS"], bevel=0.0, segs_count=8)

# Sync BNC (smaller, for reference timing)
prim_cyl("Sync_BNC_Body", 0.007, 0.016, loc=(0.188, conn_y, conn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_steel, col=COL["CONNECTORS"], bevel=0.0015, segs_count=8)
prim_cyl("Sync_BNC_Collar", 0.009, 0.005, loc=(0.188, conn_y+0.008, conn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_machined, col=COL["CONNECTORS"], bevel=0.0, segs_count=6)
prim_cyl("Sync_BNC_Pin", 0.002, 0.008, loc=(0.188, conn_y+0.013, conn_z), rot=(math.pi/2,0,0), segs=8, mat=mat_brass, col=COL["CONNECTORS"], bevel=0.0, segs_count=4)

# Power input ( IEC-style, circular) - for mains or external DC
prim_cube("Power_Input", (0.028,0.022,0.016), loc=(0.135, conn_y, conn_z), mat=mat_poly, col=COL["CONNECTORS"], bevel=0.002, segs=4)

# Protective connector caps (stored)
prim_cyl("Cap_BNC", 0.011, 0.014, loc=(-0.132, conn_y-0.028, conn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_poly, col=COL["ACCESSORIES"], bevel=0.004, segs_count=6)
prim_cyl("Cap_Banana_Set", 0.009, 0.012, loc=(0.0, conn_y-0.028, conn_z), rot=(math.pi/2,0,0), segs=24, mat=mat_poly, col=COL["ACCESSORIES"], bevel=0.004, segs_count=6)

# ============================================================
# CONNECTOR LABELS - engraved plates
# ============================================================
# Front connector label strip
prim_cube("Connector_Label_Strip", (W*0.86, 0.002, 0.018), loc=(0, conn_y-0.006, conn_z-0.01), mat=mat_label, col=COL["LABELS"], bevel=0.0005, segs=1)
# Rear serial/ID plate
prim_cube("Serial_Plate_Rear", (0.12, 0.002, 0.035), loc=(0, -D/2 + 0.01, -0.04), mat=mat_label, col=COL["LABELS"], bevel=0.0005, segs=1)
# HV warning label (high voltage alert)
prim_cube("HV_Warning_Label", (0.06, 0.002, 0.02), loc=(0.13, conn_y-0.006, conn_z+0.015), mat=mat_label, col=COL["LABELS"], bevel=0.0005, segs=1)
# Side identification (laser-etched)
prim_cube("Side_ID_Plate", (0.002, 0.08, 0.03), loc=(W/2-0.002, 0.0, 0.05), mat=mat_label, col=COL["LABELS"], bevel=0.0005, segs=1)

# ============================================================
# TEST LEADS / ACCESSORIES - organized, connected
# ============================================================
# Coiled test lead 1 (left side, bottom)
for i in range(6):
    ang = i*0.9
    prim_cyl(f"Lead1_CoilSeg_{i}", 0.003, 0.022, loc=(0.06+0.010*cos(ang), -D/2-0.012, -0.04+0.010*sin(ang)), rot=(0, ang+0.3, 0), segs=10, mat=mat_cable, col=COL["ACCESSORIES"], bevel=0.0, segs_count=6)
# Alligator clip 1 (connected to lead)
prim_cube("Clip1_Body", (0.02,0.008,0.008), loc=(0.12, -D/2-0.012, -0.038), mat=mat_steel, col=COL["ACCESSORIES"], bevel=0.002, segs=3)
prim_cube("Clip1_Jaw1", (0.014,0.006,0.004), loc=(0.128, -D/2-0.012, -0.035), mat=mat_steel, col=COL["ACCESSORIES"], bevel=0.001, segs=2)
prim_cube("Clip1_Jaw2", (0.014,0.006,0.004), loc=(0.118, -D/2-0.012, -0.039), mat=mat_steel, col=COL["ACCESSORIES"], bevel=0.001, segs=2)
# Banana plug 1 (other end)
prim_cyl("Plug1", 0.005, 0.018, loc=(0.0, -D/2-0.012, -0.038), rot=(math.pi/2,0,0), segs=16, mat=mat_brass, col=COL["ACCESSORIES"], bevel=0.0, segs_count=8)

# Coiled test lead 2 (right side, bottom)
for i in range(6):
    ang = i*0.9 + 1.1
    prim_cyl(f"Lead2_CoilSeg_{i}", 0.003, 0.022, loc=(-0.06+0.010*cos(ang), -D/2-0.012, 0.02+0.010*sin(ang)), rot=(0, ang+0.3, 0), segs=10, mat=mat_cable, col=COL["ACCESSORIES"], bevel=0.0, segs_count=6)
# Alligator clip 2
prim_cube("Clip2_Body", (0.02,0.008,0.008), loc=(-0.12, -D/2-0.012, 0.038), mat=mat_steel, col=COL["ACCESSORIES"], bevel=0.002, segs=3)
prim_cube("Clip2_Jaw1", (0.014,0.006,0.004), loc=(-0.128, -D/2-0.012, 0.035), mat=mat_steel, col=COL["ACCESSORIES"], bevel=0.001, segs=2)
prim_cube("Clip2_Jaw2", (0.014,0.006,0.004), loc=(-0.118, -D/2-0.012, 0.039), mat=mat_steel, col=COL["ACCESSORIES"], bevel=0.001, segs=2)
# Banana plug 2
prim_cyl("Plug2", 0.005, 0.018, loc=(0.0, -D/2-0.012, 0.038), rot=(math.pi/2,0,0), segs=16, mat=mat_brass, col=COL["ACCESSORIES"], bevel=0.0, segs_count=8)

# ============================================================
# INTERNAL COMPONENTS - representative layout
# ============================================================
# Main PCB - ridged with mounting holes
prim_cube("PCB_Main", (W*0.82, D*0.82, 0.003), loc=(0,0,0.02), mat=mat_pcb, col=COL["INTERNAL"])
# PCB mounting standoffs (4 corners)
for i in range(4):
    x = (i%2)*2-1
    z = (i//2)*2-1
    prim_cube(f"PCB_Standoff_{i}", (0.01,0.01,0.015), loc=(x*W/2-0.002, z*D/2-0.002, 0.02), mat=mat_steel, col=COL["INTERNAL"], bevel=0.001, segs=3)
# Display driver PCB
prim_cube("PCB_Display_Driver", (0.055,0.035,0.002), loc=(0,0.025,0.055), mat=mat_pcb, col=COL["INTERNAL"])
# Shield cans (for sensitive circuitry)
for i in range(4):
    x = (i%2)*2-1
    z = (i//2)*2-1
    prim_cube(f"Shield_Can_{i}", (0.02,0.018,0.012), loc=(x*0.11, z*0.04, 0.06), mat=mat_steel, col=COL["INTERNAL"], bevel=0.001, segs=3)
# Battery compartment (rear, accessible)
prim_cube("Battery_Compartment", (0.09,0.055,0.028), loc=(0.0, -0.015, -H/2+0.015), mat=mat_poly, col=COL["INTERNAL"], bevel=0.002, segs=3)
# Battery door with latch outline
prim_cube("Battery_Door_Latch", (0.015,0.003,0.012), loc=(0.04, -0.018, -H/2+0.025), mat=mat_steel, col=COL["INTERNAL"], bevel=0.001, segs=2)
# Strain relief grommets for test leads
prim_cyl("Lead_Strain_Relief_1", 0.006, 0.004, loc=(0.06, -D/2-0.008, -0.02), mat=mat_poly, col=COL["INTERNAL"], bevel=0.002, segs=3)
prim_cyl("Lead_Strain_Relief_2", 0.006, 0.004, loc=(-0.06, -D/2-0.008, 0.02), mat=mat_poly, col=COL["INTERNAL"], bevel=0.002, segs=3)

# ============================================================
# LABELS - engraved and printed
# ============================================================
# Unit nameplate below display
prim_cube("Nameplate_Front", (0.14, 0.002, 0.025), loc=(0, disp_y-0.006, -0.015), mat=mat_label, col=COL["LABELS"], bevel=0.0005, segs=1)
# Function labels on selector index plate already added above
# Button legends already added above
# Rotary selector function names: FREQ, PHASE, DELAY, WIDTH, TRIG, FREE

# ============================================================
# FASTENERS - organized, connected screws
# ============================================================
# Top edge screws (6 per side, top and bottom)
screw_positions = []
# Top front edge
for i in range(6):
    x = -0.125 + i*0.05
    screw_positions.append((x, D/2-0.005, H/2-0.007))
# Top rear edge
for i in range(6):
    x = -0.125 + i*0.05
    screw_positions.append((x, D/2-0.005, -H/2+0.007))
# Bottom edge screws
for i in range(6):
    x = -0.125 + i*0.05
    screw_positions.append((x, -D/2+0.005, H/2-0.007))
# Bottom rear edge
for i in range(6):
    x = -0.125 + i*0.05
    screw_positions.append((x, -D/2+0.005, -H/2+0.007))
# Side panel screws (vertical)
for i in range(4):
    z = -0.05 + i*0.04
    screw_positions.append((W/2-0.005, D/2-0.005, z))
    screw_positions.append((-W/2+0.005, D/2-0.005, z))

for i,(x,y,z) in enumerate(screw_positions):
    prim_cyl(f"Screw_Body_{i}", 0.0035, 0.006, loc=(x,y,z), rot=(math.pi/2,0,0), segs=8, mat=mat_steel, col=COL["FASTENERS"], bevel=0.0015, segs_count=4)
    # Screw head on top
    prim_cyl(f"Screw_Head_{i}", 0.006, 0.003, loc=(x,y+0.003,z), rot=(0,0,0), segs=8, mat=mat_steel, col=COL["FASTENERS"], bevel=0.0, segs_count=4)

# ============================================================
# UV MAPPING & SHADING
# ============================================================
for obj in list(bpy.data.objects):
    if obj.type == 'MESH':
        try:
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.uv.smart_project(angle_limit=66, island_margin=0.03)
            bpy.ops.object.mode_set(mode='OBJECT')
        except Exception:
            try: bpy.ops.object.mode_set(mode='OBJECT')
            except: pass

# Smooth shading with proper normals
for obj in bpy.data.objects:
    if obj.type == 'MESH':
        bpy.context.view_layer.objects.active = obj
        try:
            bpy.ops.object.shade_smooth()
        except Exception:
            pass

# Bevel modifiers applied
for obj in list(bpy.data.objects):
    if obj.type == 'MESH' and obj.modifiers:
        bpy.context.view_layer.objects.active = obj
        for mod in list(obj.modifiers):
            try:
                bpy.ops.object.modifier_apply(modifier=mod.name)
            except Exception:
                pass

# ============================================================
# SAVE BLEND
# ============================================================
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
print(f"[stc] Saved blend: {OUT_BLEND}")

# ============================================================
# EXPORT GLB
# ============================================================
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    export_materials='EXPORT',
    export_image_format='AUTO',
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    use_selection=False,
)
print(f"[stc] Exported GLB: {OUT_GLB}")

# ============================================================
# EXPORT FBX
# ============================================================
bpy.ops.export_scene.fbx(
    filepath=OUT_FBX,
    use_selection=False,
    apply_unit_scale=True,
    bake_space_transform=False,
)
print(f"[stc] Exported FBX: {OUT_FBX}")

# Stats
meshes = [o for o in bpy.data.objects if o.type=='MESH']
tris = sum(len(o.data.polygons) for o in meshes)
print(f"[stc] meshes={len(meshes)} tris={tris}")