"""Retarget the Mixamo clips onto the scanned investigator's CC_Base rig.

Headless Blender:
  blender --background --factory-startup --python scripts/retarget_cc_character.py
  blender --background --factory-startup --python scripts/retarget_cc_character.py -- --only Idle Walking --no-export

The character GLB is imported once and never re-rigged. Each Mixamo FBX is
imported into a scratch scene collection, sampled on its own timeline, baked
onto the existing CC_Base skeleton, stored as an NLA track, and deleted. The
original hierarchy, skin, materials, textures and the 0.01 armature scale are
left in place and exported with the main GLB.
"""

import json
import math
import os
import re
import sys
import time
import traceback

import bpy
from mathutils import Matrix, Quaternion, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
CHARACTER_GLB = os.path.join(ROOT, "reality_scan_3d_male_character.glb")
MIXAMO_DIR = os.path.join(ROOT, "animations", "mixamo")
OUTPUT_GLB = os.path.join(ROOT, "public", "models", "male_character_animated.glb")
REPORT_JSON = os.path.join(ROOT, "artifacts", "reports", "retarget_report.json")
BONE_MAP_JSON = os.path.join(ROOT, "artifacts", "reports", "bone_mapping.json")

# Explicit humanoid mapping. Destination keys are the CC_Base bone names with
# the "CC_Base_" prefix and trailing numeric suffix removed. Controlled prefix
# matching is used only to resolve the numeric suffixes, never to guess sides.
MIXAMO_TO_CC = {
    "Hips": "Hip",
    "Spine": "Waist",
    "Spine1": "Spine01",
    "Spine2": "Spine02",
    "Neck": "NeckTwist01",
    "Head": "Head",
}

for side, cc_side in (("Left", "L"), ("Right", "R")):
    MIXAMO_TO_CC.update({
        f"{side}Shoulder": f"{cc_side}_Clavicle",
        f"{side}Arm": f"{cc_side}_Upperarm",
        f"{side}ForeArm": f"{cc_side}_Forearm",
        f"{side}Hand": f"{cc_side}_Hand",
        f"{side}UpLeg": f"{cc_side}_Thigh",
        f"{side}Leg": f"{cc_side}_Calf",
        f"{side}Foot": f"{cc_side}_Foot",
        f"{side}ToeBase": f"{cc_side}_ToeBase",
    })
    for finger, cc_finger in (
        ("Thumb", "Thumb"),
        ("Index", "Index"),
        ("Middle", "Mid"),
        ("Ring", "Ring"),
        ("Pinky", "Pinky"),
    ):
        for joint in (1, 2, 3):
            MIXAMO_TO_CC[f"{side}Hand{finger}{joint}"] = f"{cc_side}_{cc_finger}{joint}"

# Destination-only bones that are intentionally left at rest. Twist, share and
# toe-helper bones inherit their parent's motion; they do not need keys.
DEST_INTENTIONALLY_UNMAPPED = (
    "Pelvis_03",
    "Spine01Twist",
    "NeckTwist02",
    "HeadTop",
    "UpperarmTwist01",
    "UpperarmTwist02",
    "ForearmTwist01",
    "ForearmTwist02",
    "ThighTwist01",
    "ThighTwist02",
    "CalfTwist01",
    "CalfTwist02",
    "ChestTwist",
    "RibsTwist",
    "Breast",
    "ElbowShareBone",
    "KneeShareBone",
    "ToeBaseShareBone",
    "FacialBone",
    "JawRoot",
    "Tongue01",
    "Tongue02",
    "Tongue03",
    "Teeth01",
    "Teeth02",
    "UpperJaw",
    "Eye",
)

NUMERIC_SUFFIX = re.compile(r"_\d+$")

# The Mixamo source is authored in a T-pose and the scanned character rests in a
# relaxed A-pose. Copying the source's absolute world rotation therefore swings
# the already-lowered CC arms past the body. Spine bones keep their rest tilt
# and copy the source's rotation delta; limbs copy the source's bone direction
# with a shortest-arc swing from their own rest direction, which preserves the
# character's shoulder and hip alignment.
SPINE_BONES = {"Hips", "Spine", "Spine1", "Spine2", "Neck", "Head"}
LOCAL_UP = Vector((0.0, 1.0, 0.0))


