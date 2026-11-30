import bpy, sys, os, math, time, json
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "blender", "charmorph", "renders")
os.makedirs(OUT, exist_ok=True)

def log(*a):
    print("[LOOK]", *a); sys.stdout.flush()

t0 = time.time()
bpy.ops.preferences.addon_enable(module="CharMorph")
from CharMorph.lib import charlib
from CharMorph import common

ui = bpy.context.window_manager.charmorph_ui
ui.base_model = "Vitruvian"
ui.material_mode = "NS"
ui.material_local = True
ui.tex_set = "4K"
ui.tex_downscale = "2K"
ui.use_sk = True
ui.import_morphs = True
ui.import_expressions = False
ui.import_cursor_z = False
bpy.ops.charmorph.import_char()
obj = bpy.context.object
obj.name = "InvOne_Body"
log("imported", len(obj.data.vertices), "verts", time.time()-t0)

m = common.manager.morpher
preset = m.presets["Ultra Masculine"]
data = {"morphs": dict(preset.get("morphs", {})), "materials": dict(preset.get("materials", {})), "meta": {}}

DESIGN = {
    # age / build
    "Age_Old": 0.42, "Age_Baby": 0.0,
    "Gender_Male": 1.0, "Gender_Female": 0.0,
    "Race_White": 0.92, "Race_Hispanic": 0.12, "Race_MiddleEastern": 0.06,
    "BodyType_Muscular": 0.55, "BodyType_MesoMorph": 0.7, "BodyType_Lean": 0.28,
    "BodyType_Fat": 0.04, "BodyType_EndoMorph": 0.1, "BodyType_EctoMorph": 0.0,
    "BodyType_Emaciated": 0.0, "BodyType_LongProportions": 0.0,
    "Shoulders_ShoulderWidth": 0.22, "Shoulders_ShoulderTrapeziusSize": 0.15,
    "Torso_RibWidth": 0.12, "Waist_Width": 0.05, "Neck_Girth": 0.18,
    "Arms_BicepSize": 0.62, "Arms_TricepSize": 0.6, "Arms_Forearm_Girth": 0.55,
    "Legs_Thigh_Size": 0.62, "Legs_Quad_Size": 0.6, "Legs_Calves_Size": 0.55,
    "Legs_Hamstring_Size": 0.55, "Hands_Girth": 0.55, "Hands_Size": 0.08,
    # face structure
    "Generic_Assymetry": 0.28,
    "Jaw_Width": 0.86, "Jaw_Definition": 0.45, "Jaw_Mandible": 0.5,
    "Jaw_Mandible_GonialAngle": 0.2,
    "Chin_Width": 0.28, "Chin_ChinCleft": 0.0, "Chin_Portrusion": 0.32, "Chin_Height": 0.1,
    "Face_Zygomatic_Bone": 0.3, "Cheeks_BoneDefinition": 0.42, "Cheeks_BuccalFat": -0.18,
    "Cheeks_UpperCheek_Bone": 0.12,
    "Face_FrontalBone_BrowRidge": 0.3, "Face_BrowRidge_Droop": 0.2,
    "Head_TemporalLines": 0.45, "Head_FrontalBoneFlatness": 0.08,
    "Nose_NoseHeight": 0.2, "Nose_BridgeProminence": 0.28, "Nose_Tip_Potrusion": 0.1,
    "Nose_NasalAngle": -0.12, "Nose_NostrilSize": 0.1, "Nose_TipCrease": 0.15,
    "Eyes_EyelidsCrease": 0.7, "Eyes_EyeBagsProminence": 0.35, "Eyes_EyeBagsSize": 0.3,
    "Eyes_UpperLidOpenness": -0.08, "Eyes_EyelidsAngle": -0.1, "Eyes_EyelidsAngle2": 0.1,
    "Eyes_EyebrowsDroop": 0.25, "Eyes_EyebrowsAngle": -0.12, "Eyes_Size": 0.0,
    "Mouth_Lips_Height": -0.2, "Mouth_Lips_Length": 0.1, "Mouth_Lips_BottomLipDepth": 0.1,
    "Mouth_Lips_UpperAngle": -0.15, "Mouth_Lips_LowerAngle": -0.1,
    # materials
    "Age (Baby)": 0.0, "Age (Eldery)": 0.22,
    "Tone": 0.3, "Value": 1.0, "Saturation": 0.92, "Hue": 0.5,
    "Melanin Fraction": 0.13, "Melanin Blend": 0.18,
    "Primary Iris Color": [0.045, 0.115, 0.105, 1.0],
    "Secondary Iris Color": [0.02, 0.055, 0.05, 1.0],
    "Iris Color Blend": 0.55, "Sclera Redness": 0.12, "Sclera Yellowness": 0.06,
    "Five O' Clock Shadow": 1.0, "Roughness Multiplier": 0.95,
    "Global Bump Strength": 1.25, "Subsurface Scale Multiplier": 0.7,
    "Hemoglobin Fraction": 1.0, "Teeth Yellowness": 0.06,
}
for k, v in DESIGN.items():
    if isinstance(v, list) or k in ("Five O' Clock Shadow", "Tone", "Value", "Saturation", "Hue",
                                    "Melanin Fraction", "Melanin Blend", "Iris Color Blend",
                                    "Sclera Redness", "Sclera Yellowness", "Roughness Multiplier",
                                    "Global Bump Strength", "Subsurface Scale Multiplier",
                                    "Hemoglobin Fraction", "Teeth Yellowness", "Age (Baby)", "Age (Eldery)"):
        data["materials"][k] = v
    else:
        data["morphs"][k] = v

