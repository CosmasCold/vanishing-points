"""Extract both hands (+ wrist stubs) and the arm bone chain from the MetaHuman FBX.

The coat sleeve will cover everything proximal to the cuff, so only the hand and
a short forearm stub are kept. Weights and the professional hand skeleton are
preserved untouched.
"""
import bpy, os, sys, json, math
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V

V.clear_scene()
src = os.path.join(V.ROOT, "public", "models", "invone_fbx", "InvOne_FullBody.fbx")
bpy.ops.import_scene.fbx(filepath=src)
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
body = next(o for o in bpy.data.objects if o.type == "MESH")

# FBX is in centimetres, Z-up. Scale mesh + bones together to metres.
V.normalize_units(arm, body)
bpy.context.view_layer.update()

bones = arm.data.bones
wrist_l = bones["hand_l"].head_local.copy()
wrist_r = bones["hand_r"].head_local.copy()
elbow_l = bones["lowerarm_l"].head_local.copy()
elbow_r = bones["lowerarm_r"].head_local.copy()
V.log("wrist_l", list(wrist_l), "elbow_l", list(elbow_l))

# Cut plane: 12 cm proximal of the wrist along the forearm axis.
axis_l = (wrist_l - elbow_l).normalized()
axis_r = (wrist_r - elbow_r).normalized()
cut_l = wrist_l - axis_l * 0.12
cut_r = wrist_r - axis_r * 0.12

groups = {g.index: g.name for g in body.vertex_groups}
hand_prefixes = ("hand_", "thumb_", "index_", "middle_", "ring_", "pinky_")

keep_l, keep_r = set(), set()
for v in body.data.vertices:
    weights_l = 0.0
    weights_r = 0.0
    for g in v.groups:
        name = groups.get(g.group, "")
        if name.startswith(hand_prefixes):
            if name.endswith("_l"):
                weights_l += g.weight
            elif name.endswith("_r"):
                weights_r += g.weight
    co = v.co
    # Hand if driven by hand/finger bones, or inside a small wrist stub that the
    # coat cuff will hide. A global half-space test would swallow the legs.
    near_l = (co - wrist_l).length < 0.022
    near_r = (co - wrist_r).length < 0.022
    if weights_l > 0.25 or near_l:
        keep_l.add(v.index)
    if weights_r > 0.25 or near_r:
        keep_r.add(v.index)

V.log("hand verts L/R", len(keep_l), len(keep_r))

import math
import bmesh


def extract(src_obj, indices, name):
    new = src_obj.copy()
    new.data = src_obj.data.copy()
    new.name = name
    new.data.name = name
    bpy.context.scene.collection.objects.link(new)
    bm = bmesh.new()
    bm.from_mesh(new.data)
    bm.verts.ensure_lookup_table()
    doomed = [v for v in bm.verts if v.index not in indices]
    bmesh.ops.delete(bm, geom=doomed, context="VERTS")
    bm.to_mesh(new.data)
    bm.free()
    new.data.update()
    # The cap vertex is new: give it the weights of its nearest skinned neighbour
    # so it deforms with the wrist instead of staying behind at rest.
    from mathutils import kdtree
    weighted = [v for v in new.data.vertices if len(v.groups)]
    if weighted:
        kd = kdtree.KDTree(len(weighted))
        for i, v in enumerate(weighted):
            kd.insert(v.co, i)
        kd.balance()
        for v in new.data.vertices:
            if len(v.groups):
                continue
            co, idx, dist = kd.find(v.co)
            for g in weighted[idx].groups:
                new.vertex_groups[g.group].add([v.index], g.weight, "REPLACE")
            V.log("weighted cap vert", name, round(dist, 4))
    return new


extract(body, keep_r, "Hand_R")
extract(body, keep_l, "Hand_L")

hands = [o for o in bpy.data.objects if o.type == "MESH" and o.name in ("Hand_L", "Hand_R")]
V.log("separated", [(o.name, len(o.data.vertices)) for o in hands])
# The original body (remainder) is no longer needed.
bpy.data.objects.remove(body, do_unlink=True)

# Prune the skeleton to the arm chains: clavicle -> upperarm -> lowerarm -> hand -> fingers.
keep_roots = ["clavicle_l", "upperarm_l", "lowerarm_l", "hand_l",
              "clavicle_r", "upperarm_r", "lowerarm_r", "hand_r"]
keep_bones = set()
for name in keep_roots:
    b = bones[name]
    keep_bones.add(b.name)
    for child in b.children_recursive:
        keep_bones.add(child.name)

bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
for eb in list(arm.data.edit_bones):
    if eb.name not in keep_bones:
        arm.data.edit_bones.remove(eb)
bpy.ops.object.mode_set(mode="OBJECT")
V.log("bones kept", len(arm.data.bones))

# Rename hands by side and reparent the armature under a clean root.
hands_sorted = sorted(hands, key=lambda o: sum((o.matrix_world @ v.co).x for v in o.data.vertices))
for o in hands:
    side = "_r" if sum((o.matrix_world @ v.co).x for v in o.data.vertices) < 0 else "_l"
    o.name = "Hand" + side.upper()
    o.data.name = o.name
    for m in o.modifiers:
        if m.type == "ARMATURE":
            m.object = arm

arm.name = "VP_Arms_Rig"
arm.data.name = "VP_Arms_Rig"

# Remove dangling vertex groups that no longer have bones.
valid = {b.name for b in arm.data.bones}
for o in hands:
    for g in list(o.vertex_groups):
        if g.name not in valid:
            o.vertex_groups.remove(g)

report = {
    "bones": len(arm.data.bones),
    "hands": {o.name: V.mesh_stats(o) for o in hands},
    "bone_names": sorted(b.name for b in arm.data.bones),
}
V.save_json(os.path.join(V.VM_DIR, "03_extract.json"), report)
V.log(json.dumps({k: v for k, v in report.items() if k != "bone_names"}))

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(V.VM_DIR, "03_hands.blend"))
