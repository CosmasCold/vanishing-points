"""Stage A: clean scene, Vitruvian import, investigator morphs, Mixamo rig, garments."""
import bpy, sys, os, math, time
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cm_lib as C

OUT = os.path.join(ROOT, "blender", "charmorph", "renders")
os.makedirs(OUT, exist_ok=True)
t0 = time.time()

C.clear_scene()
bpy.ops.preferences.addon_enable(module="CharMorph")
from CharMorph.lib import charlib
from CharMorph import common

ui = bpy.context.window_manager.charmorph_ui
ui.base_model = "Vitruvian"
ui.material_mode = "NS"
ui.material_local = True
ui.tex_set = "4K"
ui.tex_downscale = "4K"
ui.use_sk = True
ui.import_morphs = True
ui.import_expressions = False
ui.import_cursor_z = False
bpy.ops.charmorph.import_char()
body = bpy.context.object
body.name = "InvOne_Body"
C.log("imported", len(body.data.vertices), "verts", round(time.time() - t0, 1))

m = common.manager.morpher
preset = m.presets["Ultra Masculine"]
data = {"morphs": dict(preset.get("morphs", {})),
        "materials": dict(preset.get("materials", {})), "meta": {}}

DESIGN_MORPHS = {
    "Age_Old": 0.42, "Age_Baby": 0.0,
    "Gender_Male": 1.0, "Gender_Female": 0.0,
    "Race_White": 0.92, "Race_Hispanic": 0.12, "Race_MiddleEastern": 0.06,
    "BodyType_Muscular": 0.5, "BodyType_MesoMorph": 0.65, "BodyType_Lean": 0.3,
    "BodyType_Fat": 0.05, "BodyType_EndoMorph": 0.1, "BodyType_EctoMorph": 0.0,
    "BodyType_Emaciated": 0.0, "BodyType_LongProportions": 0.0,
    "Shoulders_ShoulderWidth": 0.2, "Shoulders_ShoulderTrapeziusSize": 0.15,
    "Torso_RibWidth": 0.1, "Waist_Width": 0.05, "Neck_Girth": 0.16,
    "Arms_BicepSize": 0.55, "Arms_TricepSize": 0.55, "Arms_Forearm_Girth": 0.52,
    "Legs_Thigh_Size": 0.58, "Legs_Quad_Size": 0.55, "Legs_Calves_Size": 0.52,
    "Legs_Hamstring_Size": 0.52, "Hands_Girth": 0.52, "Hands_Size": 0.06,
    "Generic_Assymetry": 0.3,
    "Jaw_Width": 0.8, "Jaw_Definition": 0.45, "Jaw_Mandible": 0.5,
    "Jaw_Mandible_GonialAngle": 0.18,
    "Chin_Width": 0.25, "Chin_ChinCleft": 0.0, "Chin_Portrusion": 0.3, "Chin_Height": 0.1,
    "Face_Zygomatic_Bone": 0.3, "Cheeks_BoneDefinition": 0.42, "Cheeks_BuccalFat": -0.2,
    "Cheeks_UpperCheek_Bone": 0.12,
    "Face_FrontalBone_BrowRidge": 0.32, "Face_BrowRidge_Droop": 0.2,
    "Head_TemporalLines": 0.45, "Head_FrontalBoneFlatness": 0.08,
    "Nose_NoseHeight": 0.2, "Nose_BridgeProminence": 0.3, "Nose_Tip_Potrusion": 0.1,
    "Nose_NasalAngle": -0.12, "Nose_NostrilSize": 0.1, "Nose_TipCrease": 0.15,
    "Eyes_EyelidsCrease": 0.7, "Eyes_EyeBagsProminence": 0.35, "Eyes_EyeBagsSize": 0.3,
    "Eyes_UpperLidOpenness": -0.06, "Eyes_EyelidsAngle": -0.1, "Eyes_EyelidsAngle2": 0.1,
    "Eyes_EyebrowsDroop": 0.25, "Eyes_EyebrowsAngle": -0.12, "Eyes_Size": 0.0,
    "Mouth_Lips_Height": -0.2, "Mouth_Lips_Length": 0.1, "Mouth_Lips_BottomLipDepth": 0.1,
    "Mouth_Lips_UpperAngle": -0.15, "Mouth_Lips_LowerAngle": -0.1,
}
MATERIAL_PROPS = {
    "Age (Baby)": 0.0, "Age (Eldery)": 0.2,
    "Tone": 0.29, "Value": 1.0, "Saturation": 0.9, "Hue": 0.5,
    "Melanin Fraction": 0.12, "Melanin Blend": 0.16,
    "Primary Iris Color": [0.05, 0.12, 0.105, 1.0],
    "Secondary Iris Color": [0.022, 0.06, 0.05, 1.0],
    "Iris Color Blend": 0.55, "Sclera Redness": 0.12, "Sclera Yellowness": 0.06,
    "Five O' Clock Shadow": 1.0, "Roughness Multiplier": 0.95,
    "Global Bump Strength": 1.25, "Subsurface Scale Multiplier": 0.8,
    "Hemoglobin Fraction": 1.0, "Teeth Yellowness": 0.06,
}
data["morphs"].update(DESIGN_MORPHS)
data["materials"].update(MATERIAL_PROPS)
m.apply_morph_data(data, False)
bpy.context.view_layer.update()
C.log("morphed", round(time.time() - t0, 1), "height", round(body.dimensions.z, 3))

