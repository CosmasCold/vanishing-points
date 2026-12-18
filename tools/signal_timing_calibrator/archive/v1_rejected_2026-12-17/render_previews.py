import bpy, os, math
BASE = os.path.dirname(os.path.abspath(__file__))
BLEND = os.path.join(BASE, "signal_timing_calibrator_master.blend")
OUT = os.path.join(BASE, "Previews")
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 64
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.image_settings.file_format = 'PNG'

# World / lighting: studio
world = bpy.data.worlds.new("StudioWorld") if "StudioWorld" not in bpy.data.worlds else bpy.data.worlds["StudioWorld"]
scene.world = world
world.use_nodes = True
nt = world.node_tree
bg = nt.nodes.get("Background")
if bg:
    bg.inputs[0].default_value = (0.02,0.025,0.03,1)
    bg.inputs[1].default_value = 0.6

# Add lights
def add_light(name, type_, loc, rot, energy, color=(1,1,1)):
    ld = bpy.data.lights.new(name, type_)
    ld.energy = energy
    ld.color = color
    o = bpy.data.objects.new(name, ld)
    scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    return o

add_light("Key", 'AREA', (0.6, -0.8, 1.0), (math.radians(60),0,math.radians(30)), 800, (1,0.95,0.9))
add_light("Fill", 'AREA', (-0.8, -0.4, 0.6), (math.radians(50),0,math.radians(-40)), 300, (0.85,0.9,1.0))
add_light("Rim", 'AREA', (0.0, 1.0, 0.4), (math.radians(70),0,math.radians(180)), 400, (1,0.9,0.75))
add_light("Bounce", 'AREA', (0,0,-1), (math.radians(180),0,0), 120, (0.7,0.8,1.0))

cam = bpy.data.objects.get("Camera")
if not cam:
    bpy.ops.object.camera_add(location=(0.6,-0.9,0.5))
    cam = bpy.context.active_object
scene.camera = cam

def render_view(name, cam_loc, cam_rot, ortho=False):
    cam.location = cam_loc
    cam.rotation_euler = cam_rot
    if ortho:
        cam.data.type = 'ORTHO'
        cam.data.ortho_scale = 0.45
    else:
        cam.data.type = 'PERSP'
        cam.data.lens = 50
    scene.render.filepath = os.path.join(OUT, name + ".png")
    bpy.ops.render.render(write_still=True)
    print("rendered", name)

# Center target
target = (0,0,0)
# helper to point camera at target
def look_at(loc):
    import mathutils
    d = mathutils.Vector(target) - mathutils.Vector(loc)
    rot = d.to_track_quat('-Z','Y').to_euler()
    return rot

# 1. Hero three-quarter
loc=(0.55,-0.75,0.45); render_view("01_hero_three_quarter", loc, look_at(loc))
# 2. Front orthographic
loc=(0, -1.0, 0.0); render_view("02_front_orthographic", loc, look_at(loc), ortho=True)
# 3. Rear
loc=(0, 1.0, 0.0); render_view("03_rear_view", loc, look_at(loc), ortho=True)
# 4. Side profile
loc=(1.0, 0, 0.0); render_view("04_side_profile", loc, look_at(loc), ortho=True)
# 5. Display close-up
loc=(0.15, -0.45, 0.12); render_view("05_display_closeup", loc, look_at(loc))
# 6. Control panel close-up
loc=(0.1, -0.5, 0.05); render_view("06_control_panel_closeup", loc, look_at(loc))
# 7. Connector close-up
loc=(0.0, -0.4, -0.12); render_view("07_connector_closeup", loc, look_at(loc))
# 8. Test lead close-up
loc=(0.15, -0.4, -0.05); render_view("08_test_lead_closeup", loc, look_at(loc))
# 9. Material close-up (housing)
loc=(0.3, -0.3, 0.15); render_view("09_material_closeup", loc, look_at(loc))
# 10. Internal (top removed? just angle from top)
loc=(0.0, -0.2, 0.6); render_view("10_top_overview", loc, look_at(loc))
# 11. Wireframe / topology view
for o in bpy.data.objects:
    if o.type=='MESH':
        mod = o.modifiers.new(name='WF', type='WIREFRAME')
        mod.thickness = 0.0015
        mod.use_replace = True
bpy.context.view_layer.update()
loc=(0.55,-0.75,0.45); render_view("11_wireframe_topology", loc, look_at(loc))
# remove wireframe modifiers
for o in bpy.data.objects:
    if o.type=='MESH':
        for mod in list(o.modifiers):
            if mod.type=='WIREFRAME':
                o.modifiers.remove(mod)
bpy.context.view_layer.update()
# 12. Full component breakdown (exploded not; just wide)
loc=(0.9,-0.9,0.7); render_view("12_full_breakdown", loc, look_at(loc))

print("ALL RENDERS DONE")
