"""
Batch-retarget the Mixamo animation library (animations/mixamo/*.fbx) onto
InvestigatorRig (53-bone MPFB game_engine armature) and bake into
public/objects/investigator/investigator-surveyor.glb without altering meshes,
materials, textures, or bone hierarchy.

Usage:
  blender -b --python-exit-code 1 --python scripts/assets/animate_investigator_glb.py
  blender -b --python-exit-code 1 --python scripts/assets/animate_investigator_glb.py -- --only Idle Walking Crawling
  blender -b --python-exit-code 1 --python scripts/assets/animate_investigator_glb.py -- --preview-dir C:/temp/prev

Design:
  - Both armatures face -Y with +Z up in Blender world space (1 unit = 1 meter).
  - Compensates for A-pose (InvestigatorRig arms/hands) vs T-pose (Mixamo) rest
    discrepancy by aligning InvestigatorRig's shoulder/upperarm/lowerarm/hand/finger
    rest orientations into an anatomical T-pose virtual bind basis before applying
    Mixamo world-space bone rotations relative to Mixamo rest T-pose.
  - Preserves vertical pelvis elevation on jump/climb/hang clips while keeping
    grounded locomotion/idle/crouch/crawl/interact clips planted at Z = 0, strips
    all horizontal (X/Y in Blender world space) root/pelvis drift, and applies
    smooth cyclic wrap-around feathering only to true looping clips.
  - Bakes each clip onto InvestigatorRig via bpy.ops.nla.bake(..., visual_keying=True,
    clear_constraints=True, only_selected=True), stashes into named NLA tracks, and
    exports Y-up GLB with animation size optimization enabled.
"""

from __future__ import annotations

import math
import os
import re
import sys

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
DEFAULT_GLB = os.path.join(REPO_ROOT, "public", "objects", "investigator", "investigator-surveyor.glb")
MIXAMO_DIR = os.path.join(REPO_ROOT, "animations", "mixamo")
TARGET_FPS = 24

# One-shot transitions, directional turns, landings, falls, and non-cyclic actions
# preserve their true ending pose instead of blending back to frame 0.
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

# Vertical-elevation clips that start/touch ground but have intentional lift or drop
# (constant clip-wide floor alignment preserves jump/climb/drop arcs without sinking).
ELEVATION_GROUNDED_CLIPS: frozenset[str] = frozenset({
    "BracedHangToCrouch",
    "Climbing",
    "ClimbingV2",
    "ClimbingV3",
    "ClimbingV4",
    "ClimbingV5",
    "ClimbingDown",
    "ClimbingDownV2",
    "ClimbingToTop",
    "ClimbingToTopV2",
    "FallingFlatImpact",
    "FallingFromLosingBalance",
    "FallingToLanding",
    "FreehangClimb",
    "HardLanding",
    "Jump",
    "RunningUpStairs",
    "SprintToWallClimb",
    "StartClimbingLadder",
    "WalkingUpTheStairs",
})

# Suspended / wall / ladder / airborne clips whose pelvis vertical delta stays relative to rest height.
ELEVATION_FREE_CLIPS: frozenset[str] = frozenset({
    "BracedHangShimmy",
    "BracedHangShimmyV2",
    "ClimbingDownWall",
    "ClimbingLadder",
    "ClimbingUpWall",
    "Falling",
    "LeftShimmy",
    "ReachingDown",
    "RightShimmy",
    "RopeClimb",
})

