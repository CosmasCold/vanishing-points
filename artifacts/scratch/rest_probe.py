"""Prints rest-space facts needed to design the retarget (world matrices, key bones)."""
import os, sys, json
import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))

def import_char():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "reality_scan_3d_male_character.glb"))
    arm = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
    return arm

def report(arm, names):
    out = {}
    for n in names:
        b = arm.data.bones.get(n)
        if not b:
            out[n] = None
            continue
        m = arm.matrix_world @ b.matrix_local
        out[n] = {
            "head": [round(v, 4) for v in (arm.matrix_world @ b.head_local)],
            "world_rot": [[round(v, 4) for v in row] for row in m.to_3x3()],
        }
    return out

arm = import_char()
print("CHAR_ARM_WORLD", [[round(v,4) for v in row] for row in arm.matrix_world])
print("CHAR_KEY", json.dumps(report(arm, [
    "CC_Base_Hip_02", "CC_Base_Pelvis_03", "CC_Base_Waist_033", "CC_Base_Spine01_034",
    "CC_Base_Spine02_035", "CC_Base_NeckTwist01_036", "CC_Base_Head_038",
    "CC_Base_L_Clavicle_049", "CC_Base_L_Upperarm_050", "CC_Base_L_Forearm_051",
    "CC_Base_L_Hand_055", "CC_Base_L_Thigh_04", "CC_Base_L_Calf_05", "CC_Base_L_Foot_06",
    "CC_Base_L_ToeBase_08", "CC_Base_R_Upperarm_078",
]), default=str))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=os.path.join(ROOT, "animations", "mixamo", "Idle.fbx"))
sarm = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
print("MIX_ARM_WORLD", [[round(v,4) for v in row] for row in sarm.matrix_world])
print("MIX_ARM_SCALE", [round(v,4) for v in sarm.scale], "loc", [round(v,4) for v in sarm.location])
print("MIX_KEY", json.dumps(report(sarm, [
    "mixamorig:Hips", "mixamorig:Spine", "mixamorig:Spine1", "mixamorig:Spine2",
    "mixamorig:Neck", "mixamorig:Head", "mixamorig:LeftShoulder", "mixamorig:LeftArm",
    "mixamorig:LeftForeArm", "mixamorig:LeftHand", "mixamorig:LeftUpLeg",
    "mixamorig:LeftLeg", "mixamorig:LeftFoot", "mixamorig:LeftToeBase",
    "mixamorig:RightArm",
]), default=str))
print("MIX_FPS", bpy.context.scene.render.fps, "frame", bpy.context.scene.frame_current)
a = sarm.animation_data.action if sarm.animation_data else None
print("MIX_ACTION", a.name if a else None, list(a.frame_range) if a else None)
print("MIX_ACTION_SLOTS", [s.identifier for s in getattr(a, "slots", [])] if a else None)
print("MIX_ACTION_SLOT_ASSIGNED", getattr(sarm.animation_data, "action_slot", None))
