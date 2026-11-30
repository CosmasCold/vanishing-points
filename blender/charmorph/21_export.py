"""Export: facial morphs, atlas textures, PBR materials, animations, GLB."""
import bpy, bmesh, sys, os, math, time
import numpy as np
from mathutils import Vector, Euler

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cm_lib as C

t0 = time.time()
MASTER = os.path.join(ROOT, "blender", "charmorph", "InvOne_CharMorph_Master.blend")
TEXOUT = os.path.join(ROOT, "public", "models", "invone_charmorph", "textures")
os.makedirs(TEXOUT, exist_ok=True)
DATA = r"C:\Users\gfrei\AppData\Roaming\Blender Foundation\Blender\5.2\scripts\addons\CharMorph\data\characters\Vitruvian"
TEXDIR = os.path.join(DATA, "textures", "4K")

bpy.ops.wm.open_mainfile(filepath=MASTER)
bpy.ops.preferences.addon_enable(module="CharMorph")
from CharMorph.lib import charlib
charlib.library.load()
from CharMorph.lib.morphs import MorphStorage, MorphImporter

body = bpy.data.objects["InvOne_Body"]
rig = body.find_armature()
char = charlib.library.chars["Vitruvian"]
scene = bpy.context.scene

KEEP = ["Eyes_Closed_Max", "Jaw_Lower", "Mouth_Large_Opened", "Smile_Lips_Closed",
        "Eyebrows_Raised_Left", "Eyebrows_Raised_Right", "Eyes_Squint",
        "aa_02", "ae_ax_ah_01", "ey_eh_uh_04", "ow_08", "w_uw_07", "y_iy_ih_ix_06",
        "f_v_18", "p_b_m_21", "s_z_15", "l_14", "r_13", "t_d_n_19", "k_g_ng_20", "h_12"]


class DummyProgress:
    def enter_substeps(self, *a, **k): pass
    def step(self, *a, **k): pass
    def leave_substeps(self, *a, **k): pass


# ---------------------------------------------------------------- expressions
if not body.data.shape_keys:
    body.shape_key_add(name="Basis", from_mix=False)
storage = MorphStorage(char)
importer = MorphImporter(storage, body)
importer.import_expressions(DummyProgress())
blocks = body.data.shape_keys.key_blocks
C.log("imported expression keys", len(blocks))

for kb in list(blocks):
    if kb.name == "Basis":
        continue
    raw = kb.name.replace("L3__", "").replace("L3_", "")
    if raw not in KEEP:
        body.shape_key_remove(kb)
        continue
    kb.name = "Exp_" + raw
    kb.slider_min = 0.0
    kb.slider_max = 1.0
    kb.value = 0.0
C.log("kept morphs", [k.name for k in body.data.shape_keys.key_blocks])

# ---------------------------------------------------------------- decimate heavy meshes
def flatten_shape_keys(ob):
    if not ob.data.shape_keys or not ob.data.shape_keys.key_blocks:
        return
    mix = ob.shape_key_add(name="__mix", from_mix=True)
    co = [v.co.copy() for v in mix.data]
    for kb in list(ob.data.shape_keys.key_blocks):
        ob.shape_key_remove(kb)
    for i, v in enumerate(ob.data.vertices):
        v.co = co[i]
    ob.data.update()


for name in ("Shirt", "Pants", "InvOne_Hair", "InvOne_Brows", "InvOne_Beard", "InvOne_Lashes"):
    ob = bpy.data.objects.get(name)
    if ob:
        flatten_shape_keys(ob)

for name, ratio in (("Shirt", 0.42), ("Pants", 0.42), ("InvOne_Brows", 0.35),
                    ("InvOne_Beard", 0.5), ("InvOne_Lashes", 0.6), ("InvOne_Hair", 0.85)):
    ob = bpy.data.objects.get(name)
    if not ob:
        continue
    dec = ob.modifiers.new("Decimate", "DECIMATE")
    dec.ratio = ratio

# apply decimation so exported counts are real
for name in ("Shirt", "Pants", "InvOne_Brows", "InvOne_Beard", "InvOne_Lashes", "InvOne_Hair"):
    ob = bpy.data.objects.get(name)
    if not ob:
        continue
    C.set_active(ob)
    for mod in list(ob.modifiers):
        if mod.type == "DECIMATE":
            bpy.ops.object.modifier_apply(modifier=mod.name)
    C.log("decimated", name, len(ob.data.vertices))