def canonical(name):
    name = name.split(":")[-1]
    if name.startswith("CC_Base_"):
        name = name[len("CC_Base_"):]
    return NUMERIC_SUFFIX.sub("", name)


def clip_name_from_file(filename):
    base = filename[:-4]
    variant = re.search(r"\s*\((\d+)\)$", base)
    if variant:
        base = base[: variant.start()] + f"V{int(variant.group(1)) + 1}"
    parts = [p for p in re.split(r"[^A-Za-z0-9]+", base) if p]
    return "".join(p[0].upper() + p[1:] for p in parts)


def iter_action_fcurves(action):
    """Blender 4.4+ slotted actions store curves in layer/strip channelbags."""
    layers = getattr(action, "layers", None)
    if layers:
        for layer in layers:
            for strip in layer.strips:
                for channelbag in getattr(strip, "channelbags", []):
                    for fcurve in channelbag.fcurves:
                        yield fcurve
        return
    for fcurve in getattr(action, "fcurves", []):  # pragma: no cover - older API
        yield fcurve


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load_character():
    reset_scene()
    # Keep the glTF node rest transforms. The imported bind-pose guess moves the
    # hip joint root to the floor, which turns every hip rotation into a lever
    # around the ground instead of the pelvis.
    bpy.ops.import_scene.gltf(filepath=CHARACTER_GLB, guess_original_bind_pose=False)
    bpy.context.view_layer.update()

    armatures = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    cc = next((a for a in armatures if any(b.name.startswith("CC_Base_") for b in a.data.bones)), None)
    if cc is None:
        raise RuntimeError("CC_Base armature not found in the character GLB")

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    # The embedded icosphere is a scan landmark, not part of the body.
    body_meshes = [m for m in meshes if m.name != "Icosphere"]
    return cc, body_meshes


def capture_rest_pose(arm):
    """Rest pose in armature space, taken from the evaluated pose bones.

    The GLB stores an inverse bind pose that differs from the raw node rest pose
    for some CC bones, so bone.matrix_local is not a reliable rest reference.
    """
    animation = arm.animation_data
    action = animation.action if animation else None
    slot = animation.action_slot if animation else None
    if animation:
        animation.action = None
    bpy.context.view_layer.update()
    rest = {canonical(pb.name): pb.matrix.copy() for pb in arm.pose.bones}
    if animation:
        animation.action = action
        if action is not None and slot is not None:
            animation.action_slot = slot
        bpy.context.view_layer.update()
    return rest


def build_destination_map(cc):
    by_canonical = {}
    for bone in cc.data.bones:
        key = canonical(bone.name)
        if key in by_canonical:
            raise RuntimeError(f"Ambiguous CC bone canonical name: {key}")
        by_canonical[key] = bone.name

    mapping = {}
    missing = []
    for source, target in MIXAMO_TO_CC.items():
        if target in by_canonical:
            mapping[source] = by_canonical[target]
        else:
            missing.append({"source_bone": source, "expected_canonical": target})
    if missing:
        raise RuntimeError(f"Destination bones missing for mapping: {missing}")

    mapped_dest = set(mapping.values())
    intentionally = []
    for bone in cc.data.bones:
        if bone.name in mapped_dest:
            continue
        key = canonical(bone.name)
        if any(key.startswith(prefix) or key.endswith(prefix) for prefix in DEST_INTENTIONALLY_UNMAPPED):
            intentionally.append(bone.name)
    return mapping, missing, intentionally


def import_mixamo(path):
    before_objects = set(bpy.data.objects)
    before_actions = set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=path)
    bpy.context.view_layer.update()
    new_objects = [o for o in bpy.data.objects if o not in before_objects]
    new_actions = [a for a in bpy.data.actions if a not in before_actions]
    arm = next((o for o in new_objects if o.type == "ARMATURE"), None)
    if arm is None:
        raise RuntimeError("Mixamo import produced no armature")
    return arm, new_objects, new_actions