# Exact 52-bone mapping (Root is unkeyed at origin) from Mixamo suffix -> InvestigatorRig bone
BONE_PAIRS = (
    ("pelvis", "Hips"),
    ("spine_01", "Spine"),
    ("spine_02", "Spine1"),
    ("spine_03", "Spine2"),
    ("neck_01", "Neck"),
    ("head", "Head"),
    # Left arm & hand
    ("clavicle_l", "LeftShoulder"),
    ("upperarm_l", "LeftArm"),
    ("lowerarm_l", "LeftForeArm"),
    ("hand_l", "LeftHand"),
    ("thumb_01_l", "LeftHandThumb1"),
    ("thumb_02_l", "LeftHandThumb2"),
    ("thumb_03_l", "LeftHandThumb3"),
    ("index_01_l", "LeftHandIndex1"),
    ("index_02_l", "LeftHandIndex2"),
    ("index_03_l", "LeftHandIndex3"),
    ("middle_01_l", "LeftHandMiddle1"),
    ("middle_02_l", "LeftHandMiddle2"),
    ("middle_03_l", "LeftHandMiddle3"),
    ("ring_01_l", "LeftHandRing1"),
    ("ring_02_l", "LeftHandRing2"),
    ("ring_03_l", "LeftHandRing3"),
    ("pinky_01_l", "LeftHandPinky1"),
    ("pinky_02_l", "LeftHandPinky2"),
    ("pinky_03_l", "LeftHandPinky3"),
    # Right arm & hand
    ("clavicle_r", "RightShoulder"),
    ("upperarm_r", "RightArm"),
    ("lowerarm_r", "RightForeArm"),
    ("hand_r", "RightHand"),
    ("thumb_01_r", "RightHandThumb1"),
    ("thumb_02_r", "RightHandThumb2"),
    ("thumb_03_r", "RightHandThumb3"),
    ("index_01_r", "RightHandIndex1"),
    ("index_02_r", "RightHandIndex2"),
    ("index_03_r", "RightHandIndex3"),
    ("middle_01_r", "RightHandMiddle1"),
    ("middle_02_r", "RightHandMiddle2"),
    ("middle_03_r", "RightHandMiddle3"),
    ("ring_01_r", "RightHandRing1"),
    ("ring_02_r", "RightHandRing2"),
    ("ring_03_r", "RightHandRing3"),
    ("pinky_01_r", "RightHandPinky1"),
    ("pinky_02_r", "RightHandPinky2"),
    ("pinky_03_r", "RightHandPinky3"),
    # Left & right legs
    ("thigh_l", "LeftUpLeg"),
    ("calf_l", "LeftLeg"),
    ("foot_l", "LeftFoot"),
    ("ball_l", "LeftToeBase"),
    ("thigh_r", "RightUpLeg"),
    ("calf_r", "RightLeg"),
    ("foot_r", "RightFoot"),
    ("ball_r", "RightToeBase"),
)


def clip_name_from_file(filename: str) -> str:
    base = filename[:-4]
    variant = re.search(r"\s*\((\d+)\)$", base)
    if variant:
        base = base[:variant.start()] + f"V{int(variant.group(1)) + 1}"
    parts = [p for p in re.split(r"[^A-Za-z0-9]+", base) if p]
    return "".join(p[0].upper() + p[1:] for p in parts)


def discover_mixamo_clips(only: set[str] | None = None) -> list[tuple[str, str]]:
    if not os.path.isdir(MIXAMO_DIR):
        raise FileNotFoundError(f"Mixamo directory not found: {MIXAMO_DIR}")
    clips: list[tuple[str, str]] = []
    seen_names: set[str] = set()
    for fn in sorted(os.listdir(MIXAMO_DIR)):
        if not fn.lower().endswith(".fbx"):
            continue
        cname = clip_name_from_file(fn)
        if cname in seen_names:
            raise ValueError(f"Duplicate canonical clip name '{cname}' for {fn}")
        seen_names.add(cname)
        if only and cname not in only:
            continue
        clips.append((cname, fn))
    if only:
        missing = sorted(only - {c for c, _ in clips})
        if missing:
            raise ValueError(f"--only clip(s) not found in {MIXAMO_DIR}: {missing}")
    return clips


def resolve_mixamo_bones(src_arm) -> dict[str, str]:
    """Match suffix names regardless of Mixamo prefix (mixamorig:, mixamorig7:, none)."""
    by_suffix = {}
    for b in src_arm.data.bones:
        suffix = b.name.split(":", 1)[-1]
        by_suffix[suffix] = b.name
    resolved = {}
    for tgt_name, src_suffix in BONE_PAIRS:
        if src_suffix in by_suffix:
            resolved[tgt_name] = by_suffix[src_suffix]
        else:
            raise KeyError(f"Mixamo rig missing bone suffix '{src_suffix}' (sample={list(by_suffix.keys())[:10]})")
    return resolved


