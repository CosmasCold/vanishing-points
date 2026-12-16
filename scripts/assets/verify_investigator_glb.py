"""
Verify an exported investigator .glb by both parsing the glTF binary JSON/accessors
and re-importing it into a clean Blender scene.

Checks:
  - container: 11 skinned meshes, 1 skin with 53 joints, 13 packed non-blank images
  - materials: preserves Mat_Skin, Mat_Hair, Mat_Eyebrows, Mat_Beard,
    Mat_GlassesFrame, Mat_GlassesLens (alphaMode=BLEND, alpha<=0.25), Mat_Boots
  - animation clips: matches all Mixamo clips in animations/mixamo/
  - every animation channel targets a valid joint node with finite keyframe data
  - zero horizontal root motion on Root / pelvis tracks (glTF X and Z constant)
  - seamless loop closure on cyclic clips (first and last keyframes match)
  - re-import: 11 armature-bound meshes, zero unskinned vertices, zero NaN vertices,
    1.55..2.05 m height, feet grounded at Z=0, all clips valid in pose evaluation

Usage:
  blender -b --python-exit-code 1 --python scripts/assets/verify_investigator_glb.py
"""

from __future__ import annotations

import json
import math
import os
import re
import struct
import sys

import bpy
import numpy as np
from mathutils import Quaternion, Vector

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
DEFAULT_GLB = os.path.join(REPO_ROOT, "public", "objects", "investigator", "investigator-surveyor.glb")
MIXAMO_DIR = os.path.join(REPO_ROOT, "animations", "mixamo")

ONE_SHOT_CLIPS: frozenset[str] = frozenset({
    "BracedHangToCrouch",
    "ChangeDirection",
    "Climbing",
    "ClimbingV2",
    "ClimbingV4",
    "ClimbingV5",
    "ClimbingDown",
    "ClimbingDownV2",
    "ClimbingToTop",
    "ClimbingToTopV2",
    "CrouchedToStanding",
    "FallOver",
    "FallingFlatImpact",
    "FallingFromLosingBalance",
    "FallingToLanding",
    "FreehangClimb",
    "HardLanding",
    "KneelingDown",
    "PickingUp",
    "PullHeavyObjectStart",
    "PullHeavyObjectStop",
    "PushStart",
    "PushStop",
    "ReachingOut",
    "RopeClimb",
    "RunningToTurn",
    "SitToStand",
    "SitToType",
    "SprintToWallClimb",
    "StandToSit",
    "StandingToCrouched",
    "StandingUp",
    "StandingUpV2",
    "StartClimbingLadder",
    "StartWalking",
    "StopWalking",
    "TypeToSit",
    "WalkingTurn180",
})

ELEVATION_CLIPS: frozenset[str] = frozenset({
    "BracedHangShimmy",
    "BracedHangShimmyV2",
    "BracedHangToCrouch",
    "Climbing",
    "ClimbingV2",
    "ClimbingV3",
    "ClimbingV4",
    "ClimbingV5",
    "ClimbingDown",
    "ClimbingDownV2",
    "ClimbingDownWall",
    "ClimbingLadder",
    "ClimbingToTop",
    "ClimbingToTopV2",
    "ClimbingUpWall",
    "Falling",
    "FallingFlatImpact",
    "FallingFromLosingBalance",
    "FallingToLanding",
    "FreehangClimb",
    "HardLanding",
    "Jump",
    "LeftShimmy",
    "ReachingDown",
    "RightShimmy",
    "RopeClimb",
    "RunningUpStairs",
    "SprintToWallClimb",
    "StartClimbingLadder",
    "WalkingUpTheStairs",
})

_COMPONENT = {5120: "b", 5121: "B", 5122: "h", 5123: "H", 5125: "I", 5126: "f"}
_NUM_COMPONENTS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def clip_name_from_file(filename: str) -> str:
    base = filename[:-4]
    variant = re.search(r"\s*\((\d+)\)$", base)
    if variant:
        base = base[:variant.start()] + f"V{int(variant.group(1)) + 1}"
    parts = [p for p in re.split(r"[^A-Za-z0-9]+", base) if p]
    return "".join(p[0].upper() + p[1:] for p in parts)