def source_action(arm):
    if arm.animation_data and arm.animation_data.action:
        return arm.animation_data.action
    for track in (arm.animation_data.nla_tracks if arm.animation_data else []):
        for strip in track.strips:
            if strip.action:
                return strip.action
    return None


def bake_clip(dest_arm, dest_rest, bone_map, src_arm, src_rest, action, clip_name):
    scene = bpy.context.scene
    start, end = (int(round(v)) for v in action.frame_range)
    if end <= start:
        raise RuntimeError(f"Empty action range for {clip_name}")

    # The source armature is unposed at rest; the action supplies every frame.
    animation = src_arm.animation_data
    animation.action = action
    if getattr(action, "slots", None):
        slot = next((s for s in action.slots if s.identifier.startswith("OB")), action.slots[0])
        animation.action_slot = slot
    scene.frame_start = start
    scene.frame_end = end

    dest_arm.animation_data_create()
    baked = bpy.data.actions.new(clip_name)
    baked.use_fake_user = True
    dest_arm.animation_data.action = baked
    dest_arm.animation_data.action_slot = None

    # Destination hierarchy order and rest rotations in world space.
    matrix_world = dest_arm.matrix_world.copy()
    bones = []
    for pb in dest_arm.pose.bones:
        bones.append(pb)
    order = []
    by_name = {pb.name: pb for pb in bones}
    for pb in bones:
        chain = []
        node = pb
        while node is not None:
            chain.append(node)
            node = node.parent
        for node in reversed(chain):
            if node not in order:
                order.append(node)

    rest_world = {}
    for pb in order:
        rest_world[pb.name] = (matrix_world @ dest_rest[canonical(pb.name)]).to_quaternion()
    # Rest offsets are only needed for the hip root translation.
    hip_src = "Hips"
    hip_dst = bone_map["Hips"]
    hip_rest_world_pos = (src_arm.matrix_world @ src_rest[hip_src].translation)
    hip_dest_rest_world_pos = (matrix_world @ dest_rest[canonical(hip_dst)].translation)
    ratio = hip_dest_rest_world_pos.z / hip_rest_world_pos.z
    ratio = max(0.9, min(1.1, ratio))

    mapped = {source: dest for source, dest in bone_map.items()}
    previous_quats = {}
    src_world = src_arm.matrix_world
    src_pose = src_arm.pose.bones
    src_actual = {canonical(b.name): b.name for b in src_arm.data.bones}
    hip_source_actual = src_actual.get(hip_src)
    if hip_source_actual is None:
        raise RuntimeError("Mixamo source has no Hips bone")

    for frame in range(start, end + 1):
        scene.frame_set(frame)

        deltas = {}
        for source, dest_name in mapped.items():
            actual = src_actual.get(source)
            pose_bone = src_pose.get(actual) if actual else None
            rest = src_rest.get(source)
            if pose_bone is None or rest is None:
                continue
            pose = src_world @ pose_bone.matrix
            rest_world_quat = (src_world @ rest).to_quaternion()
            pose_quat = pose.to_quaternion()
            if source in SPINE_BONES:
                deltas[dest_name] = pose_quat @ rest_world_quat.inverted()
            else:
                deltas[dest_name] = (pose_quat @ LOCAL_UP,)

        pose_world = {}
        for pb in order:
            parent_quat = pose_world[pb.parent.name] if pb.parent else Quaternion()
            parent_rest = rest_world[pb.parent.name] if pb.parent else Quaternion()
            rest_quat = rest_world[pb.name]
            rest_relative = parent_rest.inverted() @ rest_quat

            if pb.name == hip_dst:
                source_pose_pos = src_world @ src_pose[hip_source_actual].matrix.translation
                desired_pos = hip_dest_rest_world_pos + (source_pose_pos - hip_rest_world_pos) * ratio
                desired_rot = deltas.get(hip_dst, Quaternion()) @ rest_quat
                basis_rot = (parent_quat @ rest_relative).inverted() @ desired_rot
                basis_arm = dest_rest[canonical(pb.name)].inverted()
                desired_arm = Matrix.Translation(matrix_world.inverted() @ desired_pos) @ (
                    matrix_world.to_quaternion().inverted().to_matrix().to_4x4()
                    @ desired_rot.to_matrix().to_4x4()
                )
                basis = basis_arm @ desired_arm
                pb.rotation_mode = "QUATERNION"
                pb.location = basis.to_translation()
                quat = basis.to_quaternion()
            else:
                if pb.name in deltas:
                    value = deltas[pb.name]
                    if isinstance(value, tuple):
                        source_dir = value[0]
                        dest_dir = rest_quat @ LOCAL_UP
                        swing = dest_dir.rotation_difference(source_dir)
                        desired_rot = swing @ rest_quat
                    else:
                        desired_rot = value @ rest_quat
                    quat = (parent_quat @ rest_relative).inverted() @ desired_rot
                else:
                    quat = Quaternion()
                pb.rotation_mode = "QUATERNION"
                pb.location = (0.0, 0.0, 0.0)
                pb.scale = (1.0, 1.0, 1.0)
                if pb.name not in deltas:
                    pose_world[pb.name] = (parent_quat @ rest_relative).normalized()
                    continue

            # Keep quaternion keys on the same hemisphere so sampling never spins.
            previous = previous_quats.get(pb.name)
            if previous is not None and previous.dot(quat) < 0:
                quat = Quaternion((-quat.w, -quat.x, -quat.y, -quat.z))
            previous_quats[pb.name] = quat.copy()
            pb.rotation_quaternion = quat
            pose_world[pb.name] = (parent_quat @ rest_relative @ quat).normalized()

            if pb.name == hip_dst:
                pb.keyframe_insert("location", frame=frame, group=pb.name)
            pb.keyframe_insert("rotation_quaternion", frame=frame, group=pb.name)

    for fcurve in iter_action_fcurves(baked):
        for point in fcurve.keyframe_points:
            point.interpolation = "LINEAR"

    dest_arm.animation_data.action = None
    track = dest_arm.animation_data.nla_tracks.new()
    track.name = clip_name
    strip = track.strips.new(clip_name, start, baked)
    strip.name = clip_name
    strip.action_frame_start = start
    strip.action_frame_end = end
    strip.extrapolation = "NOTHING"
    track.mute = True

    used = sorted({canonical(d) for d in bone_map.values()})
    return {
        "frame_start": start,
        "frame_end": end,
        "frame_count": end - start + 1,
        "fps": scene.render.fps,
        "duration_seconds": round((end - start) / scene.render.fps, 4),
        "baked_bones": len(used),
        "action": baked.name,
        "track": track.name,
    }


