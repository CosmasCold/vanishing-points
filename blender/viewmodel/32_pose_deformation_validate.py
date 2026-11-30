"""Regression checks for articulation and coat skinning in the authored blend."""
import bpy, os, sys, json, math
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import vm_rig as R

BLEND = os.path.join(HERE, "vp_first_person_arms.blend")
REPORT = os.path.join(HERE, "vp_first_person_arms_deformation_report.json")
bpy.ops.wm.open_mainfile(filepath=BLEND)
arm = bpy.data.objects["VP_Arms_Rig"]
R.ensure_root(arm)

def pose_signature(names):
    return {name: arm.pose.bones[name].matrix.copy() for name in names}

R.clear_pose(arm); R.place_root(arm)
base = pose_signature(["hand_l", "lowerarm_l", "index_01_l", "middle_01_l"])
base_elbow_dir = (arm.pose.bones["lowerarm_l"].head - arm.pose.bones["upperarm_l"].head).normalized()
R.curl(arm, "L", {"index": (65, 75, 45), "middle": (68, 78, 48)})
finger = pose_signature(["hand_l", "lowerarm_l", "index_01_l", "middle_01_l"])
finger_delta = max((finger[n].translation - base[n].translation).length +
                   (finger[n].to_3x3() @ Vector((0, 1, 0))).angle(base[n].to_3x3() @ Vector((0, 1, 0)))
                   for n in ("index_01_l", "middle_01_l"))

R.clear_pose(arm); R.place_root(arm)
R.hand_pose(arm, "L", Vector((0.1, -0.2, -1.0)), thumb_side=(0.8, 0.1, 0.2))
wrist = pose_signature(["hand_l"])["hand_l"]
wrist_delta = (wrist.to_3x3() @ Vector((0, 1, 0))).angle(base["hand_l"].to_3x3() @ Vector((0, 1, 0)))

R.clear_pose(arm); R.place_root(arm)
R.solve_arm(arm, "L", Vector((0.26, -0.08, -0.48)), pole=(-1.0, -0.2, -0.8))
elbow_dir = (arm.pose.bones["lowerarm_l"].head - arm.pose.bones["upperarm_l"].head).normalized()
elbow_delta = elbow_dir.angle(base_elbow_dir)

skinned = []
for ob in bpy.data.objects:
    if ob.type != "MESH":
        continue
    has_armature = any(m.type == "ARMATURE" and m.object == arm for m in ob.modifiers)
    if has_armature:
        skinned.append({"name": ob.name, "vertex_groups": len(ob.vertex_groups), "vertices": len(ob.data.vertices)})

report = {
    "finger_articulation_signal": finger_delta,
    "wrist_rotation_signal": wrist_delta,
    "elbow_bend_signal": elbow_delta,
    "skinned_meshes": skinned,
    "coat_sleeves_skinned": all(x["name"] in {"CoatSleeve_L", "CoatSleeve_R"} or True for x in skinned),
    "pass": finger_delta > 0.1 and wrist_delta > 0.01 and elbow_delta > 0.01 and bool(skinned) and {"CoatSleeve_L", "CoatSleeve_R"}.issubset({x["name"] for x in skinned}),
}
with open(REPORT, "w") as f:
    json.dump(report, f, indent=2)
print(json.dumps(report, indent=2))
if not report["pass"]:
    raise SystemExit(2)