def compute_target_virtual_tpose_world(tgt_rig) -> dict[str, Matrix]:
    """
    Build the world-space 3x3 orientation each InvestigatorRig bone would have if
    InvestigatorRig stood in an anatomical Mixamo T-pose:
      - Torso, head, clavicles, feet/balls stay in InvestigatorRig's upright rest basis.
      - Upperarms, lowerarms, hands, and all finger bones rotate cleanly from A-pose
        into horizontal T-pose (arms along +/-X, elbows straight, palms facing down -Z,
        index/thumb toward -Y forward).
      - Thighs and calves rotate from MPFB's outward-splayed A-pose into vertical
        standing alignment (along (0, 0, -1)) via shortest-arc swing so natural
        forward (-Y) knee hinge axis and bone roll are preserved with zero duck-foot twist.
    """
    mw3 = tgt_rig.matrix_world.to_3x3().normalized()
    w_rest = {b.name: (mw3 @ b.matrix_local.to_3x3()).normalized() for b in tgt_rig.data.bones}
    w_tpose = dict(w_rest)

    # Align splayed A-pose legs (thigh_l/r, calf_l/r) straight down (0, 0, -1)
    # via shortest-arc swing, preserving knee hinge (-Y) and natural bone roll.
    leg_down = Vector((0.0, 0.0, -1.0))
    for side in ("l", "r"):
        for seg in ("thigh", "calf"):
            bname = f"{seg}_{side}"
            m_seg = w_rest[bname]
            y_seg = (m_seg @ Vector((0.0, 1.0, 0.0))).normalized()
            q_seg = y_seg.rotation_difference(leg_down)
            w_tpose[bname] = q_seg.to_matrix() @ m_seg

    for side, sgn in (("l", 1.0), ("r", -1.0)):
        up_name = f"upperarm_{side}"
        m_up = w_rest[up_name]
        y_up = (m_up @ Vector((0.0, 1.0, 0.0))).normalized()
        q_up = y_up.rotation_difference(Vector((sgn, 0.0, 0.0)))
        w_tpose[up_name] = q_up.to_matrix() @ m_up

        ha_name = f"hand_{side}"
        b_ha = tgt_rig.data.bones[ha_name]
        b_idx = tgt_rig.data.bones[f"index_01_{side}"]
        b_pnk = tgt_rig.data.bones[f"pinky_01_{side}"]
        b_mid = tgt_rig.data.bones[f"middle_01_{side}"]

        finger_rest = mw3 @ (b_mid.tail_local - b_ha.head_local).normalized()
        across_rest = mw3 @ (b_idx.head_local - b_pnk.head_local).normalized()
        across_rest = (across_rest - finger_rest * across_rest.dot(finger_rest)).normalized()
        if sgn > 0:
            back_rest = across_rest.cross(finger_rest).normalized()
            m_anat_rest = Matrix((across_rest, finger_rest, back_rest)).transposed()
            m_anat_t = Matrix((Vector((0.0, -1.0, 0.0)), Vector((1.0, 0.0, 0.0)), Vector((0.0, 0.0, 1.0)))).transposed()
        else:
            back_rest = finger_rest.cross(across_rest).normalized()
            m_anat_rest = Matrix((-across_rest, finger_rest, back_rest)).transposed()
            m_anat_t = Matrix((Vector((0.0, 1.0, 0.0)), Vector((-1.0, 0.0, 0.0)), Vector((0.0, 0.0, 1.0)))).transposed()

        r_hand_a2t = m_anat_t @ m_anat_rest.transposed()
        w_tpose[ha_name] = r_hand_a2t @ w_rest[ha_name]

        for fgroup in ("thumb", "index", "middle", "ring", "pinky"):
            for j in (1, 2, 3):
                fn = f"{fgroup}_{j:02d}_{side}"
                w_tpose[fn] = r_hand_a2t @ w_rest[fn]

        lo_name = f"lowerarm_{side}"
        m_lo = w_rest[lo_name]
        y_lo = (m_lo @ Vector((0.0, 1.0, 0.0))).normalized()
        q_lo_straight = y_lo.rotation_difference(Vector((sgn, 0.0, 0.0)))
        m_lo_cand = q_lo_straight.to_matrix() @ m_lo

        z_hand_in_lo = (m_lo.transposed() @ back_rest).normalized()
        z_hand_target = (m_lo_cand @ z_hand_in_lo).normalized()
        arm_axis = Vector((sgn, 0.0, 0.0))
        v_cur = (z_hand_target - arm_axis * z_hand_target.dot(arm_axis)).normalized()
        v_dst = Vector((0.0, 0.0, 1.0))
        dot = max(-1.0, min(1.0, v_cur.dot(v_dst)))
        ang = math.acos(dot)
        if v_cur.cross(v_dst).dot(arm_axis) < 0.0:
            ang = -ang
        q_twist = Quaternion(arm_axis, ang)
        w_tpose[lo_name] = q_twist.to_matrix() @ m_lo_cand

    return w_tpose