def delete_import(objects, actions):
    for obj in objects:
        if obj.name in bpy.data.objects:
            bpy.data.objects.remove(obj, do_unlink=True)
    for action in actions:
        if action.name in bpy.data.actions and action.users == 0:
            bpy.data.actions.remove(action)
    # Remove the orphaned Mixamo mesh data, materials and embedded textures.
    bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)


def export_glb():
    bpy.ops.export_scene.gltf(
        filepath=OUTPUT_GLB,
        export_format="GLB",
        export_apply=False,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_skins=True,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_anim_slide_to_zero=True,
        export_frame_range=False,
        export_optimize_animation_size=True,
        export_force_sampling=False,
        export_def_bones=False,
        export_anim_single_armature=True,
        export_rest_position_armature=True,
        export_morph=False,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
    )


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only = []
    no_export = "--no-export" in argv
    if "--only" in argv:
        only = [a for a in argv[argv.index("--only") + 1:] if not a.startswith("--")]

    cc, body_meshes = load_character()
    dest_rest = capture_rest_pose(cc)
    bone_map, missing, intentionally = build_destination_map(cc)
    # The destination is not read back while sampling; hiding it keeps
    # frame_set from evaluating the growing baked action.
    for mesh in body_meshes:
        mesh.hide_viewport = True
    cc.hide_viewport = True

    files = sorted(f for f in os.listdir(MIXAMO_DIR) if f.lower().endswith(".fbx"))
    used_names = set()
    report = {
        "character": {
            "file": os.path.relpath(CHARACTER_GLB, ROOT),
            "armature": cc.name,
            "bones": len(cc.data.bones),
            "mesh_objects": len(body_meshes),
            "armature_scale": [round(v, 6) for v in cc.scale],
            "armature_matrix_world": [[round(v, 6) for v in row] for row in cc.matrix_world],
        },
        "bone_map": {
            "source_prefix": "mixamorig:",
            "destination_prefix": "CC_Base_",
            "mapped": [{"source": s, "destination": d} for s, d in bone_map.items()],
            "unmapped_source": [],
            "intentionally_unmapped_destination": intentionally,
        },
        "clips": [],
    }

    total = len(files)
    for index, filename in enumerate(files, 1):
        clip = clip_name_from_file(filename)
        if only and clip not in only and filename not in only:
            continue

        if clip in used_names:
            suffix = 2
            while f"{clip}{suffix}" in used_names:
                suffix += 1
            clip = f"{clip}{suffix}"
        used_names.add(clip)

        started = time.time()
        src_arm = None
        imported_objects = []
        imported_actions = []
        try:
            src_arm, imported_objects, imported_actions = import_mixamo(os.path.join(MIXAMO_DIR, filename))
            action = source_action(src_arm)
            if action is None:
                raise RuntimeError("No animation action in the FBX")
            src_rest = capture_rest_pose(src_arm)
            result = bake_clip(cc, dest_rest, bone_map, src_arm, src_rest, action, clip)

            source_bones = {canonical(b.name) for b in src_arm.data.bones}
            unmapped_source = sorted(source_bones - set(bone_map.keys()))
            result.update({
                "source_file": filename,
                "clip": clip,
                "status": "baked",
                "unmapped_source_bones": unmapped_source,
                "mapped_bones": len(bone_map),
                "seconds": round(time.time() - started, 2),
            })
            report["clips"].append(result)
            print(f"[{index}/{total}] OK {filename} -> {clip} "
                  f"{result['frame_count']}f @ {result['fps']}fps in {result['seconds']}s")
        except Exception as exc:  # keep going, but never silently
            report["clips"].append({
                "source_file": filename,
                "clip": clip,
                "status": "failed",
                "error": f"{type(exc).__name__}: {exc}",
                "traceback": traceback.format_exc(),
                "seconds": round(time.time() - started, 2),
            })
            print(f"[{index}/{total}] FAILED {filename}: {exc}")
        finally:
            if src_arm is not None:
                delete_import(imported_objects, imported_actions)

    report["bone_map"]["unmapped_source"] = sorted({
        b for c in report["clips"] if "unmapped_source_bones" in c
        for b in c["unmapped_source_bones"]
    })

    if not no_export:
        for mesh in body_meshes:
            mesh.hide_viewport = False
        cc.hide_viewport = False
        export_glb()
        report["export"] = {
            "file": os.path.relpath(OUTPUT_GLB, ROOT),
            "bytes": os.path.getsize(OUTPUT_GLB),
            "mode": "NLA_TRACKS",
            "clips_requested": len([c for c in report["clips"] if c["status"] == "baked"]),
            "failed": [c["source_file"] for c in report["clips"] if c["status"] == "failed"],
        }

    with open(REPORT_JSON, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2)

    with open(BONE_MAP_JSON, "w", encoding="utf-8") as fh:
        json.dump({
            "mapped": report["bone_map"]["mapped"],
            "intentionally_unmapped_destination": intentionally,
            "unmapped_source_union": sorted({
                b for c in report["clips"] if "unmapped_source_bones" in c
                for b in c["unmapped_source_bones"]
            }),
        }, fh, indent=2)

    baked = [c for c in report["clips"] if c["status"] == "baked"]
    print(f"RETARGET_DONE baked={len(baked)} failed={len(report['clips']) - len(baked)}")
    print("RETARGET_REPORT", REPORT_JSON)


if __name__ == "__main__":
    main()