# ---------------------------------------------------------------- iris forward
me = body.data
eye_mats = {i for i, m in enumerate(me.materials) if m and m.name in ("Iris", "Pupil")}
eye_verts = {v for p in me.polygons if p.material_index in eye_mats for v in p.vertices}
left = [me.vertices[i].co for i in eye_verts if me.vertices[i].co.x < 0]
right = [me.vertices[i].co for i in eye_verts if me.vertices[i].co.x >= 0]
for group in (left, right):
    if not group:
        continue
    c = sum(group, Vector()) / len(group)
    for i in eye_verts:
        v = me.vertices[i]
        if (v.co.x < 0) != (c.x < 0):
            continue
        d = (v.co - c)
        if d.length > 1e-6:
            v.co = v.co + d.normalized() * 0.0016
me.update()
C.log("iris pushed forward", round(time.time() - t0, 1))

# ---------------------------------------------------------------- atlas
TILE_IMAGES = {
    "color": {1001: "Light_Skin_Color", 1002: "Light_Skin_Color", 1003: "Light_Skin_Color",
              1004: "Light_Skin_Color", 1005: "Sclera_Color", 1007: "Iris_Color",
              1008: "Mouth_Color"},
    "rough": {1001: "Skin_Roughness", 1002: "Skin_Roughness", 1003: "Skin_Roughness",
              1004: "Skin_Roughness", 1005: "Sclera_Height", 1007: "Iris_Roughness",
              1008: "Mouth_Roughness"},
    "height": {1001: "Skin_Height", 1002: "Skin_Height", 1003: "Skin_Height",
               1004: "Skin_Height", 1005: "Sclera_Height", 1007: "Iris_Height",
               1008: "Mouth_Height"},
}
CELL = {1001: (0, 0), 1002: (1, 0), 1003: (2, 0), 1004: (3, 0),
        1005: (0, 1), 1007: (1, 1), 1008: (2, 1)}
COLS, ROWS, TILE = 4, 2, 1024


def load_tile(base, tile, size):
    path = os.path.join(TEXDIR, f"{base}.{tile}.exr")
    if not os.path.exists(path):
        C.log("missing tile", path)
        return None
    return C.load_tile_pixels(path, size)


def build(kind, size, default):
    arr = np.zeros((ROWS * size, COLS * size, 4), dtype=np.float32)
    arr[..., 0:3] = default
    arr[..., 3] = 1.0
    for tile, base in TILE_IMAGES[kind].items():
        px = load_tile(base, tile, size)
        if px is None:
            continue
        cx, cy = CELL[tile]
        arr[cy * size:(cy + 1) * size, cx * size:(cx + 1) * size] = px
        C.log("atlas", kind, tile, base, round(time.time() - t0, 1))
    return arr


color_atlas = build("color", TILE, 0.6)
rough_atlas = build("rough", TILE, 0.6)
height_atlas = build("height", TILE, 0.5)
normal_atlas = C.height_to_normal(height_atlas, strength=3.0)

# neutralise the LUT leaf: pull saturation down, lift value slightly
rgb = color_atlas[..., 0:3]
lum = (rgb * np.array([0.2126, 0.7152, 0.0722])).sum(axis=-1, keepdims=True)
rgb = (rgb * 0.45 + lum * 0.55) * 0.98
color_atlas[..., 0:3] = rgb

img_color = C.atlas_to_image(color_atlas, "InvOne_ColorAtlas", os.path.join(TEXOUT, "invone_color.png"))
img_rough = C.atlas_to_image(rough_atlas, "InvOne_RoughAtlas", os.path.join(TEXOUT, "invone_rough.png"), non_color=True)
img_normal = C.normal_image_from_array(normal_atlas, "InvOne_NormalAtlas", os.path.join(TEXOUT, "invone_normal.png"))
C.log("atlases written", round(time.time() - t0, 1))

# ---------------------------------------------------------------- UV remap
# Blender sheen exports as KHR_materials_sheen, which reads as white fuzz on hair
# cards in three.js; drop it for a clean PBR result.
for mat in bpy.data.materials:
    if mat.use_nodes and "Principled BSDF" in mat.node_tree.nodes:
        bsdf = mat.node_tree.nodes["Principled BSDF"]
        if "Sheen Weight" in bsdf.inputs:
            bsdf.inputs["Sheen Weight"].default_value = 0.0
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = 0.0

uv = body.data.uv_layers.active
arr = np.empty(len(uv.data) * 2, dtype=np.float32)
uv.data.foreach_get("uv", arr)
arr = arr.reshape(-1, 2)
new = np.empty_like(arr)
for i, (u, v) in enumerate(arr):
    tu, tv = math.floor(u), math.floor(v)
    tile = 1001 + tu + 10 * tv
    cx, cy = CELL.get(tile, (0, 0))
    fu, fv = u - tu, v - tv
    new[i, 0] = (cx + 0.004 + fu * 0.992) / COLS
    new[i, 1] = (cy + 0.004 + fv * 0.992) / ROWS