m.apply_morph_data(data, False)
bpy.context.view_layer.update()
log("morphs applied", time.time()-t0, "dims", tuple(round(d, 3) for d in obj.dimensions))
log("skin mat props", [k for k, p in m.materials.get_node_outputs() if p])
log("morph vals", [(n, round(m.core.prop_get(n), 3)) for n in ("Age_Old", "BodyType_Muscular", "Jaw_Width", "Generic_Assymetry")])
log("hair colors", list(charlib.library.hair_colors)[:5])

# --- clothing ---
char = charlib.library.chars["Vitruvian"]
ui.fitting_weights = "OBJ"
ui.fitting_mask = "COMB"
ui.fitting_transforms = True
ui.fitting_char = obj
m.fitter.fit_import([char.assets["Shirt"], char.assets["Pants"]])
log("clothing fitted", time.time()-t0, [o.name for o in obj.children])

# --- hair ---
ui.hair_scalp = True
ui.hair_shrinkwrap = False
ui.hair_color = next((k for k in charlib.library.hair_colors if "Dark Brown" in k), list(charlib.library.hair_colors)[0])
ui.hair_style = "Combover_zoro_d"
try:
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    r = bpy.ops.charmorph.hair_create()
    log("hair:", r, time.time()-t0)
except Exception as e:
    log("hair failed", e)

# --- lighting/camera/render ---
scene = bpy.context.scene
try:
    scene.render.engine = "BLENDER_EEVEE_NEXT"
except Exception:
    scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = 800
scene.render.resolution_y = 1100
scene.render.film_transparent = False
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"

world = bpy.data.worlds.new("LookDevWorld")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.055, 0.06, 0.07, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 1.0

def add_light(name, loc, energy, size, color=(1,1,1)):
    d = bpy.data.lights.new(name, "AREA")
    d.energy = energy; d.size = size; d.color = color
    o = bpy.data.objects.new(name, d)
    scene.collection.objects.link(o)
    o.location = loc
    direction = Vector((0, 0, 1.15)) - Vector(loc)
    o.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return o

add_light("Key", (1.8, -2.4, 2.6), 700, 2.2, (1.0, 0.96, 0.9))
add_light("Fill", (-2.2, -1.8, 1.8), 220, 2.6, (0.78, 0.86, 1.0))
add_light("Rim", (-0.6, 2.6, 2.2), 420, 1.6, (0.85, 0.9, 1.0))

cam_data = bpy.data.cameras.new("Cam")
cam_data.lens = 65
cam = bpy.data.objects.new("Cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

def shoot(name, angle_deg, dist, target_z, res=(800, 1100), lens=65):
    scene.render.resolution_x, scene.render.resolution_y = res
    cam_data.lens = lens
    a = math.radians(angle_deg)
    cam.location = (math.sin(a)*dist, -math.cos(a)*dist, target_z + 0.06)
    direction = Vector((0, 0, target_z)) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(OUT, name + ".png")
    bpy.ops.render.render(write_still=True)
    log("rendered", name, time.time()-t0)

shoot("look_front", 0, 3.0, 0.95)
shoot("look_threequarter", 35, 2.9, 0.95)
shoot("look_face", 18, 0.85, 1.62, (800, 900), 85)
shoot("look_side", 90, 3.0, 0.95)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "lookdev.blend"))
log("saved")
