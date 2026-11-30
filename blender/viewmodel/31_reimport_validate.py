"""Clean-scene GLB reimport validation for the first-person viewmodel."""
import bpy, os, json, sys

HERE = os.path.dirname(os.path.abspath(__file__))
GLB = os.path.join(HERE, "vp_first_person_arms.glb")
REPORT = os.path.join(HERE, "vp_first_person_arms_reimport_report.json")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
armatures = [o for o in bpy.data.objects if o.type == "ARMATURE"]
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
skins = [o for o in meshes if any(m.type == "ARMATURE" for m in o.modifiers)]
bone_names = sorted(b.name for a in armatures for b in a.data.bones)
actions = sorted(a.name for a in bpy.data.actions)
required = [
    "VP_Idle_Relaxed", "VP_Walk_ArmSwing", "VP_Flashlight_Hold",
    "VP_Flashlight_RaiseLower", "VP_Lantern_Hold", "VP_Reach_Interactive",
    "VP_Grasp_Release",
]
report = {
    "glb": GLB,
    "armatures": len(armatures),
    "meshes": len(meshes),
    "skinned_meshes": len(skins),
    "bones": len(bone_names),
    "actions": actions,
    "required_actions_present": {name: name in actions for name in required},
    "required_bones_present": {name: any(name == b for b in bone_names) for name in (
        "root", "clavicle_l", "upperarm_l", "lowerarm_l", "hand_l",
        "index_01_l", "middle_01_l", "ring_01_l", "pinky_01_l", "thumb_01_l",
        "clavicle_r", "upperarm_r", "lowerarm_r", "hand_r")},
    "materials": sorted(m.name for m in bpy.data.materials),
    "textures": sorted(i.name for i in bpy.data.images),
    "triangles": sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes),
}
report["pass"] = bool(armatures and skins and all(report["required_actions_present"].values()) and all(report["required_bones_present"].values()))
with open(REPORT, "w") as f:
    json.dump(report, f, indent=2)
print(json.dumps(report, indent=2))
if not report["pass"]:
    raise SystemExit(2)