uv.data.foreach_set("uv", new.reshape(-1))
body.data.update()
C.log("uv remapped", round(time.time() - t0, 1))

# strip redundant UV sets / colour attributes (CharMorph imports several;
# they blow up the vertex format and break shader linking in three.js)
def strip_attributes(ob):
    me = ob.data
    keep = me.uv_layers.active
    for layer in list(me.uv_layers):
        if layer != keep:
            me.uv_layers.remove(layer)
    for attr in list(me.color_attributes):
        me.color_attributes.remove(attr)
    if keep:
        me.uv_layers.active = keep


for ob in bpy.data.objects:
    if ob.type == "MESH":
        strip_attributes(ob)
body.data.name = "InvOne_Body"
body.name = "InvOne_Body"
C.log("attributes stripped", round(time.time() - t0, 1))

# apply everything except the armature so shape keys survive the exporter
for ob in bpy.data.objects:
    if ob.type != "MESH" or not ob.modifiers:
        continue
    C.set_active(ob)
    for mod in list(ob.modifiers):
        if mod.type == "ARMATURE":
            continue
        try:
            bpy.ops.object.modifier_apply(modifier=mod.name)
        except Exception as exc:
            C.log("modifier apply failed", ob.name, mod.name, exc)
C.log("modifiers applied", round(time.time() - t0, 1))


def pbr(name, rough, metallic=0.0, base=(1, 1, 1, 1), sss=0.0, use_tex=True):
    mat, nt, bsdf = C._principled(name)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Base Color"].default_value = base
    if sss and "Subsurface Weight" in bsdf.inputs:
        bsdf.inputs["Subsurface Weight"].default_value = sss
        bsdf.inputs["Subsurface Radius"].default_value = (0.06, 0.025, 0.012)
    if use_tex:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img_color
        tex.location = (-700, 300)
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        rt = nt.nodes.new("ShaderNodeTexImage")
        rt.image = img_rough
        rt.image.colorspace_settings.name = "Non-Color"
        rt.location = (-700, 0)
        nt.links.new(rt.outputs["Color"], bsdf.inputs["Roughness"])
        nt_img = nt.nodes.new("ShaderNodeTexImage")
        nt_img.image = img_normal
        nt_img.image.colorspace_settings.name = "Non-Color"
        nt_img.location = (-700, -300)
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.location = (-380, -300)
        nm.inputs["Strength"].default_value = 1.2
        nt.links.new(nt_img.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


mats = {
    "UDIM.Skin": pbr("VP_Skin", 0.58, sss=0.02),
    "Iris": pbr("VP_Iris", 0.25),
    "Sclera_Cornea": pbr("VP_Sclera", 0.18),
    "Mouth": pbr("VP_Mouth", 0.4),
    "Tearline": pbr("VP_Tearline", 0.1),
}
for i, slot in enumerate(body.data.materials):
    if slot and slot.name in mats:
        body.data.materials[i] = mats[slot.name]
    elif slot and slot.name == "Pupil":
        body.data.materials[i] = C.make_pbr("VP_Pupil", (0.006, 0.005, 0.004, 1), 0.2)
C.log("body materials", [m.name if m else None for m in body.data.materials])

# ---------------------------------------------------------------- animations
bpy.context.view_layer.objects.active = rig
C.set_active(rig)
rig.animation_data_create()


def key_pose(action_name, frames, bones):
    action = bpy.data.actions.new(action_name)
    rig.animation_data.action = action
    for pb in rig.pose.bones:
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)
    for frame, pose in frames:
        scene.frame_set(frame)
        for bone_name, vals in pose.items():
            pb = rig.pose.bones.get(bone_name)
            if not pb:
                continue
            rot = vals.get("rot")
            if rot:
                pb.rotation_euler = [math.radians(a) for a in rot]
            loc = vals.get("loc")
            if loc:
                pb.location = loc
        for pb in rig.pose.bones:
            pb.keyframe_insert("rotation_euler", frame=frame)
            pb.keyframe_insert("location", frame=frame)
    action.use_fake_user = True
    return action


idle_frames = [
    (1, {"mixamorig:Hips": {"loc": (0, 0, 0)}, "mixamorig:Spine1": {"rot": (0, 0, 0)},
         "mixamorig:Head": {"rot": (0, 0, 0)}, "mixamorig:LeftArm": {"rot": (0, 0, 0)},
         "mixamorig:RightArm": {"rot": (0, 0, 0)}}),
    (60, {"mixamorig:Hips": {"loc": (0, -0.004, 0)}, "mixamorig:Spine1": {"rot": (1.2, 0, 0)},
          "mixamorig:Head": {"rot": (-1.0, 3.0, 0)}, "mixamorig:LeftArm": {"rot": (1.5, 0, 0)},
          "mixamorig:RightArm": {"rot": (-1.0, 0, 0)}}),
    (120, {"mixamorig:Hips": {"loc": (0, 0, 0)}, "mixamorig:Spine1": {"rot": (0, 0, 0)},
           "mixamorig:Head": {"rot": (0, 0, 0)}, "mixamorig:LeftArm": {"rot": (0, 0, 0)},
           "mixamorig:RightArm": {"rot": (0, 0, 0)}}),
]
idle = key_pose("Idle", idle_frames, [])