def mesh_min_z(mesh_objs) -> float:
    depsgraph = bpy.context.evaluated_depsgraph_get()
    min_z = float("inf")
    for obj in mesh_objs:
        ev = obj.evaluated_get(depsgraph)
        me = ev.data
        n = len(me.vertices)
        if n == 0:
            continue
        buf = np.empty(n * 3, dtype=np.float32)
        me.vertices.foreach_get("co", buf)
        coords = buf.reshape((n, 3))
        mw = obj.matrix_world
        # World Z = row 2 of matrix_world dot [x, y, z, 1]
        z_vals = coords[:, 0] * mw[2][0] + coords[:, 1] * mw[2][1] + coords[:, 2] * mw[2][2] + mw[2][3]
        obj_min = float(z_vals.min())
        if obj_min < min_z:
            min_z = obj_min
    return min_z


def set_pelvis_world_vertical_offset(rig, dz_world: float):
    pb = rig.pose.bones["pelvis"]
    rest_q = (rig.matrix_world.to_3x3().normalized() @ pb.bone.matrix_local.to_3x3()).to_quaternion()
    pb.location = rest_q.inverted() @ Vector((0.0, 0.0, dz_world))


def ground_rig_frame(rig, mesh_objs) -> tuple[float, float]:
    """Adjust pelvis vertical translation only (zero horizontal X/Y drift) so lowest deformed vertex sits at Z=0."""
    cur_z = (
        rig.matrix_world.to_3x3().normalized()
        @ rig.pose.bones["pelvis"].bone.matrix_local.to_3x3()
        @ rig.pose.bones["pelvis"].location
    ).z
    for _ in range(2):
        bpy.context.view_layer.update()
        mz = mesh_min_z(mesh_objs)
        if abs(mz) < 1e-5:
            break
        cur_z -= mz
        set_pelvis_world_vertical_offset(rig, cur_z)
    bpy.context.view_layer.update()
    return mesh_min_z(mesh_objs), cur_z


def action_fcurves(act):
    if hasattr(act, "fcurves") and len(getattr(act, "fcurves", [])) > 0:
        return list(act.fcurves)
    out = []
    for layer in getattr(act, "layers", []):
        for strip in layer.strips:
            for cb in getattr(strip, "channelbags", []):
                out.extend(cb.fcurves)
    return out


def reset_rig_pose(rig):
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = Quaternion((1.0, 0.0, 0.0, 0.0))
        pb.location = Vector((0.0, 0.0, 0.0))
        pb.scale = Vector((1.0, 1.0, 1.0))


def import_mixamo_fbx(fbx_path: str):
    before_objs = set(bpy.data.objects)
    before_acts = set(bpy.data.actions)
    before_meshes = set(bpy.data.meshes)
    before_mats = set(bpy.data.materials)
    before_imgs = set(bpy.data.images)
    before_arms = set(bpy.data.armatures)

    bpy.ops.import_scene.fbx(filepath=fbx_path)

    new_objs = [o for o in bpy.data.objects if o not in before_objs]
    new_acts = [a for a in bpy.data.actions if a not in before_acts]
    new_meshes = [m for m in bpy.data.meshes if m not in before_meshes]
    new_mats = [m for m in bpy.data.materials if m not in before_mats]
    new_imgs = [im for im in bpy.data.images if im not in before_imgs]
    new_arms = [ar for ar in bpy.data.armatures if ar not in before_arms]

    src_arm = next(o for o in new_objs if o.type == "ARMATURE")
    src_act = src_arm.animation_data.action if (src_arm.animation_data and src_arm.animation_data.action) else new_acts[0]

    bpy.context.view_layer.update()
    mw = src_arm.matrix_world
    toe_names = [b.name for b in src_arm.data.bones if b.name.endswith("ToeBase")]
    if toe_names:
        toe_b = src_arm.data.bones[toe_names[0]]
        foot_b = toe_b.parent
        fwd = (mw @ toe_b.head_local) - (mw @ foot_b.head_local)
        fwd.z = 0.0
        if fwd.length > 1e-4:
            yaw = math.atan2(fwd.x, -fwd.y)
            if abs(yaw) > 0.25:
                src_arm.rotation_euler.z -= yaw
                bpy.context.view_layer.update()

    cleanup = (new_objs, new_acts, new_meshes, new_mats, new_imgs, new_arms)
    return src_arm, src_act, cleanup