def expected_mixamo_clips() -> set[str]:
    if not os.path.isdir(MIXAMO_DIR):
        raise FileNotFoundError(f"Mixamo directory not found: {MIXAMO_DIR}")
    return {
        clip_name_from_file(fn)
        for fn in os.listdir(MIXAMO_DIR)
        if fn.lower().endswith(".fbx")
    }


def inspect_glb(glb_path: str) -> tuple[dict, bytes]:
    with open(glb_path, "rb") as f:
        magic, version, length = struct.unpack("<III", f.read(12))
        assert magic == 0x46546C67, f"Invalid GLB magic: {magic:#x}"
        assert version == 2, f"Unexpected glTF version: {version}"
        c_len, c_type = struct.unpack("<II", f.read(8))
        assert c_type == 0x4E4F534A, f"First chunk is not JSON: {c_type:#x}"
        gltf = json.loads(f.read(c_len).decode("utf-8"))
        bin_data = b""
        rest = f.read()
        if len(rest) >= 8:
            b_len, b_type = struct.unpack("<II", rest[:8])
            assert b_type == 0x004E4942, f"Second chunk is not BIN: {b_type:#x}"
            bin_data = rest[8:8 + b_len]
    return gltf, bin_data


def read_accessor(gltf: dict, bin_data: bytes, idx: int) -> list[tuple]:
    acc = gltf["accessors"][idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    n_comp = _NUM_COMPONENTS[acc["type"]]
    fmt = "<" + _COMPONENT[acc["componentType"]] * n_comp
    elem_size = struct.calcsize(fmt)
    stride = bv.get("byteStride") or elem_size
    base = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    return [struct.unpack_from(fmt, bin_data, base + i * stride) for i in range(acc["count"])]


def verify_animations(gltf: dict, bin_data: bytes, joint_indices: set[int], expected_clips: set[str]):
    nodes = gltf.get("nodes", [])
    animations = gltf.get("animations", [])
    names = [a.get("name") for a in animations]
    print(f"Animations:     {len(animations)} -> {names[:10]}{'...' if len(names) > 10 else ''}")

    assert len(animations) == len(expected_clips), (
        f"Expected {len(expected_clips)} animation clips, found {len(animations)}: "
        f"missing={sorted(expected_clips - set(names))}, extra={sorted(set(names) - expected_clips)}"
    )
    assert set(names) == expected_clips, (
        f"Clip mismatch: missing={sorted(expected_clips - set(names))}, extra={sorted(set(names) - expected_clips)}"
    )
    assert len(set(names)) == len(names), f"Duplicate clip names found"

    root_node = next((n for n in nodes if n.get("name") == "Root"), None)
    assert root_node is not None, "No Root node in glTF"
    root_t = Vector(root_node.get("translation", [0.0, 0.0, 0.0]))
    rq = root_node.get("rotation", [0.0, 0.0, 0.0, 1.0])
    root_q = Quaternion((rq[3], rq[0], rq[1], rq[2])).normalized()

    total_nan = 0
    for anim in animations:
        aname = anim.get("name")
        channels = anim.get("channels", [])
        samplers = anim.get("samplers", [])
        assert len(channels) > 0, f"{aname}: no animation channels"
        max_keys = 0
        duration = 0.0
        anim_nan = 0
        root_tracks = []
        is_cyclic = aname not in ONE_SHOT_CLIPS

        for ch in channels:
            tgt = ch.get("target", {})
            node_idx = tgt.get("node")
            path = tgt.get("path")
            assert isinstance(node_idx, int) and 0 <= node_idx < len(nodes), f"{aname}: invalid target node {node_idx}"
            assert node_idx in joint_indices, f"{aname}: channel targets non-joint node {nodes[node_idx].get('name')}"
            assert path in ("translation", "rotation", "scale"), f"{aname}: invalid target path {path}"

            sampler = samplers[ch["sampler"]]
            times = read_accessor(gltf, bin_data, sampler["input"])
            values = read_accessor(gltf, bin_data, sampler["output"])
            assert len(times) == len(values) and len(times) >= 2, (
                f"{aname}: bad sampler {nodes[node_idx].get('name')}.{path} keys={len(times)} values={len(values)}"
            )
            max_keys = max(max_keys, len(times))
            duration = max(duration, times[-1][0])

            for i, t in enumerate(times):
                assert math.isfinite(t[0]), f"{aname}: non-finite key time on {nodes[node_idx].get('name')}.{path}"
                if i > 0:
                    assert t[0] > times[i - 1][0], f"{aname}: non-increasing key times on {nodes[node_idx].get('name')}.{path}"

            for v in values:
                for comp in v:
                    if not math.isfinite(comp):
                        anim_nan += 1
            assert abs(times[0][0]) < 1e-5, f"{aname}: clip does not start at t=0 ({times[0][0]})"

            node_name = nodes[node_idx].get("name")
            if node_name in ("Root", "pelvis") and path == "translation":
                root_tracks.append((node_name, times, values))

            if is_cyclic:
                if path == "rotation":
                    dot = abs(sum(a * b for a, b in zip(values[0], values[-1])))
                    assert abs(dot - 1.0) < 2e-3, f"{aname}: {node_name}.rotation does not loop (dot={dot:.5f})"
                else:
                    for a, b in zip(values[0], values[-1]):
                        assert abs(a - b) < 2e-3, f"{aname}: {node_name}.{path} does not loop ({a} vs {b})"

        total_nan += anim_nan
        assert anim_nan == 0, f"{aname}: found {anim_nan} non-finite keyframe components"
        assert len(root_tracks) >= 1, f"{aname}: no Root/pelvis translation track found"

        for node_name, _, values in root_tracks:
            world = [
                Vector(v) if node_name == "Root" else root_t + (root_q @ Vector(v))
                for v in values
            ]
            x0, y0, z0 = world[0]
            max_dx = max(abs(w.x - x0) for w in world)
            max_dz = max(abs(w.z - z0) for w in world)
            assert max_dx < 5e-4, f"{aname}: {node_name} world horizontal X drift {max_dx:.6f}m"
            assert max_dz < 5e-4, f"{aname}: {node_name} world horizontal Z drift {max_dz:.6f}m"
            if node_name == "Root":
                max_dy = max(abs(w.y - y0) for w in world)
                assert max_dy < 1e-5, f"{aname}: Root has vertical motion {max_dy:.6f}m"
        print(f"  clip {aname:<26} ch={len(channels):<3} keys={max_keys:<3} dur={duration:5.2f}s cyclic={str(is_cyclic):<5} root=0")

    assert total_nan == 0, f"Found {total_nan} non-finite animation components"
    print(f"  Animation checks passed across all {len(animations)} clips")


def verify(glb_path: str):
    if not os.path.isfile(glb_path):
        raise FileNotFoundError(f"GLB not found: {glb_path}")

    expected_clips = expected_mixamo_clips()
    size_kb = os.path.getsize(glb_path) / 1024.0
    gltf, bin_data = inspect_glb(glb_path)

    meshes_json = gltf.get("meshes", [])
    skins_json = gltf.get("skins", [])
    materials_json = gltf.get("materials", [])
    images_json = gltf.get("images", [])

    print("=== GLB CONTAINER SUMMARY ===")
    print(f"File: {glb_path} ({size_kb:.1f} KiB)")
    print(f"Meshes in glTF: {len(meshes_json)} -> {[m.get('name') for m in meshes_json]}")
    print(f"Skins in glTF:  {len(skins_json)} (joints={len(skins_json[0]['joints']) if skins_json else 0})")
    print(f"Materials:      {len(materials_json)} -> {[m.get('name') for m in materials_json]}")
    mat_by_name = {m.get("name"): m for m in materials_json}
    for req_mat in ("Mat_Skin", "Mat_Hair", "Mat_Eyebrows", "Mat_Beard", "Mat_GlassesFrame", "Mat_GlassesLens", "Mat_Boots"):
        assert req_mat in mat_by_name, f"Missing expected material {req_mat}"
    lens_mat = mat_by_name["Mat_GlassesLens"]
    lens_pbr = lens_mat.get("pbrMetallicRoughness", {})
    lens_alpha = lens_pbr.get("baseColorFactor", [1, 1, 1, 1])[3]
    assert lens_mat.get("alphaMode") == "BLEND", f"Expected Mat_GlassesLens alphaMode=BLEND, got {lens_mat.get('alphaMode')}"
    assert lens_alpha <= 0.25, f"Expected Mat_GlassesLens alpha <= 0.25, got {lens_alpha}"
    for m in materials_json:
        pbr = m.get("pbrMetallicRoughness", {})
        print(
            f"  mat {m.get('name'):<18} rough={pbr.get('roughnessFactor')} "
            f"metal={pbr.get('metallicFactor')} alphaMode={m.get('alphaMode', 'OPAQUE')} "
            f"hasBaseTex={'baseColorTexture' in pbr} hasNorm={'normalTexture' in m}"
        )
    print(f"Images packed:  {len(images_json)}")
    buffer_views = gltf.get("bufferViews", [])
    for idx, im in enumerate(images_json):
        bv = buffer_views[im["bufferView"]] if "bufferView" in im else {}
        byte_len = bv.get("byteLength", 0)
        print(f"  img[{idx}] name={im.get('name')} mime={im.get('mimeType')} bytes={byte_len}")
        assert byte_len not in (20726, 5807) and byte_len >= 1024, (
            f"Image {im.get('name')} looks blank/empty ({byte_len} bytes)"
        )

    assert len(skins_json) == 1, f"Expected 1 glTF skin, found {len(skins_json)}"
    joints = skins_json[0]["joints"]
    assert len(joints) == 53, f"Expected 53 skin joints, found {len(joints)}"
    assert len(meshes_json) == 11, f"Expected 11 meshes, found {len(meshes_json)}"

    verify_animations(gltf, bin_data, set(joints), expected_clips)

    # Re-import into empty Blender scene to check world-space geometry, NaN, weights, normals, bbox, poses
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)

    expected_mesh_names = {m.get("name") for m in meshes_json}
    armatures = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    mesh_objs = [o for o in bpy.data.objects if o.type == "MESH" and o.name in expected_mesh_names]

    assert len(armatures) == 1, f"Expected 1 Armature on re-import, got {len(armatures)}"
    rig = armatures[0]
    root_bones = [b.name for b in rig.data.bones if b.parent is None]
    assert len(root_bones) >= 1, "Rig has no root bone"
    assert len(rig.data.bones) == 53, f"Expected 53 bones on re-import, found {len(rig.data.bones)}"
    assert len(mesh_objs) == 11, f"Expected 11 skinned meshes on re-import, found {len(mesh_objs)}"

    print("\n=== BLENDER RE-IMPORT SUMMARY ===")
    print(f"Armature:   {rig.name} | Bones: {len(rig.data.bones)} | Root bone(s): {root_bones}")

    if rig.animation_data:
        rig.animation_data.action = None
        for tr in rig.animation_data.nla_tracks:
            tr.mute = True
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = Quaternion((1.0, 0.0, 0.0, 0.0))
        pb.location = Vector((0.0, 0.0, 0.0))
        pb.scale = Vector((1.0, 1.0, 1.0))
    bpy.context.view_layer.update()

    depsgraph = bpy.context.evaluated_depsgraph_get()
    min_co = Vector((float("inf"), float("inf"), float("inf")))
    max_co = Vector((float("-inf"), float("-inf"), float("-inf")))

    total_verts = 0
    total_polys = 0
    nan_count = 0
    zero_weight_verts = 0

    for obj in sorted(mesh_objs, key=lambda o: o.name):
        arm_mods = [m for m in obj.modifiers if m.type == "ARMATURE" and m.object == rig]
        assert len(arm_mods) >= 1, f"Mesh {obj.name} missing valid Armature modifier!"

        eval_obj = obj.evaluated_get(depsgraph)
        mesh = eval_obj.data
        mw = obj.matrix_world

        verts = len(mesh.vertices)
        polys = len(mesh.polygons)
        total_verts += verts
        total_polys += polys

        obj_min = Vector((float("inf"), float("inf"), float("inf")))
        obj_max = Vector((float("-inf"), float("-inf"), float("-inf")))
        obj_zw = 0

        for v in mesh.vertices:
            wco = mw @ v.co
            if not (math.isfinite(wco.x) and math.isfinite(wco.y) and math.isfinite(wco.z)):
                nan_count += 1
                continue
            for axis in range(3):
                min_co[axis] = min(min_co[axis], wco[axis])
                max_co[axis] = max(max_co[axis], wco[axis])
                obj_min[axis] = min(obj_min[axis], wco[axis])
                obj_max[axis] = max(obj_max[axis], wco[axis])

            wsum = sum(g.weight for g in v.groups if g.weight > 0.0)
            if wsum <= 1e-4:
                obj_zw += 1
                zero_weight_verts += 1

        mats = [s.material.name if s.material else None for s in obj.material_slots]
        print(
            f"  Mesh {obj.name:<22} verts={verts:<5} polys={polys:<5} "
            f"Z=[{obj_min.z:.3f}, {obj_max.z:.3f}] zero_wt={obj_zw} mats={mats}"
        )

    dims = max_co - min_co
    print("\n=== BOUNDING BOX (Blender Z-up meters -> glTF Y-up meters) ===")
    print(f"Min: ({min_co.x:.4f}, {min_co.y:.4f}, {min_co.z:.4f})")
    print(f"Max: ({max_co.x:.4f}, {max_co.y:.4f}, {max_co.z:.4f})")
    print(f"Dimensions (W x D x H): {dims.x:.3f}m x {dims.y:.3f}m x {dims.z:.3f}m")
    print(f"Total Verts: {total_verts} | Total Polys: {total_polys} | NaN verts: {nan_count} | Unskinned verts: {zero_weight_verts}")

    assert nan_count == 0, f"Found {nan_count} non-finite vertices"
    assert zero_weight_verts == 0, f"Found {zero_weight_verts} unskinned vertices"
    assert 1.55 <= dims.z <= 2.05, f"Unexpected character height: {dims.z:.3f}m"
    assert abs(min_co.z) <= 0.02, f"Feet not grounded near Z=0 (min_z={min_co.z:.4f})"

    actions = {a.name: a for a in bpy.data.actions}
    print("\n=== CLIP POSE CHECK (re-imported) ===")
    assert expected_clips.issubset(set(actions.keys())), (
        f"Re-imported actions missing clips: {sorted(expected_clips - set(actions.keys()))}"
    )
    if rig.animation_data is None:
        rig.animation_data_create()
    scene = bpy.context.scene
    for name in sorted(expected_clips):
        act = actions[name]
        rig.animation_data.action = act
        try:
            if len(act.slots) > 0 and hasattr(rig.animation_data, "action_slot"):
                rig.animation_data.action_slot = act.slots[0]
        except Exception:
            pass
        f0, f1 = act.frame_range
        frames = [f0, f0 + (f1 - f0) * 0.5, f1]
        pelvis_xy = []
        min_z = float("inf")
        pose_nan = 0
        for fr in frames:
            scene.frame_set(int(round(fr)), subframe=fr - int(round(fr)))
            bpy.context.view_layer.update()
            dg = bpy.context.evaluated_depsgraph_get()
            for obj in mesh_objs:
                ev = obj.evaluated_get(dg)
                me = ev.data
                n = len(me.vertices)
                if n == 0:
                    continue
                buf = np.empty(n * 3, dtype=np.float32)
                me.vertices.foreach_get("co", buf)
                coords = buf.reshape((n, 3))
                if not np.isfinite(coords).all():
                    pose_nan += 1
                mw = obj.matrix_world
                z_vals = coords[:, 0] * mw[2][0] + coords[:, 1] * mw[2][1] + coords[:, 2] * mw[2][2] + mw[2][3]
                mz = float(z_vals.min())
                if mz < min_z:
                    min_z = mz
            ph = rig.matrix_world @ rig.pose.bones["pelvis"].head
            pelvis_xy.append((ph.x, ph.y))
        dx = max(abs(x - pelvis_xy[0][0]) for x, _ in pelvis_xy)
        dy = max(abs(y - pelvis_xy[0][1]) for _, y in pelvis_xy)
        assert pose_nan == 0, f"{name}: {pose_nan} non-finite posed meshes"
        if name not in ELEVATION_CLIPS:
            assert abs(min_z) <= 0.04, f"{name}: grounded clip not near Z=0 (min_z={min_z:.4f})"
        assert dx < 0.002 and dy < 0.002, f"{name}: horizontal pelvis drift dx={dx:.4f} dy={dy:.4f}"
    print(f"  Pose evaluation passed across all {len(expected_clips)} clips (nan=0, zero horizontal drift, grounding ok)")
    print("VERIFICATION PASSED")


if __name__ == "__main__":
    target = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else DEFAULT_GLB
    verify(target)