walk_frames = [
    (1, {"mixamorig:LeftUpLeg": {"rot": (22, 0, 0)}, "mixamorig:RightUpLeg": {"rot": (-18, 0, 0)},
         "mixamorig:LeftLeg": {"rot": (-8, 0, 0)}, "mixamorig:RightLeg": {"rot": (26, 0, 0)},
         "mixamorig:LeftArm": {"rot": (-16, 0, 0)}, "mixamorig:RightArm": {"rot": (16, 0, 0)},
         "mixamorig:Hips": {"loc": (0, 0, -0.01)}}),
    (10, {"mixamorig:LeftUpLeg": {"rot": (0, 0, 0)}, "mixamorig:RightUpLeg": {"rot": (0, 0, 0)},
          "mixamorig:LeftLeg": {"rot": (12, 0, 0)}, "mixamorig:RightLeg": {"rot": (2, 0, 0)},
          "mixamorig:LeftArm": {"rot": (0, 0, 0)}, "mixamorig:RightArm": {"rot": (0, 0, 0)},
          "mixamorig:Hips": {"loc": (0, 0, 0.008)}}),
    (19, {"mixamorig:LeftUpLeg": {"rot": (-18, 0, 0)}, "mixamorig:RightUpLeg": {"rot": (22, 0, 0)},
          "mixamorig:LeftLeg": {"rot": (26, 0, 0)}, "mixamorig:RightLeg": {"rot": (-8, 0, 0)},
          "mixamorig:LeftArm": {"rot": (16, 0, 0)}, "mixamorig:RightArm": {"rot": (-16, 0, 0)},
          "mixamorig:Hips": {"loc": (0, 0, -0.01)}}),
    (28, {"mixamorig:LeftUpLeg": {"rot": (0, 0, 0)}, "mixamorig:RightUpLeg": {"rot": (0, 0, 0)},
          "mixamorig:LeftLeg": {"rot": (2, 0, 0)}, "mixamorig:RightLeg": {"rot": (12, 0, 0)},
          "mixamorig:LeftArm": {"rot": (0, 0, 0)}, "mixamorig:RightArm": {"rot": (0, 0, 0)},
          "mixamorig:Hips": {"loc": (0, 0, 0.008)}}),
    (37, {"mixamorig:LeftUpLeg": {"rot": (22, 0, 0)}, "mixamorig:RightUpLeg": {"rot": (-18, 0, 0)},
          "mixamorig:LeftLeg": {"rot": (-8, 0, 0)}, "mixamorig:RightLeg": {"rot": (26, 0, 0)},
          "mixamorig:LeftArm": {"rot": (-16, 0, 0)}, "mixamorig:RightArm": {"rot": (16, 0, 0)},
          "mixamorig:Hips": {"loc": (0, 0, -0.01)}}),
]
walk = key_pose("Walk", walk_frames, [])

rig.animation_data.action = idle
scene.frame_set(1)
C.log("actions", [a.name for a in bpy.data.actions])

# ---------------------------------------------------------------- export
for name in ("Floor", "Cam", "Key", "Fill", "Rim"):
    ob = bpy.data.objects.get(name)
    if ob:
        bpy.data.objects.remove(ob, do_unlink=True)

bpy.ops.object.select_all(action='DESELECT')
for ob in bpy.data.objects:
    if ob.type in ("MESH", "ARMATURE") and ob.name != "Floor":
        ob.select_set(True)
bpy.context.view_layer.objects.active = rig

GLB = os.path.join(ROOT, "public", "models", "invone_charmorph", "InvOne_Character.glb")
bpy.ops.export_scene.gltf(
    filepath=GLB,
    export_format='GLB',
    use_selection=True,
    export_apply=False,
    export_yup=True,
    export_animations=True,
    export_animation_mode='ACTIONS',
    export_bake_animation=False,
    export_morph=True,
    export_morph_normal=False,
    export_skins=True,
    export_image_format='JPEG',
    export_jpeg_quality=88,
    export_texcoords=True,
    export_normals=True,
    export_tangents=False,
    export_cameras=False,
    export_lights=False,
)
C.log("GLB", GLB, round(os.path.getsize(GLB) / 1e6, 2), "MB", round(time.time() - t0, 1))

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "InvOne_Export.blend"))
C.log("saved export blend")