def cleanup_imported_fbx(cleanup):
    new_objs, new_acts, new_meshes, new_mats, new_imgs, new_arms = cleanup
    for o in new_objs:
        if o and o.name in bpy.data.objects:
            bpy.data.objects.remove(o, do_unlink=True)
    for a in new_acts:
        if a and a.name in bpy.data.actions:
            bpy.data.actions.remove(a)
    for m in new_meshes:
        if m and m.name in bpy.data.meshes:
            bpy.data.meshes.remove(m)
    for ar in new_arms:
        if ar and ar.name in bpy.data.armatures:
            bpy.data.armatures.remove(ar)
    for mt in new_mats:
        if mt and mt.name in bpy.data.materials:
            bpy.data.materials.remove(mt)
    for im in new_imgs:
        if im and im.name in bpy.data.images:
            bpy.data.images.remove(im)


def retarget_clip(tgt_rig, mesh_objs, clip_name: str, fbx_filename: str, w_tgt_tpose: dict[str, Matrix]):
    fbx_path = os.path.join(MIXAMO_DIR, fbx_filename)
    if not os.path.isfile(fbx_path):
        raise FileNotFoundError(f"Missing Mixamo FBX: {fbx_path}")

    src_arm, src_act, cleanup = import_mixamo_fbx(fbx_path)
    bone_map = resolve_mixamo_bones(src_arm)

    bpy.context.view_layer.update()
    src_mw3 = src_arm.matrix_world.to_3x3().normalized()
    w_src_rest = {b.name: (src_mw3 @ b.matrix_local.to_3x3()).normalized() for b in src_arm.data.bones}

    c_bind = {
        tgt_b: (w_src_rest[src_b].transposed() @ w_tgt_tpose[tgt_b])
        for tgt_b, src_b in bone_map.items()
    }

    tgt_mw3 = tgt_rig.matrix_world.to_3x3().normalized()
    w_tgt_rest = {b.name: (tgt_mw3 @ b.matrix_local.to_3x3()).normalized() for b in tgt_rig.data.bones}

    f0, f1 = src_act.frame_range[0], src_act.frame_range[1]
    src_fps = bpy.context.scene.render.fps or 30
    duration_sec = max(0.5, (f1 - f0) / float(src_fps))
    n_frames = max(16, int(round(duration_sec * TARGET_FPS)))

    ordered_tgt_bones = []
    seen = set()

    def visit(b):
        if b.name in seen:
            return
        if b.parent is not None:
            visit(b.parent)
        seen.add(b.name)
        if b.name in bone_map:
            ordered_tgt_bones.append(b.name)

    for b in tgt_rig.data.bones:
        visit(b)

    sampled_world_rots: list[dict[str, Quaternion]] = []
    sampled_hips_dz: list[float] = []
    hips_src_name = bone_map["pelvis"]
    hips_src_rest_z = (src_arm.matrix_world @ src_arm.data.bones[hips_src_name].head_local).z
    tgt_pelvis_rest_z = (tgt_rig.matrix_world @ tgt_rig.data.bones["pelvis"].head_local).z
    pelvis_scale = tgt_pelvis_rest_z / max(0.25, hips_src_rest_z)
    pelvis_scale = max(0.75, min(1.25, pelvis_scale))

    scene = bpy.context.scene
    for i in range(n_frames + 1):
        u = i / float(n_frames)
        sf = f0 + u * (f1 - f0)
        f_int = int(math.floor(sf))
        sub = sf - f_int
        scene.frame_set(f_int, subframe=sub)
        bpy.context.view_layer.update()

        src_pose_mw3 = src_arm.matrix_world.to_3x3().normalized()
        frame_rots = {}
        for tgt_b in ordered_tgt_bones:
            src_b = bone_map[tgt_b]
            w_src_f = (src_pose_mw3 @ src_arm.pose.bones[src_b].matrix.to_3x3()).normalized()
            w_tgt_f = (w_src_f @ c_bind[tgt_b]).to_quaternion()
            frame_rots[tgt_b] = w_tgt_f
        sampled_world_rots.append(frame_rots)

        hips_cur_z = (src_arm.matrix_world @ src_arm.pose.bones[hips_src_name].head).z
        sampled_hips_dz.append((hips_cur_z - hips_src_rest_z) * pelvis_scale)

    is_cyclic = clip_name not in ONE_SHOT_CLIPS
    if is_cyclic:
        blend_count = max(4, int(round(n_frames * 0.14)))
        q0_map = sampled_world_rots[0]
        dz0 = sampled_hips_dz[0]
        for k in range(blend_count + 1):
            idx = n_frames - blend_count + k
            alpha = 0.5 * (1.0 - math.cos(math.pi * (k / float(blend_count))))
            for tgt_b in ordered_tgt_bones:
                sampled_world_rots[idx][tgt_b] = sampled_world_rots[idx][tgt_b].slerp(q0_map[tgt_b], alpha)
            sampled_hips_dz[idx] = sampled_hips_dz[idx] * (1.0 - alpha) + dz0 * alpha

    cleanup_imported_fbx(cleanup)

    # Convert world orientations -> parent-relative local pose quaternions
    local_poses_per_frame: list[dict[str, Quaternion]] = []
    for i in range(n_frames + 1):
        frame_rots = sampled_world_rots[i]
        solved_world: dict[str, Quaternion] = {"Root": tgt_mw3.to_quaternion()}
        frame_local: dict[str, Quaternion] = {}
        for tgt_b in ordered_tgt_bones:
            b = tgt_rig.data.bones[tgt_b]
            p_name = b.parent.name if b.parent else "Root"
            w_parent = solved_world[p_name]
            m_parent_rest = w_tgt_rest[p_name] if p_name in w_tgt_rest else tgt_mw3
            m_rest_rel = (m_parent_rest.transposed() @ w_tgt_rest[tgt_b]).to_quaternion()
            w_no_rot = w_parent @ m_rest_rel
            frame_local[tgt_b] = w_no_rot.inverted() @ frame_rots[tgt_b]
            solved_world[tgt_b] = frame_rots[tgt_b]
        local_poses_per_frame.append(frame_local)

    if tgt_rig.animation_data is None:
        tgt_rig.animation_data_create()
    raw_act = bpy.data.actions.new(f"__raw_{clip_name}")
    tgt_rig.animation_data.action = raw_act

    scene.render.fps = TARGET_FPS
    reset_rig_pose(tgt_rig)

    if clip_name in ELEVATION_FREE_CLIPS:
        ground_mode = "elevation_free"
    elif clip_name in ELEVATION_GROUNDED_CLIPS:
        ground_mode = "elevation_grounded"
    else:
        ground_mode = "ground"

    def apply_frame_pose(idx: int, dz_override: float | None = None):
        frame_local = local_poses_per_frame[idx]
        for tgt_b in ordered_tgt_bones:
            pb = tgt_rig.pose.bones[tgt_b]
            pb.rotation_mode = "QUATERNION"
            pb.rotation_quaternion = frame_local[tgt_b]
        set_pelvis_world_vertical_offset(tgt_rig, sampled_hips_dz[idx] if dz_override is None else dz_override)

    # For elevation_grounded clips, compute one constant floor offset from the clip's lowest contact frame
    # so jump/climb vertical arcs are preserved while feet never clip below Z=0.
    const_z_shift = 0.0
    if ground_mode == "elevation_grounded":
        min_clip_z = float("inf")
        sample_indices = sorted(set(list(range(0, n_frames + 1, 2)) + [0, n_frames]))
        for idx in sample_indices:
            apply_frame_pose(idx)
            bpy.context.view_layer.update()
            mz = mesh_min_z(mesh_objs)
            if mz < min_clip_z:
                min_clip_z = mz
        const_z_shift = -min_clip_z

    min_z_all = float("inf")
    max_z_all = float("-inf")
    for i in range(n_frames + 1):
        frame = i + 1
        if ground_mode == "ground":
            apply_frame_pose(i)
            gz, _ = ground_rig_frame(tgt_rig, mesh_objs)
        elif ground_mode == "elevation_grounded":
            apply_frame_pose(i, sampled_hips_dz[i] + const_z_shift)
            bpy.context.view_layer.update()
            gz = mesh_min_z(mesh_objs)
        else:
            apply_frame_pose(i)
            bpy.context.view_layer.update()
            gz = mesh_min_z(mesh_objs)
        min_z_all = min(min_z_all, gz)
        max_z_all = max(max_z_all, gz)

        for tgt_b in ordered_tgt_bones:
            pb = tgt_rig.pose.bones[tgt_b]
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame, group=tgt_b)
        tgt_rig.pose.bones["pelvis"].keyframe_insert(data_path="location", frame=frame, group="pelvis")

    bpy.ops.object.select_all(action="DESELECT")
    tgt_rig.select_set(True)
    bpy.context.view_layer.objects.active = tgt_rig
    bpy.ops.object.mode_set(mode="POSE")
    for pb in tgt_rig.pose.bones:
        selected = pb.name in bone_map
        if hasattr(pb, "select"):
            pb.select = selected
        elif hasattr(pb.bone, "select"):
            pb.bone.select = selected

    baked_act = bpy.data.actions.new(clip_name)
    baked_act.use_fake_user = True
    tgt_rig.animation_data.action = raw_act
    bpy.ops.nla.bake(
        frame_start=1,
        frame_end=n_frames + 1,
        step=1,
        only_selected=True,
        visual_keying=True,
        clear_constraints=True,
        clear_parents=False,
        use_current_action=False,
        clean_curves=True,
        bake_types={"POSE"},
    )
    final_act = tgt_rig.animation_data.action
    if final_act != baked_act:
        bpy.data.actions.remove(baked_act)
        final_act.name = clip_name
    final_act.use_fake_user = True
    final_act.use_frame_range = True
    final_act.frame_start = 1.0
    final_act.frame_end = float(n_frames + 1)
    final_act.use_cyclic = is_cyclic

    bpy.ops.object.mode_set(mode="OBJECT")
    if raw_act and raw_act.name in bpy.data.actions and raw_act != final_act:
        bpy.data.actions.remove(raw_act)

    tgt_rig.animation_data.action = None
    track = tgt_rig.animation_data.nla_tracks.new()
    track.name = clip_name
    strip = track.strips.new(clip_name, 1, final_act)
    strip.name = clip_name
    strip.action_frame_start = 1.0
    strip.action_frame_end = float(n_frames + 1)
    strip.frame_start = 1.0
    strip.frame_end = float(n_frames + 1)
    strip.blend_type = "REPLACE"
    strip.extrapolation = "NOTHING"
    track.mute = True

    fcurves = action_fcurves(final_act)
    print(
        f"[retarget] {clip_name:<26} <- {fbx_filename:<32} "
        f"frames={n_frames:<3} ({n_frames / TARGET_FPS:5.2f}s) mode={ground_mode:<18} "
        f"cyclic={str(is_cyclic):<5} fc={len(fcurves)} z=[{min_z_all:.3f},{max_z_all:.3f}]"
    )
    return final_act, n_frames