# ---- rig (Mixamo, game ready) -----------------------------------------------
ui.rig = "mixamo"
C.set_active(body)
try:
    r = bpy.ops.charmorph.rig()
    C.log("rig result", r, round(time.time() - t0, 1))
except Exception as e:
    C.log("RIG FAILED", repr(e))
    raise
rig = body.find_armature()
C.log("armature", rig.name if rig else None,
      "bones", len(rig.data.bones) if rig else 0)
if rig:
    C.log("bones", [b.name for b in rig.data.bones][:40])

# ---- garments ---------------------------------------------------------------
char = charlib.library.chars["Vitruvian"]
ui.fitting_weights = "OBJ"
ui.fitting_mask = "COMB"
ui.fitting_transforms = True
ui.fitting_char = body
m.fitter.fit_import([char.assets["Shirt"], char.assets["Pants"]])
C.log("garments", [o.name for o in body.children], round(time.time() - t0, 1))
shirt = bpy.data.objects.get("Shirt")
pants = bpy.data.objects.get("Pants")

# ---- studio -----------------------------------------------------------------
def studio():
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x, scene.render.resolution_y = 800, 1100
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.render.film_transparent = False
    w = bpy.data.worlds.new("Studio")
    scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.045, 0.05, 0.058, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 1.0

    def light(name, loc, energy, size, color):
        d = bpy.data.lights.new(name, "AREA")
        d.energy, d.size, d.color = energy, size, color
        o = bpy.data.objects.new(name, d)
        scene.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 1.2)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    light("Key", (1.6, -2.2, 2.5), 180, 1.8, (1.0, 0.95, 0.88))
    light("Fill", (-2.1, -1.6, 1.7), 55, 2.4, (0.75, 0.84, 1.0))
    light("Rim", (-0.5, 2.4, 2.1), 120, 1.4, (0.85, 0.9, 1.0))

    mesh = bpy.data.meshes.new("Floor")
    mesh.from_pydata([(-6, -6, 0), (6, -6, 0), (6, 6, 0), (-6, 6, 0)], [], [(0, 1, 2, 3)])
    floor = bpy.data.objects.new("Floor", mesh)
    scene.collection.objects.link(floor)
    fm = bpy.data.materials.new("FloorMat")
    fm.use_nodes = True
    fm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.16, 0.17, 0.18, 1)
    fm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.75
    floor.data.materials.append(fm)

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 60
    cam = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    return cam, cam_data, scene

cam, cam_data, scene = studio()

def shoot(name, angle, dist, target_z, res=(760, 1040), lens=60):
    scene.render.resolution_x, scene.render.resolution_y = res
    cam_data.lens = lens
    a = math.radians(angle)
    cam.location = (math.sin(a) * dist, -math.cos(a) * dist, target_z + 0.05)
    cam.rotation_euler = (Vector((0, 0, target_z)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(OUT, name + ".png")
    bpy.ops.render.render(write_still=True)
    C.log("render", name, round(time.time() - t0, 1))

shoot("stageA_front", 0, 3.4, 0.9)
shoot("stageA_threequarter", 35, 3.3, 0.9)
shoot("stageA_face", 15, 0.8, 1.63, (760, 860), 85)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "stageA.blend"))
C.log("saved stageA", round(time.time() - t0, 1))