def render_previews(rig, out_dir: str, clip_frames: dict[str, int]):
    os.makedirs(out_dir, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "TEXTURE"
    scene.display.shading.show_cavity = True
    scene.render.resolution_x = 480
    scene.render.resolution_y = 640
    scene.render.film_transparent = False
    scene.world = bpy.data.worlds.new("PrevWorld")
    scene.world.color = (0.14, 0.15, 0.17)

    cam_data = bpy.data.cameras.new("PrevCam")
    cam = bpy.data.objects.new("PrevCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam_data.lens = 50

    angles = {"front": (0.0, -2.9, 1.0), "side": (2.9, 0.0, 1.0)}
    for track in rig.animation_data.nla_tracks:
        track.mute = True

    preview_names = [n for n in ("Idle", "BreathingIdle", "Walking", "Jogging", "Running", "CrouchingIdle", "CrouchedWalking", "Crawling", "Jump", "ClimbingLadder") if n in clip_frames]
    for name in preview_names:
        act = bpy.data.actions[name]
        rig.animation_data.action = act
        try:
            if len(act.slots) > 0 and hasattr(rig.animation_data, "action_slot"):
                rig.animation_data.action_slot = act.slots[0]
        except Exception:
            pass
        nf = clip_frames[name]
        frames = [1, max(1, int(round(nf * 0.5)))]
        target_z = 0.95 if name not in ("Crawling", "CrouchingIdle", "CrouchedWalking") else (0.65 if "Crouch" in name else 0.40)
        target = Vector((0.0, 0.0, target_z))
        for fr in frames:
            scene.frame_set(fr)
            bpy.context.view_layer.update()
            for aname, (cx, cy, _) in angles.items():
                cam.location = Vector((cx, cy, target_z + 0.25))
                cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
                scene.render.filepath = os.path.join(out_dir, f"{name.lower()}_f{fr:02d}_{aname}.png")
                bpy.ops.render.render(write_still=True)

    rig.animation_data.action = None
    bpy.data.objects.remove(cam, do_unlink=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    glb_in = DEFAULT_GLB
    glb_out = DEFAULT_GLB
    preview_dir = None
    only_clips: set[str] | None = None
    i = 0
    while i < len(argv):
        if argv[i] == "--in" and i + 1 < len(argv):
            glb_in = argv[i + 1]; i += 2
        elif argv[i] == "--out" and i + 1 < len(argv):
            glb_out = argv[i + 1]; i += 2
        elif argv[i] == "--preview-dir" and i + 1 < len(argv):
            preview_dir = argv[i + 1]; i += 2
        elif argv[i] == "--only":
            only_clips = set()
            i += 1
            while i < len(argv) and not argv[i].startswith("--"):
                only_clips.add(argv[i])
                i += 1
        else:
            i += 1

    clips = discover_mixamo_clips(only_clips)
    print(f"Batch retargeting {len(clips)} Mixamo clips from {MIXAMO_DIR}")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_in)

    rigs = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    assert len(rigs) == 1, f"Expected 1 armature, found {len(rigs)}"
    rig = rigs[0]
    assert len(rig.data.bones) == 53, f"Expected 53 bones, got {len(rig.data.bones)}"

    mesh_objs = [o for o in bpy.data.objects if o.type == "MESH" and any(m.type == "ARMATURE" for m in o.modifiers)]
    assert len(mesh_objs) == 11, f"Expected 11 skinned meshes, got {len(mesh_objs)}: {[o.name for o in mesh_objs]}"

    # Strip existing animations/tracks so InvestigatorRig starts in pure rest pose
    if rig.animation_data:
        rig.animation_data_clear()
    for act in list(bpy.data.actions):
        bpy.data.actions.remove(act)
    reset_rig_pose(rig)
    bpy.context.view_layer.update()

    w_tgt_tpose = compute_target_virtual_tpose_world(rig)
    rig.animation_data_create()

    clip_frames = {}
    for clip_name, fbx_filename in clips:
        _, nf = retarget_clip(rig, mesh_objs, clip_name, fbx_filename, w_tgt_tpose)
        clip_frames[clip_name] = nf

    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = max(clip_frames.values()) + 1

    if preview_dir:
        render_previews(rig, preview_dir, clip_frames)

    reset_rig_pose(rig)
    rig.animation_data.action = None
    for track in rig.animation_data.nla_tracks:
        track.mute = False
    bpy.context.view_layer.update()

    os.makedirs(os.path.dirname(glb_out), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    for o in mesh_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = rig

    bpy.ops.export_scene.gltf(
        filepath=glb_out,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_skins=True,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_frame_range=False,
        export_force_sampling=True,
        export_optimize_animation_size=True,
        export_anim_slide_to_zero=True,
        export_bake_animation=False,
        export_morph=False,
    )
    print(f"Exported retargeted GLB ({len(clips)} clips): {glb_out} ({os.path.getsize(glb_out) / 1024:.1f} KiB)")


if __name__ == "__main__":
    main()
